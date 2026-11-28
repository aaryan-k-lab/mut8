/** Customization, achievements, records/leaderboard, settings, and daily challenge screens. */
import { useEffect, useMemo, useState } from 'react';
import { ACHIEVEMENTS, ANCESTRAL_RANK, PALETTES, PATTERN_UNLOCK, RANKS, SHAPE_UNLOCK, rankFor } from '../game/achievements';
import { dailyConfig, MODIFIERS, todayKey } from '../game/daily';
import { MUTATIONS, MUTATION_LIST } from '../game/mutations';
import { SPECIES } from '../game/species';
import { SYNERGIES } from '../game/synergies';
import type { CreatureLook, MutationId } from '../game/types';
import { usePlayerLook } from '../render/Entities';
import { PreviewStage } from '../render/MenuScene';
import { leaderboard, type LeaderboardEntry } from '../state/leaderboard';
import { useMeta } from '../state/meta';
import { useApp } from '../state/session';
import { MutationIcon } from './MutationIcon';
import { Btn, fmtTime, Panel, ScreenShell, Stat, Tabs } from './primitives';

// ───────────────────────────────────────────── Customize
function OptionButton({ active, locked, onClick, children, title }: { active: boolean; locked?: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button title={title} disabled={locked} onClick={onClick}
      className={`relative rounded-xl border px-3 py-2 text-[11px] transition ${active ? 'border-lume/60 bg-lume/10 text-white shadow-[0_0_16px_-6px_rgba(92,255,200,0.9)]' : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-white/30'} ${locked ? 'cursor-not-allowed opacity-40' : ''}`}>
      {children}
      {locked && <span className="absolute -right-1 -top-1 text-[10px]">🔒</span>}
    </button>
  );
}

export function Customize() {
  const meta = useMeta((s) => s.data);
  const update = useMeta((s) => s.update);
  const look = usePlayerLook();
  const c = meta.custom;
  const rank = rankFor(meta.totalGenome);
  const ancestralOk = rank.index >= ANCESTRAL_RANK;
  const discovered = MUTATION_LIST.filter((m) => meta.mutations[m]);
  const has = (a: string | null) => !a || !!meta.achievements[a];
  const achName = (a: string | null) => ACHIEVEMENTS.find((x) => x.id === a)?.name ?? '';
  const previewParts = c.ancestral && ancestralOk ? [c.ancestral] : [];
  const set = (fn: (d: typeof c) => void) => update((d) => fn(d.custom));

  return (
    <ScreenShell title="Customize Specimen" subtitle="Cosmetics are unlocked through achievements. Ancestral traits through rank.">
      <div className="flex flex-col gap-3 p-3 md:flex-row sm:p-4">
        <Panel className="relative h-72 w-full overflow-hidden md:h-auto md:w-[42%]">
          <PreviewStage look={look} parts={previewParts} />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-abyss-950/90 to-transparent p-3">
            <input value={c.name} maxLength={22} onChange={(e) => set((d) => { d.name = e.target.value || 'Specimen'; })}
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-center font-display text-sm text-white outline-none focus:border-lume/60" />
            <div className="mt-1 text-center text-[10px] text-white/40">Species name (used on leaderboards)</div>
          </div>
        </Panel>
        <div className="flex-1 space-y-3">
          <Panel className="p-4">
            <div className="label mb-2">Pigment</div>
            <div className="grid grid-cols-5 gap-2">
              {PALETTES.map((p) => {
                const locked = !has(p.unlock);
                return (
                  <button key={p.id} disabled={locked} title={locked ? `Unlock: ${achName(p.unlock)}` : p.name} onClick={() => set((d) => { d.palette = p.id; })}
                    className={`group relative flex flex-col items-center gap-1 rounded-xl border p-2 transition ${c.palette === p.id ? 'border-lume/60 bg-lume/10' : 'border-white/10 hover:border-white/30'} ${locked ? 'opacity-35' : ''}`}>
                    <span className="h-7 w-7 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, ${p.glow}, ${p.body} 60%)`, boxShadow: `0 0 14px -2px ${p.glow}` }} />
                    <span className="text-[9px] text-white/60">{p.name}</span>
                    {locked && <span className="absolute right-1 top-1 text-[9px]">🔒</span>}
                  </button>
                );
              })}
            </div>
          </Panel>
          <Panel className="grid gap-4 p-4 sm:grid-cols-3">
            <div>
              <div className="label mb-2">Pattern</div>
              <div className="flex flex-wrap gap-1.5">
                {(['none', 'spots', 'stripes', 'rings'] as CreatureLook['pattern'][]).map((p) => (
                  <OptionButton key={p} active={c.pattern === p} locked={!has(PATTERN_UNLOCK[p])} title={!has(PATTERN_UNLOCK[p]) ? `Unlock: ${achName(PATTERN_UNLOCK[p])}` : undefined} onClick={() => set((d) => { d.pattern = p; })}>{p}</OptionButton>
                ))}
              </div>
            </div>
            <div>
              <div className="label mb-2">Body plan</div>
              <div className="flex flex-wrap gap-1.5">
                {(['round', 'oval', 'tear', 'squat'] as CreatureLook['shape'][]).map((p) => (
                  <OptionButton key={p} active={c.shape === p} locked={!has(SHAPE_UNLOCK[p])} title={!has(SHAPE_UNLOCK[p]) ? `Unlock: ${achName(SHAPE_UNLOCK[p])}` : undefined} onClick={() => set((d) => { d.shape = p; })}>{p}</OptionButton>
                ))}
              </div>
            </div>
            <div>
              <div className="label mb-2">Eyes</div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <OptionButton key={n} active={c.eyes === n} onClick={() => set((d) => { d.eyes = n; })}>{n}</OptionButton>
                ))}
              </div>
            </div>
          </Panel>
          <Panel className="p-4">
            <div className="flex items-baseline justify-between">
              <div className="label">Ancestral trait</div>
              <span className="text-[10px] text-white/40">{ancestralOk ? 'Begin every standard run with this mutation' : `Reach rank ${RANKS[ANCESTRAL_RANK].name} to unlock`}</span>
            </div>
            {ancestralOk ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <OptionButton active={!c.ancestral} onClick={() => set((d) => { d.ancestral = null; })}>None</OptionButton>
                {discovered.map((m) => (
                  <button key={m} title={MUTATIONS[m].name} onClick={() => set((d) => { d.ancestral = m; })}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${c.ancestral === m ? 'border-lume/60 bg-lume/10 shadow-[0_0_14px_-4px_rgba(92,255,200,0.9)]' : 'border-white/10 hover:border-white/30'}`}>
                    <MutationIcon id={m} size={22} />
                  </button>
                ))}
                {!discovered.length && <span className="text-[11px] text-white/40">Discover mutations to choose one.</span>}
              </div>
            ) : (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-plasm" style={{ width: `${Math.min(100, (meta.totalGenome / RANKS[ANCESTRAL_RANK].at) * 100)}%` }} /></div>
            )}
          </Panel>
        </div>
      </div>
    </ScreenShell>
  );
}

// ───────────────────────────────────────────── Achievements
export function Achievements() {
  const meta = useMeta((s) => s.data);
  const done = ACHIEVEMENTS.filter((a) => meta.achievements[a.id]).length;
  return (
    <ScreenShell title="Achievements" subtitle={`${done}/${ACHIEVEMENTS.length} unlocked`}>
      <div className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a, i) => {
          const at = meta.achievements[a.id];
          const prog = a.progress?.(meta);
          const reward = [...PALETTES.filter((p) => p.unlock === a.id).map((p) => `${p.name} pigment`), ...Object.entries(PATTERN_UNLOCK).filter(([, v]) => v === a.id).map(([k]) => `${k} pattern`), ...Object.entries(SHAPE_UNLOCK).filter(([, v]) => v === a.id).map(([k]) => `${k} body`)];
          return (
            <Panel key={a.id} className={`animate-rise p-3 ${at ? '' : 'opacity-70'}`}>
              <div className="flex items-start gap-3" style={{ animationDelay: `${i * 25}ms` }}>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xl ${at ? 'border-pollen/50 bg-pollen/10 text-pollen shadow-[0_0_18px_-6px_rgba(255,214,92,0.9)]' : 'border-white/10 bg-black/30 text-white/25'}`}>{a.icon}</div>
                <div className="min-w-0 flex-1">
                  <div className={`font-display text-[12px] font-bold ${at ? 'text-white' : 'text-white/60'}`}>{a.name}</div>
                  <div className="text-[11px] text-white/55">{a.description}</div>
                  {prog && !at && (
                    <div className="mt-1.5">
                      <div className="h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-lume" style={{ width: `${Math.min(100, (prog[0] / prog[1]) * 100)}%` }} /></div>
                      <div className="mt-0.5 text-[9px] text-white/40">{Math.min(prog[0], prog[1])}/{prog[1]}</div>
                    </div>
                  )}
                  {reward.length > 0 && <div className="mt-1 text-[10px] text-plasm-soft">Reward: {reward.join(', ')}</div>}
                  {at && <div className="mt-1 text-[9px] text-white/35">Unlocked {new Date(at).toLocaleDateString()}</div>}
                </div>
              </div>
            </Panel>
          );
        })}
      </div>
    </ScreenShell>
  );
}

// ───────────────────────────────────────────── Records
export function Stats() {
  const meta = useMeta((s) => s.data);
  const [tab, setTab] = useState<'overview' | 'board' | 'history'>('overview');
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [boardId, setBoardId] = useState('all-time');
  const L = meta.lifetime;
  useEffect(() => {
    leaderboard.top(boardId, 10).then(setBoard).catch(() => setBoard([]));
  }, [boardId, meta.history]);
  const dailyKeys = Object.keys(meta.daily).sort().reverse().slice(0, 6);
  const fav = useMemo(() => {
    const entries = Object.entries(meta.mutations) as [MutationId, { count: number }][];
    return entries.sort((a, b) => b[1].count - a[1].count).slice(0, 5);
  }, [meta.mutations]);
  return (
    <ScreenShell title="Records" subtitle={`${L.runs} runs · ${meta.totalGenome} lifetime genome points`}
      actions={<div className="w-64"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'overview', label: 'Stats' }, { id: 'board', label: 'Leaderboard' }, { id: 'history', label: 'History' }]} /></div>}>
      {tab === 'overview' && (
        <div className="space-y-3 p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Best score" value={L.bestScore.toLocaleString()} />
            <Stat label="Longest run" value={fmtTime(L.longestRun)} accent="#7dfcff" />
            <Stat label="Deepest epoch" value={L.bestEpoch} accent="#ffd65c" />
            <Stat label="Runs" value={L.runs} accent="#b77bff" />
            <Stat label="Total kills" value={L.kills.toLocaleString()} accent="#ff8a5c" />
            <Stat label="Engulfed" value={L.engulfs.toLocaleString()} accent="#7dfcff" />
            <Stat label="Biomass" value={Math.floor(L.biomass).toLocaleString()} accent="#b77bff" />
            <Stat label="Time alive" value={fmtTime(L.timeSurvived)} />
            <Stat label="Mutations gained" value={L.mutationsGained} accent="#5cffc8" />
            <Stat label="Injuries" value={L.injuries} accent="#ff5c7a" />
            <Stat label="Orcas slain" value={L.apexKills} accent="#ffd65c" />
            <Stat label="Damage dealt" value={Math.floor(L.damageDealt).toLocaleString()} accent="#ff9aae" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Panel className="p-4">
              <div className="label mb-2">Most evolved traits</div>
              {fav.length ? fav.map(([m, v]) => (
                <div key={m} className="flex items-center gap-2 py-1 text-[11px]">
                  <MutationIcon id={m} size={18} /><span className="flex-1 text-white/80">{MUTATIONS[m].name}</span><span className="font-display text-white/60">×{v.count}</span>
                </div>
              )) : <div className="text-[11px] text-white/40">No mutations yet.</div>}
            </Panel>
            <Panel className="p-4">
              <div className="label mb-2">Predation record</div>
              {(Object.entries(meta.species) as [keyof typeof SPECIES, { kills: number }][]).sort((a, b) => b[1].kills - a[1].kills).map(([s, v]) => (
                <div key={s} className="flex justify-between py-0.5 text-[11px]"><span className="text-white/70">{SPECIES[s].name}</span><span className="font-display text-white">{v.kills}</span></div>
              ))}
              {!Object.keys(meta.species).length && <div className="text-[11px] text-white/40">No species encountered yet.</div>}
            </Panel>
          </div>
        </div>
      )}
      {tab === 'board' && (
        <div className="p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button className={`chip ${boardId === 'all-time' ? 'border-lume/60 text-lume' : 'text-white/60'}`} onClick={() => setBoardId('all-time')}>All time</button>
            {dailyKeys.map((k) => (
              <button key={k} className={`chip ${boardId === `daily:${k}` ? 'border-pollen/60 text-pollen' : 'text-white/60'}`} onClick={() => setBoardId(`daily:${k}`)}>Daily {k}</button>
            ))}
          </div>
          <Panel className="overflow-hidden">
            <table className="w-full text-[11px]">
              <thead className="bg-white/5 text-left">
                <tr className="label"><th className="px-3 py-2">#</th><th className="px-3 py-2">Specimen</th><th className="px-3 py-2 text-right">Score</th><th className="hidden px-3 py-2 text-right sm:table-cell">Epoch</th><th className="hidden px-3 py-2 text-right sm:table-cell">Time</th></tr>
              </thead>
              <tbody>
                {board.map((e, i) => (
                  <tr key={e.signature + i} className="border-t border-white/5">
                    <td className={`px-3 py-2 font-display ${i === 0 ? 'text-pollen' : i < 3 ? 'text-lume' : 'text-white/50'}`}>{i + 1}</td>
                    <td className="px-3 py-2 text-white/85">{e.name}<span className="ml-2 text-[9px] text-white/30">{new Date(e.date).toLocaleDateString()}</span></td>
                    <td className="px-3 py-2 text-right font-display text-white">{e.score.toLocaleString()}</td>
                    <td className="hidden px-3 py-2 text-right text-white/60 sm:table-cell">{e.epoch}</td>
                    <td className="hidden px-3 py-2 text-right text-white/60 sm:table-cell">{fmtTime(e.time)}</td>
                  </tr>
                ))}
                {!board.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-white/40">No runs recorded yet.</td></tr>}
              </tbody>
            </table>
          </Panel>
          <p className="mt-2 text-[10px] text-white/35">{leaderboard.online ? 'Connected to global leaderboard.' : 'Local leaderboard. Entries are signed and ready for a remote board (set VITE_LEADERBOARD_URL at build time).'}</p>
        </div>
      )}
      {tab === 'history' && (
        <div className="space-y-2 p-3 sm:p-4">
          {meta.history.map((h) => (
            <Panel key={h.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="w-20">
                <div className="font-display text-sm font-bold text-lume">{h.score.toLocaleString()}</div>
                <div className="text-[9px] text-white/40">{new Date(h.date).toLocaleString()}</div>
              </div>
              <div className="text-[11px] text-white/70">{fmtTime(h.time)} · Epoch {h.epoch} · Lv {h.level} · {h.kills} kills</div>
              <div className="flex flex-1 gap-1">{h.parts.map((p) => <MutationIcon key={p} id={p} size={18} />)}</div>
              <div className="flex flex-wrap gap-1">
                {h.synergies.map((s) => <span key={s} className="chip" style={{ color: SYNERGIES[s].color }}>{SYNERGIES[s].name}</span>)}
                {h.daily && <span className="chip text-pollen">Daily</span>}
              </div>
              <div className="w-full text-[10px] text-white/35">Claimed by {h.killer} · seed {h.seed}</div>
            </Panel>
          ))}
          {!meta.history.length && <div className="p-6 text-center text-white/40">Your first specimen awaits.</div>}
        </div>
      )}
    </ScreenShell>
  );
}

// ───────────────────────────────────────────── Settings
export function Settings() {
  const s = useMeta((st) => st.data.settings);
  const update = useMeta((st) => st.update);
  const reset = useMeta((st) => st.reset);
  const [confirm, setConfirm] = useState(false);
  const set = (fn: (d: typeof s) => void) => update((d) => fn(d.settings));
  return (
    <ScreenShell title="Settings">
      <div className="mx-auto max-w-xl space-y-3 p-3 sm:p-4">
        <Panel className="space-y-3 p-4">
          <div className="label">Graphics</div>
          <div className="flex items-center justify-between text-[12px] text-white/80">
            Quality
            <div className="w-56"><Tabs value={s.quality} onChange={(q) => set((d) => { d.quality = q; })} tabs={[{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Med' }, { id: 'high', label: 'High' }]} /></div>
          </div>
          <Toggle label="Bloom glow" hint="Bioluminescent post-processing (medium+)" value={s.bloom} onChange={(v) => set((d) => { d.bloom = v; })} />
          <Toggle label="Screen shake" value={s.shake} onChange={(v) => set((d) => { d.shake = v; })} />
          <Toggle label="Reduced motion" hint="Disables shake and softens flashes" value={s.reducedMotion} onChange={(v) => set((d) => { d.reducedMotion = v; })} />
        </Panel>
        <Panel className="space-y-3 p-4">
          <div className="label">Controls</div>
          <Slider label="Mouse sensitivity" min={0.3} max={2.5} step={0.1} value={s.sensitivity} onChange={(v) => set((d) => { d.sensitivity = v; })} />
          <Toggle label="Invert vertical look" value={s.invertY} onChange={(v) => set((d) => { d.invertY = v; })} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-black/25 p-3 text-[11px] text-white/70">
            <span>Move</span><span className="text-right">W A S D / Arrows</span>
            <span>Bite</span><span className="text-right">Left click / E / J</span>
            <span>Dash</span><span className="text-right">Space / Shift</span>
            <span>Ability</span><span className="text-right">Q</span>
            <span>Look</span><span className="text-right">Mouse (click to capture) / drag</span>
            <span>Rotate camera</span><span className="text-right">Z / C</span>
            <span>Zoom</span><span className="text-right">Mouse wheel</span>
            <span>Pause</span><span className="text-right">Esc / P</span>
          </div>
        </Panel>
        <Panel className="space-y-3 p-4">
          <div className="label">Audio</div>
          <Slider label="Master volume" min={0} max={1} step={0.05} value={s.volume} onChange={(v) => set((d) => { d.volume = v; })} />
          <Slider label="Ambience" min={0} max={1} step={0.05} value={s.music} onChange={(v) => set((d) => { d.music = v; })} />
        </Panel>
        <Panel className="p-4">
          <div className="label mb-2">Data</div>
          {!confirm ? <Btn variant="danger" onClick={() => setConfirm(true)}>Erase all progress</Btn> : (
            <div className="flex gap-2">
              <Btn variant="danger" onClick={() => { void reset(); setConfirm(false); }}>Yes, erase everything</Btn>
              <Btn onClick={() => setConfirm(false)}>Cancel</Btn>
            </div>
          )}
        </Panel>
      </div>
    </ScreenShell>
  );
}

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="flex w-full items-center justify-between text-left" onClick={() => onChange(!value)}>
      <span>
        <span className="block text-[12px] text-white/80">{label}</span>
        {hint && <span className="block text-[10px] text-white/40">{hint}</span>}
      </span>
      <span className={`relative h-5 w-9 rounded-full transition ${value ? 'bg-lume/70 shadow-[0_0_12px_-2px_rgba(92,255,200,0.9)]' : 'bg-white/10'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${value ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-[12px] text-white/80">
      {label}
      <span className="flex items-center gap-2">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-36 accent-[#5cffc8]" />
        <span className="w-8 text-right font-display text-[10px] text-white/50">{value.toFixed(step < 1 ? 1 : 0)}</span>
      </span>
    </label>
  );
}

// ───────────────────────────────────────────── Daily
export function Daily() {
  const meta = useMeta((s) => s.data);
  const startRun = useApp((s) => s.startRun);
  const cfg = useMemo(() => dailyConfig(), []);
  const key = todayKey();
  const rec = meta.daily[key];
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [left, setLeft] = useState('');
  useEffect(() => {
    leaderboard.top(`daily:${key}`, 5).then(setBoard).catch(() => {});
    const tick = () => {
      const now = new Date();
      const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      const s = Math.max(0, Math.floor((next - now.getTime()) / 1000));
      setLeft(`${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [key]);
  return (
    <ScreenShell title="Daily Challenge" subtitle={`${key} · resets in ${left}`}>
      <div className="mx-auto max-w-xl space-y-3 p-3 sm:p-4">
        <Panel strong className="overflow-hidden p-5 text-center">
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(255,214,92,0.18), transparent 60%)' }} />
          <div className="label relative !text-pollen">Today's specimen conditions</div>
          <div className="relative mt-1 font-display text-2xl font-black tracking-wider text-white">SEED {cfg.seed.toString(36).toUpperCase()}</div>
          <div className="relative mt-4 grid gap-2 sm:grid-cols-2">
            {cfg.modifiers.map((m) => (
              <div key={m} className={`rounded-xl border p-3 text-left ${MODIFIERS[m].good ? 'border-lume/30 bg-lume/5' : 'border-ember/30 bg-ember/5'}`}>
                <div className={`font-display text-[12px] font-bold ${MODIFIERS[m].good ? 'text-lume' : 'text-ember-soft'}`}>{MODIFIERS[m].name}</div>
                <div className="text-[11px] text-white/70">{MODIFIERS[m].description}</div>
              </div>
            ))}
          </div>
          {cfg.startMutations.length > 0 && (
            <div className="relative mt-3 flex items-center justify-center gap-2 text-[11px] text-white/70">
              Starting gift: <MutationIcon id={cfg.startMutations[0]} size={20} /> {MUTATIONS[cfg.startMutations[0]].name}
            </div>
          )}
          <div className="relative mt-3 text-[11px] text-white/50">Score multiplier ×{(1 + 0.25 * cfg.modifiers.length).toFixed(2)} · Ancestral traits disabled</div>
          <Btn variant="primary" className="relative mt-5 w-full !py-3.5" onClick={() => startRun(cfg)}>Begin daily run</Btn>
          <div className="relative mt-2 text-[11px] text-white/50">{rec ? `Best today: ${rec.best.toLocaleString()} · ${rec.attempts} attempt${rec.attempts > 1 ? 's' : ''}` : 'No attempts yet today'}</div>
        </Panel>
        <Panel className="p-4">
          <div className="label mb-2">Today's top runs</div>
          {board.length ? board.map((e, i) => (
            <div key={i} className="flex justify-between py-1 text-[11px]"><span className="text-white/70">{i + 1}. {e.name}</span><span className="font-display text-white">{e.score.toLocaleString()}</span></div>
          )) : <div className="text-[11px] text-white/40">Be the first.</div>}
        </Panel>
      </div>
    </ScreenShell>
  );
}
