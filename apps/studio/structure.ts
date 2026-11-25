import type {StructureResolver} from 'sanity/structure'

export const structure: StructureResolver = (S) =>
  S.list()
    .title('Content')
    .items([
      S.documentTypeListItem('character'),
      S.documentTypeListItem('ability'),
      S.documentTypeListItem('arena'),
      S.divider(),
      S.listItem().singleton('gameRules'),
    ])
