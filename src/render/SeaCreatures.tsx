/** Procedural models of real ocean animals for NPC species. Each fits roughly a unit sphere, faces +z. */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Anim } from '../game/entities';
import type { SpeciesId } from '../game/types';
import { GEO, glowMat, skinTexture, surfacePoints, quatFromNormal } from './shared';

export interface SeaProps { anim: Anim; flash?: () => number }

const EYE = new THREE.MeshStandardMaterial({ color: '#05060a', roughness: 0.1, metalness: 0.4 });
const TOOTH = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.3 });
const PI = Math.PI;

type MatSpec = [string, THREE.MeshPhysicalMaterialParameters?];
/** Per-instance materials that flash white when hurt and brighten during an attack windup. */
function useMats(p: SeaProps, specs: MatSpec[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mats = useMemo(() => specs.map(([color, o]) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.5, emissive: '#ffffff', emissiveIntensity: 0, ...o })), []);
  useFrame(() => {
    const k = Math.max(p.flash?.() ?? 0, p.anim.hurt * 0.8, p.anim.windup * 0.5);
    for (const m of mats) m.emissiveIntensity = k * 1.2;
  });
  return mats;
}
const wag = (a: Anim, k = 1) => Math.sin(a.t * (5 + a.speed * 8)) * (0.25 + a.speed * 0.25) * k;

function Eyes({ x, y, z, r }: { x: number; y: number; z: number; r: number }) {
  return (
    <>
      <mesh geometry={GEO.sphereLo} material={EYE} position={[x, y, z]} scale={r} />
      <mesh geometry={GEO.sphereLo} material={EYE} position={[-x, y, z]} scale={r} />
    </>
  );
}

// ───────────────────────── fish (anchovy, swordfish, orca)
function Fish({ back, belly, len = 1, w = 0.4, h = 0.5, dorsal = 0.4, bill = 0, flukes = false, pect = 0.3, tailK = 1, children, ...p }: SeaProps & {
  back: string; belly: string; len?: number; w?: number; h?: number; dorsal?: number; bill?: number; flukes?: boolean; pect?: number; tailK?: number; children?: ReactNode;
}) {
  const [mb, mbe, mf] = useMats(p, [[back], [belly], [back, { side: THREE.DoubleSide }]]);
  const tail = useRef<THREE.Group>(null!);
  useFrame(() => { tail.current.rotation.y = wag(p.anim); });
  return (
    <group>
      <mesh geometry={GEO.sphere} material={mb} scale={[w, h, len]} castShadow />
      <mesh geometry={GEO.sphere} material={mbe} position={[0, -h * 0.18, 0.02]} scale={[w * 0.96, h * 0.82, len * 0.96]} />
      <Eyes x={w * 0.72} y={h * 0.18} z={len * 0.68} r={0.06 + w * 0.08} />
      {dorsal > 0 && <mesh geometry={GEO.cone} material={mf} position={[0, h * 0.8, -len * 0.05]} rotation={[-0.55, 0, 0]} scale={[0.04, dorsal, len * 0.3]} />}
      {[1, -1].map((s) => (
        <mesh key={s} geometry={GEO.cone} material={mf} position={[s * w * 0.85, -h * 0.35, len * 0.3]} rotation={[0.5, 0, -s * 1.9]} scale={[0.03, pect, 0.15]} />
      ))}
      {bill > 0 && <mesh geometry={GEO.cone} material={mb} position={[0, h * 0.05, len * 0.9]} rotation={[PI / 2, 0, 0]} scale={[0.05, bill, 0.05]} />}
      <group ref={tail} position={[0, 0, -len * 0.9]}>
        <group rotation={[0, 0, flukes ? PI / 2 : 0]}>
          <mesh geometry={GEO.cone} material={mf} rotation={[-PI / 2 - 0.55, 0, 0]} scale={[0.05, 0.7 * tailK, 0.45 * tailK]} />
          <mesh geometry={GEO.cone} material={mf} rotation={[-PI / 2 + 0.55, 0, 0]} scale={[0.05, 0.7 * tailK, 0.45 * tailK]} />
        </group>
      </group>
      {children}
    </group>
  );
}

const Anchovy = (p: SeaProps) => <Fish {...p} back="#3e5f80" belly="#dde6ee" len={1} w={0.26} h={0.36} dorsal={0.25} pect={0.2} />;
const Swordfish = (p: SeaProps) => <Fish {...p} back="#2a4a7a" belly="#c8d4e0" len={1.2} w={0.32} h={0.46} dorsal={0.75} bill={1.2} tailK={1.3} />;
function Orca(p: SeaProps) {
  const white = useMats(p, [['#f4f4f8']])[0];
  return (
    <Fish {...p} back="#121218" belly="#f2f2f6" len={1.3} w={0.58} h={0.62} dorsal={1.0} flukes pect={0.55} tailK={1.2}>
      {[1, -1].map((s) => (
        <mesh key={s} geometry={GEO.sphere} material={white} position={[s * 0.44, 0.24, 0.72]} rotation={[0, s * 0.4, 0]} scale={[0.12, 0.1, 0.24]} />
      ))}
    </Fish>
  );
}

// ───────────────────────── crustaceans (krill, shrimp, pistol shrimp)
function Crustacean({ color, segs = 6, len = 1, curl = 0.25, antenna = 1.4, claws = 0, bigClaw = false, ...p }: SeaProps & {
  color: string; segs?: number; len?: number; curl?: number; antenna?: number; claws?: number; bigClaw?: boolean;
}) {
  const [m, mThin] = useMats(p, [[color, { clearcoat: 0.9, transparent: true, opacity: 0.92 }], [color]]);
  const ant = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Group>(null!);
  const legs = useRef<THREE.Group>(null!);
  useFrame(() => {
    const a = p.anim;
    ant.current.rotation.x = Math.sin(a.t * 3) * 0.12;
    tail.current.rotation.x = Math.sin(a.t * 4) * 0.12 + a.fear * 0.5;
    legs.current.children.forEach((l, i) => (l.rotation.x = PI + Math.sin(a.t * 12 + i) * 0.35));
  });
  const seg = Array.from({ length: segs }, (_, i) => {
    const t = i / (segs - 1);
    return { z: len * (0.6 - t * 1.4), y: -curl * t * t, r: 0.4 * (1 - t * 0.55) };
  });
  const end = seg[segs - 1];
  const clawArm = (s: number, k: number) => (
    <group key={s} position={[s * 0.25, -0.12, len * 0.55]}>
      <mesh geometry={GEO.cyl} material={mThin} rotation={[PI / 2, 0, 0]} scale={[0.04 * k, 0.35, 0.04 * k]} />
      <mesh geometry={GEO.sphere} material={m} position={[0, 0, 0.45]} scale={[0.12 * k, 0.1 * k, 0.2 * k]} />
      <mesh geometry={GEO.cone} material={m} position={[0, 0.03 * k, 0.55 + 0.1 * k]} rotation={[PI / 2, 0, 0]} scale={[0.05 * k, 0.2 * k, 0.04 * k]} />
      <mesh geometry={GEO.cone} material={m} position={[0, -0.03 * k, 0.55 + 0.1 * k]} rotation={[PI / 2, 0, 0]} scale={[0.04 * k, 0.17 * k, 0.03 * k]} />
    </group>
  );
  return (
    <group>
      {seg.map((s, i) => <mesh key={i} geometry={GEO.sphere} material={m} position={[0, s.y, s.z]} scale={[s.r * 1.05, s.r, s.r * 1.2]} castShadow={i === 0} />)}
      <Eyes x={0.24} y={0.12} z={len * 0.85} r={0.07} />
      <mesh geometry={GEO.cone} material={m} position={[0, 0.05, len * 0.85]} rotation={[PI / 2, 0, 0]} scale={[0.05, 0.3, 0.03]} />
      <group ref={ant} position={[0, 0.08, len * 0.9]}>
        {[1, -1].map((s) => <mesh key={s} geometry={GEO.cyl} material={mThin} rotation={[1.2, s * 0.35, 0]} scale={[0.012, antenna, 0.012]} />)}
      </group>
      <group ref={legs}>
        {[0, 1, 2, 3].flatMap((i) => [1, -1].map((s) => {
          const g = seg[Math.min(segs - 1, i)];
          return <mesh key={i + '' + s} geometry={GEO.cyl} material={mThin} position={[s * 0.12, g.y - g.r * 0.6, g.z]} rotation={[PI, 0, s * 0.3]} scale={[0.018, 0.35, 0.018]} />;
        }))}
      </group>
      <group ref={tail} position={[0, end.y, end.z - end.r * 0.8]}>
        {[-0.5, 0, 0.5].map((ry) => <mesh key={ry} geometry={GEO.cone} material={m} rotation={[-PI / 2, ry, 0]} scale={[0.14, 0.35, 0.03]} />)}
      </group>
      {claws > 0 && [1, -1].map((s) => clawArm(s, bigClaw && s === 1 ? 2.2 : claws))}
    </group>
  );
}
const Krill = (p: SeaProps) => <Crustacean {...p} color="#ff8c78" len={0.95} curl={0.2} antenna={1.0} />;
const Shrimp = (p: SeaProps) => <Crustacean {...p} color="#ff9a8a" len={1} curl={0.4} antenna={1.6} />;
const PistolShrimp = (p: SeaProps) => <Crustacean {...p} color="#7ad04a" len={1} curl={0.15} antenna={1.0} claws={0.8} bigClaw />;

// ───────────────────────── crab
function Crab(p: SeaProps) {
  const [m, dark] = useMats(p, [['#d0583a', { clearcoat: 0.8 }], ['#a8402a']]);
  const legs = useRef<THREE.Group>(null!);
  const claws = useRef<THREE.Group>(null!);
  useFrame(() => {
    const a = p.anim;
    legs.current.children.forEach((l, i) => (l.rotation.x = Math.sin(a.t * (4 + a.speed * 10) + i * 1.3) * 0.3));
    claws.current.children.forEach((c, i) => (c.rotation.y = (i ? 1 : -1) * (0.2 + a.attack * 0.6 + a.windup * 0.4)));
  });
  return (
    <group>
      <mesh geometry={GEO.sphere} material={m} scale={[1, 0.42, 0.78]} castShadow />
      <group ref={legs}>
        {[-0.4, -0.15, 0.1, 0.35].flatMap((z) => [1, -1].map((s) => (
          <group key={z + '' + s} position={[s * 0.75, -0.05, z]}>
            <mesh geometry={GEO.cyl} material={dark} rotation={[0, 0, -s * (PI / 2 + 0.9)]} scale={[0.055, 1.15, 0.055]} />
          </group>
        )))}
      </group>
      <group ref={claws}>
        {[1, -1].map((s) => (
          <group key={s} position={[s * 0.55, 0, 0.5]}>
            <mesh geometry={GEO.cyl} material={dark} rotation={[PI / 2, 0, 0]} scale={[0.07, 0.45, 0.07]} />
            <mesh geometry={GEO.sphere} material={m} position={[s * 0.08, 0, 0.6]} scale={[0.24, 0.17, 0.3]} />
            <mesh geometry={GEO.cone} material={dark} position={[s * 0.08, 0.05, 0.82]} rotation={[PI / 2, 0, 0]} scale={[0.08, 0.3, 0.06]} />
            <mesh geometry={GEO.cone} material={dark} position={[s * 0.08, -0.06, 0.82]} rotation={[PI / 2, 0, 0]} scale={[0.06, 0.24, 0.05]} />
          </group>
        ))}
      </group>
      {[1, -1].map((s) => (
        <group key={s} position={[s * 0.18, 0.25, 0.62]}>
          <mesh geometry={GEO.cyl} material={dark} scale={[0.03, 0.25, 0.03]} />
          <mesh geometry={GEO.sphereLo} material={EYE} position={[0, 0.27, 0]} scale={0.06} />
        </group>
      ))}
    </group>
  );
}

// ───────────────────────── giant isopod
function Isopod(p: SeaProps) {
  const [m, dark] = useMats(p, [['#b8b0c8', { clearcoat: 0.8 }], ['#8a8098']]);
  const legs = useRef<THREE.Group>(null!);
  useFrame(() => legs.current.children.forEach((l, i) => (l.rotation.x = PI + Math.sin(p.anim.t * (5 + p.anim.speed * 10) + i) * 0.3)));
  const plates = Array.from({ length: 7 }, (_, i) => -0.8 + i * 0.27);
  return (
    <group position={[0, -0.3, 0]}>
      {plates.map((z, i) => <mesh key={i} geometry={GEO.sphere} material={m} position={[0, 0.12 * (1 - (z / 0.9) ** 2), z]} scale={[0.72, 0.36, 0.2]} castShadow={i === 3} />)}
      <mesh geometry={GEO.sphere} material={dark} position={[0, 0, 0.92]} scale={[0.38, 0.22, 0.18]} />
      <Eyes x={0.3} y={0.05} z={0.95} r={0.06} />
      {[1, -1].map((s) => <mesh key={s} geometry={GEO.cyl} material={dark} position={[s * 0.15, 0, 1.0]} rotation={[1.3, 0, -s * 0.6]} scale={[0.02, 0.7, 0.02]} />)}
      <group ref={legs}>
        {plates.slice(1, 6).flatMap((z) => [1, -1].map((s) => (
          <mesh key={z + '' + s} geometry={GEO.cyl} material={dark} position={[s * 0.45, -0.1, z]} rotation={[PI, 0, s * 0.5]} scale={[0.03, 0.55, 0.03]} />
        )))}
      </group>
      {[-0.4, 0.4].map((x) => <mesh key={x} geometry={GEO.cone} material={dark} position={[x * 0.5, 0, -0.95]} rotation={[-PI / 2, x * 0.6, 0]} scale={[0.1, 0.35, 0.03]} />)}
    </group>
  );
}

// ───────────────────────── jellyfish
function Jelly(p: SeaProps) {
  const [bell, gonad, tent] = useMats(p, [
    ['#e8b8ff', { transparent: true, opacity: 0.45, roughness: 0.1, transmission: 0.3, side: THREE.DoubleSide }],
    ['#ff8ad8', { transparent: true, opacity: 0.8 }],
    ['#f4dcff', { transparent: true, opacity: 0.55 }],
  ]);
  const b = useRef<THREE.Mesh>(null!);
  const tents = useRef<THREE.Group>(null!);
  useFrame(() => {
    const k = Math.sin(p.anim.t * 3);
    b.current.scale.set(1 - k * 0.08, 0.6 + k * 0.08, 1 - k * 0.08);
    tents.current.children.forEach((t, i) => { t.rotation.x = PI + Math.sin(p.anim.t * 2 + i) * 0.18; });
  });
  return (
    <group position={[0, 0.2, 0]}>
      <mesh ref={b} geometry={GEO.sphere} material={bell} />
      {[0, 1, 2, 3].map((i) => <mesh key={i} geometry={GEO.torus} material={gonad} position={[Math.cos(i * PI / 2) * 0.25, 0.25, Math.sin(i * PI / 2) * 0.25]} rotation={[PI / 2, 0, 0]} scale={0.14} />)}
      <group ref={tents}>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * PI * 2;
          return <mesh key={i} geometry={GEO.cyl} material={tent} position={[Math.cos(a) * 0.85, -0.05, Math.sin(a) * 0.85]} scale={[0.012, 1.3, 0.012]} />;
        })}
        {[0, 1, 2, 3].map((i) => <mesh key={'o' + i} geometry={GEO.cyl} material={gonad} position={[Math.cos(i * PI / 2 + 0.7) * 0.15, -0.1, Math.sin(i * PI / 2 + 0.7) * 0.15]} scale={[0.05, 0.9, 0.05]} />)}
      </group>
    </group>
  );
}

// ───────────────────────── moray eel
function Moray(p: SeaProps) {
  const [m, jaw] = useMats(p, [['#6a7a3a', { map: skinTexture('spots') }], ['#4a5628']]);
  const segs = useRef<THREE.Group>(null!);
  const lower = useRef<THREE.Mesh>(null!);
  const N = 9;
  useFrame(() => {
    const a = p.anim;
    segs.current.children.forEach((s, i) => { s.position.x = Math.sin(a.t * (4 + a.speed * 6) - i * 0.7) * 0.06 * i; });
    lower.current.rotation.x = 0.15 + a.attack * 0.5 + a.windup * 0.4;
  });
  return (
    <group>
      <group ref={segs}>
        {Array.from({ length: N }, (_, i) => {
          const r = 0.32 * (1 - (i / N) * 0.7);
          return <mesh key={i} geometry={GEO.sphere} material={m} position={[0, 0, 0.75 - i * 0.24]} scale={[r * 0.85, r, r * 1.3]} castShadow={i === 0} />;
        })}
      </group>
      <mesh ref={lower} geometry={GEO.sphere} material={jaw} position={[0, -0.14, 0.95]} scale={[0.2, 0.08, 0.3]} />
      {[-0.1, 0, 0.1].map((x) => <mesh key={x} geometry={GEO.coneLo} material={TOOTH} position={[x, -0.06, 1.12]} rotation={[PI, 0, 0]} scale={[0.02, 0.08, 0.02]} />)}
      <Eyes x={0.18} y={0.15} z={1.0} r={0.05} />
    </group>
  );
}

// ───────────────────────── pufferfish
function Puffer(p: SeaProps) {
  const [m, belly, fin] = useMats(p, [['#d8c060', { map: skinTexture('spots') }], ['#f4ecd0'], ['#e8d070', { side: THREE.DoubleSide, transparent: true, opacity: 0.8 }]]);
  const g = useRef<THREE.Group>(null!);
  const spikes = useMemo(() => surfacePoints(30, 7, -0.6), []);
  useFrame(() => g.current.scale.setScalar(0.8 + Math.min(1, p.anim.fear + p.anim.hurt + p.anim.windup) * 0.3));
  return (
    <group ref={g}>
      <mesh geometry={GEO.sphere} material={m} scale={0.85} castShadow />
      <mesh geometry={GEO.sphere} material={belly} position={[0, -0.12, 0.02]} scale={[0.82, 0.72, 0.82]} />
      {spikes.map((v, i) => <mesh key={i} geometry={GEO.coneLo} material={belly} position={v.clone().multiplyScalar(0.82)} quaternion={quatFromNormal(v)} scale={[0.04, 0.2, 0.04]} />)}
      <Eyes x={0.42} y={0.3} z={0.6} r={0.11} />
      <mesh geometry={GEO.sphere} material={belly} position={[0, -0.05, 0.85]} scale={[0.1, 0.08, 0.06]} />
      <mesh geometry={GEO.cone} material={fin} position={[0, 0, -0.8]} rotation={[-PI / 2, 0, 0]} scale={[0.05, 0.35, 0.3]} />
      {[1, -1].map((s) => <mesh key={s} geometry={GEO.cone} material={fin} position={[s * 0.75, 0, 0.2]} rotation={[0, 0, -s * 1.8]} scale={[0.03, 0.25, 0.15]} />)}
    </group>
  );
}

// ───────────────────────── squid (reef squid, humboldt squid)
function Squid({ color, ...p }: SeaProps & { color: string }) {
  const [m, fin] = useMats(p, [[color, { map: skinTexture('spots'), clearcoat: 0.9 }], [color, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }]]);
  const arms = useRef<THREE.Group>(null!);
  useFrame(() => {
    const a = p.anim;
    arms.current.children.forEach((c, i) => { c.rotation.x = PI / 2 + Math.sin(a.t * 4 + i) * 0.15 - a.attack * 0.3; });
  });
  return (
    <group>
      <mesh geometry={GEO.sphere} material={m} position={[0, 0.05, -0.35]} scale={[0.36, 0.36, 0.85]} castShadow />
      <mesh geometry={GEO.cone} material={m} position={[0, 0.05, -1.0]} rotation={[-PI / 2, 0, 0]} scale={[0.2, 0.25, 0.2]} />
      {[1, -1].map((s) => <mesh key={s} geometry={GEO.cone} material={fin} position={[0, 0.05, -0.9]} rotation={[0, 0, -s * PI / 2]} scale={[0.25, 0.45, 0.02]} />)}
      <mesh geometry={GEO.sphere} material={m} position={[0, 0, 0.5]} scale={[0.3, 0.28, 0.25]} />
      <Eyes x={0.24} y={0.08} z={0.52} r={0.1} />
      <group ref={arms}>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * PI * 2;
          const long = i === 2 || i === 7;
          return <mesh key={i} geometry={GEO.cylTaper} material={m} position={[Math.cos(a) * 0.12, Math.sin(a) * 0.1 - 0.02, 0.65]} rotation={[PI / 2, 0, 0]} scale={[0.035, long ? 1.0 : 0.6, 0.035]} />;
        })}
      </group>
    </group>
  );
}
const ReefSquid = (p: SeaProps) => <Squid {...p} color="#c87890" />;
const Humboldt = (p: SeaProps) => <Squid {...p} color="#d8402a" />;

// ───────────────────────── anglerfish
function Angler(p: SeaProps) {
  const [m, jaw, fin] = useMats(p, [['#3a2c38', { roughness: 0.7, clearcoat: 0.2 }], ['#2a2028'], ['#3a2c38', { side: THREE.DoubleSide }]]);
  const lure = useRef<THREE.Mesh>(null!);
  const lower = useRef<THREE.Group>(null!);
  const lureM = glowMat('#7dffd8');
  useFrame(() => {
    const a = p.anim;
    lure.current.scale.setScalar(0.12 * (1 + Math.sin(a.t * 2.4) * 0.3));
    lower.current.rotation.x = 0.1 + a.attack * 0.6 + a.windup * 0.5;
  });
  return (
    <group>
      <mesh geometry={GEO.sphere} material={m} scale={[0.85, 0.75, 0.9]} castShadow />
      <group ref={lower} position={[0, -0.2, 0.1]}>
        <mesh geometry={GEO.sphere} material={jaw} position={[0, -0.15, 0.3]} scale={[0.8, 0.28, 0.65]} />
        {[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((x) => <mesh key={x} geometry={GEO.coneLo} material={TOOTH} position={[x, 0, 0.85 - Math.abs(x) * 0.5]} scale={[0.03, 0.2, 0.03]} />)}
      </group>
      {[-0.4, -0.2, 0, 0.2, 0.4].map((x) => <mesh key={x} geometry={GEO.coneLo} material={TOOTH} position={[x, -0.05, 0.85 - Math.abs(x) * 0.5]} rotation={[PI, 0, 0]} scale={[0.025, 0.16, 0.025]} />)}
      <Eyes x={0.4} y={0.35} z={0.6} r={0.06} />
      <mesh geometry={GEO.cyl} material={m} position={[0, 0.7, 0.3]} rotation={[0.7, 0, 0]} scale={[0.025, 0.75, 0.025]} />
      <mesh ref={lure} geometry={GEO.sphereLo} material={lureM} position={[0, 0.7 + 0.75 * Math.cos(0.7), 0.3 + 0.75 * Math.sin(0.7)]} />
      <mesh geometry={GEO.cone} material={fin} position={[0, 0, -0.85]} rotation={[-PI / 2, 0, 0]} scale={[0.04, 0.4, 0.35]} />
      {[1, -1].map((s) => <mesh key={s} geometry={GEO.cone} material={fin} position={[s * 0.75, -0.2, 0]} rotation={[0, 0, -s * 1.9]} scale={[0.03, 0.3, 0.2]} />)}
    </group>
  );
}

// ───────────────────────── gannet (seabird)
function Gannet(p: SeaProps) {
  const [white, head, beak, black] = useMats(p, [['#f4f2ea'], ['#f0d890'], ['#8a9aac'], ['#1a1a1e']]);
  const wings = useRef<THREE.Group>(null!);
  useFrame(() => {
    const a = p.anim;
    const fold = Math.min(1, a.attack + a.windup);
    const flap = Math.sin(a.t * 8) * 0.5 * (1 - fold);
    wings.current.children.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (flap - fold * 1.2); });
  });
  return (
    <group>
      <mesh geometry={GEO.sphere} material={white} scale={[0.38, 0.36, 0.85]} castShadow />
      <mesh geometry={GEO.sphere} material={head} position={[0, 0.22, 0.78]} scale={0.27} />
      <mesh geometry={GEO.cone} material={beak} position={[0, 0.18, 0.98]} rotation={[PI / 2, 0, 0]} scale={[0.07, 0.55, 0.07]} />
      <Eyes x={0.17} y={0.3} z={0.92} r={0.04} />
      <mesh geometry={GEO.cone} material={white} position={[0, 0.05, -0.75]} rotation={[-PI / 2, 0, 0]} scale={[0.15, 0.45, 0.04]} />
      <group ref={wings}>
        {[1, -1].map((s) => (
          <group key={s} position={[s * 0.3, 0.12, 0.1]}>
            <mesh geometry={GEO.box} material={white} position={[s * 0.75, 0, 0]} scale={[1.5, 0.04, 0.42]} />
            <mesh geometry={GEO.box} material={black} position={[s * 1.65, 0, -0.02]} scale={[0.4, 0.045, 0.36]} />
          </group>
        ))}
      </group>
    </group>
  );
}

// ───────────────────────── phytoplankton (diatom)
function Diatom(p: SeaProps) {
  const [shell, chloro] = useMats(p, [['#8ad8a0', { transparent: true, opacity: 0.55, roughness: 0.1 }], ['#3a9a50']]);
  const g = useRef<THREE.Group>(null!);
  useFrame((_, dt) => { g.current.rotation.y += dt * 0.6; });
  return (
    <group ref={g}>
      <mesh geometry={GEO.cyl} material={shell} position={[0, -0.15, 0]} scale={[0.85, 0.3, 0.85]} />
      <mesh geometry={GEO.torus} material={chloro} rotation={[PI / 2, 0, 0]} scale={0.86} />
      {[0, 1, 2, 3, 4].map((i) => <mesh key={i} geometry={GEO.sphereLo} material={chloro} position={[Math.cos(i * 1.26) * 0.45, 0, Math.sin(i * 1.26) * 0.45]} scale={0.14} />)}
    </group>
  );
}

/** Species with a bespoke real-animal model. Others (humans) fall back to the generic rig. */
export const SEA_MODELS: Partial<Record<SpeciesId, (p: SeaProps) => JSX.Element>> = {
  amoeba: Diatom, mote: Krill, minnow: Anchovy, shrimp: Shrimp, jelly: Jelly, crab: Crab, eel: Moray, puffer: Puffer,
  squid: ReefSquid, grazer: Isopod, skitter: Humboldt, spitter: PistolShrimp, glider: Gannet, lurker: Angler, brute: Swordfish, leviathan: Orca,
};
