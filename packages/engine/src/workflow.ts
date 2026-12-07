/**
 * Names shared by the ability approval workflow's definition (apps/studio),
 * the Control Room and the battle-ready Function, so they can't drift apart.
 */

/** Every surface reads and writes workflows in this partition. */
export const WORKFLOW_PARTITION = 'demo'

export const ABILITY_WORKFLOW = 'ability-approval'

/** Stage names, in pipeline order. */
export const ABILITY_STAGES = ['suggested', 'approved', 'validated', 'published', 'battle-ready'] as const
export type AbilityStage = (typeof ABILITY_STAGES)[number]

/** The caller-fired action that resolves each stage's one activity. */
export const ABILITY_ACTIONS = {
  approve: {activity: 'review', action: 'approve'},
  validate: {activity: 'validate', action: 'validate'},
  publish: {activity: 'publish', action: 'publish'},
} as const
