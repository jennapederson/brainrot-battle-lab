import {TIERS, type Ability, type GameRules, type Tier} from './types'

export interface AbilityProposal {
  /** Set when re-validating an existing ability, so it isn't counted twice. */
  id?: string
  name: string
  description: string
  tier: string
  characterId: string
  arenaIds: string[]
}

export interface ValidationContext {
  rules: GameRules
  /** IDs of characters that exist. */
  characterIds: string[]
  /** IDs of arenas that exist. */
  arenaIds: string[]
  /** The character's existing published abilities (battle-ready or not). */
  existingAbilities: Ability[]
}

export interface ValidationCheck {
  id: string
  label: string
  ok: boolean
  message?: string
}

export interface ValidationResult {
  ok: boolean
  checks: ValidationCheck[]
}

export function isTier(value: string): value is Tier {
  return (TIERS as readonly string[]).includes(value)
}

export function validateAbility(
  proposal: AbilityProposal,
  context: ValidationContext,
): ValidationResult {
  const {rules} = context
  const others = context.existingAbilities.filter((ability) => ability.id !== proposal.id)
  const checks: ValidationCheck[] = []

  const nameOk = proposal.name.trim().length > 0
  const nameTaken = others.some(
    (ability) => ability.name.trim().toLowerCase() === proposal.name.trim().toLowerCase(),
  )
  checks.push({
    id: 'name',
    label: 'Has a unique name',
    ok: nameOk && !nameTaken,
    message: !nameOk ? 'Name is empty' : nameTaken ? `"${proposal.name}" already exists` : undefined,
  })

  checks.push({
    id: 'description',
    label: 'Has a description',
    ok: proposal.description.trim().length > 0,
    message: proposal.description.trim().length > 0 ? undefined : 'Description is empty',
  })

  const tierOk = isTier(proposal.tier)
  checks.push({
    id: 'tier',
    label: 'Uses a defined tier',
    ok: tierOk,
    message: tierOk ? undefined : `Unknown tier "${proposal.tier}"`,
  })

  const characterOk = context.characterIds.includes(proposal.characterId)
  checks.push({
    id: 'character',
    label: 'Belongs to an existing character',
    ok: characterOk,
    message: characterOk ? undefined : `Unknown character "${proposal.characterId}"`,
  })

  const unknownArenas = proposal.arenaIds.filter((id) => !context.arenaIds.includes(id))
  const arenasOk = proposal.arenaIds.length > 0 && unknownArenas.length === 0
  checks.push({
    id: 'arenas',
    label: 'Applies to existing arenas',
    ok: arenasOk,
    message:
      proposal.arenaIds.length === 0
        ? 'No arenas selected'
        : unknownArenas.length > 0
          ? `Unknown arenas: ${unknownArenas.join(', ')}`
          : undefined,
  })

  if (tierOk) {
    const value = rules.tierValues[proposal.tier as Tier]
    const overBudget = proposal.arenaIds
      .map((arenaId) => {
        const used = others
          .filter((ability) => ability.arenaIds.includes(arenaId))
          .reduce((sum, ability) => sum + rules.tierValues[ability.tier], 0)
        return {arenaId, total: used + value}
      })
      .filter(({total}) => total > rules.abilityBudget)
    checks.push({
      id: 'budget',
      label: `Stays within the ${rules.abilityBudget}-point ability budget`,
      ok: overBudget.length === 0,
      message:
        overBudget.length === 0
          ? undefined
          : overBudget.map(({arenaId, total}) => `${arenaId}: ${total} points`).join(', '),
    })

    if (proposal.tier === 'signature') {
      const signatures = others.filter((ability) => ability.tier === 'signature').length
      checks.push({
        id: 'signature',
        label: `At most ${rules.maxSignatureAbilities} signature ability per character`,
        ok: signatures < rules.maxSignatureAbilities,
        message:
          signatures < rules.maxSignatureAbilities
            ? undefined
            : 'Character already has a signature ability',
      })
    }
  }

  return {ok: checks.every((check) => check.ok), checks}
}
