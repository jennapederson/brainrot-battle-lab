'use client'

import {useEffect, useState} from 'react'
import type {StageState} from '@/lib/session-types'
import {postJson, useStage} from '@/lib/use-stage'

/**
 * Shown on a card page only on the presenter's phone. The tap puts this card
 * on stage (taps are idempotent, so a reload is safe); with both slots filled
 * it shows Fight, then Rematch.
 */
export function PresenterControls({characterId}: {characterId: string}) {
  const {stage} = useStage(1000)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    postJson<StageState>('/api/session/tap', {characterId}).catch((e: Error) => setError(e.message))
  }, [characterId])

  async function run(kind: 'fight' | 'rematch') {
    setBusy(true)
    setError(null)
    try {
      await postJson('/api/fight', {kind})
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
        {slot ? `On stage in slot ${slot}.` : 'Putting this card on stage…'}
      </p>
      {stage && !ready && <p className="muted">Tap a second card to set up the matchup.</p>}
      {ready && (
        <p>
          {stage!.slotA!.name} <span className="muted">vs</span> {stage!.slotB!.name}
        </p>
      )}
      {ready && !fought && (
        <button className="button" disabled={busy} onClick={() => run('fight')}>
          Fight!
        </button>
      )}
      {ready && fought && (
        <button className="button" disabled={busy} onClick={() => run('rematch')}>
          Rematch
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
