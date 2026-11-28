/** Title screen with a living diorama, run launchers, and navigation to all meta screens. */
import { useEffect, useMemo, useState } from 'react';
import { rankFor } from '../game/achievements';
import { standardConfig } from '../game/daily';
import { STAGES } from '../game/species';
import { MUTATIONS, MUTATION_LIST } from '../game/mutations';
import type { MutationId } from '../game/types';
import { usePlayerLook } from '../render/Entities';
import { MenuScene } from '../render/MenuScene';
import { useMeta } from '../state/meta';
import { useApp, type Screen } from '../state/session';
import { audio } from '../game/audio';
import { latestSlot, SLOT_COUNT, useSaves } from '../state/saves';

function useCyclingParts(): MutationId[] {
  const discovered = useMeta((s) => s.data.mutations);
  const ancestral = useMeta((s) => s.data.custom.ancestral);
  const pool = useMemo(() => (Object.keys(discovered) as MutationId[]).filter((m) => MUTATION_LIST.includes(m)), [discovered]);
  const [parts, setParts] = useState<MutationId[]>(ancestral ? [ancestral] : []);
  useEffect(() => {
    const roll = () => {
      const src = pool.length ? pool : (['flagellum', 'cilia', 'antennae'] as MutationId[]);
      const shuffled = [...src].sort(() => Math.random() - 0.5);
      const used = new Set<string>();
      const out: MutationId[] = [];
      for (const m of shuffled) {
        if (used.has(MUTATIONS[m].slot)) continue;
        used.add(MUTATIONS[m].slot);
        out.push(m);
        if (out.length >= Math.min(4, 1 + Math.floor(src.length / 2))) break;
      }
      setParts(out);
    };
    roll();
    const t = setInterval(roll, 6000);
    return () => clearInterval(t);
  }, [pool]);
  return parts;
}

const NAV: { id: Screen; label: string; desc: string }[] = [
  { id: 'phylogeny', label: 'Phylogeny', desc: 'Your tree of life' },
  { id: 'encyclopedia', label: 'Encyclopedia', desc: 'Every species & mutation' },
  { id: 'customize', label: 'Customize', desc: 'Shape your specimen' },
  { id: 'achievements', label: 'Achievements', desc: 'Milestones reached' },
  { id: 'stats', label: 'Records', desc: 'Your best descents' },
  { id: 'settings', label: 'Settings', desc: 'Graphics & sound' },
];

const DEPTH = ['2 m', '30 m', '800 m', '0 m'];
const NUMERAL = ['I', 'II', 'III', 'IV'];

export function MainMenu() {
  const meta = useMeta((s) => s.data);
  const setScreen = useApp((s) => s.setScreen);
  const startRun = useApp((s) => s.startRun);
  const look = usePlayerLook();
  const parts = useCyclingParts();
  const rank = rankFor(meta.totalGenome);
  const view = document.body.dataset.view ?? 'tab';
  const hasChrome = typeof chrome !== 'undefined' && !!chrome.runtime?.id;
  const found = Object.keys(meta.mutations).length;

  const slots = useSaves((s) => s.slots);
  const writeSlot = useSaves((s) => s.write);
  const last = latestSlot(slots);
  const fresh = (i: number) => {
    const anc = meta.custom.ancestral && meta.mutations[meta.custom.ancestral] && rank.index >= 1 ? meta.custom.ancestral : null;
    startRun(standardConfig(anc), i);
  };
  const openSlot = (i: number) => { const s = slots[i]; if (s) startRun(s.cfg, i, s); else fresh(i); };
  // Enter / big button: continue the latest descent, else start in the first empty slot
  const play = () => openSlot(last >= 0 ? last : Math.max(0, slots.findIndex((s) => !s)));
  const openTab = () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
    window.close();
  };
  const go = (id: Screen) => { audio.play('click'); setScreen(id); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Enter' && !(e.target as HTMLElement).closest?.('button')) { audio.play('click'); play(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="menu-root absolute inset-0 overflow-hidden bg-tide font-serif text-bone">
      <MenuScene look={look} parts={parts} />
      {/* legibility wash in the water's own tone */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-tide-deep/90 via-tide-deep/45 to-transparent sm:w-[70%]" />

      <div className="absolute inset-0 overflow-hidden">
        <div className="mx-auto flex h-full max-w-[1400px] flex-col px-5 py-6 sm:px-12 sm:py-10 short:py-4">
          <header className="reveal flex items-baseline justify-between border-b border-bone/15 pb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-bone-dim" style={{ animationDelay: '0ms' }}>
            <span>Field record · Vol. I</span>
            <span className="hidden sm:inline">Littoral zone · 23°C · visibility fair</span>
          </header>

          <div className="flex min-h-0 flex-1 flex-col justify-center [justify-content:safe_center] gap-10 py-10 short:gap-4 short:py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[560px]">
              <h1 className="reveal font-serif text-[88px] font-black leading-[0.82] tracking-[-0.035em] text-bone sm:text-[132px] short:!text-[72px]" style={{ animationDelay: '80ms' }}>
                <span className="glitch inline-block">Mut</span><span className="glitch inline-block [animation-delay:-1.3s] font-normal italic text-coral">8</span>
              </h1>
              <p className="reveal mt-4 font-serif text-xl italic text-bone/80 sm:text-2xl short:mt-2 short:!text-lg" style={{ animationDelay: '160ms' }}>
                Survival of the weirdest.
              </p>
              <p className="reveal mt-5 max-w-[42ch] font-serif text-[15px] leading-relaxed text-bone/65 short:hidden" style={{ animationDelay: '220ms' }}>
                You begin as a starfish in a tide pool. Eat what you can, wear what you eat, and keep changing until the ocean can no longer hold you.
              </p>

              <button
                onClick={() => { audio.play('click'); play(); }}
                onMouseEnter={() => audio.play('hover')}
                className="reveal group mt-9 short:mt-4 short:py-3 flex w-full max-w-[380px] items-center justify-between bg-coral px-6 py-4 text-left text-tide-deep transition-colors hover:bg-bone"
                style={{ animationDelay: '300ms' }}
              >
                <span>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.24em] opacity-70">Press Enter</span>
                  <span className="block font-serif text-2xl font-semibold">{last >= 0 ? 'Continue the descent' : 'Begin the descent'}</span>
                </span>
                <svg width="28" height="14" viewBox="0 0 28 14" fill="none" stroke="currentColor" strokeWidth="1.6" className="transition-transform group-hover:translate-x-1.5"><path d="M0 7h26M20 1l6 6-6 6" /></svg>
              </button>

              <div className="reveal mt-4 max-w-[380px] font-mono text-[10px] uppercase tracking-[0.18em]" style={{ animationDelay: '340ms' }}>
                {Array.from({ length: SLOT_COUNT }, (_, i) => {
                  const s = slots[i];
                  return (
                    <div key={i} className="flex items-center gap-3 border-t border-bone/10 py-1.5 last:border-b">
                      <span className="w-12 text-bone-dim">Slot {i + 1}</span>
                      <button onClick={() => { audio.play('click'); openSlot(i); }} onMouseEnter={() => audio.play('hover')} className="flex-1 truncate text-left text-bone hover:text-coral">
                        {s ? <><span className="font-serif text-[13px] normal-case italic tracking-normal">{s.form}</span> · Lv {s.level}</> : <span className="text-bone/50">+ New descent</span>}
                      </button>
                      {s && <button onClick={() => { if (confirm(`Erase slot ${i + 1}? This cannot be undone.`)) writeSlot(i, null); }} className="text-bone/40 hover:text-coral" aria-label={`Erase slot ${i + 1}`}>Erase</button>}
                    </div>
                  );
                })}
              </div>

              <nav className="reveal mt-10 max-w-[380px] short:mt-4 short:grid short:max-w-[520px] short:grid-cols-2 short:gap-x-6" style={{ animationDelay: '380ms' }}>
                {NAV.map((n, i) => (
                  <button key={n.id} onClick={() => go(n.id)} onMouseEnter={() => audio.play('hover')}
                    className="group flex w-full items-baseline gap-4 border-t border-bone/10 py-2.5 short:py-1.5 text-left transition-colors last:border-b short:last:border-b-0 hover:text-coral">
                    <span className="w-6 font-mono text-[10px] text-bone-dim group-hover:text-coral">{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-serif text-[17px] transition-transform group-hover:translate-x-1">{n.label}</span>
                    <span className="ml-auto hidden font-serif text-[13px] italic text-bone/40 sm:inline short:!hidden">{n.desc}</span>
                  </button>
                ))}
              </nav>
              {hasChrome && view === 'popup' && (
                <button onClick={openTab} className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-bone-dim underline decoration-bone/30 underline-offset-4 hover:text-bone">
                  Open in a full tab →
                </button>
              )}
            </div>

            <aside className="reveal hidden w-[230px] shrink-0 lg:block" style={{ animationDelay: '460ms' }} aria-label="Stages">
              <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-bone-dim">The journey</div>
              <ol className="relative border-l border-bone/25 pl-5">
                {STAGES.map((st, i) => (
                  <li key={st.name} className="relative pb-5 last:pb-0">
                    <span className={`absolute -left-[21px] top-[9px] h-px ${i === 0 ? 'w-4 bg-coral' : 'w-2.5 bg-bone/40'}`} />
                    <div className="flex items-baseline justify-between">
                      <span className={`font-serif text-[15px] ${i === 0 ? 'text-bone' : 'text-bone/70'}`}><span className="mr-2 font-mono text-[10px] text-bone-dim">{NUMERAL[i]}</span>{st.name}</span>
                      <span className="font-mono text-[10px] text-bone-dim">{DEPTH[i]}</span>
                    </div>
                    <div className="font-serif text-[12px] italic text-bone/45">as {st.form} · from level {st.minLevel}</div>
                  </li>
                ))}
              </ol>
            </aside>
          </div>

          <footer className="reveal flex flex-wrap items-end justify-between gap-4 border-t border-bone/15 pt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-bone-dim" style={{ animationDelay: '540ms' }}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 sm:flex sm:gap-8">
              <div><dt className="opacity-60">Specimen</dt><dd className="font-serif text-[13px] normal-case italic tracking-normal text-bone">Asterias mutabilis</dd></div>
              <div><dt className="opacity-60">Handler</dt><dd className="text-bone">{meta.custom.name}</dd></div>
              <div><dt className="opacity-60">Rank</dt><dd className="text-bone">{rank.name}</dd></div>
              <div><dt className="opacity-60">Catalogued</dt><dd className="text-bone">{found} / {MUTATION_LIST.length}</dd></div>
            </dl>
            <span className="opacity-60">{meta.genome} genome pts</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
