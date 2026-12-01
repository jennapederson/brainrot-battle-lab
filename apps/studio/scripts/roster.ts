/**
 * The seedable character sets, shared by the seed, set-demo-seed and
 * check-demo scripts.
 *
 * - `original`: ten original characters and four arenas, for the demo. The
 *   characters and their designs are invented for this game.
 * - `test`: the two Italian Brainrot characters from the purchased cards,
 *   kept for local testing only.
 *
 * Each set has a demo pair with the scripted numbers: power 70 with +20
 * underwater, against power 80 with -15 underwater. With +3 and +5 chaos the
 * pair scores 93–70, and a signature underwater ability (+30) for the second
 * fighter flips it to 93–100. Stats are invented for the game.
 */
import type {SanityDocumentStub} from '@sanity/client'

export type SetName = 'original' | 'test'
export const SET_NAMES: SetName[] = ['original', 'test']

export interface CharacterSeed {
  id: string
  name: string
  slug: string
  nfcId: string
  tagline: string
  lore: string
  power: number
  /** Arena ID to modifier. */
  modifiers: Record<string, number>
  /** Alt text for the card art in `seed/images/<slug>.jpg`, when the set has art. */
  imageAlt?: string
}

export interface ArenaSeed {
  id: string
  name: string
  slug: string
  description: string
}

export interface RosterSet {
  arenas: ArenaSeed[]
  characters: CharacterSeed[]
  /** The scripted matchup: first fighter gets +3 chaos, second +5. */
  demoPair: {first: string; second: string}
}

export const UNDERWATER = 'arena-underwater'
export const SKY = 'arena-sky'
export const VOLCANO = 'arena-volcano'
export const CITY = 'arena-city'

const underwater: ArenaSeed = {
  id: UNDERWATER,
  name: 'Underwater',
  slug: 'underwater',
  description: 'A murky seabed arena. Swimmers thrive; anything with wings or engines struggles.',
}
const sky: ArenaSeed = {
  id: SKY,
  name: 'Sky',
  slug: 'sky',
  description: 'High above the clouds. Flyers rule here; landlubbers and swimmers flail.',
}
const volcano: ArenaSeed = {
  id: VOLCANO,
  name: 'Volcano',
  slug: 'volcano',
  description: 'A crater rim of bubbling lava and falling ash. Anything fireproof thrives; anything soft, wet or sugary wilts.',
}
const city: ArenaSeed = {
  id: CITY,
  name: 'City',
  slug: 'city',
  description: 'Rooftops, traffic and neon at rush hour. Street-smart fighters use every shortcut; wild ones get lost.',
}

const original: RosterSet = {
  arenas: [underwater, sky, volcano, city],
  demoPair: {first: 'character-puffington-snorkel', second: 'character-baron-blimpwhisker'},
  characters: [
    {
      id: 'character-puffington-snorkel',
      name: 'Puffington Snorkel',
      slug: 'puffington-snorkel',
      nfcId: 'puffington-001',
      tagline: 'A pufferfish in a brass diving helmet',
      lore:
        'A pufferfish who found an old brass diving helmet and never took it off. Underwater he is ' +
        'quick, puffed and fearless, bouncing off rocks like a spiky cannonball. Near a volcano the ' +
        'helmet heats up like a kettle, and Puffington deflates fast.',
      power: 70,
      modifiers: {[UNDERWATER]: 20, [VOLCANO]: -10},
      imageAlt: 'A spiky pufferfish in a brass diving helmet, bouncing off a rock underwater',
    },
    {
      id: 'character-baron-blimpwhisker',
      name: 'Baron Blimpwhisker',
      slug: 'baron-blimpwhisker',
      nfcId: 'blimpwhisker-001',
      tagline: 'A walrus who floats like a blimp',
      lore:
        'A walrus so full of hot air that he drifts above the rooftops like a blimp, tusks first. ' +
        'In the open sky the Baron is heavy and hard to shift, but city antennas snag his tusks and ' +
        'volcanic heat makes him swell out of control. Underwater he bobs straight back to the ' +
        'surface, but deep down he is still a walrus: he remembers the cold sea floor, how to hold ' +
        'his breath, and how to haul himself down with his tusks.',
      power: 80,
      modifiers: {[UNDERWATER]: -15, [SKY]: 15, [CITY]: -10, [VOLCANO]: -10},
      imageAlt: 'A walrus inflated like a blimp, floating tusks first above the rooftops',
    },
    {
      id: 'character-molten-mabel',
      name: 'Molten Mabel',
      slug: 'molten-mabel',
      nfcId: 'mabel-001',
      tagline: 'A snail with a volcano for a shell',
      lore:
        'A snail who carries a small, grumpy volcano on her back. Mabel is slow, but nothing at a ' +
        'crater rim can touch her: she simply erupts. Water is another story. One splash and her ' +
        'shell fizzles into a sad cloud of steam.',
      power: 68,
      modifiers: {[VOLCANO]: 25, [UNDERWATER]: -20},
      imageAlt: 'A snail whose shell is a small smoking volcano, on a lava-lit crater rim',
    },
    {
      id: 'character-sergeant-sprinkles',
      name: 'Sergeant Sprinkles',
      slug: 'sergeant-sprinkles',
      nfcId: 'sprinkles-001',
      tagline: 'A hedgehog with sprinkles for spines',
      lore:
        'A hedgehog whose spines are candy sprinkles, and who runs the city like a drill sergeant. ' +
        'Sprinkles knows every alley and every bakery back door. In the heat of a volcano, though, ' +
        'the sprinkles start to melt, and so does the discipline.',
      power: 72,
      modifiers: {[CITY]: 15, [VOLCANO]: -10},
      imageAlt: 'A stern hedgehog with candy-sprinkle spines and a drill sergeant\'s hat on a city street',
    },
    {
      id: 'character-conehorn',
      name: 'Conehorn',
      slug: 'conehorn',
      nfcId: 'conehorn-001',
      tagline: 'A narwhal with a traffic cone for a horn',
      lore:
        'A narwhal who lost its tusk and replaced it with an orange traffic cone. Conehorn swims ' +
        'well and directs city traffic even better, waving cars around with a flick of the head. ' +
        'In the open sky there is nothing to direct and nothing to swim in.',
      power: 68,
      modifiers: {[UNDERWATER]: 10, [CITY]: 10, [SKY]: -20},
      imageAlt: 'A narwhal with a traffic cone for a horn, leaping out of a city canal',
    },
    {
      id: 'character-gloria-glimmerwing',
      name: 'Gloria Glimmerwing',
      slug: 'gloria-glimmerwing',
      nfcId: 'glimmerwing-001',
      tagline: 'A firefly with a lighthouse lamp',
      lore:
        'A firefly whose glow is a full-size lighthouse lamp. Gloria is small and not very strong, ' +
        'but she dazzles: opponents in the night sky or the neon city lose track of everything but ' +
        'her beam. Underwater the lamp still shines, just not very far.',
      power: 64,
      modifiers: {[SKY]: 15, [CITY]: 15, [UNDERWATER]: -5},
      imageAlt: 'A firefly with a lighthouse lamp for a tail, shining over a neon city at night',
    },
    {
      id: 'character-bunsley-breadbison',
      name: 'Bunsley Breadbison',
      slug: 'bunsley-breadbison',
      nfcId: 'bunsley-001',
      tagline: 'A bison made of sourdough',
      lore:
        'A bison baked from a very large sourdough loaf. Bunsley charges hard, and in volcanic heat ' +
        'his crust only gets tougher. Water is his worst nightmare: one dunk and he goes soggy from ' +
        'horns to hooves.',
      power: 75,
      modifiers: {[VOLCANO]: 15, [UNDERWATER]: -20},
      imageAlt: 'A bison made of crusty sourdough charging across a glowing volcanic landscape',
    },
    {
      id: 'character-professor-quillsworth',
      name: 'Professor Quillsworth',
      slug: 'professor-quillsworth',
      nfcId: 'quillsworth-001',
      tagline: 'A porcupine owl with fountain-pen quills',
      lore:
        'Half porcupine, half owl, and entirely too fond of lecturing. Every quill is a fountain ' +
        'pen. The Professor glides over rooftops and through the night sky taking notes on everyone. ' +
        'Near a volcano the ink boils and the notes are ruined.',
      power: 68,
      modifiers: {[SKY]: 10, [CITY]: 10, [VOLCANO]: -15},
      imageAlt: 'A porcupine owl with fountain-pen quills and spectacles, gliding over moonlit rooftops',
    },
    {
      id: 'character-gumbolt',
      name: 'Gumbolt',
      slug: 'gumbolt',
      nfcId: 'gumbolt-001',
      tagline: 'An armadillo shaped like a gumball machine',
      lore:
        'An armadillo with a glass dome full of gumballs. Gumbolt curls up and rolls down city ' +
        'streets at alarming speed, scattering gumballs behind it. In the sky there is no ground to ' +
        'roll on, so it just drops, and underwater the gumballs start to dissolve.',
      power: 72,
      modifiers: {[CITY]: 20, [SKY]: -15, [UNDERWATER]: -10},
      imageAlt: 'An armadillo with a gumball-machine shell rolling down a city street, scattering gumballs',
    },
    {
      id: 'character-stormy-mcdrizzle',
      name: 'Stormy McDrizzle',
      slug: 'stormy-mcdrizzle',
      nfcId: 'mcdrizzle-001',
      tagline: 'A llama with a rain cloud for wool',
      lore:
        'A llama whose wool is a small, permanent rain cloud. Stormy floats through the sky with ' +
        'ease and feels right at home in the wet. Over a volcano the cloud boils away, leaving one ' +
        'very bald, very annoyed llama.',
      power: 70,
      modifiers: {[SKY]: 20, [UNDERWATER]: 5, [VOLCANO]: -20},
      imageAlt: 'A llama whose wool is a small rain cloud, floating among the clouds',
    },
  ],
}

const test: RosterSet = {
  arenas: [underwater, sky],
  demoPair: {first: 'character-tralalero', second: 'character-bombardiro'},
  characters: [
    {
      id: 'character-tralalero',
      name: 'Tralalero Tralala',
      slug: 'tralalero-tralala',
      nfcId: 'tralalero-001',
      tagline: 'A shark in sneakers',
      lore:
        'A three-legged shark who traded fins for a pair of very fast sneakers. Equally at home ' +
        'sprinting along the beach or carving through the deep, Tralalero is fastest and most ' +
        'confident underwater. Up in the open sky, though, those sneakers find nothing to push against.',
      power: 70,
      modifiers: {[UNDERWATER]: 20, [SKY]: -10},
    },
    {
      id: 'character-bombardiro',
      name: 'Bombardiro Crocodilo',
      slug: 'bombardiro-crocodilo',
      nfcId: 'bombardiro-001',
      tagline: 'Half crocodile, half bomber plane',
      lore:
        'A crocodile with the body of a bomber plane. Bombardiro dominates the skies with heavy ' +
        'payloads and a terrible grin. Underwater the engines sputter, but deep down it is still ' +
        'a crocodile: a patient ambush hunter that remembers how to hold its breath and strike from below.',
      power: 80,
      modifiers: {[UNDERWATER]: -15, [SKY]: 20},
    },
  ],
}

export const ROSTER: Record<SetName, RosterSet> = {original, test}

/** Reads `--set <name>` (or `--set=<name>`) from the command line; defaults to `original`. */
export function setFromArgs(argv: string[] = process.argv): SetName {
  const i = argv.findIndex((a) => a === '--set' || a.startsWith('--set='))
  if (i === -1) return 'original'
  const value = argv[i].includes('=') ? argv[i].split('=')[1] : argv[i + 1]
  if (!SET_NAMES.includes(value as SetName)) {
    throw new Error(`Unknown set "${value}". Use one of: ${SET_NAMES.join(', ')}`)
  }
  return value as SetName
}

/** The chaos each fighter in the demo pair needs: +3 for the first, +5 for the second. */
export function demoChaosTargets(set: RosterSet): Record<string, number> {
  return {[set.demoPair.first]: 3, [set.demoPair.second]: 5}
}

const ref = (id: string) => ({_type: 'reference', _ref: id})

export function arenaDocument(arena: ArenaSeed): SanityDocumentStub & {_id: string} {
  return {
    _id: arena.id,
    _type: 'arena',
    name: arena.name,
    slug: {_type: 'slug', current: arena.slug},
    description: arena.description,
  }
}

export function characterDocument(c: CharacterSeed): SanityDocumentStub & {_id: string} {
  return {
    _id: c.id,
    _type: 'character',
    name: c.name,
    slug: {_type: 'slug', current: c.slug},
    nfcId: c.nfcId,
    tagline: c.tagline,
    lore: c.lore,
    power: c.power,
    arenaModifiers: Object.entries(c.modifiers).map(([arenaId, value]) => ({
      _key: arenaId.replace(/^arena-/, ''),
      _type: 'arenaModifier',
      arena: ref(arenaId),
      value,
    })),
  }
}

export {ref}
