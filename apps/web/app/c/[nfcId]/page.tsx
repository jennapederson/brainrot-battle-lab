import {notFound} from 'next/navigation'
import {Suspense} from 'react'
import {PresenterControls} from '@/components/PresenterControls'
import {findByNfcId, loadGameContent} from '@/lib/content'
import {isPresenter} from '@/lib/presenter'

/** What an NFC card opens: the character profile, plus stage controls for the presenter. */
export default function CardPage({params}: PageProps<'/c/[nfcId]'>) {
  return (
    <main>
      <Suspense fallback={<p className="muted">Loading card…</p>}>
        <Card params={params} />
      </Suspense>
    </main>
  )
}

async function Card({params}: Pick<PageProps<'/c/[nfcId]'>, 'params'>) {
  const {nfcId} = await params
  const [content, presenter] = await Promise.all([loadGameContent(), isPresenter()])
  const character = findByNfcId(content, nfcId)
  if (!character) notFound()

  const {fighter} = character
  const arenaName = (id: string) => content.arenas.find((a) => a.id === id)?.name ?? id

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="avatar" aria-hidden>
          {character.name.slice(0, 1)}
        </div>
        <h1>{character.name}</h1>
        {character.tagline && <p className="muted">{character.tagline}</p>}
        <p>
          <span className="badge">Power {fighter.power}</span>{' '}
          {fighter.arenaModifiers.map((m) => (
            <span key={m.arenaId} className="badge">
              {arenaName(m.arenaId)} {m.value >= 0 ? `+${m.value}` : m.value}
            </span>
          ))}
        </p>
        {character.lore && <p>{character.lore}</p>}
        {fighter.abilities.filter((a) => a.battleReady).length > 0 && (
          <div className="stack">
            <h3>Abilities</h3>
            {fighter.abilities
              .filter((a) => a.battleReady)
              .map((a) => (
                <p key={a.id}>
                  <strong>{a.name}</strong> <span className="badge">{a.tier}</span>{' '}
                  <span className="muted">{a.arenaIds.map(arenaName).join(', ')}</span>
                </p>
              ))}
          </div>
        )}
      </div>
      {presenter && <PresenterControls characterId={character.id} />}
    </div>
  )
}
