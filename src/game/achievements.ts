/** Achievement definitions + cosmetic unlocks + evolutionary ranks. */
import type { MetaData } from '../state/meta';
import type { RunSummary } from './sim';
import { MUTATION_LIST } from './mutations';
import { SPECIES_LIST } from './species';

export interface LiveContext {
  epoch: number;
  time: number;
  parts: number;
  injuries: number;
  runMutations: number;
  runBiomass: number;
  weathers: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  check: (m: MetaData, live?: LiveContext, run?: RunSummary) => boolean;
  progress?: (m: MetaData) => [number, number];
}

const A = (d: AchievementDef) => d;

export const ACHIEVEMENTS: AchievementDef[] = [
  A({ id: 'first_blood', name: 'First Meal', description: 'Consume your first organism.', icon: '◉',
    check: (m) => m.lifetime.kills + m.lifetime.engulfs >= 1 }),
  A({ id: 'engulfer', name: 'Bottomless', description: 'Engulf 100 organisms (lifetime).', icon: '◎',
    check: (m) => m.lifetime.engulfs >= 100, progress: (m) => [m.lifetime.engulfs, 100] }),
  A({ id: 'mutant', name: 'Mutant', description: 'Gain 5 mutations in a single run.', icon: '✦',
    check: (_m, l, r) => (l?.runMutations ?? 0) >= 5 || (r?.mutationsGained ?? 0) >= 5 }),
  A({ id: 'chimera', name: 'Chimera', description: 'Fill all six mutation slots at once.', icon: '❖',
    check: (_m, l) => (l?.parts ?? 0) >= 6 }),
  A({ id: 'synergist', name: 'Synergist', description: 'Discover your first hidden synergy.', icon: '⚭',
    check: (m) => Object.keys(m.synergies).length >= 1 }),
  A({ id: 'alchemist', name: 'Alchemist', description: 'Discover 7 synergies.', icon: '⚗',
    check: (m) => Object.keys(m.synergies).length >= 7, progress: (m) => [Object.keys(m.synergies).length, 7] }),
  A({ id: 'evolved', name: 'Tree of Life', description: 'Discover every mutation.', icon: '❦',
    check: (m) => Object.keys(m.mutations).length >= MUTATION_LIST.length, progress: (m) => [Object.keys(m.mutations).length, MUTATION_LIST.length] }),
  A({ id: 'naturalist', name: 'Naturalist', description: 'Encounter every species.', icon: '☘',
    check: (m) => Object.keys(m.species).length >= SPECIES_LIST.length, progress: (m) => [Object.keys(m.species).length, SPECIES_LIST.length] }),
  A({ id: 'survivor', name: 'Survivor', description: 'Survive for 5 minutes.', icon: '⧗',
    check: (_m, l) => (l?.time ?? 0) >= 300 }),
  A({ id: 'epoch_5', name: 'Deep Time', description: 'Reach Epoch 5.', icon: '⌛',
    check: (_m, l) => (l?.epoch ?? 0) >= 5 }),
  A({ id: 'apex_slayer', name: 'Apex Slayer', description: 'Slay an Orca.', icon: '♛',
    check: (m) => m.lifetime.apexKills >= 1 }),
  A({ id: 'untouchable', name: 'Unscarred', description: 'Reach Epoch 3 without a critical injury.', icon: '❂',
    check: (_m, l) => (l?.epoch ?? 0) >= 3 && (l?.injuries ?? 1) === 0 }),
  A({ id: 'scarred', name: 'Scar Tissue', description: 'Suffer 15 critical injuries (lifetime).', icon: '✂',
    check: (m) => m.lifetime.injuries >= 15, progress: (m) => [m.lifetime.injuries, 15] }),
  A({ id: 'weatherproof', name: 'All Seasons', description: 'Experience every weather in one run.', icon: '☂',
    check: (_m, l) => (l?.weathers ?? 0) >= 5 }),
  A({ id: 'hoarder', name: 'Biomass Baron', description: 'Absorb 800 biomass in a single run.', icon: '⬢',
    check: (_m, l) => (l?.runBiomass ?? 0) >= 800 }),
  A({ id: 'daily', name: 'Daily Specimen', description: 'Complete a daily challenge run.', icon: '☼',
    check: (m) => Object.keys(m.daily).length >= 1 }),
  A({ id: 'score_5k', name: 'Thriving', description: 'Score 5,000 in a single run.', icon: '▲',
    check: (m) => m.lifetime.bestScore >= 5000 }),
  A({ id: 'legend', name: 'Living Legend', description: 'Score 20,000 in a single run.', icon: '★',
    check: (m) => m.lifetime.bestScore >= 20000 }),
];

export interface Palette {
  id: string;
  name: string;
  body: string;
  glow: string;
  unlock: string | null;
}

export const PALETTES: Palette[] = [
  { id: 'lume', name: 'Lumen', body: '#4ff0bd', glow: '#a6ffe3', unlock: null },
  { id: 'plasm', name: 'Plasm', body: '#a86bff', glow: '#e0c8ff', unlock: null },
  { id: 'coral', name: 'Coral', body: '#ff6f86', glow: '#ffc2ca', unlock: null },
  { id: 'pollen', name: 'Pollen', body: '#ffd24f', glow: '#fff0b8', unlock: 'first_blood' },
  { id: 'abyss', name: 'Abyssal', body: '#3b5bff', glow: '#8fd0ff', unlock: 'survivor' },
  { id: 'venom', name: 'Venom', body: '#8cf03b', glow: '#e6ff9e', unlock: 'synergist' },
  { id: 'ember', name: 'Ember', body: '#ff6b3b', glow: '#ffd08a', unlock: 'epoch_5' },
  { id: 'ghost', name: 'Ghost', body: '#dfe8ff', glow: '#ffffff', unlock: 'untouchable' },
  { id: 'void', name: 'Voidborn', body: '#2f1f56', glow: '#ff5cf0', unlock: 'apex_slayer' },
  { id: 'aurum', name: 'Aurum', body: '#ffbf3b', glow: '#ff7a3b', unlock: 'legend' },
];

export const PATTERN_UNLOCK: Record<string, string | null> = { none: null, spots: null, stripes: 'chimera', rings: 'alchemist' };
export const SHAPE_UNLOCK: Record<string, string | null> = { round: null, oval: null, tear: 'mutant', squat: 'scarred' };

export const RANKS = [
  { name: 'Protocell', at: 0 },
  { name: 'Colony', at: 60 },
  { name: 'Organism', at: 200 },
  { name: 'Predator', at: 500 },
  { name: 'Apex', at: 1000 },
  { name: 'Progenitor', at: 2000 },
  { name: 'Primordial', at: 4000 },
];

export function rankFor(total: number) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (total >= RANKS[i].at) idx = i;
  const next = RANKS[idx + 1];
  return { index: idx, name: RANKS[idx].name, next, progress: next ? (total - RANKS[idx].at) / (next.at - RANKS[idx].at) : 1 };
}

/** Rank needed to carry an ancestral trait into a new run. */
export const ANCESTRAL_RANK = 1;
