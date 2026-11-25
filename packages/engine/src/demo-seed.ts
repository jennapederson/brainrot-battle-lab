import {chaosModifiers} from './rng'

/** Lowest seed whose chaos modifiers are exactly [targetA, targetB]. */
export function findDemoSeed(
  chaos: number,
  chaosScale: number,
  targetA: number,
  targetB: number,
  maxSeed = 1_000_000,
): number | undefined {
  for (let seed = 1; seed <= maxSeed; seed++) {
    const [a, b] = chaosModifiers(seed, chaos, chaosScale)
    if (a === targetA && b === targetB) return seed
  }
  return undefined
}
