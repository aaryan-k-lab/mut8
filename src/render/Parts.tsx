/**
 * Procedural body parts. Every mutation has a physical, animated representation, built in
 * unit-body space (body radius 1, forward = +Z, up = +Y) so the rig can scale it freely.
 */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Anim } from '../game/entities';
import type { MutationId } from '../game/types';
import { GEO, glowMat, quatFromNormal, stdMat, surfacePoints } from './shared';

export interface PartProps {
  color: string;
  glow: string;
  anim: Anim;
}

const bone = '#f1e3c6';

function Horns({ anim }: PartProps) {
  const g = useRef<THREE.Group>(null!);
  const m = stdMat(bone, { emissive: '#ffb38a', ei: 0.12, rough: 0.35, flat: true });
  const tip = stdMat('#fff6e0', { emissive: '#ffd8a8', ei: 0.5 });
  useFrame(() => {
    g.current.rotation.x = -anim.dash * 0.25 - anim.windup * 0.2;
  });
  return (
    <group ref={g}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.36, 0.6, 0.42]} rotation={[0.9, 0, -s * 0.55]}>
          <mesh geometry={GEO.cone} material={m} scale={[0.15, 0.62, 0.15]} />
          <mesh geometry={GEO.cone} material={tip} position={[0, 0.55, 0.06]} rotation={[0.5, 0, 0]} scale={[0.08, 0.32, 0.08]} />
        </group>
      ))}
    </group>
  );
}

function Mandibles({ anim }: PartProps) {
  const l = useRef<THREE.Group>(null!);
  const r = useRef<THREE.Group>(null!);
  const m = stdMat('#ffb36b', { emissive: '#ff7a3b', ei: 0.25, rough: 0.3, flat: true });
  useFrame(() => {
    const open = 0.35 + Math.sin(anim.t * 6) * 0.08 + anim.attack * 0.7 - (anim.attack > 0.5 ? 0 : anim.attack * 0.9);
    l.current.rotation.y = open;
    r.current.rotation.y = -open;
  });
  return (
    <group position={[0, -0.25, 0.82]}>
      {[-1, 1].map((s) => (
        <group key={s} ref={s < 0 ? l : r} position={[s * 0.26, 0, 0]}>
          <mesh geometry={GEO.cone} material={m} rotation={[Math.PI / 2, 0, 0]} scale={[0.09, 0.55, 0.06]} />
          <mesh geometry={GEO.cone} material={m} position={[-s * 0.06, 0, 0.5]} rotation={[Math.PI / 2, 0, s * 1.1]} scale={[0.05, 0.22, 0.05]} />
        </group>
      ))}
    </group>
  );
}

function CompoundEyes({ anim }: PartProps) {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a0614', emissive: '#ff2a4a', emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.5, flatShading: true }), []);
  useFrame(() => {
    m.emissiveIntensity = 0.5 + Math.sin(anim.t * 3) * 0.2 + anim.windup * 1.5;
  });
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO.ico1} material={m} position={[s * 0.44, 0.36, 0.64]} scale={0.3} />
      ))}
    </group>
  );
}

function Antennae({ anim }: PartProps) {
  const refs = [useRef<THREE.Group>(null!), useRef<THREE.Group>(null!)];
  const stalk = stdMat('#7fdc8a', { emissive: '#9effa8', ei: 0.2 });
  const bulb = glowMat('#c8ffb0');
  useFrame(() => {
    refs.forEach((r, i) => {
      r.current.rotation.x = 0.6 + Math.sin(anim.t * 3 + i) * 0.15 - anim.speed * 0.25;
      r.current.rotation.z = (i ? -1 : 1) * (0.35 + Math.sin(anim.t * 2.3 + i * 2) * 0.12);
    });
  });
  return (
    <group>
      {[-1, 1].map((s, i) => (
        <group key={s} ref={refs[i]} position={[s * 0.2, 0.82, 0.35]}>
          <mesh geometry={GEO.cyl} material={stalk} scale={[0.025, 0.85, 0.025]} />
          <mesh geometry={GEO.sphereLo} material={bulb} position={[0, 0.88, 0]} scale={0.09} />
        </group>
      ))}
    </group>
  );
}

function InsectWings({ anim }: PartProps) {
  const refs = [useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!)];
  const m = stdMat('#d8f6ff', { emissive: '#9fe8ff', ei: 0.5, rough: 0.1, opacity: 0.38 });
  useFrame(() => {
    const rate = 10 + anim.speed * 30 + anim.dash * 40;
    refs.forEach((r, i) => {
      const s = i % 2 ? -1 : 1;
      r.current.rotation.z = s * (0.25 + Math.sin(anim.t * rate + (i > 1 ? 1.2 : 0)) * (0.25 + anim.speed * 0.3));
    });
  });
  return (
    <group position={[0, 0.62, -0.05]}>
      {[0, 1, 2, 3].map((i) => {
        const s = i % 2 ? -1 : 1;
        const back = i > 1;
        return (
          <group key={i} ref={refs[i]} position={[s * 0.22, 0, back ? -0.35 : 0.05]} rotation={[0, s * (back ? -0.5 : -0.25), 0]}>
            <mesh geometry={GEO.circle} material={m} position={[s * 0.7, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[back ? 0.6 : 0.75, 0.24, 1]} />
          </group>
        );
      })}
    </group>
  );
}

const batShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.15);
  s.quadraticCurveTo(0.8, 0.55, 1.6, 0.25);
  s.quadraticCurveTo(1.45, 0.0, 1.5, -0.3);
  s.quadraticCurveTo(1.15, -0.1, 1.0, -0.45);
  s.quadraticCurveTo(0.75, -0.2, 0.5, -0.45);
  s.quadraticCurveTo(0.3, -0.15, 0, -0.3);
  s.lineTo(0, 0.15);
  return new THREE.ShapeGeometry(s, 12);
})();

function MembraneWings({ anim, color }: PartProps) {
  const l = useRef<THREE.Group>(null!);
  const r = useRef<THREE.Group>(null!);
  const m = stdMat(color === '#d39bff' ? '#b77bff' : '#a070e0', { emissive: '#d39bff', ei: 0.35, rough: 0.5, opacity: 0.82 });
  useFrame(() => {
    const f = Math.sin(anim.t * (4 + anim.speed * 4)) * (0.35 + anim.speed * 0.2) + 0.15;
    l.current.rotation.z = f;
    r.current.rotation.z = -f;
  });
  return (
    <group position={[0, 0.5, -0.1]}>
      <group ref={l} position={[0.35, 0, 0]}>
        <mesh geometry={batShape} material={m} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
      <group ref={r} position={[-0.35, 0, 0]} scale={[-1, 1, 1]}>
        <mesh geometry={batShape} material={m} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
    </group>
  );
}

function SpikedCarapace({ anim }: PartProps) {
  const g = useRef<THREE.Group>(null!);
  const spikes = useMemo(() => {
    const out: { p: THREE.Vector3; q: THREE.Quaternion; s: number }[] = [];
    const rows = [
      { y: 0.95, n: 1 },
      { y: 0.75, n: 6 },
      { y: 0.42, n: 8 },
    ];
    for (const row of rows) {
      for (let i = 0; i < row.n; i++) {
        const a = (i / row.n) * Math.PI * 2 + row.y;
        const rr = Math.sqrt(1 - row.y * row.y);
        const n = new THREE.Vector3(Math.cos(a) * rr, row.y, Math.sin(a) * rr).normalize();
        if (n.z > 0.6) continue;
        out.push({ p: n.clone().multiplyScalar(0.92), q: quatFromNormal(n), s: row.y > 0.9 ? 0.6 : 0.42 });
      }
    }
    return out;
  }, []);
  const m = stdMat('#ff8a5c', { emissive: '#ff5c3b', ei: 0.3, rough: 0.3, flat: true });
  useFrame(() => {
    const bristle = 1 + anim.hurt * 0.35 + anim.windup * 0.2;
    g.current.scale.setScalar(bristle);
  });
  return (
    <group ref={g}>
      {spikes.map((s, i) => (
        <mesh key={i} geometry={GEO.coneLo} material={m} position={s.p} quaternion={s.q} scale={[0.1, s.s, 0.1]} />
      ))}
    </group>
  );
}

const domeGeo = new THREE.SphereGeometry(1.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.15);
function ShellDome() {
  const m = stdMat('#c9b48a', { emissive: '#6b5a3a', ei: 0.15, rough: 0.6, flat: true });
  const rim = stdMat('#8f7a52', { emissive: '#3a2a10', ei: 0.1, rough: 0.7 });
  return (
    <group position={[0, 0.02, -0.05]} scale={[1, 0.95, 1.08]}>
      <mesh geometry={domeGeo} material={m} />
      <mesh geometry={GEO.torus} material={rim} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} scale={[1.1, 1.1, 1.6]} />
    </group>
  );
}

function Tentacle({ anim, phase, mat, tip }: { anim: Anim; phase: number; mat: THREE.Material; tip: THREE.Material }) {
  const segs = 6;
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = anim.t;
    const reach = anim.attack;
    for (let i = 0; i < segs; i++) {
      const g = refs.current[i];
      if (!g) continue;
      g.rotation.x = Math.sin(t * 3 + phase + i * 0.7) * 0.25 + 0.12 - reach * 0.35;
      g.rotation.z = Math.cos(t * 2.4 + phase + i * 0.6) * 0.22;
    }
  });
  const build = (i: number): JSX.Element | null => {
    if (i >= segs) return null;
    const r = 0.14 * (1 - i / (segs + 1));
    return (
      <group ref={(el) => (refs.current[i] = el)} position={[0, i === 0 ? 0 : -0.21, 0]}>
        <mesh geometry={GEO.sphereLo} material={i === segs - 1 ? tip : mat} scale={r} />
        {build(i + 1)}
      </group>
    );
  };
  return build(0);
}

function Tentacles({ anim, color }: PartProps) {
  const m = stdMat(color === '#ff7ad9' ? '#e85cc0' : color, { emissive: '#ff7ad9', ei: 0.25, rough: 0.35 });
  const tip = glowMat('#ffb3ec');
  const roots: [number, number, number, number][] = [
    [0.55, -0.55, 0.35, 0], [-0.55, -0.55, 0.35, 1.5], [0.5, -0.6, -0.3, 3], [-0.5, -0.6, -0.3, 4.5],
    [0.0, -0.7, 0.55, 2.2],
  ];
  return (
    <group>
      {roots.map(([x, y, z, ph], i) => (
        <group key={i} position={[x, y, z]} rotation={[z > 0 ? 0.6 : -0.4, 0, x * -0.8]}>
          <Tentacle anim={anim} phase={ph} mat={m} tip={tip} />
        </group>
      ))}
    </group>
  );
}

function Legs({ anim }: PartProps) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const knees = useRef<(THREE.Group | null)[]>([]);
  const m = stdMat('#ffd27a', { emissive: '#c08a2a', ei: 0.15, rough: 0.4, flat: true });
  const joint = stdMat('#a0743a', { rough: 0.5 });
  const legs = useMemo(() => {
    const out: { s: number; z: number; ph: number }[] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) out.push({ s, z: 0.45 - i * 0.45, ph: (i + (s > 0 ? 0 : 1)) % 2 ? Math.PI : 0 });
    return out;
  }, []);
  useFrame(() => {
    const sp = Math.min(1.5, anim.speed);
    const cyc = anim.t * (6 + sp * 10);
    legs.forEach((l, i) => {
      const hip = refs.current[i];
      const knee = knees.current[i];
      if (!hip || !knee) return;
      const swing = Math.sin(cyc + l.ph) * 0.5 * Math.min(1, sp + 0.05);
      const lift = Math.max(0, Math.cos(cyc + l.ph)) * 0.35 * Math.min(1, sp);
      hip.rotation.y = swing * l.s;
      hip.rotation.z = -l.s * (1.0 + lift);
      knee.rotation.z = l.s * (1.45 - lift * 0.3);
    });
  });
  return (
    <group>
      {legs.map((l, i) => (
        <group key={i} position={[l.s * 0.72, -0.25, l.z]} ref={(el) => (refs.current[i] = el)}>
          <mesh geometry={GEO.cylTaper} material={m} scale={[0.06, 0.6, 0.06]} />
          <group position={[0, 0.6, 0]} ref={(el) => (knees.current[i] = el)}>
            <mesh geometry={GEO.sphereLo} material={joint} scale={0.075} />
            <mesh geometry={GEO.cylTaper} material={m} scale={[0.04, 1.0, 0.04]} rotation={[0, 0, Math.PI]} />
          </group>
        </group>
      ))}
    </group>
  );
}

const finShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.5, 0.15, 0.9, -0.1);
  s.quadraticCurveTo(0.6, -0.35, 0.0, -0.45);
  s.lineTo(0, 0);
  return new THREE.ShapeGeometry(s, 8);
})();

function Fins({ anim }: PartProps) {
  const l = useRef<THREE.Group>(null!);
  const r = useRef<THREE.Group>(null!);
  const d = useRef<THREE.Group>(null!);
  const m = stdMat('#5cd6ff', { emissive: '#5cd6ff', ei: 0.45, rough: 0.2, opacity: 0.72 });
  useFrame(() => {
    const w = Math.sin(anim.t * (5 + anim.speed * 8)) * 0.35;
    l.current.rotation.z = -0.2 + w;
    r.current.rotation.z = 0.2 - w;
    d.current.rotation.y = Math.sin(anim.t * 4) * 0.2;
  });
  return (
    <group>
      <group ref={l} position={[0.82, -0.1, 0.05]}>
        <mesh geometry={finShape} material={m} rotation={[-Math.PI / 2, 0, -0.3]} />
      </group>
      <group ref={r} position={[-0.82, -0.1, 0.05]} scale={[-1, 1, 1]}>
        <mesh geometry={finShape} material={m} rotation={[-Math.PI / 2, 0, -0.3]} />
      </group>
      <group ref={d} position={[0, 0.85, -0.1]}>
        <mesh geometry={finShape} material={m} rotation={[0, Math.PI / 2, 0.6]} scale={0.8} />
      </group>
    </group>
  );
}

function Claws({ anim }: PartProps) {
  const pins = useRef<(THREE.Group | null)[]>([]);
  const arms = useRef<(THREE.Group | null)[]>([]);
  const m = stdMat('#ff6b5c', { emissive: '#ff3b2a', ei: 0.25, rough: 0.3, flat: true });
  const dark = stdMat('#7a1f1a', { emissive: '#3a0a08', ei: 0.2, rough: 0.4, flat: true });
  useFrame(() => {
    const snap = anim.attack > 0.5 ? 0 : 0.5 + Math.sin(anim.t * 2) * 0.05;
    pins.current.forEach((p) => p && (p.rotation.x = -snap));
    arms.current.forEach((a, i) => a && (a.rotation.x = -0.2 - anim.attack * 0.6 + Math.sin(anim.t * 2 + i) * 0.05));
  });
  return (
    <group>
      {[-1, 1].map((s, i) => (
        <group key={s} position={[s * 0.72, -0.2, 0.45]} ref={(el) => (arms.current[i] = el)}>
          <mesh geometry={GEO.cylTaper} material={m} rotation={[Math.PI / 2, 0, 0]} scale={[0.09, 0.55, 0.09]} />
          <group position={[0, 0, 0.6]}>
            <mesh geometry={GEO.ico} material={m} scale={[0.22, 0.18, 0.26]} />
            <mesh geometry={GEO.cone} material={dark} position={[0, -0.04, 0.1]} rotation={[Math.PI / 2, 0, 0]} scale={[0.1, 0.38, 0.08]} />
            <group position={[0, 0.06, 0.1]} ref={(el) => (pins.current[i] = el)}>
              <mesh geometry={GEO.cone} material={dark} rotation={[Math.PI / 2, 0, 0]} scale={[0.08, 0.34, 0.07]} />
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}

function ChainTail({ anim, segs, mat, len, tipEl, amp, freq, curl = 0, strike = 0 }: {
  anim: Anim; segs: number; mat: THREE.Material; len: number; tipEl?: JSX.Element; amp: number; freq: number; curl?: number; strike?: number;
}) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    for (let i = 0; i < segs; i++) {
      const g = refs.current[i];
      if (!g) continue;
      g.rotation.y = Math.sin(anim.t * freq * (1 + anim.speed * 0.6) - i * 0.7) * amp * (0.4 + anim.speed * 0.6);
      g.rotation.x = curl - anim.attack * strike;
    }
  });
  const build = (i: number): JSX.Element | null => {
    if (i >= segs) return tipEl ?? null;
    const r = 0.11 * (1 - (i / segs) * 0.55);
    return (
      <group ref={(el) => (refs.current[i] = el)} position={[0, 0, i === 0 ? 0 : -len]}>
        <mesh geometry={GEO.sphereLo} material={mat} scale={[r, r, len * 0.75]} position={[0, 0, -len * 0.5]} />
        {build(i + 1)}
      </group>
    );
  };
  return build(0);
}

function Flagellum({ anim }: PartProps) {
  const m = stdMat('#7dfcff', { emissive: '#7dfcff', ei: 0.5, rough: 0.2 });
  return (
    <group position={[0, -0.05, -0.92]}>
      <ChainTail anim={anim} segs={8} mat={m} len={0.2} amp={0.55} freq={12} />
    </group>
  );
}

function Stinger({ anim }: PartProps) {
  const m = stdMat('#9fd94a', { emissive: '#6b9a1a', ei: 0.25, rough: 0.35, flat: true });
  const tip = (
    <group position={[0, 0, -0.22]}>
      <mesh geometry={GEO.sphereLo} material={glowMat('#e6ff6b', 0.9)} scale={0.13} />
      <mesh geometry={GEO.cone} material={stdMat('#e6ff9e', { emissive: '#c6ff5c', ei: 1.2 })} rotation={[-Math.PI / 2 - 0.6, 0, 0]} scale={[0.06, 0.3, 0.06]} />
    </group>
  );
  return (
    <group position={[0, 0.0, -0.9]}>
      <ChainTail anim={anim} segs={5} mat={m} len={0.25} amp={0.12} freq={3} curl={-0.5} strike={-0.4} tipEl={tip} />
    </group>
  );
}

function ClubTail({ anim }: PartProps) {
  const m = stdMat('#d9a066', { emissive: '#6b4a2a', ei: 0.15, rough: 0.5, flat: true });
  const spike = stdMat(bone, { emissive: '#ffd8a8', ei: 0.2, flat: true });
  const club = (
    <group position={[0, 0, -0.25]}>
      <mesh geometry={GEO.ico} material={m} scale={0.3} />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        const n = new THREE.Vector3(Math.cos(a), Math.sin(a), -0.4).normalize();
        return <mesh key={i} geometry={GEO.coneLo} material={spike} position={n.clone().multiplyScalar(0.24)} quaternion={quatFromNormal(n)} scale={[0.07, 0.24, 0.07]} />;
      })}
    </group>
  );
  return (
    <group position={[0, -0.1, -0.9]}>
      <ChainTail anim={anim} segs={4} mat={m} len={0.24} amp={0.45} freq={3.5} tipEl={club} />
    </group>
  );
}

function Chitin() {
  const m = stdMat('#8fa3c7', { emissive: '#3a4a6b', ei: 0.15, rough: 0.25, metal: 0.4, flat: true });
  const bands = [0.45, 0.1, -0.25, -0.58];
  return (
    <group>
      {bands.map((z, i) => {
        const r = Math.sqrt(1 - z * z) * 1.02;
        return <mesh key={i} geometry={GEO.torus} material={m} position={[0, 0.05, z]} scale={[r, r, 1.4]} />;
      })}
    </group>
  );
}

function Biolum({ anim }: PartProps) {
  const pts = useMemo(() => surfacePoints(12, 4242, -0.4), []);
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: '#7dffd8', toneMapped: false }), []);
  useFrame(() => {
    const k = 0.75 + Math.sin(anim.t * 2.5) * 0.25;
    m.color.setRGB(0.36 * k * 2.2, 1.0 * k * 2.2, 0.78 * k * 2.2);
  });
  return (
    <group>
      {pts.map((p, i) => (
        <mesh key={i} geometry={GEO.sphereLo} material={m} position={p.clone().multiplyScalar(0.99)} scale={0.065 + (i % 3) * 0.02} />
      ))}
    </group>
  );
}

function ToxicSkin({ anim }: PartProps) {
  const pts = useMemo(() => surfacePoints(14, 777, -0.6), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const m = stdMat('#9dff4f', { emissive: '#6bff2a', ei: 0.7, rough: 0.2 });
  useFrame(() => {
    refs.current.forEach((r, i) => r && r.scale.setScalar(0.07 + Math.max(0, Math.sin(anim.t * 2 + i * 1.7)) * 0.05));
  });
  return (
    <group>
      {pts.map((p, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={GEO.sphereLo} material={m} position={p.clone().multiplyScalar(0.98)} />
      ))}
    </group>
  );
}

function Cilia({ anim }: PartProps) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const n = 26;
  const m = stdMat('#c8fff6', { emissive: '#a6fff0', ei: 0.6, rough: 0.3 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const im = ref.current;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wave = Math.sin(anim.t * 14 - i * 0.9) * 0.4;
      dummy.position.set(Math.cos(a) * 0.96, -0.05 + (i % 2) * 0.15, Math.sin(a) * 0.96);
      dummy.rotation.set(0, -a, Math.PI / 2 - 0.3 + wave * 0.6);
      dummy.scale.set(0.022, 0.32, 0.022);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[GEO.cyl, m, n]} frustumCulled={false} />;
}

function Camouflage({ anim }: PartProps) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const m = stdMat('#7a8cff', { emissive: '#5c6bff', ei: 0.35, rough: 0.5, opacity: 0.7 });
  const frills = useMemo(() => [-1, 1].flatMap((s) => [0.35, -0.05, -0.45].map((z) => ({ s, z }))), []);
  useFrame(() => {
    refs.current.forEach((r, i) => r && (r.rotation.z = (frills[i].s) * (0.8 + Math.sin(anim.t * 3 + i) * 0.2)));
  });
  return (
    <group>
      {frills.map((f, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={GEO.circle} material={m} position={[f.s * 0.88, 0.15, f.z]} rotation={[0, f.s * Math.PI / 2, 0]} scale={[0.2, 0.32, 1]} />
      ))}
    </group>
  );
}

function SecondHeart({ anim }: PartProps) {
  const a = useRef<THREE.Mesh>(null!);
  const b = useRef<THREE.Mesh>(null!);
  const m = stdMat('#ff4f6d', { emissive: '#ff1a3a', ei: 1.1, rough: 0.3 });
  useFrame(() => {
    const beat = (ph: number) => {
      const t = (anim.t * 1.6 + ph) % 1;
      return 1 + (t < 0.12 ? Math.sin((t / 0.12) * Math.PI) * 0.3 : t > 0.2 && t < 0.3 ? Math.sin(((t - 0.2) / 0.1) * Math.PI) * 0.15 : 0);
    };
    a.current.scale.setScalar(0.22 * beat(0));
    b.current.scale.setScalar(0.18 * beat(0.5));
  });
  return (
    <group position={[0, 0.7, -0.45]}>
      <mesh ref={a} geometry={GEO.sphere} material={m} position={[0.1, 0, 0]} />
      <mesh ref={b} geometry={GEO.sphere} material={m} position={[-0.14, -0.04, 0.05]} />
    </group>
  );
}

function AcidGland({ anim }: PartProps) {
  const sac = useRef<THREE.Mesh>(null!);
  const m = stdMat('#b6ff3b', { emissive: '#8aff1a', ei: 0.9, rough: 0.1, opacity: 0.85 });
  const core = glowMat('#eaff9e', 0.9);
  useFrame(() => {
    const s = 0.3 + Math.sin(anim.t * 3) * 0.02 + anim.attack * 0.08;
    sac.current.scale.set(s, s * 0.85, s * 1.1);
  });
  return (
    <group position={[0, 0.62, -0.5]}>
      <mesh ref={sac} geometry={GEO.sphere} material={m} />
      <mesh geometry={GEO.sphereLo} material={core} scale={0.13} />
    </group>
  );
}

function InkSac({ anim }: PartProps) {
  const sac = useRef<THREE.Mesh>(null!);
  const m = stdMat('#2a1a4a', { emissive: '#7a5cff', ei: 0.4, rough: 0.05, metal: 0.3 });
  useFrame(() => {
    sac.current.scale.setScalar(0.3 + Math.sin(anim.t * 1.5) * 0.025);
  });
  return (
    <group position={[0, 0.55, -0.62]}>
      <mesh ref={sac} geometry={GEO.sphere} material={m} />
    </group>
  );
}

function Photosynth({ anim }: PartProps) {
  const g = useRef<THREE.Group>(null!);
  const m = stdMat('#5cd65a', { emissive: '#7dff7a', ei: 0.6, rough: 0.4 });
  useFrame(() => {
    g.current.rotation.y = Math.sin(anim.t * 0.5) * 0.2;
  });
  return (
    <group ref={g} position={[0, 0.92, -0.15]}>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} geometry={GEO.cyl} material={m} position={[Math.cos(a) * 0.22, 0.02, Math.sin(a) * 0.22]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]} scale={[0.17, 0.03, 0.17]} />
        );
      })}
    </group>
  );
}

function HyperMetab({ anim }: PartProps) {
  const g = useRef<THREE.Mesh>(null!);
  const m = stdMat('#ff9a3b', { emissive: '#ff7a1a', ei: 1.4, rough: 0.2, flat: true });
  useFrame(() => {
    g.current.rotation.y = anim.t * 4;
    g.current.rotation.x = anim.t * 2.6;
    g.current.scale.setScalar(0.24 + Math.sin(anim.t * 12) * 0.02);
  });
  return (
    <group position={[0, 0.72, -0.4]}>
      <mesh ref={g} geometry={GEO.octa} material={m} />
      <mesh geometry={GEO.sphereLo} material={glowMat('#ffb36b', 0.35)} scale={0.36} />
    </group>
  );
}

export const PART_COMPONENTS: Record<MutationId, (p: PartProps) => JSX.Element | null> = {
  horns: Horns,
  mandibles: Mandibles,
  compound_eyes: CompoundEyes,
  antennae: Antennae,
  insect_wings: InsectWings,
  membrane_wings: MembraneWings,
  spiked_carapace: SpikedCarapace,
  shell_dome: ShellDome,
  tentacles: Tentacles,
  jointed_legs: Legs,
  fins: Fins,
  claws: Claws,
  flagellum: Flagellum,
  stinger: Stinger,
  club_tail: ClubTail,
  chitin: Chitin,
  bioluminescence: Biolum,
  toxic_skin: ToxicSkin,
  cilia: Cilia,
  camouflage: Camouflage,
  second_heart: SecondHeart,
  acid_gland: AcidGland,
  ink_sac: InkSac,
  photosynthetic: Photosynth,
  hyper_metabolism: HyperMetab,
};
