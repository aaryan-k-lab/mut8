/** Three save slots for in-progress descents. A slot is cleared when its creature truly dies. */
import { create } from 'zustand';
import type { RunConfig } from '../game/daily';
import type { MutationId, SpeciesId } from '../game/types';
import { loadJSON, saveJSON } from './storage';

export interface SaveData {
  cfg: RunConfig;
  level: number;
  biomass: number;
  parts: MutationId[];
  epoch: number;
  time: number;
  kills: Partial<Record<SpeciesId, number>>;
  form: string;
  savedAt: number;
}

export const SLOT_COUNT = 3;
const KEY = 'mut8.saves';
type Slots = (SaveData | null)[];

export const useSaves = create<{ slots: Slots; write: (i: number, s: SaveData | null) => void }>((set, get) => ({
  slots: Array(SLOT_COUNT).fill(null),
  write: (i, s) => {
    const slots = [...get().slots];
    slots[i] = s;
    set({ slots });
    void saveJSON(KEY, slots);
  },
}));

void loadJSON<Slots>(KEY).then((s) => {
  if (Array.isArray(s)) useSaves.setState({ slots: Array.from({ length: SLOT_COUNT }, (_, i) => s[i] ?? null) });
});

/** Most recently saved slot, or -1. */
export function latestSlot(slots: Slots) {
  let best = -1;
  slots.forEach((s, i) => { if (s && (best < 0 || s.savedAt > slots[best]!.savedAt)) best = i; });
  return best;
}
