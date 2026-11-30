import {Suspense} from 'react'
import {BattleHome, type DirectoryCard} from '@/components/BattleHome'
import {loadGameContent} from '@/lib/content'
import {isHost} from '@/lib/host'

/**
 * The home page is the stage: the projected battle, the host's controls,
 * and the directory of cards that can battle. NFC tags still open /c/<nfcId>.
 */
export default function Home() {
  return (
    <Suspense fallback={<main className="muted">Loading the arena…</main>}>
      <HomeContent />
    </Suspense>
  )
}

async function HomeContent() {
  const [content, host] = await Promise.all([loadGameContent(), isHost()])
  const arenaName = (id: string) => content.arenas.find((a) => a.id === id)?.name ?? id
  const cards: DirectoryCard[] = content.characters.map((c) => ({
    id: c.id,
    nfcId: c.nfcId,
    name: c.name,
    tagline: c.tagline,
    power: c.fighter.power,
    arenaModifiers: c.fighter.arenaModifiers.map((m) => ({arenaName: arenaName(m.arenaId), value: m.value})),
  }))
  return <BattleHome host={host} cards={cards} />
}
