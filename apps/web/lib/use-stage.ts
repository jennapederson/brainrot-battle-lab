'use client'

import {useCallback, useEffect, useState} from 'react'
import type {StageState} from './session-types'

/**
 * Polls /api/session. The stage view and card page both use it. `update`
 * takes a newer stage from an action's response without waiting for a poll.
 */
export function useStage(intervalMs = 500): {
  stage: StageState | null
  error: string | null
  update: (next: StageState) => void
} {
  const [stage, setStage] = useState<StageState | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>

    async function poll() {
      try {
        const response = await fetch('/api/session', {cache: 'no-store'})
        if (!response.ok) throw new Error(`Session request failed (${response.status})`)
        const next = (await response.json()) as StageState
        if (!cancelled) {
          setStage((prev) => (prev?.updatedAt === next.updatedAt ? prev : next))
          setError(null)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (!cancelled) timer = setTimeout(poll, intervalMs)
      }
    }
    poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [intervalMs])

  const update = useCallback((next: StageState) => {
    setStage((prev) => (prev?.updatedAt && next.updatedAt && prev.updatedAt > next.updatedAt ? prev : next))
  }, [])

  return {stage, error, update}
}

export async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as T & {error?: string}
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`)
  return data
}
