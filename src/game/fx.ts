/** Lightweight event bus from the simulation to the renderer (particles, text, shake, flashes). */

export type BurstShape = 'sphere' | 'ring' | 'up' | 'cone' | 'trail';

export interface Burst {
  x: number;
  y: number;
  z: number;
  count: number;
  color: string;
  speed: number;
  life: number;
  size: number;
  shape: BurstShape;
  gravity: number;
  dirX?: number;
  dirZ?: number;
}

export interface FloatText {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  big: boolean;
}

class FxBus {
  bursts: Burst[] = [];
  texts: FloatText[] = [];
  shake = 0;
  flash = 0;
  flashColor = '#ffffff';
  vignettePulse = 0;
  shakeEnabled = true;

  burst(b: Partial<Burst> & { x: number; y: number; z: number }) {
    if (this.bursts.length > 120) return;
    this.bursts.push({
      count: 12, color: '#5cffc8', speed: 3, life: 0.8, size: 0.25, shape: 'sphere', gravity: -2, ...b,
    });
  }
  text(x: number, y: number, z: number, text: string, color = '#ffffff', big = false) {
    if (this.texts.length > 40) this.texts.shift();
    this.texts.push({ x, y, z, text, color, big });
  }
  addShake(amount: number) {
    if (!this.shakeEnabled) return;
    this.shake = Math.min(1.4, this.shake + amount);
  }
  doFlash(color: string, strength = 1) {
    this.flashColor = color;
    this.flash = Math.max(this.flash, strength);
  }
  reset() {
    this.bursts.length = 0;
    this.texts.length = 0;
    this.shake = 0;
    this.flash = 0;
  }
}

export const fx = new FxBus();
