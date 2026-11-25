/**
 * De-risk spike: as the signed-in editor, create an ability draft, approve
 * it, publish it, and watch the battle-ready Function set battleReadyAt.
 * Replaced by the real request/review/pipeline UI in steps 4 and 5.
 */
import {
  createDocument,
  deleteDocument,
  editDocument,
  publishDocument,
  useApplyDocumentActions,
  useCurrentUser,
  useDocumentProjection,
  useDocuments,
  type DocumentHandle,
} from '@sanity/sdk-react'
import {Badge, Box, Button, Card, Container, Flex, Heading, Stack, Text} from '@sanity/ui'
import {Suspense, useState} from 'react'

export function PipelineSpike() {
  return (
    <Container width={2} padding={5}>
      <Stack gap={5}>
        <Heading as="h1">Control Room spike</Heading>
        <CreateDraft />
        <Suspense fallback={<Text muted>Loading abilities…</Text>}>
          <AbilityList />
        </Suspense>
      </Stack>
    </Container>
  )
}

function CreateDraft() {
  const apply = useApplyDocumentActions()
  const [busy, setBusy] = useState(false)

  async function create() {
    setBusy(true)
    try {
      await apply(
        createDocument(
          {documentType: 'ability', documentId: crypto.randomUUID()},
          {
            name: 'Spike test ability (delete me)',
            description: 'Created from the Control Room spike.',
            tier: 'minor',
            character: {_type: 'reference', _ref: 'character-tralalero'},
            arenas: [{_type: 'reference', _ref: 'arena-sky', _key: 'sky'}],
            loreRationale: 'Test only.',
          },
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box>
      <Button text="Create test draft" tone="primary" onClick={create} loading={busy} />
    </Box>
  )
}

function AbilityList() {
  const {data} = useDocuments({
    documentType: 'ability',
    orderings: [{field: '_createdAt', direction: 'desc'}],
  })
  if (data.length === 0) return <Text muted>No abilities yet.</Text>
  return (
    <Stack gap={3}>
      {data.map((handle) => (
        <Suspense key={handle.documentId} fallback={<Card padding={4} border />}>
          <AbilityRow {...handle} />
        </Suspense>
      ))}
    </Stack>
  )
}

interface AbilityRowData {
  name?: string
  tier?: string
  approvedBy?: string
  approvedAt?: string
  battleReadyAt?: string
  _status?: {lastEditedDraftAt?: string; lastEditedPublishedAt?: string}
}

function AbilityRow(handle: DocumentHandle) {
  const {data} = useDocumentProjection<AbilityRowData>({
    ...handle,
    projection: '{name, tier, approvedBy, approvedAt, battleReadyAt}',
  })
  const user = useCurrentUser()
  const apply = useApplyDocumentActions()
  if (!data) return null

  const status = data._status
  const hasDraft = Boolean(status?.lastEditedDraftAt)
  const isPublished = Boolean(status?.lastEditedPublishedAt)

  const approve = () =>
    apply(
      editDocument(handle, {
        set: {approvedBy: user?.name ?? user?.id ?? 'unknown', approvedAt: new Date().toISOString()},
      }),
    )

  return (
    <Card padding={4} border radius={2}>
      <Stack gap={3}>
        <Flex gap={2} align="center" wrap="wrap">
          <Text weight="semibold">{data.name ?? handle.documentId}</Text>
          <Badge>{data.tier}</Badge>
          {hasDraft && <Badge tone="caution">draft</Badge>}
          {isPublished && <Badge tone="positive">published</Badge>}
          {data.approvedAt && <Badge tone="primary">approved by {data.approvedBy}</Badge>}
          {data.battleReadyAt && <Badge tone="positive">battle ready</Badge>}
        </Flex>
        <Flex gap={2}>
          <Button text="Approve" mode="ghost" disabled={!hasDraft || Boolean(data.approvedAt)} onClick={approve} />
          <Button text="Publish" mode="ghost" disabled={!hasDraft} onClick={() => apply(publishDocument(handle))} />
          <Button text="Delete" mode="ghost" tone="critical" onClick={() => apply(deleteDocument(handle))} />
        </Flex>
      </Stack>
    </Card>
  )
}
