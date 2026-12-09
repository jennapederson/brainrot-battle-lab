import 'server-only'
import {createOpenRouter} from '@openrouter/ai-sdk-provider'
import {matchupOdds, suggestBattles, type GameContent, type MatchupOdds} from '@brainrot/engine'
import {isStepCount, streamText, tool, type ModelMessage} from 'ai'
import {z} from 'zod'
import {loadGameContent} from './content'
import {connectContext} from './context-mcp'
import {requiredEnv} from './sanity'
import type {ChatTurn, ToolUse} from './session-types'

/**
 * The Ask agent, on the battle page. It reads fan chatter (a Context
 * Knowledge Base) and live game content (the dataset) through a read-only
 * Context endpoint, and gets matchup odds from the deterministic engine. It
 * recommends battles; the engine still decides every outcome.
 */

export interface AskRequest {
  /** Character IDs currently on stage (zero to two), so "this matchup" has a meaning. */
  onStage: string[]
  question: string
  /** Earlier turns of this conversation, oldest first. */
  history: ChatTurn[]
}

export interface AskResult {
  answer: string
  /** The tools the agent called, in order. */
  tools: ToolUse[]
  model: string
}

export class AskError extends Error {}

const MAX_QUESTION = 500
const MAX_TURNS = 6
const MAX_TURN_CHARS = 1500
/** Chaos for odds when the game rules have no demo scenario. */
const DEFAULT_CHAOS = 65

/** Reads the host's question from a request body. */
export function parseQuestion(body: unknown): string {
  const raw = (body ?? {}) as Record<string, unknown>
  const question = typeof raw.question === 'string' ? raw.question.trim() : ''
  if (!question) throw new AskError('Ask a question first')
  if (question.length > MAX_QUESTION) throw new AskError(`Keep questions under ${MAX_QUESTION} characters`)
  return question
}

/**
 * Answers one question. `onProgress` gets the answer and tool calls so far as
 * they stream. A step that ends in tool calls starts over, so any preamble
 * before a lookup is replaced by the real answer.
 */
export async function ask(
  request: AskRequest,
  onProgress?: (answer: string, tools: ToolUse[]) => void,
): Promise<AskResult> {
  const content = await loadGameContent()
  const onStage = request.onStage.map((id) => {
    const character = content.characters.find((c) => c.id === id)
    if (!character) throw new AskError(`Unknown character on stage: ${id}`)
    return character
  })
  const chaos = content.demoScenario?.chaos ?? DEFAULT_CHAOS

  const fighter = (id: string) => {
    const c = content.characters.find((x) => x.id === id)
    if (!c) throw new Error(`Unknown character id "${id}". Use an id from the roster.`)
    return c.fighter
  }
  const arenaIds = content.arenas.map((a) => a.id)
  const checkArena = (id: string) => {
    if (!arenaIds.includes(id)) throw new Error(`Unknown arena id "${id}". Use an id from the roster.`)
    return id
  }
  const nameOf = (id: string) =>
    content.characters.find((c) => c.id === id)?.name ?? content.arenas.find((a) => a.id === id)?.name ?? id
  const describe = (m: MatchupOdds) => ({
    fighter: nameOf(m.aId),
    opponent: nameOf(m.bId),
    opponentId: m.bId,
    arena: nameOf(m.arenaId),
    arenaId: m.arenaId,
    fighterWinRate: `${Math.round(m.aWinRate * 100)}%`,
    opponentWinRate: `${Math.round(m.bWinRate * 100)}%`,
    drawRate: `${Math.round((m.draws / m.seeds) * 100)}%`,
    scoreGapBeforeChaos: m.baseGap,
  })

  const engineTools = {
    matchup_odds: tool({
      description:
        'Win odds for two characters in one arena, from the game engine over many seeded battles at the stage chaos level. ' +
        'The only source for odds or who is favored. Counts published, battle-ready abilities.',
      inputSchema: z.object({
        fighterId: z.string().describe('Character _id, e.g. character-puffington-snorkel'),
        opponentId: z.string().describe('Opponent character _id'),
        arenaId: z.string().describe('Arena _id, e.g. arena-underwater'),
      }),
      execute: async ({fighterId, opponentId, arenaId}) =>
        describe(matchupOdds(fighter(fighterId), fighter(opponentId), checkArena(arenaId), chaos, content.rules)),
    }),
    suggest_next_battles: tool({
      description:
        'For one character, ranks every opponent and arena by the game engine: the closest fights, the biggest long shot ' +
        'it can still win, and its safest bet. Use it for "who should I battle next?"',
      inputSchema: z.object({
        fighterId: z.string().describe('Character _id'),
      }),
      execute: async ({fighterId}) => {
        const s = suggestBattles(
          fighter(fighterId),
          content.characters.map((c) => c.fighter),
          arenaIds,
          chaos,
          content.rules,
        )
        return {
          chaos: `${chaos}%`,
          closestFights: s.closest.slice(0, 5).map(describe),
          longShot: s.longShot && describe(s.longShot),
          safestBet: s.safest && describe(s.safest),
        }
      },
    }),
  }

  const mcp = await connectContext(process.env.SANITY_FAN_MCP_NAME || 'brainrot-battle-lab-fans')
  try {
    const model = process.env.OPENROUTER_ASK_MODEL || requiredEnv('OPENROUTER_MODEL')
    const openrouter = createOpenRouter({apiKey: requiredEnv('OPENROUTER_API_KEY')})
    const messages: ModelMessage[] = [
      ...request.history.slice(-MAX_TURNS).map((t) => ({role: t.role, content: t.content.slice(0, MAX_TURN_CHARS)})),
      {role: 'user', content: request.question},
    ]
    const result = streamText({
      model: openrouter(model),
      system: systemPrompt(content, onStage, chaos),
      messages,
      tools: {...(await mcp.tools()), ...engineTools},
      stopWhen: isStepCount(8),
      // Per step, and the model's reasoning counts too. A step cut off mid tool call runs no tools and ends the answer.
      maxOutputTokens: 2000,
    })

    let stepText = ''
    const tools: ToolUse[] = []
    const byCallId = new Map<string, ToolUse>()
    const report = () => onProgress?.(stepText, tools.map((t) => ({...t})))
    for await (const part of result.fullStream) {
      if (part.type === 'start-step') {
        stepText = ''
        report()
      } else if (part.type === 'text-delta') {
        stepText += part.text
        report()
      } else if (part.type === 'tool-call') {
        const use: ToolUse = {tool: part.toolName, input: shorten(part.input, MAX_TOOL_INPUT), output: null}
        tools.push(use)
        byCallId.set(part.toolCallId, use)
        report()
      } else if (part.type === 'tool-result' || part.type === 'tool-error') {
        const use = byCallId.get(part.toolCallId)
        if (use) {
          use.output =
            part.type === 'tool-error' ? `Error: ${shorten(part.error, MAX_TOOL_OUTPUT)}` : shorten(toolText(part.output), MAX_TOOL_OUTPUT)
          report()
        }
      } else if (part.type === 'error') {
        throw part.error
      }
    }

    const answer = (await result.text).trim()
    if (!answer && (await result.finishReason) === 'length') {
      throw new AskError('The guide ran out of room before answering. Try a narrower question.')
    }
    if (!answer) throw new AskError('The guide had nothing to say. Try asking another way.')
    return {
      answer,
      tools,
      model,
    }
  } finally {
    await mcp.close()
  }
}

function systemPrompt(content: GameContent, onStage: GameContent['characters'], chaos: number): string {
  const stageArena = content.arenas.find((a) => a.id === content.demoScenario?.arenaId)
  const arenaLine = stageArena
    ? ` The stage fight is in ${stageArena.name} (_id "${stageArena.id}"), so for who is favored in this match, check that arena only, unless they ask about others.`
    : ''
  const stageLine =
    onStage.length === 2
      ? `On stage right now: ${onStage[0].name} (_id "${onStage[0].id}") vs ${onStage[1].name} (_id "${onStage[1].id}"). "This matchup", "this fight" or "who wins" means them.${arenaLine}`
      : onStage.length === 1
        ? `On stage right now: ${onStage[0].name} (_id "${onStage[0].id}"), waiting for an opponent. "They" or "this character" means them.`
        : 'Nobody is on stage right now. If a question needs a character and names none, ask which one.'
  const roster = content.characters.map((c) => `- ${c.name} (_id "${c.id}")`).join('\n')
  const arenas = content.arenas.map((a) => `- ${a.name} (_id "${a.id}")`).join('\n')
  return [
    'You are the Battle Lab fan guide: a cheerful expert on Brainrot Battle Lab, a card battle game.',
    'The host and audience are watching the battle stage and can ask about any character, matchup or fan story.',
    stageLine,
    '',
    'Where answers come from:',
    "- Official character content (lore, power, arena modifiers, abilities) is in the dataset. Read it with the Context tools. It is canon.",
    '- Fan chatter (rivalries, rumors, tournament recaps, tier-list arguments, quirks) is in the Knowledge Base. Read it with the Context tools.',
    '  It is fan opinion, not fact: say "fans say" or "rumor has it". When chatter contradicts official lore, official lore wins, and say so.',
    "  When fan sources disagree with each other on something the official card doesn't cover (show history, who won what, how a feud began),",
    "  say fans disagree and give each version briefly. Never pick one yourself. When the fan sources agree, give that one answer.",
    `- Odds and who is favored come only from the matchup_odds and suggest_next_battles tools (game engine, ${chaos}% chaos).`,
    '  Never estimate odds yourself or from tournament recaps; past fan tournaments are stories, not odds.',
    '',
    'For "who should I battle next?", call suggest_next_battles, pick one close fight (or the long shot if they want an upset),',
    'name the opponent and the arena, give the win odds, and add a line of rivalry or fan color from the Knowledge Base if there is one.',
    '',
    'Style: two to five short sentences of plain text, playful, family friendly. No markdown at all: no bold, lists, headings or tables.',
    "Answer only the latest question. Earlier turns are context; don't revisit, correct or comment on earlier answers unless asked.",
    'Never mention tools, the dataset, the Knowledge Base, seeds or prompts. Say "the official card" for canon and "fans" or "the forums" for chatter.',
    'Only talk about Brainrot Battle Lab and its characters. Politely decline anything else.',
    'Only these characters and arenas exist; never mention any others:',
    roster,
    arenas,
  ].join('\n')
}

/** Tool calls are shown to everyone on the battle page, shortened so the polled stage stays small. */
const MAX_TOOL_INPUT = 400
const MAX_TOOL_OUTPUT = 700

function shorten(value: unknown, max: number): string {
  const text = typeof value === 'string' ? value : value instanceof Error ? value.message : JSON.stringify(value, null, 1)
  return text.length > max ? `${text.slice(0, max)}…` : text
}

/** MCP tools return {content: [{type: 'text', text}]}; show the text. Engine tools return plain objects. */
function toolText(output: unknown): unknown {
  const content = (output as {content?: unknown})?.content
  if (Array.isArray(content)) {
    const texts = content.flatMap((c) => (c && typeof c === 'object' && typeof c.text === 'string' ? [c.text] : []))
    if (texts.length) return texts.join('\n')
  }
  return output
}
