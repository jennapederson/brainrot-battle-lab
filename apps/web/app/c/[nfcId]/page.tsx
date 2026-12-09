import Link from 'next/link'
import {notFound} from 'next/navigation'
import {Suspense} from 'react'
import {AskPanel} from '@/components/AskPanel'
import {HostControls} from '@/components/HostControls'
import {findByNfcId, loadGameContent} from '@/lib/content'
import {isHost} from '@/lib/host'
import {cardArt} from '@/lib/image'

/**
 * A card's profile, plus stage controls for the host. Viewing it never
 * changes the stage; an NFC tag opens /tap/<nfcId>, which taps and then
 * redirects here.
 */
export default function CardPage({params}: PageProps<'/c/[nfcId]'>) {
  return (
    <main>
      <Link href="/" className="back">
        <span aria-hidden>←</span> Battle stage
      </Link>
      <Suspense fallback={<p className="muted">Loading card…</p>}>
        <Card params={params} />
      </Suspense>
    </main>
  )
}

async function Card({params}: Pick<PageProps<'/c/[nfcId]'>, 'params'>) {
  const {nfcId} = await params
  const [content, host] = await Promise.all([loadGameContent(), isHost()])
  const character = findByNfcId(content, nfcId)
  if (!character) notFound()

  const {fighter} = character
  const arenaName = (id: string) => content.arenas.find((a) => a.id === id)?.name ?? id
  // The profile panel is at most about 680px wide.
  const art = cardArt(character.image, character.name, 680, 5 / 4)

  return (
    <div className="stack">
      <div className="panel stack">
        {art ? (
          <img className="card-art" src={art.src} srcSet={art.srcSet} alt={art.alt} />
        ) : (
          <div className="avatar" aria-hidden>
            {character.name.slice(0, 1)}
          </div>
        )}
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
      {host && <HostControls characterId={character.id} />}
      <AskPanel characterId={character.id} name={character.name} />
    </div>
  )
}
