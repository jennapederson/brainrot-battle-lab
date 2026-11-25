import {presenterAction} from '@/lib/api'
import {StageError, tapCard} from '@/lib/session'

export async function POST(request: Request) {
  const {characterId} = (await request.json().catch(() => ({}))) as {characterId?: unknown}
  return presenterAction(() => {
    if (typeof characterId !== 'string') throw new StageError('characterId is required')
    return tapCard(characterId)
  })
}
