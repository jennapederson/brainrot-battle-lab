import 'server-only'
import {runBattle, type GameContent} from '@brainrot/engine'
import {findById, loadGameContent} from './content'
import {sanityClient} from './sanity'
import {EMPTY_STAGE, type FightRecord, type StageSlot, type StageState, type ToolUse} from './session-types'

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
  // A question in flight when the server stopped will never be answered.
  return {...EMPTY_STAGE, ...(JSON.parse(doc.state) as Partial<StageState>), asking: null}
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

/** Clears the cards and fights. The fan guide conversation stays. */
export async function resetStage(): Promise<StageState> {
  const {conversation, asking} = await getStage()
  return saveStage({...EMPTY_STAGE, conversation, asking})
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
  return saveStage({...EMPTY_STAGE, conversation: stage.conversation, asking: stage.asking, slotA: slot})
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

/** Most turns kept in the shared conversation (questions plus answers). */
const MAX_CONVERSATION = 20

/** Marks a host question as being answered, so viewers see it right away. One at a time. */
export async function startQuestion(question: string): Promise<StageState> {
  const stage = await getStage()
  if (stage.asking) throw new StageError('The fan guide is still answering the last question')
  return saveStage({...stage, asking: {question, answer: '', tools: []}})
}

/**
 * The answer and lookups so far, for viewers polling the stage. Memory only:
 * partial answers aren't worth saving, and a restart drops the question anyway.
 */
export async function streamAnswer(answer: string, tools: ToolUse[]): Promise<void> {
  const stage = await getStage()
  if (!stage.asking) return
  memory.__stage = Promise.resolve({
    ...stage,
    asking: {...stage.asking, answer, tools},
    updatedAt: new Date().toISOString(),
  })
}

/** Adds the question and its answer, with the lookups behind it, to the conversation. */
export async function finishQuestion(question: string, answer: string, tools: ToolUse[]): Promise<StageState> {
  const stage = await getStage()
  const conversation = [
    ...stage.conversation,
    {role: 'user' as const, content: question},
    {role: 'assistant' as const, content: answer, tools},
  ].slice(-MAX_CONVERSATION)
  return saveStage({...stage, asking: null, conversation})
}

/** Drops a question that failed, so the host can ask again. */
export async function cancelQuestion(): Promise<StageState> {
  const stage = await getStage()
  return stage.asking ? saveStage({...stage, asking: null}) : stage
}

export async function clearConversation(): Promise<StageState> {
  const stage = await getStage()
  return saveStage({...stage, conversation: []})
}

function arenaName(content: GameContent, arenaId: string): string {
  return content.arenas.find((arena) => arena.id === arenaId)?.name ?? arenaId
}

/** An expected problem the host can fix, returned as a 409. */
export class StageError extends Error {}
