/**
 * Leaderboard-ready architecture. The game talks only to `LeaderboardProvider`; the local
 * implementation reads run history, and a remote provider can be dropped in by configuring
 * an endpoint (e.g. a serverless function) without touching UI code.
 */
import { hashString } from '../game/rng';
import { useMeta } from './meta';

export interface LeaderboardEntry {
  name: string;
  score: number;
  epoch: number;
  time: number;
  board: string; // 'all-time' | 'daily:YYYY-MM-DD'
  date: number;
  build: string;
  signature: string;
}

export interface LeaderboardProvider {
  readonly id: string;
  readonly online: boolean;
  submit(entry: Omit<LeaderboardEntry, 'signature' | 'build'>): Promise<void>;
  top(board: string, limit: number): Promise<LeaderboardEntry[]>;
}

export const BUILD = 'mut8-1.0.0';

/** Lightweight integrity tag. A real backend must re-validate server side. */
export function signEntry(e: Omit<LeaderboardEntry, 'signature' | 'build'>): string {
  return hashString(`${BUILD}|${e.name}|${e.score}|${e.epoch}|${Math.floor(e.time)}|${e.board}|${e.date}`).toString(36);
}

class LocalLeaderboard implements LeaderboardProvider {
  readonly id = 'local';
  readonly online = false;
  async submit(): Promise<void> {
    /* local runs are recorded through meta.recordRun */
  }
  async top(board: string, limit: number): Promise<LeaderboardEntry[]> {
    const d = useMeta.getState().data;
    const name = d.custom.name;
    return d.history
      .filter((h) => (board === 'all-time' ? true : board === `daily:${h.daily}`))
      .map((h) => {
        const base = { name, score: h.score, epoch: h.epoch, time: h.time, board, date: h.date };
        return { ...base, build: BUILD, signature: signEntry(base) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}

class RemoteLeaderboard implements LeaderboardProvider {
  readonly id = 'remote';
  readonly online = true;
  constructor(private endpoint: string) {}
  async submit(entry: Omit<LeaderboardEntry, 'signature' | 'build'>): Promise<void> {
    const body: LeaderboardEntry = { ...entry, build: BUILD, signature: signEntry(entry) };
    await fetch(`${this.endpoint}/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  async top(board: string, limit: number): Promise<LeaderboardEntry[]> {
    const res = await fetch(`${this.endpoint}/scores?board=${encodeURIComponent(board)}&limit=${limit}`);
    if (!res.ok) throw new Error('leaderboard unavailable');
    return (await res.json()) as LeaderboardEntry[];
  }
}

/** Set VITE_LEADERBOARD_URL at build time to enable a remote board. */
const endpoint = (import.meta.env.VITE_LEADERBOARD_URL as string | undefined) ?? '';
export const leaderboard: LeaderboardProvider = endpoint ? new RemoteLeaderboard(endpoint) : new LocalLeaderboard();
