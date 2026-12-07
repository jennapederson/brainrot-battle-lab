import {describe, expect, it} from 'vitest'
import {
  chaosForFighters,
  chaosModifiers,
  findDemoSeed,
  findDemoSeedFor,
  runBattle,
  toGameContent,
  type RawGameContent,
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

// Chaos draws go to fighters in ID order: baron draws first (+5), puffington second (+3).
const DEMO_SEED = 1009

const puffington: Fighter = {
  id: 'puffington',
  name: 'Puffington Snorkel',
  power: 70,
  arenaModifiers: [
    {arenaId: 'underwater', value: 20},
    {arenaId: 'volcano', value: -10},
  ],
  abilities: [],
}

const baron: Fighter = {
  id: 'baron',
  name: 'Baron Blimpwhisker',
  power: 80,
  arenaModifiers: [
    {arenaId: 'underwater', value: -15},
    {arenaId: 'sky', value: 15},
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

const demo = (b: Fighter = baron) =>
  runBattle({a: puffington, b, arenaId: 'underwater', chaos: 65, seed: DEMO_SEED, rules})

describe('chaos', () => {
  it('finds the demo seed giving Puffington +3 and Baron +5 at 65% chaos', () => {
    expect(findDemoSeedFor(65, 20, {puffington: 3, baron: 5})).toBe(DEMO_SEED)
    expect(findDemoSeed(65, 20, 5, 3)).toBe(DEMO_SEED)
    expect(chaosModifiers(DEMO_SEED, 65, 20)).toEqual([5, 3])
  })

  it('gives each fighter the same chaos in either slot', () => {
    expect(chaosForFighters(DEMO_SEED, 65, 20, 'puffington', 'baron')).toEqual([3, 5])
    expect(chaosForFighters(DEMO_SEED, 65, 20, 'baron', 'puffington')).toEqual([5, 3])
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
      runBattle({a: puffington, b: baron, arenaId: 'underwater', chaos: 101, seed: 1, rules}),
    ).toThrow(RangeError)
  })
})

describe('demo matchup', () => {
  it('Puffington wins 93–70 before the new ability', () => {
    const result = demo()
    expect(result.a.total).toBe(93)
    expect(result.b.total).toBe(70)
    expect(result.winner).toBe('a')
  })

  it('Baron wins 93–100 after the signature ability is battle ready', () => {
    const result = demo({...baron, abilities: [signatureAbility]})
    expect(result.a.total).toBe(93)
    expect(result.b.total).toBe(100)
    expect(result.winner).toBe('b')
    expect(result.b.abilities).toEqual([
      {id: 'ability-1', name: 'Torpedo Dive', tier: 'signature', value: 30},
    ])
  })

  it('ignores abilities that are not battle ready', () => {
    const result = demo({...baron, abilities: [{...signatureAbility, battleReady: false}]})
    expect(result.b.total).toBe(70)
  })

  it('ignores abilities for other arenas', () => {
    const result = demo({...baron, abilities: [{...signatureAbility, arenaIds: ['sky']}]})
    expect(result.b.total).toBe(70)
  })

  it('a major ability is not enough to flip the result', () => {
    const result = demo({...baron, abilities: [{...signatureAbility, tier: 'major'}]})
    expect(result.b.total).toBe(90)
    expect(result.winner).toBe('a')
  })

  it('tap order does not change the scores', () => {
    const boosted = {...baron, abilities: [signatureAbility]}
    for (const b of [baron, boosted]) {
      const puffingtonFirst = runBattle({a: puffington, b, arenaId: 'underwater', chaos: 65, seed: DEMO_SEED, rules})
      const baronFirst = runBattle({a: b, b: puffington, arenaId: 'underwater', chaos: 65, seed: DEMO_SEED, rules})
      expect(baronFirst.a).toEqual(puffingtonFirst.b)
      expect(baronFirst.b).toEqual(puffingtonFirst.a)
    }
    const flipped = runBattle({a: boosted, b: puffington, arenaId: 'underwater', chaos: 65, seed: DEMO_SEED, rules})
    expect([flipped.a.total, flipped.b.total, flipped.winner]).toEqual([100, 93, 'a'])
  })

  it('identical inputs give identical results', () => {
    expect(demo()).toEqual(demo())
  })

  it('adding abilities does not change the chaos draws', () => {
    const before = demo()
    const after = demo({...baron, abilities: [signatureAbility]})
    expect(after.a.chaosModifier).toBe(before.a.chaosModifier)
    expect(after.b.chaosModifier).toBe(before.b.chaosModifier)
  })

  it('reports a draw on equal totals', () => {
    const twin = {...puffington, id: 'twin'}
    const result = runBattle({a: puffington, b: twin, arenaId: 'sky', chaos: 0, seed: 1, rules})
    expect(result.winner).toBe('draw')
  })
})

describe('validateAbility', () => {
  const context = {
    rules,
    characterIds: ['puffington', 'baron'],
    arenaIds: ['underwater', 'sky'],
    existingAbilities: [] as Ability[],
  }
  const proposal = {
    name: 'Torpedo Dive',
    description: 'Dives beneath the waves and strikes from below.',
    tier: 'signature',
    characterId: 'baron',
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

describe('content revision', () => {
  const raw = (battleReadyAt: string | null, abilityRev = 'r1'): RawGameContent => ({
    rules: {
      tierValues: {minor: 10, major: 20, signature: 30},
      abilityBudget: 30,
      maxSignatureAbilities: 1,
      chaosScale: 20,
      demoScenario: {arenaId: 'underwater', chaos: 65, seed: DEMO_SEED},
    },
    arenas: [{_id: 'underwater', name: 'Underwater', slug: 'underwater', description: null}],
    characters: [
      {
        _id: 'baron',
        _rev: 'c1',
        name: 'Baron',
        slug: 'baron',
        nfcId: 'b-001',
        tagline: null,
        lore: null,
        power: 80,
        image: null,
        arenaModifiers: [{arenaId: 'underwater', value: -15}],
        abilities: [
          {
            _id: 'ability-1',
            _rev: abilityRev,
            name: 'Torpedo Dive',
            description: null,
            tier: 'signature',
            arenaIds: ['underwater'],
            battleReadyAt,
          },
        ],
      },
    ],
  })
  const revision = (r: RawGameContent) => toGameContent(r).characters[0].contentRevision

  it('changes when an ability becomes battle ready', () => {
    expect(revision(raw(null))).not.toBe(revision(raw('2026-11-28T00:00:00Z')))
  })

  it('ignores abilities that are not battle ready', () => {
    expect(revision(raw(null, 'r1'))).toBe(revision(raw(null, 'r2')))
  })

  it('is stable for the same content', () => {
    expect(revision(raw('2026-11-28T00:00:00Z'))).toBe(revision(raw('2026-11-28T00:00:00Z')))
  })
})
