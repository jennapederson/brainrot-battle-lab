import {
  ABILITY_WORKFLOW,
  GAME_CONTENT_QUERY,
  toGameContent,
  validateAbility,
  WORKFLOW_PARTITION,
  type RawGameContent,
} from '@brainrot/engine'
import {createClient} from '@sanity/client'
import {documentEventHandler} from '@sanity/functions'
import {createEngine, ENGINE_API_VERSION} from '@sanity/workflows'

interface AbilityEvent {
  _id: string
  name: string | null
  description: string | null
  tier: string | null
  characterId: string | null
  arenaIds: string[] | null
}

/**
 * Open ability-approval instances for an ability that have passed approval and
 * the Control Room's rule check. An instance is still at Validated if the
 * Control Room hasn't fired its publish action yet when this runs.
 */
const APPROVED_INSTANCES_QUERY = `*[
  _type == "sanity.workflow.instance" && tag == $partition && definition == $definition
  && !defined(completedAt) && !defined(abortedAt)
  && currentStage in ["validated", "published"]
  && $subject in fields[name == "subject"].value.id
]._id`

/**
 * Runs when an ability is published. Publishing alone isn't enough: the
 * ability needs an ability-approval workflow that got past approval and the
 * rule check, so an ability published straight from the Studio never counts.
 * Re-checks the game rules against published content, as a service, marks the
 * ability battle ready only if they pass, then ticks its workflow so it moves
 * to Battle ready. Only battle-ready abilities count in fights. Writes derived
 * data only; editors still approve and publish.
 */
export const handler = documentEventHandler<AbilityEvent>(async ({context, event}) => {
  const ability = event.data
  const label = `"${ability.name ?? ability._id}"`
  const client = createClient({...context.clientOptions, apiVersion: '2026-11-25', useCdn: false})
  const {projectId, dataset} = client.config()

  const instanceIds = await client.fetch<string[]>(APPROVED_INSTANCES_QUERY, {
    partition: WORKFLOW_PARTITION,
    definition: ABILITY_WORKFLOW,
    subject: `dataset:${projectId}:${dataset}:${ability._id}`,
  })
  if (instanceIds.length === 0) {
    console.warn(`Not marking ${label} battle ready: no approved ability-approval workflow`)
    return
  }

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
  if (context.local) return

  // The workflow's last step waits for battleReadyAt. If the instance is at
  // Published, this tick moves it on; if it's still at Validated, the Control
  // Room's publish action does when it lands.
  const engine = createEngine({
    client: client.withConfig({apiVersion: ENGINE_API_VERSION}),
    workflowResource: {type: 'dataset', id: `${projectId}.${dataset}`},
    partition: WORKFLOW_PARTITION,
  })
  for (const instanceId of instanceIds) {
    const {instance} = await engine.tick({instanceId})
    console.log(`Ticked ${instanceId}: now at ${instance.currentStage}`)
  }
})
