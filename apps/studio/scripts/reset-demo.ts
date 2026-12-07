/**
 * Puts the demo back to its opening state in one command:
 *
 *   npm run reset-demo                  the original set (default)
 *   npm run reset-demo -- --set test    the test set
 *   npm run reset-demo -- --dry-run     show what would change, change nothing
 *
 * 1. Deletes every ability on the demo pair's characters: published, drafts
 *    and release versions. The seed creates no abilities, so anything there
 *    came from a demo or a rehearsal.
 * 2. Clears the stage. The web app keeps the stage in memory, so when it's
 *    running the script calls its reset route as the host (HOST_KEY from
 *    apps/web/.env; WEB_URL overrides http://localhost:3000). When it isn't
 *    running, the script deletes the saved stage session instead.
 * 3. Scores the demo pair against published content and fails unless it's
 *    the scripted 93–70. If it fails, reseed with `npm run seed -- --force`.
 *
 * Runs through `sanity exec --with-user-token`, so it writes as you.
 */
import {existsSync, readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {parseEnv} from 'node:util'
import {getCliClient} from 'sanity/cli'
import {DEMO_OPENING, runDemoBattle} from './demo-battle'
import {ROSTER, setFromArgs} from './roster'

const dryRun = process.argv.includes('--dry-run')
const set = ROSTER[setFromArgs()]
const client = getCliClient({apiVersion: '2026-11-25', useCdn: false})
const STAGE_SESSION_ID = 'stage.session'

// 1. Abilities on the demo pair, in every perspective.
const abilities = await client.fetch<{_id: string; name?: string}[]>(
  '*[_type == "ability" && character._ref in $ids]{_id, name}',
  {ids: [set.demoPair.first, set.demoPair.second]},
  {perspective: 'raw'},
)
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

// 2. The stage.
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

// 3. Check the opening matchup.
const {result, summary} = await runDemoBattle(client, set)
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
