import {defineArrayMember, defineField, defineType} from 'sanity'
import {UserIcon} from '@sanity/icons/User'

export const character = defineType({
  name: 'character',
  type: 'document',
  icon: UserIcon,
  fields: [
    defineField({
      name: 'name',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      options: {source: 'name'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'nfcId',
      title: 'NFC ID',
      type: 'string',
      description: 'Identifier written into the card’s NFC tag URL (/tap/<nfcId>).',
      validation: (rule) =>
        rule.required().custom(async (nfcId, context) => {
          if (!nfcId) return true
          const client = context.getClient({apiVersion: '2026-11-25'})
          const id = context.document?._id?.replace(/^drafts\./, '')
          const count = await client.fetch<number>(
            'count(*[_type == "character" && nfcId == $nfcId && !(_id in [$id, "drafts." + $id])])',
            {nfcId, id},
          )
          return count === 0 || 'Another character already uses this NFC ID'
        }),
    }),
    defineField({
      name: 'tagline',
      type: 'string',
    }),
    defineField({
      name: 'lore',
      type: 'text',
      rows: 5,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'image',
      type: 'image',
      options: {hotspot: true},
      fields: [defineField({name: 'alt', title: 'Alternative text', type: 'string'})],
    }),
    defineField({
      name: 'power',
      type: 'number',
      validation: (rule) => rule.required().integer().min(1).max(150),
    }),
    defineField({
      name: 'arenaModifiers',
      type: 'array',
      description: 'Bonus or penalty in each arena. Use negative values for weaknesses.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'arenaModifier',
          fields: [
            defineField({
              name: 'arena',
              type: 'reference',
              to: [{type: 'arena'}],
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'value',
              type: 'number',
              validation: (rule) => rule.required().integer().min(-50).max(50),
            }),
          ],
          preview: {
            select: {arena: 'arena.name', value: 'value'},
            prepare: ({arena, value}) => ({
              title: arena ?? 'Arena',
              subtitle: typeof value === 'number' ? (value > 0 ? `+${value}` : `${value}`) : '',
            }),
          },
        }),
      ],
    }),
  ],
  preview: {
    select: {title: 'name', subtitle: 'tagline', media: 'image'},
  },
})
