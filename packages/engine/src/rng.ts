/** mulberry32: small, fast, deterministic 32-bit PRNG. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The first and second chaos draws for a seed, in that order.
 * Always exactly two draws, independent of content, so a same-seed rematch
 * isolates the effect of content changes.
 */
export function chaosModifiers(seed: number, chaos: number, chaosScale: number): [number, number] {
  const next = mulberry32(seed)
  const maxSwing = (chaos * chaosScale) / 100
  const draw = () => Math.round(maxSwing * (2 * next() - 1)) + 0 // + 0 normalizes -0
  const a = draw()
  const b = draw()
  return [a, b]
}

/**
 * Chaos modifiers for fighters A and B. Draws go to the fighters in a fixed
 * order by ID, not by slot, so the same matchup and seed give each fighter the
 * same chaos whichever card was tapped first.
 */
export function chaosForFighters(
  seed: number,
  chaos: number,
  chaosScale: number,
  aId: string,
  bId: string,
): [number, number] {
  const [first, second] = chaosModifiers(seed, chaos, chaosScale)
  return drawsFirst(aId, bId) ? [first, second] : [second, first]
}

/** Whether fighter A gets the first draw: the lower ID goes first. */
export function drawsFirst(aId: string, bId: string): boolean {
  return aId <= bId
}
