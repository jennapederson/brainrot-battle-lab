import {hostAction} from '@/lib/api'
import {resetStage} from '@/lib/session'

export async function POST() {
  return hostAction(resetStage)
}
