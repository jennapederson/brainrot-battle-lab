/**
 * Finds the lowest seed whose chaos modifiers match the targets.
 *
 *   npm run find-seed -- <chaos> <targetA> <targetB> [chaosScale]
 *   npm run find-seed              defaults: 65 3 5 20
 */
import {findDemoSeed} from '@brainrot/engine'

const [chaos = 65, targetA = 3, targetB = 5, scale = 20] = process.argv.slice(2).map(Number)
const seed = findDemoSeed(chaos, scale, targetA, targetB)
if (seed === undefined) {
  console.error(`No seed found for chaos ${chaos}%, targets ${targetA}/${targetB}`)
  process.exit(1)
}
console.log(`Seed ${seed} gives slot A ${targetA} and slot B ${targetB} at ${chaos}% chaos`)
