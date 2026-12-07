import {useQuery} from '@sanity/sdk-react'
import {Card, Container, Heading, Stack, Text} from '@sanity/ui'
import {Suspense, useState} from 'react'
import {Pipeline} from './Pipeline'
import {requestProposal, type AgentRequest, type AgentResult} from './agent'
import {ProposalReview} from './ProposalReview'
import {RequestForm} from './RequestForm'

/**
 * The Battle Control Room: ask the agent for an ability, review its proposal
 * and rule checks, create it as a draft as yourself, then approve and publish.
 */
export function ControlRoom() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AgentResult | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)

  async function ask(request: AgentRequest) {
    setBusy(true)
    setError(null)
    setResult(null)
    setCreatedId(null)
    try {
      setResult(await requestProposal(request))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Container width={2} padding={5}>
      <Stack gap={5}>
        <Stack gap={3}>
          <Heading as="h1">Battle Control Room</Heading>
          <Text muted>
            The agent proposes, you decide. It reads published content through Sanity Context and
            can&apos;t write; drafts are created, approved and published by you.
          </Text>
        </Stack>

        <Suspense fallback={<Text muted>Loading characters and arenas…</Text>}>
          <RequestForm busy={busy} onSubmit={ask} />
        </Suspense>

        {error && (
          <Card padding={4} radius={3} tone="critical">
            <Text>{error}</Text>
          </Card>
        )}

        {result && !createdId && (
          <Suspense fallback={<Text muted>Loading proposal…</Text>}>
            <ReviewWithNames
              result={result}
              onDraftCreated={setCreatedId}
              onDiscard={() => setResult(null)}
            />
          </Suspense>
        )}

        {createdId && (
          <Card padding={4} radius={3} tone="positive">
            <Text>
              Draft created as you, and its approval workflow started. It isn&apos;t in the game until
              it&apos;s approved, validated and published below.
            </Text>
          </Card>
        )}

        <Pipeline highlightId={createdId} />
      </Stack>
    </Container>
  )
}

function ReviewWithNames(props: {
  result: AgentResult
  onDraftCreated: (documentId: string) => void
  onDiscard: () => void
}) {
  const {proposal} = props.result
  const {data} = useQuery<{character: string | null; arena: string | null}>({
    query: `{"character": *[_id == $characterId][0].name, "arena": *[_id == $arenaId][0].name}`,
    params: {characterId: proposal.characterId, arenaId: proposal.arenaIds[0] ?? ''},
  })
  return (
    <ProposalReview
      {...props}
      names={{
        character: data.character ?? proposal.characterId,
        arena: data.arena ?? proposal.arenaIds.join(', '),
      }}
    />
  )
}
