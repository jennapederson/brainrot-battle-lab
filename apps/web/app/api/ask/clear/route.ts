import {hostAction} from '@/lib/api'
import {clearConversation} from '@/lib/session'

/** Host only: empties the fan guide conversation for everyone. */
export async function POST() {
  return hostAction(clearConversation)
}
