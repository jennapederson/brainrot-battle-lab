import {redirect} from 'next/navigation'
import {findByNfcId, loadGameContent} from '@/lib/content'
import {isHost} from '@/lib/host'
import {tapCard} from '@/lib/session'

/**
 * What an NFC tag opens. For the host, puts the card on stage on the server,
 * then redirects to its card page, so a reload or restored tab shows the
 * profile without tapping again. Taps only add: a card already on stage
 * stays put. Anyone else, or an unknown tag, just goes to the card page.
 */
export async function GET(_request: Request, {params}: RouteContext<'/tap/[nfcId]'>) {
  const {nfcId} = await params
  if (await isHost()) {
    const character = findByNfcId(await loadGameContent(), nfcId)
    if (character) await tapCard(character.id)
  }
  redirect(`/c/${encodeURIComponent(nfcId)}`)
}
