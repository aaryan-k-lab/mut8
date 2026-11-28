/** In-game heads-up display. Reads the throttled HUD snapshot plus direct sim reads for the minimap. */
import { useEffect, useRef, useState } from 'react';
import { fx } from '../game/fx';
import { MUTATIONS, SLOT_LABEL } from '../game/mutations';
import { SPECIES, SPECIES_ICON } from '../game/species';
import { SYNERGIES } from '../game/synergies';
import { SLOTS, type AbilityId, type SpeciesId } from '../game/types';
import { PLAY_RADIUS } from '../game/world';
import { registerTextLayer } from '../render/Effects';
import { getGame, useApp } from '../state/session';
import { MutationIcon } from './MutationIcon';
import { Bar, Kbd, toggleFullscreen } from './primitives';

const ABILITY_META: Record<AbilityId, { name: string; color: string; icon: 'bioluminescence' | 'acid_gland' | 'ink_sac' }> = {
  pulse: { name: 'Pulse', color: '#5cffc8', icon: 'bioluminescence' },
  acid: { name: 'Acid', color: '#b6ff3b', icon: 'acid_gland' },
  ink: { name: 'Ink', color: '#9a7aff', icon: 'ink_sac' },
};

type Verdict = 'eat' | 'fight' | 'danger';
const VERDICT: Record<Verdict, { label: string; color: string }> = {
  eat: { label: 'Eat', color: '#7dff9a' },
  fight: { label: 'Fight', color: '#ffd65c' },
  danger: { label: 'Danger', color: '#ff4f5c' },
};

/** Side banner: every species nearby, with a logo, its name, and whether you can eat it, fight it, or should flee. */
function NearbyBanner({ compact }: { compact: boolean }) {
  const [rows, setRows] = useState<{ id: SpeciesId; n: number; v: Verdict }[]>([]);
  useEffect(() => {
    const iv = setInterval(() => {
      const g = getGame();
      if (!g) return;
      const p = g.player;
      const map = new Map<SpeciesId, { id: SpeciesId; n: number; v: Verdict }>();
      for (const c of g.creatures) {
        if (c.dead || c.state === 'hidden' || Math.hypot(c.x - p.x, c.z - p.z) > 30) continue;
        // same rules as the ground rings in Entities.tsx
        const v: Verdict = c.species !== 'leviathan' && c.size < p.visualSize * 0.68 ? 'eat'
          : c.species === 'leviathan' || (c.damage > 0 && c.size >= p.visualSize * 0.9) ? 'danger' : 'fight';
        const r = map.get(c.species);
        if (r) r.n++; else map.set(c.species, { id: c.species, n: 1, v });
      }
      const order = { eat: 0, fight: 1, danger: 2 };
      setRows([...map.values()].sort((a, b) => order[a.v] - order[b.v]));
    }, 400);
    return () => clearInterval(iv);
  }, []);
  if (!rows.length) return null;
  return (
    <div className="absolute left-2 top-[150px] flex max-h-[calc(100vh-260px)] flex-col gap-1 overflow-hidden sm:left-4 sm:top-[170px]">
      {!compact && <div className="label !text-[10px] pl-1">Nearby</div>}
      {rows.map((r) => {
        const V = VERDICT[r.v];
        const d = SPECIES[r.id];
        return (
          <div key={r.id} className="glass notice-in flex items-center gap-2 rounded-xl py-1 pl-1 pr-2.5" style={{ borderLeft: `3px solid ${V.color}` }} title={`${d.name}: ${d.description}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[18px]" style={{ background: `radial-gradient(circle, ${d.look.body}55, ${d.look.body}11)` }}>{SPECIES_ICON[r.id]}</div>
            {!compact && (
              <div className="min-w-0 leading-tight">
                <div className="truncate font-display text-[12px] font-semibold text-white">{d.name}{r.n > 1 && <span className="text-white/40"> ×{r.n}</span>}</div>
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: V.color }}>{V.label}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function FullscreenButton() {
  const [fs, setFs] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  return (
    <button className="glass flex h-8 w-8 items-center justify-center rounded-lg text-white/70 transition hover:text-white" onClick={toggleFullscreen} aria-label={fs ? 'Exit fullscreen' : 'Fullscreen'} title={fs ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {fs ? <path d="M5 1v4H1M9 1v4h4M5 13V9H1M9 13V9h4" /> : <path d="M1 5V1h4M13 5V1H9M1 9v4h4M13 9v4H9" />}
      </svg>
    </button>
  );
}

function Minimap({ size }: { size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 80) return;
      last = t;
      const g = getGame();
      const cv = ref.current;
      if (!g || !cv) return;
      const ctx = cv.getContext('2d')!;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== size * dpr) { cv.width = size * dpr; cv.height = size * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const R = size / 2;
      const range = 34;
      const k = R / range;
      const p = g.player;
      const cy = Math.cos(g.camYaw), sy = Math.sin(g.camYaw);
      const proj = (x: number, z: number) => {
        const dx = x - p.x, dz = z - p.z;
        return [R + (dx * cy - dz * sy) * k, R + (dx * sy + dz * cy) * k] as const;
      };
      ctx.save();
      ctx.beginPath();
      ctx.arc(R, R, R - 1, 0, Math.PI * 2);
      ctx.clip();
      const bg = ctx.createRadialGradient(R, R, 0, R, R, R);
      bg.addColorStop(0, 'rgba(18,40,60,0.85)');
      bg.addColorStop(1, 'rgba(4,10,20,0.9)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
      // arena edge
      const [ox, oy] = proj(0, 0);
      ctx.strokeStyle = 'rgba(255,92,122,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, PLAY_RADIUS * k, 0, Math.PI * 2);
      ctx.stroke();
      // grid rings
      ctx.strokeStyle = 'rgba(92,255,200,0.08)';
      ctx.lineWidth = 1;
      for (const r of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(R, R, R * r, 0, Math.PI * 2); ctx.stroke(); }
      // hazards
      for (const h of g.world.hazards) {
        const [x, y] = proj(h.x, h.z);
        if (x < -10 || y < -10 || x > size + 10 || y > size + 10) continue;
        ctx.fillStyle = h.kind === 'acid' ? 'rgba(160,255,60,0.35)' : h.kind === 'vent' ? (h.state !== 'idle' ? 'rgba(255,140,40,0.9)' : 'rgba(255,120,40,0.35)') : h.kind === 'spore' ? 'rgba(180,120,255,0.3)' : 'rgba(255,60,100,0.3)';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, h.r * k), 0, Math.PI * 2);
        ctx.fill();
      }
      for (const o of g.world.obstacles) {
        const [x, y] = proj(o.x, o.z);
        if (x < -6 || y < -6 || x > size + 6 || y > size + 6) continue;
        ctx.fillStyle = 'rgba(200,210,230,0.18)';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.5, o.r * k), 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pk of g.pickups) {
        const [x, y] = proj(pk.x, pk.z);
        ctx.fillStyle = pk.kind === 'gene' ? '#ffd65c' : 'rgba(158,255,168,0.7)';
        ctx.fillRect(x - (pk.kind === 'gene' ? 2.5 : 1), y - (pk.kind === 'gene' ? 2.5 : 1), pk.kind === 'gene' ? 5 : 2, pk.kind === 'gene' ? 5 : 2);
      }
      for (const c of g.creatures) {
        const [x, y] = proj(c.x, c.z);
        if (x < -4 || y < -4 || x > size + 4 || y > size + 4) continue;
        if (c.state === 'hidden') continue;
        const small = c.size < p.visualSize * 0.68;
        const col = c.species === 'leviathan' ? '#ff2a4a' : small ? '#7dfcff' : c.def.threat >= 3 ? '#ff5c7a' : c.def.threat === 2 ? '#ffb36b' : '#e6e0c0';
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = c.aware ? 6 : 0;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.6, Math.min(6, c.size * k * 1.4)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      // view cone
      ctx.fillStyle = 'rgba(92,255,200,0.08)';
      ctx.beginPath();
      ctx.moveTo(R, R);
      ctx.arc(R, R, R, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // player arrow (facing relative to camera)
      ctx.save();
      ctx.translate(R, R);
      ctx.rotate(Math.PI - (p.facing - g.camYaw));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#5cffc8';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 4);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);
  return (
    <div className="glass relative overflow-hidden rounded-full p-0.5" style={{ width: size + 6, height: size + 6 }}>
      <canvas ref={ref} style={{ width: size, height: size }} className="rounded-full" />
      <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-lume/20" />
    </div>
  );
}

function FlashOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  const lowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let lastT = performance.now();
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (t - lastT) / 1000);
      lastT = t;
      if (ref.current) {
        ref.current.style.opacity = String(Math.min(0.75, fx.flash * 0.55));
        ref.current.style.background = `radial-gradient(ellipse at center, transparent 30%, ${fx.flashColor} 120%)`;
      }
      fx.flash = Math.max(0, fx.flash - dt * 2.4);
      const g = getGame();
      if (lowRef.current && g) {
        const frac = g.player.hp / g.player.stats.maxHp;
        const low = g.player.alive && frac < 0.3 ? (0.3 - frac) / 0.3 : 0;
        const pulse = 0.75 + Math.sin(t * 0.008) * 0.25;
        lowRef.current.style.opacity = String(low * pulse * 0.9);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
      <div ref={lowRef} className="pointer-events-none absolute inset-0" style={{ opacity: 0, background: 'radial-gradient(ellipse at center, transparent 45%, rgba(255,20,60,0.55) 110%)' }} />
      <div ref={ref} className="pointer-events-none absolute inset-0" style={{ opacity: 0 }} />
    </>
  );
}

const SIDE_KINDS = new Set(['weather', 'epoch', 'info', 'discovery']);
const SIDE_ICON: Record<string, string> = { weather: '🌦️', epoch: '🌊', info: 'ℹ️', discovery: '🧬' };

function Notices() {
  const all = useApp((s) => s.notices);
  const side = all.filter((n) => SIDE_KINDS.has(n.kind));
  const notices = all.filter((n) => !SIDE_KINDS.has(n.kind));
  return (
    <>
    <div className="pointer-events-none absolute left-1/2 top-[160px] z-20 min-[560px]:top-[86px] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col items-center gap-2 sm:top-[96px]">
      {notices.map((n) => (
        <div key={n.id} className="notice-in glass w-full overflow-hidden px-4 py-2.5 text-center" style={{ borderColor: n.color + '55', boxShadow: `0 0 30px -10px ${n.color}` }}>
          <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${n.color}, transparent)` }} />
          <div className="font-display text-[13px] font-bold uppercase tracking-[0.12em]" style={{ color: n.color, textShadow: `0 0 14px ${n.color}88` }}>
            {n.title}
          </div>
          {n.sub && <div className="mt-0.5 text-[11px] leading-snug text-white/75">{n.sub}</div>}
        </div>
      ))}
    </div>
    <div className="pointer-events-none fixed left-0 top-[200px] z-30 flex w-[min(85vw,360px)] items-start flex-col gap-2 sm:top-[200px]">
      {side.map((n) => (
        <div key={n.id} className="banner-in relative flex items-center gap-3 py-2 pl-3 pr-6 text-left"
          style={{ background: `linear-gradient(90deg, ${n.color}40, rgba(8,12,20,0.85) 30%)`, borderLeft: `4px solid ${n.color}`, clipPath: 'polygon(0 0, 100% 0, calc(100% - 16px) 50%, 100% 100%, 0 100%)', boxShadow: `0 0 24px -10px ${n.color}` }}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl" style={{ background: n.color + '30', border: `1px solid ${n.color}88` }}>{SIDE_ICON[n.kind] ?? '•'}</div>
          <div className="min-w-0">
            <div className="font-display text-[13px] font-bold uppercase tracking-[0.1em]" style={{ color: n.color }}>{n.title}</div>
            {n.sub && <div className="text-[11px] leading-snug text-white/75">{n.sub}</div>}
          </div>
        </div>
      ))}
    </div>
    </>
  );
}

function CooldownButton({ label, keyLabel, ready, color, icon, disabled }: { label: string; keyLabel: string; ready: number; color: string; icon: JSX.Element; disabled?: boolean }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const isReady = ready >= 0.999 && !disabled;
  return (
    <div className={`flex flex-col items-center gap-1 ${disabled ? 'opacity-30' : ''}`}>
      <div className="relative h-14 w-14">
        <svg viewBox="0 0 56 56" className="absolute inset-0">
          <circle cx="28" cy="28" r={r + 3} fill="rgba(6,11,24,0.75)" stroke="rgba(255,255,255,0.08)" />
          <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, ready)))} transform="rotate(-90 28 28)"
            style={{ filter: isReady ? `drop-shadow(0 0 6px ${color})` : undefined, transition: 'stroke-dashoffset 120ms linear' }} />
        </svg>
        <div className={`absolute inset-0 flex items-center justify-center transition-transform ${isReady ? 'scale-100' : 'scale-90 opacity-60'}`}>{icon}</div>
        <span className="kbd absolute -bottom-1 -right-1 !min-w-0 !px-1 !text-[9px]">{keyLabel}</span>
      </div>
      <span className="font-display text-[9px] uppercase tracking-widest text-white/60">{label}</span>
    </div>
  );
}

function ThreatRing() {
  const hud = useApp((s) => s.hud);
  if (!hud || !hud.sense || !hud.threats.length) return null;
  const cy = Math.cos(hud.camYaw), sy = Math.sin(hud.camYaw);
  return (
    <div className="pointer-events-none absolute inset-0">
      {hud.threats.map((t, i) => {
        const dx = Math.sin(t.angle), dz = Math.cos(t.angle);
        const sx = dx * cy - dz * sy;
        const syy = dx * sy + dz * cy;
        const a = Math.atan2(sx, -syy);
        return (
          <div key={i} className="absolute left-1/2 top-1/2" style={{ transform: `rotate(${a}rad) translateY(calc(-1 * min(38vh, 38vw)))` }}>
            <div className="h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[16px] border-x-transparent animate-pulseGlow"
              style={{ borderBottomColor: t.level > 0.7 ? '#ff2a4a' : t.level > 0.45 ? '#ff8a5c' : '#ffd65c', filter: 'drop-shadow(0 0 6px #ff2a4a)' }} />
          </div>
        );
      })}
    </div>
  );
}

export function HUD() {
  const hud = useApp((s) => s.hud);
  const setPaused = useApp((s) => s.setPaused);
  const textRef = useRef<HTMLDivElement>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [narrow, setNarrow] = useState(window.innerWidth < 560);

  useEffect(() => {
    registerTextLayer(textRef.current);
    const t = setTimeout(() => setShowHelp(false), 22000);
    const onResize = () => setNarrow(window.innerWidth < 560);
    window.addEventListener('resize', onResize);
    return () => {
      registerTextLayer(null);
      clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        const st = useApp.getState();
        if (st.choice || st.summary) return;
        setPaused(!st.paused);
      }
      if (e.code === 'KeyH') setShowHelp((v) => !v);
      if (e.code === 'KeyF') toggleFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPaused]);

  const hp = hud?.hp ?? 0;
  const maxHp = hud?.maxHp ?? 1;
  const frac = hp / maxHp;
  const hpColor = frac < 0.3 ? '#ff5c7a' : frac < 0.6 ? '#ffd65c' : '#5cffc8';
  const ability = hud?.ability ? ABILITY_META[hud.ability] : null;

  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      <FlashOverlay />
      <div ref={textRef} className="absolute inset-0 overflow-hidden" />
      <ThreatRing />
      {hud && (
        <>
          {/* Vitals */}
          <div className="absolute left-2 top-2 w-[min(70vw,380px)] sm:left-4 sm:top-4">
            <div className="glass glass-sheen p-3.5 sm:p-4">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-lume/40 bg-lume/10 font-display text-lg font-bold text-white shadow-[0_0_18px_-4px_rgba(92,255,200,0.8)]">
                  {hud.level}
                  <svg className="absolute inset-0 -rotate-90" viewBox="0 0 40 40">
                    <circle cx="20" cy="20" r="18" fill="none" stroke="#b77bff" strokeWidth="2" strokeLinecap="round" strokeDasharray={113} strokeDashoffset={113 * (1 - Math.min(1, hud.biomass / hud.needed))} style={{ transition: 'stroke-dashoffset .3s', filter: 'drop-shadow(0 0 3px #b77bff)' }} />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between">
                    <span className="label !text-[12px]">Vitality</span>
                    <span className="font-display text-[15px] font-semibold tabular-nums" style={{ color: hpColor }}>{Math.ceil(hp)}<span className="text-white/40">/{maxHp}</span></span>
                  </div>
                  <div className={frac < 0.3 ? 'hp-critical rounded-full' : ''}>
                    <Bar value={hp} max={maxHp} color={hpColor} height={14} />
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between">
                    <span className="label !text-[12px]">Evolution</span>
                    <span className="font-display text-[13px] tabular-nums text-plasm-soft">{Math.floor(hud.biomass)}/{hud.needed}</span>
                  </div>
                  <Bar value={hud.biomass} max={hud.needed} color="#b77bff" height={9} trail={false} />
                </div>
              </div>
              {(hud.poisoned || hud.acidRain || hud.inInk) && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {hud.poisoned && <span className="chip border-pollen/40 text-[#c6ff5c]">☣ Poisoned</span>}
                  {hud.acidRain && <span className="chip border-[#c6ff8a]/40 text-[#c6ff8a]">☂ Corroding</span>}
                  {hud.inInk && <span className="chip border-plasm/40 text-plasm-soft">◌ Hidden</span>}
                </div>
              )}
            </div>
          </div>

          <NearbyBanner compact={narrow} />

          {/* Boss bar */}
          {hud.boss && (
            <div className={`absolute left-1/2 w-[min(80vw,420px)] -translate-x-1/2 ${narrow ? 'top-[150px]' : 'top-[84px]'}`}>
              <div className="mb-0.5 text-center font-display text-[10px] font-bold uppercase tracking-[0.3em] text-ember" style={{ textShadow: '0 0 12px #ff5c7a' }}>Orca</div>
              <Bar value={hud.boss.hp} max={hud.boss.max} color="#ff5c7a" height={8} />
            </div>
          )}

          {/* Minimap + pause */}
          <div className="pointer-events-auto absolute right-2 top-2 flex flex-col items-end gap-2 sm:right-3 sm:top-3">
            <div className="glass glass-sheen px-4 py-2 text-right" style={{ borderColor: hud.form.color + '66', boxShadow: `0 0 24px -10px ${hud.form.color}` }}>
              <div className="label !text-[10px]">Classification</div>
              <div key={hud.form.name} className="notice-in font-display text-lg font-bold" style={{ color: hud.form.color, textShadow: `0 0 12px ${hud.form.color}88` }}>{hud.form.name}</div>
              <div className="text-[11px] text-white/60">{hud.form.desc}</div>
            </div>
            <Minimap size={narrow ? 110 : 170} />
            <div className="flex gap-2">
            <FullscreenButton />
            <button
              className="glass flex h-8 w-8 items-center justify-center rounded-lg text-white/70 transition hover:text-white"
              onClick={() => setPaused(true)}
              aria-label="Pause"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1" width="3" height="10" rx="1" /><rect x="7" y="1" width="3" height="10" rx="1" /></svg>
            </button>
            </div>
          </div>

          {/* Mutation slots */}
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-3">
            {hud.synergies.length > 99 && (
              <div className="flex max-w-[92vw] flex-wrap justify-center gap-1">
                {hud.synergies.map((s) => (
                  <span key={s} className="chip notice-in" style={{ color: SYNERGIES[s].color, borderColor: SYNERGIES[s].color + '66', boxShadow: `0 0 12px -4px ${SYNERGIES[s].color}` }}>
                    ⚭ {SYNERGIES[s].name}
                  </span>
                ))}
              </div>
            )}
            <div className="glass flex gap-1 p-1.5 sm:gap-1.5">
              {SLOTS.map((slot) => {
                const id = hud.parts.find((m) => MUTATIONS[m].slot === slot);
                const def = id ? MUTATIONS[id] : null;
                return (
                  <div key={slot} title={def ? `${def.name}: ${def.tagline}` : `${SLOT_LABEL[slot]} (empty)`}
                    className="group pointer-events-auto relative flex h-10 w-10 items-center justify-center rounded-xl border transition sm:h-11 sm:w-11"
                    style={{ borderColor: def ? def.color + '66' : 'rgba(255,255,255,0.07)', background: def ? `radial-gradient(circle at 50% 40%, ${def.color}26, transparent 70%)` : 'rgba(0,0,0,0.25)', boxShadow: def ? `0 0 14px -6px ${def.color}` : undefined }}>
                    {id ? <MutationIcon id={id} size={narrow ? 22 : 26} /> : <span className="font-display text-[8px] uppercase tracking-wider text-white/20">{SLOT_LABEL[slot].slice(0, 4)}</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Abilities */}
          <div className={`absolute right-2 flex gap-2 sm:right-3 ${narrow ? 'bottom-[70px] flex-col' : 'bottom-2 sm:bottom-3'}`}>
            {!narrow && (
              <CooldownButton label="Bite" keyLabel="LMB" ready={1} color="#ffffff"
                icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"><path d="M4 9l3 3 3-3 2 3 2-3 3 3 3-3M4 15l3-3M20 15l-3-3" /></svg>} />
            )}
            <CooldownButton label="Dash" keyLabel="SPC" ready={hud.dashReady} color="#7dfcff"
              icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7dfcff" strokeWidth="2" strokeLinecap="round"><path d="M4 12h10M10 7l5 5-5 5M17 6v12" /></svg>} />
            <CooldownButton label={ability?.name ?? 'Ability'} keyLabel="Q" ready={hud.abilityReady} color={ability?.color ?? '#666'} disabled={!ability}
              icon={ability ? <MutationIcon id={ability.icon} size={24} /> : <span className="text-white/30">—</span>} />
          </div>

          {/* Controls help */}
          {showHelp && !narrow && (
            <div className="notice-in absolute bottom-3 left-3 max-w-[260px] rounded-xl border border-white/10 bg-black/40 p-2.5 text-[10px] leading-relaxed text-white/70 backdrop-blur">
              <div className="mb-1 label">Controls · <Kbd>H</Kbd> toggle</div>
              <div><Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd> move · drag / click to look</div>
              <div><Kbd>LMB</Kbd>/<Kbd>E</Kbd> bite · <Kbd>Space</Kbd> dash · <Kbd>Q</Kbd> ability</div>
              <div><Kbd>Wheel</Kbd> zoom · <Kbd>Z</Kbd>/<Kbd>C</Kbd> rotate · <Kbd>F</Kbd> fullscreen · <Kbd>Esc</Kbd> pause</div>
            </div>
          )}
        </>
      )}
      <Notices />
    </div>
  );
}
