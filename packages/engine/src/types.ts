export const TIERS = ['minor', 'major', 'signature'] as const
export type Tier = (typeof TIERS)[number]

export interface GameRules {
  /** Points each ability tier adds to a fighter's score. */
  tierValues: Record<Tier, number>
  /** Max ability points a character can have that apply to any single arena. */
  abilityBudget: number
  /** Max signature-tier abilities per character. */
  maxSignatureAbilities: number
  /** Chaos at 100% swings a fighter by up to ±chaosScale points. */
  chaosScale: number
}

export interface Ability {
  id: string
  name: string
  tier: Tier
  arenaIds: string[]
  /** Only battle-ready abilities count in a battle. */
  battleReady: boolean
}

export interface ArenaModifier {
  arenaId: string
  value: number
}

export interface Fighter {
  id: string
  name: string
  power: number
  arenaModifiers: ArenaModifier[]
  abilities: Ability[]
}

export interface BattleInput {
  a: Fighter
  b: Fighter
  arenaId: string
  /** Chaos as a whole percentage, 0–100. */
  chaos: number
  seed: number
  rules: GameRules
}

export interface AbilityContribution {
  id: string
  name: string
  tier: Tier
  value: number
}

export interface FighterResult {
  id: string
  name: string
  power: number
  arenaModifier: number
  abilities: AbilityContribution[]
  chaosModifier: number
  total: number
}

export interface BattleResult {
  arenaId: string
  chaos: number
  seed: number
  a: FighterResult
  b: FighterResult
  winner: 'a' | 'b' | 'draw'
}
