import {notFound} from 'next/navigation'
import {Suspense} from 'react'
import {PresenterControls} from '@/components/PresenterControls'
import {findByNfcId, loadGameContent} from '@/lib/content'
import {isPresenter} from '@/lib/presenter'

/**
 * What an NFC card opens: the character profile, plus stage controls for the
 * presenter. For the presenter, opening the page is a tap that puts the card on
 * stage, unless the URL has ?view (the home page's "Card page" link), which
 * only shows the profile.
 */
export default function CardPage({params, searchParams}: PageProps<'/c/[nfcId]'>) {
  return (
    <main>
      <Suspense fallback={<p className="muted">Loading card…</p>}>
        <Card params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Card({params, searchParams}: Pick<PageProps<'/c/[nfcId]'>, 'params' | 'searchParams'>) {
  const [{nfcId}, query] = await Promise.all([params, searchParams])
  const viewOnly = query.view !== undefined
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
      {presenter && <PresenterControls characterId={character.id} tapOnLoad={!viewOnly} />}
    </div>
  )
}
