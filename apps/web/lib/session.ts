import 'server-only'
import {runBattle, type GameContent} from '@brainrot/engine'
import {findById, loadGameContent} from './content'
import {sanityClient} from './sanity'
import {EMPTY_STAGE, type FightRecord, type StageSlot, type StageState} from './session-types'

/**
 * The stage session lives in this server's memory, so polls and taps are fast,
 * and is saved in the background to one Sanity document so it survives a
 * restart. The document has a private ID (IDs containing a dot aren't publicly
 * readable) and stores the state as a JSON string: it's app state, not content.
 *
 * Memory only works with a single server process, which is fine locally.
 * Hosting on several instances needs a shared store instead.
 */
const SESSION_ID = 'stage.session'

interface SessionDoc {
  _id: string
  _type: 'stageSession'
  state: string
}

// On globalThis so dev-server module reloads keep the same state.
const memory = globalThis as typeof globalThis & {
  __stage?: Promise<StageState>
  __stageSaves?: Promise<unknown>
}

export function getStage(): Promise<StageState> {
  memory.__stage ??= loadSavedStage()
  return memory.__stage
}

async function loadSavedStage(): Promise<StageState> {
  const doc = await sanityClient().getDocument<SessionDoc>(SESSION_ID)
  if (!doc?.state) return EMPTY_STAGE
  return {...EMPTY_STAGE, ...(JSON.parse(doc.state) as Partial<StageState>)}
}

async function saveStage(state: Omit<StageState, 'updatedAt'>): Promise<StageState> {
  const next: StageState = {...state, updatedAt: new Date().toISOString()}
  memory.__stage = Promise.resolve(next)
  // Chain saves so they reach Sanity in order; don't wait for indexing.
  memory.__stageSaves = (memory.__stageSaves ?? Promise.resolve())
    .then(() =>
      sanityClient().createOrReplace<SessionDoc>(
        {_id: SESSION_ID, _type: 'stageSession', state: JSON.stringify(next)},
        {visibility: 'async'},
      ),
    )
    .catch((error) => console.error('Saving the stage session failed', error))
  return next
}

export function resetStage(): Promise<StageState> {
  return saveStage(EMPTY_STAGE)
}

/**
 * A host's card tap. Tapping a card already on stage does nothing, so
 * reloading the card page is safe. Otherwise the card fills the next empty
 * slot; with both slots full it starts a new matchup in slot A.
 */
export async function tapCard(characterId: string): Promise<StageState> {
  const content = await loadGameContent()
  const character = findById(content, characterId)
  const slot: StageSlot = {characterId, name: character.name, tagline: character.tagline}
  const stage = await getStage()

  if (stage.slotA?.characterId === characterId || stage.slotB?.characterId === characterId) {
    return stage
  }
  if (!stage.slotA) return saveStage({...stage, slotA: slot})
  if (!stage.slotB) return saveStage({...stage, slotB: slot})
  return saveStage({...EMPTY_STAGE, slotA: slot})
}

/**
 * Takes a card off stage. The other card keeps its slot and the next tap
 * fills the empty one. Any fight result goes too, since it scored a matchup
 * that no longer exists; re-adding the card starts over at Fight. Removing a
 * card that isn't on stage does nothing.
 */
export async function removeCard(characterId: string): Promise<StageState> {
  const stage = await getStage()
  const inA = stage.slotA?.characterId === characterId
  const inB = stage.slotB?.characterId === characterId
  if (!inA && !inB) return stage
  return saveStage({
    ...stage,
    slotA: inA ? null : stage.slotA,
    slotB: inB ? null : stage.slotB,
    lastFight: null,
    previousFight: null,
  })
}

/**
 * Scores the matchup on stage with the demo scenario (arena, chaos, seed)
 * against freshly published content. A rematch reuses the same inputs, so any
 * change in the result comes from content.
 */
export async function fight(kind: FightRecord['kind']): Promise<StageState> {
  const stage = await getStage()
  if (!stage.slotA || !stage.slotB) throw new StageError('Two cards must be on stage to fight')
  if (kind === 'rematch' && !stage.lastFight) throw new StageError('Nothing to rematch yet')

  const content = await loadGameContent()
  const scenario = content.demoScenario
  if (!scenario) throw new StageError('Game rules has no complete demo scenario')

  const a = findById(content, stage.slotA.characterId)
  const b = findById(content, stage.slotB.characterId)
  const result = runBattle({a: a.fighter, b: b.fighter, ...scenario, rules: content.rules})

  const record: FightRecord = {
    kind,
    at: new Date().toISOString(),
    arenaName: arenaName(content, scenario.arenaId),
    result,
    revisions: {[a.id]: a.contentRevision, [b.id]: b.contentRevision},
  }
  return saveStage({...stage, lastFight: record, previousFight: stage.lastFight})
}

function arenaName(content: GameContent, arenaId: string): string {
  return content.arenas.find((arena) => arena.id === arenaId)?.name ?? arenaId
}

/** An expected problem the host can fix, returned as a 409. */
export class StageError extends Error {}
