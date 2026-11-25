import Link from 'next/link'
import {Suspense} from 'react'
import {isPresenter} from '@/lib/presenter'

export default function Home() {
  return (
    <main className="stack">
      <h1>Brainrot Battle Lab</h1>
      <p className="muted">Tap two cards, fight, change the content, rematch.</p>
      <Suspense fallback={<p className="muted">Checking this device…</p>}>
        <PresenterStatus />
      </Suspense>
      <nav className="stack">
        <Link href="/stage">Stage view</Link>
        {process.env.NODE_ENV !== 'production' && <Link href="/dev/cards">Card taps (NFC mock)</Link>}
      </nav>
    </main>
  )
}

async function PresenterStatus() {
  return (await isPresenter()) ? (
    <p className="badge">This device is the presenter. Card taps control the stage.</p>
  ) : (
    <p className="muted">
      Not the presenter. Open <code>/stage/join?key=…</code> with the <code>PRESENTER_KEY</code> from{' '}
      <code>apps/web/.env</code> to control the stage from this device.
    </p>
  )
}
