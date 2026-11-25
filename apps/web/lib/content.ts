import 'server-only'
import {
  GAME_CONTENT_QUERY,
  toGameContent,
  type CharacterContent,
  type GameContent,
  type RawGameContent,
} from '@brainrot/engine'
import {publishedClient} from './sanity'

/** Loads published game content fresh from the Content Lake (no CDN, no cache). */
export async function loadGameContent(): Promise<GameContent> {
  const raw = await publishedClient().fetch<RawGameContent>(GAME_CONTENT_QUERY)
  return toGameContent(raw)
}

export function findByNfcId(content: GameContent, nfcId: string): CharacterContent | undefined {
  return content.characters.find((c) => c.nfcId === nfcId)
}

export function findById(content: GameContent, id: string): CharacterContent {
  const character = content.characters.find((c) => c.id === id)
  if (!character) throw new Error(`No published character with id "${id}"`)
  return character
}
