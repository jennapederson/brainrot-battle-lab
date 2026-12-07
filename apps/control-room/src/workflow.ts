import {WORKFLOW_PARTITION} from '@brainrot/engine'
import {refDataset} from '@sanity/workflows'
import {useWorkflowEngine} from '@sanity/workflows-ui/sdk'

// The same project and dataset as the content: workflow instances live next to the abilities.
const projectId = process.env.SANITY_APP_PROJECT_ID!
const dataset = process.env.SANITY_APP_DATASET!

/** The Workflows engine for the ability approval workflow, committing as the signed-in editor. */
export function useAbilityEngine() {
  return useWorkflowEngine({
    workflowResource: {type: 'dataset', id: `${projectId}.${dataset}`},
    partition: WORKFLOW_PARTITION,
  })
}

/** An ability as a workflow subject: a global document reference to its published ID. */
export function abilityRef(documentId: string) {
  return refDataset({
    projectId,
    dataset,
    documentId: documentId.replace(/^drafts\./, ''),
    type: 'ability',
  })
}
