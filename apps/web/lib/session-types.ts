import type {BattleResult} from '@brainrot/engine'

/** One fight or rematch, with the content it was scored against. */
export interface FightRecord {
  kind: 'fight' | 'rematch'
  at: string
  arenaName: string
  result: BattleResult
  /** Each fighter's content revision when scored (character plus battle-ready abilities), by character ID. */
  revisions: Record<string, string>
}

export interface StageSlot {
  characterId: string
  name: string
  tagline: string
}

/** What the stage view and card page read from /api/session. */
export interface StageState {
  slotA: StageSlot | null
  slotB: StageSlot | null
  lastFight: FightRecord | null
  /** The fight before the last one, kept so a rematch can show before and after. */
  previousFight: FightRecord | null
  updatedAt: string | null
}

export const EMPTY_STAGE: StageState = {
  slotA: null,
  slotB: null,
  lastFight: null,
  previousFight: null,
  updatedAt: null,
}
