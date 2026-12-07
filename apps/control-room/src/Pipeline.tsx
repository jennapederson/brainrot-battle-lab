/**
 * Step 3: every ability with its approval pipeline, driven by the ability's
 * Sanity Workflows instance (ability-approval, see apps/studio/workflows).
 * The tracker shows the instance's stage, kept live by the App SDK adapter:
 *
 *   Suggested     the instance started when the editor created the draft
 *   Approved      the editor fired Approve; the workflow records who
 *   Validated     the engine's rules pass, counting drafts as well as published
 *                 abilities; the Control Room fires Validate itself when they do
 *   Published     the editor published, then the Control Room fired Publish
 *   Battle ready  the battle-ready Function set battleReadyAt and ticked the instance
 *
 * Publish is only offered once the instance reaches Validated.
 */
import {
  ABILITY_ACTIONS,
  ABILITY_STAGES,
  ABILITY_WORKFLOW,
  isTier,
  validateAbility,
  type Ability,
  type AbilityStage,
  type GameRules,
  type ValidationResult,
} from '@brainrot/engine'
import {
  deleteDocument,
  publishDocument,
  useApplyDocumentActions,
  useCurrentUser,
  useDocumentProjection,
  useDocuments,
  useQuery,
  type DocumentHandle,
} from '@sanity/sdk-react'
import {Badge, Box, Button, Card, Flex, Heading, Spinner, Stack, Text} from '@sanity/ui'
import {errorMessage, type Engine} from '@sanity/workflows'
import {useWorkflowInstances, useWorkflowSession} from '@sanity/workflows-ui/sdk'
import {Suspense, useEffect, useRef, useState} from 'react'
import {abilityRef, useAbilityEngine} from './workflow'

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
  battleReadyAt?: string
  _status?: {lastEditedDraftAt?: string; lastEditedPublishedAt?: string}
}

const ABILITY_PROJECTION = `{
  name, description, tier, battleReadyAt,
  "characterId": character._ref, "characterName": character->name,
  "arenaIds": arenas[]._ref, "arenaNames": arenas[]->name
}`

function AbilityCard({handle, highlighted}: {handle: DocumentHandle; highlighted: boolean}) {
  const {data} = useDocumentProjection<AbilityData>({
    ...handle,
    projection: ABILITY_PROJECTION,
  })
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
          {data.arenaNames?.map((name) => (
            <Badge key={name}>{name}</Badge>
          ))}
        </Flex>
        {data.description && (
          <Text size={1} muted>
            {data.description}
          </Text>
        )}
        <Suspense
          fallback={
            <Text muted size={1}>
              Checking the rules…
            </Text>
          }
        >
          <AbilityWorkflow handle={handle} data={data} />
        </Suspense>
      </Stack>
    </Card>
  )
}

interface RulesContext {
  rules: GameRules | null
  characterIds: string[]
  arenaIds: string[]
  abilities: {
    _id: string
    name: string | null
    tier: string | null
    arenaIds: string[] | null
  }[]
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
      ? [
          {
            id: publishedId(a._id),
            name: a.name ?? '',
            tier: a.tier,
            arenaIds: a.arenaIds ?? [],
            battleReady: true,
          },
        ]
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

/** Finds the ability's approval instance (the newest one not aborted) and renders its pipeline. */
function AbilityWorkflow({handle, data}: {handle: DocumentHandle; data: AbilityData}) {
  const engine = useAbilityEngine()
  const {instances, loading, error} = useWorkflowInstances({
    engine,
    documents: [abilityRef(handle.documentId).id],
    filter: 'definition == $definition && !defined(abortedAt)',
    params: {definition: ABILITY_WORKFLOW},
  })
  const [starting, setStarting] = useState(false)

  if (error) return <Text size={1}>Could not load its workflow: {errorMessage(error)}</Text>
  if (loading || !instances)
    return (
      <Text muted size={1}>
        Loading its workflow…
      </Text>
    )
  const instance = instances.at(-1)
  if (!instance) {
    const start = async () => {
      setStarting(true)
      try {
        await engine.startInstance({
          definition: ABILITY_WORKFLOW,
          initialFields: [
            {
              type: 'subject',
              name: 'subject',
              value: abilityRef(handle.documentId),
            },
          ],
        })
      } finally {
        setStarting(false)
      }
    }
    return (
      <Flex gap={2} align="center" wrap="wrap">
        <Text muted size={1}>
          This ability has no approval workflow.
        </Text>
        <Button mode="ghost" text="Start approval" loading={starting} onClick={start} />
      </Flex>
    )
  }
  return <InstanceControls engine={engine} instanceId={instance._id} handle={handle} data={data} />
}

function InstanceControls({
  engine,
  instanceId,
  handle,
  data,
}: {
  engine: Engine
  instanceId: string
  handle: DocumentHandle
  data: AbilityData
}) {
  const session = useWorkflowSession({engine, instanceId})
  const validation = useValidation(handle, data)
  const user = useCurrentUser()
  const apply = useApplyDocumentActions()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const instance = session.evaluation?.instance
  const stage = instance?.currentStage as AbilityStage | undefined
  const at = stage ? ABILITY_STAGES.indexOf(stage) : -1
  const valid = Boolean(validation?.ok)
  const hasDraft = Boolean(data._status?.lastEditedDraftAt)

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

  // Validated is the engine's rules, which only run here: fire Validate once they pass.
  const validateFired = useRef<string | null>(null)
  useEffect(() => {
    if (stage !== 'approved' || !valid || busy || !instance) return
    if (validateFired.current === instance._rev) return
    validateFired.current = instance._rev
    void run('validate', () => session.fireAction(ABILITY_ACTIONS.validate))
  })

  // The Function ticks the instance after it sets battleReadyAt. If this page
  // sees battleReadyAt first, tick it too; a tick that changes nothing is free.
  const ticked = useRef(false)
  useEffect(() => {
    if (stage !== 'published' || !data.battleReadyAt || ticked.current) return
    ticked.current = true
    void session.tick()
  })

  if (session.invalid) return <Text size={1}>Unreadable workflow: {session.invalid.message}</Text>
  if (session.error) return <Text size={1}>Could not load the workflow: {errorMessage(session.error)}</Text>
  if (session.evaluationError) {
    return <Text size={1}>Could not evaluate the workflow: {errorMessage(session.evaluationError)}</Text>
  }
  if (!session.ready || !instance || at < 0)
    return (
      <Text muted size={1}>
        Loading its workflow…
      </Text>
    )

  const approver = instance.fields.find((f) => f.name === 'approver')?.value as {id?: string} | undefined
  const steps: {label: string; state: StepState; detail?: string}[] = [
    {label: 'Suggested', state: 'done'},
    {
      label: 'Approved',
      state: at >= 1 ? 'done' : 'current',
      detail: at >= 1 && approver?.id ? (approver.id === user?.id ? 'by you' : 'by an editor') : undefined,
    },
    {
      label: 'Validated',
      state: at >= 2 ? 'done' : at === 1 ? (valid ? 'waiting' : 'blocked') : 'todo',
      detail: at === 1 && !valid ? 'rules fail' : undefined,
    },
    {
      label: 'Published',
      state: at >= 3 ? 'done' : at === 2 ? 'current' : 'todo',
    },
    {
      label: 'Battle ready',
      state: at >= 4 ? 'done' : at === 3 ? 'waiting' : 'todo',
      detail: at === 3 ? 'Function running…' : undefined,
    },
  ]

  const approve = () => run('approve', () => session.fireAction(ABILITY_ACTIONS.approve))
  const publish = () =>
    run('publish', async () => {
      if (hasDraft) await apply(publishDocument(handle))
      await session.fireAction(ABILITY_ACTIONS.publish)
    })
  const remove = () =>
    run('delete', async () => {
      if (!instance.completedAt) await engine.abortInstance({instanceId, reason: 'Ability deleted'})
      await apply(deleteDocument(handle))
    })

  return (
    <Stack gap={4}>
      <Tracker steps={steps} />

      {(stage === 'approved' || stage === 'validated') && validation && (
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
        {stage === 'suggested' && (
          <Button
            tone="primary"
            text="Approve"
            loading={busy === 'approve'}
            disabled={Boolean(busy)}
            onClick={approve}
          />
        )}
        {stage === 'validated' && (
          <Button
            tone="positive"
            text="Publish"
            loading={busy === 'publish'}
            disabled={Boolean(busy) || !valid}
            onClick={publish}
          />
        )}
        <Button mode="ghost" tone="critical" text="Delete" disabled={Boolean(busy)} onClick={remove} />
      </Flex>
      {stage === 'approved' && !valid && <Text size={1}>Validation is blocked until the rules pass.</Text>}
      {error && <Text size={1}>{error}</Text>}
    </Stack>
  )
}

const STEP_STYLE: Record<
  StepState,
  {
    icon: string
    tone: 'positive' | 'primary' | 'critical' | 'caution' | 'default'
  }
> = {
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
