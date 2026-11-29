import {chaosModifiers, drawsFirst} from './rng'

/** Lowest seed whose first and second chaos draws are exactly [targetA, targetB]. */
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

/**
 * Lowest seed giving each of two fighters the chaos modifier you want, in
 * either slot order. Targets are keyed by fighter (character) ID.
 */
export function findDemoSeedFor(
  chaos: number,
  chaosScale: number,
  targets: Record<string, number>,
  maxSeed?: number,
): number | undefined {
  const entries = Object.entries(targets)
  if (entries.length !== 2) throw new Error('findDemoSeedFor needs exactly two fighter IDs')
  const [[aId, aTarget], [bId, bTarget]] = entries
  return drawsFirst(aId, bId)
    ? findDemoSeed(chaos, chaosScale, aTarget, bTarget, maxSeed)
    : findDemoSeed(chaos, chaosScale, bTarget, aTarget, maxSeed)
}
