import {existsSync} from 'node:fs'
import {WORKFLOW_PARTITION} from '@brainrot/engine'
import type {WorkflowDeploymentInput} from '@sanity/workflows'
import {defineWorkflowConfig} from '@sanity/workflows/define'
import {abilityApproval} from './workflows/ability-approval'

// The Workflows CLI doesn't read .env, so load the Studio's own.
const envFile = new URL('./.env', import.meta.url)
if (existsSync(envFile)) process.loadEnvFile(envFile)
const projectId = process.env.SANITY_STUDIO_PROJECT_ID
if (!projectId) throw new Error('Set SANITY_STUDIO_PROJECT_ID in apps/studio/.env')
const dataset = 'production'

/**
 * Definitions and instances live next to the abilities, in the content
 * dataset. The runtime is our own: the Control Room fires actions and the
 * battle-ready Function ticks instances, so nothing is generated.
 */
export const demo = {
  name: 'demo',
  partition: WORKFLOW_PARTITION,
  runtime: {kind: 'selfHosted'},
  expectedMinReaderModel: 14,
  workflowResource: {type: 'dataset', id: `${projectId}.${dataset}`},
  definitions: [abilityApproval],
} satisfies WorkflowDeploymentInput

export default defineWorkflowConfig({deployments: [demo]})
