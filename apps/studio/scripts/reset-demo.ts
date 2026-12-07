/**
 * Puts the demo back to its opening state in one command:
 *
 *   npm run reset-demo                  reset
 *   npm run reset-demo -- --dry-run     show what would change, change nothing
 *
 * 1. Deletes every ability on the demo pair's characters: published, drafts
 *    and release versions. The seed creates no abilities, so anything there
 *    came from a demo or a rehearsal.
 * 2. Deletes the ability-approval workflow instances for those abilities, and
 *    any whose ability no longer exists. Open ones are aborted through the
 *    engine first; the engine has no delete, so the documents are then
 *    deleted directly, as `sanity-workflows nuke --instance` does.
 * 3. Clears the stage. The web app keeps the stage in memory, so when it's
 *    running the script calls its reset route as the host (HOST_KEY from
 *    apps/web/.env; WEB_URL overrides http://localhost:3000). When it isn't
 *    running, the script deletes the saved stage session instead.
 * 4. Scores the demo pair against published content and fails unless it's
 *    the scripted 93–70. If it fails, reseed with `npm run seed -- --force`.
 *
 * Runs through `sanity exec --with-user-token`, so it writes as you.
 */
import {existsSync, readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {parseEnv} from 'node:util'
import {ABILITY_WORKFLOW, WORKFLOW_PARTITION} from '@brainrot/engine'
import {createEngine, ENGINE_API_VERSION} from '@sanity/workflows'
import {getCliClient} from 'sanity/cli'
import {DEMO_OPENING, runDemoBattle} from './demo-battle'
import {ROSTER} from './roster'

const dryRun = process.argv.includes('--dry-run')
const client = getCliClient({apiVersion: '2026-11-25', useCdn: false})
const STAGE_SESSION_ID = 'stage.session'

// 1. Abilities on the demo pair, in every perspective.
const publishedId = (id: string) => id.replace(/^(drafts|versions\.[^.]+)\./, '')
const abilities = await client.fetch<{_id: string; name?: string}[]>(
  '*[_type == "ability" && character._ref in $ids]{_id, name}',
  {ids: [ROSTER.demoPair.first, ROSTER.demoPair.second]},
  {perspective: 'raw'},
)

// Their workflow instances, found before the abilities go so orphans can be told apart.
const {projectId, dataset} = client.config()
const subjectPrefix = `dataset:${projectId}:${dataset}:`
const demoAbilityIds = new Set(abilities.map((a) => publishedId(a._id)))
const instances = await client.fetch<{_id: string; subject?: string; open: boolean}[]>(
  `*[_type == "sanity.workflow.instance" && tag == $partition && definition == $definition]{
    _id,
    "subject": fields[name == "subject"][0].value.id,
    "open": !defined(completedAt) && !defined(abortedAt),
  }`,
  {partition: WORKFLOW_PARTITION, definition: ABILITY_WORKFLOW},
)
const existingAbilityIds = new Set(
  (await client.fetch<string[]>('*[_type == "ability"]._id', {}, {perspective: 'raw'})).map(
    publishedId,
  ),
)
const demoInstances = instances.filter((i) => {
  const abilityId = i.subject?.startsWith(subjectPrefix)
    ? i.subject.slice(subjectPrefix.length)
    : null
  return !abilityId || demoAbilityIds.has(abilityId) || !existingAbilityIds.has(abilityId)
})

if (abilities.length === 0) {
  console.log('No demo abilities to remove.')
} else {
  console.log(`${dryRun ? 'Would remove' : 'Removing'} ${abilities.length} ability document(s):`)
  for (const a of abilities) console.log(`  ${a._id}  ${a.name ?? '(no name)'}`)
  if (!dryRun) {
    const transaction = client.transaction()
    for (const a of abilities) transaction.delete(a._id)
    await transaction.commit({visibility: 'sync'})
  }
}

// 2. Their workflow instances.
if (demoInstances.length === 0) {
  console.log('No demo workflow instances to remove.')
} else {
  console.log(
    `${dryRun ? 'Would remove' : 'Removing'} ${demoInstances.length} workflow instance(s):`,
  )
  for (const i of demoInstances) console.log(`  ${i._id}${i.open ? ' (open, aborting first)' : ''}`)
  if (!dryRun) {
    const engine = createEngine({
      client: client.withConfig({apiVersion: ENGINE_API_VERSION}),
      workflowResource: {type: 'dataset', id: `${projectId}.${dataset}`},
      partition: WORKFLOW_PARTITION,
    })
    for (const i of demoInstances.filter((x) => x.open)) {
      await engine.abortInstance({instanceId: i._id, reason: 'Demo reset'})
    }
    const transaction = client.transaction()
    for (const i of demoInstances) transaction.delete(i._id)
    await transaction.commit({visibility: 'sync'})
  }
}

// 3. The stage.
const webEnvFile = fileURLToPath(new URL('../../web/.env', import.meta.url))
const webEnv = existsSync(webEnvFile) ? parseEnv(readFileSync(webEnvFile, 'utf8')) : {}
const webUrl = process.env.WEB_URL ?? 'http://localhost:3000'
const hostKey = webEnv.HOST_KEY

async function resetRunningStage(): Promise<'reset' | 'not running'> {
  let response: Response
  try {
    response = await fetch(`${webUrl}/api/session/reset`, {
      method: 'POST',
      headers: {cookie: `host=${encodeURIComponent(hostKey ?? '')}`},
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    return 'not running'
  }
  if (!response.ok) {
    throw new Error(
      `The web app at ${webUrl} refused the stage reset (${response.status}). ` +
        'Check HOST_KEY in apps/web/.env, or use the Clear stage button.',
    )
  }
  return 'reset'
}

if (dryRun) {
  console.log(`Would clear the stage (web app at ${webUrl}, or the saved session).`)
} else if ((await resetRunningStage()) === 'reset') {
  console.log(`Cleared the stage on the web app at ${webUrl}.`)
} else {
  await client.delete(STAGE_SESSION_ID)
  console.log(`The web app isn't running at ${webUrl}; deleted the saved stage session instead.`)
}

// 4. Check the opening matchup.
const {result, summary} = await runDemoBattle(client)
console.log(`\n${summary}`)
const isOpening = result.a.total === DEMO_OPENING.a && result.b.total === DEMO_OPENING.b
if (dryRun) {
  console.log(
    `\nDry run: nothing changed.${isOpening ? '' : ` The result above is before the reset; expect ${DEMO_OPENING.a}–${DEMO_OPENING.b} after it.`}`,
  )
} else if (!isOpening) {
  console.error(
    `\nExpected ${DEMO_OPENING.a}–${DEMO_OPENING.b}. Reseed with \`npm run seed -- --force\`, then run this again.`,
  )
  process.exit(1)
} else {
  console.log('\nReady for the demo.')
}
