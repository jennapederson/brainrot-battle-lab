import {describe, expect, it} from 'vitest'
import {
  chaosModifiers,
  findDemoSeed,
  runBattle,
  validateAbility,
  type Ability,
  type Fighter,
  type GameRules,
} from './index'

const rules: GameRules = {
  tierValues: {minor: 10, major: 20, signature: 30},
  abilityBudget: 30,
  maxSignatureAbilities: 1,
  chaosScale: 20,
}

const DEMO_SEED = 95

const tralalero: Fighter = {
  id: 'tralalero',
  name: 'Tralalero Tralala',
  power: 70,
  arenaModifiers: [
    {arenaId: 'underwater', value: 20},
    {arenaId: 'sky', value: -10},
  ],
  abilities: [],
}

const bombardiro: Fighter = {
  id: 'bombardiro',
  name: 'Bombardiro Crocodilo',
  power: 80,
  arenaModifiers: [
    {arenaId: 'underwater', value: -15},
    {arenaId: 'sky', value: 20},
  ],
  abilities: [],
}

const signatureAbility: Ability = {
  id: 'ability-1',
  name: 'Torpedo Dive',
  tier: 'signature',
  arenaIds: ['underwater'],
  battleReady: true,
}

const demo = (b: Fighter = bombardiro) =>
  runBattle({a: tralalero, b, arenaId: 'underwater', chaos: 65, seed: DEMO_SEED, rules})

describe('chaos', () => {
  it('finds the demo seed giving +3 and +5 at 65% chaos', () => {
    expect(findDemoSeed(65, 20, 3, 5)).toBe(DEMO_SEED)
    expect(chaosModifiers(DEMO_SEED, 65, 20)).toEqual([3, 5])
  })

  it('stays within ±chaos × scale', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const [a, b] = chaosModifiers(seed, 65, 20)
      expect(Math.abs(a)).toBeLessThanOrEqual(13)
      expect(Math.abs(b)).toBeLessThanOrEqual(13)
    }
  })

  it('is zero at 0% chaos', () => {
    expect(chaosModifiers(12345, 0, 20)).toEqual([0, 0])
  })

  it('rejects chaos outside 0–100', () => {
    expect(() =>
      runBattle({a: tralalero, b: bombardiro, arenaId: 'underwater', chaos: 101, seed: 1, rules}),
    ).toThrow(RangeError)
  })
})

describe('demo matchup', () => {
  it('Tralalero wins 93–70 before the new ability', () => {
    const result = demo()
    expect(result.a.total).toBe(93)
    expect(result.b.total).toBe(70)
    expect(result.winner).toBe('a')
  })

  it('Bombardiro wins 93–100 after the signature ability is battle ready', () => {
    const result = demo({...bombardiro, abilities: [signatureAbility]})
    expect(result.a.total).toBe(93)
    expect(result.b.total).toBe(100)
    expect(result.winner).toBe('b')
    expect(result.b.abilities).toEqual([
      {id: 'ability-1', name: 'Torpedo Dive', tier: 'signature', value: 30},
    ])
  })

  it('ignores abilities that are not battle ready', () => {
    const result = demo({...bombardiro, abilities: [{...signatureAbility, battleReady: false}]})
    expect(result.b.total).toBe(70)
  })

  it('ignores abilities for other arenas', () => {
    const result = demo({...bombardiro, abilities: [{...signatureAbility, arenaIds: ['sky']}]})
    expect(result.b.total).toBe(70)
  })

  it('a major ability is not enough to flip the result', () => {
    const result = demo({...bombardiro, abilities: [{...signatureAbility, tier: 'major'}]})
    expect(result.b.total).toBe(90)
    expect(result.winner).toBe('a')
  })

  it('identical inputs give identical results', () => {
    expect(demo()).toEqual(demo())
  })

  it('adding abilities does not change the chaos draws', () => {
    const before = demo()
    const after = demo({...bombardiro, abilities: [signatureAbility]})
    expect(after.a.chaosModifier).toBe(before.a.chaosModifier)
    expect(after.b.chaosModifier).toBe(before.b.chaosModifier)
  })

  it('reports a draw on equal totals', () => {
    const twin = {...tralalero, id: 'twin'}
    const result = runBattle({a: tralalero, b: twin, arenaId: 'sky', chaos: 0, seed: 1, rules})
    expect(result.winner).toBe('draw')
  })
})

describe('validateAbility', () => {
  const context = {
    rules,
    characterIds: ['tralalero', 'bombardiro'],
    arenaIds: ['underwater', 'sky'],
    existingAbilities: [] as Ability[],
  }
  const proposal = {
    name: 'Torpedo Dive',
    description: 'Dives beneath the waves and strikes from below.',
    tier: 'signature',
    characterId: 'bombardiro',
    arenaIds: ['underwater'],
  }

  it('accepts the demo proposal', () => {
    const result = validateAbility(proposal, context)
    expect(result.ok).toBe(true)
    expect(result.checks.map((check) => check.id)).toEqual([
      'name',
      'description',
      'tier',
      'character',
      'arenas',
      'budget',
      'signature',
    ])
  })

  it('rejects an unknown tier', () => {
    const result = validateAbility({...proposal, tier: 'legendary'}, context)
    expect(result.ok).toBe(false)
    expect(result.checks.find((check) => check.id === 'tier')?.ok).toBe(false)
  })

  it('rejects going over budget', () => {
    const existing: Ability = {
      id: 'existing',
      name: 'Bubble Shield',
      tier: 'minor',
      arenaIds: ['underwater'],
      battleReady: true,
    }
    const result = validateAbility(proposal, {...context, existingAbilities: [existing]})
    expect(result.ok).toBe(false)
    expect(result.checks.find((check) => check.id === 'budget')?.message).toBe(
      'underwater: 40 points',
    )
  })

  it('rejects a second signature ability', () => {
    const existing: Ability = {...signatureAbility, id: 'existing', name: 'Sky Bomb', arenaIds: ['sky']}
    const result = validateAbility(proposal, {...context, existingAbilities: [existing]})
    expect(result.checks.find((check) => check.id === 'signature')?.ok).toBe(false)
  })

  it('rejects a duplicate name, ignoring case', () => {
    const existing: Ability = {...signatureAbility, id: 'existing', tier: 'minor', arenaIds: ['sky']}
    const result = validateAbility({...proposal, name: 'torpedo dive'}, {...context, existingAbilities: [existing]})
    expect(result.checks.find((check) => check.id === 'name')?.ok).toBe(false)
  })

  it('does not count the ability against itself when re-validating', () => {
    const result = validateAbility(
      {...proposal, id: 'ability-1'},
      {...context, existingAbilities: [signatureAbility]},
    )
    expect(result.ok).toBe(true)
  })

  it('rejects unknown characters and arenas', () => {
    const result = validateAbility(
      {...proposal, characterId: 'nobody', arenaIds: ['volcano']},
      context,
    )
    expect(result.checks.find((check) => check.id === 'character')?.ok).toBe(false)
    expect(result.checks.find((check) => check.id === 'arenas')?.message).toBe(
      'Unknown arenas: volcano',
    )
  })
})
