import {chaosForFighters} from './rng'
import type {BattleInput, BattleResult, Fighter, FighterResult, GameRules} from './types'

export function runBattle(input: BattleInput): BattleResult {
  const {a, b, arenaId, chaos, seed, rules} = input
  if (!Number.isInteger(chaos) || chaos < 0 || chaos > 100) {
    throw new RangeError(`chaos must be an integer from 0 to 100, got ${chaos}`)
  }
  const [chaosA, chaosB] = chaosForFighters(seed, chaos, rules.chaosScale, a.id, b.id)
  const resultA = scoreFighter(a, arenaId, chaosA, rules)
  const resultB = scoreFighter(b, arenaId, chaosB, rules)
  const winner = resultA.total === resultB.total ? 'draw' : resultA.total > resultB.total ? 'a' : 'b'
  return {arenaId, chaos, seed, a: resultA, b: resultB, winner}
}

function scoreFighter(
  fighter: Fighter,
  arenaId: string,
  chaosModifier: number,
  rules: GameRules,
): FighterResult {
  const arenaModifier = fighter.arenaModifiers
    .filter((m) => m.arenaId === arenaId)
    .reduce((sum, m) => sum + m.value, 0)

  const abilities = fighter.abilities
    .filter((ability) => ability.battleReady && ability.arenaIds.includes(arenaId))
    .map((ability) => ({
      id: ability.id,
      name: ability.name,
      tier: ability.tier,
      value: rules.tierValues[ability.tier],
    }))

  const abilityTotal = abilities.reduce((sum, ability) => sum + ability.value, 0)

  return {
    id: fighter.id,
    name: fighter.name,
    power: fighter.power,
    arenaModifier,
    abilities,
    chaosModifier,
    total: fighter.power + arenaModifier + abilityTotal + chaosModifier,
  }
}
