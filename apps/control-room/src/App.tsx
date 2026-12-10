import {type SanityConfig} from '@sanity/sdk'
import {SanityApp} from '@sanity/sdk-react'
import {Flex, Spinner} from '@sanity/ui'
import {WorkflowsTelemetryProvider} from '@sanity/workflows-ui/sdk'
import {ControlRoom} from './ControlRoom'
import {SanityUI} from './SanityUI'
import {dataset, projectId} from './workflow'

function Loading() {
  return (
    <Flex justify="center" align="center" height="fill">
      <Spinner />
    </Flex>
  )
}

const sanityConfigs: SanityConfig[] = [{projectId, dataset}]

function App() {
  return (
    <SanityUI>
      <SanityApp config={sanityConfigs} fallback={<Loading />}>
        <WorkflowsTelemetryProvider>
          <ControlRoom />
        </WorkflowsTelemetryProvider>
      </SanityApp>
    </SanityUI>
  )
}

export default App
