'use client'

import {useState, type FormEvent} from 'react'
import styles from './AskPanel.module.css'

interface Turn {
  role: 'user' | 'assistant'
  content: string
}

/**
 * Ask the fan guide, on the battle page: lore, rivalries, rumors, fan history
 * and who to battle next. It knows who is on stage, so "this matchup" works.
 * Answers come from /api/ask; the conversation lives only in this page.
 */
export function AskPanel({onStage}: {onStage: {characterId: string; name: string}[]}) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [a, b] = onStage
  const suggestions =
    a && b
      ? [`Who's favored, ${a.name} or ${b.name}?`, `What do fans say about ${a.name} vs ${b.name}?`, 'Any juicy rumors?']
      : a
        ? [`Who should ${a.name} battle next?`, `Who is ${a.name}'s biggest rival?`, 'Any juicy rumors?']
        : ['Who are the biggest rivals in the Lab?', 'Any juicy rumors?', 'Who won the tournaments?']

  async function send(text: string) {
    const q = text.trim()
    if (!q || busy) return
    setBusy(true)
    setError(null)
    setQuestion('')
    const history = turns
    setTurns([...history, {role: 'user', content: q}])
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({onStage: onStage.map((c) => c.characterId), question: q, history}),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`)
      setTurns([...history, {role: 'user', content: q}, {role: 'assistant', content: body.answer}])
    } catch (e) {
      setTurns(history)
      setQuestion(q)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void send(question)
  }

  return (
    <section className={`panel stack ${styles.panel}`} aria-labelledby="ask-heading">
      <h2 id="ask-heading">Ask the fan guide</h2>
      {turns.length > 0 && (
        <div className={styles.log} aria-live="polite">
          {turns.map((turn, i) => (
            <p key={i} className={turn.role === 'user' ? styles.user : styles.guide}>
              {turn.content}
            </p>
          ))}
          {busy && <p className={`${styles.guide} muted`}>Checking the fan forums…</p>}
        </div>
      )}
      {turns.length === 0 && (
        <div className={styles.suggestions}>
          {suggestions.map((s) => (
            <button key={s} type="button" className={styles.chip} disabled={busy} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {turns.length === 0 && busy && <p className="muted">Checking the fan forums…</p>}
      <form className={styles.form} onSubmit={onSubmit}>
        <input
          className={styles.input}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask the fan guide…"
          maxLength={500}
          aria-label="Ask the fan guide a question"
          disabled={busy}
        />
        <button className={styles.send} type="submit" disabled={busy || !question.trim()}>
          Ask
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      <p className={`muted ${styles.note}`}>
        Answers mix official character data with fan chatter. Odds come from the game engine.
      </p>
    </section>
  )
}
