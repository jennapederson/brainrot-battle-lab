/**
 * Seeds the characters, arenas and game rules.
 *
 *   npm run seed                       create documents that don't exist yet
 *   npm run seed -- --force            overwrite existing documents with the values in roster.ts
 *
 * Card art comes from `seed/images/<slug>.jpg` when the file exists. It's
 * uploaded once (Sanity dedupes identical files, so reseeding never creates
 * copies) and set on characters that have no image yet, or on all of them
 * with --force. The art was generated once, so reseeding costs no AI credits.
 *
 * Without --force, documents that already exist are left alone. The game
 * rules' demo seed is set for the demo pair either way.
 *
 * Runs through `sanity exec --with-user-token`, so it writes as you: log in
 * with `npx sanity login` first, as a user with write access to the project.
 *
 * Seed documents use fixed IDs so seeding and demo resets are idempotent.
 * Stats are invented for the game, not official card data.
 */
import {createReadStream, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {findDemoSeedFor, GAME_RULES_ID} from '@brainrot/engine'
import {getCliClient} from 'sanity/cli'
import {arenaDocument, characterDocument, demoChaosTargets, ref, ROSTER, UNDERWATER} from './roster'

const force = process.argv.includes('--force')

const DEMO_CHAOS = 65
const CHAOS_SCALE = 20
const demoSeed = findDemoSeedFor(DEMO_CHAOS, CHAOS_SCALE, demoChaosTargets())
if (!demoSeed) throw new Error('No demo seed found')

const client = getCliClient({apiVersion: '2026-11-25'})

// Upload each character's card art, if the repo has it.
const imagesDir = fileURLToPath(new URL('../seed/images/', import.meta.url))
const images = new Map<
  string,
  {_type: 'image'; alt?: string; asset: {_type: 'reference'; _ref: string}}
>()
for (const c of ROSTER.characters) {
  const file = `${imagesDir}${c.slug}.jpg`
  if (!existsSync(file)) continue
  const asset = await client.assets.upload('image', createReadStream(file), {
    filename: `${c.slug}.jpg`,
  })
  images.set(c.id, {_type: 'image', alt: c.imageAlt, asset: {_type: 'reference', _ref: asset._id}})
}

const documents = [
  ...ROSTER.arenas.map(arenaDocument),
  ...ROSTER.characters.map((c) => {
    const doc = characterDocument(c)
    const image = images.get(c.id)
    return image ? {...doc, image} : doc
  }),
]
const gameRules = {
  _id: GAME_RULES_ID,
  _type: 'gameRules',
  tierValues: {minor: 10, major: 20, signature: 30},
  abilityBudget: 30,
  maxSignatureAbilities: 1,
  chaosScale: CHAOS_SCALE,
  demoScenario: {arena: ref(UNDERWATER), chaos: DEMO_CHAOS, seed: demoSeed},
}

const transaction = client.transaction()
for (const doc of documents) {
  if (force) transaction.createOrReplace(doc)
  else transaction.createIfNotExists(doc)
}
if (!force) {
  // Existing characters keep their content but get art if they have none.
  for (const [id, image] of images) transaction.patch(id, (p) => p.setIfMissing({image}))
}
if (force) {
  transaction.createOrReplace(gameRules)
} else {
  // Keep any edited rules, but point the demo seed at the demo pair.
  transaction.createIfNotExists(gameRules)
  transaction.patch(GAME_RULES_ID, (p) => p.set({'demoScenario.seed': demoSeed}))
}
await transaction.commit()

const [first, second] = [ROSTER.demoPair.first, ROSTER.demoPair.second].map(
  (id) => ROSTER.characters.find((c) => c.id === id)!.name,
)
console.log(
  `${force ? 'Replaced' : 'Ensured'} ${ROSTER.characters.length} characters, ` +
    `${ROSTER.arenas.length} arenas and the game rules; card art for ${images.size}`,
)
console.log(
  `Demo scenario: underwater, ${DEMO_CHAOS}% chaos, seed ${demoSeed} (${first} +3, ${second} +5)`,
)
