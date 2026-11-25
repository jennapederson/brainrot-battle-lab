import {presenterAction} from '@/lib/api'
import {fight} from '@/lib/session'

export async function POST(request: Request) {
  const {kind} = (await request.json().catch(() => ({}))) as {kind?: unknown}
  return presenterAction(() => fight(kind === 'rematch' ? 'rematch' : 'fight'))
}
