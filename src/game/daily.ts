/** Daily seeded challenges: same world + modifiers for everyone on a given UTC day. */
import { RNG, hashString } from './rng';
import type { MutationId, WeatherId } from './types';
import { MUTATION_LIST } from './mutations';

export type ModifierId =
  | 'glass_cannon' | 'swarm' | 'giants' | 'acid_world' | 'eternal_night'
  | 'feast' | 'famine' | 'fragile_genome' | 'gifted' | 'frenzy';

export interface ModifierDef {
  id: ModifierId;
  name: string;
  description: string;
  good: boolean;
}

export const MODIFIERS: Record<ModifierId, ModifierDef> = {
  glass_cannon: { id: 'glass_cannon', name: 'Glass Cannon', description: 'Deal and take double damage.', good: false },
  swarm: { id: 'swarm', name: 'The Swarm', description: '+60% creature population.', good: false },
  giants: { id: 'giants', name: 'Giants', description: 'Creatures are 30% larger and tougher.', good: false },
  acid_world: { id: 'acid_world', name: 'Acid World', description: 'Acid rain never stops.', good: false },
  eternal_night: { id: 'eternal_night', name: 'Eternal Night', description: 'Permanent Bloom Night.', good: false },
  feast: { id: 'feast', name: 'Feast', description: '+50% biomass from everything.', good: true },
  famine: { id: 'famine', name: 'Famine', description: '-30% biomass, no natural regeneration.', good: false },
  fragile_genome: { id: 'fragile_genome', name: 'Fragile Genome', description: 'Critical injuries trigger twice as easily.', good: false },
  gifted: { id: 'gifted', name: 'Gifted', description: 'Start with a random mutation.', good: true },
  frenzy: { id: 'frenzy', name: 'Frenzy', description: 'Epochs advance 40% faster.', good: false },
};

export interface RunConfig {
  seed: number;
  seedLabel: string;
  dailyKey: string | null;
  modifiers: ModifierId[];
  startMutations: MutationId[];
  forcedWeather: WeatherId | null;
}

export function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function dailyConfig(key = todayKey()): RunConfig {
  const seed = hashString('MUT8-DAILY-' + key);
  const rng = new RNG(seed);
  const pool = Object.keys(MODIFIERS) as ModifierId[];
  rng.shuffle(pool);
  // One hardship guaranteed, plus one wildcard; never two conflicting weather mods.
  const hard = pool.filter((m) => !MODIFIERS[m].good);
  const first = hard[0];
  const rest = pool.filter((m) => m !== first && !(isWeather(first) && isWeather(m)) && !(first === 'feast' && m === 'famine') && !(first === 'famine' && m === 'feast'));
  const mods: ModifierId[] = [first, rest[0]];
  const startMutations: MutationId[] = mods.includes('gifted') ? [rng.pick(MUTATION_LIST)] : [];
  return {
    seed,
    seedLabel: 'Daily ' + key,
    dailyKey: key,
    modifiers: mods,
    startMutations,
    forcedWeather: mods.includes('acid_world') ? 'acid_rain' : mods.includes('eternal_night') ? 'bloom_night' : null,
  };
}

function isWeather(m: ModifierId) {
  return m === 'acid_world' || m === 'eternal_night';
}

export function standardConfig(ancestral: MutationId | null): RunConfig {
  const seed = (Math.random() * 2 ** 32) >>> 0;
  return {
    seed,
    seedLabel: seed.toString(36).toUpperCase(),
    dailyKey: null,
    modifiers: [],
    startMutations: ancestral ? [ancestral] : [],
    forcedWeather: null,
  };
}
