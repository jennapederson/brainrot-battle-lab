import {ask, AskError, parseQuestion} from '@/lib/ask'
import {isHost} from '@/lib/host'
import {rateLimiter} from '@/lib/rate-limit'
import {cancelQuestion, finishQuestion, startQuestion, StageError, streamAnswer} from '@/lib/session'
import type {AskEvent} from '@/lib/session-types'

/**
 * Host only: the host asks the fan guide from the battle page. The answer
 * streams back as newline-delimited JSON (AskEvent). The question and the
 * answer so far also go into the stage session, so every viewer of the
 * battle page follows along. The guide knows who is on stage and what was
 * said before. Each call costs a model run, so it is also rate limited.
 */

const allow = rateLimiter(8, 60_000)

export async function POST(request: Request) {
  if (!(await isHost())) {
    return Response.json({error: 'Only the host can ask the fan guide'}, {status: 403})
  }
  const client = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!allow(client)) {
    return Response.json({error: 'Too many questions. Give it a minute and try again.'}, {status: 429})
  }

  let question: string
  let stage
  try {
    question = parseQuestion(await request.json().catch(() => null))
    stage = await startQuestion(question)
  } catch (error) {
    if (error instanceof AskError) return Response.json({error: error.message}, {status: 422})
    if (error instanceof StageError) return Response.json({error: error.message}, {status: 409})
    throw error
  }

  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      // The answer finishes even if the host's page goes away, so viewers see all of it.
      const send = (event: AskEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
        } catch {}
      }
      try {
        const result = await ask(
          {
            onStage: [stage.slotA, stage.slotB].flatMap((s) => (s ? [s.characterId] : [])),
            question,
            history: stage.conversation,
          },
          (answer, tools) => {
            void streamAnswer(answer, tools)
            send({type: 'progress', answer, tools})
          },
        )
        send({type: 'done', stage: await finishQuestion(question, result.answer, result.tools)})
      } catch (error) {
        await cancelQuestion()
        if (!(error instanceof AskError)) console.error(error)
        send({type: 'error', error: error instanceof AskError ? error.message : 'The fan guide is unavailable right now.'})
      } finally {
        try {
          controller.close()
        } catch {}
      }
    },
  })
  return new Response(body, {
    headers: {'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store'},
  })
}
