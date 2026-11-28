/** Entity data shapes used by the simulation and read directly by the renderer. */
import type { SpeciesDef } from './species';
import type { CreatureLook, MutationId, PlayerStats, SpeciesId } from './types';

export interface Anim {
  t: number;
  speed: number;
  attack: number;
  hurt: number;
  windup: number;
  dash: number;
  happy: number;
  fear: number;
  alpha: number;
  stun: number;
  bury: number;
  bank: number;
}

export const newAnim = (): Anim => ({
  t: Math.random() * 10, speed: 0, attack: 0, hurt: 0, windup: 0, dash: 0, happy: 0, fear: 0, alpha: 1, stun: 0, bury: 0, bank: 0,
});

export type AIState =
  | 'wander' | 'graze' | 'flee' | 'chase' | 'windup' | 'lunge' | 'recover' | 'hidden'
  | 'charge' | 'circle' | 'dive' | 'kite' | 'slam' | 'volley' | 'summon';

export interface Creature {
  id: number;
  species: SpeciesId;
  def: SpeciesDef;
  look: CreatureLook;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  size: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  state: AIState;
  stateTimer: number;
  attackCd: number;
  specialCd: number;
  aware: boolean;
  angry: number;
  poison: number;
  poisonTimer: number;
  slow: number;
  stun: number;
  altitude: number;
  dirX: number;
  dirZ: number;
  wanderX: number;
  wanderZ: number;
  flock: number;
  elite: boolean;
  dead: boolean;
  deathAt?: number;
  eaten?: boolean;
  preyId: number;
  contactCd: number;
  dashHitStamp: number;
  hitFlash: number;
  telegraphId: number;
  pattern: number;
  anim: Anim;
}

export interface Player {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  radius: number;
  hp: number;
  level: number;
  biomass: number;
  parts: MutationId[];
  stats: PlayerStats;
  attackCd: number;
  dashCd: number;
  dashTime: number;
  dashStamp: number;
  dashDirX: number;
  dashDirZ: number;
  abilityCd: number;
  iframes: number;
  poison: number;
  poisonTimer: number;
  injuryCd: number;
  sinceHurt: number;
  pulseCrit: number;
  inInk: boolean;
  alive: boolean;
  visualSize: number;
  partBirth: Partial<Record<MutationId, number>>;
  anim: Anim;
  hazardSlow: number;
}

export type ProjectileKind = 'acid' | 'spit' | 'boss';

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  pierce: boolean;
  poison: number;
  hits: Set<number>;
  color: string;
}

export type PickupKind = 'biomass' | 'nutrient' | 'gene';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  value: number;
  dna: MutationId[];
  color: string;
  life: number;
  age: number;
}

export interface Gib {
  id: number;
  part: MutationId;
  color: string;
  glow: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  spin: number;
  scale: number;
  life: number;
}

export interface Telegraph {
  id: number;
  kind: 'ring' | 'lane' | 'dot';
  x: number;
  z: number;
  r: number;
  angle: number;
  length: number;
  t: number;
  dur: number;
  color: string;
}

export interface InkCloud {
  id: number;
  x: number;
  z: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  id: number;
  x: number;
  z: number;
  maxR: number;
  t: number;
  dur: number;
  color: string;
}

export interface Notice {
  id: number;
  kind: 'injury' | 'mutation' | 'synergy' | 'epoch' | 'weather' | 'boss' | 'achievement' | 'info' | 'discovery';
  title: string;
  sub?: string;
  color: string;
}
