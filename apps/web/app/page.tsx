import {Suspense} from 'react'
import {BattleHome, type DirectoryCard} from '@/components/BattleHome'
import {loadGameContent} from '@/lib/content'
import {isPresenter} from '@/lib/presenter'

/**
 * The home page is the stage: the projected battle, the presenter's controls,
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
  const [content, presenter] = await Promise.all([loadGameContent(), isPresenter()])
  const arenaName = (id: string) => content.arenas.find((a) => a.id === id)?.name ?? id
  const cards: DirectoryCard[] = content.characters.map((c) => ({
    id: c.id,
    nfcId: c.nfcId,
    name: c.name,
    tagline: c.tagline,
    power: c.fighter.power,
    arenaModifiers: c.fighter.arenaModifiers.map((m) => ({arenaName: arenaName(m.arenaId), value: m.value})),
  }))
  return <BattleHome presenter={presenter} cards={cards} />
}
