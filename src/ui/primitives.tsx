/** Reusable UI building blocks with the bioluminescent glass aesthetic. */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { audio } from '../game/audio';
import { useApp } from '../state/session';

export function Btn({ variant = 'default', className = '', children, onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'danger' }) {
  return (
    <button
      {...rest}
      className={`btn ${variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : ''} ${className}`}
      onMouseEnter={() => audio.play('hover')}
      onClick={(e) => {
        audio.play('click');
        onClick?.(e);
      }}
    >
      {children}
    </button>
  );
}

export function Panel({ className = '', children, strong = false }: { className?: string; children: ReactNode; strong?: boolean }) {
  return <div className={`${strong ? 'glass-strong' : 'glass'} glass-sheen ${className}`}>{children}</div>;
}

export function Bar({ value, max, color, trail = true, height = 8, className = '', glow = true }: { value: number; max: number; color: string; trail?: boolean; height?: number; className?: string; glow?: boolean }) {
  const pct = Math.max(0, Math.min(1, value / Math.max(1, max))) * 100;
  return (
    <div className={`relative overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10 ${className}`} style={{ height }}>
      {trail && <div className="absolute inset-y-0 left-0 rounded-full bg-white/40 transition-[width] duration-700 ease-out" style={{ width: `${pct}%`, transitionDelay: '120ms' }} />}
      <div
        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-150 ease-out"
        style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: glow ? `0 0 12px ${color}` : undefined }}
      />
      <div className="bar-shine absolute inset-0 rounded-full opacity-40" />
    </div>
  );
}

export function ScreenShell({ title, subtitle, children, actions }: { title: string; subtitle?: string; children: ReactNode; actions?: ReactNode }) {
  const setScreen = useApp((s) => s.setScreen);
  return (
    <div className="bg-abyss-gradient noise absolute inset-0 flex flex-col overflow-hidden">
      <header className="relative z-10 flex items-center gap-3 border-b border-white/5 px-4 py-3 sm:px-6">
        <button
          className="group flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-lume-soft transition hover:border-lume/50 hover:bg-lume/10"
          onClick={() => setScreen('menu')}
          onMouseEnter={() => audio.play('hover')}
          aria-label="Back to menu"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 3L5 8l5 5" /></svg>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="title-glow truncate font-display text-base font-bold tracking-wide text-white sm:text-lg">{title}</h1>
          {subtitle && <p className="truncate text-[11px] text-lume-soft/60">{subtitle}</p>}
        </div>
        {actions}
      </header>
      <main className="scroll-thin relative z-10 min-h-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}

export function Stat({ label, value, accent = '#5cffc8' }: { label: string; value: ReactNode; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
      <div className="label">{label}</div>
      <div className="mt-0.5 font-display text-sm font-semibold" style={{ color: accent }}>{value}</div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; badge?: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => { audio.play('click'); onChange(t.id); }}
          onMouseEnter={() => audio.play('hover')}
          className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 font-display text-[10px] font-semibold uppercase tracking-widest transition ${
            value === t.id ? 'bg-lume/15 text-white shadow-[0_0_18px_-6px_rgba(92,255,200,0.8)] ring-1 ring-lume/40' : 'text-lume-soft/60 hover:text-white'
          }`}
        >
          {t.label}
          {t.badge && <span className="ml-1.5 text-lume/80">{t.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${ss.toString().padStart(2, '0')}`;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <span className="kbd">{children}</span>;
}

/** Enter/exit browser fullscreen on the whole page (keeps HUD overlays visible). */
export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}
