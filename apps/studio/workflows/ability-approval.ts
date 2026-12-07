import {ABILITY_WORKFLOW} from '@brainrot/engine'
import {
  defineAction,
  defineActivity,
  defineField,
  defineStage,
  defineTransition,
  defineWorkflow,
} from '@sanity/workflows/define'

/**
 * One ability's path from the agent's proposal to counting in fights:
 *
 *   Suggested     the Control Room created the ability as a draft and started this instance
 *   Approved      an editor approved it (recorded as the approver)
 *   Validated     the Control Room ran the engine's rules and they passed
 *   Published     the editor published it
 *   Battle ready  the battle-ready Function re-checked the rules and set battleReadyAt
 *
 * The rules are TypeScript, so the Control Room runs them and fires `validate`
 * only when they pass. The last step follows the ability itself: once it has
 * battleReadyAt, the instance moves on, whether the Function's tick or the
 * Control Room's publish action is the call that notices.
 */
export const abilityApproval = defineWorkflow({
  name: ABILITY_WORKFLOW,
  title: 'Ability approval',
  description: 'Takes an agent-proposed ability from suggestion to battle ready.',
  initialStage: 'suggested',
  start: {
    requirements: [{type: 'singleSubject', name: 'one-approval', title: 'Approval already in progress'}],
  },
  fields: [
    defineField({
      type: 'subject',
      name: 'subject',
      title: 'Ability',
      types: ['ability'],
      required: true,
      initialValue: {type: 'input'},
    }),
    defineField({type: 'actor', name: 'approver', title: 'Approved by'}),
  ],
  stages: [
    defineStage({
      name: 'suggested',
      title: 'Suggested',
      description: 'The agent proposed the ability and an editor created it as a draft.',
      activities: [
        defineActivity({
          name: 'review',
          title: 'Review the proposal',
          actions: [
            defineAction({
              name: 'approve',
              title: 'Approve',
              status: 'done',
              ops: [{type: 'field.set', target: {field: 'approver'}, value: {type: 'actor'}}],
            }),
          ],
        }),
      ],
      transitions: [defineTransition({name: 'to-approved', title: 'Approved', to: 'approved'})],
    }),
    defineStage({
      name: 'approved',
      title: 'Approved',
      description: 'Waiting for the game rules to pass.',
      activities: [
        defineActivity({
          name: 'validate',
          title: 'Check the game rules',
          actions: [defineAction({name: 'validate', title: 'Rules pass', status: 'done'})],
        }),
      ],
      transitions: [defineTransition({name: 'to-validated', title: 'Validated', to: 'validated'})],
    }),
    defineStage({
      name: 'validated',
      title: 'Validated',
      description: 'Ready for the editor to publish.',
      activities: [
        defineActivity({
          name: 'publish',
          title: 'Publish the ability',
          actions: [defineAction({name: 'publish', title: 'Published', status: 'done'})],
        }),
      ],
      transitions: [defineTransition({name: 'to-published', title: 'Published', to: 'published'})],
    }),
    defineStage({
      name: 'published',
      title: 'Published',
      description: 'Waiting for the battle-ready Function to re-check the rules.',
      activities: [
        defineActivity({
          name: 'battle-ready',
          title: 'Marked battle ready',
          actions: [
            defineAction({
              name: 'battle-ready',
              title: 'Battle ready',
              when: 'defined($fields.subject->battleReadyAt)',
              status: 'done',
            }),
          ],
        }),
      ],
      transitions: [defineTransition({name: 'to-battle-ready', title: 'Battle ready', to: 'battle-ready'})],
    }),
    defineStage({
      name: 'battle-ready',
      title: 'Battle ready',
      description: 'The ability counts in fights.',
    }),
  ],
})
