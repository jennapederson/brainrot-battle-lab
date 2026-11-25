/**
 * Runs the stage matchup against published content in Sanity and prints the
 * score breakdown. Use it to confirm the content and engine agree.
 *
 *   npm run check-demo
 */
import {
  GAME_CONTENT_QUERY,
  runBattle,
  toGameContent,
  type FighterResult,
  type RawGameContent,
} from '@brainrot/engine'
import {getCliClient} from 'sanity/cli'

// Published content only, bypassing the CDN so fresh publishes show up immediately.
const client = getCliClient({apiVersion: '2026-11-25', perspective: 'published', useCdn: false})
const raw = await client.fetch<RawGameContent>(GAME_CONTENT_QUERY)
const content = toGameContent(raw)
const scenario = content.demoScenario
if (!scenario) throw new Error('Game rules has no complete demo scenario')

const bySlug = (slug: string) => {
  const character = content.characters.find((c) => c.slug === slug)
  if (!character) throw new Error(`No published character with slug "${slug}"`)
  return character
}
const a = bySlug('tralalero-tralala')
const b = bySlug('bombardiro-crocodilo')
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
