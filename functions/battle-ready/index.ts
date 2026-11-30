import {
  GAME_CONTENT_QUERY,
  toGameContent,
  validateAbility,
  type RawGameContent,
} from '@brainrot/engine'
import {createClient} from '@sanity/client'
import {documentEventHandler} from '@sanity/functions'

interface AbilityEvent {
  _id: string
  name: string | null
  description: string | null
  tier: string | null
  characterId: string | null
  arenaIds: string[] | null
}

/**
 * Runs when an approved ability is published. Re-checks the game rules against
 * published content, as a service, and marks the ability battle ready only if
 * they pass. Only battle-ready abilities count in fights. Writes derived data
 * only; editors still approve and publish.
 */
export const handler = documentEventHandler<AbilityEvent>(async ({context, event}) => {
  const ability = event.data
  const label = `"${ability.name ?? ability._id}"`
  const client = createClient({...context.clientOptions, apiVersion: '2026-11-25', useCdn: false})

  const content = toGameContent(
    await client.withConfig({perspective: 'published'}).fetch<RawGameContent>(GAME_CONTENT_QUERY),
  )
  const character = content.characters.find((c) => c.id === ability.characterId)
  const validation = validateAbility(
    {
      id: ability._id,
      name: ability.name ?? '',
      description: ability.description ?? '',
      tier: ability.tier ?? '',
      characterId: ability.characterId ?? '',
      arenaIds: ability.arenaIds ?? [],
    },
    {
      rules: content.rules,
      characterIds: content.characters.map((c) => c.id),
      arenaIds: content.arenas.map((a) => a.id),
      existingAbilities: character?.fighter.abilities ?? [],
    },
  )

  if (!validation.ok) {
    const failed = validation.checks.filter((check) => !check.ok)
    console.warn(
      `Not marking ${label} battle ready: ${failed.map((c) => c.message ?? c.label).join('; ')}`,
    )
    return
  }

  await client
    .patch(ability._id, {setIfMissing: {battleReadyAt: new Date().toISOString()}})
    .commit({dryRun: Boolean(context.local)})

  console.log(`${context.local ? '[dry run] ' : ''}Marked ${label} battle ready`)
})
