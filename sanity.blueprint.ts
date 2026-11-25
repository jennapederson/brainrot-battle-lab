import {defineBlueprint, defineDocumentFunction} from '@sanity/blueprints'

export default defineBlueprint({
  resources: [
    defineDocumentFunction({
      name: 'battle-ready',
      displayName: 'Mark abilities battle ready',
      event: {
        on: ['publish'],
        // The handler sets battleReadyAt, which publishes another revision. The
        // !defined(battleReadyAt) guard stops it matching after the first run.
        filter: '_type == "ability" && !defined(battleReadyAt)',
        projection: '{_id, name}',
      },
    }),
  ],
})
