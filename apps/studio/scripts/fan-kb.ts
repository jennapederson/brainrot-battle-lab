/**
 * Sets up the fan chatter Knowledge Base and the fan guide's Context MCP
 * endpoint. Safe to re-run: it finds existing resources by title or name.
 *
 *   npm run fan-kb              create or update everything, then build
 *   npm run fan-kb -- --no-build
 *   npm run fan-kb -- --fresh   last resort: start a new Knowledge Base; the old one is renamed
 *                               "… (replaced)" and taken off the endpoint, not deleted.
 *                               If the plan has no room for another, nothing changes:
 *                               delete the old one (`npx sanity context delete <id>`)
 *                               and run without --fresh.
 *
 * 1. Finds or creates the Knowledge Base "Battle Lab fan chatter".
 * 2. Uploads each folder under knowledge/ (fan-chatter, fan-wiki, fan-trivia) as its own
 *    files source, replacing the last upload. On an already-built Knowledge Base,
 *    new and changed sources stay pending until someone presses Apply in the
 *    Context app; builds skip them, and no CLI or API call applies them.
 * 3. Adds the dataset's official character lore as a source, so the build can
 *    compare rumors with canon.
 * 4. Builds it and waits.
 * 5. Creates or updates the endpoint `brainrot-battle-lab-fans`
 *    (SANITY_FAN_MCP_NAME): the Knowledge Base plus the dataset.
 *
 * Needs `sanity login` as an organization Administrator or Developer, and the
 * organization ID in SANITY_ORG_ID or apps/web/.env.
 */
import {execFileSync} from 'node:child_process'
import {existsSync, mkdtempSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'

const KB_TITLE = 'Battle Lab fan chatter'
// Neutral on purpose: it says what the material covers, not which source wins.
// Saying "lore is canon" here settles every disagreement before the build sees
// it, so no conflict issues are raised. Precedence lives in the endpoint
// instructions and the Ask agent's prompt instead.
const KB_PURPOSE =
  "Everything about Brainrot Battle Lab's ten original characters: who they are, what they can do, rivalries, " +
  "rumors, tournament recaps, tier-list debates and quirks. It serves a fan guide on the battle stage that " +
  'answers questions from the host and audience and suggests who to battle next.'
/** Folder under knowledge/ → files source title. */
const FILE_SOURCES: Record<string, string> = {
  'fan-chatter': 'Fan chatter',
  'fan-wiki': 'Fan wiki',
  'fan-trivia': 'Fan trivia',
}
const LORE_SOURCE = 'Official character lore'
const LORE_QUERY = '*[_type == "character"]{name, tagline, lore}'
const ENDPOINT = process.env.SANITY_FAN_MCP_NAME || 'brainrot-battle-lab-fans'
const GROQ_FILTER = '_type in ["character", "ability", "arena", "gameRules"]'
const INSTRUCTIONS = [
  'This endpoint serves Brainrot Battle Lab, a card battle game with ten original characters and four arenas.',
  'The dataset holds official game content: character lore, power, arena modifiers, abilities and game rules. It is canon and always current.',
  'The Knowledge Base holds fan chatter written in the game world: rivalries, rumors, tournament recaps and opinions.',
  'Treat chatter as fan opinion. When it contradicts the dataset, the dataset wins.',
  'Never derive current stats, abilities or odds from the Knowledge Base: read the dataset for stats; odds come from the game engine.',
].join(' ')

const studioDir = resolve(import.meta.dirname, '..')
const projectId = process.env.SANITY_STUDIO_PROJECT_ID
const dataset = process.env.SANITY_STUDIO_DATASET
if (!projectId || !dataset) throw new Error('Set SANITY_STUDIO_PROJECT_ID and SANITY_STUDIO_DATASET in apps/studio/.env')
const org = process.env.SANITY_ORG_ID || readWebEnv('SANITY_ORG_ID')
if (!org) throw new Error('Set SANITY_ORG_ID (or add it to apps/web/.env)')
const build = !process.argv.includes('--no-build')
// A fresh Knowledge Base gets every source before its first build. Usually you
// don't need it: apply pending sources in the Context app instead.
const fresh = process.argv.includes('--fresh')

function readWebEnv(name: string): string | undefined {
  const file = join(studioDir, '..', 'web', '.env')
  if (!existsSync(file)) return undefined
  const line = readFileSync(file, 'utf8')
    .split('\n')
    .find((l) => l.startsWith(`${name}=`))
  return line?.slice(name.length + 1).trim() || undefined
}

function sanity(args: string[], {json = true} = {}): any {
  const fullArgs = ['sanity', 'context', ...args, ...(json ? ['--json'] : [])]
  console.log(`$ npx ${fullArgs.join(' ')}`)
  const out = execFileSync('npx', fullArgs, {cwd: studioDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']})
  if (!json) return out
  const parsed = out.trim() ? JSON.parse(out) : null
  if (parsed && typeof parsed === 'object' && 'error' in parsed && parsed.error) {
    throw new Error(parsed.error.message ?? JSON.stringify(parsed.error))
  }
  return parsed
}

const items = (result: any): any[] => (Array.isArray(result) ? result : (result?.data ?? result?.items ?? []))
const kbId = (kb: any): string => kb.publicId ?? kb.id

// 1. Knowledge Base
let kb = items(sanity(['list', '--organization', org])).find((k) => k.title === KB_TITLE)
if (kb && fresh) {
  // Create first, so hitting the plan's Knowledge Base limit changes nothing.
  let created: any
  try {
    created = sanity(['create', '--organization', org, '--title', KB_TITLE, '--description', KB_PURPOSE])
  } catch (error) {
    console.error(
      `\nCould not create a new Knowledge Base, so nothing changed: ${(error as Error).message}\n` +
        `If the plan's Knowledge Base limit is reached, delete the old one and run without --fresh:\n` +
        `  npx sanity context delete ${kbId(kb)}`,
    )
    process.exit(1)
  }
  sanity(['update', kbId(kb), '--title', `${KB_TITLE} (replaced)`])
  console.log(`Knowledge Base ${kbId(kb)} renamed "${KB_TITLE} (replaced)"; delete it in the Context app when done`)
  kb = created
  console.log(`Knowledge Base: ${kbId(kb)} (created)`)
} else if (kb) {
  console.log(`Knowledge Base: ${kbId(kb)} (existing)`)
  if (kb.description !== KB_PURPOSE) {
    // A purpose change only takes effect on a full rebuild, which step 4 runs.
    sanity(['update', kbId(kb), '--description', KB_PURPOSE])
    console.log('Purpose updated')
  }
} else {
  kb = sanity(['create', '--organization', org, '--title', KB_TITLE, '--description', KB_PURPOSE])
  console.log(`Knowledge Base: ${kbId(kb)} (created)`)
}
const id = kbId(kb)

// 2. One files source per folder, each uploaded as one archive. Separate
// sources matter: a conflict is two sources disagreeing.
const sources = items(sanity(['sources', 'list', id]))
const tmp = mkdtempSync(join(tmpdir(), 'fan-kb-'))
for (const [folder, title] of Object.entries(FILE_SOURCES)) {
  const archive = join(tmp, `${folder}.tar.gz`)
  execFileSync('tar', ['-czf', archive, '-C', join(studioDir, 'knowledge', folder), '.'])
  const existing = sources.find((s) => s.title === title)
  if (existing) {
    sanity(['sources', 'upload', id, existing.id, '--file', archive, '--watch'])
  } else {
    sanity(['sources', 'create', id, '--type', 'files', '--title', title, '--file', archive, '--watch'])
  }
}

// 3. Official lore from the dataset
// A Knowledge Base binds one dataset, and Context titles the source after the
// project and dataset rather than --title, so match it by type.
if (!sources.some((s) => s.type === 'sanity-dataset')) {
  sanity([
    'sources', 'create', id,
    '--type', 'sanity-dataset',
    '--title', LORE_SOURCE,
    '--query', LORE_QUERY,
    '--sanity-project-id', projectId,
    '--sanity-dataset-id', dataset,
    '--watch',
  ])
}

// 4. Build
if (build) sanity(['build', id, '--watch'])

// 5. Endpoint
let endpoint: any = null
try {
  endpoint = sanity(['mcp', 'get', ENDPOINT, '--organization', org])
} catch {
  endpoint = null
}
if (endpoint?.name) {
  const kbSources = (endpoint.sources ?? []).filter((s: any) => s.type === 'knowledge-base')
  const isCurrent = (s: any) => [kb.id, kb.publicId].includes(s.id)
  sanity(
    [
      'mcp', 'update', ENDPOINT, '--organization', org,
      ...(kbSources.some(isCurrent) ? [] : ['--add-knowledge-base', id]),
      // Serve only this Knowledge Base, so a replaced one drops off.
      ...kbSources.filter((s: any) => !isCurrent(s)).flatMap((s: any) => ['--remove-knowledge-base', s.id]),
      '--instructions', INSTRUCTIONS,
      '--groq-filter', GROQ_FILTER,
    ],
    {json: false},
  )
  console.log(`Endpoint ${ENDPOINT}: updated`)
} else {
  sanity(
    [
      'mcp', 'create', ENDPOINT, '--organization', org,
      '--title', 'Brainrot Battle Lab fan guide',
      '--knowledge-base', id,
      '--project', projectId,
      '--dataset', dataset,
      '--perspective', 'published',
      '--groq-filter', GROQ_FILTER,
      '--instructions', INSTRUCTIONS,
    ],
    {json: false},
  )
  console.log(`Endpoint ${ENDPOINT}: created`)
}

console.log(`\nDone. Knowledge Base ${id}; the Ask agent connects to ${ENDPOINT}.`)
