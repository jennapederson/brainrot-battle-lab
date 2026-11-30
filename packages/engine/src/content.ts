/**
 * Mapping from Sanity query results to engine types. No client dependency:
 * callers fetch GAME_CONTENT_QUERY with the published perspective and pass the
 * result to toGameContent().
 */
import {isTier} from './validate'
import type {Ability, Fighter, GameRules, Tier} from './types'

export const GAME_RULES_ID = 'gameRules'

export const GAME_CONTENT_QUERY = /* groq */ `{
  "rules": *[_id == "${GAME_RULES_ID}"][0]{
    tierValues, abilityBudget, maxSignatureAbilities, chaosScale,
    demoScenario{chaos, seed, "arenaId": arena._ref}
  },
  "arenas": *[_type == "arena"] | order(name asc){_id, name, "slug": slug.current, description},
  "characters": *[_type == "character"] | order(name asc){
    _id, _rev, name, "slug": slug.current, nfcId, tagline, lore, power, image,
    "arenaModifiers": arenaModifiers[]{"arenaId": arena._ref, value},
    "abilities": *[_type == "ability" && character._ref == ^._id] | order(name asc){
      _id, _rev, name, description, tier, "arenaIds": arenas[]._ref, battleReadyAt
    }
  }
}`

export interface RawAbility {
  _id: string
  _rev: string
  name: string | null
  description: string | null
  tier: string | null
  arenaIds: string[] | null
  battleReadyAt: string | null
}

export interface RawCharacter {
  _id: string
  _rev: string
  name: string | null
  slug: string | null
  nfcId: string | null
  tagline: string | null
  lore: string | null
  power: number | null
  image: unknown
  arenaModifiers: {arenaId: string | null; value: number | null}[] | null
  abilities: RawAbility[] | null
}

export interface RawGameContent {
  rules: {
    tierValues: Partial<Record<Tier, number>> | null
    abilityBudget: number | null
    maxSignatureAbilities: number | null
    chaosScale: number | null
    demoScenario: {chaos: number | null; seed: number | null; arenaId: string | null} | null
  } | null
  arenas: {_id: string; name: string | null; slug: string | null; description: string | null}[]
  characters: RawCharacter[]
}

export interface DemoScenario {
  arenaId: string
  chaos: number
  seed: number
}

export interface CharacterContent {
  id: string
  rev: string
  /**
   * Short fingerprint of everything that scores this character: the character
   * document's revision plus each battle-ready ability's ID and revision. It
   * changes when an ability is published and marked battle ready.
   */
  contentRevision: string
  name: string
  slug: string
  nfcId: string
  tagline: string
  lore: string
  image: unknown
  fighter: Fighter
}

export interface GameContent {
  rules: GameRules
  demoScenario: DemoScenario | null
  arenas: {id: string; name: string; slug: string; description: string}[]
  characters: CharacterContent[]
}

export class ContentError extends Error {}

export function toGameContent(raw: RawGameContent): GameContent {
  const r = raw.rules
  if (!r) throw new ContentError(`Missing game rules document "${GAME_RULES_ID}"`)
  const tierValues = r.tierValues ?? {}
  const rules: GameRules = {
    tierValues: {
      minor: required(tierValues.minor, 'tierValues.minor'),
      major: required(tierValues.major, 'tierValues.major'),
      signature: required(tierValues.signature, 'tierValues.signature'),
    },
    abilityBudget: required(r.abilityBudget, 'abilityBudget'),
    maxSignatureAbilities: required(r.maxSignatureAbilities, 'maxSignatureAbilities'),
    chaosScale: required(r.chaosScale, 'chaosScale'),
  }

  const d = r.demoScenario
  const demoScenario =
    d && d.arenaId && d.chaos != null && d.seed != null
      ? {arenaId: d.arenaId, chaos: d.chaos, seed: d.seed}
      : null

  return {
    rules,
    demoScenario,
    arenas: raw.arenas.map((arena) => ({
      id: arena._id,
      name: arena.name ?? arena._id,
      slug: arena.slug ?? arena._id,
      description: arena.description ?? '',
    })),
    characters: raw.characters.map(toCharacterContent),
  }
}

function toCharacterContent(raw: RawCharacter): CharacterContent {
  const name = raw.name ?? raw._id
  const abilities: Ability[] = (raw.abilities ?? []).flatMap((ability) =>
    ability.tier && isTier(ability.tier)
      ? [
          {
            id: ability._id,
            name: ability.name ?? ability._id,
            tier: ability.tier,
            arenaIds: ability.arenaIds ?? [],
            battleReady: Boolean(ability.battleReadyAt),
          },
        ]
      : [],
  )
  const battleReadyRevs = (raw.abilities ?? [])
    .filter((ability) => ability.battleReadyAt)
    .map((ability) => `${ability._id}@${ability._rev}`)
    .sort()
  return {
    id: raw._id,
    rev: raw._rev,
    contentRevision: fingerprint([raw._rev, ...battleReadyRevs].join('|')),
    name,
    slug: raw.slug ?? raw._id,
    nfcId: raw.nfcId ?? '',
    tagline: raw.tagline ?? '',
    lore: raw.lore ?? '',
    image: raw.image ?? null,
    fighter: {
      id: raw._id,
      name,
      power: raw.power ?? 0,
      arenaModifiers: (raw.arenaModifiers ?? []).flatMap((m) =>
        m.arenaId && m.value != null ? [{arenaId: m.arenaId, value: m.value}] : [],
      ),
      abilities,
    },
  }
}

function required<T>(value: T | null | undefined, field: string): T {
  if (value == null) throw new ContentError(`Game rules is missing ${field}`)
  return value
}

/** FNV-1a 32-bit hash as 8 hex characters. Not cryptographic; just a short label. */
export function fingerprint(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}
