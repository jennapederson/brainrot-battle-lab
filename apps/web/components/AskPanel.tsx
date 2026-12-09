'use client'

import {useState, type FormEvent} from 'react'
import type {AskEvent, AskProgress, ChatTurn, StageState, ToolUse} from '@/lib/session-types'
import {postJson} from '@/lib/use-stage'
import styles from './AskPanel.module.css'

interface AskPanelProps {
  host: boolean
  /** Names of the characters on stage, for the suggested questions. */
  onStage: string[]
  conversation: ChatTurn[]
  /** The question being answered right now and the answer so far, from the stage session. */
  asking: StageState['asking']
  onUpdate: (stage: StageState) => void
}

/**
 * The fan guide, on the battle page: lore, rivalries, rumors, fan history and
 * who to battle next. The host asks; the conversation lives in the stage
 * session, so everyone watching the battle page sees it, read-only. Answers
 * stream in: the host reads them from the /api/ask response, viewers from the
 * stage poll. The guide knows who is on stage, so "this matchup" works.
 */
export function AskPanel({host, onStage, conversation, asking, onUpdate}: AskPanelProps) {
  const [question, setQuestion] = useState('')
  // The host's own question and streamed answer, ahead of the stage poll.
  const [sending, setSending] = useState<AskProgress | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pending = sending ?? asking
  const empty = conversation.length === 0 && !pending
  if (!host && empty) return null

  const [a, b] = onStage
  const suggestions =
    a && b
      ? [`Who's favored, ${a} or ${b}?`, `What do fans say about ${a} vs ${b}?`, 'Any juicy rumors?']
      : a
        ? [`Who should ${a} battle next?`, `Who is ${a}'s biggest rival?`, 'Any juicy rumors?']
        : ['Who are the biggest rivals in the Lab?', 'Any juicy rumors?', 'Who won the tournaments?']

  async function send(text: string) {
    const q = text.trim()
    if (!q || busy || pending) return
    setBusy(true)
    setError(null)
    setQuestion('')
    setSending({question: q, answer: '', tools: []})
    try {
      onUpdate(await streamAsk(q, (answer, tools) => setSending({question: q, answer, tools})))
    } catch (e) {
      setQuestion(q)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSending(null)
      setBusy(false)
    }
  }

  async function clear() {
    setError(null)
    try {
      onUpdate(await postJson<StageState>('/api/ask/clear'))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void send(question)
  }

  return (
    <section className={`panel stack ${styles.panel}`} aria-labelledby="ask-heading">
      <h2 id="ask-heading">{host ? 'Ask the fan guide' : 'The fan guide'}</h2>
      {!empty && (
        <div className={styles.log} aria-live="polite">
          {conversation.map((turn, i) =>
            turn.role === 'user' ? (
              <p key={i} className={styles.user}>
                {turn.content}
              </p>
            ) : (
              <div key={i} className={styles.answer}>
                {turn.tools && turn.tools.length > 0 && <ToolList tools={turn.tools} />}
                <p className={styles.guide}>{turn.content}</p>
              </div>
            ),
          )}
          {pending && (
            <>
              <p className={styles.user}>{pending.question}</p>
              {pending.tools.length > 0 && <ToolList tools={pending.tools} />}
              {pending.answer ? (
                <p className={styles.guide}>{pending.answer}</p>
              ) : (
                <p className={`${styles.guide} muted`}>Checking the fan forums…</p>
              )}
            </>
          )}
        </div>
      )}
      {host && (
        <>
          {empty && (
            <div className={styles.suggestions}>
              {suggestions.map((s) => (
                <button key={s} type="button" className={styles.chip} disabled={busy} onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form className={styles.form} onSubmit={onSubmit}>
            <input
              className={styles.input}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask the fan guide…"
              maxLength={500}
              aria-label="Ask the fan guide a question"
              disabled={busy || Boolean(pending)}
            />
            <button className={styles.send} type="submit" disabled={busy || Boolean(pending) || !question.trim()}>
              Ask
            </button>
          </form>
          {error && <p className="error">{error}</p>}
        </>
      )}
      <div className={styles.footer}>
        <p className={`muted ${styles.note}`}>
          Answers mix official character data with fan chatter. Odds come from the game engine.
        </p>
        {host && conversation.length > 0 && (
          <button type="button" className={styles.clear} disabled={busy || Boolean(pending)} onClick={clear}>
            Clear chat
          </button>
        )}
      </div>
    </section>
  )
}

/** Asks the fan guide, calling `onText` with the answer so far. Resolves with the stage once answered. */
async function streamAsk(question: string, onProgress: (answer: string, tools: ToolUse[]) => void): Promise<StageState> {
  const response = await fetch('/api/ask', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({question}),
  })
  if (!response.ok || !response.body) {
    const data = (await response.json().catch(() => ({}))) as {error?: string}
    throw new Error(data.error ?? `Request failed (${response.status})`)
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const {done, value} = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.trim()) continue
      const event = JSON.parse(line) as AskEvent
      if (event.type === 'progress') onProgress(event.answer, event.tools)
      else if (event.type === 'done') return event.stage
      else throw new Error(event.error)
    }
  }
  throw new Error('The fan guide stopped before answering')
}

/** Where each piece of the answer came from, by tool. */
const TOOL_LABELS: Record<string, {source: string; action: string}> = {
  initial_context: {source: 'Official cards', action: 'Loaded the overview'},
  groq_query: {source: 'Official cards', action: 'Queried the game content'},
  schema_explorer: {source: 'Official cards', action: 'Checked the content model'},
  array_field_reader: {source: 'Official cards', action: 'Read a field'},
  knowledge_base_search: {source: 'Fan chatter', action: 'Searched the fan Knowledge Base'},
  knowledge_base_read: {source: 'Fan chatter', action: 'Read fan Knowledge Base entries'},
  matchup_odds: {source: 'Game engine', action: 'Calculated matchup odds'},
  suggest_next_battles: {source: 'Game engine', action: 'Found the next battles'},
}

/** The lookups behind one answer, each in its own collapsible panel. */
function ToolList({tools}: {tools: ToolUse[]}) {
  return (
    <ul className={styles.tools} aria-label="Lookups behind this answer">
      {tools.map((use, i) => {
        const label = TOOL_LABELS[use.tool] ?? {source: 'Lookup', action: use.tool}
        return (
          <li key={i}>
            <details className={styles.tool}>
              <summary>
                <span className={styles.toolSource}>{label.source}</span>
                {label.action}
                {use.output === null && <span className="muted"> …</span>}
              </summary>
              <div className={styles.toolBody}>
                <span className={styles.toolHeading}>
                  Input <code>{use.tool}</code>
                </span>
                <pre>{use.input}</pre>
                <span className={styles.toolHeading}>Result</span>
                <pre>{use.output ?? 'Waiting…'}</pre>
              </div>
            </details>
          </li>
        )
      })}
    </ul>
  )
}
