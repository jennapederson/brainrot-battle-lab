'use client'

import {useState} from 'react'
import {postJson} from '@/lib/use-stage'

export function ResetStageButton() {
  const [message, setMessage] = useState<string | null>(null)
  return (
    <div className="stack">
      <button
        className="button secondary"
        onClick={() =>
          postJson('/api/session/reset').then(
            () => setMessage('Stage cleared.'),
            (e: Error) => setMessage(e.message),
          )
        }
      >
        Clear the stage
      </button>
      {message && <p className="muted">{message}</p>}
    </div>
  )
}
