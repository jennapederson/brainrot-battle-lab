import Link from 'next/link'
import {notFound} from 'next/navigation'
import {Suspense} from 'react'
import {ResetStageButton} from '@/components/ResetStageButton'
import {loadGameContent} from '@/lib/content'

/**
 * NFC mock for development: each link is what a card's tag opens. Become the
 * presenter first (/stage/join?key=…) so taps control the stage.
 */
export default function DevCardsPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <main className="stack">
      <h1>Card taps (NFC mock)</h1>
      <p className="muted">
        Each link opens what that card&apos;s NFC tag will open. Keep <Link href="/stage">the stage</Link>{' '}
        open in another window.
      </p>
      <Suspense fallback={<p className="muted">Loading cards…</p>}>
        <CardLinks />
      </Suspense>
      <ResetStageButton />
    </main>
  )
}

async function CardLinks() {
  const content = await loadGameContent()
  return (
    <ul className="stack">
      {content.characters.map((c) => (
        <li key={c.id}>
          <Link href={`/c/${encodeURIComponent(c.nfcId)}`}>
            Tap {c.name} <span className="muted">(/c/{c.nfcId})</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
