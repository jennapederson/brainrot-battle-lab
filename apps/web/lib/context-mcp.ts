import 'server-only'
import {createMCPClient} from '@ai-sdk/mcp'
import {requiredEnv} from './sanity'

/** Opens an MCP client on a Sanity Context endpoint in the configured organization. Close it when done. */
export function connectContext(endpointName: string) {
  return createMCPClient({
    transport: {
      type: 'http',
      url: `https://api.sanity.io/v2026-11-03/context/organizations/${requiredEnv('SANITY_ORG_ID')}/mcp/${endpointName}`,
      headers: {Authorization: `Bearer ${requiredEnv('SANITY_CONTEXT_TOKEN')}`},
    },
  })
}
