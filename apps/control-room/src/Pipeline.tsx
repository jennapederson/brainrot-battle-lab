/**
 * Step 3: every ability with its approval pipeline. Each step reflects real
 * document state, kept live by the App SDK:
 *
 *   Suggested     the ability exists (created as the editor from the agent's proposal)
 *   Approved      approvedBy and approvedAt are set
 *   Validated     the engine's rules pass right now, counting drafts as well as published abilities
 *   Published     the published version is current (no unpublished draft changes)
 *   Battle ready  the battle-ready Function set battleReadyAt, after re-checking the rules
 *
 * Publish is only enabled once the ability is approved and validated.
 */
import {isTier, validateAbility, type Ability, type GameRules, type ValidationResult} from '@brainrot/engine'
import {
  deleteDocument,
  editDocument,
  publishDocument,
  useApplyDocumentActions,
  useCurrentUser,
  useDocumentProjection,
  useDocuments,
  useQuery,
  type DocumentHandle,
} from '@sanity/sdk-react'
import {Badge, Box, Button, Card, Flex, Heading, Spinner, Stack, Text} from '@sanity/ui'
import {Suspense, useState} from 'react'

export function Pipeline({highlightId}: {highlightId: string | null}) {
  return (
    <Stack gap={3}>
      <Heading as="h2" size={1}>
        3. Approve and publish
      </Heading>
      <Suspense fallback={<Text muted>Loading abilities…</Text>}>
        <AbilityList highlightId={highlightId} />
      </Suspense>
    </Stack>
  )
}

function AbilityList({highlightId}: {highlightId: string | null}) {
  const {data} = useDocuments({
    documentType: 'ability',
    orderings: [{field: '_createdAt', direction: 'desc'}],
  })
  if (data.length === 0) return <Text muted>No abilities yet. Ask the agent for one above.</Text>
  return (
    <Stack gap={3}>
      {data.map((handle) => (
        <Suspense key={handle.documentId} fallback={<Card padding={4} border radius={2} />}>
          <AbilityCard handle={handle} highlighted={handle.documentId === highlightId} />
        </Suspense>
      ))}
    </Stack>
  )
}

interface AbilityData {
  name?: string
  description?: string
  tier?: string
  characterId?: string
  characterName?: string
  arenaIds?: string[]
  arenaNames?: string[]
  approvedBy?: string
  approvedAt?: string
  battleReadyAt?: string
  _status?: {lastEditedDraftAt?: string; lastEditedPublishedAt?: string}
}

const ABILITY_PROJECTION = `{
  name, description, tier, approvedBy, approvedAt, battleReadyAt,
  "characterId": character._ref, "characterName": character->name,
  "arenaIds": arenas[]._ref, "arenaNames": arenas[]->name
}`

function AbilityCard({handle, highlighted}: {handle: DocumentHandle; highlighted: boolean}) {
  const {data} = useDocumentProjection<AbilityData>({...handle, projection: ABILITY_PROJECTION})
  if (!data) return null
  return (
    <Card padding={4} border radius={3} tone={highlighted ? 'positive' : 'default'}>
      <Stack gap={4}>
        <Flex gap={2} align="center" wrap="wrap">
          <Text weight="semibold" size={2}>
            {data.name ?? handle.documentId}
          </Text>
          {data.tier && <Badge>{data.tier}</Badge>}
          {data.characterName && <Badge>{data.characterName}</Badge>}
          {data.arenaNames?.map((name) => <Badge key={name}>{name}</Badge>)}
        </Flex>
        {data.description && (
          <Text size={1} muted>
            {data.description}
          </Text>
        )}
        <Suspense fallback={<Text muted size={1}>Checking the rules…</Text>}>
          <PipelineControls handle={handle} data={data} />
        </Suspense>
      </Stack>
    </Card>
  )
}

interface RulesContext {
  rules: GameRules | null
  characterIds: string[]
  arenaIds: string[]
  abilities: {_id: string; name: string | null; tier: string | null; arenaIds: string[] | null}[]
}

// Drafts perspective: other abilities count against the budget even before they're published.
const RULES_CONTEXT_QUERY = `{
  "rules": *[_id == "gameRules"][0]{tierValues, abilityBudget, maxSignatureAbilities, chaosScale},
  "characterIds": *[_type == "character"]._id,
  "arenaIds": *[_type == "arena"]._id,
  "abilities": *[_type == "ability" && character._ref == $characterId]{_id, name, tier, "arenaIds": arenas[]._ref}
}`

const publishedId = (id: string) => id.replace(/^drafts\./, '')

function useValidation(handle: DocumentHandle, data: AbilityData): ValidationResult | null {
  const {data: context} = useQuery<RulesContext>({
    query: RULES_CONTEXT_QUERY,
    params: {characterId: data.characterId ?? ''},
    perspective: 'drafts',
  })
  if (!context.rules) return null
  const existingAbilities: Ability[] = context.abilities.flatMap((a) =>
    a.tier && isTier(a.tier)
      ? [{id: publishedId(a._id), name: a.name ?? '', tier: a.tier, arenaIds: a.arenaIds ?? [], battleReady: true}]
      : [],
  )
  return validateAbility(
    {
      id: publishedId(handle.documentId),
      name: data.name ?? '',
      description: data.description ?? '',
      tier: data.tier ?? '',
      characterId: data.characterId ?? '',
      arenaIds: data.arenaIds ?? [],
    },
    {
      rules: context.rules,
      characterIds: [...new Set(context.characterIds.map(publishedId))],
      arenaIds: [...new Set(context.arenaIds.map(publishedId))],
      existingAbilities,
    },
  )
}

type StepState = 'done' | 'current' | 'blocked' | 'waiting' | 'todo'

function PipelineControls({handle, data}: {handle: DocumentHandle; data: AbilityData}) {
  const validation = useValidation(handle, data)
  const user = useCurrentUser()
  const apply = useApplyDocumentActions()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const hasDraft = Boolean(data._status?.lastEditedDraftAt)
  const isPublished = Boolean(data._status?.lastEditedPublishedAt)
  const approved = Boolean(data.approvedAt)
  const valid = Boolean(validation?.ok)
  const published = isPublished && !hasDraft
  const battleReady = Boolean(data.battleReadyAt)

  const steps: {label: string; state: StepState; detail?: string}[] = [
    {label: 'Suggested', state: 'done'},
    {
      label: 'Approved',
      state: approved ? 'done' : 'current',
      detail: approved ? `by ${data.approvedBy}` : undefined,
    },
    {
      label: 'Validated',
      state: !approved ? 'todo' : valid ? 'done' : 'blocked',
      detail: approved && !valid ? 'rules fail' : undefined,
    },
    {
      label: 'Published',
      state: published ? 'done' : approved && valid ? 'current' : 'todo',
      detail: isPublished && hasDraft ? 'unpublished changes' : undefined,
    },
    {
      label: 'Battle ready',
      state: battleReady && published ? 'done' : published ? 'waiting' : 'todo',
      detail: published && !battleReady ? 'Function running…' : undefined,
    },
  ]

  async function run(name: string, action: () => Promise<unknown>) {
    setBusy(name)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  const approve = () =>
    run('approve', () =>
      apply(
        editDocument(handle, {
          set: {approvedBy: user?.name ?? user?.id ?? 'unknown', approvedAt: new Date().toISOString()},
        }),
      ),
    )

  return (
    <Stack gap={4}>
      <Tracker steps={steps} />

      {approved && validation && !published && (
        <Stack gap={2}>
          {validation.checks.map((check) => (
            <Text key={check.id} size={1}>
              {check.ok ? '✅' : '❌'} {check.label}
              {check.message ? ` — ${check.message}` : ''}
            </Text>
          ))}
        </Stack>
      )}

      <Flex gap={2} wrap="wrap">
        {!approved && (
          <Button tone="primary" text="Approve" loading={busy === 'approve'} disabled={Boolean(busy)} onClick={approve} />
        )}
        {approved && hasDraft && (
          <Button
            tone="positive"
            text="Publish"
            loading={busy === 'publish'}
            disabled={Boolean(busy) || !valid}
            onClick={() => run('publish', () => apply(publishDocument(handle)))}
          />
        )}
        <Button
          mode="ghost"
          tone="critical"
          text="Delete"
          disabled={Boolean(busy)}
          onClick={() => run('delete', () => apply(deleteDocument(handle)))}
        />
      </Flex>
      {approved && hasDraft && !valid && (
        <Text size={1}>Publishing is blocked until the rules pass.</Text>
      )}
      {error && <Text size={1}>{error}</Text>}
    </Stack>
  )
}

const STEP_STYLE: Record<StepState, {icon: string; tone: 'positive' | 'primary' | 'critical' | 'caution' | 'default'}> = {
  done: {icon: '✓', tone: 'positive'},
  current: {icon: '●', tone: 'primary'},
  blocked: {icon: '✕', tone: 'critical'},
  waiting: {icon: '…', tone: 'caution'},
  todo: {icon: '○', tone: 'default'},
}

function Tracker({steps}: {steps: {label: string; state: StepState; detail?: string}[]}) {
  return (
    <Flex gap={2} wrap="wrap" align="flex-start">
      {steps.map((step, i) => {
        const style = STEP_STYLE[step.state]
        return (
          <Flex key={step.label} gap={2} align="flex-start">
            {i > 0 && (
              <Box paddingTop={2}>
                <Text size={1} muted>
                  →
                </Text>
              </Box>
            )}
            <Card padding={2} radius={2} tone={style.tone} border style={{minWidth: 104}}>
              <Stack gap={2}>
                <Flex gap={2} align="center">
                  {step.state === 'waiting' ? <Spinner muted /> : <Text size={1}>{style.icon}</Text>}
                  <Text size={1} weight="semibold">
                    {step.label}
                  </Text>
                </Flex>
                {step.detail && (
                  <Text size={0} muted>
                    {step.detail}
                  </Text>
                )}
              </Stack>
            </Card>
          </Flex>
        )
      })}
    </Flex>
  )
}
