/** Procedural world: terrain heightfield, obstacles, hazards and flora placement. */
import { Noise2D } from './noise';
import { RNG, smoothstep } from './rng';

export type HazardKind = 'acid' | 'vent' | 'spore' | 'bramble';

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  kind: 'rock' | 'crystal';
  rot: number;
  tilt: number;
  hue: number;
}

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  z: number;
  r: number;
  /** Vents: seconds until next state change. */
  timer: number;
  state: 'idle' | 'warning' | 'erupt';
}

export type FloraKind = 'shroom' | 'frond' | 'coral' | 'orb';

export interface Flora {
  kind: FloraKind;
  x: number;
  z: number;
  y: number;
  s: number;
  rot: number;
  hue: number;
}

export const WORLD_RADIUS = 160;
/** Area relative to the original 64-radius arena: scales obstacle, hazard and flora counts. */
const AREA_K = (WORLD_RADIUS / 64) ** 2;
export const PLAY_RADIUS = WORLD_RADIUS - 6;
export const LIQUID_LEVEL = -0.85;

export class World {
  readonly noise: Noise2D;
  readonly detail: Noise2D;
  obstacles: Obstacle[] = [];
  hazards: Hazard[] = [];
  flora: Flora[] = [];
  readonly palette: { low: string; mid: string; high: string; accent: string };

  constructor(seed: number) {
    const rng = new RNG(seed ^ 0x51ed);
    this.noise = new Noise2D(seed);
    this.detail = new Noise2D(seed ^ 0xabcdef);
    const palettes = [
      { low: '#0b3b4a', mid: '#1f5f5a', high: '#5a4a7a', accent: '#5cffc8' },
      { low: '#2a1240', mid: '#3d2a6b', high: '#2f6b6b', accent: '#ff7ad9' },
      { low: '#13304a', mid: '#2b4a3a', high: '#6b5a3a', accent: '#ffd65c' },
      { low: '#1a2244', mid: '#244a5e', high: '#5e3a5a', accent: '#7dfcff' },
    ];
    this.palette = rng.pick(palettes);
    this.generate(rng);
  }

  height(x: number, z: number): number {
    const r = Math.hypot(x, z);
    let h = this.noise.fbm(x * 0.028, z * 0.028, 4) * 2.4;
    h += Math.abs(this.detail.noise(x * 0.07, z * 0.07)) * 0.6;
    h *= 0.35 + 0.65 * smoothstep(4, 16, r); // gentle spawn basin
    h += smoothstep(WORLD_RADIUS - 16, WORLD_RADIUS + 6, r) * 16; // natural rim wall
    return h;
  }

  /** Surface normal approximation (for tilting creatures). */
  slope(x: number, z: number): { dx: number; dz: number } {
    const e = 0.5;
    return {
      dx: (this.height(x + e, z) - this.height(x - e, z)) / (2 * e),
      dz: (this.height(x, z + e) - this.height(x, z - e)) / (2 * e),
    };
  }

  private freeSpot(rng: RNG, minR: number, maxR: number, clearance: number, tries = 40): { x: number; z: number } | null {
    for (let i = 0; i < tries; i++) {
      const a = rng.next() * Math.PI * 2;
      const d = Math.sqrt(rng.range((minR / maxR) ** 2, 1)) * maxR;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      let ok = true;
      for (const o of this.obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + clearance) { ok = false; break; }
      if (ok) for (const hz of this.hazards) if (Math.hypot(hz.x - x, hz.z - z) < hz.r + clearance) { ok = false; break; }
      if (ok) return { x, z };
    }
    return null;
  }

  private generate(rng: RNG) {
    let id = 1;
    // Obstacles
    for (let i = 0; i < 18 * AREA_K; i++) {
      const p = this.freeSpot(rng, 10, PLAY_RADIUS, 3);
      if (!p) continue;
      this.obstacles.push({ ...p, r: rng.range(0.9, 2.6), kind: 'rock', rot: rng.next() * 6.28, tilt: rng.range(-0.25, 0.25), hue: rng.next() });
    }
    for (let i = 0; i < 6 * AREA_K; i++) {
      const p = this.freeSpot(rng, 12, PLAY_RADIUS, 3);
      if (!p) continue;
      this.obstacles.push({ ...p, r: rng.range(0.7, 1.5), kind: 'crystal', rot: rng.next() * 6.28, tilt: rng.range(-0.35, 0.35), hue: rng.next() });
    }
    // Hazards
    const spec: [HazardKind, number, number, number][] = [
      ['acid', 3, 2.2, 4.2],
      ['vent', 4, 1.4, 1.9],
      ['spore', 2, 2.8, 4.0],
      ['bramble', 3, 1.6, 2.6],
    ];
    for (const [kind, n, rmin, rmax] of spec) {
      for (let i = 0; i < n * AREA_K; i++) {
        const r = rng.range(rmin, rmax);
        const p = this.freeSpot(rng, 14, PLAY_RADIUS - 3, r + 2);
        if (!p) continue;
        this.hazards.push({ id: id++, kind, x: p.x, z: p.z, r, timer: rng.range(2, 9), state: 'idle' });
      }
    }
    // Flora (decorative, non-colliding)
    const floraSpec: [FloraKind, number, number, number][] = [
      ['frond', 90, 0.6, 1.6],
      ['shroom', 30, 0.5, 1.4],
      ['coral', 40, 0.5, 1.3],
      ['orb', 12, 0.25, 0.6],
    ];
    for (const [kind, n, smin, smax] of floraSpec) {
      for (let i = 0; i < n * AREA_K; i++) {
        const a = rng.next() * Math.PI * 2;
        const d = Math.sqrt(rng.next()) * (WORLD_RADIUS - 2);
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        if (d < 5) continue;
        // Clustered distribution via noise mask
        const mask = this.detail.noise(x * 0.05 + 10, z * 0.05 - 3);
        if (mask < -0.15 && kind !== 'orb') continue;
        let blocked = false;
        for (const o of this.obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + 0.3) { blocked = true; break; }
        if (!blocked) for (const hz of this.hazards) if (hz.kind !== 'bramble' && Math.hypot(hz.x - x, hz.z - z) < hz.r) { blocked = true; break; }
        if (blocked) continue;
        const y = this.height(x, z);
        if (kind !== 'frond' && y < LIQUID_LEVEL) continue;
        this.flora.push({ kind, x, z, y, s: rng.range(smin, smax), rot: rng.next() * 6.28, hue: rng.next() });
      }
    }
  }

  /** Push a circle out of solid obstacles and keep it inside the arena. Returns true if collided. */
  resolve(p: { x: number; z: number }, radius: number): boolean {
    let hit = false;
    for (const o of this.obstacles) {
      const dx = p.x - o.x;
      const dz = p.z - o.z;
      const min = o.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.001;
        p.x = o.x + (dx / d) * min;
        p.z = o.z + (dz / d) * min;
        hit = true;
      }
    }
    const r = Math.hypot(p.x, p.z);
    if (r > PLAY_RADIUS - radius) {
      const k = (PLAY_RADIUS - radius) / r;
      p.x *= k;
      p.z *= k;
      hit = true;
    }
    return hit;
  }

  randomOpenPoint(rng: RNG, minR: number, maxR: number, avoid?: { x: number; z: number; d: number }): { x: number; z: number } {
    for (let i = 0; i < 30; i++) {
      const p = this.freeSpot(rng, minR, maxR, 1.5, 1);
      if (p && (!avoid || Math.hypot(p.x - avoid.x, p.z - avoid.z) > avoid.d)) return p;
    }
    const a = rng.next() * Math.PI * 2;
    return { x: Math.cos(a) * maxR * 0.8, z: Math.sin(a) * maxR * 0.8 };
  }
}
