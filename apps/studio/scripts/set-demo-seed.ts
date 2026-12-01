/**
 * Recomputes the demo seed for a set's demo pair and saves it to the
 * published game rules, without touching any other content. Run it after
 * changing the engine's chaos rules, or to switch the scripted matchup
 * between sets.
 *
 *   npm run set-demo-seed                  the original set's pair (default)
 *   npm run set-demo-seed -- --set test    the test set's pair
 */
import {findDemoSeedFor, GAME_RULES_ID} from '@brainrot/engine'
import {getCliClient} from 'sanity/cli'
import {demoChaosTargets, ROSTER, setFromArgs} from './roster'

const setName = setFromArgs()

const client = getCliClient({apiVersion: '2026-11-25'})
const rules = await client.fetch<{chaos: number; chaosScale: number} | null>(
  `*[_id == $id][0]{"chaos": demoScenario.chaos, chaosScale}`,
  {id: GAME_RULES_ID},
)
if (!rules) throw new Error(`No published "${GAME_RULES_ID}" document`)

// The pair's first fighter +3 and second +5 chaos, whichever card is tapped first.
const seed = findDemoSeedFor(rules.chaos, rules.chaosScale, demoChaosTargets(ROSTER[setName]))
if (!seed) throw new Error('No demo seed found')

await client.patch(GAME_RULES_ID).set({'demoScenario.seed': seed}).commit()
console.log(`Demo seed set to ${seed} for the "${setName}" set (${rules.chaos}% chaos)`)
