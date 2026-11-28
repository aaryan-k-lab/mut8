/**
 * The Phylogeny Tree: a permanent, recipe-book style record of every discovered mutation and
 * synergy. Undiscovered entries appear as silhouettes with hints.
 */
import { useMemo, useState } from 'react';
import { MUTATIONS, MUTATION_LIST, RARITY_COLOR, SLOT_LABEL } from '../game/mutations';
import { SPECIES, SPECIES_LIST } from '../game/species';
import { SYNERGIES, SYNERGY_LIST } from '../game/synergies';
import { SLOTS, type MutationId, type Slot, type SynergyId } from '../game/types';
import { useMeta } from '../state/meta';
import { MutationIcon } from './MutationIcon';
import { Panel, ScreenShell, Tabs } from './primitives';

const SLOT_COLOR: Record<Slot, string> = {
  head: '#ffb36b', back: '#b77bff', sides: '#ffd27a', tail: '#7dfcff', skin: '#5cffc8', core: '#ff5c7a',
};

function TreeView({ selected, onSelect }: { selected: MutationId | null; onSelect: (m: MutationId) => void }) {
  const known = useMeta((s) => s.data.mutations);
  const knownSyn = useMeta((s) => s.data.synergies);
  const W = 640, H = 640, cx = W / 2, cy = H / 2;
  const layout = useMemo(() => {
    const pos: Partial<Record<MutationId, { x: number; y: number; slot: Slot }>> = {};
    const branches: { slot: Slot; x: number; y: number; a: number }[] = [];
    SLOTS.forEach((slot, si) => {
      const a = (si / SLOTS.length) * Math.PI * 2 - Math.PI / 2;
      const bx = cx + Math.cos(a) * 110, by = cy + Math.sin(a) * 110;
      branches.push({ slot, x: bx, y: by, a });
      const members = MUTATION_LIST.filter((m) => MUTATIONS[m].slot === slot);
      members.forEach((m, i) => {
        const spread = 0.62;
        const off = members.length > 1 ? (i / (members.length - 1) - 0.5) * spread * 2 : 0;
        const r = 230 + (i % 2) * 40;
        pos[m] = { x: cx + Math.cos(a + off) * r, y: cy + Math.sin(a + off) * r, slot };
      });
    });
    return { pos, branches };
  }, [cx, cy]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full">
      <defs>
        <radialGradient id="core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#5cffc8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#5cffc8" stopOpacity="0" />
        </radialGradient>
        <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      {[160, 250, 300].map((r) => <circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke="rgba(92,255,200,0.05)" strokeDasharray="3 6" />)}
      {/* synergy links */}
      {SYNERGY_LIST.map((s) => {
        const [a, b] = SYNERGIES[s].parts;
        const pa = layout.pos[a]!, pb = layout.pos[b]!;
        const found = !!knownSyn[s];
        if (!found && !(known[a] && known[b])) return null;
        const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
        const qx = cx + (mx - cx) * 0.35, qy = cy + (my - cy) * 0.35;
        return (
          <path key={s} d={`M${pa.x},${pa.y} Q${qx},${qy} ${pb.x},${pb.y}`} fill="none"
            stroke={found ? SYNERGIES[s].color : 'rgba(255,255,255,0.15)'} strokeWidth={found ? 1.6 : 1} strokeDasharray={found ? undefined : '4 5'}
            opacity={selected && selected !== a && selected !== b ? 0.12 : found ? 0.75 : 0.5} />
        );
      })}
      {/* branches */}
      {layout.branches.map((b) => {
        const members = MUTATION_LIST.filter((m) => MUTATIONS[m].slot === b.slot);
        return (
          <g key={b.slot}>
            <path d={`M${cx},${cy} L${b.x},${b.y}`} stroke={SLOT_COLOR[b.slot]} strokeOpacity={0.5} strokeWidth={3} />
            {members.map((m) => {
              const p = layout.pos[m]!;
              const qx = b.x + (p.x - b.x) * 0.2 + Math.cos(b.a) * 30, qy = b.y + (p.y - b.y) * 0.2 + Math.sin(b.a) * 30;
              return <path key={m} d={`M${b.x},${b.y} Q${qx},${qy} ${p.x},${p.y}`} fill="none" stroke={SLOT_COLOR[b.slot]} strokeOpacity={known[m] ? 0.55 : 0.12} strokeWidth={known[m] ? 2 : 1.2} />;
            })}
            <circle cx={b.x} cy={b.y} r={20} fill="#060b18" stroke={SLOT_COLOR[b.slot]} strokeWidth={1.5} />
            <text x={b.x} y={b.y + 3} textAnchor="middle" fontSize="8" fill={SLOT_COLOR[b.slot]} fontFamily="Unbounded" letterSpacing="1">{SLOT_LABEL[b.slot].slice(0, 5).toUpperCase()}</text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={48} fill="url(#core)" opacity={0.35}>
        <animate attributeName="r" values="44;52;44" dur="4s" repeatCount="indefinite" />
      </circle>
      <circle cx={cx} cy={cy} r={26} fill="#060b18" stroke="#5cffc8" strokeWidth={2} filter="url(#glow)" />
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize="9" fill="#a6ffe3" fontFamily="Unbounded">PROTO</text>
      {/* mutation nodes */}
      {MUTATION_LIST.map((m) => {
        const p = layout.pos[m]!;
        const k = !!known[m];
        const def = MUTATIONS[m];
        const sel = selected === m;
        return (
          <g key={m} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => onSelect(m)}>
            {sel && <circle r={30} fill="none" stroke={def.color} strokeWidth={1.5} opacity={0.8}><animate attributeName="r" values="26;32;26" dur="1.6s" repeatCount="indefinite" /></circle>}
            <circle r={22} fill={k ? '#0b1426' : '#05080f'} stroke={k ? RARITY_COLOR[def.rarity] : 'rgba(255,255,255,0.15)'} strokeWidth={k ? 2 : 1} style={k ? { filter: `drop-shadow(0 0 6px ${def.color})` } : undefined} />
            <g transform="translate(-14,-14)">
              <MutationIcon id={m} size={28} locked={!k} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function MutationDetail({ id }: { id: MutationId }) {
  const known = useMeta((s) => s.data.mutations);
  const knownSyn = useMeta((s) => s.data.synergies);
  const species = useMeta((s) => s.data.species);
  const def = MUTATIONS[id];
  const k = known[id];
  const sources = SPECIES_LIST.filter((s) => SPECIES[s].dna.includes(id));
  const syns = SYNERGY_LIST.filter((s) => SYNERGIES[s].parts.includes(id));
  return (
    <div className="animate-rise space-y-3" key={id}>
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-black/40" style={k ? { boxShadow: `inset 0 0 24px -8px ${def.color}` } : undefined}>
          <MutationIcon id={id} size={36} locked={!k} />
        </div>
        <div>
          <div className="font-display text-base font-bold text-white">{k ? def.name : '??? Undiscovered'}</div>
          <div className="flex gap-1">
            <span className="chip" style={{ color: RARITY_COLOR[def.rarity] }}>{def.rarity}</span>
            <span className="chip text-white/60">{SLOT_LABEL[def.slot]}</span>
            {k && <span className="chip text-white/50">×{k.count}</span>}
          </div>
        </div>
      </div>
      {k ? (
        <>
          <p className="text-[12px] italic text-white/60">{def.lore}</p>
          <ul className="space-y-1 text-[11px]">
            {def.upsides.map((u) => <li key={u} className="text-white/85"><span className="text-lume">+ </span>{u}</li>)}
            {def.downsides.map((u) => <li key={u} className="text-white/70"><span className="text-ember">− </span>{u}</li>)}
          </ul>
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3 text-[12px] text-white/60">
          <div className="label mb-1">Field note</div>
          {def.hint}
        </div>
      )}
      <div>
        <div className="label mb-1.5">Carried by</div>
        <div className="flex flex-wrap gap-1">
          {sources.map((s) => <span key={s} className="chip text-white/70">{species[s] ? SPECIES[s].name : '??? Unknown species'}</span>)}
        </div>
      </div>
      <div>
        <div className="label mb-1.5">Combinations</div>
        <div className="space-y-1.5">
          {syns.map((s) => {
            const sd = SYNERGIES[s];
            const other = sd.parts[0] === id ? sd.parts[1] : sd.parts[0];
            const found = !!knownSyn[s];
            return (
              <div key={s} className="flex items-center gap-2 rounded-xl border border-white/5 bg-black/25 p-2">
                <MutationIcon id={id} size={20} locked={!k} />
                <span className="text-white/30">+</span>
                <MutationIcon id={other} size={20} locked={!known[other]} />
                <span className="text-white/30">=</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[10px] font-bold" style={{ color: found ? sd.color : 'rgba(255,255,255,0.4)' }}>{found ? sd.name : '??? Hidden synergy'}</div>
                  <div className="truncate text-[10px] text-white/50">{found ? sd.effect : sd.hint}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RecipeBook() {
  const known = useMeta((s) => s.data.mutations);
  const knownSyn = useMeta((s) => s.data.synergies);
  const [sel, setSel] = useState<SynergyId | null>(null);
  return (
    <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
      {SYNERGY_LIST.map((s, i) => {
        const sd = SYNERGIES[s];
        const found = !!knownSyn[s];
        const [a, b] = sd.parts;
        const partial = known[a] || known[b];
        return (
          <button key={s} onClick={() => setSel(sel === s ? null : s)}
            className="glass animate-rise p-3 text-left transition hover:-translate-y-0.5"
            style={{ animationDelay: `${i * 30}ms`, borderColor: found ? sd.color + '55' : undefined, boxShadow: found ? `0 0 24px -12px ${sd.color}` : undefined }}>
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black/30"><MutationIcon id={a} size={24} locked={!known[a] && !found} /></div>
              <span className="font-display text-white/30">+</span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black/30"><MutationIcon id={b} size={24} locked={!known[b] && !found} /></div>
              <span className="font-display text-white/30">→</span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border bg-black/30 font-display text-lg" style={{ borderColor: found ? sd.color : 'rgba(255,255,255,0.1)', color: found ? sd.color : 'rgba(255,255,255,0.2)' }}>⚭</div>
            </div>
            <div className="mt-2 font-display text-[11px] font-bold" style={{ color: found ? sd.color : 'rgba(255,255,255,0.45)' }}>{found ? sd.name : '??? Undiscovered'}</div>
            <div className="mt-0.5 text-[10px] leading-snug text-white/55">{found ? sd.effect : partial ? `Hint: ${sd.hint}` : 'Discover more mutations to reveal a hint.'}</div>
            {sel === s && found && (
              <div className="mt-2 text-[10px] text-white/50">{MUTATIONS[a].name} + {MUTATIONS[b].name}</div>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Phylogeny() {
  const known = useMeta((s) => s.data.mutations);
  const knownSyn = useMeta((s) => s.data.synergies);
  const [tab, setTab] = useState<'tree' | 'recipes'>('tree');
  const [sel, setSel] = useState<MutationId | null>((Object.keys(known)[0] as MutationId) ?? 'flagellum');
  const nm = Object.keys(known).length, ns = Object.keys(knownSyn).length;
  return (
    <ScreenShell title="Phylogeny Tree" subtitle={`${nm}/${MUTATION_LIST.length} mutations · ${ns}/${SYNERGY_LIST.length} synergies recorded across all runs`}
      actions={<div className="w-56"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'tree', label: 'Tree' }, { id: 'recipes', label: 'Combinations', badge: `${ns}` }]} /></div>}>
      {tab === 'tree' ? (
        <div className="flex h-full flex-col gap-3 p-3 md:flex-row sm:p-4">
          <Panel className="relative aspect-square w-full shrink-0 overflow-hidden md:aspect-auto md:h-full md:w-auto md:flex-1">
            <TreeView selected={sel} onSelect={setSel} />
            <div className="absolute bottom-2 left-3 text-[9px] text-white/35">Dashed links: combinations you have the parts for but haven't triggered.</div>
          </Panel>
          <Panel className="scroll-thin w-full overflow-y-auto p-4 md:w-80">
            {sel ? <MutationDetail id={sel} /> : <div className="text-white/50">Select a node.</div>}
          </Panel>
        </div>
      ) : (
        <RecipeBook />
      )}
    </ScreenShell>
  );
}
