'use client'

import type {FighterResult} from '@brainrot/engine'
import type {CardArt} from '@/lib/image'
import type {FightRecord, StageSlot, StageState} from '@/lib/session-types'
import styles from './StageView.module.css'

/**
 * The projected battle: the two slots, the scores and breakdowns, and the
 * verdict. The status line tells the host what to do next, and tells
 * everyone else what the stage is waiting for.
 */
export function StageView({
  stage,
  error,
  host,
  art = {},
}: {
  stage: StageState | null
  error: string | null
  host: boolean
  /** Card art by character ID; a fighter without art shows its initial. */
  art?: Record<string, CardArt>
}) {
  const fight = stage?.lastFight ?? null
  const previous = fight?.kind === 'rematch' ? stage?.previousFight ?? null : null
  const onStage = stage ? Number(Boolean(stage.slotA)) + Number(Boolean(stage.slotB)) : 0

  return (
    <section className={styles.stage}>
      <header className={styles.header}>
        <h1>Brainrot Battle Lab</h1>
        {fight && (
          <p className={styles.scenario}>
            {fight.kind === 'rematch' ? 'Rematch · ' : ''}
            {fight.arenaName} · {fight.result.chaos}% chaos · seed {fight.result.seed}
          </p>
        )}
      </header>

      <div className={styles.matchup}>
        <Fighter side="a" slot={stage?.slotA ?? null} fight={fight} previous={previous} art={art} />
        <div className={styles.vs}>VS</div>
        <Fighter side="b" slot={stage?.slotB ?? null} fight={fight} previous={previous} art={art} />
      </div>

      <footer className={styles.footer}>
        {!stage && !error && 'Connecting…'}
        {stage && onStage === 0 && (host ? 'Tap a card to begin' : 'Waiting for the first fighter')}
        {onStage === 1 && (host ? 'Tap a second card' : 'Waiting for a challenger')}
        {onStage === 2 && !fight && (host ? 'Ready to fight' : 'The fight is about to start')}
        {fight && <Verdict fight={fight} previous={previous} />}
        {error && <span className={styles.error}>{error}</span>}
      </footer>
    </section>
  )
}

function Fighter({
  side,
  slot,
  fight,
  previous,
  art,
}: {
  side: 'a' | 'b'
  slot: StageSlot | null
  fight: FightRecord | null
  previous: FightRecord | null
  art: Record<string, CardArt>
}) {
  const cardArt = slot ? art[slot.characterId] : undefined
  const result = fight?.result[side]
  const won = fight?.result.winner === side
  const before = previous?.result[side]

  return (
    <section className={`${styles.fighter} ${styles[side]} ${won ? styles.won : ''}`}>
      {slot ? (
        <>
          {cardArt ? (
            <img className={styles.art} src={cardArt.src} srcSet={cardArt.srcSet} alt={cardArt.alt} />
          ) : (
            <div className={styles.avatar}>{slot.name.slice(0, 1)}</div>
          )}
          <h2 className={styles.name}>{slot.name}</h2>
          <p className={styles.tagline}>{slot.tagline}</p>
          {result && (
            <>
              <div className={styles.total} key={fight!.at}>
                {result.total}
              </div>
              {before && before.total !== result.total && (
                <p className={styles.before}>was {before.total}</p>
              )}
              <Breakdown result={result} />
              <Revision fight={fight!} previous={previous} characterId={slot.characterId} />
            </>
          )}
        </>
      ) : (
        <div className={styles.empty}>Waiting for a card</div>
      )}
    </section>
  )
}

/** Proof the rematch read new content: the fighter's content revision, and the one before it. */
function Revision({
  fight,
  previous,
  characterId,
}: {
  fight: FightRecord
  previous: FightRecord | null
  characterId: string
}) {
  const now = fight.revisions[characterId]
  const before = previous?.revisions[characterId]
  if (!now) return null
  const changed = before && before !== now
  return (
    <p className={`${styles.revision} ${changed ? styles.changed : ''}`}>
      {changed ? (
        <>
          New content · rev {before.slice(0, 6)} → {now.slice(0, 6)}
        </>
      ) : (
        <>Content rev {now.slice(0, 6)}</>
      )}
    </p>
  )
}

function Breakdown({result}: {result: FighterResult}) {
  const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`)
  return (
    <dl className={styles.breakdown}>
      <dt>Power</dt>
      <dd>{result.power}</dd>
      <dt>Arena</dt>
      <dd>{sign(result.arenaModifier)}</dd>
      {result.abilities.map((ability) => (
        <div key={ability.id} className={styles.ability}>
          <dt>
            {ability.name} <span className={styles.tier}>{ability.tier}</span>
          </dt>
          <dd>{sign(ability.value)}</dd>
        </div>
      ))}
      <dt>Chaos</dt>
      <dd>{sign(result.chaosModifier)}</dd>
    </dl>
  )
}

function Verdict({fight, previous}: {fight: FightRecord; previous: FightRecord | null}) {
  const {result} = fight
  const headline = result.winner === 'draw' ? "It's a draw!" : `${result[result.winner].name} wins!`
  const flipped = previous && previous.result.winner !== result.winner
  const contentChanged =
    previous &&
    Object.entries(fight.revisions).some(([id, rev]) => previous.revisions[id] && previous.revisions[id] !== rev)
  return (
    <div className={styles.verdict} key={fight.at}>
      <strong>{headline}</strong>
      {previous && (
        <span className={styles.subverdict}>
          {flipped
            ? 'Same cards. Same seed. Different content, different outcome.'
            : contentChanged
              ? 'Same cards, same seed. New content, same winner.'
              : 'Same cards, same seed, same content: same result.'}
        </span>
      )}
    </div>
  )
}
