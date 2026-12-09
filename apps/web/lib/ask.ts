import 'server-only'
import {createOpenRouter} from '@openrouter/ai-sdk-provider'
import {matchupOdds, suggestBattles, type GameContent, type MatchupOdds} from '@brainrot/engine'
import {generateText, isStepCount, tool, type ModelMessage} from 'ai'
import {z} from 'zod'
import {loadGameContent} from './content'
import {connectContext} from './context-mcp'
import {requiredEnv} from './sanity'

/**
 * The Ask agent, on the battle page. It reads fan chatter (a Context
 * Knowledge Base) and live game content (the dataset) through a read-only
 * Context endpoint, and gets matchup odds from the deterministic engine. It
 * recommends battles; the engine still decides every outcome.
 */

export interface AskTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface AskRequest {
  /** Character IDs currently on stage (zero to two), so "this matchup" has a meaning. */
  onStage: string[]
  question: string
  /** Earlier turns of this conversation, oldest first. */
  history: AskTurn[]
}

export interface AskResult {
  answer: string
  /** The tools the agent called, in order. */
  steps: {tool: string; input: string}[]
  model: string
}

export class AskError extends Error {}

const MAX_QUESTION = 500
const MAX_TURNS = 6
const MAX_TURN_CHARS = 1500
/** Chaos for odds when the game rules have no demo scenario. */
const DEFAULT_CHAOS = 65

export function parseAskRequest(body: unknown): AskRequest {
  const b = (body ?? {}) as Record<string, unknown>
  const onStage = (Array.isArray(b.onStage) ? b.onStage : [])
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 2)
  const question = typeof b.question === 'string' ? b.question.trim() : ''
  if (!question) throw new AskError('Ask a question first')
  if (question.length > MAX_QUESTION) throw new AskError(`Keep questions under ${MAX_QUESTION} characters`)
  const history = (Array.isArray(b.history) ? b.history : [])
    .filter(
      (t): t is AskTurn =>
        !!t &&
        typeof t === 'object' &&
        ((t as AskTurn).role === 'user' || (t as AskTurn).role === 'assistant') &&
        typeof (t as AskTurn).content === 'string',
    )
    .slice(-MAX_TURNS)
    .map((t) => ({role: t.role, content: t.content.slice(0, MAX_TURN_CHARS)}))
  return {onStage, question, history}
}

export async function ask(request: AskRequest): Promise<AskResult> {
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
      ...request.history.map((t) => ({role: t.role, content: t.content})),
      {role: 'user', content: request.question},
    ]
    const result = await generateText({
      model: openrouter(model),
      system: systemPrompt(content, onStage, chaos),
      messages,
      tools: {...(await mcp.tools()), ...engineTools},
      stopWhen: isStepCount(8),
      maxOutputTokens: 600,
    })

    const answer = result.text.trim()
    if (!answer) throw new AskError('The guide had nothing to say. Try asking another way.')
    return {
      answer,
      steps: result.steps
        .flatMap((step) => step.toolCalls)
        .map((call) => ({tool: call.toolName, input: summarize(call.input)})),
      model,
    }
  } finally {
    await mcp.close()
  }
}

function systemPrompt(content: GameContent, onStage: GameContent['characters'], chaos: number): string {
  const stageLine =
    onStage.length === 2
      ? `On stage right now: ${onStage[0].name} (_id "${onStage[0].id}") vs ${onStage[1].name} (_id "${onStage[1].id}"). "This matchup", "this fight" or "who wins" means them.`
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
    'Never mention tools, the dataset, the Knowledge Base, seeds or prompts. Say "the official card" for canon and "fans" or "the forums" for chatter.',
    'Only talk about Brainrot Battle Lab and its characters. Politely decline anything else.',
    'Only these characters and arenas exist; never mention any others:',
    roster,
    arenas,
  ].join('\n')
}

function summarize(input: unknown): string {
  const text = typeof input === 'string' ? input : JSON.stringify(input)
  return text.length > 200 ? `${text.slice(0, 200)}…` : text
}
