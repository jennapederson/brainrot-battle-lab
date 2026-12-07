/**
 * Scores a set's demo pair against published content, shared by the
 * check-demo and reset-demo scripts.
 */
import {
  GAME_CONTENT_QUERY,
  runBattle,
  toGameContent,
  type BattleResult,
  type FighterResult,
  type RawGameContent,
} from '@brainrot/engine'
import type {SanityClient} from '@sanity/client'
import type {RosterSet} from './roster'

/** The scripted opening result: the first fighter wins 93–70. */
export const DEMO_OPENING = {a: 93, b: 70}

export async function runDemoBattle(client: SanityClient, set: RosterSet) {
  // Published content only, bypassing the CDN so fresh publishes show up immediately.
  const raw = await client
    .withConfig({perspective: 'published', useCdn: false})
    .fetch<RawGameContent>(GAME_CONTENT_QUERY)
  const content = toGameContent(raw)
  const scenario = content.demoScenario
  if (!scenario) throw new Error('Game rules has no complete demo scenario')

  const byId = (id: string) => {
    const character = content.characters.find((c) => c.id === id)
    if (!character) throw new Error(`No published character "${id}": seed the set first`)
    return character
  }
  const a = byId(set.demoPair.first)
  const b = byId(set.demoPair.second)
  const arena = content.arenas.find((x) => x.id === scenario.arenaId)
  const result = runBattle({a: a.fighter, b: b.fighter, ...scenario, rules: content.rules})
  return {
    result,
    summary: summarize(
      result,
      `${arena?.name ?? scenario.arenaId}, ${scenario.chaos}% chaos, seed ${scenario.seed}`,
    ),
  }
}

function summarize(result: BattleResult, heading: string): string {
  const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`)
  const line = (f: FighterResult) =>
    [
      `  ${f.name}: ${f.total}`,
      `    power ${f.power}, arena ${sign(f.arenaModifier)}, chaos ${sign(f.chaosModifier)}`,
      ...f.abilities.map((x) => `    ability "${x.name}" (${x.tier}) ${sign(x.value)}`),
    ].join('\n')
  return [
    heading,
    line(result.a),
    line(result.b),
    `Result: ${result.a.total}–${result.b.total}, ` +
      (result.winner === 'draw' ? 'draw' : `${result[result.winner].name} wins`),
  ].join('\n')
}
