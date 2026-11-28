/** App-level store + the bridge between the Game simulation and React UI / meta progression. */
import { create } from 'zustand';
import { audio } from '../game/audio';
import type { RunConfig } from '../game/daily';
import type { Notice } from '../game/entities';
import { fx } from '../game/fx';
import { input } from '../game/input';
import { MUTATIONS } from '../game/mutations';
import { Game, EPOCH_LENGTH, type ChoiceOption, type GameListener, type RunSummary } from '../game/sim';
import { SPECIES } from '../game/species';
import { SYNERGIES } from '../game/synergies';
import type { AbilityId, MutationId, SynergyId, WeatherId } from '../game/types';
import { ACHIEVEMENTS } from '../game/achievements';
import { leaderboard } from './leaderboard';
import { useMeta } from './meta';
import { useSaves, type SaveData } from './saves';

export type Screen = 'menu' | 'game' | 'phylogeny' | 'encyclopedia' | 'customize' | 'achievements' | 'stats' | 'settings' | 'daily';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  biomass: number;
  needed: number;
  level: number;
  form: { name: string; color: string; desc: string };
  parts: MutationId[];
  synergies: SynergyId[];
  dashReady: number;
  abilityReady: number;
  ability: AbilityId | null;
  epoch: number;
  epochFrac: number;
  time: number;
  score: number;
  weather: WeatherId;
  kills: number;
  armor: number;
  speed: number;
  damage: number;
  threats: { angle: number; level: number }[];
  boss: { hp: number; max: number } | null;
  inInk: boolean;
  camYaw: number;
  sense: boolean;
  poisoned: boolean;
  acidRain: boolean;
}

interface AppStore {
  screen: Screen;
  prevScreen: Screen;
  paused: boolean;
  hud: HudSnapshot | null;
  notices: Notice[];
  choice: { options: ChoiceOption[]; reason: 'level' | 'gene' } | null;
  summary: RunSummary | null;
  discoveries: string[];
  runId: number;
  lastConfig: RunConfig | null;
  setScreen: (s: Screen) => void;
  setPaused: (p: boolean) => void;
  /** slot omitted = keep the current slot (e.g. retry after death). */
  startRun: (cfg: RunConfig, slot?: number, save?: SaveData) => void;
  quitRun: () => void;
  pickMutation: (id: MutationId | null) => void;
  pushNotice: (n: Omit<Notice, 'id'>) => void;
}

let game: Game | null = null;
let activeSlot = 0;

function saveNow() {
  if (!game || !game.player.alive) return;
  const p = game.player;
  useSaves.getState().write(activeSlot, {
    cfg: game.cfg, level: p.level, biomass: p.biomass, parts: [...p.parts], epoch: game.epoch, time: game.time,
    kills: { ...game.kills }, form: game.form.name, savedAt: Date.now(),
  });
}
export const getGame = () => game;

let hudTimer: ReturnType<typeof setInterval> | null = null;
let noticeId = 100000;

function snapshot(g: Game): HudSnapshot {
  const p = g.player;
  const s = p.stats;
  const boss = g.creatures.find((c) => c.species === 'leviathan' && !c.dead);
  return {
    hp: p.hp,
    maxHp: s.maxHp,
    biomass: p.biomass,
    needed: g.biomassNeeded,
    level: p.level,
    form: g.form,
    parts: p.parts,
    synergies: s.synergies,
    dashReady: 1 - Math.max(0, p.dashCd) / s.dashCooldown,
    abilityReady: s.ability ? 1 - Math.max(0, p.abilityCd) / s.abilityCooldown : 0,
    ability: s.ability,
    epoch: g.epoch,
    epochFrac: g.epochTimer / (EPOCH_LENGTH * (g.mod('frenzy') ? 0.6 : 1)),
    time: g.time,
    score: g.scoreNow(),
    weather: g.weather,
    kills: Object.values(g.kills).reduce((a, b) => a + (b ?? 0), 0) + 0,
    armor: s.armor,
    speed: s.speed,
    damage: s.damage,
    threats: s.flags.has('sense') ? g.threats() : [],
    boss: boss ? { hp: boss.hp, max: boss.maxHp } : null,
    inInk: p.inInk,
    camYaw: g.camYaw,
    sense: s.flags.has('sense'),
    poisoned: p.poisonTimer > 0,
    acidRain: g.weather === 'acid_rain' && !s.flags.has('weatherproof') && !s.flags.has('hover') && s.armor < 0.25,
  };
}

export const useApp = create<AppStore>((set, get) => {
  const listener: GameListener = {
    notice: (n) => get().pushNotice(n),
    discoverMutation: (id) => {
      if (useMeta.getState().discoverMutation(id)) {
        set({ discoveries: [...get().discoveries, MUTATIONS[id].name] });
        get().pushNotice({ kind: 'discovery', title: 'New Discovery', sub: `${MUTATIONS[id].name} recorded in the Phylogeny Tree`, color: '#a6ffe3' });
      }
    },
    discoverSynergy: (id) => {
      if (useMeta.getState().discoverSynergy(id)) set({ discoveries: [...get().discoveries, SYNERGIES[id].name] });
    },
    seeSpecies: (id) => {
      if (useMeta.getState().seeSpecies(id)) {
        get().pushNotice({ kind: 'discovery', title: 'Species Catalogued', sub: SPECIES[id].name, color: '#7dfcff' });
      }
    },
    choice: (options, reason) => {
      input.releaseLock();
      set({ choice: { options, reason } });
    },
    death: (summary) => {
      useSaves.getState().write(activeSlot, null); // true death ends this descent
      input.releaseLock();
      input.enabled = false;
      const meta = useMeta.getState();
      meta.recordRun(summary);
      void leaderboard.submit({
        name: meta.data.custom.name, score: summary.score, epoch: summary.epoch, time: summary.time,
        board: summary.dailyKey ? `daily:${summary.dailyKey}` : 'all-time', date: Date.now(),
      }).catch(() => {});
      // let the death animation breathe before the summary appears
      const rid = get().runId;
      setTimeout(() => {
        if (get().runId === rid && game) set({ summary });
      }, 1600);
    },
    progress: () => checkLive(),
  };

  function checkLive() {
    if (!game) return;
    useMeta.getState().checkAchievements({
      epoch: game.epoch,
      time: game.time,
      parts: game.player.parts.length,
      injuries: game.injuries,
      runMutations: game.mutationsGained,
      runBiomass: game.biomassTotal,
      weathers: game.weathersSeen.size,
    });
  }

  return {
    screen: 'menu',
    prevScreen: 'menu',
    paused: false,
    hud: null,
    notices: [],
    choice: null,
    summary: null,
    discoveries: [],
    runId: 0,
    lastConfig: null,

    setScreen: (s) => {
      audio.play('click');
      set({ prevScreen: get().screen, screen: s });
    },

    setPaused: (p) => {
      if (!game || game.phase === 'dead') return;
      if (p) input.releaseLock();
      input.clear();
      set({ paused: p });
    },

    startRun: (cfg, slot, save) => {
      if (slot !== undefined) activeSlot = slot;
      fx.reset();
      input.clear();
      input.enabled = true;
      game = new Game(cfg, listener);
      if (save) game.restore(save);
      saveNow();
      audio.unlock();
      set({ screen: 'game', paused: false, hud: snapshot(game), notices: [], choice: null, summary: null, discoveries: [], runId: get().runId + 1, lastConfig: cfg });
      if (hudTimer) clearInterval(hudTimer);
      let ticks = 0;
      hudTimer = setInterval(() => {
        if (!game) return;
        set({ hud: snapshot(game) });
        if (++ticks % 20 === 0 && game.phase === 'playing') checkLive();
        if (ticks % 50 === 0) saveNow();
        const fresh = useMeta.getState().drainAchievements();
        for (const id of fresh) {
          const a = ACHIEVEMENTS.find((x) => x.id === id);
          if (a) get().pushNotice({ kind: 'achievement', title: `Achievement: ${a.name}`, sub: a.description, color: '#ffd65c' });
        }
      }, 100);
      const meta = useMeta.getState();
      if (!meta.data.seenTutorial) {
        setTimeout(() => get().pushNotice({ kind: 'info', title: 'Survive. Eat. Mutate.', sub: 'WASD to move · Click or E to bite · Space to dash', color: '#a6ffe3' }), 800);
        setTimeout(() => get().pushNotice({ kind: 'info', title: 'Engulf the small', sub: 'Touch creatures much smaller than you to absorb them whole', color: '#a6ffe3' }), 6000);
        setTimeout(() => get().pushNotice({ kind: 'info', title: 'Big hits sever mutations', sub: 'Critical injuries tear off a random body part. Dodge telegraphs!', color: '#ff9aae' }), 14000);
        meta.update((d) => { d.seenTutorial = true; });
      }
    },

    quitRun: () => {
      if (hudTimer) clearInterval(hudTimer);
      hudTimer = null;
      input.releaseLock();
      input.enabled = false;
      input.clear();
      saveNow(); // quitting keeps your progress in the slot
      game = null;
      set({ screen: 'menu', paused: false, hud: null, choice: null, summary: null });
    },

    pickMutation: (id) => {
      if (!game) return;
      game.resolveChoice(id);
      set({ choice: null });
      audio.play('click');
    },

    pushNotice: (n) => {
      const notice = { ...n, id: noticeId++ } as Notice;
      set({ notices: [...get().notices.slice(-3), notice] });
      setTimeout(() => set({ notices: get().notices.filter((x) => x.id !== notice.id) }), n.kind === 'info' ? 6000 : 4200);
    },
  };
});

// Pause automatically when the pointer lock is lost mid-run (e.g. pressing Esc).
if (typeof document !== 'undefined') {
  document.addEventListener('pointerlockchange', () => {
    const st = useApp.getState();
    if (!document.pointerLockElement && st.screen === 'game' && game && game.phase === 'playing' && !st.choice) {
      st.setPaused(true);
    }
  });
  document.addEventListener('visibilitychange', () => {
    const st = useApp.getState();
    if (document.hidden && st.screen === 'game' && game && game.phase === 'playing') st.setPaused(true);
  });
}

// Debug handle for automated testing / console inspection.
if (typeof window !== 'undefined') (window as unknown as { __mut8: unknown }).__mut8 = { getGame, useApp };
