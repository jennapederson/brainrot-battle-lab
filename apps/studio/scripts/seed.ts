/**
 * Seeds the demo content: two characters, two arenas and the game rules.
 *
 *   npm run seed            create documents that don't exist yet
 *   npm run seed -- --force overwrite them with the values below
 *
 * Runs through `sanity exec --with-user-token`, so it writes as you: log in
 * with `npx sanity login` first, as a user with write access to the project.
 *
 * Seed documents use fixed IDs so seeding and demo resets are idempotent.
 * Stats are invented for the game, not official card data.
 */
import type {SanityDocumentStub} from '@sanity/client'
import {findDemoSeedFor, GAME_RULES_ID} from '@brainrot/engine'
import {getCliClient} from 'sanity/cli'

const force = process.argv.includes('--force')

const ref = (id: string) => ({_type: 'reference', _ref: id})
const key = (k: string) => ({_key: k})

const UNDERWATER = 'arena-underwater'
const SKY = 'arena-sky'

const DEMO_CHAOS = 65
const CHAOS_SCALE = 20
const TRALALERO = 'character-tralalero'
const BOMBARDIRO = 'character-bombardiro'
// Tralalero +3 and Bombardiro +5 chaos, whichever card is tapped first.
const demoSeed = findDemoSeedFor(DEMO_CHAOS, CHAOS_SCALE, {[TRALALERO]: 3, [BOMBARDIRO]: 5})
if (!demoSeed) throw new Error('No demo seed found')

const documents: SanityDocumentStub[] = [
  {
    _id: UNDERWATER,
    _type: 'arena',
    name: 'Underwater',
    slug: {_type: 'slug', current: 'underwater'},
    description: 'A murky seabed arena. Swimmers thrive; anything with wings or engines struggles.',
  },
  {
    _id: SKY,
    _type: 'arena',
    name: 'Sky',
    slug: {_type: 'slug', current: 'sky'},
    description: 'High above the clouds. Flyers rule here; landlubbers and swimmers flail.',
  },
  {
    _id: TRALALERO,
    _type: 'character',
    name: 'Tralalero Tralala',
    slug: {_type: 'slug', current: 'tralalero-tralala'},
    nfcId: 'tralalero-001',
    tagline: 'A shark in sneakers',
    lore:
      'A three-legged shark who traded fins for a pair of very fast sneakers. Equally at home ' +
      'sprinting along the beach or carving through the deep, Tralalero is fastest and most ' +
      'confident underwater. Up in the open sky, though, those sneakers find nothing to push against.',
    power: 70,
    arenaModifiers: [
      {...key('underwater'), _type: 'arenaModifier', arena: ref(UNDERWATER), value: 20},
      {...key('sky'), _type: 'arenaModifier', arena: ref(SKY), value: -10},
    ],
  },
  {
    _id: BOMBARDIRO,
    _type: 'character',
    name: 'Bombardiro Crocodilo',
    slug: {_type: 'slug', current: 'bombardiro-crocodilo'},
    nfcId: 'bombardiro-001',
    tagline: 'Half crocodile, half bomber plane',
    lore:
      'A crocodile with the body of a bomber plane. Bombardiro dominates the skies with heavy ' +
      'payloads and a terrible grin. Underwater the engines sputter, but deep down it is still ' +
      'a crocodile: a patient ambush hunter that remembers how to hold its breath and strike from below.',
    power: 80,
    arenaModifiers: [
      {...key('underwater'), _type: 'arenaModifier', arena: ref(UNDERWATER), value: -15},
      {...key('sky'), _type: 'arenaModifier', arena: ref(SKY), value: 20},
    ],
  },
  {
    _id: GAME_RULES_ID,
    _type: 'gameRules',
    tierValues: {minor: 10, major: 20, signature: 30},
    abilityBudget: 30,
    maxSignatureAbilities: 1,
    chaosScale: CHAOS_SCALE,
    demoScenario: {arena: ref(UNDERWATER), chaos: DEMO_CHAOS, seed: demoSeed},
  },
]

const client = getCliClient({apiVersion: '2026-11-25'})
const transaction = client.transaction()
for (const doc of documents) {
  if (force) transaction.createOrReplace(doc as SanityDocumentStub & {_id: string})
  else transaction.createIfNotExists(doc as SanityDocumentStub & {_id: string})
}
await transaction.commit()

console.log(
  `${force ? 'Replaced' : 'Ensured'} ${documents.length} documents: ${documents.map((d) => d._id).join(', ')}`,
)
console.log(`Demo scenario: underwater, ${DEMO_CHAOS}% chaos, seed ${demoSeed}`)
