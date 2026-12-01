/**
 * Runs a set's demo pair against published content in Sanity and prints the
 * score breakdown. Use it to confirm the content and engine agree.
 *
 *   npm run check-demo                  the original set's pair (default)
 *   npm run check-demo -- --set test    the test set's pair
 */
import {
  GAME_CONTENT_QUERY,
  runBattle,
  toGameContent,
  type FighterResult,
  type RawGameContent,
} from '@brainrot/engine'
import {getCliClient} from 'sanity/cli'
import {ROSTER, setFromArgs} from './roster'

// Published content only, bypassing the CDN so fresh publishes show up immediately.
const client = getCliClient({apiVersion: '2026-11-25', perspective: 'published', useCdn: false})
const raw = await client.fetch<RawGameContent>(GAME_CONTENT_QUERY)
const content = toGameContent(raw)
const scenario = content.demoScenario
if (!scenario) throw new Error('Game rules has no complete demo scenario')

const {demoPair} = ROSTER[setFromArgs()]
const byId = (id: string) => {
  const character = content.characters.find((c) => c.id === id)
  if (!character) throw new Error(`No published character "${id}": seed the set first`)
  return character
}
const a = byId(demoPair.first)
const b = byId(demoPair.second)
const arena = content.arenas.find((x) => x.id === scenario.arenaId)

const result = runBattle({
  a: a.fighter,
  b: b.fighter,
  ...scenario,
  rules: content.rules,
})

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`)
const line = (f: FighterResult) =>
  [
    `  ${f.name}: ${f.total}`,
    `    power ${f.power}, arena ${sign(f.arenaModifier)}, chaos ${sign(f.chaosModifier)}`,
    ...f.abilities.map((x) => `    ability "${x.name}" (${x.tier}) ${sign(x.value)}`),
  ].join('\n')

console.log(`${arena?.name ?? scenario.arenaId}, ${scenario.chaos}% chaos, seed ${scenario.seed}`)
console.log(line(result.a))
console.log(line(result.b))
console.log(
  `Result: ${result.a.total}–${result.b.total}, ` +
    (result.winner === 'draw' ? 'draw' : `${result[result.winner].name} wins`),
)
