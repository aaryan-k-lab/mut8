/** Derives the player's effective stats from level + mutations + synergies. */
import { MUTATIONS } from './mutations';
import { SYNERGIES, activeSynergies } from './synergies';
import { clamp } from './rng';
import type { AbilityId, Flag, MutationId, PlayerStats, StatMods } from './types';

const ABILITY_CD: Record<AbilityId, number> = { pulse: 9, acid: 4.5, ink: 14 };

/** Global body scale for the player and every NPC (same factor keeps eat/fight ratios intact). */
export const SIZE_SCALE = 1.4;

export function sizeForLevel(level: number): number {
  return Math.min(1.9, 0.5 + 0.065 * (level - 1)) * SIZE_SCALE;
}

export function biomassForLevel(level: number): number {
  return Math.round(18 + level * 11 + level * level * 1.6);
}

export function computeStats(level: number, parts: MutationId[], hpMult = 1): PlayerStats {
  const total: Required<StatMods> = {
    hpPct: 0, speedPct: 0, damagePct: 0, armor: 0, rangePct: 0, atkSpdPct: 0, regen: 0, biomassPct: 0,
    dashCdPct: 0, dashPowerPct: 0, crit: 0, lifesteal: 0, reflect: 0, poison: 0, knockback: 0, stun: 0,
    sizePct: 0, stealth: 0, contact: 0, abilityCdPct: 0,
  };
  const flags = new Set<Flag>();
  let ability: AbilityId | null = null;

  const add = (mods: StatMods) => {
    for (const k of Object.keys(mods) as (keyof StatMods)[]) total[k] += mods[k] ?? 0;
  };

  for (const id of parts) {
    const def = MUTATIONS[id];
    add(def.mods);
    def.flags?.forEach((f) => flags.add(f));
    if (def.ability) ability = def.ability; // most recently acquired active ability wins
  }
  const synergies = activeSynergies(parts);
  for (const s of synergies) if (SYNERGIES[s].mods) add(SYNERGIES[s].mods!);

  const lv = level - 1;
  const size = sizeForLevel(level) * (1 + total.sizePct);
  return {
    maxHp: Math.round((60 + lv * 8) * (1 + total.hpPct) * hpMult),
    speed: 4.4 * (1 + total.speedPct) * (1 + Math.min(0.15, lv * 0.01)),
    damage: (9 + lv * 1.3) * (1 + total.damagePct),
    armor: clamp(total.armor, -0.3, 0.7),
    range: 1.15 * (1 + total.rangePct),
    attackCooldown: 0.42 / Math.max(0.3, 1 + total.atkSpdPct),
    regen: 0.6 + lv * 0.05 + total.regen,
    biomassGain: 1 + total.biomassPct,
    dashCooldown: Math.max(0.45, 1.5 * (1 + total.dashCdPct)),
    dashPower: 15 * (1 + total.dashPowerPct),
    crit: clamp(0.05 + total.crit, 0, 0.9),
    lifesteal: total.lifesteal,
    reflect: total.reflect,
    poison: total.poison,
    knockback: 1 + total.knockback,
    stun: clamp(total.stun, 0, 0.6),
    size,
    detection: clamp(1 - total.stealth, 0.3, 1.6),
    contact: total.contact,
    ability,
    abilityCooldown: ability ? ABILITY_CD[ability] * Math.max(0.3, 1 + total.abilityCdPct) : 0,
    flags,
    synergies,
  };
}
