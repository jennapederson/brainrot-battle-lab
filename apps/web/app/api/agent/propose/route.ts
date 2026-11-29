import {timingSafeEqual} from 'node:crypto'
import {AgentError, parseAgentRequest, proposeAbility} from '@/lib/agent'
import {requiredEnv} from '@/lib/sanity'

/**
 * Called by the Battle Control Room (a different origin), so it answers CORS
 * for the origins in AGENT_ALLOWED_ORIGINS and checks a shared secret header.
 * The shared secret is fine locally; check the editor's Sanity session before
 * hosting.
 */

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? ''
  const allowed = (process.env.AGENT_ALLOWED_ORIGINS || 'http://localhost:3334')
    .split(',')
    .map((o) => o.trim())
  return allowed.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'content-type, x-agent-secret',
        Vary: 'Origin',
      }
    : {}
}

function secretOk(request: Request): boolean {
  const expected = Buffer.from(requiredEnv('AGENT_SHARED_SECRET'))
  const actual = Buffer.from(request.headers.get('x-agent-secret') ?? '')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export function OPTIONS(request: Request) {
  return new Response(null, {status: 204, headers: corsHeaders(request)})
}

export async function POST(request: Request) {
  const headers = corsHeaders(request)
  if (!secretOk(request)) {
    return Response.json({error: 'Missing or wrong agent secret'}, {status: 401, headers})
  }
  try {
    const agentRequest = parseAgentRequest(await request.json().catch(() => null))
    return Response.json(await proposeAbility(agentRequest), {headers})
  } catch (error) {
    if (error instanceof AgentError) {
      return Response.json({error: error.message}, {status: 422, headers})
    }
    console.error(error)
    return Response.json({error: 'The agent failed. Check the web app logs.'}, {status: 500, headers})
  }
}
