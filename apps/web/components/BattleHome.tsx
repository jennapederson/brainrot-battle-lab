'use client'

import Link from 'next/link'
import {useState} from 'react'
import type {CardArt} from '@/lib/image'
import type {StageState} from '@/lib/session-types'
import {postJson, useStage} from '@/lib/use-stage'
import {AskPanel} from './AskPanel'
import styles from './BattleHome.module.css'
import {StageView} from './StageView'

export interface DirectoryCard {
  id: string
  nfcId: string
  name: string
  tagline: string
  power: number
  arenaModifiers: {arenaName: string; value: number}[]
  art: CardArt | null
  stageArt: CardArt | null
}

/**
 * The home page: the battle stage on top, the host's Fight, Rematch and
 * Clear controls below it, the fan guide chat (the host asks, everyone sees
 * the conversation), then a directory of the cards that can battle.
 * Polls /api/session so it follows taps from the host's phone too.
 */
export function BattleHome({host, cards}: {host: boolean; cards: DirectoryCard[]}) {
  const {stage, error, update} = useStage(500)
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function run(name: string, url: string, body?: unknown) {
    setBusy(name)
    setActionError(null)
    try {
      await postJson<StageState>(url, body)
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  const stageArt = Object.fromEntries(cards.flatMap((c) => (c.stageArt ? [[c.id, c.stageArt]] : [])))
  const ready = Boolean(stage?.slotA && stage?.slotB)
  const fought = Boolean(stage?.lastFight)
  const slotOf = (id: string) =>
    stage?.slotA?.characterId === id ? 'A' : stage?.slotB?.characterId === id ? 'B' : null

  return (
    <div className={styles.page}>
      <StageView stage={stage} error={error} host={host} art={stageArt} />

      {host && (
        <div className={styles.controls}>
          {ready && !fought && (
            <button className="button" disabled={Boolean(busy)} onClick={() => run('fight', '/api/fight', {kind: 'fight'})}>
              Fight!
            </button>
          )}
          {ready && fought && (
            <button className="button" disabled={Boolean(busy)} onClick={() => run('rematch', '/api/fight', {kind: 'rematch'})}>
              Rematch
            </button>
          )}
          {(stage?.slotA || stage?.slotB) && (
            <button
              className={`button secondary ${styles.clear}`}
              disabled={Boolean(busy)}
              onClick={() => run('clear', '/api/session/reset')}
            >
              Clear stage
            </button>
          )}
          {actionError && <p className="error">{actionError}</p>}
        </div>
      )}

      <div className={styles.ask}>
        <AskPanel
          host={host}
          onStage={[stage?.slotA, stage?.slotB].flatMap((s) => (s ? [s.name] : []))}
          conversation={stage?.conversation ?? []}
          asking={stage?.asking ?? null}
          onUpdate={update}
        />
      </div>

      <section className={styles.directory}>
        <h2>The cards</h2>
        <p className="muted">
          {host
            ? 'Tap a card to put it on stage. Tap it again to take it off.'
            : 'Tap a card to see its profile.'}
        </p>
        <ul className={styles.grid}>
          {cards.map((card) => {
            const slot = slotOf(card.id)
            const tile = (
              <>
                <div className={styles.art} aria-hidden>
                  {card.art ? (
                    <img className={styles.artImage} src={card.art.src} srcSet={card.art.srcSet} alt="" loading="lazy" />
                  ) : (
                    <span>{card.name.slice(0, 1)}</span>
                  )}
                  {slot && <span className={styles.onStage}>Slot {slot}</span>}
                </div>
                <div className={styles.info}>
                  <strong>{card.name}</strong>
                  {card.tagline && <span className="muted">{card.tagline}</span>}
                  <span className={styles.stats}>
                    <span className="badge">Power {card.power}</span>
                    {card.arenaModifiers.map((m) => (
                      <span key={m.arenaName} className="badge">
                        {m.arenaName} {m.value >= 0 ? `+${m.value}` : m.value}
                      </span>
                    ))}
                  </span>
                </div>
              </>
            )
            return (
              <li key={card.id}>
                {host ? (
                  <button
                    className={`${styles.card} ${slot ? styles.selected : ''}`}
                    aria-label={slot ? `Remove ${card.name} from stage (slot ${slot})` : `Put ${card.name} on stage`}
                    disabled={Boolean(busy)}
                    onClick={() =>
                      slot
                        ? run(`remove-${card.id}`, '/api/session/remove', {characterId: card.id})
                        : run(`tap-${card.id}`, '/api/session/tap', {characterId: card.id})
                    }
                  >
                    {tile}
                  </button>
                ) : (
                  <Link className={`${styles.card} ${slot ? styles.selected : ''}`} href={`/c/${encodeURIComponent(card.nfcId)}`}>
                    {tile}
                  </Link>
                )}
                {host && (
                  <Link className={styles.profileLink} href={`/c/${encodeURIComponent(card.nfcId)}`}>
                    Card page
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
