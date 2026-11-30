'use client'

import {useEffect, useState} from 'react'
import type {StageState} from '@/lib/session-types'
import {postJson, useStage} from '@/lib/use-stage'

/**
 * Shown on a card page only on the presenter's phone. With tapOnLoad (an NFC
 * tap), opening the page puts this card on stage; taps are idempotent, so a
 * reload is safe. Without it, a button does the tap. With both slots filled it
 * shows Fight, then Rematch.
 */
export function PresenterControls({characterId, tapOnLoad}: {characterId: string; tapOnLoad: boolean}) {
  const {stage} = useStage(1000)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!tapOnLoad) return
    postJson<StageState>('/api/session/tap', {characterId}).catch((e: Error) => setError(e.message))
  }, [characterId, tapOnLoad])

  async function run(url: string, body: unknown) {
    setBusy(true)
    setError(null)
    try {
      await postJson(url, body)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const slot =
    stage?.slotA?.characterId === characterId ? 'A' : stage?.slotB?.characterId === characterId ? 'B' : null
  const ready = Boolean(stage?.slotA && stage?.slotB)
  const fought = Boolean(stage?.lastFight)

  return (
    <div className="panel stack">
      <p>
        <span className="badge">Presenter</span>{' '}
        {slot ? `On stage in slot ${slot}.` : tapOnLoad ? 'Putting this card on stage…' : 'Not on stage.'}
      </p>
      {stage && !slot && !tapOnLoad && (
        <button className="button" disabled={busy} onClick={() => run('/api/session/tap', {characterId})}>
          Put on stage
        </button>
      )}
      {stage && !ready && <p className="muted">Tap a second card to set up the matchup.</p>}
      {ready && (
        <p>
          {stage!.slotA!.name} <span className="muted">vs</span> {stage!.slotB!.name}
        </p>
      )}
      {ready && !fought && (
        <button className="button" disabled={busy} onClick={() => run('/api/fight', {kind: 'fight'})}>
          Fight!
        </button>
      )}
      {ready && fought && (
        <button className="button" disabled={busy} onClick={() => run('/api/fight', {kind: 'rematch'})}>
          Rematch
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
