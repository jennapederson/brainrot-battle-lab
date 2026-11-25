import {defineField, defineType} from 'sanity'
import {CogIcon} from '@sanity/icons/Cog'

const points = (name: string) =>
  defineField({
    name,
    type: 'number',
    validation: (rule) => rule.required().integer().min(0).max(100),
  })

export const gameRules = defineType({
  name: 'gameRules',
  title: 'Game rules',
  type: 'document',
  icon: CogIcon,
  fields: [
    defineField({
      name: 'tierValues',
      type: 'object',
      description: 'Points each ability tier adds to a fighter’s score.',
      fields: [points('minor'), points('major'), points('signature')],
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'abilityBudget',
      type: 'number',
      description: 'Max ability points a character can have in any single arena.',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'maxSignatureAbilities',
      type: 'number',
      description: 'Max signature-tier abilities per character.',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'chaosScale',
      type: 'number',
      description: 'At 100% chaos, each fighter swings by up to ± this many points.',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'demoScenario',
      type: 'object',
      description: 'Arena, chaos and seed used for stage battles.',
      fields: [
        defineField({
          name: 'arena',
          type: 'reference',
          to: [{type: 'arena'}],
          validation: (rule) => rule.required(),
        }),
        defineField({
          name: 'chaos',
          type: 'number',
          description: 'Percentage, 0–100.',
          validation: (rule) => rule.required().integer().min(0).max(100),
        }),
        defineField({
          name: 'seed',
          type: 'number',
          validation: (rule) => rule.required().integer().min(1),
        }),
      ],
    }),
  ],
  preview: {
    prepare: () => ({title: 'Game rules'}),
  },
})
