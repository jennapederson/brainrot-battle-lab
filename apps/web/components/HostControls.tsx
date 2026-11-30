'use client'

import {useState} from 'react'
import {postJson, useStage} from '@/lib/use-stage'

/**
 * Shown on a card page only on the host's phone: where this card stands, a
 * button to put it on stage or take it off, and with both slots filled,
 * Fight, then Rematch.
 * The NFC tap itself happens in /tap/<nfcId> before the page loads.
 */
export function HostControls({characterId}: {characterId: string}) {
  const {stage} = useStage(1000)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
        <span className="badge">Host</span>{' '}
        {slot ? `On stage in slot ${slot}.` : 'Not on stage.'}
      </p>
      {stage && !slot && (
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
      {slot && (
        <button className="button secondary" disabled={busy} onClick={() => run('/api/session/remove', {characterId})}>
          Remove from stage
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
