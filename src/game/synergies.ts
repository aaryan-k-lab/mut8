/** Hidden evolutionary combinations: two mutations that unlock a bonus together. */
import type { MutationId, StatMods, SynergyId } from './types';

export interface SynergyDef {
  id: SynergyId;
  name: string;
  parts: [MutationId, MutationId];
  color: string;
  effect: string;
  hint: string;
  mods?: StatMods;
}

export const SYNERGIES: Record<SynergyId, SynergyDef> = {
  hornet: {
    id: 'hornet', name: 'Hornet Form', parts: ['insect_wings', 'stinger'], color: '#d6ff5c',
    effect: 'Dashing through creatures stings and poisons them.',
    hint: 'Something that flies... and something that stings.',
  },
  juggernaut: {
    id: 'juggernaut', name: 'Juggernaut', parts: ['horns', 'chitin'], color: '#ffd8a8',
    effect: 'Dashes are invulnerable and gore for double damage.',
    hint: 'Armor the battering ram.',
    mods: { armor: 0.05 },
  },
  kraken_maw: {
    id: 'kraken_maw', name: 'Kraken Maw', parts: ['tentacles', 'mandibles'], color: '#ff7ad9',
    effect: 'Bites drag prey toward you. +10% lifesteal.',
    hint: 'Grip tight, then chew.',
    mods: { lifesteal: 0.1 },
  },
  lantern_hunter: {
    id: 'lantern_hunter', name: 'Lantern Hunter', parts: ['bioluminescence', 'compound_eyes'], color: '#5cffc8',
    effect: 'Pulse radius +60%; bites crit for 3s after pulsing.',
    hint: 'A light to blind them, eyes to exploit it.',
  },
  thornback: {
    id: 'thornback', name: 'Thornback', parts: ['toxic_skin', 'spiked_carapace'], color: '#b6ff5c',
    effect: 'Reflected damage +25% and poisons attackers heavily.',
    hint: 'Spines dipped in poison.',
    mods: { reflect: 0.25 },
  },
  skyray: {
    id: 'skyray', name: 'Skyray', parts: ['membrane_wings', 'fins'], color: '#b9a6ff',
    effect: 'Dash cooldown -35%, dash distance +30%.',
    hint: 'Sail the air like water.',
    mods: { dashCdPct: -0.35, dashPowerPct: 0.3 },
  },
  verdant_core: {
    id: 'verdant_core', name: 'Verdant Core', parts: ['second_heart', 'photosynthetic'], color: '#7dff7a',
    effect: 'Photosynthesis works in every weather. +1 HP/sec.',
    hint: 'A heart that drinks the light.',
    mods: { regen: 1 },
  },
  venom_lance: {
    id: 'venom_lance', name: 'Venom Lance', parts: ['acid_gland', 'stinger'], color: '#c6ff3b',
    effect: 'Acid globs pierce and inflict heavy poison.',
    hint: 'Spit what you sting with.',
  },
  stampede: {
    id: 'stampede', name: 'Stampede', parts: ['jointed_legs', 'club_tail'], color: '#ffc46b',
    effect: 'Running into creatures batters them (contact damage).',
    hint: 'Many legs, one big swing.',
    mods: { contact: 10 },
  },
  cephalopod: {
    id: 'cephalopod', name: 'Cephalopod', parts: ['ink_sac', 'tentacles'], color: '#9a7aff',
    effect: 'Ink cooldown halved; ink heals 20% instead of 10%.',
    hint: 'Eight arms and a smokescreen.',
    mods: { abilityCdPct: -0.5 },
  },
  hyper_motile: {
    id: 'hyper_motile', name: 'Hyper-Motile', parts: ['flagellum', 'cilia'], color: '#7dfcff',
    effect: '+20% speed, -20% dash cooldown.',
    hint: 'Every primitive engine, at once.',
    mods: { speedPct: 0.2, dashCdPct: -0.2 },
  },
  swarm_mind: {
    id: 'swarm_mind', name: 'Swarm Mind', parts: ['antennae', 'hyper_metabolism'], color: '#ffb36b',
    effect: '+35% biomass gain and +10% attack speed.',
    hint: 'Sense more. Eat faster.',
    mods: { biomassPct: 0.35, atkSpdPct: 0.1 },
  },
  living_fortress: {
    id: 'living_fortress', name: 'Living Fortress', parts: ['shell_dome', 'second_heart'], color: '#e8d4a0',
    effect: '+12% armor and +20% max health.',
    hint: 'A home with two hearts.',
    mods: { armor: 0.12, hpPct: 0.2 },
  },
  ghost_predator: {
    id: 'ghost_predator', name: 'Ghost Predator', parts: ['camouflage', 'claws'], color: '#8aa0ff',
    effect: 'Ambush bites deal triple damage.',
    hint: 'Unseen, then unstoppable.',
  },
};

export const SYNERGY_LIST = Object.keys(SYNERGIES) as SynergyId[];

export function activeSynergies(parts: MutationId[]): SynergyId[] {
  const set = new Set(parts);
  return SYNERGY_LIST.filter((id) => {
    const [a, b] = SYNERGIES[id].parts;
    return set.has(a) && set.has(b);
  });
}
