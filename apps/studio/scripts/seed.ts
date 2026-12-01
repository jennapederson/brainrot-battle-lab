/**
 * Seeds a character set, its arenas and the game rules.
 *
 *   npm run seed                       the ten original characters (default)
 *   npm run seed -- --set test         the two test characters from the purchased cards
 *   npm run seed -- --force            overwrite existing documents with the values in roster.ts
 *
 * Without --force, documents that already exist are left alone. The game
 * rules' demo seed is set for the chosen set's demo pair either way, so the
 * scripted matchup works for the set you seeded last. Seeding one set doesn't
 * remove the other; delete those characters in the Studio if you don't want
 * them in the card directory.
 *
 * Runs through `sanity exec --with-user-token`, so it writes as you: log in
 * with `npx sanity login` first, as a user with write access to the project.
 *
 * Seed documents use fixed IDs so seeding and demo resets are idempotent.
 * Stats are invented for the game, not official card data.
 */
import {findDemoSeedFor, GAME_RULES_ID} from '@brainrot/engine'
import {getCliClient} from 'sanity/cli'
import {
  arenaDocument,
  characterDocument,
  demoChaosTargets,
  ref,
  ROSTER,
  setFromArgs,
  UNDERWATER,
} from './roster'

const force = process.argv.includes('--force')
const setName = setFromArgs()
const set = ROSTER[setName]

const DEMO_CHAOS = 65
const CHAOS_SCALE = 20
const demoSeed = findDemoSeedFor(DEMO_CHAOS, CHAOS_SCALE, demoChaosTargets(set))
if (!demoSeed) throw new Error('No demo seed found')

const documents = [...set.arenas.map(arenaDocument), ...set.characters.map(characterDocument)]
const gameRules = {
  _id: GAME_RULES_ID,
  _type: 'gameRules',
  tierValues: {minor: 10, major: 20, signature: 30},
  abilityBudget: 30,
  maxSignatureAbilities: 1,
  chaosScale: CHAOS_SCALE,
  demoScenario: {arena: ref(UNDERWATER), chaos: DEMO_CHAOS, seed: demoSeed},
}

const client = getCliClient({apiVersion: '2026-11-25'})
const transaction = client.transaction()
for (const doc of documents) {
  if (force) transaction.createOrReplace(doc)
  else transaction.createIfNotExists(doc)
}
if (force) {
  transaction.createOrReplace(gameRules)
} else {
  // Keep any edited rules, but point the demo seed at this set's pair.
  transaction.createIfNotExists(gameRules)
  transaction.patch(GAME_RULES_ID, (p) => p.set({'demoScenario.seed': demoSeed}))
}
await transaction.commit()

const [first, second] = [set.demoPair.first, set.demoPair.second].map(
  (id) => set.characters.find((c) => c.id === id)!.name,
)
console.log(
  `${force ? 'Replaced' : 'Ensured'} the "${setName}" set: ${set.characters.length} characters, ` +
    `${set.arenas.length} arenas and the game rules`,
)
console.log(
  `Demo scenario: underwater, ${DEMO_CHAOS}% chaos, seed ${demoSeed} (${first} +3, ${second} +5)`,
)
