import {ABILITY_WORKFLOW} from '@brainrot/engine'
import {createDocument, useApplyDocumentActions} from '@sanity/sdk-react'
import {Badge, Box, Button, Card, Flex, Heading, Stack, Text} from '@sanity/ui'
import {useState} from 'react'
import type {AgentResult} from './agent'
import {abilityRef, useAbilityEngine} from './workflow'

/**
 * Step 2: the editor reviews the agent's proposal and its rule checks. Creating
 * the draft is the editor's action, under the editor's identity: the agent
 * never writes. Creating it also starts the ability's approval workflow.
 */
export function ProposalReview({
  result,
  names,
  onDraftCreated,
  onDiscard,
}: {
  result: AgentResult
  names: {character: string; arena: string}
  onDraftCreated: (documentId: string) => void
  onDiscard: () => void
}) {
  const apply = useApplyDocumentActions()
  const engine = useAbilityEngine()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const {proposal, validation, steps} = result

  async function createDraft() {
    setBusy(true)
    setError(null)
    try {
      const documentId = crypto.randomUUID()
      await apply(
        createDocument(
          {documentType: 'ability', documentId},
          {
            name: proposal.name,
            description: proposal.description,
            tier: proposal.tier,
            character: {_type: 'reference', _ref: proposal.characterId},
            arenas: proposal.arenaIds.map((id) => ({
              _type: 'reference',
              _ref: id,
              _key: id,
            })),
            loreRationale: proposal.loreRationale,
          },
        ),
      )
      await engine.startInstance({
        definition: ABILITY_WORKFLOW,
        initialFields: [{type: 'subject', name: 'subject', value: abilityRef(documentId)}],
      })
      onDraftCreated(documentId)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card padding={4} radius={3} border tone="primary">
      <Stack gap={4}>
        <Flex align="center" gap={2} wrap="wrap">
          <Heading as="h2" size={1}>
            2. Review the proposal
          </Heading>
          <Badge tone="primary">suggested by the agent</Badge>
        </Flex>

        <Stack gap={3}>
          <Flex align="center" gap={2} wrap="wrap">
            <Text size={3} weight="bold">
              {proposal.name}
            </Text>
            <Badge>{proposal.tier}</Badge>
            <Badge>{names.character}</Badge>
            <Badge>{names.arena}</Badge>
          </Flex>
          <Text>{proposal.description}</Text>
          <Box>
            <Text size={1} weight="medium" muted>
              Lore rationale
            </Text>
            <Box marginTop={2}>
              <Text size={1}>{proposal.loreRationale}</Text>
            </Box>
          </Box>
        </Stack>

        <Stack gap={2}>
          <Text size={1} weight="medium" muted>
            Rule checks
          </Text>
          {validation.checks.map((check) => (
            <Text key={check.id} size={1}>
              {check.ok ? '✅' : '❌'} {check.label}
              {check.message ? ` — ${check.message}` : ''}
            </Text>
          ))}
        </Stack>

        <Stack gap={2}>
          <Text size={1} weight="medium" muted>
            How the agent grounded it ({result.model})
          </Text>
          {steps.map((step, i) => (
            <Text key={i} size={0} muted style={{wordBreak: 'break-word'}}>
              <code>{step.tool}</code> {step.input}
            </Text>
          ))}
        </Stack>

        <Flex gap={2}>
          <Button
            tone="positive"
            text="Create draft"
            loading={busy}
            disabled={busy || !validation.ok}
            onClick={createDraft}
          />
          <Button mode="ghost" text="Discard" disabled={busy} onClick={onDiscard} />
        </Flex>
        {!validation.ok && (
          <Text size={1} style={{color: 'var(--card-badge-critical-fg-color)'}}>
            This proposal breaks the game rules, so it can&apos;t become a draft.
          </Text>
        )}
        {error && <Text size={1}>{error}</Text>}
      </Stack>
    </Card>
  )
}
