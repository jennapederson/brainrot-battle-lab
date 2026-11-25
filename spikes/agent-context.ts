/**
 * De-risk spike: Claude through OpenRouter, grounded with Sanity Context MCP
 * tools, returning a structured ability proposal. The agent never writes.
 *
 *   node spikes/agent-context.ts ["request"]
 *
 * Reads the root .env (the holding place until apps/web exists).
 */
import {createMCPClient} from '@ai-sdk/mcp'
import {createOpenRouter} from '@openrouter/ai-sdk-provider'
import {generateText, hasToolCall, isStepCount, tool} from 'ai'
import {z} from 'zod'

process.loadEnvFile(new URL('../.env', import.meta.url))

function env(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set in the root .env`)
  return value
}

const MCP_NAME = process.env.SANITY_CONTEXT_MCP_NAME ?? 'brainrot-battle-lab'
const mcpUrl = `https://api.sanity.io/v2026-11-03/context/organizations/${env('SANITY_ORG_ID')}/mcp/${MCP_NAME}`

const request =
  process.argv[2] ??
  'Bombardiro Crocodilo struggles underwater. Propose a signature ability that fits its lore for the Underwater arena.'

const proposalSchema = z.object({
  name: z.string().describe('Short ability name'),
  description: z.string().describe('One or two sentences on what the ability does'),
  tier: z.enum(['minor', 'major', 'signature']),
  characterId: z.string().describe('The _id of the character document'),
  arenaIds: z.array(z.string()).min(1).describe('The _id values of the arena documents it applies to'),
  loreRationale: z.string().describe("Why it fits the character's lore, citing the lore"),
})

const mcp = await createMCPClient({
  transport: {
    type: 'http',
    url: mcpUrl,
    headers: {Authorization: `Bearer ${env('SANITY_CONTEXT_TOKEN')}`},
  },
})

try {
  const contextTools = await mcp.tools()
  console.log(`Context tools: ${Object.keys(contextTools).join(', ')}\n`)

  const openrouter = createOpenRouter({apiKey: env('OPENROUTER_API_KEY')})

  const result = await generateText({
    model: openrouter(env('OPENROUTER_MODEL')),
    system: [
      'You design abilities for a card battle game whose content lives in Sanity.',
      'Use the Context tools to read the character, the arenas and the game rules before proposing.',
      "Ground the ability in the character's lore. Use real document _id values.",
      'Finish by calling submit_proposal exactly once. You cannot write content.',
    ].join(' '),
    prompt: request,
    tools: {
      ...contextTools,
      submit_proposal: tool({
        description: 'Submit the final ability proposal for an editor to review',
        inputSchema: proposalSchema,
        // No execute: calling this ends the run, and the app reads the input.
      }),
    },
    stopWhen: [hasToolCall('submit_proposal'), isStepCount(12)],
  })

  for (const [i, step] of result.steps.entries()) {
    for (const call of step.toolCalls) {
      const input = JSON.stringify(call.input)
      console.log(`step ${i + 1}: ${call.toolName} ${input.length > 160 ? input.slice(0, 160) + '…' : input}`)
    }
  }

  const call = result.steps.flatMap((s) => s.toolCalls).find((c) => c.toolName === 'submit_proposal')
  if (!call) {
    console.error('\nNo proposal submitted. Final text:\n' + result.text)
    process.exitCode = 1
  } else {
    const proposal = proposalSchema.parse(call.input)
    console.log('\nProposal:\n' + JSON.stringify(proposal, null, 2))
  }
  console.log(`\nSteps: ${result.steps.length}, tokens: ${result.totalUsage.totalTokens ?? '?'}`)
} finally {
  await mcp.close()
}
