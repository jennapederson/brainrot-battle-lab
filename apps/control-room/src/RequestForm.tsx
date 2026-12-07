import {TIERS, type Tier} from '@brainrot/engine'
import {useQuery} from '@sanity/sdk-react'
import {Button, Card, Flex, Heading, Select, Stack, Text, TextInput} from '@sanity/ui'
import {useState, type FormEvent} from 'react'
import type {AgentRequest} from './agent'

interface Options {
  characters: {_id: string; name: string | null}[]
  arenas: {_id: string; name: string | null}[]
}

// Published characters and arenas only: the agent and the game read published content.
const OPTIONS_QUERY = `{
  "characters": *[_type == "character" && !(_id in path("drafts.**"))] | order(name asc){_id, name},
  "arenas": *[_type == "arena" && !(_id in path("drafts.**"))] | order(name asc){_id, name}
}`

/** Step 1: the editor asks the agent for an ability. Tier defaults to signature for the demo. */
export function RequestForm({
  busy,
  onSubmit,
}: {
  busy: boolean
  onSubmit: (request: AgentRequest) => void
}) {
  const {data} = useQuery<Options>({query: OPTIONS_QUERY})
  const [characterId, setCharacterId] = useState('')
  const [arenaId, setArenaId] = useState('')
  const [tier, setTier] = useState<Tier>('signature')
  const [note, setNote] = useState('')

  const character = characterId || data.characters[0]?._id || ''
  const arena = arenaId || data.arenas[0]?._id || ''

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!character || !arena) return
    onSubmit({characterId: character, arenaId: arena, tier, note: note.trim() || undefined})
  }

  return (
    <Card padding={4} radius={3} border>
      <form onSubmit={submit}>
        <Stack gap={4}>
          <Heading as="h2" size={1}>
            1. Ask the agent
          </Heading>
          <Flex gap={3} wrap="wrap">
            <Field label="Character">
              <Select value={character} onChange={(e) => setCharacterId(e.currentTarget.value)}>
                {data.characters.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name ?? c._id}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Arena">
              <Select value={arena} onChange={(e) => setArenaId(e.currentTarget.value)}>
                {data.arenas.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name ?? a._id}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tier">
              <Select value={tier} onChange={(e) => setTier(e.currentTarget.value as Tier)}>
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
          </Flex>
          <Field label="Direction for the agent (optional)">
            <TextInput
              value={note}
              placeholder="e.g. draw on their lore, or turn their weakness in this arena into a strength"
              onChange={(e) => setNote(e.currentTarget.value)}
            />
          </Field>
          <Flex>
            <Button
              type="submit"
              tone="primary"
              text={busy ? 'Agent is reading content through Context…' : 'Propose an ability'}
              loading={busy}
              disabled={busy || !character || !arena}
            />
          </Flex>
        </Stack>
      </form>
    </Card>
  )
}

function Field({label, children}: {label: string; children: React.ReactNode}) {
  return (
    <Stack gap={2} flex={1} style={{minWidth: 180}}>
      <Text size={1} weight="medium">
        {label}
      </Text>
      {children}
    </Stack>
  )
}
