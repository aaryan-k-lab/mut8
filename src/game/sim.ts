/**
 * The authoritative game simulation. Plain TypeScript, no React: the renderer reads entity
 * objects directly each frame and the UI polls a snapshot at a low rate.
 */
import { audio } from './audio';
import type { RunConfig } from './daily';
import type {
  AIState, Creature, Gib, InkCloud, Notice, Pickup, Player, Projectile, ProjectileKind, Shockwave, Telegraph,
} from './entities';
import { newAnim } from './entities';
import { fx } from './fx';
import { input } from './input';
import { MUTATIONS, MUTATION_LIST, RARITY_WEIGHT } from './mutations';
import { RNG, angleDiff, clamp, damp } from './rng';
import { formFor, STAGES, stageFor, SPECIES, SPECIES_LIST } from './species';
import { biomassForLevel, computeStats, SIZE_SCALE } from './stats';
import { SYNERGIES } from './synergies';
import type { Flag, MutationId, Rarity, SpeciesId, SynergyId, WeatherId } from './types';
import { WEATHER, WEATHER_LIST } from './weather';
import { PLAY_RADIUS, World } from './world';

export const EPOCH_LENGTH = 80;

export interface ChoiceOption {
  id: MutationId;
  replaces: MutationId | null;
  isNew: boolean;
}

export interface RunSummary {
  score: number;
  genome: number;
  time: number;
  epoch: number;
  level: number;
  kills: Partial<Record<SpeciesId, number>>;
  totalKills: number;
  engulfs: number;
  biomass: number;
  damageDealt: number;
  damageTaken: number;
  mutationsGained: number;
  mutationsLost: number;
  injuries: number;
  synergies: SynergyId[];
  finalParts: MutationId[];
  partsEver: MutationId[];
  crits: number;
  apexKills: number;
  weathers: WeatherId[];
  killer: string;
  seedLabel: string;
  dailyKey: string | null;
  scoreBreakdown: { label: string; value: number }[];
  modifiers: string[];
}

export interface GameListener {
  notice(n: Notice): void;
  discoverMutation(id: MutationId): void;
  discoverSynergy(id: SynergyId): void;
  seeSpecies(id: SpeciesId): void;
  choice(options: ChoiceOption[], reason: 'level' | 'gene'): void;
  death(summary: RunSummary): void;
  progress(event: 'epoch' | 'weather' | 'level' | 'time', value: number): void;
}

const ATTACKERS = new Set<SpeciesId>(['skitter', 'spitter', 'glider', 'lurker', 'brute', 'leviathan']);

export const DISSECT_MS = 2600;

export class Game {
  readonly cfg: RunConfig;
  readonly world: World;
  private rng: RNG;
  private listener: GameListener;

  player: Player;
  creatures: Creature[] = [];
  projectiles: Projectile[] = [];
  pickups: Pickup[] = [];
  gibs: Gib[] = [];
  telegraphs: Telegraph[] = [];
  clouds: InkCloud[] = [];
  shockwaves: Shockwave[] = [];

  versions = { creatures: 0, projectiles: 0, pickups: 0, gibs: 0, telegraphs: 0, clouds: 0, shockwaves: 0, parts: 0 };

  time = 0;
  surfaced = false;
  stage = 0;
  devolveAt = -99;
  evolveAt = -99;
  form = formFor(0, []);
  /** Exploded-view breakdown shown after a new mutation (real-time ms, world frozen meanwhile). */
  dissect: { t0: number; part: MutationId; evolved: string | null } | null = null;
  epoch = 1;
  epochTimer = 0;
  weather: WeatherId = 'clear';
  prevWeather: WeatherId = 'clear';
  weatherBlend = 1;
  weatherTimer = 50;
  camYaw = 0;
  phase: 'playing' | 'choosing' | 'dead' = 'playing';
  hitstop = 0;
  timeScale = 1;
  private slowmo = 0;
  private nextId = 1;
  private pendingChoices: ('level' | 'gene')[] = [];
  private dna: Partial<Record<MutationId, number>> = {};
  private seenSpecies = new Set<SpeciesId>();
  private bossAlive = false;
  private lastBossEpoch = 0;
  private spawnTimer = 0;
  private lastAttacker = 'the wilds';

  // run stats
  kills: Partial<Record<SpeciesId, number>> = {};
  killScore = 0;
  engulfs = 0;
  biomassTotal = 0;
  damageDealt = 0;
  damageTaken = 0;
  mutationsGained = 0;
  mutationsLost = 0;
  injuries = 0;
  crits = 0;
  apexKills = 0;
  synergiesFound = new Set<SynergyId>();
  partsEver = new Set<MutationId>();
  weathersSeen = new Set<WeatherId>(['clear']);
  summary: RunSummary | null = null;

  constructor(cfg: RunConfig, listener: GameListener) {
    this.cfg = cfg;
    this.listener = listener;
    this.world = new World(cfg.seed);
    this.rng = new RNG(cfg.seed ^ 0x2545f491);
    const stats = computeStats(1, [], 1);
    this.player = {
      x: 0, y: 0, z: 0, vx: 0, vz: 0, facing: 0, radius: stats.size * 0.9, hp: stats.maxHp, level: 1, biomass: 0,
      parts: [], stats, attackCd: 0, dashCd: 0, dashTime: 0, dashStamp: 0, dashDirX: 0, dashDirZ: 1, abilityCd: 0,
      iframes: 1.5, poison: 0, poisonTimer: 0, injuryCd: 4, sinceHurt: 10, pulseCrit: 0, inInk: false, alive: true,
      visualSize: 0.1, partBirth: {}, anim: newAnim(), hazardSlow: 0,
    };
    this.player.y = this.world.height(0, 0) + stats.size;
    if (cfg.forcedWeather) {
      this.weather = this.prevWeather = cfg.forcedWeather;
      this.weathersSeen.add(cfg.forcedWeather);
    }
    for (const m of cfg.startMutations) this.addMutation(m, true);
    this.player.hp = this.player.stats.maxHp;
    // Initial population
    for (let i = 0; i < 12; i++) this.spawnGroup(this.rng.weighted(STAGES[0].spawns, (s) => s[1])[0], 8, 36);
  }

  /** Rebuild a saved descent on top of a fresh world. */
  restore(s: { level: number; biomass: number; parts: MutationId[]; epoch: number; time: number; kills: Partial<Record<SpeciesId, number>> }) {
    const p = this.player;
    p.level = s.level;
    p.parts = [];
    for (const m of s.parts) this.addMutation(m, true);
    p.biomass = s.biomass;
    p.hp = p.stats.maxHp;
    this.epoch = this.lastBossEpoch = s.epoch;
    this.time = s.time;
    this.kills = { ...s.kills };
    this.stage = stageFor(p.level);
    this.surfaced = p.level >= 8;
    this.form = formFor(this.stage, p.parts);
    this.creatures = [];
    for (let i = 0; i < 12; i++) this.spawnGroup(this.rng.weighted(STAGES[this.stage].spawns, (x) => x[1])[0], 8, 36);
    this.versions.creatures++;
  }

  has(flag: Flag) {
    return this.player.stats.flags.has(flag);
  }
  hasSyn(id: SynergyId) {
    return this.player.stats.synergies.includes(id);
  }
  mod(id: string) {
    return this.cfg.modifiers.includes(id as never);
  }
  get biomassNeeded() {
    return biomassForLevel(this.player.level);
  }

  // ───────────────────────────────────────────── main update
  update(rawDt: number) {
    if (this.phase !== 'playing') {
      if (this.phase === 'dead') this.updateCosmetics(rawDt);
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      return;
    }
    if (this.slowmo > 0) {
      this.slowmo -= rawDt;
      this.timeScale = damp(this.timeScale, 0.25, 12, rawDt);
    } else this.timeScale = damp(this.timeScale, 1, 6, rawDt);
    const dt = rawDt * this.timeScale;

    this.time += dt;
    this.updateEpoch(dt);
    this.updateWeather(dt);
    this.updatePlayer(dt);
    this.updateCreatures(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateHazards(dt);
    this.updateCosmetics(dt);
    this.updateSpawning(dt);

    if (this.phase === 'playing' && this.pendingChoices.length && this.player.alive) this.openChoice();
  }

  // ───────────────────────────────────────────── epoch / weather
  private updateEpoch(dt: number) {
    const len = EPOCH_LENGTH * (this.mod('frenzy') ? 0.6 : 1);
    this.epochTimer += dt;
    if (this.epochTimer >= len) {
      this.epochTimer -= len;
      this.epoch++;
      audio.play('epoch');
      const unlocked = SPECIES_LIST.filter((s) => SPECIES[s].minEpoch === this.epoch && s !== 'leviathan').map((s) => SPECIES[s].name);
      void unlocked;
      this.listener.progress('epoch', this.epoch);
    }
    if (this.epoch >= 4 && this.epoch % 4 === 0 && this.lastBossEpoch !== this.epoch && !this.bossAlive && this.epochTimer > 8) {
      this.lastBossEpoch = this.epoch;
      this.spawnBoss();
    }
  }

  private updateWeather(dt: number) {
    this.weatherBlend = Math.min(1, this.weatherBlend + dt / 6);
    if (this.cfg.forcedWeather) return;
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const options = WEATHER_LIST.filter((w) => w !== this.weather && (this.epoch > 1 || (w !== 'bloom_night' && w !== 'acid_rain')));
      const next = this.weather === 'clear' ? this.rng.pick(options) : this.rng.chance(0.45) ? 'clear' : this.rng.pick(options);
      this.prevWeather = this.weather;
      this.weather = next;
      this.weatherBlend = 0;
      this.weatherTimer = this.rng.range(40, 65);
      this.weathersSeen.add(next);
      const w = WEATHER[next];
      this.notice('weather', w.name, w.effect, '#a6ffe3');
      this.listener.progress('weather', this.weathersSeen.size);
    }
  }

  get sunlit() {
    return WEATHER[this.weather].sunlit;
  }

  // ───────────────────────────────────────────── player
  private updatePlayer(dt: number) {
    const p = this.player;
    if (!p.alive) return;
    const s = p.stats;
    p.anim.t += dt;
    p.attackCd -= dt;
    p.dashCd -= dt;
    p.abilityCd -= dt;
    p.iframes -= dt;
    p.injuryCd -= dt;
    p.sinceHurt += dt;
    p.pulseCrit -= dt;
    p.hazardSlow = Math.max(0, p.hazardSlow - dt);

    // movement intent relative to camera
    let ix = 0, iz = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) iz += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) iz -= 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) ix -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) ix += 1;
    const fx_ = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
    const rx = -fz, rz = fx_;
    let mx = fx_ * iz + rx * ix;
    let mz = fz * iz + rz * ix;
    const ml = Math.hypot(mx, mz);
    if (ml > 0) { mx /= ml; mz /= ml; }

    let speed = s.speed;
    if (this.weather === 'spore_storm' && !p.parts.includes('cilia')) speed *= 0.88;
    if (p.hazardSlow > 0) speed *= 0.6;
    if (p.inInk && this.hasSyn('cephalopod')) speed *= 1.3;

    // dash
    if ((input.wasPressed('Space') || input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight')) && p.dashCd <= 0) {
      const dx = ml > 0 ? mx : Math.sin(p.facing);
      const dz = ml > 0 ? mz : Math.cos(p.facing);
      p.dashDirX = dx;
      p.dashDirZ = dz;
      p.dashTime = 0.22;
      p.dashStamp++;
      p.dashCd = s.dashCooldown;
      p.iframes = Math.max(p.iframes, this.hasSyn('juggernaut') ? 0.3 : 0.18);
      p.vx = dx * s.dashPower;
      p.vz = dz * s.dashPower;
      p.facing = Math.atan2(dx, dz);
      p.anim.dash = 1;
      audio.play('dash');
      fx.burst({ x: p.x, y: p.y, z: p.z, count: 14, color: '#bffcff', speed: 2, life: 0.5, size: 0.18, shape: 'ring', gravity: 0 });
    }

    if (p.dashTime > 0) {
      p.dashTime -= dt;
      if (this.rng.chance(0.7)) fx.burst({ x: p.x, y: p.y, z: p.z, count: 2, color: '#a6ffe3', speed: 0.4, life: 0.4, size: 0.2, shape: 'trail', gravity: 0 });
    } else {
      const tvx = mx * speed, tvz = mz * speed;
      p.vx = damp(p.vx, tvx, ml > 0 ? 11 : 7, dt);
      p.vz = damp(p.vz, tvz, ml > 0 ? 11 : 7, dt);
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    this.world.resolve(p, p.radius);

    const hv = Math.hypot(p.vx, p.vz);
    p.anim.speed = clamp(hv / Math.max(1, s.speed), 0, 2);
    if (hv > 0.3 && p.attackCd < s.attackCooldown - 0.18) {
      const want = Math.atan2(p.vx, p.vz);
      const d = angleDiff(p.facing, want);
      p.facing += d * Math.min(1, dt * 12);
      p.anim.bank = damp(p.anim.bank, clamp(d, -0.6, 0.6), 8, dt);
    } else p.anim.bank = damp(p.anim.bank, 0, 6, dt);

    const hover = this.has('hover');
    const ground = this.world.height(p.x, p.z);
    const targetY = ground + p.visualSize * 0.92 + (hover ? 0.55 + Math.sin(this.time * 3) * 0.12 : 0);
    p.y = damp(p.y, targetY, 18, dt);
    p.visualSize = damp(p.visualSize, s.size, 4, dt);
    p.radius = p.visualSize * 0.9;

    // attack
    const wantAttack = input.consumeAttack() || input.attackHeld || input.isDown('KeyE') || input.isDown('KeyJ');
    if (wantAttack && p.attackCd <= 0) this.playerBite();

    // ability
    if (input.wasPressed('KeyQ') && s.ability && p.abilityCd <= 0) this.useAbility();

    // regen
    let regen = s.regen;
    if (this.has('photosynth') && (this.sunlit || this.hasSyn('verdant_core'))) regen += 3;
    if (this.mod('famine')) regen = Math.min(regen, 0);
    if (p.sinceHurt > 3 && regen > 0) p.hp = Math.min(s.maxHp, p.hp + regen * dt);
    else if (regen < 0) p.hp = Math.max(1, p.hp + regen * dt);

    // poison
    if (p.poisonTimer > 0) {
      p.poisonTimer -= dt;
      this.hurtPlayer(p.poison * dt, 'Poison', { dot: true });
    }

    // acid rain
    if (this.weather === 'acid_rain' && this.weatherBlend > 0.5 && !this.has('weatherproof') && !hover && s.armor < 0.25) {
      this.hurtPlayer((1 + Math.min(1, (this.epoch - 1) * 0.15)) * dt, 'Acid Rain', { dot: true, ignoreArmor: true });
    }

    // ink
    p.inInk = this.clouds.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r);

    // contact: engulf / stampede / dash gore
    for (const c of this.creatures) {
      if (c.dead) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      const reach = c.radius + p.radius;
      if (d > reach + 0.15 || c.altitude > 1.6) continue;
      if (c.species === 'human' && p.dashTime > 0) {
        fx.doFlash('#ffffff', 0.4);
        fx.addShake(0.6);
        this.hurtCreature(c, c.hp + 1, { crit: true, kx: p.dashDirX, kz: p.dashDirZ, knock: 4, stun: 0 });
        continue;
      }
      if (c.species !== 'leviathan' && c.size < p.visualSize * 0.68 && c.state !== 'hidden') {
        this.engulf(c);
        continue;
      }
      if (p.dashTime > 0 && this.has('dashDamage') && c.dashHitStamp !== p.dashStamp) {
        c.dashHitStamp = p.dashStamp;
        const mult = this.hasSyn('juggernaut') ? 2.4 : 1.3;
        this.hurtCreature(c, s.damage * mult, { crit: true, kx: p.dashDirX, kz: p.dashDirZ, knock: 6, stun: 0.6 });
        fx.addShake(0.25);
      }
      if (p.dashTime > 0 && this.hasSyn('hornet') && c.dashHitStamp !== -p.dashStamp) {
        c.dashHitStamp = -p.dashStamp;
        c.poison = Math.max(c.poison, 8);
        c.poisonTimer = 4;
        fx.burst({ x: c.x, y: c.y, z: c.z, count: 8, color: '#d6ff5c', speed: 2, life: 0.5, size: 0.2 });
      }
      if (s.contact > 0 && hv > s.speed * 0.7 && c.contactCd <= 0) {
        c.contactCd = 0.6;
        const ux = (c.x - p.x) / (d || 1), uz = (c.z - p.z) / (d || 1);
        this.hurtCreature(c, s.contact + s.damage * 0.3, { kx: ux, kz: uz, knock: 5 });
      }
    }
  }

  private findBiteTarget(): Creature | null {
    const p = this.player;
    const reach = p.stats.range;
    let best: Creature | null = null;
    let bestScore = Infinity;
    for (const c of this.creatures) {
      if (c.dead || c.altitude > 1.8) continue;
      const dx = c.x - p.x, dz = c.z - p.z;
      const d = Math.hypot(dx, dz) - c.radius - p.radius;
      if (d > reach * 1.9) continue;
      const ang = Math.abs(angleDiff(p.facing, Math.atan2(dx, dz)));
      const inCone = ang < 1.3;
      if (!inCone && d > reach) continue;
      const score = d + ang * 1.4;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  private playerBite() {
    const p = this.player;
    const s = p.stats;
    p.attackCd = s.attackCooldown;
    p.anim.attack = 1;
    const target = this.findBiteTarget();
    if (target) {
      p.facing = Math.atan2(target.x - p.x, target.z - p.z);
      // tiny lunge toward target
      const d = Math.hypot(target.x - p.x, target.z - p.z) - target.radius - p.radius;
      if (d > s.range * 0.6 && p.dashTime <= 0) {
        p.vx += Math.sin(p.facing) * 5;
        p.vz += Math.cos(p.facing) * 5;
      }
    }
    audio.play('bite');
    const reach = s.range;
    let hitAny = false;
    const fwdX = Math.sin(p.facing), fwdZ = Math.cos(p.facing);
    fx.burst({
      x: p.x + fwdX * (p.radius + reach * 0.5), y: p.y, z: p.z + fwdZ * (p.radius + reach * 0.5),
      count: 6, color: '#ffffff', speed: 1.5, life: 0.25, size: 0.15, shape: 'cone', gravity: 0, dirX: fwdX, dirZ: fwdZ,
    });
    for (const c of [...this.creatures]) {
      if (c.dead || c.altitude > 1.8) continue;
      const dx = c.x - p.x, dz = c.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist - c.radius - p.radius > reach + 0.25) continue;
      const ang = Math.abs(angleDiff(p.facing, Math.atan2(dx, dz)));
      if (ang > 1.0 && dist > c.radius + p.radius + 0.2) continue;
      hitAny = true;
      let dmg = s.damage;
      let crit = this.rng.chance(s.crit) || p.pulseCrit > 0;
      const unaware = !c.aware && c.species !== 'mote';
      if (unaware && this.has('firstStrike')) {
        crit = true;
        if (this.hasSyn('ghost_predator')) dmg *= 1.5;
      }
      if (crit) dmg *= 2;
      if (this.mod('glass_cannon')) dmg *= 2;
      const ux = dx / (dist || 1), uz = dz / (dist || 1);
      this.hurtCreature(c, dmg, {
        crit, kx: ux, kz: uz, knock: 2.2 * s.knockback,
        stun: this.rng.chance(s.stun) ? 1.1 : 0,
        slow: this.has('grab') ? 1.5 : 0,
        poison: s.poison,
      });
      if (this.hasSyn('kraken_maw') && c.species !== 'leviathan') {
        c.vx -= ux * 5;
        c.vz -= uz * 5;
      }
      if (s.lifesteal > 0) this.healPlayer(dmg * s.lifesteal);
    }
    if (hitAny) fx.addShake(0.08);
  }

  private useAbility() {
    const p = this.player;
    const s = p.stats;
    p.abilityCd = s.abilityCooldown;
    if (s.ability === 'pulse') {
      const r = this.hasSyn('lantern_hunter') ? 9.5 : 6;
      audio.play('pulse');
      this.addShockwave(p.x, p.z, r, '#5cffc8', 0.6);
      fx.burst({ x: p.x, y: p.y, z: p.z, count: 40, color: '#5cffc8', speed: r * 1.6, life: 0.6, size: 0.3, shape: 'ring', gravity: 0 });
      fx.doFlash('#5cffc8', 0.35);
      for (const c of this.creatures) {
        if (c.dead) continue;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < r + c.radius) {
          this.hurtCreature(c, s.damage * 0.6, { stun: c.species === 'leviathan' ? 0.8 : 2.4, kx: (c.x - p.x) / (d || 1), kz: (c.z - p.z) / (d || 1), knock: 3 });
          if (c.state === 'dive') { c.state = 'recover'; c.stateTimer = 2; }
        }
      }
      if (this.hasSyn('lantern_hunter')) p.pulseCrit = 3;
    } else if (s.ability === 'acid') {
      audio.play('acid');
      const target = this.findBiteTarget();
      let aim = p.facing;
      if (target) aim = Math.atan2(target.x - p.x, target.z - p.z);
      else {
        // aim along camera forward if nothing nearby
        aim = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
      }
      p.facing = aim;
      const lance = this.hasSyn('venom_lance');
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.16;
        this.spawnProjectile('acid', 'player', p.x + Math.sin(a) * p.radius, p.y + 0.2, p.z + Math.cos(a) * p.radius,
          Math.sin(a) * 16, 2.5, Math.cos(a) * 16, s.damage * 1.1, lance, lance ? 10 : 4, '#b6ff3b');
      }
      p.anim.attack = 1;
    } else if (s.ability === 'ink') {
      audio.play('ink');
      const c: InkCloud = { id: this.nextId++, x: p.x, z: p.z, r: 4.5, life: 6, maxLife: 6 };
      this.clouds.push(c);
      this.versions.clouds++;
      fx.burst({ x: p.x, y: p.y, z: p.z, count: 36, color: '#2a1a4a', speed: 4, life: 1.6, size: 0.9, shape: 'sphere', gravity: 0.3 });
      this.healPlayer(p.stats.maxHp * (this.hasSyn('cephalopod') ? 0.2 : 0.1));
      for (const cr of this.creatures) {
        if (Math.hypot(cr.x - p.x, cr.z - p.z) < 14) {
          cr.aware = false;
          cr.angry = 0;
          if (cr.state === 'chase' || cr.state === 'windup' || cr.state === 'kite' || cr.state === 'circle') this.setState(cr, 'wander', 2);
        }
      }
    }
  }

  healPlayer(amount: number) {
    const p = this.player;
    if (amount <= 0 || !p.alive) return;
    const before = p.hp;
    p.hp = Math.min(p.stats.maxHp, p.hp + amount);
    if (p.hp - before >= 2) fx.text(p.x, p.y + p.visualSize + 0.4, p.z, '+' + Math.round(p.hp - before), '#5cffc8');
  }

  hurtPlayer(amount: number, source: string, opts: { melee?: Creature; dot?: boolean; ignoreArmor?: boolean; kx?: number; kz?: number; knock?: number } = {}) {
    const p = this.player;
    if (!p.alive) return;
    if (!opts.dot && p.iframes > 0) return;
    let dmg = amount;
    if (this.mod('glass_cannon')) dmg *= 2;
    if (!opts.ignoreArmor) dmg *= 1 - p.stats.armor;
    if (dmg <= 0) return;
    const before = p.hp;
    p.hp -= dmg;
    this.damageTaken += dmg;
    this.lastAttacker = source;
    if (opts.dot) {
      // weather damage doesn't block regeneration; hazards and poison do
      if (source !== 'Acid Rain' && Math.floor(before) !== Math.floor(p.hp)) p.sinceHurt = Math.min(p.sinceHurt, 1.5);
    } else {
      p.sinceHurt = 0;
      p.iframes = 0.35;
      p.anim.hurt = 1;
      const frac = dmg / p.stats.maxHp;
      fx.addShake(0.2 + frac * 2.2);
      fx.doFlash('#ff2a4a', 0.25 + frac * 1.5);
      fx.text(p.x, p.y + p.visualSize + 0.3, p.z, '-' + Math.round(dmg), '#ff5c7a', frac > 0.15);
      fx.burst({ x: p.x, y: p.y, z: p.z, count: 10, color: '#ff5c7a', speed: 3, life: 0.5, size: 0.2 });
      audio.play('hurt', 0.6 + frac * 2);
      if (opts.knock) {
        p.vx += (opts.kx ?? 0) * opts.knock;
        p.vz += (opts.kz ?? 0) * opts.knock;
      }
      if (opts.melee) {
        const a = opts.melee;
        if (p.stats.reflect > 0) this.hurtCreature(a, amount * p.stats.reflect, { source: 'reflect' });
        if (this.has('thorns')) {
          a.poison = Math.max(a.poison, this.hasSyn('thornback') ? 14 : 5);
          a.poisonTimer = 4;
        }
      }
      // Critical injury: big hit, or crossing the 30% threshold
      const fragile = this.mod('fragile_genome') ? 0.5 : 1;
      const big = dmg >= p.stats.maxHp * 0.2 * fragile;
      const crossed = before > p.stats.maxHp * 0.3 && p.hp <= p.stats.maxHp * 0.3;
      if ((big || crossed) && p.injuryCd <= 0 && p.parts.length > 0 && p.hp > 0) this.criticalInjury();
    }
    if (p.hp <= 0) this.devolve();
  }

  private criticalInjury() {
    const p = this.player;
    p.injuryCd = this.mod('fragile_genome') ? 7 : 12;
    const lost = this.rng.pick(p.parts);
    const synBefore = new Set(p.stats.synergies);
    this.removeMutation(lost);
    this.injuries++;
    this.mutationsLost++;
    const def = MUTATIONS[lost];
    // detached part flies off as a physical gib
    const a = this.rng.next() * Math.PI * 2;
    this.gibs.push({
      id: this.nextId++, part: lost, color: def.color, glow: def.color, x: p.x, y: p.y + 0.3, z: p.z,
      vx: Math.cos(a) * 4, vy: 6, vz: Math.sin(a) * 4, rx: 0, rz: 0, spin: this.rng.range(-12, 12), scale: p.visualSize, life: 3,
    });
    this.versions.gibs++;
    fx.burst({ x: p.x, y: p.y, z: p.z, count: 30, color: def.color, speed: 6, life: 0.9, size: 0.3 });
    fx.burst({ x: p.x, y: p.y, z: p.z, count: 20, color: '#ff2a4a', speed: 4, life: 0.8, size: 0.25 });
    fx.addShake(1);
    fx.doFlash('#ff0030', 0.9);
    this.slowmo = 0.45;
    audio.play('injury');
    const lostSyn = [...synBefore].filter((x) => !p.stats.synergies.includes(x)).map((x) => SYNERGIES[x].name);
    this.notice('injury', 'Critical Injury', `${def.name} severed${lostSyn.length ? ` · ${lostSyn.join(', ')} lost` : ''}`, '#ff5c7a');
  }

  private devolve() {
    const p = this.player;
    if (p.level <= 1) return this.die(); // nothing below a starfish
    this.devolveAt = this.time;
    const lost = p.parts.length ? p.parts[p.parts.length - 1] : null;
    if (lost) {
      p.parts = p.parts.filter((x) => x !== lost);
      const a = this.rng.next() * Math.PI * 2;
      this.gibs.push({ id: this.nextId++, part: lost, color: MUTATIONS[lost].color, glow: MUTATIONS[lost].color, x: p.x, y: p.y + 0.2, z: p.z,
        vx: Math.cos(a) * 4, vy: 6, vz: Math.sin(a) * 4, rx: 0, rz: 0, spin: 8, scale: 1, life: 2 });
      this.versions.gibs++;
    }
    if (p.level > 1) p.level--;
    p.biomass = 0;
    this.recomputeStats();
    p.hp = p.stats.maxHp;
    p.iframes = 3;
    p.poison = 0;
    p.anim.hurt = 1;
    this.stage = stageFor(p.level);
    this.surfaced = p.level >= 8;
    this.slowmo = 0.6;
    audio.play('injury');
    fx.addShake(1);
    fx.doFlash('#b77bff', 0.9);
    fx.burst({ x: p.x, y: p.y, z: p.z, count: 50, color: '#b77bff', speed: 5, life: 1.2, size: 0.3, shape: 'ring', gravity: 0 });
    fx.burst({ x: p.x, y: p.y, z: p.z, count: 30, color: '#5cffc8', speed: 3, life: 1.5, size: 0.25, shape: 'up', gravity: 1 });
    // knock nearby enemies away so you get a breather
    for (const c of this.creatures) if (!c.dead && Math.hypot(c.x - p.x, c.z - p.z) < 6) { c.stun = Math.max(c.stun, 1.5); }
    this.notice('injury', 'Devolved', `Back to level ${p.level}: ${STAGES[this.stage].form}${lost ? ` · lost ${MUTATIONS[lost].name}` : ''}`, '#b77bff');
  }

  die() {
    const p = this.player;
    if (!p.alive) return;
    p.alive = false;
    p.hp = 0;
    this.phase = 'dead';
    audio.play('death');
    fx.addShake(1.4);
    fx.doFlash('#ff0030', 1);
    fx.burst({ x: p.x, y: p.y, z: p.z, count: 60, color: '#ff5c7a', speed: 7, life: 1.4, size: 0.35 });
    fx.burst({ x: p.x, y: p.y, z: p.z, count: 40, color: '#5cffc8', speed: 4, life: 1.8, size: 0.3, shape: 'up', gravity: 1 });
    for (const part of p.parts) {
      const a = this.rng.next() * Math.PI * 2;
      this.gibs.push({
        id: this.nextId++, part, color: MUTATIONS[part].color, glow: MUTATIONS[part].color, x: p.x, y: p.y + 0.2, z: p.z,
        vx: Math.cos(a) * 5, vy: 5 + this.rng.next() * 4, vz: Math.sin(a) * 5, rx: 0, rz: 0, spin: this.rng.range(-10, 10), scale: p.visualSize, life: 4,
      });
    }
    this.versions.gibs++;
    this.summary = this.buildSummary();
    this.listener.death(this.summary);
  }

  scoreNow() {
    const timeScore = Math.floor(this.time) * 2;
    const epochScore = (this.epoch - 1) * 150;
    const synScore = this.synergiesFound.size * 120;
    const mutScore = this.mutationsGained * 40;
    const base = this.killScore + timeScore + epochScore + synScore + mutScore + Math.floor(this.biomassTotal * 0.5);
    const hard = this.cfg.modifiers.length ? 1 + 0.25 * this.cfg.modifiers.length : 1;
    return Math.floor(base * hard);
  }

  private buildSummary(): RunSummary {
    const score = this.scoreNow();
    const hard = this.cfg.modifiers.length ? 1 + 0.25 * this.cfg.modifiers.length : 1;
    const breakdown = [
      { label: 'Predation', value: this.killScore },
      { label: 'Survival time', value: Math.floor(this.time) * 2 },
      { label: 'Epochs endured', value: (this.epoch - 1) * 150 },
      { label: 'Mutations gained', value: this.mutationsGained * 40 },
      { label: 'Synergies', value: this.synergiesFound.size * 120 },
      { label: 'Biomass absorbed', value: Math.floor(this.biomassTotal * 0.5) },
    ];
    if (hard > 1) breakdown.push({ label: `Challenge bonus ×${hard.toFixed(2)}`, value: score - breakdown.reduce((a, b) => a + b.value, 0) });
    return {
      score,
      genome: Math.max(1, Math.floor(score / 60)),
      time: this.time,
      epoch: this.epoch,
      level: this.player.level,
      kills: { ...this.kills },
      totalKills: Object.values(this.kills).reduce((a, b) => a + (b ?? 0), 0),
      engulfs: this.engulfs,
      biomass: Math.floor(this.biomassTotal),
      damageDealt: Math.floor(this.damageDealt),
      damageTaken: Math.floor(this.damageTaken),
      mutationsGained: this.mutationsGained,
      mutationsLost: this.mutationsLost,
      injuries: this.injuries,
      synergies: [...this.synergiesFound],
      finalParts: [...this.player.parts],
      partsEver: [...this.partsEver],
      crits: this.crits,
      apexKills: this.apexKills,
      weathers: [...this.weathersSeen],
      killer: this.lastAttacker,
      seedLabel: this.cfg.seedLabel,
      dailyKey: this.cfg.dailyKey,
      scoreBreakdown: breakdown,
      modifiers: [...this.cfg.modifiers],
    };
  }

  // ───────────────────────────────────────────── mutations
  addMutation(id: MutationId, silent = false) {
    const p = this.player;
    const def = MUTATIONS[id];
    const existing = p.parts.find((m) => MUTATIONS[m].slot === def.slot);
    if (existing) p.parts = p.parts.filter((m) => m !== existing);
    p.parts = [...p.parts, id];
    p.partBirth[id] = this.time;
    const before = new Set(p.stats.synergies);
    this.recomputeStats();
    this.partsEver.add(id);
    this.listener.discoverMutation(id);
    if (!silent) {
      this.mutationsGained++;
      audio.play('mutate');
      fx.burst({ x: p.x, y: p.y, z: p.z, count: 50, color: def.color, speed: 5, life: 1.1, size: 0.3, shape: 'sphere', gravity: 0 });
      fx.burst({ x: p.x, y: p.y, z: p.z, count: 30, color: '#ffffff', speed: 7, life: 0.7, size: 0.2, shape: 'ring', gravity: 0 });
      this.addShockwave(p.x, p.z, 4, def.color, 0.8);
      fx.addShake(0.5);
      fx.doFlash(def.color, 0.6);
      this.slowmo = 0.7;
      p.anim.happy = 1;
      p.iframes = Math.max(p.iframes, 1);
      this.notice('mutation', def.name, existing ? `Replaced ${MUTATIONS[existing].name}` : def.tagline, def.color);
      this.dissect = { t0: performance.now(), part: id, evolved: this.evolveAt === this.time ? this.form.name : null };
      this.hitstop = DISSECT_MS / 1000;
      this.slowmo = 0;
    }
    for (const syn of p.stats.synergies) {
      if (before.has(syn)) continue;
      const sd = SYNERGIES[syn];
      this.synergiesFound.add(syn);
      this.listener.discoverSynergy(syn);
      if (!silent) {
        setTimeout(() => audio.play('synergy'), 350);
        this.notice('synergy', `Synergy: ${sd.name}`, sd.effect, sd.color);
      }
    }
  }

  private removeMutation(id: MutationId) {
    const p = this.player;
    p.parts = p.parts.filter((m) => m !== id);
    delete p.partBirth[id];
    this.recomputeStats();
  }

  private recomputeStats() {
    const p = this.player;
    const frac = p.stats ? p.hp / p.stats.maxHp : 1;
    p.stats = computeStats(p.level, p.parts);
    p.hp = Math.max(1, Math.min(p.stats.maxHp, frac * p.stats.maxHp));
    if (p.stats.ability === null) p.abilityCd = 0;
    const nf = formFor(stageFor(p.level), p.parts);
    if (this.form && nf.name !== this.form.name) {
      this.form = nf;
      if (this.time > 0.5) {
        this.evolveAt = this.time;
        audio.play('levelup');
        fx.doFlash(nf.color, 0.7);
        fx.burst({ x: p.x, y: p.y, z: p.z, count: 50, color: nf.color, speed: 5, life: 1.2, size: 0.3, shape: 'ring', gravity: 0 });
        this.notice('synergy', `Evolved: ${nf.name}`, nf.desc, nf.color);
      }
    }
    this.versions.parts++;
  }

  private gainBiomass(amount: number) {
    const p = this.player;
    let v = amount * p.stats.biomassGain;
    if (this.weather === 'bloom_night') v *= 1.25;
    if (this.mod('feast')) v *= 1.5;
    if (this.mod('famine')) v *= 0.7;
    p.biomass += v;
    this.biomassTotal += v;
    while (p.biomass >= this.biomassNeeded) {
      p.biomass -= this.biomassNeeded;
      p.level++;
      this.recomputeStats();
      this.healPlayer(p.stats.maxHp * 0.25);
      this.pendingChoices.push('level');
      audio.play('levelup');
      this.listener.progress('level', p.level);
      if (p.level >= 8 && !this.surfaced) this.surface();
      const st = stageFor(p.level);
      if (st !== this.stage) {
        this.stage = st;
        const S = STAGES[st];
        if (st < 3) this.notice('epoch', `Stage ${st + 1}: ${S.name}`, `Prey: ${S.spawns.map(([sp, w]) => `${SPECIES[sp].name} ${w}%`).join(' · ')}`, '#5cffc8');
      }
    }
  }

  private surface() {
    this.surfaced = true;
    audio.play('epoch');
    fx.doFlash('#bfe8ff', 1);
    fx.addShake(0.8);
    this.notice('boss', 'Breath Evolved', `You rise to the surface! Dash to leap out and pounce. Prey: ${STAGES[3].spawns.map(([sp, w]) => `${SPECIES[sp].name} ${w}%`).join(' · ')}`, '#7dd3ff');
    for (let i = 0; i < 4; i++) this.spawnGroup('human', 14, 30);
  }

  private openChoice() {
    const reason = this.pendingChoices.shift()!;
    const options = this.rollOptions(reason === 'gene');
    if (!options.length) return;
    this.phase = 'choosing';
    input.clear();
    this.listener.choice(options, reason);
  }

  private rollOptions(rare: boolean): ChoiceOption[] {
    const p = this.player;
    const pool = MUTATION_LIST.filter((m) => !p.parts.includes(m));
    const picks: MutationId[] = [];
    const rarityBoost: Record<Rarity, number> = rare ? { common: 0.2, rare: 1, epic: 3, mythic: 5 } : { common: 1, rare: 1, epic: 1, mythic: 1 };
    // Slight shift toward rarer traits as epochs pass, rewarding survival over grinding.
    const lateBoost = Math.min(1.5, (this.epoch - 1) * 0.15);
    for (let i = 0; i < 3 && pool.length; i++) {
      const pick = this.rng.weighted(pool, (m) => {
        const def = MUTATIONS[m];
        const r = def.rarity;
        const lv = this.player.level;
        const gate = rare ? 1 : r === 'common' ? 1 : r === 'rare' ? (lv < 4 ? 0.35 : 1) : lv < 6 ? 0 : 1;
        const w = gate * RARITY_WEIGHT[r] * rarityBoost[r] * (r === 'common' ? 1 : 1 + lateBoost);
        return w * (1 + 1.6 * (this.dna[m] ?? 0));
      });
      picks.push(pick);
      pool.splice(pool.indexOf(pick), 1);
    }
    return picks.map((id) => ({
      id,
      replaces: p.parts.find((m) => MUTATIONS[m].slot === MUTATIONS[id].slot) ?? null,
      isNew: false,
    }));
  }

  /** Called by the UI when the player picks a mutation (or null to skip and heal). */
  resolveChoice(id: MutationId | null) {
    if (this.phase !== 'choosing') return;
    this.phase = 'playing';
    if (id) this.addMutation(id);
    else {
      this.healPlayer(this.player.stats.maxHp * 0.4);
      this.gainBiomassRaw(this.biomassNeeded * 0.15);
      audio.play('absorb');
    }
    input.clear();
  }

  private gainBiomassRaw(v: number) {
    this.player.biomass += v;
  }

  // ───────────────────────────────────────────── creatures
  private spawnCreature(species: SpeciesId, x: number, z: number, opts: { elite?: boolean; flock?: number } = {}): Creature {
    const def = SPECIES[species];
    const e = this.epoch - 1;
    const giants = this.mod('giants') ? 1.3 : 1;
    const elite = !!opts.elite;
    const size = def.size * SIZE_SCALE * giants * (elite ? 1.3 : 1) * (species === 'mote' ? this.rng.range(0.85, 1.15) : this.rng.range(0.95, 1.08));
    const hp = def.hp * (1 + e * 0.2) * giants * (elite ? 2.2 : 1);
    const c: Creature = {
      id: this.nextId++, species, def,
      look: elite ? { ...def.look, glow: '#ffd65c' } : def.look,
      x, z, y: this.world.height(x, z) + size, vx: 0, vz: 0, facing: this.rng.next() * Math.PI * 2,
      size, radius: size * 0.9, hp, maxHp: hp, damage: def.damage * (1 + e * 0.13) * (elite ? 1.4 : 1),
      speed: def.speed * (1 + Math.min(0.3, e * 0.03)) * (elite ? 1.1 : 1),
      state: def.behavior === 'ambush' ? 'hidden' : def.behavior === 'graze' ? 'graze' : def.behavior === 'swooper' ? 'circle' : 'wander',
      stateTimer: this.rng.range(1, 4), attackCd: this.rng.range(1, 2.5), specialCd: this.rng.range(3, 6),
      aware: false, angry: 0, poison: 0, poisonTimer: 0, slow: 0, stun: 0,
      altitude: def.behavior === 'swooper' ? 4 : 0, dirX: 0, dirZ: 1, wanderX: x, wanderZ: z,
      flock: opts.flock ?? 0, elite, dead: false, preyId: 0, contactCd: 0, dashHitStamp: 0, hitFlash: 0, telegraphId: 0, pattern: 0,
      anim: newAnim(),
    };
    c.anim.alpha = 0;
    this.creatures.push(c);
    this.versions.creatures++;
    return c;
  }

  private spawnGroup(species: SpeciesId, minR: number, maxR: number) {
    const p = this.player;
    const at = this.world.randomOpenPoint(this.rng, minR, maxR, { x: p.x, z: p.z, d: minR });
    const n = species === 'amoeba' || species === 'minnow' ? this.rng.int(4, 7) : species === 'shrimp' ? this.rng.int(2, 3) : species === 'mote' ? this.rng.int(5, 8) : species === 'skitter' ? this.rng.int(2, 3 + Math.min(2, Math.floor(this.epoch / 2))) : 1;
    const flock = this.nextId++;
    const eliteChance = this.epoch >= 3 && species !== 'mote' ? Math.min(0.15, 0.04 + this.epoch * 0.01) : 0;
    for (let i = 0; i < n; i++) {
      const x = at.x + this.rng.range(-2, 2);
      const z = at.z + this.rng.range(-2, 2);
      this.spawnCreature(species, x, z, { flock, elite: i === 0 && this.rng.chance(eliteChance) });
    }
  }

  private spawnBoss() {
    const p = this.player;
    const a = this.rng.next() * Math.PI * 2;
    const x = clamp(p.x + Math.cos(a) * 22, -PLAY_RADIUS + 6, PLAY_RADIUS - 6);
    const z = clamp(p.z + Math.sin(a) * 22, -PLAY_RADIUS + 6, PLAY_RADIUS - 6);
    const c = this.spawnCreature('leviathan', x, z);
    const scale = 1 + (this.epoch / 4 - 1) * 0.5;
    c.maxHp *= scale;
    c.hp = c.maxHp;
    c.aware = true;
    c.state = 'chase';
    this.bossAlive = true;
    audio.play('boss');
    fx.addShake(1.2);
    this.notice('boss', 'The Orca Hunts', 'The apex predator has found you. Read its telegraphs.', '#ff5c7a');
  }

  private updateSpawning(dt: number) {
    this.spawnTimer -= dt;
    const p = this.player;
    // despawn far creatures
    for (const c of this.creatures) {
      if (!c.dead && c.species !== 'leviathan' && Math.hypot(c.x - p.x, c.z - p.z) > 58) {
        c.dead = true;
      }
    }
    this.purge();
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.6;
      const swarm = this.mod('swarm') ? 1.6 : 1;
      const target = Math.min(48, (20 + this.epoch * 4) * swarm);
      const alive = this.creatures.length;
      if (alive < target) {
        const sp = this.rng.weighted(STAGES[this.stage].spawns, (s) => s[1])[0];
        this.spawnGroup(sp, 24, 46);
      }
    }
  }


  private addPickup(kind: Pickup['kind'], x: number, z: number, value: number, dna: MutationId[], color: string, burst = 0) {
    const a = this.rng.next() * Math.PI * 2;
    this.pickups.push({
      id: this.nextId++, kind, x, z, y: this.world.height(x, z) + 0.3, vx: Math.cos(a) * burst, vz: Math.sin(a) * burst,
      value, dna, color, life: kind === 'gene' ? 60 : 40, age: 0,
    });
    this.versions.pickups++;
  }

  private setState(c: Creature, s: AIState, t: number) {
    c.state = s;
    c.stateTimer = t;
  }

  private detectRange(c: Creature) {
    let r = c.def.detect * this.player.stats.detection;
    if (this.weather === 'bloom_night') r *= 1.3;
    if (this.weather === 'spore_storm') r *= 0.75;
    if (this.player.inInk) r *= 0.15;
    return r;
  }

  private updateCreatures(dt: number) {
    const p = this.player;
    for (const c of this.creatures) {
      if (c.dead) continue;
      c.anim.t += dt;
      c.anim.alpha = Math.min(1, c.anim.alpha + dt * 2);
      c.attackCd -= dt;
      c.specialCd -= dt;
      c.contactCd -= dt;
      c.hitFlash = Math.max(0, c.hitFlash - dt * 4);
      c.angry = Math.max(0, c.angry - dt);
      c.slow = Math.max(0, c.slow - dt);
      if (c.poisonTimer > 0) {
        c.poisonTimer -= dt;
        this.hurtCreature(c, c.poison * dt, { dot: true });
        if (c.dead) continue;
        if (this.rng.chance(dt * 6)) fx.burst({ x: c.x, y: c.y + c.size * 0.5, z: c.z, count: 1, color: '#b6ff3b', speed: 0.6, life: 0.6, size: 0.18, shape: 'up', gravity: 1 });
      }

      const dx = p.x - c.x, dz = p.z - c.z;
      const dist = Math.hypot(dx, dz);
      if (!this.seenSpecies.has(c.species) && dist < 15) {
        this.seenSpecies.add(c.species);
        this.listener.seeSpecies(c.species);
      }

      if (c.stun > 0) {
        c.stun -= dt;
        c.anim.stun = 1;
        c.vx = damp(c.vx, 0, 6, dt);
        c.vz = damp(c.vz, 0, 6, dt);
        if (c.state === 'windup' || c.state === 'charge' || c.state === 'slam') {
          this.clearTelegraph(c);
          this.setState(c, 'recover', 0.4);
        }
        if (c.altitude > 0 && c.def.behavior === 'swooper') c.altitude = Math.max(0.3, c.altitude - dt * 6);
      } else {
        c.anim.stun = Math.max(0, c.anim.stun - dt * 3);
        if (p.alive) {
          const det = this.detectRange(c);
          if (!c.aware && dist < det && c.state !== 'hidden') c.aware = true;
          if (c.aware && dist > det * 2.2 && c.angry <= 0 && c.species !== 'leviathan') c.aware = false;
        } else c.aware = false;
        this.think(c, dt, dist, dx, dz);
      }

      // integrate
      const slowMul = c.slow > 0 ? 0.6 : 1;
      c.x += c.vx * dt * slowMul;
      c.z += c.vz * dt * slowMul;
      if (c.def.behavior !== 'swooper' || c.altitude < 1) {
        const hit = this.world.resolve(c, c.radius);
        if (hit && c.state === 'charge') {
          // brutes stun themselves on rocks: a reward for baiting
          this.clearTelegraph(c);
          c.stun = 1.6;
          this.setState(c, 'recover', 1.6);
          fx.addShake(0.4);
          fx.burst({ x: c.x, y: c.y, z: c.z, count: 18, color: '#ffd8a8', speed: 4, life: 0.6, size: 0.25 });
          audio.play('hit', 1.2);
          this.hurtCreature(c, c.maxHp * 0.08, {});
        }
      } else {
        const r = Math.hypot(c.x, c.z);
        if (r > PLAY_RADIUS) { c.x *= PLAY_RADIUS / r; c.z *= PLAY_RADIUS / r; }
      }
      const hv = Math.hypot(c.vx, c.vz);
      c.anim.speed = clamp(hv / Math.max(0.5, c.speed), 0, 2.5);
      if (hv > 0.25 && c.state !== 'windup' && c.state !== 'slam') {
        const want = Math.atan2(c.vx, c.vz);
        c.facing += angleDiff(c.facing, want) * Math.min(1, dt * 8);
      }
      const ground = this.world.height(c.x, c.z);
      const buried = c.state === 'hidden' ? 1 : 0;
      c.anim.bury = damp(c.anim.bury, buried, 4, dt);
      c.y = damp(c.y, ground + c.size * (0.9 - c.anim.bury * 0.85) + c.altitude, 14, dt);
    }

    // separation (creature-creature, creature-player)
    const list = this.creatures;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.altitude > 1.5) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead || b.altitude > 1.5) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const ux = dx / d, uz = dz / d;
          const wa = b.size / (a.size + b.size), wb = 1 - wa;
          a.x -= ux * push * wa * 2; a.z -= uz * push * wa * 2;
          b.x += ux * push * wb * 2; b.z += uz * push * wb * 2;
        }
      }
      if (p.alive) {
        const dx = p.x - a.x, dz = p.z - a.z;
        const min = a.radius + p.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6 && a.size >= p.visualSize * 0.68) {
          const d = Math.sqrt(d2);
          const push = min - d;
          const ux = dx / d, uz = dz / d;
          const wp = a.size / (a.size + p.visualSize);
          p.x += ux * push * wp; p.z += uz * push * wp;
          a.x -= ux * push * (1 - wp); a.z -= uz * push * (1 - wp);
        }
      }
    }
    this.purge();
  }

  private steerAwayFromHazards(c: Creature) {
    if (c.def.behavior === 'swooper' && c.altitude > 1) return;
    for (const h of this.world.hazards) {
      if (h.kind === 'vent' && h.state === 'idle') continue;
      const dx = c.x - h.x, dz = c.z - h.z;
      const d = Math.hypot(dx, dz);
      const lim = h.r + c.radius + 1.2;
      if (d < lim && d > 0.01) {
        const f = (lim - d) / lim;
        c.vx += (dx / d) * f * 2.2;
        c.vz += (dz / d) * f * 2.2;
      }
    }
  }

  private moveToward(c: Creature, tx: number, tz: number, speed: number, dt: number, lambda = 6) {
    const dx = tx - c.x, dz = tz - c.z;
    const d = Math.hypot(dx, dz) || 1;
    c.vx = damp(c.vx, (dx / d) * speed, lambda, dt);
    c.vz = damp(c.vz, (dz / d) * speed, lambda, dt);
  }

  private wander(c: Creature, dt: number, speedMul = 0.45) {
    c.stateTimer -= dt;
    if (c.stateTimer <= 0 || Math.hypot(c.wanderX - c.x, c.wanderZ - c.z) < 1) {
      const a = this.rng.next() * Math.PI * 2;
      const r = this.rng.range(3, 10);
      c.wanderX = clamp(c.x + Math.cos(a) * r, -PLAY_RADIUS + 3, PLAY_RADIUS - 3);
      c.wanderZ = clamp(c.z + Math.sin(a) * r, -PLAY_RADIUS + 3, PLAY_RADIUS - 3);
      c.stateTimer = this.rng.range(2, 5);
    }
    this.moveToward(c, c.wanderX, c.wanderZ, c.speed * speedMul, dt, 3);
    this.steerAwayFromHazards(c);
  }

  /** Chase and eat a smaller species from def.eats. Returns true while pursuing. */
  private hunt(c: Creature, dt: number): boolean {
    let prey = c.preyId ? this.creatures.find((o) => o.id === c.preyId && !o.dead && Math.hypot(o.x - c.x, o.z - c.z) < 14) : undefined;
    if (!prey) {
      c.preyId = 0;
      if (!this.rng.chance(dt * 0.3)) return false;
      prey = this.creatures.find((o) => !o.dead && o.state !== 'hidden' && o.size < c.size && c.def.eats!.includes(o.species) && Math.hypot(o.x - c.x, o.z - c.z) < 9);
      if (!prey) return false;
      c.preyId = prey.id;
    }
    this.moveToward(c, prey.x, prey.z, c.speed * 0.8, dt);
    if (Math.hypot(prey.x - c.x, prey.z - c.z) < c.radius + prey.radius + 0.2) {
      prey.dead = true;
      prey.deathAt = this.time;
      c.preyId = 0;
      fx.burst({ x: prey.x, y: prey.y, z: prey.z, count: 10, color: prey.look.body, speed: 2, life: 0.5, size: 0.18 });
    }
    return true;
  }

  private flee(c: Creature, dt: number, fromX: number, fromZ: number, mul = 1) {
    const dx = c.x - fromX, dz = c.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    // bias toward center to avoid being pinned to the wall
    const cx = -c.x * 0.01, cz = -c.z * 0.01;
    c.vx = damp(c.vx, (dx / d + cx) * c.speed * mul, 6, (dt));
    c.vz = damp(c.vz, (dz / d + cz) * c.speed * mul, 6, dt);
    c.anim.fear = 1;
    this.steerAwayFromHazards(c);
  }

  private meleeStrike(c: Creature, reach: number, dmgMul = 1, knock = 4) {
    const p = this.player;
    if (!p.alive) return;
    const dx = p.x - c.x, dz = p.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d - c.radius - p.radius > reach) return;
    const ang = Math.abs(angleDiff(c.facing, Math.atan2(dx, dz)));
    if (ang > 1.2 && d > c.radius + p.radius + 0.3) return;
    this.hurtPlayer(c.damage * dmgMul, c.def.name, { melee: c, kx: dx / (d || 1), kz: dz / (d || 1), knock });
  }

  private think(c: Creature, dt: number, dist: number, dx: number, dz: number) {
    const p = this.player;
    const ratio = p.visualSize / c.size;
    const toPlayer = Math.atan2(dx, dz);
    c.anim.fear = Math.max(0, c.anim.fear - dt * 2);
    c.anim.windup = c.state === 'windup' || c.state === 'slam' ? Math.min(1, c.anim.windup + dt * 3) : Math.max(0, c.anim.windup - dt * 5);

    // food chain: idle predators hunt their real-world prey (swoopers/ambushers/apex keep their own logic)
    const idle = !c.aware && c.angry <= 0 && (c.state === 'wander' || c.state === 'graze');
    if (idle && c.def.eats && c.def.behavior !== 'swooper' && c.def.behavior !== 'ambush' && this.hunt(c, dt)) return;
    // prey flee nearby predators
    if (idle && c.def.behavior === 'flock') {
      const pred = this.creatures.find((o) => !o.dead && o.def.eats?.includes(c.species) && Math.hypot(o.x - c.x, o.z - c.z) < 4);
      if (pred) { this.flee(c, dt, pred.x, pred.z, 1); return; }
    }

    switch (c.def.behavior) {
      case 'flock': {
        if (c.aware && dist < 6 && ratio > 0.75) {
          this.flee(c, dt, p.x, p.z, 1);
          break;
        }
        // cohesion with flock
        let cx = 0, cz = 0, n = 0;
        for (const o of this.creatures) {
          if (o.flock === c.flock && o !== c && !o.dead) { cx += o.x; cz += o.z; n++; }
        }
        if (n && this.rng.chance(dt * 2)) {
          c.wanderX = cx / n + this.rng.range(-3, 3);
          c.wanderZ = cz / n + this.rng.range(-3, 3);
        }
        this.wander(c, dt, 0.5);
        break;
      }
      case 'graze': {
        if (c.hp < c.maxHp * 0.3 && c.aware) {
          this.flee(c, dt, p.x, p.z, 1.1);
          break;
        }
        if (c.angry > 0 && p.alive) {
          this.chaseAndMelee(c, dt, dist, toPlayer, 0.55, 3);
          break;
        }
        if (c.state === 'graze') {
          c.vx = damp(c.vx, 0, 4, dt);
          c.vz = damp(c.vz, 0, 4, dt);
          c.stateTimer -= dt;
          if (c.stateTimer <= 0) this.setState(c, 'wander', this.rng.range(2, 4));
        } else {
          this.wander(c, dt, 0.4);
          if (this.rng.chance(dt * 0.25)) this.setState(c, 'graze', this.rng.range(2, 5));
        }
        break;
      }
      case 'hunter': {
        // packmates boost courage
        let pack = 0;
        for (const o of this.creatures) if (o.flock === c.flock && !o.dead) pack++;
        const brave = ratio < 1.6 || pack >= 3 || c.elite || c.angry > 0;
        if (c.state === 'windup' || c.state === 'lunge' || c.state === 'recover') {
          this.runMeleeSequence(c, dt, toPlayer, 0.42, 8);
          break;
        }
        if (c.aware && p.alive && brave) {
          this.chaseAndMelee(c, dt, dist, toPlayer, 0.42, 8);
          break;
        }
        if (c.aware && !brave && dist < 7) {
          this.flee(c, dt, p.x, p.z, 0.9);
          break;
        }
        this.wander(c, dt, 0.5);
        break;
      }
      case 'ranged': {
        if (c.state === 'windup') {
          c.vx = damp(c.vx, 0, 8, dt);
          c.vz = damp(c.vz, 0, 8, dt);
          c.facing += angleDiff(c.facing, toPlayer) * Math.min(1, dt * 10);
          c.stateTimer -= dt;
          if (c.stateTimer <= 0) {
            // lead the target a little: rewards changing direction
            const t = dist / 11;
            const tx = p.x + p.vx * t * 0.6, tz = p.z + p.vz * t * 0.6;
            const a = Math.atan2(tx - c.x, tz - c.z);
            const flight = Math.hypot(tx - c.x, tz - c.z) / 11;
            this.spawnProjectile('spit', 'enemy', c.x + Math.sin(a) * c.radius, c.y + 0.3, c.z + Math.cos(a) * c.radius,
              Math.sin(a) * 11, Math.max(2, 4.5 * flight), Math.cos(a) * 11, c.damage, false, this.epoch >= 3 ? 3 : 0, '#b6ff3b');
            if (c.elite) {
              for (const off of [-0.25, 0.25]) {
                this.spawnProjectile('spit', 'enemy', c.x, c.y + 0.3, c.z, Math.sin(a + off) * 11, Math.max(2, 4.5 * flight), Math.cos(a + off) * 11, c.damage * 0.7, false, 0, '#e4ff5c');
              }
            }
            audio.play('spit', 0.6);
            c.attackCd = c.def.attackCooldown * this.rng.range(0.85, 1.2);
            this.setState(c, 'kite', 1);
          }
          break;
        }
        if (c.aware && p.alive) {
          if (dist < 5.5) this.flee(c, dt, p.x, p.z, 0.95);
          else if (dist > 11) this.moveToward(c, p.x, p.z, c.speed, dt);
          else {
            // strafe
            const side = c.id % 2 ? 1 : -1;
            const sx = Math.cos(toPlayer) * side, sz = -Math.sin(toPlayer) * side;
            c.vx = damp(c.vx, sx * c.speed * 0.6, 4, dt);
            c.vz = damp(c.vz, sz * c.speed * 0.6, 4, dt);
          }
          this.steerAwayFromHazards(c);
          if (c.attackCd <= 0 && dist < c.def.attackRange) {
            this.setState(c, 'windup', 0.55);
          }
        } else this.wander(c, dt);
        break;
      }
      case 'swooper': {
        if (c.state === 'dive') {
          c.stateTimer -= dt;
          const tx = c.wanderX, tz = c.wanderZ;
          this.moveToward(c, tx, tz, c.speed * 3.2, dt, 10);
          c.altitude = Math.max(0, c.altitude - dt * 9);
          const dd = Math.hypot(tx - c.x, tz - c.z);
          if (dd < 0.8 || c.stateTimer <= 0) {
            this.clearTelegraph(c);
            this.meleeStrike(c, c.def.attackRange, 1, 6);
            fx.burst({ x: c.x, y: c.y - c.size * 0.5, z: c.z, count: 16, color: '#ead6ff', speed: 3, life: 0.5, size: 0.2, shape: 'ring', gravity: 0 });
            this.setState(c, 'recover', 1.6);
          }
          break;
        }
        if (c.state === 'recover') {
          c.vx = damp(c.vx, 0, 5, dt);
          c.vz = damp(c.vz, 0, 5, dt);
          c.altitude = damp(c.altitude, 0.05, 6, dt);
          c.stateTimer -= dt;
          if (c.stateTimer <= 0) { this.setState(c, 'circle', 2); c.attackCd = c.def.attackCooldown; }
          break;
        }
        c.altitude = damp(c.altitude, 4.2, 2, dt);
        if (c.aware && p.alive) {
          const orbit = toPlayer + Math.PI + 0.9 * dt;
          const want = Math.atan2(c.x - p.x, c.z - p.z) + 0.6;
          const tx = p.x + Math.sin(want) * 7, tz = p.z + Math.cos(want) * 7;
          void orbit;
          this.moveToward(c, tx, tz, c.speed, dt, 3);
          if (c.attackCd <= 0 && dist < 11) {
            if (c.state !== 'windup') {
              this.setState(c, 'windup', 0.75);
              c.telegraphId = this.addTelegraph('dot', p.x, p.z, 1.6, 0, 0, 0.75 + 0.6, '#d39bff');
              c.wanderX = p.x;
              c.wanderZ = p.z;
            }
          }
          if (c.state === 'windup') {
            c.stateTimer -= dt;
            if (c.stateTimer <= 0) this.setState(c, 'dive', 1.4);
          }
        } else this.wander(c, dt, 0.6);
        break;
      }
      case 'ambush': {
        if (c.state === 'hidden') {
          c.vx = damp(c.vx, 0, 6, dt);
          c.vz = damp(c.vz, 0, 6, dt);
          const trigger = 3.4 * Math.max(0.5, p.stats.detection);
          if (p.alive && dist < trigger + c.radius && !p.inInk) {
            c.aware = true;
            audio.play('hit', 0.6);
            fx.burst({ x: c.x, y: c.y, z: c.z, count: 20, color: '#8a6a5a', speed: 3, life: 0.7, size: 0.3, shape: 'up', gravity: 3 });
            this.setState(c, 'windup', 0.35);
            c.facing = toPlayer;
          }
          break;
        }
        if (c.state === 'windup' || c.state === 'lunge' || c.state === 'recover') {
          this.runMeleeSequence(c, dt, toPlayer, 0.35, 7);
          break;
        }
        if (c.aware && p.alive && (dist < 14 || c.angry > 0)) {
          c.stateTimer -= dt;
          this.chaseAndMelee(c, dt, dist, toPlayer, 0.35, 7);
          if (dist > 12 && c.angry <= 0) this.setState(c, 'hidden', 0);
        } else {
          this.wander(c, dt, 0.5);
          if (this.rng.chance(dt * 0.4)) { this.setState(c, 'hidden', 0); c.aware = false; }
        }
        break;
      }
      case 'charger': {
        if (c.state === 'windup' && c.pattern === 1) {
          c.vx = damp(c.vx, 0, 8, dt);
          c.vz = damp(c.vz, 0, 8, dt);
          c.stateTimer -= dt;
          if (this.rng.chance(dt * 12)) fx.burst({ x: c.x - c.dirX * c.radius, y: c.y - c.size * 0.7, z: c.z - c.dirZ * c.radius, count: 2, color: '#a08060', speed: 1.5, life: 0.5, size: 0.25, shape: 'up', gravity: 2 });
          if (c.stateTimer <= 0) { this.setState(c, 'charge', 1.15); c.dashHitStamp = 0; }
          break;
        }
        if (c.state === 'charge') {
          c.stateTimer -= dt;
          c.vx = c.dirX * c.speed * 4.4;
          c.vz = c.dirZ * c.speed * 4.4;
          c.facing = Math.atan2(c.dirX, c.dirZ);
          if (this.rng.chance(dt * 20)) fx.burst({ x: c.x, y: c.y - c.size * 0.8, z: c.z, count: 2, color: '#a08060', speed: 1, life: 0.6, size: 0.35, shape: 'up', gravity: 1 });
          if (p.alive && c.dashHitStamp === 0 && dist < c.radius + p.radius + 0.4) {
            c.dashHitStamp = 1;
            this.hurtPlayer(c.damage * 1.3, c.def.name, { melee: c, kx: c.dirX, kz: c.dirZ, knock: 14 });
          }
          if (c.stateTimer <= 0) {
            this.clearTelegraph(c);
            this.setState(c, 'recover', 1.1);
          }
          break;
        }
        if (c.state === 'windup' || c.state === 'lunge' || c.state === 'recover') {
          if (c.state === 'recover' && c.pattern === 1) {
            c.vx = damp(c.vx, 0, 3, dt);
            c.vz = damp(c.vz, 0, 3, dt);
            c.stateTimer -= dt;
            if (c.stateTimer <= 0) { c.pattern = 0; this.setState(c, 'chase', 0); }
            break;
          }
          this.runMeleeSequence(c, dt, toPlayer, 0.6, 9);
          break;
        }
        const brave = ratio < 2.2 || c.angry > 0;
        if (c.aware && p.alive && brave) {
          if (dist > 4.5 && dist < 16 && c.specialCd <= 0) {
            c.pattern = 1;
            c.specialCd = this.rng.range(4.5, 7);
            c.dirX = dx / (dist || 1);
            c.dirZ = dz / (dist || 1);
            c.facing = toPlayer;
            this.setState(c, 'windup', 0.95);
            c.telegraphId = this.addTelegraph('lane', c.x, c.z, c.radius * 1.6, toPlayer, Math.min(22, c.speed * 4.4 * 1.15 + 2), 0.95 + 1.15, '#ff5c7a');
            audio.play('hit', 0.4);
          } else this.chaseAndMelee(c, dt, dist, toPlayer, 0.6, 9);
        } else this.wander(c, dt, 0.4);
        break;
      }
      case 'apex':
        this.thinkApex(c, dt, dist, dx, dz, toPlayer);
        break;
    }
  }

  private chaseAndMelee(c: Creature, dt: number, dist: number, toPlayer: number, windup: number, lungeSpeed: number) {
    const p = this.player;
    const reach = c.def.attackRange;
    if (dist - c.radius - p.radius < reach && c.attackCd <= 0) {
      c.pattern = 0;
      c.facing = toPlayer;
      this.setState(c, 'windup', windup);
      return;
    }
    const spd = c.speed * (c.def.behavior === 'graze' ? 0.8 : 1);
    this.moveToward(c, p.x, p.z, spd, dt, 5);
    // packs flank: offset target sideways
    if (c.def.behavior === 'hunter') {
      const side = ((c.id % 3) - 1) * 1.6;
      c.vx += Math.cos(toPlayer) * side * 0.4;
      c.vz -= Math.sin(toPlayer) * side * 0.4;
    }
    this.steerAwayFromHazards(c);
    void lungeSpeed;
  }

  private runMeleeSequence(c: Creature, dt: number, toPlayer: number, _windup: number, lungeSpeed: number) {
    c.stateTimer -= dt;
    if (c.state === 'windup') {
      c.vx = damp(c.vx, 0, 10, dt);
      c.vz = damp(c.vz, 0, 10, dt);
      c.facing += angleDiff(c.facing, toPlayer) * Math.min(1, dt * 6);
      if (c.stateTimer <= 0) {
        c.vx = Math.sin(c.facing) * lungeSpeed;
        c.vz = Math.cos(c.facing) * lungeSpeed;
        c.anim.attack = 1;
        this.setState(c, 'lunge', 0.18);
      }
    } else if (c.state === 'lunge') {
      if (c.stateTimer <= 0) {
        this.meleeStrike(c, c.def.attackRange * 0.9);
        this.setState(c, 'recover', 0.55);
        c.attackCd = c.def.attackCooldown * this.rng.range(0.85, 1.15);
      }
    } else {
      c.vx = damp(c.vx, 0, 5, dt);
      c.vz = damp(c.vz, 0, 5, dt);
      if (c.stateTimer <= 0) this.setState(c, 'chase', 0);
    }
  }

  private thinkApex(c: Creature, dt: number, dist: number, dx: number, dz: number, toPlayer: number) {
    const p = this.player;
    const enraged = c.hp < c.maxHp * 0.4;
    const tempo = enraged ? 0.7 : 1;
    c.stateTimer -= dt;
    switch (c.state) {
      case 'slam': {
        c.vx = damp(c.vx, 0, 6, dt);
        c.vz = damp(c.vz, 0, 6, dt);
        if (c.stateTimer <= 0) {
          this.clearTelegraph(c);
          const r = 6.5;
          this.addShockwave(c.x, c.z, r, '#ff5c7a', 0.5);
          fx.burst({ x: c.x, y: c.y - c.size * 0.6, z: c.z, count: 50, color: '#ff8a5c', speed: 9, life: 0.7, size: 0.35, shape: 'ring', gravity: 0 });
          fx.addShake(0.9);
          audio.play('vent', 1.2);
          if (p.alive && dist < r + p.radius) {
            const d = dist || 1;
            this.hurtPlayer(c.damage * 1.2, c.def.name, { melee: c, kx: dx / d, kz: dz / d, knock: 12 });
          }
          for (const o of this.creatures) if (o !== c && Math.hypot(o.x - c.x, o.z - c.z) < r) this.hurtCreature(o, 40, {});
          this.setState(c, 'recover', 1.3 * tempo);
        }
        break;
      }
      case 'volley': {
        c.vx = damp(c.vx, 0, 6, dt);
        c.vz = damp(c.vz, 0, 6, dt);
        c.facing += angleDiff(c.facing, toPlayer) * Math.min(1, dt * 4);
        if (c.stateTimer <= 0) {
          const n = enraged ? 9 : 7;
          for (let i = 0; i < n; i++) {
            const a = toPlayer + (i - (n - 1) / 2) * 0.18;
            this.spawnProjectile('boss', 'enemy', c.x + Math.sin(a) * c.radius, c.y, c.z + Math.cos(a) * c.radius, Math.sin(a) * 12, 3, Math.cos(a) * 12, c.damage * 0.55, false, 4, '#ff5c7a');
          }
          audio.play('spit', 1.2);
          this.setState(c, 'recover', 1.2 * tempo);
        }
        break;
      }
      case 'charge': {
        c.vx = c.dirX * c.speed * 4;
        c.vz = c.dirZ * c.speed * 4;
        if (p.alive && c.dashHitStamp === 0 && dist < c.radius + p.radius + 0.3) {
          c.dashHitStamp = 1;
          this.hurtPlayer(c.damage * 1.3, c.def.name, { melee: c, kx: c.dirX, kz: c.dirZ, knock: 16 });
        }
        if (c.stateTimer <= 0) { this.clearTelegraph(c); this.setState(c, 'recover', 1.2 * tempo); }
        break;
      }
      case 'windup': {
        c.vx = damp(c.vx, 0, 8, dt);
        c.vz = damp(c.vz, 0, 8, dt);
        if (c.stateTimer <= 0) { c.dashHitStamp = 0; this.setState(c, 'charge', 1.3); }
        break;
      }
      case 'summon': {
        if (c.stateTimer <= 0) {
          for (let i = 0; i < (enraged ? 4 : 3); i++) {
            const a = this.rng.next() * Math.PI * 2;
            const s = this.spawnCreature('skitter', c.x + Math.cos(a) * 3, c.z + Math.sin(a) * 3, { flock: c.id });
            s.aware = true;
            s.angry = 10;
          }
          fx.burst({ x: c.x, y: c.y, z: c.z, count: 30, color: '#ff8a5c', speed: 4, life: 0.8, size: 0.3 });
          this.setState(c, 'recover', 0.8);
        }
        break;
      }
      case 'recover': {
        c.vx = damp(c.vx, 0, 4, dt);
        c.vz = damp(c.vz, 0, 4, dt);
        if (c.stateTimer <= 0) this.setState(c, 'chase', 1.5 * tempo);
        break;
      }
      default: {
        if (!p.alive) { this.wander(c, dt); break; }
        this.moveToward(c, p.x, p.z, c.speed * (enraged ? 1.25 : 1), dt, 3);
        if (c.stateTimer <= 0) {
          const pick = c.pattern++ % 4;
          if (pick === 0 && dist < 9) {
            this.setState(c, 'slam', 1.15 * tempo);
            c.telegraphId = this.addTelegraph('ring', c.x, c.z, 6.5, 0, 0, 1.15 * tempo, '#ff5c7a');
          } else if (pick === 1 || (pick === 0 && dist >= 9)) {
            this.setState(c, 'volley', 0.8 * tempo);
            c.anim.windup = 1;
          } else if (pick === 2) {
            c.dirX = dx / (dist || 1);
            c.dirZ = dz / (dist || 1);
            c.facing = toPlayer;
            this.setState(c, 'windup', 1.0 * tempo);
            c.telegraphId = this.addTelegraph('lane', c.x, c.z, c.radius * 1.4, toPlayer, 22, 1.0 * tempo + 1.3, '#ff5c7a');
          } else {
            this.setState(c, 'summon', 0.7);
          }
        }
      }
    }
  }

  hurtCreature(
    c: Creature,
    amount: number,
    o: { crit?: boolean; kx?: number; kz?: number; knock?: number; stun?: number; slow?: number; poison?: number; dot?: boolean; source?: 'player' | 'reflect' | 'env' },
  ) {
    if (c.dead || amount <= 0) return;
    c.hp -= amount;
    this.damageDealt += o.source === 'env' ? 0 : amount;
    if (!o.dot) {
      c.anim.hurt = 1;
      c.hitFlash = 1;
      const big = o.crit || amount > 30;
      fx.text(c.x, c.y + c.size + 0.3, c.z, (o.crit ? '✦' : '') + Math.round(amount), o.crit ? '#ffd65c' : o.source === 'reflect' ? '#ff8a5c' : '#ffffff', big);
      fx.burst({ x: c.x, y: c.y, z: c.z, count: o.crit ? 16 : 8, color: c.look.glow, speed: o.crit ? 4 : 2.5, life: 0.45, size: 0.2 });
      if (o.crit) { this.crits++; audio.play('crit'); this.hitstop = Math.max(this.hitstop, 0.05); fx.addShake(0.18); }
      else audio.play('hit', 0.7);
      if (o.knock && c.species !== 'leviathan') {
        const k = o.knock / Math.max(0.6, c.size);
        c.vx += (o.kx ?? 0) * k;
        c.vz += (o.kz ?? 0) * k;
      }
      if (o.stun) c.stun = Math.max(c.stun, o.stun * (c.species === 'leviathan' ? 0.3 : 1));
      if (o.slow) c.slow = Math.max(c.slow, o.slow);
      if (o.poison) { c.poison = Math.max(c.poison, o.poison); c.poisonTimer = 3; }
      if (o.source !== 'env') {
        c.aware = true;
        c.angry = 8;
        if (c.state === 'hidden') this.setState(c, 'windup', 0.3);
        if (c.state === 'circle' && c.def.behavior === 'swooper') this.setState(c, 'recover', 1);
      }
    }
    if (c.hp <= 0) this.killCreature(c, false);
  }

  private engulf(c: Creature) {
    const p = this.player;
    this.engulfs++;
    p.anim.happy = 1;
    audio.play('engulf');
    fx.burst({ x: c.x, y: c.y, z: c.z, count: 12, color: c.look.body, speed: 1.5, life: 0.5, size: 0.2 });
    this.killCreature(c, true);
  }

  private killCreature(c: Creature, engulfed: boolean) {
    if (c.dead) return;
    c.dead = true;
    c.deathAt = this.time;
    c.eaten = engulfed;
    this.clearTelegraph(c);
    this.kills[c.species] = (this.kills[c.species] ?? 0) + 1;
    this.killScore += Math.round(c.def.score * (c.elite ? 2 : 1) * (1 + (this.epoch - 1) * 0.1));
    const value = c.def.biomass * (c.elite ? 2 : 1) * (1 + (this.epoch - 1) * 0.08);
    if (engulfed) {
      this.gainBiomass(value * 1.2);
      this.addDna(c.def.dna, 0.6);
      fx.text(c.x, c.y + 0.5, c.z, '+' + Math.round(value * 1.2 * this.player.stats.biomassGain), '#9effa8');
    } else {
      audio.play('kill');
      fx.burst({ x: c.x, y: c.y, z: c.z, count: 26 + Math.floor(c.size * 10), color: c.look.body, speed: 4 + c.size, life: 0.9, size: 0.28 });
      fx.burst({ x: c.x, y: c.y, z: c.z, count: 12, color: c.look.glow, speed: 2, life: 1.2, size: 0.22, shape: 'up', gravity: 0.5 });
      const n = clamp(Math.round(value / 5), 2, 9);
      for (let i = 0; i < n; i++) this.addPickup('biomass', c.x, c.z, value / n, c.def.dna, c.look.body, this.rng.range(2, 5));
      if (c.species === 'leviathan' || (c.elite && this.rng.chance(0.5))) {
        this.addPickup('gene', c.x, c.z, 0, c.def.dna, '#ffd65c', 1);
      }
    }
    if (c.species === 'leviathan') {
      this.bossAlive = false;
      this.apexKills++;
      this.hitstop = 0.25;
      this.slowmo = 1.2;
      fx.addShake(1.4);
      fx.doFlash('#ffd65c', 0.8);
      this.notice('boss', 'Orca Slain', 'Absorb its gene core for a rare mutation.', '#ffd65c');
    } else if (!engulfed) this.hitstop = Math.max(this.hitstop, 0.035);
  }

  private addDna(dna: MutationId[], amount: number) {
    for (const m of dna) this.dna[m] = Math.min(4, (this.dna[m] ?? 0) * 0.98 + amount);
  }

  private purge() {
    const before = this.creatures.length;
    this.creatures = this.creatures.filter((c) => !c.dead || (c.deathAt !== undefined && this.time - c.deathAt < 0.7));
    if (this.creatures.length !== before) this.versions.creatures++;
  }

  // ───────────────────────────────────────────── projectiles, pickups, hazards
  private spawnProjectile(kind: ProjectileKind, owner: 'player' | 'enemy', x: number, y: number, z: number, vx: number, vy: number, vz: number, damage: number, pierce: boolean, poison: number, color: string) {
    this.projectiles.push({ id: this.nextId++, kind, owner, x, y, z, vx, vy, vz, damage, radius: kind === 'boss' ? 0.45 : 0.32, life: 2.5, pierce, poison, hits: new Set(), color });
    this.versions.projectiles++;
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    let removed = false;
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.vy -= 6 * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      if (this.rng.chance(0.5)) fx.burst({ x: pr.x, y: pr.y, z: pr.z, count: 1, color: pr.color, speed: 0.3, life: 0.35, size: 0.2, shape: 'trail', gravity: 0 });
      const ground = this.world.height(pr.x, pr.z);
      let dead = pr.life <= 0;
      if (pr.y < ground + 0.1) {
        dead = true;
        fx.burst({ x: pr.x, y: ground + 0.1, z: pr.z, count: 10, color: pr.color, speed: 2, life: 0.5, size: 0.2, shape: 'ring', gravity: 0 });
      }
      for (const o of this.world.obstacles) if (Math.hypot(o.x - pr.x, o.z - pr.z) < o.r) dead = true;
      if (pr.owner === 'enemy' && p.alive) {
        if (Math.hypot(p.x - pr.x, p.z - pr.z) < p.radius + pr.radius && Math.abs(p.y - pr.y) < p.visualSize + 0.6) {
          this.hurtPlayer(pr.damage, pr.kind === 'boss' ? 'Orca' : 'Pistol Shrimp', { kx: pr.vx / 12, kz: pr.vz / 12, knock: 3 });
          if (pr.poison && p.iframes < 0.34) { p.poison = pr.poison; p.poisonTimer = 3; }
          dead = true;
        }
      } else if (pr.owner === 'player') {
        for (const c of this.creatures) {
          if (c.dead || pr.hits.has(c.id) || c.altitude > 2) continue;
          if (Math.hypot(c.x - pr.x, c.z - pr.z) < c.radius + pr.radius) {
            pr.hits.add(c.id);
            const crit = this.rng.chance(p.stats.crit);
            this.hurtCreature(c, pr.damage * (crit ? 2 : 1) * (this.mod('glass_cannon') ? 2 : 1), { crit, poison: pr.poison, kx: pr.vx / 16, kz: pr.vz / 16, knock: 2 });
            if (!pr.pierce) { dead = true; break; }
          }
        }
      }
      if (dead) { pr.life = -1; removed = true; }
    }
    if (removed) {
      this.projectiles = this.projectiles.filter((x) => x.life > 0);
      this.versions.projectiles++;
    }
  }

  private updatePickups(dt: number) {
    const p = this.player;
    const magnet = (p.parts.includes('antennae') ? 4.5 : 2.4) + p.visualSize;
    let removed = false;
    for (const k of this.pickups) {
      k.age += dt;
      k.life -= dt;
      k.vx = damp(k.vx, 0, 3, dt);
      k.vz = damp(k.vz, 0, 3, dt);
      if (p.alive && k.age > 0.35) {
        const dx = p.x - k.x, dz = p.z - k.z;
        const d = Math.hypot(dx, dz);
        if (d < magnet) {
          const pull = (1 - d / magnet) * 30 + 6;
          k.vx += (dx / (d || 1)) * pull * dt;
          k.vz += (dz / (d || 1)) * pull * dt;
        }
        if (d < p.radius + 0.35) {
          k.life = -1;
          removed = true;
          if (k.kind === 'gene') {
            audio.play('synergy');
            fx.burst({ x: k.x, y: k.y, z: k.z, count: 40, color: '#ffd65c', speed: 4, life: 1, size: 0.3 });
            this.addDna(k.dna, 2);
            this.pendingChoices.push('gene');
            this.notice('discovery', 'Gene Core Absorbed', 'Rare genetic material: choose a powerful mutation.', '#ffd65c');
          } else {
            this.gainBiomass(k.value);
            if (k.dna.length) this.addDna(k.dna, 0.25);
            audio.play('absorb');
            p.anim.happy = Math.max(p.anim.happy, 0.4);
            fx.burst({ x: p.x, y: p.y, z: p.z, count: 4, color: k.color, speed: 1.2, life: 0.4, size: 0.18 });
          }
          continue;
        }
      }
      k.x += k.vx * dt;
      k.z += k.vz * dt;
      k.y = this.world.height(k.x, k.z) + 0.35;
      if (k.life <= 0) removed = true;
    }
    if (removed) {
      this.pickups = this.pickups.filter((k) => k.life > 0);
      this.versions.pickups++;
    }
  }

  private updateHazards(dt: number) {
    const p = this.player;
    const hover = this.has('hover');
    for (const h of this.world.hazards) {
      if (h.kind === 'vent') {
        h.timer -= dt;
        if (h.timer <= 0) {
          if (h.state === 'idle') { h.state = 'warning'; h.timer = 1.3; }
          else if (h.state === 'warning') {
            h.state = 'erupt';
            h.timer = 1.1;
            const near = Math.hypot(p.x - h.x, p.z - h.z) < 18;
            if (near) { audio.play('vent', 0.8); fx.addShake(0.15); }
            fx.burst({ x: h.x, y: this.world.height(h.x, h.z) + 0.2, z: h.z, count: 40, color: '#ff9a3b', speed: 6, life: 1.2, size: 0.4, shape: 'up', gravity: 4 });
            const dmgR = h.r + 0.4;
            if (p.alive && Math.hypot(p.x - h.x, p.z - h.z) < dmgR + p.radius) {
              const d = Math.hypot(p.x - h.x, p.z - h.z) || 1;
              this.hurtPlayer(hover ? 9 : 20, 'Thermal Vent', { kx: (p.x - h.x) / d, kz: (p.z - h.z) / d, knock: 10 });
            }
            for (const c of this.creatures) {
              if (c.altitude < 1.5 && Math.hypot(c.x - h.x, c.z - h.z) < dmgR + c.radius) this.hurtCreature(c, 30, { source: 'env', kx: 0, kz: 0 });
            }
          } else {
            h.state = 'idle';
            h.timer = this.rng.range(6, 12) * (this.weather === 'thermal_surge' ? 0.3 : 1);
          }
        }
        continue;
      }
      // area hazards
      if (p.alive && !hover) {
        const d = Math.hypot(p.x - h.x, p.z - h.z);
        if (d < h.r + p.radius * 0.3) {
          if (h.kind === 'acid') this.hurtPlayer(7 * dt, 'Acid Pool', { dot: true });
          else if (h.kind === 'spore') {
            if (!p.parts.includes('cilia')) p.hazardSlow = 0.3;
            this.hurtPlayer(1.5 * dt, 'Spore Cloud', { dot: true });
          } else if (h.kind === 'bramble') {
            p.hazardSlow = 0.3;
            this.hurtPlayer(5 * dt, 'Thorn Bramble', { dot: true });
          }
        }
      }
      if (h.kind === 'acid' || h.kind === 'bramble') {
        for (const c of this.creatures) {
          if (c.altitude > 1 || c.dead) continue;
          if (Math.hypot(c.x - h.x, c.z - h.z) < h.r) this.hurtCreature(c, (h.kind === 'acid' ? 8 : 4) * dt, { dot: true, source: 'env' });
        }
      }
    }
  }

  private updateCosmetics(dt: number) {
    const p = this.player;
    const a = p.anim;
    a.attack = Math.max(0, a.attack - dt * 4);
    a.hurt = Math.max(0, a.hurt - dt * 3);
    a.dash = Math.max(0, a.dash - dt * 3);
    a.happy = Math.max(0, a.happy - dt * 1.5);
    for (const c of this.creatures) {
      c.anim.attack = Math.max(0, c.anim.attack - dt * 4);
      c.anim.hurt = Math.max(0, c.anim.hurt - dt * 3);
    }
    if (this.gibs.length) {
      for (const g of this.gibs) {
        g.life -= dt;
        g.vy -= 14 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        g.rx += g.spin * dt;
        g.rz += g.spin * 0.6 * dt;
        const ground = this.world.height(g.x, g.z) + 0.15;
        if (g.y < ground) { g.y = ground; g.vy *= -0.35; g.vx *= 0.6; g.vz *= 0.6; g.spin *= 0.5; }
      }
      const n = this.gibs.length;
      this.gibs = this.gibs.filter((g) => g.life > 0);
      if (n !== this.gibs.length) this.versions.gibs++;
    }
    let t = false;
    for (const tg of this.telegraphs) tg.t += dt;
    const nt = this.telegraphs.length;
    this.telegraphs = this.telegraphs.filter((tg) => tg.t < tg.dur);
    if (nt !== this.telegraphs.length) t = true;
    if (t) this.versions.telegraphs++;
    if (this.clouds.length) {
      for (const c of this.clouds) c.life -= dt;
      const n = this.clouds.length;
      this.clouds = this.clouds.filter((c) => c.life > 0);
      if (n !== this.clouds.length) this.versions.clouds++;
    }
    if (this.shockwaves.length) {
      for (const s of this.shockwaves) s.t += dt;
      const n = this.shockwaves.length;
      this.shockwaves = this.shockwaves.filter((s) => s.t < s.dur);
      if (n !== this.shockwaves.length) this.versions.shockwaves++;
    }
  }

  private addTelegraph(kind: Telegraph['kind'], x: number, z: number, r: number, angle: number, length: number, dur: number, color: string) {
    const id = this.nextId++;
    this.telegraphs.push({ id, kind, x, z, r, angle, length, t: 0, dur, color });
    this.versions.telegraphs++;
    return id;
  }

  private clearTelegraph(c: Creature) {
    if (!c.telegraphId) return;
    const n = this.telegraphs.length;
    this.telegraphs = this.telegraphs.filter((t) => t.id !== c.telegraphId);
    if (n !== this.telegraphs.length) this.versions.telegraphs++;
    c.telegraphId = 0;
  }

  private addShockwave(x: number, z: number, maxR: number, color: string, dur: number) {
    this.shockwaves.push({ id: this.nextId++, x, z, maxR, t: 0, dur, color });
    this.versions.shockwaves++;
  }

  private noticeId = 1;
  notice(kind: Notice['kind'], title: string, sub: string, color: string) {
    this.listener.notice({ id: this.noticeId++, kind, title, sub, color });
  }

  /** Nearest off-screen-relevant threats for the Compound Eyes "sense" HUD. */
  threats(): { angle: number; level: number }[] {
    const p = this.player;
    const out: { angle: number; level: number }[] = [];
    for (const c of this.creatures) {
      if (!c.aware || !ATTACKERS.has(c.species)) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d > 26) continue;
      out.push({ angle: Math.atan2(c.x - p.x, c.z - p.z), level: c.def.threat / 5 });
    }
    return out.slice(0, 8);
  }
}
