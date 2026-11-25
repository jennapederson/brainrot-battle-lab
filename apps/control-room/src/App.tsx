import {type SanityConfig} from '@sanity/sdk'
import {SanityApp} from '@sanity/sdk-react'
import {Container, Flex, Heading, Spinner} from '@sanity/ui'
import {SanityUI} from './SanityUI'

function Loading() {
  return (
    <Flex justify="center" align="center" height="fill">
      <Spinner />
    </Flex>
  )
}

// Set in apps/control-room/.env; see .env.example.
const sanityConfigs: SanityConfig[] = [
  {
    projectId: process.env.SANITY_APP_PROJECT_ID!,
    dataset: process.env.SANITY_APP_DATASET!,
  },
]

function App() {
  return (
    <SanityUI>
      <SanityApp config={sanityConfigs} fallback={<Loading />}>
        <Container width={2} padding={5}>
          <Heading as="h1">Battle Control Room</Heading>
        </Container>
      </SanityApp>
    </SanityUI>
  )
}

export default App
