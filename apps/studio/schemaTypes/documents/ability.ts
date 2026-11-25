import {defineArrayMember, defineField, defineType} from 'sanity'
import {BoltIcon} from '@sanity/icons/Bolt'

export const ability = defineType({
  name: 'ability',
  type: 'document',
  icon: BoltIcon,
  fieldsets: [
    {
      name: 'workflow',
      title: 'Review workflow',
      description: 'Set by the Battle Control Room and the battle-ready Function.',
      options: {collapsible: true, collapsed: false},
    },
  ],
  fields: [
    defineField({
      name: 'name',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'description',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'tier',
      type: 'string',
      description: 'Point values for each tier are set in Game rules.',
      options: {
        list: [
          {title: 'Minor', value: 'minor'},
          {title: 'Major', value: 'major'},
          {title: 'Signature', value: 'signature'},
        ],
        layout: 'radio',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'character',
      type: 'reference',
      to: [{type: 'character'}],
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'arenas',
      type: 'array',
      of: [defineArrayMember({type: 'reference', to: [{type: 'arena'}]})],
      validation: (rule) => rule.required().min(1).unique(),
    }),
    defineField({
      name: 'loreRationale',
      type: 'text',
      rows: 3,
      description: 'Why this ability fits the character’s lore.',
    }),
    defineField({
      name: 'approvedBy',
      type: 'string',
      fieldset: 'workflow',
      readOnly: true,
    }),
    defineField({
      name: 'approvedAt',
      type: 'datetime',
      fieldset: 'workflow',
      readOnly: true,
    }),
    defineField({
      name: 'battleReadyAt',
      type: 'datetime',
      fieldset: 'workflow',
      description: 'Only abilities with this set count in battles.',
      readOnly: true,
    }),
  ],
  preview: {
    select: {title: 'name', character: 'character.name', tier: 'tier', ready: 'battleReadyAt'},
    prepare: ({title, character, tier, ready}) => ({
      title,
      subtitle: [character, tier, ready ? 'battle ready' : 'not battle ready']
        .filter(Boolean)
        .join(' · '),
    }),
  },
})
