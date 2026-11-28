/** Mutation encyclopedia + bestiary + field guide to hazards and weather. */
import { useState } from 'react';
import { MUTATIONS, MUTATION_LIST, RARITY_COLOR, SLOT_LABEL } from '../game/mutations';
import { SPECIES, SPECIES_LIST } from '../game/species';
import type { MutationId, SpeciesId } from '../game/types';
import { WEATHER, WEATHER_LIST } from '../game/weather';
import { PreviewStage } from '../render/MenuScene';
import { usePlayerLook } from '../render/Entities';
import { useMeta } from '../state/meta';
import { MutationIcon } from './MutationIcon';
import { Panel, ScreenShell, Tabs } from './primitives';

const HAZARDS = [
  { name: 'Acid Pool', icon: '◍', color: '#b6ff3b', text: 'Bubbling digestive acid. 7 damage per second while standing in it. Creatures avoid it, unless chasing you through it.', tip: 'Lure brutes and lurkers through pools. Membrane Sails grant immunity.' },
  { name: 'Thermal Vent', icon: '♨', color: '#ff9a3b', text: 'Erupts periodically for 20 damage and a violent launch. The crater flashes rapidly before an eruption.', tip: 'Eruptions hurt creatures too. Thermal Surge weather makes them far more frequent.' },
  { name: 'Spore Cloud', icon: '❋', color: '#c08aff', text: 'Choking spores slow you by 40% and deal light poison damage.', tip: 'Cilia Fringe ignores the slowdown entirely.' },
  { name: 'Thorn Bramble', icon: '✶', color: '#ff2a5a', text: 'Barbed thickets that slow and lacerate anything inside.', tip: 'Fight at the edge of brambles to keep pursuers tangled.' },
  { name: 'Boulders & Crystals', icon: '⬢', color: '#8fa3c7', text: 'Solid obstacles. Charging brutes that slam into them are stunned and take damage.', tip: 'Stand in front of a rock when a brute lines up its charge, then sidestep.' },
];

function MutationsTab() {
  const known = useMeta((s) => s.data.mutations);
  const [sel, setSel] = useState<MutationId>((Object.keys(known)[0] as MutationId) ?? 'flagellum');
  const look = usePlayerLook();
  const def = MUTATIONS[sel];
  const k = !!known[sel];
  return (
    <div className="flex flex-col gap-3 p-3 md:flex-row sm:p-4">
      <div className="grid flex-1 grid-cols-4 content-start gap-2 sm:grid-cols-5 lg:grid-cols-7">
        {MUTATION_LIST.map((m) => {
          const kn = !!known[m];
          const d = MUTATIONS[m];
          return (
            <button key={m} onClick={() => setSel(m)} title={kn ? d.name : '???'}
              className={`glass flex aspect-square flex-col items-center justify-center gap-1 transition hover:-translate-y-0.5 ${sel === m ? 'ring-2 ring-lume/60' : ''}`}
              style={kn ? { boxShadow: `inset 0 0 20px -10px ${d.color}` } : undefined}>
              <MutationIcon id={m} size={26} locked={!kn} />
              <span className="max-w-full truncate px-1 text-[8px] uppercase tracking-wider text-white/50">{kn ? d.name.split(' ').slice(-1)[0] : '???'}</span>
            </button>
          );
        })}
      </div>
      <Panel className="w-full p-4 md:w-80">
        <div className="relative -mx-4 -mt-4 mb-3 h-44 overflow-hidden rounded-t-2xl bg-gradient-to-b from-abyss-800 to-transparent">
          {k ? <PreviewStage look={look} parts={[sel]} zoom={1.1} /> : <div className="flex h-full items-center justify-center font-display text-5xl text-white/10">?</div>}
        </div>
        <div className="font-display text-base font-bold text-white">{k ? def.name : '??? Undiscovered'}</div>
        <div className="mt-1 flex gap-1">
          <span className="chip" style={{ color: RARITY_COLOR[def.rarity] }}>{def.rarity}</span>
          <span className="chip text-white/60">{SLOT_LABEL[def.slot]}</span>
        </div>
        {k ? (
          <>
            <p className="mt-2 text-[12px] text-white/70">{def.tagline}</p>
            <ul className="mt-2 space-y-1 text-[11px]">
              {def.upsides.map((u) => <li key={u} className="text-white/85"><span className="text-lume">+ </span>{u}</li>)}
              {def.downsides.map((u) => <li key={u} className="text-white/70"><span className="text-ember">− </span>{u}</li>)}
            </ul>
            <p className="mt-3 border-t border-white/5 pt-2 text-[11px] italic text-white/50">{def.lore}</p>
          </>
        ) : (
          <p className="mt-2 text-[12px] text-white/50">Hint: {def.hint}</p>
        )}
      </Panel>
    </div>
  );
}

function SpeciesTab() {
  const seen = useMeta((s) => s.data.species);
  const [sel, setSel] = useState<SpeciesId>('mote');
  const def = SPECIES[sel];
  const k = seen[sel];
  return (
    <div className="flex flex-col gap-3 p-3 md:flex-row sm:p-4">
      <div className="grid flex-1 grid-cols-2 content-start gap-2 sm:grid-cols-4">
        {SPECIES_LIST.map((s) => {
          const kn = !!seen[s];
          const d = SPECIES[s];
          return (
            <button key={s} onClick={() => setSel(s)}
              className={`glass p-3 text-left transition hover:-translate-y-0.5 ${sel === s ? 'ring-2 ring-lume/60' : ''}`}>
              <div className="flex items-center justify-between">
                <span className="h-3 w-3 rounded-full" style={{ background: kn ? d.look.body : '#222', boxShadow: kn ? `0 0 10px ${d.look.glow}` : undefined }} />
                <span className="text-[10px] tracking-widest text-ember">{'●'.repeat(d.threat)}<span className="text-white/10">{'●'.repeat(5 - d.threat)}</span></span>
              </div>
              <div className="mt-2 truncate font-display text-[11px] font-bold text-white">{kn ? d.name : '??? Unknown'}</div>
              <div className="text-[10px] text-white/40">{kn ? `${seen[s]!.kills} consumed` : `Appears from epoch ${d.minEpoch}`}</div>
            </button>
          );
        })}
      </div>
      <Panel className="w-full p-4 md:w-80">
        <div className="relative -mx-4 -mt-4 mb-3 h-44 overflow-hidden rounded-t-2xl bg-gradient-to-b from-abyss-800 to-transparent">
          {k ? <PreviewStage look={def.look} parts={def.look.parts} grow={false} zoom={sel === 'leviathan' ? 0.7 : 1} /> : <div className="flex h-full items-center justify-center font-display text-5xl text-white/10">?</div>}
        </div>
        <div className="font-display text-base font-bold text-white">{k ? def.name : '??? Unknown species'}</div>
        {k ? (
          <>
            <p className="mt-2 text-[12px] text-white/70">{def.description}</p>
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[10px]">
              <div className="rounded-lg bg-white/5 p-1.5"><div className="label !text-[8px]">Vitality</div><div className="font-display text-white">{def.hp}</div></div>
              <div className="rounded-lg bg-white/5 p-1.5"><div className="label !text-[8px]">Damage</div><div className="font-display text-white">{def.damage}</div></div>
              <div className="rounded-lg bg-white/5 p-1.5"><div className="label !text-[8px]">Biomass</div><div className="font-display text-white">{def.biomass}</div></div>
            </div>
            <div className="mt-3 rounded-xl border border-lume/20 bg-lume/5 p-2 text-[11px] text-lume-soft"><span className="label !text-lume">Survival tip · </span>{def.tip}</div>
            <div className="mt-3 label">Genetic material</div>
            <div className="mt-1 flex gap-1.5">{def.dna.map((m) => <MutationIcon key={m} id={m} size={22} locked={!isKnown(m)} />)}</div>
          </>
        ) : (
          <p className="mt-2 text-[12px] text-white/50">Not yet encountered. Survive longer to find it.</p>
        )}
      </Panel>
    </div>
  );
}

function isKnown(m: MutationId) {
  return !!useMeta.getState().data.mutations[m];
}

function FieldGuide() {
  return (
    <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4">
      <div className="space-y-2">
        <div className="label px-1">Hazards</div>
        {HAZARDS.map((h) => (
          <Panel key={h.name} className="p-3">
            <div className="flex items-center gap-2 font-display text-[12px] font-bold" style={{ color: h.color }}><span className="text-lg">{h.icon}</span>{h.name}</div>
            <p className="mt-1 text-[11px] text-white/70">{h.text}</p>
            <p className="mt-1 text-[10px] text-lume-soft/80">{h.tip}</p>
          </Panel>
        ))}
      </div>
      <div className="space-y-2">
        <div className="label px-1">Weather</div>
        {WEATHER_LIST.map((w) => (
          <Panel key={w} className="p-3">
            <div className="flex items-center gap-2 font-display text-[12px] font-bold text-white"><span className="text-lg">{WEATHER[w].icon}</span>{WEATHER[w].name}</div>
            <p className="mt-1 text-[11px] italic text-white/60">{WEATHER[w].description}</p>
            <p className="mt-1 text-[11px] text-white/80">{WEATHER[w].effect}</p>
          </Panel>
        ))}
        <Panel className="p-3">
          <div className="font-display text-[12px] font-bold text-ember-soft">Critical Injuries</div>
          <p className="mt-1 text-[11px] text-white/70">A single hit of 20%+ of your max vitality, or dropping below 30% vitality, severs a random mutation. Its abilities and any synergies it enabled are lost. Injuries have a 12s cooldown.</p>
        </Panel>
        <Panel className="p-3">
          <div className="font-display text-[12px] font-bold text-lume">Engulfing</div>
          <p className="mt-1 text-[11px] text-white/70">Anything less than ~2/3 your size is absorbed whole on contact, worth 20% extra biomass. Growing bigger turns hunters into prey.</p>
        </Panel>
      </div>
    </div>
  );
}

export function Encyclopedia() {
  const [tab, setTab] = useState<'mutations' | 'species' | 'guide'>('mutations');
  return (
    <ScreenShell title="Encyclopedia" subtitle="Everything your lineage has learned about this world"
      actions={<div className="w-64"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'mutations', label: 'Mutations' }, { id: 'species', label: 'Species' }, { id: 'guide', label: 'Field guide' }]} /></div>}>
      {tab === 'mutations' && <MutationsTab />}
      {tab === 'species' && <SpeciesTab />}
      {tab === 'guide' && <FieldGuide />}
    </ScreenShell>
  );
}
