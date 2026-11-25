import 'server-only'
import {isPresenter} from './presenter'
import {StageError} from './session'

/** Runs a presenter-only action and maps expected errors to JSON responses. */
export async function presenterAction(action: () => Promise<unknown>): Promise<Response> {
  if (!(await isPresenter())) {
    return Response.json({error: 'Only the presenter can control the stage'}, {status: 403})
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
