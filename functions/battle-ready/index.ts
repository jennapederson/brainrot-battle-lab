import {createClient} from '@sanity/client'
import {documentEventHandler} from '@sanity/functions'

interface AbilityEvent {
  _id: string
  name?: string
}

/**
 * Runs when an ability is published and marks it battle ready. Only abilities
 * with battleReadyAt set count in fights. Runs as the Function's robot token
 * and writes derived data only; editors still approve and publish.
 */
export const handler = documentEventHandler<AbilityEvent>(async ({context, event}) => {
  const {_id, name} = event.data
  const client = createClient({...context.clientOptions, apiVersion: '2026-11-25', useCdn: false})

  await client
    .patch(_id, {setIfMissing: {battleReadyAt: new Date().toISOString()}})
    .commit({dryRun: Boolean(context.local)})

  console.log(`${context.local ? '[dry run] ' : ''}Marked "${name ?? _id}" battle ready`)
})
