/** Shared game type definitions. */

export type Slot = 'head' | 'back' | 'sides' | 'tail' | 'skin' | 'core';
export const SLOTS: Slot[] = ['head', 'back', 'sides', 'tail', 'skin', 'core'];

export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';

export type MutationId =
  | 'horns' | 'mandibles' | 'compound_eyes' | 'antennae'
  | 'insect_wings' | 'membrane_wings' | 'spiked_carapace' | 'shell_dome'
  | 'tentacles' | 'jointed_legs' | 'fins' | 'claws'
  | 'flagellum' | 'stinger' | 'club_tail'
  | 'chitin' | 'bioluminescence' | 'toxic_skin' | 'cilia' | 'camouflage'
  | 'second_heart' | 'acid_gland' | 'ink_sac' | 'photosynthetic' | 'hyper_metabolism';

export type SynergyId =
  | 'hornet' | 'juggernaut' | 'kraken_maw' | 'lantern_hunter' | 'thornback'
  | 'skyray' | 'verdant_core' | 'venom_lance' | 'stampede' | 'cephalopod'
  | 'hyper_motile' | 'swarm_mind' | 'living_fortress' | 'ghost_predator';

export type SpeciesId = 'mote' | 'grazer' | 'skitter' | 'spitter' | 'glider' | 'lurker' | 'brute' | 'leviathan' | 'human'
  | 'amoeba' | 'minnow' | 'shrimp' | 'jelly' | 'crab' | 'eel' | 'puffer' | 'squid';

export type AbilityId = 'pulse' | 'acid' | 'ink';

export type WeatherId = 'clear' | 'spore_storm' | 'acid_rain' | 'bloom_night' | 'thermal_surge';

export type Flag =
  | 'hover' | 'sense' | 'grab' | 'dashDamage' | 'photosynth' | 'weatherproof'
  | 'firstStrike' | 'thorns' | 'shimmer';

export interface StatMods {
  hpPct?: number;
  speedPct?: number;
  damagePct?: number;
  armor?: number;
  rangePct?: number;
  atkSpdPct?: number;
  regen?: number;
  biomassPct?: number;
  dashCdPct?: number;
  dashPowerPct?: number;
  crit?: number;
  lifesteal?: number;
  reflect?: number;
  poison?: number;
  knockback?: number;
  stun?: number;
  sizePct?: number;
  stealth?: number;
  contact?: number;
  abilityCdPct?: number;
}

export interface PlayerStats {
  maxHp: number;
  speed: number;
  damage: number;
  armor: number;
  range: number;
  attackCooldown: number;
  regen: number;
  biomassGain: number;
  dashCooldown: number;
  dashPower: number;
  crit: number;
  lifesteal: number;
  reflect: number;
  poison: number;
  knockback: number;
  stun: number;
  size: number;
  detection: number;
  contact: number;
  ability: AbilityId | null;
  abilityCooldown: number;
  flags: Set<Flag>;
  synergies: SynergyId[];
}

export interface CreatureLook {
  body: string;
  glow: string;
  parts: MutationId[];
  eyes: number;
  shape: 'round' | 'oval' | 'tear' | 'squat' | 'star' | 'tall';
  pattern: 'none' | 'spots' | 'stripes' | 'rings';
}
