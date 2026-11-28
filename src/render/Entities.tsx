/** Renderers for every dynamic entity in the simulation. They read the mutable sim state each frame. */
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { PALETTES } from '../game/achievements';
import { newAnim, type Creature, type Gib, type InkCloud, type Pickup, type Projectile, type Shockwave, type Telegraph } from '../game/entities';
import { DISSECT_MS, type Game } from '../game/sim';
import type { CreatureLook } from '../game/types';
import { useMeta } from '../state/meta';
import { getGame } from '../state/session';
import { CreatureRig, type Dissect } from './CreatureRig';
import { PART_COMPONENTS } from './Parts';
import { SEA_MODELS } from './SeaCreatures';
import { GEO, glowMat, rimMaterial, stdMat } from './shared';

/** Re-render when one of the sim's entity lists changes membership. */
export function useVersion(key: keyof Game['versions']) {
  const [, force] = useState(0);
  const last = useRef(-1);
  useFrame(() => {
    const g = getGame();
    if (!g) return;
    const v = g.versions[key];
    if (v !== last.current) {
      last.current = v;
      force((x) => x + 1);
    }
  });
  return getGame();
}

const shadowMat = new THREE.MeshBasicMaterial({ color: '#000008', transparent: true, opacity: 0.35, depthWrite: false });

export function usePlayerLook(): CreatureLook {
  const custom = useMeta((s) => s.data.custom);
  return useMemo(() => {
    const pal = PALETTES.find((p) => p.id === custom.palette) ?? PALETTES[0];
    return { body: pal.body, glow: pal.glow, parts: [], eyes: custom.eyes, shape: custom.shape, pattern: custom.pattern };
  }, [custom]);
}

export function PlayerView() {
  const game = useVersion('parts');
  const baseLook = usePlayerLook();
  const shape = useFormShape();
  const look = useMemo(() => (shape ? { ...baseLook, shape } : baseLook), [baseLook, shape]);
  const g = useRef<THREE.Group>(null!);
  const shadow = useRef<THREE.Mesh>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const deathT = useRef(0);
  const [dissect, setDissect] = useState<Dissect | null>(null);
  useFrame((_, dt) => {
    const gm = getGame();
    if (!gm) return;
    const p = gm.player;
    const d = gm.dissect && performance.now() - gm.dissect.t0 < DISSECT_MS ? gm.dissect : null;
    if ((d?.t0 ?? 0) !== (dissect?.t0 ?? 0)) setDissect(d ? { ...d, ms: DISSECT_MS } : null);

    let s = p.visualSize;
    if (!p.alive) {
      deathT.current += dt;
      s *= Math.max(0, 1 - deathT.current * 1.5);
    } else deathT.current = 0;
    const dv = (gm.time - gm.devolveAt) / 1.2;
    if (dv >= 0 && dv < 1) {
      // shrink down, spin, then pop back to the smaller form
      const k = dv < 0.5 ? 1 - dv * 1.4 : 0.3 + (dv - 0.5) * 1.4 * (1 + Math.sin(dv * 30) * 0.15 * (1 - dv));
      s *= Math.max(0.05, k);
    }
    const ev = (gm.time - gm.evolveAt) / 1.0;
    if (ev >= 0 && ev < 1) s *= 1 + Math.sin(ev * Math.PI) * 0.6;
    const leap = gm.surfaced && p.dashTime > 0 ? Math.sin((1 - p.dashTime / 0.22) * Math.PI) * 2.5 : 0;
    g.current.position.set(p.x, p.y + leap, p.z);
    g.current.rotation.y = p.facing + (dv >= 0 && dv < 1 ? Math.sin(dv * Math.PI) * 12 : 0) + (ev >= 0 && ev < 1 ? ev * Math.PI * 4 : 0);
    if (dissect) g.current.rotation.y += ((performance.now() - dissect.t0) / DISSECT_MS) * Math.PI * 0.6; // slow turntable
    g.current.rotation.x = leap ? -0.6 : 0;
    g.current.scale.setScalar(Math.max(0.001, s));
    g.current.visible = !(p.iframes > 0 && p.iframes < 0.34 && Math.floor(p.anim.t * 30) % 2 === 0 && p.alive);
    const ground = gm.world.height(p.x, p.z);
    shadow.current.position.set(p.x, ground + 0.03, p.z);
    shadow.current.scale.setScalar(p.visualSize * 1.25);
    const night = gm.weather === 'bloom_night' ? 1 : 0;
    const bio = p.parts.includes('bioluminescence') ? 1 : 0;
    light.current.intensity = (0.8 + night * 6 + bio * 4) * Math.max(0.4, s);
    light.current.distance = 6 + s * 6 + bio * 4;
  });
  if (!game) return null;
  return (
    <>
      <group ref={g}>
        <CreatureRig look={look} parts={game.player.parts} anim={game.player.anim} grow isPlayer dissect={dissect} />
        <pointLight ref={light} color={look.glow} intensity={3} distance={10} decay={1.6} position={[0, 1.2, 0]} />
      </group>
      <mesh ref={shadow} geometry={GEO.circle} material={shadowMat} rotation={[-Math.PI / 2, 0, 0]} />
    </>
  );
}

function useFormShape() {
  const [v, set] = useState<CreatureLook['shape'] | null>('star');
  useFrame(() => {
    const s = getGame()?.form.shape ?? null;
    if (s !== v) set(s);
  });
  return v;
}

const killGlowBase = rimMaterial('#7dff9a') as THREE.ShaderMaterial;

// ground rings: green = you can kill it now, red = predator bigger than you
const ringKill = new THREE.MeshBasicMaterial({ color: '#7dff9a', toneMapped: false, transparent: true, depthWrite: false });
const ringDanger = new THREE.MeshBasicMaterial({ color: '#ff4f5c', toneMapped: false, transparent: true, depthWrite: false });

const hpBg = new THREE.MeshBasicMaterial({ color: '#05060c', transparent: true, opacity: 0.7, depthWrite: false });
const hpFill = new THREE.MeshBasicMaterial({ color: '#ff5c7a', toneMapped: false, depthWrite: false });
const hpFillElite = new THREE.MeshBasicMaterial({ color: '#ffd65c', toneMapped: false, depthWrite: false });

function CreatureView({ c }: { c: Creature }) {
  const g = useRef<THREE.Group>(null!);
  const shadow = useRef<THREE.Mesh>(null!);
  const bar = useRef<THREE.Group>(null!);
  const fill = useRef<THREE.Mesh>(null!);
  const glow = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const glowM = useMemo(() => killGlowBase.clone(), []);
  const { camera } = useThree();
  const flash = useMemo(() => () => c.hitFlash, [c]);
  useFrame(() => {
    const gm = getGame();
    if (!gm) return;
    const dist = camera.position.distanceTo(g.current.position);
    const visible = dist < 70;
    g.current.visible = visible;
    shadow.current.visible = visible;
    if (!visible) { ring.current.visible = false; return; }
    const spawn = 1 - Math.pow(1 - c.anim.alpha, 3);
    const p = gm.player;
    if (c.dead) {
      // kill animation: eaten = sucked into player; killed = pop, spin and flatten
      const t = Math.min(1, (gm.time - (c.deathAt ?? gm.time)) / 0.7);
      if (c.eaten) {
        g.current.position.set(c.x + (p.x - c.x) * t, c.y + Math.sin(t * Math.PI) * 0.6, c.z + (p.z - c.z) * t);
        g.current.scale.setScalar(c.size * Math.max(0.01, 1 - t));
        g.current.rotation.y += 0.4;
      } else {
        g.current.position.set(c.x, c.y + Math.sin(t * Math.PI) * 0.8 - t * 0.4, c.z);
        g.current.rotation.set(t * 3, c.facing + t * 8, 0);
        const pop = t < 0.2 ? 1 + t * 2 : 1.4 * (1 - (t - 0.2) / 0.8);
        g.current.scale.set(c.size * Math.max(0.01, pop), c.size * Math.max(0.01, pop * (1 - t * 0.7)), c.size * Math.max(0.01, pop));
      }
      glow.current.visible = false;
      ring.current.visible = false;
      if (bar.current) bar.current.visible = false;
      shadow.current.visible = false;
      return;
    }
    g.current.position.set(c.x, c.y, c.z);
    g.current.rotation.y = c.facing;
    g.current.scale.setScalar(c.size * Math.max(0.01, spawn));
    const killable = c.species !== 'leviathan' && c.state !== 'hidden' && (c.size < p.visualSize * 0.68 || c.hp <= p.stats.damage || (c.species === 'human' && gm.surfaced));
    glow.current.visible = killable;
    if (killable) glowM.uniforms.uStrength.value = 0.12 + (Math.sin(gm.time * 5) * 0.5 + 0.5) * 0.4;
    const ground = gm.world.height(c.x, c.z);
    const danger = !killable && c.state !== 'hidden' && c.damage > 0 && c.size >= p.visualSize * 0.9;
    ring.current.visible = killable || danger;
    if (killable || danger) {
      ring.current.material = killable ? ringKill : ringDanger;
      ring.current.position.set(c.x, ground + 0.05, c.z);
      ring.current.scale.setScalar(c.size * 1.25 * (1 + Math.sin(gm.time * 5) * 0.06));
    }
    shadow.current.position.set(c.x, ground + 0.03, c.z);
    const alt = Math.max(0, c.altitude);
    shadow.current.scale.setScalar(c.size * (1.2 + alt * 0.12) * (1 - c.anim.bury * 0.6));
    (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.35 / (1 + alt * 0.15);
    if (bar.current) {
      const show = c.hp < c.maxHp && c.species !== 'mote' && c.state !== 'hidden';
      bar.current.visible = show;
      if (show) {
        bar.current.position.set(c.x, c.y + c.size * 1.25 + 0.35, c.z);
        bar.current.quaternion.copy(camera.quaternion);
        const f = Math.max(0, c.hp / c.maxHp);
        fill.current.scale.x = f;
        fill.current.position.x = -(1 - f) * 0.5;
      }
    }
  });
  const Model = SEA_MODELS[c.species];
  const isBoss = c.species === 'leviathan';
  const barW = isBoss ? 0 : Math.max(0.8, c.size * 1.3);
  const shadowM = useMemo(() => shadowMat.clone(), []);
  return (
    <>
      <group ref={g}>
        {Model ? <Model anim={c.anim} flash={flash} /> : <CreatureRig look={c.look} parts={c.look.parts} anim={c.anim} flash={flash} menace={c.def.threat >= 2 && c.species !== 'human'} />}
        <mesh ref={glow} geometry={GEO.sphereLo} material={glowM} scale={1.15} visible={false} />
        {isBoss && <pointLight color="#ff5c7a" intensity={6} distance={14} position={[0, 1.5, 0]} />}
      </group>
      <mesh ref={shadow} geometry={GEO.circle} material={shadowM} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh ref={ring} geometry={GEO.ring} material={ringKill} rotation={[-Math.PI / 2, 0, 0]} visible={false} />
      {barW > 0 && (
        <group ref={bar} visible={false} renderOrder={10}>
          <mesh geometry={GEO.plane} material={hpBg} scale={[barW + 0.06, 0.14, 1]} />
          <group scale={[barW, 1, 1]}>
            <mesh ref={fill} geometry={GEO.plane} material={c.elite ? hpFillElite : hpFill} scale={[1, 0.09, 1]} position={[0, 0, 0.001]} />
          </group>
        </group>
      )}
    </>
  );
}

export function CreaturesView() {
  const game = useVersion('creatures');
  if (!game) return null;
  return (
    <>
      {game.creatures.map((c) => (
        <CreatureView key={c.id} c={c} />
      ))}
    </>
  );
}

function PickupView({ k }: { k: Pickup }) {
  const g = useRef<THREE.Group>(null!);
  const beam = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    const t = k.age;
    const pop = Math.min(1, t * 4);
    g.current.position.set(k.x, k.y + Math.sin(t * 3 + k.id) * 0.12 + (k.kind === 'gene' ? 0.6 : 0), k.z);
    g.current.rotation.y = t * 1.6;
    g.current.rotation.x = t * 0.9;
    const fade = k.life < 4 ? (Math.floor(k.life * 6) % 2 ? 0.5 : 1) : 1;
    g.current.scale.setScalar(pop * fade);
    if (beam.current) beam.current.scale.y = 6 + Math.sin(t * 4) * 0.5;
  });
  if (k.kind === 'gene') {
    return (
      <group>
        <group ref={g}>
          <mesh geometry={GEO.octa} material={stdMat('#ffd65c', { emissive: '#ffb33b', ei: 1.6, rough: 0.2, flat: true })} scale={0.45} />
          <mesh geometry={GEO.sphereLo} material={glowMat('#ffd65c', 0.25)} scale={0.9} />
        </group>
        <mesh ref={beam} geometry={GEO.cyl} material={glowMat('#ffd65c', 0.18)} position={[k.x, k.y, k.z]} scale={[0.25, 6, 0.25]} />
      </group>
    );
  }
  const size = k.kind === 'nutrient' ? 0.14 : 0.13 + Math.min(0.2, k.value * 0.02);
  return (
    <group ref={g}>
      <mesh geometry={GEO.ico} material={stdMat(k.color, { emissive: k.color, ei: 1.1, rough: 0.3, flat: true })} scale={size} />
      <mesh geometry={GEO.sphereLo} material={glowMat(k.color, 0.18)} scale={size * 2.4} />
    </group>
  );
}

export function PickupsView() {
  const game = useVersion('pickups');
  if (!game) return null;
  return (
    <>
      {game.pickups.map((k) => (
        <PickupView key={k.id} k={k} />
      ))}
    </>
  );
}

function ProjectileView({ p }: { p: Projectile }) {
  const g = useRef<THREE.Group>(null!);
  useFrame(() => {
    g.current.position.set(p.x, p.y, p.z);
    const s = p.radius * (1 + Math.sin(performance.now() * 0.02) * 0.1);
    g.current.scale.setScalar(s);
  });
  return (
    <group ref={g}>
      <mesh geometry={GEO.sphereLo} material={stdMat(p.color, { emissive: p.color, ei: 2, rough: 0.2 })} />
      <mesh geometry={GEO.sphereLo} material={glowMat(p.color, 0.3)} scale={2} />
    </group>
  );
}

export function ProjectilesView() {
  const game = useVersion('projectiles');
  if (!game) return null;
  return (
    <>
      {game.projectiles.map((p) => (
        <ProjectileView key={p.id} p={p} />
      ))}
    </>
  );
}

function GibView({ gib }: { gib: Gib }) {
  const g = useRef<THREE.Group>(null!);
  const anim = useMemo(() => newAnim(), []);
  const Comp = PART_COMPONENTS[gib.part];
  useFrame((_, dt) => {
    anim.t += dt * 3;
    anim.hurt = 1;
    g.current.position.set(gib.x, gib.y, gib.z);
    g.current.rotation.set(gib.rx, gib.rx * 0.5, gib.rz);
    g.current.scale.setScalar(gib.scale * Math.min(1, gib.life));
  });
  return (
    <group ref={g}>
      <group position={[0, -0.4, 0]}>
        <Comp color={gib.color} glow={gib.glow} anim={anim} />
      </group>
    </group>
  );
}

export function GibsView() {
  const game = useVersion('gibs');
  if (!game) return null;
  return (
    <>
      {game.gibs.map((g) => (
        <GibView key={g.id} gib={g} />
      ))}
    </>
  );
}

function TelegraphView({ t, game }: { t: Telegraph; game: Game }) {
  const outline = useRef<THREE.Mesh>(null!);
  const fill = useRef<THREE.Mesh>(null!);
  const g = useRef<THREE.Group>(null!);
  const mats = useMemo(
    () => ({
      line: new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
      fill: new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
    }),
    [t.color],
  );
  const y = game.world.height(t.x, t.z) + 0.08;
  useFrame(() => {
    const k = Math.min(1, t.t / Math.max(0.01, t.dur * (t.kind === 'lane' ? 0.5 : 1)));
    const pulse = 0.6 + Math.sin(t.t * 20) * 0.25;
    mats.line.opacity = pulse;
    if (t.kind === 'lane') {
      fill.current.scale.set(t.r * 2, t.length * k, 1);
      fill.current.position.z = (t.length * k) / 2;
    } else {
      fill.current.scale.setScalar(Math.max(0.01, t.r * k));
    }
    if (t.kind === 'dot') g.current.position.y = game.world.height(t.x, t.z) + 0.08;
  });
  if (t.kind === 'lane') {
    return (
      <group ref={g} position={[t.x, y, t.z]} rotation={[0, t.angle, 0]}>
        <mesh ref={outline} geometry={GEO.plane} material={mats.fill} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, t.length / 2]} scale={[t.r * 2, t.length, 1]} />
        <mesh ref={fill} geometry={GEO.plane} material={mats.line} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} />
      </group>
    );
  }
  return (
    <group ref={g} position={[t.x, y, t.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh ref={outline} geometry={GEO.ring} material={mats.line} scale={t.r} />
      <mesh ref={fill} geometry={GEO.circle} material={mats.fill} />
    </group>
  );
}

export function TelegraphsView() {
  const game = useVersion('telegraphs');
  if (!game) return null;
  return (
    <>
      {game.telegraphs.map((t) => (
        <TelegraphView key={t.id} t={t} game={game} />
      ))}
    </>
  );
}

const inkMat = new THREE.MeshStandardMaterial({ color: '#140a24', emissive: '#2a1a4a', emissiveIntensity: 0.3, transparent: true, opacity: 0.75, roughness: 1, depthWrite: false });

function InkView({ c, game }: { c: InkCloud; game: Game }) {
  const g = useRef<THREE.Group>(null!);
  const puffs = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, d: 0.4 + (i % 3) * 0.6, s: 1.2 + (i % 4) * 0.4, y: (i % 3) * 0.5 })), []);
  const mat = useMemo(() => inkMat.clone(), []);
  useFrame(() => {
    const k = c.life / c.maxLife;
    const grow = Math.min(1, (c.maxLife - c.life) * 4);
    g.current.scale.setScalar(grow * (0.8 + (1 - k) * 0.4));
    g.current.rotation.y += 0.004;
    mat.opacity = 0.75 * Math.min(1, k * 2.5);
  });
  return (
    <group ref={g} position={[c.x, game.world.height(c.x, c.z) + 0.8, c.z]}>
      {puffs.map((p, i) => (
        <mesh key={i} geometry={GEO.sphereLo} material={mat} position={[Math.cos(p.a) * p.d * 2, p.y, Math.sin(p.a) * p.d * 2]} scale={p.s} />
      ))}
    </group>
  );
}

export function InkView_() {
  const game = useVersion('clouds');
  if (!game) return null;
  return (
    <>
      {game.clouds.map((c) => (
        <InkView key={c.id} c={c} game={game} />
      ))}
    </>
  );
}

function ShockView({ s, game }: { s: Shockwave; game: Game }) {
  const m = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 1, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), [s.color]);
  const ringGeo = useMemo(() => new THREE.RingGeometry(0.8, 1, 48), []);
  useFrame(() => {
    const k = s.t / s.dur;
    const e = 1 - Math.pow(1 - k, 3);
    m.current.scale.setScalar(Math.max(0.01, s.maxR * e));
    mat.opacity = (1 - k) * 0.9;
  });
  return <mesh ref={m} geometry={ringGeo} material={mat} position={[s.x, game.world.height(s.x, s.z) + 0.25, s.z]} rotation={[-Math.PI / 2, 0, 0]} />;
}

export function ShockwavesView() {
  const game = useVersion('shockwaves');
  if (!game) return null;
  return (
    <>
      {game.shockwaves.map((s) => (
        <ShockView key={s.id} s={s} game={game} />
      ))}
    </>
  );
}
