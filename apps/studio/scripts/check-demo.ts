/**
 * Runs the demo pair against published content in Sanity and prints the
 * score breakdown. Use it to confirm the content and engine agree.
 *
 *   npm run check-demo
 */
import {getCliClient} from 'sanity/cli'
import {runDemoBattle} from './demo-battle'

const client = getCliClient({apiVersion: '2026-11-25'})
const {summary} = await runDemoBattle(client)
console.log(summary)
