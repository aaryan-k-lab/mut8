/** Persistent meta-progression: discoveries, lifetime stats, achievements, cosmetics, settings. */
import { create } from 'zustand';
import { ACHIEVEMENTS, type LiveContext } from '../game/achievements';
import type { RunSummary } from '../game/sim';
import type { CreatureLook, MutationId, SpeciesId, SynergyId } from '../game/types';
import { loadJSON, saveJSON, removeKey } from './storage';

const KEY = 'mut8.meta.v1';

export interface RunRecord {
  id: string;
  date: number;
  score: number;
  time: number;
  epoch: number;
  level: number;
  kills: number;
  parts: MutationId[];
  synergies: SynergyId[];
  killer: string;
  daily: string | null;
  seed: string;
}

export interface Settings {
  quality: 'low' | 'medium' | 'high';
  bloom: boolean;
  shake: boolean;
  sensitivity: number;
  invertY: boolean;
  volume: number;
  music: number;
  showFps: boolean;
  reducedMotion: boolean;
}

export interface Customization {
  name: string;
  palette: string;
  pattern: CreatureLook['pattern'];
  shape: CreatureLook['shape'];
  eyes: number;
  ancestral: MutationId | null;
}

export interface MetaData {
  version: 1;
  mutations: Partial<Record<MutationId, { count: number; first: number }>>;
  synergies: Partial<Record<SynergyId, { first: number }>>;
  species: Partial<Record<SpeciesId, { kills: number; first: number }>>;
  lifetime: {
    runs: number;
    kills: number;
    engulfs: number;
    timeSurvived: number;
    biomass: number;
    mutationsGained: number;
    injuries: number;
    apexKills: number;
    bestScore: number;
    bestEpoch: number;
    longestRun: number;
    damageDealt: number;
  };
  achievements: Record<string, number>;
  history: RunRecord[];
  daily: Record<string, { best: number; attempts: number }>;
  genome: number;
  totalGenome: number;
  custom: Customization;
  settings: Settings;
  seenTutorial: boolean;
}

export const defaultMeta = (): MetaData => ({
  version: 1,
  mutations: {},
  synergies: {},
  species: {},
  lifetime: {
    runs: 0, kills: 0, engulfs: 0, timeSurvived: 0, biomass: 0, mutationsGained: 0, injuries: 0, apexKills: 0,
    bestScore: 0, bestEpoch: 0, longestRun: 0, damageDealt: 0,
  },
  achievements: {},
  history: [],
  daily: {},
  genome: 0,
  totalGenome: 0,
  custom: { name: 'Specimen Zero', palette: 'lume', pattern: 'spots', shape: 'round', eyes: 2, ancestral: null },
  settings: {
    quality: 'medium', bloom: true, shake: true, sensitivity: 1, invertY: false, volume: 0.7, music: 0.5, showFps: false, reducedMotion: false,
  },
  seenTutorial: false,
});

interface MetaStore {
  data: MetaData;
  loaded: boolean;
  /** Achievements unlocked since last drained by the UI toaster. */
  freshAchievements: string[];
  load: () => Promise<void>;
  update: (fn: (d: MetaData) => void) => void;
  discoverMutation: (id: MutationId) => boolean;
  discoverSynergy: (id: SynergyId) => boolean;
  seeSpecies: (id: SpeciesId) => boolean;
  checkAchievements: (live?: LiveContext, run?: RunSummary) => string[];
  recordRun: (s: RunSummary) => void;
  drainAchievements: () => string[];
  reset: () => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(d: MetaData) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void saveJSON(KEY, d), 400);
}

function merge(base: MetaData, saved: Partial<MetaData>): MetaData {
  return {
    ...base,
    ...saved,
    lifetime: { ...base.lifetime, ...(saved.lifetime ?? {}) },
    custom: { ...base.custom, ...(saved.custom ?? {}) },
    settings: { ...base.settings, ...(saved.settings ?? {}) },
  } as MetaData;
}

export const useMeta = create<MetaStore>((set, get) => ({
  data: defaultMeta(),
  loaded: false,
  freshAchievements: [],

  load: async () => {
    const saved = await loadJSON<Partial<MetaData>>(KEY);
    set({ data: saved ? merge(defaultMeta(), saved) : defaultMeta(), loaded: true });
  },

  update: (fn) => {
    const d = structuredClone(get().data);
    fn(d);
    set({ data: d });
    scheduleSave(d);
  },

  discoverMutation: (id) => {
    const isNew = !get().data.mutations[id];
    get().update((d) => {
      const e = d.mutations[id];
      d.mutations[id] = { count: (e?.count ?? 0) + 1, first: e?.first ?? Date.now() };
    });
    return isNew;
  },

  discoverSynergy: (id) => {
    const isNew = !get().data.synergies[id];
    if (isNew) get().update((d) => { d.synergies[id] = { first: Date.now() }; });
    return isNew;
  },

  seeSpecies: (id) => {
    const isNew = !get().data.species[id];
    if (isNew) get().update((d) => { d.species[id] = { kills: 0, first: Date.now() }; });
    return isNew;
  },

  checkAchievements: (live, run) => {
    const d = get().data;
    const fresh = ACHIEVEMENTS.filter((a) => !d.achievements[a.id] && a.check(d, live, run)).map((a) => a.id);
    if (fresh.length) {
      get().update((m) => { for (const id of fresh) m.achievements[id] = Date.now(); });
      set({ freshAchievements: [...get().freshAchievements, ...fresh] });
    }
    return fresh;
  },

  drainAchievements: () => {
    const f = get().freshAchievements;
    if (f.length) set({ freshAchievements: [] });
    return f;
  },

  recordRun: (s) => {
    get().update((d) => {
      const L = d.lifetime;
      L.runs++;
      L.kills += s.totalKills;
      L.engulfs += s.engulfs;
      L.timeSurvived += s.time;
      L.biomass += s.biomass;
      L.mutationsGained += s.mutationsGained;
      L.injuries += s.injuries;
      L.apexKills += s.apexKills;
      L.damageDealt += s.damageDealt;
      L.bestScore = Math.max(L.bestScore, s.score);
      L.bestEpoch = Math.max(L.bestEpoch, s.epoch);
      L.longestRun = Math.max(L.longestRun, s.time);
      for (const [sp, n] of Object.entries(s.kills)) {
        const e = d.species[sp as SpeciesId];
        d.species[sp as SpeciesId] = { kills: (e?.kills ?? 0) + (n ?? 0), first: e?.first ?? Date.now() };
      }
      d.genome += s.genome;
      d.totalGenome += s.genome;
      d.history = [
        {
          id: Date.now().toString(36), date: Date.now(), score: s.score, time: s.time, epoch: s.epoch, level: s.level,
          kills: s.totalKills, parts: s.finalParts.length ? s.finalParts : s.partsEver.slice(-6), synergies: s.synergies,
          killer: s.killer, daily: s.dailyKey, seed: s.seedLabel,
        },
        ...d.history,
      ].slice(0, 25);
      if (s.dailyKey) {
        const e = d.daily[s.dailyKey];
        d.daily[s.dailyKey] = { best: Math.max(e?.best ?? 0, s.score), attempts: (e?.attempts ?? 0) + 1 };
      }
    });
    get().checkAchievements(undefined, s);
  },

  reset: async () => {
    await removeKey(KEY);
    set({ data: defaultMeta() });
  },
}));
