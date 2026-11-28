/** A procedurally animated organism: squashy body, expressive eyes, and mounted mutation parts. */
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { MUTATIONS } from '../game/mutations';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Anim } from '../game/entities';
import type { CreatureLook, MutationId } from '../game/types';
import { PART_COMPONENTS } from './Parts';
import { GEO, SHAPE_SCALE, rimMaterial, scaleBump, skinTexture, stdMat } from './shared';

const WHITE = new THREE.Color('#ffffff');

function eyeLayout(n: number): [number, number][] {
  switch (n) {
    case 0: return [];
    case 1: return [[0, 0.38]];
    case 2: return [[-0.4, 0.33], [0.4, 0.33]];
    case 3: return [[-0.48, 0.28], [0, 0.5], [0.48, 0.28]];
    case 4: return [[-0.45, 0.22], [0.45, 0.22], [-0.2, 0.55], [0.2, 0.55]];
    default: return [[-0.6, 0.2], [-0.3, 0.45], [0, 0.6], [0.3, 0.45], [0.6, 0.2]];
  }
}

export interface Dissect { t0: number; part: MutationId; evolved: string | null; ms: number }

/** 0→1 burst out, hold, 1→0 snap back. */
function explodeK(d: Dissect) {
  const t = (performance.now() - d.t0) / d.ms;
  if (t < 0 || t >= 1) return 0;
  const out = Math.min(1, t / 0.18), back = Math.min(1, Math.max(0, (t - 0.82) / 0.18));
  return (1 - Math.pow(1 - out, 3)) * (1 - back * back);
}

function PartMount({ id, grow, dissect, children }: { id: MutationId; grow: boolean; dissect?: Dissect | null; children: ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  const label = useRef<THREE.Group>(null!);
  const dir = useRef<THREE.Vector3 | null>(null);
  const start = useRef<number>(grow ? performance.now() : -1e9);
  useFrame(() => {
    if (dissect) {
      if (!dir.current) {
        // measure where this part sits on the body, at full size, in rig space
        start.current = -1e9;
        g.current.position.set(0, 0, 0);
        g.current.scale.setScalar(1);
        g.current.updateWorldMatrix(true, true);
        const c = new THREE.Box3().setFromObject(g.current).getCenter(new THREE.Vector3());
        g.current.parent!.worldToLocal(c);
        dir.current = c.lengthSq() > 0.0025 ? c.clone().normalize() : new THREE.Vector3(0, 1, 0);
        label.current.position.copy(c).addScaledVector(dir.current, 0.35);
      }
      g.current.position.copy(dir.current).multiplyScalar(explodeK(dissect) * 1.1);
      return;
    }
    if (dir.current) { dir.current = null; g.current.position.set(0, 0, 0); }
    const t = (performance.now() - start.current) / 900;
    if (t >= 1) {
      if (g.current.scale.x !== 1) g.current.scale.setScalar(1);
      return;
    }
    // elastic overshoot: parts burst out of the body
    const e = t <= 0 ? 0 : 1 + Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) * -1;
    g.current.scale.setScalar(Math.max(0.001, e));
  });
  const def = MUTATIONS[id];
  const fresh = dissect?.part === id;
  return (
    <group ref={g} name={id}>
      {children}
      <group ref={label}>
        {dissect && (
          <Html center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <div className={`dissect-tag ${fresh ? 'dissect-new' : ''}`} style={{ borderColor: def.color, animationDelay: fresh ? '0ms' : '120ms' }}>
              <div className="font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: def.color }}>{fresh ? 'New · ' : ''}{def.rarity}</div>
              <div className="font-serif text-[14px] font-semibold leading-tight">{def.name}</div>
              <div className="text-[11px] opacity-75">{def.upsides[0]}</div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

export interface RigProps {
  look: CreatureLook;
  parts: MutationId[];
  anim: Anim;
  flash?: () => number;
  grow?: boolean;
  isPlayer?: boolean;
  menace?: boolean;
  dissect?: Dissect | null;
}

export function CreatureRig({ look, parts, anim, flash, grow = false, isPlayer = false, menace = false, dissect = null }: RigProps) {
  const body = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const pupils = useRef<(THREE.Mesh | null)[]>([]);
  const mouth = useRef<THREE.Mesh>(null!);
  const blink = useRef({ next: 2 + Math.random() * 3, t: 0 });

  const shimmer = parts.includes('camouflage');
  const bodyMat = useMemo(() => {
    const smooth = look.shape === 'tall';
    const m = new THREE.MeshPhysicalMaterial({
      color: look.body,
      emissive: look.glow,
      emissiveIntensity: 0.015,
      roughness: smooth ? 0.8 : 0.42,
      metalness: 0,
      map: skinTexture(look.pattern),
      bumpMap: smooth ? null : scaleBump(),
      bumpScale: 1.2,
      clearcoat: smooth ? 0 : 0.7,
      clearcoatRoughness: 0.35,
      sheen: 0.5,
      sheenColor: new THREE.Color(look.glow),
      sheenRoughness: 0.7,
      transparent: shimmer,
    });
    return m;
  }, [look.body, look.glow, look.pattern, shimmer]);
  const glowColor = useMemo(() => new THREE.Color(look.glow), [look.glow]);
  const rim = rimMaterial(look.glow);
  const eyeWhite = useMemo(() => new THREE.MeshPhysicalMaterial({ color: isPlayer ? '#e8f0f2' : menace ? '#d8a020' : '#c89a3a', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }), [isPlayer]);
  const pupilMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#05060a', roughness: 0.05, metalness: 0.3, emissive: '#ff2040', emissiveIntensity: 0 }), []);
  const mouthMat = stdMat('#1a0a0e', { emissive: '#000000', ei: 0, rough: 0.7 });
  const shine = stdMat('#ffffff', { emissive: '#ffffff', ei: 2.5 });
  const tooth = stdMat('#efe6d2', { emissive: '#000000', ei: 0, rough: 0.3 });
  const brow = useMemo(() => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(look.body).multiplyScalar(0.45), roughness: 0.5, clearcoat: 0.4 }), [look.body]);
  const spine = useMemo(() => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(look.body).multiplyScalar(0.35), roughness: 0.35, clearcoat: 0.8 }), [look.body]);
  const skin = stdMat('#d9a27a', { emissive: '#000000', ei: 0, rough: 0.75 });
  const pants = stdMat('#2c3444', { emissive: '#000000', ei: 0, rough: 0.9 });
  const hair = stdMat('#3a2618', { emissive: '#000000', ei: 0, rough: 0.9 });
  const finMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: look.body, roughness: 0.4, transparent: true, opacity: 0.8, side: THREE.DoubleSide, sheen: 0.6, sheenColor: new THREE.Color(look.glow) }), [look.body, look.glow]);
  const limbs = useRef<THREE.Group>(null!);
  const caudal = useRef<THREE.Group>(null!);
  const arms = useRef<THREE.Group>(null!);

  const [sx, sy, sz] = SHAPE_SCALE[look.shape] ?? SHAPE_SCALE.round;
  const layout = useMemo(() => eyeLayout(look.eyes), [look.eyes]);
  const eyeScale = (look.eyes >= 4 ? 0.75 : look.eyes === 1 ? 1.2 : 1) * (isPlayer ? 0.85 : 0.7);

  useFrame((_, dt) => {
    const a = anim;
    const breathe = Math.sin(a.t * 2.2) * 0.035;
    const stretch = Math.min(0.22, a.speed * 0.1) + a.dash * 0.3 + a.attack * 0.18;
    const squash = a.attack * 0.12 + a.happy * 0.12 * Math.sin(a.t * 18);
    const wind = a.windup;
    body.current.scale.set(
      sx * (1 - stretch * 0.4 + breathe + squash + wind * 0.08),
      sy * (1 - stretch * 0.3 - breathe + a.happy * 0.06 - wind * 0.12),
      sz * (1 + stretch - squash * 0.5 + wind * 0.05),
    );
    // hurt shake + fear jitter + windup tremble
    const jitter = a.hurt * 0.08 + a.fear * 0.03 + wind * 0.035;
    body.current.position.set((Math.random() - 0.5) * jitter, Math.abs(Math.sin(a.t * (6 + a.speed * 8))) * 0.06 * Math.min(1, a.speed), (Math.random() - 0.5) * jitter + a.attack * 0.15 - wind * 0.1);
    body.current.rotation.z = -a.bank * 0.5 + Math.sin(a.t * 1.3) * 0.03;
    body.current.rotation.x = -wind * 0.18 + a.attack * 0.12;

    const f = flash ? flash() : 0;
    const hf = Math.max(f, a.hurt * 0.8);
    bodyMat.emissive.copy(glowColor).lerp(WHITE, hf);
    bodyMat.emissiveIntensity = 0.05 + hf * 1.4 + wind * 0.6 + a.happy * 0.3;
    if (shimmer) bodyMat.opacity = 0.35 + Math.min(1, a.speed + a.attack + a.hurt) * 0.6;

    // eyes: blink, squint, delight
    const b = blink.current;
    b.next -= dt;
    if (b.next <= 0) { b.t = 0.14; b.next = 2.5 + Math.random() * 4; }
    if (b.t > 0) b.t -= dt;
    let ey = 1;
    if (b.t > 0) ey = 0.1;
    if (a.hurt > 0.2) ey = 0.25;
    if (a.happy > 0.3) ey = 0.35;
    if (a.stun > 0.3) ey = 0.6;
    if (eyes.current) eyes.current.scale.y = THREE.MathUtils.lerp(eyes.current.scale.y, ey, Math.min(1, dt * 25));
    pupilMat.emissiveIntensity = isPlayer ? 0 : wind * 2.5;
    const pupilS = a.fear > 0.3 ? 0.65 : 1;
    pupils.current.forEach((p, i) => {
      if (!p) return;
      const spin = a.stun > 0.3 ? a.t * 10 + i : 0;
      p.position.x = Math.sin(spin) * 0.04;
      p.position.y = Math.cos(spin) * 0.04 * (a.stun > 0.3 ? 1 : 0);
      if (menace) p.scale.set(0.035 * pupilS, 0.12, 0.06); else p.scale.setScalar(0.11 * pupilS);
    });
    const swing = Math.sin(a.t * (4 + a.speed * 6)) * Math.min(1, 0.15 + a.speed);
    if (limbs.current) { limbs.current.children[0].rotation.x = swing * 0.7; limbs.current.children[1].rotation.x = -swing * 0.7; }
    if (arms.current) { arms.current.children[0].rotation.x = -swing * 0.6 - a.fear * 2; arms.current.children[1].rotation.x = swing * 0.6 - a.fear * 2; }
    if (caudal.current) caudal.current.rotation.y = Math.sin(a.t * (5 + a.speed * 8)) * (0.25 + a.speed * 0.25);
    if (arms.current || limbs.current) { /* humans don't squash */ body.current.scale.set(sx, sy, sz); }
    if (mouth.current) {
      const open = 0.012 + a.attack * 0.16 + wind * 0.12 + a.hurt * 0.08 + a.fear * 0.06;
      mouth.current.scale.set(0.3 + a.happy * 0.05, open, 0.05);
    }
  });

  return (
    <group>
      <group ref={body}>
        <mesh geometry={GEO.sphere} material={bodyMat} castShadow />
        {look.shape === 'star' && [0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return <group key={i} rotation={[0, a, 0]}><mesh geometry={GEO.cone} material={bodyMat} castShadow position={[0, -0.15, 0.5]} rotation={[Math.PI / 2, 0, 0]} scale={[0.75, 2.6, 0.9]} /></group>;
        })}
        {isPlayer && <mesh geometry={GEO.sphereLo} material={rim} scale={1.04} />}
        {menace && look.shape !== 'tall' && (
          <>
            {/* heavy brow ridge: reads as a scowl from the camera */}
            <mesh geometry={GEO.sphere} material={brow} position={[-0.32, 0.55, 0.72]} rotation={[0.3, 0, -0.35]} scale={[0.3, 0.09, 0.2]} />
            <mesh geometry={GEO.sphere} material={brow} position={[0.32, 0.55, 0.72]} rotation={[0.3, 0, 0.35]} scale={[0.3, 0.09, 0.2]} />
            {/* teeth along the jaw */}
            {[-0.24, -0.12, 0, 0.12, 0.24].map((x, i) => (
              <mesh key={'t' + i} geometry={GEO.coneLo} material={tooth} position={[x, -0.2, 0.93 - Math.abs(x) * 0.35]} rotation={[Math.PI, 0, 0]} scale={[0.035, 0.11 - Math.abs(x) * 0.15, 0.035]} />
            ))}
            {/* dorsal spine ridge */}
            {[0.55, 0.25, -0.05, -0.35, -0.62].map((z, i) => (
              <mesh key={'s' + i} geometry={GEO.cone} material={spine} position={[0, Math.sqrt(Math.max(0, 1 - z * z)) * 0.97, z]} rotation={[-z * 0.9 - 0.25, 0, 0]} scale={[0.06, 0.22 + (i === 1 || i === 2 ? 0.1 : 0), 0.12]} />
            ))}
          </>
        )}
        {look.shape === 'tear' && !parts.some((p) => p === 'flagellum' || p === 'stinger' || p === 'club_tail') && (
          <group ref={caudal} position={[0, 0, -0.95]}>
            <mesh geometry={GEO.cone} material={finMat} position={[0, 0.05, -0.05]} rotation={[-Math.PI / 2 - 0.5, 0, 0]} scale={[0.06, 0.75, 0.5]} />
            <mesh geometry={GEO.cone} material={finMat} position={[0, -0.05, -0.05]} rotation={[-Math.PI / 2 + 0.5, 0, 0]} scale={[0.06, 0.75, 0.5]} />
          </group>
        )}
        {look.shape === 'tear' && (
          <mesh geometry={GEO.cone} material={finMat} position={[0, 0.8, -0.1]} rotation={[-0.5, 0, 0]} scale={[0.05, 0.55, 0.5]} />
        )}
        <mesh ref={mouth} geometry={GEO.sphereLo} material={mouthMat} position={[0, -0.28, 0.93]} />
        <group ref={eyes}>
          {layout.map(([ax, el], i) => {
            const dir = new THREE.Vector3(Math.sin(ax) * Math.cos(el), Math.sin(el), Math.cos(ax) * Math.cos(el));
            const pos = dir.clone().multiplyScalar(0.9);
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
            return (
              <group key={i} position={pos} quaternion={q} scale={eyeScale}>
                <mesh geometry={GEO.sphere} material={eyeWhite} scale={0.2} />
                <group position={[0, 0, 0.14]}>
                  <mesh ref={(el2) => (pupils.current[i] = el2)} geometry={GEO.sphereLo} material={pupilMat} scale={0.11} />
                </group>
                <mesh geometry={GEO.sphereLo} material={shine} position={[0.06, 0.07, 0.19]} scale={0.022} />
              </group>
            );
          })}
        </group>
        {parts.map((id) => {
          const Comp = PART_COMPONENTS[id];
          return (
            <PartMount key={id} id={id} grow={grow} dissect={dissect}>
              <Comp color={look.body} glow={look.glow} anim={anim} />
            </PartMount>
          );
        })}
        {dissect && (
          <Html position={[0, -1.35, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <div className="dissect-tag dissect-core">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] opacity-70">{dissect.evolved ? 'Evolved into' : 'Specimen breakdown'}</div>
              <div className="font-serif text-[16px] font-semibold">{dissect.evolved ?? `${parts.length} trait${parts.length === 1 ? '' : 's'}`}</div>
            </div>
          </Html>
        )}
      </group>
      {look.shape === 'tall' && (
        <>
          <mesh geometry={GEO.sphere} material={skin} position={[0, 1.95, 0.05]} scale={[0.42, 0.5, 0.45]} castShadow />
          <mesh geometry={GEO.sphere} material={hair} position={[0, 2.12, -0.05]} scale={[0.44, 0.34, 0.45]} />
          <mesh geometry={GEO.cyl} material={skin} position={[0, 1.35, 0]} scale={[0.14, 0.2, 0.14]} />
          <group ref={arms}>
            <group position={[-0.62, 1.15, 0]}><mesh geometry={GEO.cylTaper} material={skin} rotation={[Math.PI, 0, 0]} scale={[0.11, 1.15, 0.11]} castShadow /></group>
            <group position={[0.62, 1.15, 0]}><mesh geometry={GEO.cylTaper} material={skin} rotation={[Math.PI, 0, 0]} scale={[0.11, 1.15, 0.11]} castShadow /></group>
          </group>
          <group ref={limbs}>
            <group position={[-0.24, -1.1, 0]}><mesh geometry={GEO.cylTaper} material={pants} rotation={[Math.PI, 0, 0]} scale={[0.17, 1.2, 0.17]} castShadow /></group>
            <group position={[0.24, -1.1, 0]}><mesh geometry={GEO.cylTaper} material={pants} rotation={[Math.PI, 0, 0]} scale={[0.17, 1.2, 0.17]} castShadow /></group>
          </group>
        </>
      )}
    </group>
  );
}
