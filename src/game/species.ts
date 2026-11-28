/** Creature species of the ecosystem. Their DNA biases which mutations you get by eating them. */
import type { CreatureLook, MutationId, SpeciesId } from './types';

export type Behavior = 'flock' | 'graze' | 'hunter' | 'ranged' | 'swooper' | 'ambush' | 'charger' | 'apex';

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  size: number;
  hp: number;
  damage: number;
  speed: number;
  behavior: Behavior;
  biomass: number;
  score: number;
  look: CreatureLook;
  dna: MutationId[];
  minEpoch: number;
  weight: number;
  detect: number;
  attackRange: number;
  attackCooldown: number;
  description: string;
  tip: string;
  threat: 1 | 2 | 3 | 4 | 5;
  /** Real-world food chain: species this one hunts when it isn't busy with you. */
  eats?: SpeciesId[];
}

/** Little logo shown in the HUD's nearby-creatures banner. */
export const SPECIES_ICON: Record<SpeciesId, string> = {
  amoeba: '🦠', mote: '🦐', minnow: '🐟', shrimp: '🦐', jelly: '🪼', crab: '🦀', eel: '🐍', puffer: '🐡', squid: '🦑',
  grazer: '🪲', skitter: '🦑', spitter: '🦞', glider: '🐦', lurker: '🏮', brute: '🗡️', leviathan: '🐋', human: '🧍',
};

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  mote: {
    id: 'mote', name: 'Krill Swarm', size: 0.32, hp: 6, damage: 0, speed: 3.4, behavior: 'flock',
    biomass: 3, score: 5, minEpoch: 1, weight: 10, detect: 5, attackRange: 0, attackCooldown: 99,
    look: { body: '#ff9e8a', glow: '#ffd6c8', parts: ['antennae', 'cilia'], eyes: 2, shape: 'tear', pattern: 'none' },
    dna: ['cilia', 'flagellum', 'photosynthetic'],
    description: 'Tiny crustaceans that graze on phytoplankton. The base of the ocean food chain.',
    tip: 'Small enough to engulf on contact. Chase swarms toward walls.', threat: 1, eats: ['amoeba'],
  },
  grazer: {
    id: 'grazer', name: 'Giant Isopod', size: 0.95, hp: 46, damage: 6, speed: 2.1, behavior: 'graze',
    biomass: 14, score: 25, minEpoch: 1, weight: 5, detect: 6, attackRange: 1.3, attackCooldown: 1.6,
    look: { body: '#b8b0c8', glow: '#e8e0f4', parts: ['shell_dome', 'jointed_legs', 'antennae'], eyes: 2, shape: 'squat', pattern: 'stripes' },
    dna: ['shell_dome', 'jointed_legs', 'second_heart', 'chitin'],
    description: 'Armored deep-sea scavengers that pick the seafloor clean. Peaceful until provoked.',
    tip: 'Hit and back away. They tire of chasing quickly.', threat: 1,
  },
  skitter: {
    id: 'skitter', name: 'Humboldt Squid', size: 0.55, hp: 18, damage: 5, speed: 5.0, behavior: 'hunter',
    biomass: 9, score: 30, minEpoch: 1, weight: 6, detect: 11, attackRange: 1.1, attackCooldown: 1.1,
    look: { body: '#e0503a', glow: '#ffb0a0', parts: ['tentacles', 'mandibles'], eyes: 2, shape: 'tear', pattern: 'spots' },
    dna: ['tentacles', 'mandibles', 'insect_wings', 'hyper_metabolism'],
    description: 'Red devils of the deep. Hunt in packs, flashing red and white before they strike.',
    tip: 'Watch for the flash before they lunge, then dash sideways.', threat: 2, eats: ['mote', 'minnow', 'shrimp'],
  },
  spitter: {
    id: 'spitter', name: 'Pistol Shrimp', size: 0.75, hp: 28, damage: 9, speed: 2.6, behavior: 'ranged',
    biomass: 16, score: 45, minEpoch: 2, weight: 4, detect: 15, attackRange: 12, attackCooldown: 2.4,
    look: { body: '#7ad04a', glow: '#d4ff9e', parts: ['claws', 'compound_eyes', 'antennae'], eyes: 0, shape: 'oval', pattern: 'stripes' },
    dna: ['acid_gland', 'compound_eyes', 'claws', 'chitin'],
    description: 'Snaps its oversized claw so fast it fires stunning bubbles across the water.',
    tip: 'Close the gap fast, strafe the bubbles. Fragile up close.', threat: 3, eats: ['mote', 'shrimp'],
  },
  glider: {
    id: 'glider', name: 'Gannet', size: 0.8, hp: 24, damage: 9, speed: 4.4, behavior: 'swooper',
    biomass: 15, score: 45, minEpoch: 2, weight: 4, detect: 14, attackRange: 1.4, attackCooldown: 3.2,
    look: { body: '#f0ece0', glow: '#ffe8a0', parts: ['membrane_wings'], eyes: 2, shape: 'tear', pattern: 'none' },
    dna: ['membrane_wings', 'fins', 'antennae', 'flagellum'],
    description: 'A seabird that circles overhead, then plunge-dives into the water like a spear.',
    tip: 'A shadow and a shriek give the dive away. Bite as it lands.', threat: 3, eats: ['minnow', 'mote'],
  },
  lurker: {
    id: 'lurker', name: 'Anglerfish', size: 1.1, hp: 60, damage: 14, speed: 3.4, behavior: 'ambush',
    biomass: 22, score: 70, minEpoch: 3, weight: 3, detect: 6, attackRange: 2.0, attackCooldown: 1.8,
    look: { body: '#4a3a4a', glow: '#7dffd8', parts: ['mandibles', 'bioluminescence', 'camouflage'], eyes: 2, shape: 'round', pattern: 'spots' },
    dna: ['mandibles', 'ink_sac', 'bioluminescence', 'camouflage'],
    description: 'Waits in the dark beneath a glowing lure. Anything that comes close gets swallowed.',
    tip: 'A faint pulsing light on the floor is a trap. Go around, or strike first.', threat: 4,
  },
  brute: {
    id: 'brute', name: 'Swordfish', size: 1.55, hp: 140, damage: 22, speed: 3.0, behavior: 'charger',
    biomass: 38, score: 110, minEpoch: 4, weight: 2, detect: 13, attackRange: 1.8, attackCooldown: 2.2,
    look: { body: '#4a6a9a', glow: '#a8c8f0', parts: ['horns', 'fins', 'club_tail'], eyes: 2, shape: 'tear', pattern: 'none' },
    dna: ['horns', 'fins', 'club_tail', 'spiked_carapace'],
    description: 'One of the fastest fish alive. Lowers its bill and charges in a straight line.',
    tip: 'Charges are telegraphed by a red lane. Step aside and punish the recovery.', threat: 4, eats: ['skitter', 'squid', 'minnow'],
  },
  leviathan: {
    id: 'leviathan', name: 'Orca', size: 3.2, hp: 900, damage: 30, speed: 2.8, behavior: 'apex',
    biomass: 160, score: 1000, minEpoch: 4, weight: 0, detect: 30, attackRange: 4.5, attackCooldown: 2.6,
    look: { body: '#16161e', glow: '#f4f4ff', parts: ['fins', 'mandibles', 'club_tail'], eyes: 2, shape: 'tear', pattern: 'stripes' },
    dna: ['claws', 'camouflage', 'membrane_wings', 'acid_gland', 'hyper_metabolism', 'horns'],
    description: 'The apex predator of the ocean. Nothing hunts it. Slaying it yields rare genetic material.',
    tip: 'Read the red rings. Never fight it where you cannot dash.', threat: 5,
  },
  human: {
    id: 'human', name: 'Shore Human', size: 1.0, hp: 30, damage: 4, speed: 3.2, behavior: 'graze',
    biomass: 40, score: 150, minEpoch: 99, weight: 0, detect: 9, attackRange: 1.2, attackCooldown: 1.5,
    look: { body: '#4a6a9a', glow: '#8aa8d0', parts: [], eyes: 0, shape: 'tall', pattern: 'none' },
    dna: ['jointed_legs', 'second_heart', 'claws'],
    description: 'Strange two-legged land dwellers that wade at the shoreline.',
    tip: 'Dash to leap out of the water and pounce on them.', threat: 2,
  },
  amoeba: {
    id: 'amoeba', name: 'Phytoplankton', size: 0.22, hp: 4, damage: 0, speed: 1.4, behavior: 'flock',
    biomass: 3, score: 4, minEpoch: 99, weight: 0, detect: 3, attackRange: 0, attackCooldown: 99,
    look: { body: '#9fe8c8', glow: '#d8fff0', parts: ['cilia'], eyes: 1, shape: 'round', pattern: 'spots' },
    dna: ['cilia', 'photosynthetic'],
    description: 'Drifting algae that feed on sunlight. The bottom of the food chain.', tip: 'Just swim into it.', threat: 1,
  },
  minnow: {
    id: 'minnow', name: 'Anchovy', size: 0.3, hp: 6, damage: 0, speed: 4.6, behavior: 'flock',
    biomass: 5, score: 8, minEpoch: 99, weight: 0, detect: 7, attackRange: 0, attackCooldown: 99,
    look: { body: '#b8c8d8', glow: '#e8f4ff', parts: ['fins'], eyes: 2, shape: 'tear', pattern: 'stripes' },
    dna: ['fins', 'flagellum'],
    description: 'Darting little fish in skittish schools. Everything eats them.', tip: 'Fast but harmless. Corner the school.', threat: 1, eats: ['mote', 'amoeba'],
  },
  shrimp: {
    id: 'shrimp', name: 'Shrimp', size: 0.4, hp: 12, damage: 2, speed: 3.0, behavior: 'graze',
    biomass: 8, score: 12, minEpoch: 99, weight: 0, detect: 5, attackRange: 0.9, attackCooldown: 1.4,
    look: { body: '#ff9a8a', glow: '#ffd0c4', parts: ['antennae', 'jointed_legs'], eyes: 2, shape: 'oval', pattern: 'stripes' },
    dna: ['antennae', 'jointed_legs', 'chitin'],
    description: 'Twitchy crustaceans that pinch back when bitten.', tip: 'Too big to swallow: bite it twice.', threat: 1, eats: ['amoeba'],
  },
  jelly: {
    id: 'jelly', name: 'Moon Jelly', size: 0.5, hp: 10, damage: 5, speed: 1.0, behavior: 'graze',
    biomass: 10, score: 18, minEpoch: 99, weight: 0, detect: 3, attackRange: 1.0, attackCooldown: 1.2,
    look: { body: '#e8b8ff', glow: '#f4dcff', parts: ['tentacles', 'bioluminescence'], eyes: 0, shape: 'round', pattern: 'none' },
    dna: ['tentacles', 'toxic_skin', 'stinger', 'bioluminescence'],
    description: 'Drifting stingers. Slow, fragile, and painful to touch.', tip: 'Hit and back off before it stings.', threat: 2, eats: ['mote', 'amoeba'],
  },
  crab: {
    id: 'crab', name: 'Crab', size: 0.55, hp: 34, damage: 5, speed: 2.4, behavior: 'graze',
    biomass: 14, score: 22, minEpoch: 99, weight: 0, detect: 5, attackRange: 1.0, attackCooldown: 1.3,
    look: { body: '#d0583a', glow: '#ffa080', parts: ['claws', 'jointed_legs', 'shell_dome'], eyes: 2, shape: 'squat', pattern: 'none' },
    dna: ['claws', 'shell_dome', 'chitin'],
    description: 'Armored and stubborn, with a nasty pinch.', tip: 'Tanky. Dash in, bite, back out.', threat: 2, eats: ['shrimp', 'amoeba'],
  },
  eel: {
    id: 'eel', name: 'Moray Eel', size: 0.6, hp: 22, damage: 7, speed: 4.4, behavior: 'hunter',
    biomass: 14, score: 30, minEpoch: 99, weight: 0, detect: 9, attackRange: 1.2, attackCooldown: 1.2,
    look: { body: '#6a7a3a', glow: '#c8d880', parts: ['fins', 'mandibles'], eyes: 2, shape: 'tear', pattern: 'spots' },
    dna: ['fins', 'mandibles', 'hyper_metabolism'],
    description: 'A fast ambush hunter that lunges from the gloom.', tip: 'Dash sideways when it flashes.', threat: 3, eats: ['minnow', 'shrimp'],
  },
  puffer: {
    id: 'puffer', name: 'Pufferfish', size: 0.55, hp: 28, damage: 6, speed: 1.8, behavior: 'graze',
    biomass: 16, score: 26, minEpoch: 99, weight: 0, detect: 4, attackRange: 1.1, attackCooldown: 1.6,
    look: { body: '#e8d070', glow: '#fff0b0', parts: ['spiked_carapace', 'fins'], eyes: 2, shape: 'round', pattern: 'spots' },
    dna: ['spiked_carapace', 'toxic_skin', 'fins'],
    description: 'Slow and spiky. Poisonous, but very filling.', tip: 'Bite from behind to avoid the spines.', threat: 2, eats: ['shrimp', 'mote'],
  },
  squid: {
    id: 'squid', name: 'Squid', size: 0.65, hp: 24, damage: 6, speed: 3.2, behavior: 'ranged',
    biomass: 18, score: 34, minEpoch: 99, weight: 0, detect: 11, attackRange: 9, attackCooldown: 2.6,
    look: { body: '#c87890', glow: '#ffc0d4', parts: ['tentacles'], eyes: 2, shape: 'tear', pattern: 'spots' },
    dna: ['tentacles', 'ink_sac', 'acid_gland'],
    description: 'A quick hunter of small fish. Keeps its distance and squirts stinging ink.', tip: 'Strafe the shots and close in fast.', threat: 3, eats: ['minnow', 'shrimp'],
  },
};

/** Evolution stages: what spawns (and at what %) while you are in each stage. */
export interface StageDef { name: string; form: string; minLevel: number; spawns: [SpeciesId, number][] }
export const STAGES: StageDef[] = [
  { name: 'Tide Pool', form: 'Starfish', minLevel: 1, spawns: [['amoeba', 40], ['minnow', 30], ['shrimp', 20], ['jelly', 10]] },
  { name: 'Reef', form: 'Reef Crawler', minLevel: 3, spawns: [['crab', 35], ['eel', 25], ['puffer', 25], ['squid', 15]] },
  { name: 'Deep Trench', form: 'Abyss Hunter', minLevel: 5, spawns: [['mote', 20], ['grazer', 20], ['skitter', 20], ['spitter', 15], ['lurker', 15], ['brute', 10]] },
  { name: 'The Surface', form: 'Breacher', minLevel: 8, spawns: [['human', 40], ['minnow', 20], ['crab', 15], ['glider', 15], ['brute', 10]] },
];
/** Creature forms unlocked by mutation combos (first match wins). */
export interface FormDef { name: string; needs: MutationId[]; shape: CreatureLook['shape'] | null; color: string; desc: string }
export const FORMS: FormDef[] = [
  { name: 'Kraken', needs: ['tentacles', 'ink_sac'], shape: 'squat', color: '#c06cff', desc: 'Many-armed terror of the deep' },
  { name: 'Hammerhead', needs: ['fins', 'mandibles'], shape: 'tear', color: '#7dc8ff', desc: 'Relentless open-water predator' },
  { name: 'Mantis Shrimp', needs: ['claws', 'compound_eyes'], shape: 'oval', color: '#ff8a5c', desc: 'Punches faster than a bullet' },
  { name: 'Nautilus', needs: ['shell_dome', 'tentacles'], shape: 'round', color: '#ffd08a', desc: 'Armored ancient drifter' },
  { name: 'Box Jelly', needs: ['toxic_skin', 'bioluminescence'], shape: 'round', color: '#e8b8ff', desc: 'Glowing and lethally venomous' },
  { name: 'Lionfish', needs: ['spiked_carapace', 'toxic_skin'], shape: 'oval', color: '#ff5c7a', desc: 'Every spine is poison' },
  { name: 'Sea Dragon', needs: ['membrane_wings', 'fins'], shape: 'tear', color: '#5cffc8', desc: 'Glides through water like air' },
  { name: 'Anglerfish', needs: ['bioluminescence', 'mandibles'], shape: 'round', color: '#ffe05c', desc: 'A lure, a jaw, and nothing else' },
  { name: 'Giant Crab', needs: ['claws', 'chitin'], shape: 'squat', color: '#d0583a', desc: 'Walking fortress of shell' },
  { name: 'Swordfish', needs: ['horns', 'fins'], shape: 'tear', color: '#9fb8ff', desc: 'Impales prey at full speed' },
];
export function formFor(stage: number, parts: MutationId[]): { name: string; shape: CreatureLook['shape'] | null; color: string; desc: string } {
  const f = FORMS.find((x) => x.needs.every((m) => parts.includes(m)));
  if (f) return f;
  const S = STAGES[stage];
  return { name: S.form, shape: stage === 0 ? 'star' : null, color: '#5cffc8', desc: S.name };
}

export const stageFor = (level: number) => { let i = 0; STAGES.forEach((s, j) => { if (level >= s.minLevel) i = j; }); return i; };

export const SPECIES_LIST = Object.keys(SPECIES) as SpeciesId[];
