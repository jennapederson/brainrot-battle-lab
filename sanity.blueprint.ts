import {defineBlueprint, defineDocumentFunction} from '@sanity/blueprints'

export default defineBlueprint({
  resources: [
    defineDocumentFunction({
      name: 'battle-ready',
      displayName: 'Mark abilities battle ready',
      event: {
        on: ['publish'],
        // The handler checks the ability has an approved ability-approval
        // workflow, so publishing without one (say, from the Studio) never
        // makes an ability count in fights. It sets battleReadyAt, which
        // publishes another revision; the !defined(battleReadyAt) guard stops
        // it matching after the first run.
        filter: '_type == "ability" && !defined(battleReadyAt)',
        projection:
          '{_id, name, description, tier, "characterId": character._ref, "arenaIds": arenas[]._ref}',
      },
    }),
  ],
})
