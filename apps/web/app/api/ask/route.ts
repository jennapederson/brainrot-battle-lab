import {ask, AskError, parseAskRequest} from '@/lib/ask'
import {rateLimiter} from '@/lib/rate-limit'

/**
 * Public: anyone on the battle page can ask the fan guide a question. Each call
 * costs a model run, so questions are capped and each client is rate limited.
 */

const allow = rateLimiter(8, 60_000)

export async function POST(request: Request) {
  const client = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!allow(client)) {
    return Response.json({error: 'Too many questions. Give it a minute and try again.'}, {status: 429})
  }
  try {
    const askRequest = parseAskRequest(await request.json().catch(() => null))
    return Response.json(await ask(askRequest))
  } catch (error) {
    if (error instanceof AskError) {
      return Response.json({error: error.message}, {status: 422})
    }
    console.error(error)
    return Response.json({error: 'The fan guide is unavailable right now.'}, {status: 500})
  }
}
