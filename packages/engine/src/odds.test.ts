import {describe, expect, it} from 'vitest'
import {matchupOdds, suggestBattles, type Fighter, type GameRules} from './index'

const rules: GameRules = {
  tierValues: {minor: 10, major: 20, signature: 30},
  abilityBudget: 30,
  maxSignatureAbilities: 1,
  chaosScale: 20,
}

const fighter = (id: string, power: number, mods: Record<string, number> = {}): Fighter => ({
  id,
  name: id,
  power,
  arenaModifiers: Object.entries(mods).map(([arenaId, value]) => ({arenaId, value})),
  abilities: [],
})

const puffington = fighter('puffington', 70, {underwater: 20, volcano: -10})
const baron = fighter('baron', 80, {underwater: -15, sky: 15})
const twin = fighter('twin', 70, {underwater: 20, volcano: -10})

describe('matchupOdds', () => {
  it('is deterministic', () => {
    expect(matchupOdds(puffington, baron, 'underwater', 65, rules)).toEqual(
      matchupOdds(puffington, baron, 'underwater', 65, rules),
    )
  })

  it('counts every seed once', () => {
    const odds = matchupOdds(puffington, baron, 'sky', 65, rules)
    expect(odds.aWins + odds.bWins + odds.draws).toBe(200)
    expect(odds.seeds).toBe(200)
  })

  it('reports the gap before chaos', () => {
    expect(matchupOdds(puffington, baron, 'underwater', 65, rules).baseGap).toBe(25)
    expect(matchupOdds(puffington, baron, 'sky', 65, rules).baseGap).toBe(-25)
  })

  it('favors the stronger fighter in its home arena', () => {
    const odds = matchupOdds(puffington, baron, 'underwater', 65, rules)
    expect(odds.aWinRate).toBeGreaterThan(0.9)
  })

  it('is symmetric when the fighters swap sides', () => {
    const ab = matchupOdds(puffington, baron, 'city', 65, rules)
    const ba = matchupOdds(baron, puffington, 'city', 65, rules)
    expect(ab.aWins).toBe(ba.bWins)
    expect(ab.draws).toBe(ba.draws)
  })

  it('has no upsets at 0% chaos', () => {
    const odds = matchupOdds(puffington, baron, 'city', 0, rules)
    expect(odds.bWinRate).toBe(1)
  })

  it('counts battle-ready abilities', () => {
    const diver: Fighter = {
      ...baron,
      abilities: [
        {id: 'a1', name: 'Torpedo Dive', tier: 'signature', arenaIds: ['underwater'], battleReady: true},
      ],
    }
    expect(matchupOdds(puffington, diver, 'underwater', 65, rules).baseGap).toBe(-5)
  })

  it('refuses a character battling itself', () => {
    expect(() => matchupOdds(puffington, puffington, 'sky', 65, rules)).toThrow(RangeError)
  })
})

describe('suggestBattles', () => {
  const arenas = ['underwater', 'sky', 'city', 'volcano']

  it('puts an even matchup first', () => {
    const {closest} = suggestBattles(puffington, [baron, twin], arenas, 65, rules)
    expect(closest[0].bId).toBe('twin')
    expect(closest).toHaveLength(8)
  })

  it('leaves the character out of its own opponents', () => {
    const {closest} = suggestBattles(puffington, [puffington, baron], arenas, 65, rules)
    expect(closest.every((m) => m.bId === 'baron')).toBe(true)
  })

  it('finds the long shot and the safest bet', () => {
    const {longShot, safest} = suggestBattles(puffington, [baron], arenas, 65, rules)
    expect(safest?.arenaId).toBe('underwater')
    expect(longShot).not.toBeNull()
    expect(longShot!.aWinRate).toBeLessThan(longShot!.bWinRate)
    expect(longShot!.aWins).toBeGreaterThan(0)
  })
})
