import {hostAction} from '@/lib/api'
import {removeCard, StageError} from '@/lib/session'

export async function POST(request: Request) {
  const {characterId} = (await request.json().catch(() => ({}))) as {characterId?: unknown}
  return hostAction(() => {
    if (typeof characterId !== 'string') throw new StageError('characterId is required')
    return removeCard(characterId)
  })
}
