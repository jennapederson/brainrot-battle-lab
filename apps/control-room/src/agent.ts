import type {Tier, ValidationResult} from '@brainrot/engine'

/** Calls the agent route in the web app. Types mirror apps/web/lib/agent.ts. */

export interface AgentRequest {
  characterId: string
  arenaId: string
  tier: Tier
  note?: string
}

export interface AgentProposal {
  name: string
  description: string
  loreRationale: string
  tier: Tier
  characterId: string
  arenaIds: string[]
}

export interface AgentResult {
  proposal: AgentProposal
  validation: ValidationResult
  steps: {tool: string; input: string}[]
  model: string
}

// The web app's dev server (`npm run web:dev`).
const AGENT_URL = 'http://localhost:3000/api/agent/propose'

export async function requestProposal(request: AgentRequest): Promise<AgentResult> {
  const secret = process.env.SANITY_APP_AGENT_SECRET
  if (!secret) throw new Error('Set SANITY_APP_AGENT_SECRET in apps/control-room/.env')
  const response = await fetch(AGENT_URL, {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-agent-secret': secret},
    body: JSON.stringify(request),
  })
  const data = (await response.json().catch(() => ({}))) as AgentResult & {error?: string}
  if (!response.ok) throw new Error(data.error ?? `Agent request failed (${response.status})`)
  return data
}
