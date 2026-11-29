import 'server-only'
import {createMCPClient} from '@ai-sdk/mcp'
import {createOpenRouter} from '@openrouter/ai-sdk-provider'
import {
  isTier,
  validateAbility,
  type AbilityProposal,
  type GameContent,
  type Tier,
  type ValidationResult,
} from '@brainrot/engine'
import {generateText, hasToolCall, isStepCount, tool} from 'ai'
import {z} from 'zod'
import {findById, loadGameContent} from './content'
import {requiredEnv} from './sanity'

/**
 * The ability agent. It reads content only through Sanity Context (read-only
 * MCP), runs on Claude through OpenRouter, and returns a proposal. It never
 * writes: the editor creates the draft in the Control Room.
 */

export interface AgentRequest {
  characterId: string
  arenaId: string
  tier: Tier
  /** Optional direction from the editor, e.g. "something sneaky". */
  note?: string
}

export interface AgentProposal extends AbilityProposal {
  loreRationale: string
}

export interface AgentStep {
  tool: string
  input: string
}

export interface AgentResult {
  proposal: AgentProposal
  validation: ValidationResult
  /** The Context tools the agent called, in order, for the review screen. */
  steps: AgentStep[]
  model: string
}

export class AgentError extends Error {}

const proposalSchema = z.object({
  name: z.string().describe('Short, punchy ability name (2 to 5 words)'),
  description: z
    .string()
    .describe('One or two sentences of flavor describing what the character does'),
  loreRationale: z
    .string()
    .describe("Why the ability fits, quoting or citing the character's lore and the arena description"),
})

export function parseAgentRequest(body: unknown): AgentRequest {
  const b = (body ?? {}) as Record<string, unknown>
  if (typeof b.characterId !== 'string' || !b.characterId) throw new AgentError('characterId is required')
  if (typeof b.arenaId !== 'string' || !b.arenaId) throw new AgentError('arenaId is required')
  if (typeof b.tier !== 'string' || !isTier(b.tier)) throw new AgentError('tier must be minor, major or signature')
  const note = typeof b.note === 'string' && b.note.trim() ? b.note.trim().slice(0, 500) : undefined
  return {characterId: b.characterId, arenaId: b.arenaId, tier: b.tier, note}
}

export async function proposeAbility(request: AgentRequest): Promise<AgentResult> {
  const content = await loadGameContent()
  const character = findById(content, request.characterId)
  const arena = content.arenas.find((a) => a.id === request.arenaId)
  if (!arena) throw new AgentError(`Unknown arena "${request.arenaId}"`)

  const mcpName = process.env.SANITY_CONTEXT_MCP_NAME || 'brainrot-battle-lab'
  const mcp = await createMCPClient({
    transport: {
      type: 'http',
      url: `https://api.sanity.io/v2026-11-03/context/organizations/${requiredEnv('SANITY_ORG_ID')}/mcp/${mcpName}`,
      headers: {Authorization: `Bearer ${requiredEnv('SANITY_CONTEXT_TOKEN')}`},
    },
  })

  try {
    const model = requiredEnv('OPENROUTER_MODEL')
    const openrouter = createOpenRouter({apiKey: requiredEnv('OPENROUTER_API_KEY')})
    const result = await generateText({
      model: openrouter(model),
      system: systemPrompt(content),
      prompt: [
        `Propose a ${request.tier} ability for ${character.name} (_id "${character.id}")`,
        `for the ${arena.name} arena (_id "${arena.id}").`,
        request.note ? `The editor's direction: ${request.note}` : '',
      ].join(' '),
      tools: {
        ...(await mcp.tools()),
        submit_proposal: tool({
          description: 'Submit the final ability proposal for the editor to review. Call exactly once.',
          inputSchema: proposalSchema,
          // No execute: calling it ends the run and the route reads its input.
        }),
      },
      stopWhen: [hasToolCall('submit_proposal'), isStepCount(8)],
    })

    const calls = result.steps.flatMap((step) => step.toolCalls)
    const submitted = calls.find((call) => call.toolName === 'submit_proposal')
    if (!submitted) throw new AgentError('The agent finished without submitting a proposal. Try again.')
    const {name, description, loreRationale} = proposalSchema.parse(submitted.input)

    // Character, arena and tier come from the editor's request, not the model.
    const proposal: AgentProposal = {
      name: name.trim(),
      description: description.trim(),
      loreRationale: loreRationale.trim(),
      tier: request.tier,
      characterId: character.id,
      arenaIds: [arena.id],
    }
    const validation = validateAbility(proposal, {
      rules: content.rules,
      characterIds: content.characters.map((c) => c.id),
      arenaIds: content.arenas.map((a) => a.id),
      existingAbilities: character.fighter.abilities,
    })

    return {
      proposal,
      validation,
      steps: calls
        .filter((call) => call.toolName !== 'submit_proposal')
        .map((call) => ({tool: call.toolName, input: summarize(call.input)})),
      model,
    }
  } finally {
    await mcp.close()
  }
}

function systemPrompt(content: GameContent): string {
  const {tierValues} = content.rules
  return [
    'You design abilities for Brainrot Battle Lab, a card battle game whose content lives in Sanity.',
    'Use the Context tools to read the character, the arena and the game rules before proposing.',
    "Ground the ability in the character's lore and the arena's description; cite them in the rationale.",
    `Game mechanics are fixed: an ability only adds a flat bonus to its character's score in its arena (minor +${tierValues.minor}, major +${tierValues.major}, signature +${tierValues.signature}).`,
    'Abilities never target, weaken or affect the opponent, cards, turns or anything else, so never describe such effects.',
    'Write the description as flavor for that flat bonus. Keep it family friendly.',
    'Keep the rationale to two or three sentences about the lore and the arena; never discuss game rules, bonuses or modifiers in it.',
    'You cannot write content. Finish by calling submit_proposal exactly once.',
  ].join(' ')
}

function summarize(input: unknown): string {
  const text = typeof input === 'string' ? input : JSON.stringify(input)
  return text.length > 200 ? `${text.slice(0, 200)}…` : text
}
