import {runBattle} from './battle'
import type {Fighter, GameRules} from './types'

/**
 * Matchup odds: the deterministic engine run over a fixed range of seeds.
 * Same content and settings always give the same odds, so the Ask agent can
 * recommend battles without ever deciding an outcome itself.
 */

export const ODDS_SEEDS = 200

export interface MatchupOdds {
  aId: string
  bId: string
  arenaId: string
  chaos: number
  seeds: number
  aWins: number
  bWins: number
  draws: number
  /** a's win rate, 0–1. Draws count for neither side. */
  aWinRate: number
  bWinRate: number
  /** a's score before chaos minus b's: power, arena modifier and battle-ready abilities. */
  baseGap: number
}

export function matchupOdds(
  a: Fighter,
  b: Fighter,
  arenaId: string,
  chaos: number,
  rules: GameRules,
  seeds = ODDS_SEEDS,
): MatchupOdds {
  if (a.id === b.id) throw new RangeError('A character cannot battle itself')
  let aWins = 0
  let bWins = 0
  let draws = 0
  let baseGap = 0
  for (let seed = 1; seed <= seeds; seed++) {
    const result = runBattle({a, b, arenaId, chaos, seed, rules})
    if (seed === 1) {
      baseGap = result.a.total - result.a.chaosModifier - (result.b.total - result.b.chaosModifier)
    }
    if (result.winner === 'a') aWins++
    else if (result.winner === 'b') bWins++
    else draws++
  }
  return {
    aId: a.id,
    bId: b.id,
    arenaId,
    chaos,
    seeds,
    aWins,
    bWins,
    draws,
    aWinRate: aWins / seeds,
    bWinRate: bWins / seeds,
    baseGap,
  }
}

export interface BattleSuggestions {
  /** Every opponent and arena, closest fight first. */
  closest: MatchupOdds[]
  /** The matchup where the character is the biggest underdog that still wins sometimes. */
  longShot: MatchupOdds | null
  /** The matchup the character is most likely to win. */
  safest: MatchupOdds | null
}

/** Ranks every opponent and arena for one character, from its point of view (it is always `a`). */
export function suggestBattles(
  character: Fighter,
  opponents: Fighter[],
  arenaIds: string[],
  chaos: number,
  rules: GameRules,
  seeds = ODDS_SEEDS,
): BattleSuggestions {
  const all = opponents
    .filter((o) => o.id !== character.id)
    .flatMap((o) => arenaIds.map((arenaId) => matchupOdds(character, o, arenaId, chaos, rules, seeds)))

  const closeness = (m: MatchupOdds) => Math.abs(m.aWinRate - m.bWinRate)
  // Ties break on IDs so the order never depends on input order.
  const byIds = (x: MatchupOdds, y: MatchupOdds) =>
    x.bId.localeCompare(y.bId) || x.arenaId.localeCompare(y.arenaId)

  const closest = [...all].sort((x, y) => closeness(x) - closeness(y) || byIds(x, y))
  const underdog = all.filter((m) => m.aWins > 0 && m.aWinRate < m.bWinRate)
  const longShot = underdog.sort((x, y) => x.aWinRate - y.aWinRate || byIds(x, y))[0] ?? null
  const safest = [...all].sort((x, y) => y.aWinRate - x.aWinRate || byIds(x, y))[0] ?? null
  return {closest, longShot, safest}
}
