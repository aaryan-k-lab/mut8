/** In-run overlays: mutation choice, pause menu, and the extinction (death) summary. */
import { useEffect, useMemo, useState } from 'react';
import { RANKS, rankFor } from '../game/achievements';
import { MODIFIERS } from '../game/daily';
import { MUTATIONS, RARITY_COLOR, SLOT_LABEL } from '../game/mutations';
import { SPECIES } from '../game/species';
import { SYNERGIES, SYNERGY_LIST } from '../game/synergies';
import type { MutationId, SpeciesId } from '../game/types';
import { useMeta } from '../state/meta';
import { getGame, useApp } from '../state/session';
import { MutationIcon } from './MutationIcon';
import { Btn, fmtTime, Kbd, Panel, Stat, toggleFullscreen } from './primitives';

function synergyPreview(id: MutationId, current: MutationId[]) {
  const def = MUTATIONS[id];
  const after = new Set(current.filter((m) => MUTATIONS[m].slot !== def.slot));
  after.add(id);
  return SYNERGY_LIST.filter((s) => {
    const [a, b] = SYNERGIES[s].parts;
    return (a === id || b === id) && after.has(a) && after.has(b);
  });
}

function lostSynergies(id: MutationId, current: MutationId[]) {
  const def = MUTATIONS[id];
  const replaced = current.find((m) => MUTATIONS[m].slot === def.slot);
  if (!replaced) return [];
  const set = new Set(current);
  return SYNERGY_LIST.filter((s) => {
    const [a, b] = SYNERGIES[s].parts;
    return (a === replaced || b === replaced) && set.has(a) && set.has(b);
  });
}

export function MutationChoice() {
  const choice = useApp((s) => s.choice);
  const pick = useApp((s) => s.pickMutation);
  const known = useMeta((s) => s.data.mutations);
  const knownSyn = useMeta((s) => s.data.synergies);
  const [hover, setHover] = useState(0);
  const parts = getGame()?.player.parts ?? [];

  useEffect(() => {
    if (!choice) return;
    setHover(0);
    const onKey = (e: KeyboardEvent) => {
      const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (n >= 0 && choice.options[n]) pick(choice.options[n].id);
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setHover((h) => Math.max(0, h - 1));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setHover((h) => Math.min(choice.options.length - 1, h + 1));
      if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); pick(choice.options[hover]?.id ?? null); }
    };
    // small delay so a held key from gameplay doesn't instantly select
    const t = setTimeout(() => window.addEventListener('keydown', onKey), 350);
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey); };
  }, [choice, pick, hover]);

  if (!choice) return null;
  const gene = choice.reason === 'gene';
  return (
    <div className="scroll-thin pointer-events-auto absolute inset-0 z-30 overflow-y-auto bg-abyss-950/70 backdrop-blur-sm">
      <div className="flex min-h-full flex-col items-center justify-center p-3">
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(circle at 50% 45%, ${gene ? 'rgba(255,214,92,0.18)' : 'rgba(183,123,255,0.2)'}, transparent 60%)` }} />
      <div className="relative mb-1 font-display text-[10px] uppercase tracking-[0.5em] text-lume-soft/70 animate-rise">{gene ? 'Gene core absorbed' : 'Biomass threshold reached'}</div>
      <h2 className="title-glow relative mb-4 font-display text-2xl font-black tracking-[0.2em] text-white animate-rise sm:text-3xl">{gene ? 'RARE MUTATION' : 'EVOLVE'}</h2>
      <div className="relative flex w-full max-w-3xl flex-col gap-3 sm:flex-row" style={{ perspective: 900 }}>
        {choice.options.map((o, i) => {
          const def = MUTATIONS[o.id];
          const rc = RARITY_COLOR[def.rarity];
          const syn = synergyPreview(o.id, parts);
          const lost = lostSynergies(o.id, parts);
          const isNew = !known[o.id];
          const active = hover === i;
          return (
            <button key={o.id} onClick={() => pick(o.id)} onMouseEnter={() => setHover(i)}
              className="card-in group relative flex-1 overflow-hidden rounded-2xl border bg-abyss-900/85 p-3 text-left sm:p-4 backdrop-blur-xl transition-all duration-300"
              style={{
                animationDelay: `${i * 110}ms`,
                borderColor: active ? def.color : 'rgba(255,255,255,0.1)',
                boxShadow: active ? `0 0 40px -8px ${def.color}, inset 0 0 30px -18px ${def.color}` : '0 10px 30px -15px rgba(0,0,0,0.8)',
                transform: active ? 'translateY(-6px) scale(1.02)' : undefined,
              }}>
              <div className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, transparent, ${rc}, transparent)` }} />
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-30 blur-2xl transition group-hover:opacity-60" style={{ background: def.color }} />
              <div className="relative flex items-start justify-between">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-black/40" style={{ boxShadow: `inset 0 0 24px -8px ${def.color}` }}>
                  <MutationIcon id={o.id} size={42} />
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="chip" style={{ color: rc, borderColor: rc + '55' }}>{def.rarity}</span>
                  <span className="chip text-white/60">{SLOT_LABEL[def.slot]}</span>
                  {isNew && <span className="chip animate-pulseGlow border-pollen/50 text-pollen">New</span>}
                </div>
              </div>
              <div className="relative mt-3 font-display text-base font-bold text-white">{def.name}</div>
              <div className="relative mt-0.5 hidden text-[11px] italic text-white/60 sm:block">{def.tagline}</div>
              <ul className="relative mt-3 space-y-1 text-[11px]">
                {def.upsides.map((u) => <li key={u} className="flex gap-1.5 text-lume"><span>+</span><span className="text-white/85">{u}</span></li>)}
                {def.downsides.map((u) => <li key={u} className="flex gap-1.5 text-ember"><span>−</span><span className="text-white/70">{u}</span></li>)}
              </ul>
              {o.replaces && (
                <div className="relative mt-3 rounded-lg border border-ember/30 bg-ember/10 px-2 py-1 text-[10px] text-ember-soft">
                  Replaces {MUTATIONS[o.replaces].name}
                  {lost.length > 0 && <> · breaks {lost.map((s) => SYNERGIES[s].name).join(', ')}</>}
                </div>
              )}
              {syn.map((s) => (
                <div key={s} className="relative mt-2 rounded-lg border px-2 py-1 text-[10px]" style={{ borderColor: SYNERGIES[s].color + '55', color: SYNERGIES[s].color, background: SYNERGIES[s].color + '14' }}>
                  ⚭ {knownSyn[s] ? `Completes ${SYNERGIES[s].name}` : 'Unlocks a hidden synergy!'}
                </div>
              ))}
              <div className="relative mt-3 hidden items-center justify-between text-[10px] text-white/40 sm:flex">
                <span>Press <Kbd>{i + 1}</Kbd></span>
                <span className="font-display uppercase tracking-widest opacity-0 transition group-hover:opacity-100" style={{ color: def.color }}>Mutate →</span>
              </div>
            </button>
          );
        })}
      </div>
      <button className="relative mt-4 text-[11px] text-white/50 underline-offset-4 transition hover:text-white hover:underline" onClick={() => pick(null)}>
        Resist mutation · restore 40% vitality
      </button>
      </div>
    </div>
  );
}

export function PauseMenu() {
  const paused = useApp((s) => s.paused);
  const setPaused = useApp((s) => s.setPaused);
  const quit = useApp((s) => s.quitRun);
  const settings = useMeta((s) => s.data.settings);
  const update = useMeta((s) => s.update);
  const [confirm, setConfirm] = useState(false);
  const hud = useApp((s) => s.hud);
  const cfg = useApp((s) => s.lastConfig);
  useEffect(() => setConfirm(false), [paused]);
  if (!paused) return null;
  const g = getGame();
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-abyss-950/70 p-4 backdrop-blur-md">
      <Panel strong className="w-full max-w-sm animate-pop p-5">
        <h2 className="title-glow text-center font-display text-xl font-black tracking-[0.3em] text-white">PAUSED</h2>
        <p className="mt-1 text-center text-[11px] text-white/50">Seed {cfg?.seedLabel}{cfg?.dailyKey ? ' · Daily Challenge' : ''}</p>
        {hud && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Time" value={fmtTime(hud.time)} />
            <Stat label="Epoch" value={hud.epoch} accent="#ffd65c" />
            <Stat label="Kills" value={hud.kills} accent="#ff8a5c" />
            <Stat label="Damage" value={Math.round(hud.damage)} accent="#ff9aae" />
            <Stat label="Armor" value={`${Math.round(hud.armor * 100)}%`} accent="#8fa3c7" />
            <Stat label="Speed" value={hud.speed.toFixed(1)} accent="#7dfcff" />
          </div>
        )}
        {g && g.player.stats.synergies.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-1">
            {g.player.stats.synergies.map((s) => <span key={s} className="chip" style={{ color: SYNERGIES[s].color }}>⚭ {SYNERGIES[s].name}</span>)}
          </div>
        )}
        <div className="mt-4 space-y-3 rounded-xl border border-white/5 bg-black/20 p-3">
          <label className="flex items-center justify-between text-[11px] text-white/70">
            Volume
            <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => update((d) => { d.settings.volume = +e.target.value; })} className="w-32 accent-[#5cffc8]" />
          </label>
          <label className="flex items-center justify-between text-[11px] text-white/70">
            Mouse sensitivity
            <input type="range" min={0.3} max={2.5} step={0.1} value={settings.sensitivity} onChange={(e) => update((d) => { d.settings.sensitivity = +e.target.value; })} className="w-32 accent-[#5cffc8]" />
          </label>
          <label className="flex items-center justify-between text-[11px] text-white/70">
            Screen shake
            <input type="checkbox" checked={settings.shake} onChange={(e) => update((d) => { d.settings.shake = e.target.checked; })} className="accent-[#5cffc8]" />
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <Btn variant="primary" onClick={() => setPaused(false)}>Resume</Btn>
          <Btn onClick={toggleFullscreen}>Toggle fullscreen (F)</Btn>
          {!confirm ? (
            <Btn variant="danger" onClick={() => setConfirm(true)}>Abandon run</Btn>
          ) : (
            <Btn variant="danger" onClick={quit}>Confirm: end run (counts as extinction)</Btn>
          )}
        </div>
        <p className="mt-3 text-center text-[10px] text-white/40">Click the world after resuming to capture the mouse.</p>
      </Panel>
    </div>
  );
}

function useCountUp(target: number, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function DeathScreen() {
  const summary = useApp((s) => s.summary);
  const discoveries = useApp((s) => s.discoveries);
  const startRun = useApp((s) => s.startRun);
  const lastConfig = useApp((s) => s.lastConfig);
  const quit = useApp((s) => s.quitRun);
  const meta = useMeta((s) => s.data);
  const score = useCountUp(summary?.score ?? 0);
  const rank = rankFor(meta.totalGenome);
  const prevRank = useMemo(() => (summary ? rankFor(meta.totalGenome - summary.genome) : rank), [summary]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!summary) return null;
  const best = summary.score >= meta.lifetime.bestScore;
  const dailyBest = summary.dailyKey ? meta.daily[summary.dailyKey]?.best : null;

  const again = () => {
    if (!lastConfig) return;
    if (lastConfig.dailyKey) startRun({ ...lastConfig });
    else {
      // fresh seed, ancestral trait re-applied from customization
      const anc = meta.custom.ancestral && meta.mutations[meta.custom.ancestral] && rank.index >= 1 ? [meta.custom.ancestral] : [];
      startRun({ ...lastConfig, seed: (Math.random() * 2 ** 32) >>> 0, seedLabel: Math.floor(Math.random() * 1e9).toString(36).toUpperCase(), startMutations: anc });
    }
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 overflow-y-auto bg-abyss-950/80 backdrop-blur-md scroll-thin">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 20%, rgba(255,92,122,0.18), transparent 60%)' }} />
      <div className="relative mx-auto flex max-w-2xl flex-col items-center p-4 sm:p-6">
        <div className="animate-rise font-display text-[10px] uppercase tracking-[0.5em] text-ember-soft">Evolutionary regression</div>
        <h2 className="glitch mt-1 animate-rise font-display text-3xl font-black tracking-[0.18em] text-white sm:text-4xl" style={{ textShadow: '0 0 30px rgba(255,92,122,0.7)' }}>EXTINCTION</h2>
        <p className="mt-1 text-[12px] text-white/60">Claimed by <span className="text-ember-soft">{summary.killer}</span> after {fmtTime(summary.time)} in Epoch {summary.epoch}</p>

        <div className="mt-5 text-center">
          <div className="label">Final score</div>
          <div className="title-glow font-display text-5xl font-black tabular-nums text-lume">{score.toLocaleString()}</div>
          {best && summary.score > 0 && <div className="chip mt-2 animate-pulseGlow border-pollen/50 text-pollen">★ New personal best</div>}
          {dailyBest != null && <div className="mt-1 text-[11px] text-white/50">Daily best: {dailyBest.toLocaleString()}</div>}
        </div>

        <div className="mt-5 grid w-full gap-3 sm:grid-cols-2">
          <Panel className="p-4">
            <div className="label mb-2">Score breakdown</div>
            <ul className="space-y-1 text-[11px]">
              {summary.scoreBreakdown.map((b, i) => (
                <li key={b.label} className="flex justify-between animate-rise" style={{ animationDelay: `${300 + i * 80}ms` }}>
                  <span className="text-white/60">{b.label}</span>
                  <span className="font-display tabular-nums text-white">{b.value.toLocaleString()}</span>
                </li>
              ))}
            </ul>
            {summary.modifiers.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {summary.modifiers.map((m) => <span key={m} className="chip text-pollen">{MODIFIERS[m as keyof typeof MODIFIERS]?.name ?? m}</span>)}
              </div>
            )}
          </Panel>
          <Panel className="p-4">
            <div className="label mb-2">Genetic memory</div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-plasm-soft">+{summary.genome}</span>
              <span className="text-[11px] text-white/50">genome points</span>
            </div>
            <div className="mt-2 text-[11px] text-white/70">Rank: <span className="font-display text-white">{rank.name}</span>{rank.index > prevRank.index && <span className="ml-1 text-pollen">▲ Ranked up!</span>}</div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-plasm to-lume transition-all duration-1000" style={{ width: `${rank.progress * 100}%` }} />
            </div>
            <div className="mt-1 text-[10px] text-white/40">{rank.next ? `${meta.totalGenome} / ${rank.next.at} to ${rank.next.name}` : 'Maximum rank'}</div>
            {rank.index >= 1 && prevRank.index < 1 && <div className="mt-2 text-[10px] text-lume">Ancestral traits unlocked! Choose one in Customize.</div>}
            <div className="mt-1 text-[9px] text-white/30">{RANKS.length} ranks of evolution</div>
          </Panel>
        </div>

        <div className="mt-3 grid w-full grid-cols-3 gap-2 sm:grid-cols-6">
          <Stat label="Level" value={summary.level} />
          <Stat label="Kills" value={summary.totalKills} accent="#ff8a5c" />
          <Stat label="Engulfed" value={summary.engulfs} accent="#7dfcff" />
          <Stat label="Crits" value={summary.crits} accent="#ffd65c" />
          <Stat label="Injuries" value={summary.injuries} accent="#ff5c7a" />
          <Stat label="Biomass" value={summary.biomass} accent="#b77bff" />
        </div>

        <Panel className="mt-3 w-full p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="label mb-2">Mutations this run</div>
              <div className="flex flex-wrap gap-1.5">
                {summary.partsEver.length === 0 && <span className="text-[11px] text-white/40">None. A pure protocell.</span>}
                {summary.partsEver.map((m) => (
                  <div key={m} title={MUTATIONS[m].name} className={`flex h-9 w-9 items-center justify-center rounded-lg border ${summary.finalParts.includes(m) ? 'border-white/20' : 'border-ember/30 opacity-50'}`}>
                    <MutationIcon id={m} size={22} />
                  </div>
                ))}
              </div>
              {summary.synergies.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {summary.synergies.map((s) => <span key={s} className="chip" style={{ color: SYNERGIES[s].color }}>⚭ {SYNERGIES[s].name}</span>)}
                </div>
              )}
            </div>
            <div>
              <div className="label mb-2">Prey consumed</div>
              <ul className="space-y-0.5 text-[11px]">
                {(Object.entries(summary.kills) as [SpeciesId, number][]).sort((a, b) => b[1] - a[1]).map(([sp, n]) => (
                  <li key={sp} className="flex justify-between"><span className="text-white/60">{SPECIES[sp].name}</span><span className="font-display text-white">{n}</span></li>
                ))}
                {summary.totalKills === 0 && <li className="text-white/40">Nothing. Yet.</li>}
              </ul>
            </div>
          </div>
          {discoveries.length > 0 && (
            <div className="mt-3 rounded-lg border border-lume/20 bg-lume/5 px-3 py-2 text-[11px] text-lume-soft">
              New in the Phylogeny Tree: {discoveries.join(', ')}
            </div>
          )}
        </Panel>

        <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row">
          <Btn variant="primary" className="flex-1" onClick={again}>{lastConfig?.dailyKey ? 'Retry daily' : 'Evolve again'}</Btn>
          <Btn className="flex-1" onClick={quit}>Main menu</Btn>
        </div>
        <p className="mt-2 text-[10px] text-white/30">Seed {summary.seedLabel}</p>
      </div>
    </div>
  );
}
