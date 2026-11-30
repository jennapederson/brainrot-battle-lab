import 'server-only'
import {isHost} from './host'
import {StageError} from './session'

/** Runs a host-only action and maps expected errors to JSON responses. */
export async function hostAction(action: () => Promise<unknown>): Promise<Response> {
  if (!(await isHost())) {
    return Response.json({error: 'Only the host can control the stage'}, {status: 403})
  }
  try {
    return Response.json(await action())
  } catch (error) {
    if (error instanceof StageError) {
      return Response.json({error: error.message}, {status: 409})
    }
    console.error(error)
    return Response.json({error: 'Something went wrong'}, {status: 500})
  }
}
