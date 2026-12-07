/**
 * Runs a set's demo pair against published content in Sanity and prints the
 * score breakdown. Use it to confirm the content and engine agree.
 *
 *   npm run check-demo                  the original set's pair (default)
 *   npm run check-demo -- --set test    the test set's pair
 */
import {getCliClient} from 'sanity/cli'
import {runDemoBattle} from './demo-battle'
import {ROSTER, setFromArgs} from './roster'

const client = getCliClient({apiVersion: '2026-11-25'})
const {summary} = await runDemoBattle(client, ROSTER[setFromArgs()])
console.log(summary)
