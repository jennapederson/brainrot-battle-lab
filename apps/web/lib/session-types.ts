import type {BattleResult} from '@brainrot/engine'

/** One fight or rematch, with the content it was scored against. */
export interface FightRecord {
  kind: 'fight' | 'rematch'
  at: string
  arenaName: string
  result: BattleResult
  /** Each fighter's content revision when scored (character plus battle-ready abilities), by character ID. */
  revisions: Record<string, string>
}

export interface StageSlot {
  characterId: string
  name: string
  tagline: string
}

/** One tool call the fan guide made while answering, shortened for display. */
export interface ToolUse {
  tool: string
  input: string
  /** Null until the tool returns. */
  output: string | null
}

/** One message in the fan guide conversation. Answers carry the lookups behind them. */
export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
  tools?: ToolUse[]
}

/** What the stage view and card page read from /api/session. */
export interface StageState {
  slotA: StageSlot | null
  slotB: StageSlot | null
  lastFight: FightRecord | null
  /** The fight before the last one, kept so a rematch can show before and after. */
  previousFight: FightRecord | null
  /** The host's fan guide conversation, oldest first, so every viewer sees it. */
  conversation: ChatTurn[]
  /** The question the fan guide is answering right now, with the answer and lookups so far. */
  asking: AskProgress | null
  updatedAt: string | null
}

export const EMPTY_STAGE: StageState = {
  slotA: null,
  slotB: null,
  lastFight: null,
  previousFight: null,
  conversation: [],
  asking: null,
  updatedAt: null,
}

/** A question being answered: the answer and tool calls so far. */
export interface AskProgress {
  question: string
  answer: string
  tools: ToolUse[]
}

/** What POST /api/ask streams, one JSON object per line. Progress events carry everything so far. */
export type AskEvent =
  | {type: 'progress'; answer: string; tools: ToolUse[]}
  | {type: 'done'; stage: StageState}
  | {type: 'error'; error: string}
