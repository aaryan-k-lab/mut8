/** Stylized procedural environment: caustic-lit terrain, swaying flora, rocks, crystals, hazards. */
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Hazard, World } from '../game/world';
import { LIQUID_LEVEL, WORLD_RADIUS } from '../game/world';
import { fx } from '../game/fx';
import { GEO, glowMat, stdMat } from './shared';

const shared = { time: { value: 0 } };

export function TimeUniform() {
  useFrame((_, dt) => {
    shared.time.value += dt;
  });
  return null;
}

/** Inject animated caustics into a standard material's emissive term. */
function addCaustics(mat: THREE.MeshStandardMaterial, strength = 0.12) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uTime;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 cp = vWPos.xz * 0.35;
        float c1 = sin(cp.x * 2.1 + uTime * 0.9 + sin(cp.y * 1.7 + uTime * 0.6) * 1.4);
        float c2 = sin(cp.y * 2.4 - uTime * 0.7 + sin(cp.x * 1.3 - uTime * 0.5) * 1.6);
        float caustic = pow(max(0.0, 1.0 - abs(c1 + c2) * 0.9), 4.0);
        totalEmissiveRadiance += vec3(0.45, 0.95, 1.0) * caustic * ${strength.toFixed(3)};`,
      );
  };
  return mat;
}

export function Terrain({ world }: { world: World }) {
  const geo = useMemo(() => {
    const size = WORLD_RADIUS * 2 + 60;
    const seg = Math.round(size / 1.25); // keep ~1.25 units per terrain cell at any arena size
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const low = new THREE.Color(world.palette.low);
    const mid = new THREE.Color(world.palette.mid);
    const high = new THREE.Color(world.palette.high);
    const sand = new THREE.Color('#c8b48a').lerp(mid, 0.55);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = world.height(x, z);
      pos.setY(i, h);
      const n = world.detail.noise(x * 0.15, z * 0.15) * 0.5 + 0.5;
      if (h < LIQUID_LEVEL + 0.2) c.copy(low).lerp(mid, n * 0.3);
      else if (h < 0.6) c.copy(mid).lerp(sand, n * 0.45);
      else c.copy(mid).lerp(high, Math.min(1, (h - 0.6) / 3));
      c.offsetHSL(0, 0, (n - 0.5) * 0.06);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [world]);
  const mat = useMemo(
    () => addCaustics(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, emissive: '#000000' })),
    [],
  );
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

export function Liquid() {
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#1a6a7a', transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.2, emissive: '#0a3a4a', emissiveIntensity: 0.6, depthWrite: false });
    return addCaustics(m, 0.35);
  }, []);
  return <mesh geometry={GEO.circle} material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, LIQUID_LEVEL, 0]} scale={WORLD_RADIUS + 20} />;
}

/** Vertex sway for instanced flora. */
function addSway(mat: THREE.Material, amount: number) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sw = sin(uTime * 1.3 + ip.x * 0.35 + ip.z * 0.27) + sin(uTime * 2.1 + ip.z * 0.5) * 0.4;
        transformed.x += sw * ${amount.toFixed(3)} * max(0.0, position.y) * max(0.0, position.y);
        transformed.z += cos(uTime * 1.1 + ip.x * 0.3) * ${amount.toFixed(3)} * 0.6 * max(0.0, position.y) * max(0.0, position.y);`,
      );
  };
  return mat;
}

function useInstances(ref: React.RefObject<THREE.InstancedMesh>, items: { m: THREE.Matrix4; c: THREE.Color }[]) {
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    items.forEach((it, i) => {
      im.setMatrixAt(i, it.m);
      im.setColorAt(i, it.c);
    });
    im.count = items.length;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [ref, items]);
}

export function Flora({ world, density = 1 }: { world: World; density?: number }) {
  const frondRef = useRef<THREE.InstancedMesh>(null);
  const stalkRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);
  const coralRef = useRef<THREE.InstancedMesh>(null);
  const orbRef = useRef<THREE.InstancedMesh>(null);

  const data = useMemo(() => {
    const fronds: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const stalks: typeof fronds = [];
    const caps: typeof fronds = [];
    const corals: typeof fronds = [];
    const orbs: typeof fronds = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const accent = new THREE.Color(world.palette.accent);
    world.flora.forEach((f, i) => {
      if (density < 1 && (i % 10) / 10 >= density) return;
      const p = new THREE.Vector3(f.x, f.y - 0.05, f.z);
      if (f.kind === 'frond') {
        for (let k = 0; k < 3; k++) {
          e.set((k - 1) * 0.25, f.rot + k * 2, (k - 1) * 0.15);
          q.setFromEuler(e);
          const off = new THREE.Vector3(Math.cos(k * 2.1) * 0.15, 0, Math.sin(k * 2.1) * 0.15);
          const m = new THREE.Matrix4().compose(p.clone().add(off), q, new THREE.Vector3(0.09, f.s * (1.2 + k * 0.25), 0.09));
          const c = new THREE.Color().setHSL(0.42 + f.hue * 0.12, 0.6, 0.32 + k * 0.05);
          fronds.push({ m, c });
        }
      } else if (f.kind === 'shroom') {
        q.setFromEuler(e.set(0, f.rot, 0));
        stalks.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(0.08 * f.s, f.s, 0.08 * f.s)), c: new THREE.Color('#d8e8f0') });
        const capPos = p.clone().add(new THREE.Vector3(0, f.s, 0));
        const hue = f.hue < 0.5 ? accent.clone() : new THREE.Color().setHSL(0.75 + f.hue * 0.2, 0.9, 0.6);
        caps.push({ m: new THREE.Matrix4().compose(capPos, q, new THREE.Vector3(0.35 * f.s, 0.18 * f.s, 0.35 * f.s)), c: hue });
      } else if (f.kind === 'coral') {
        q.setFromEuler(e.set(f.hue, f.rot, f.hue * 0.5));
        corals.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(f.s * 0.6, f.s * 0.8, f.s * 0.6)), c: new THREE.Color().setHSL(0.92 + f.hue * 0.12, 0.65, 0.5) });
      } else {
        const pp = p.clone().add(new THREE.Vector3(0, 0.8 + f.hue * 1.5, 0));
        orbs.push({ m: new THREE.Matrix4().compose(pp, q.identity(), new THREE.Vector3(f.s, f.s, f.s)), c: new THREE.Color().setHSL(0.45 + f.hue * 0.4, 1, 0.65) });
      }
    });
    return { fronds, stalks, caps, corals, orbs };
  }, [world, density]);

  const mats = useMemo(
    () => ({
      frond: addSway(new THREE.MeshStandardMaterial({ roughness: 0.7, emissive: '#0a3a2a', emissiveIntensity: 0.6, flatShading: true }), 0.12),
      stalk: new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#2a3a4a', emissiveIntensity: 0.3 }),
      cap: new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.0, toneMapped: false }),
      coral: new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true, emissive: '#3a0a1a', emissiveIntensity: 0.4 }),
      orb: new THREE.MeshBasicMaterial({ toneMapped: false }),
    }),
    [],
  );
  // glowing mushroom caps: emissive driven by instance color
  useLayoutEffect(() => {
    mats.cap.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor * 1.4;\n#endif',
      );
    };
    mats.orb.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shared.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.y += sin(uTime * 1.5 + instanceMatrix[3][0]) * 0.6 / max(0.2, instanceMatrix[1][1]);\n#endif`);
    };
  }, [mats]);

  useInstances(frondRef, data.fronds);
  useInstances(stalkRef, data.stalks);
  useInstances(capRef, data.caps);
  useInstances(coralRef, data.corals);
  useInstances(orbRef, data.orbs);

  const capGeo = useMemo(() => new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), []);
  return (
    <group>
      <instancedMesh ref={frondRef} args={[GEO.coneLo, mats.frond, Math.max(1, data.fronds.length)]} />
      <instancedMesh ref={stalkRef} args={[GEO.cyl, mats.stalk, Math.max(1, data.stalks.length)]} />
      <instancedMesh ref={capRef} args={[capGeo, mats.cap, Math.max(1, data.caps.length)]} />
      <instancedMesh ref={coralRef} args={[GEO.dodeca, mats.coral, Math.max(1, data.corals.length)]} />
      <instancedMesh ref={orbRef} args={[GEO.sphereLo, mats.orb, Math.max(1, data.orbs.length)]} />
    </group>
  );
}

export function Obstacles({ world }: { world: World }) {
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const crystalRef = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const rocks: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const crystals: typeof rocks = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const base = new THREE.Color(world.palette.high);
    for (const o of world.obstacles) {
      const y = world.height(o.x, o.z);
      if (o.kind === 'rock') {
        q.setFromEuler(e.set(o.tilt, o.rot, o.tilt * 0.5));
        rocks.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(o.x, y + o.r * 0.25, o.z), q, new THREE.Vector3(o.r * 1.1, o.r * 0.9, o.r * 1.05)), c: base.clone().offsetHSL(o.hue * 0.06 - 0.03, -0.1, -0.12 + o.hue * 0.08) });
      } else {
        for (let k = 0; k < 3; k++) {
          q.setFromEuler(e.set(o.tilt + (k - 1) * 0.35, o.rot + k, (k - 1) * 0.3));
          const s = o.r * (k === 1 ? 1 : 0.6);
          crystals.push({
            m: new THREE.Matrix4().compose(new THREE.Vector3(o.x + (k - 1) * 0.4, y + s * 0.8, o.z + (k % 2) * 0.3), q, new THREE.Vector3(s * 0.45, s * 1.6, s * 0.45)),
            c: new THREE.Color().setHSL(0.5 + o.hue * 0.35, 0.9, 0.62),
          });
        }
      }
    }
    return { rocks, crystals };
  }, [world]);
  const mats = useMemo(
    () => ({
      rock: addCaustics(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true, emissive: '#000000' }), 0.08),
      crystal: new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.88, emissive: '#ffffff', emissiveIntensity: 0 }),
    }),
    [],
  );
  useLayoutEffect(() => {
    mats.crystal.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor * 0.85;\n#endif',
      );
    };
  }, [mats]);
  useInstances(rockRef, data.rocks);
  useInstances(crystalRef, data.crystals);
  return (
    <group>
      <instancedMesh ref={rockRef} args={[GEO.dodeca, mats.rock, Math.max(1, data.rocks.length)]} castShadow receiveShadow />
      <instancedMesh ref={crystalRef} args={[GEO.octa, mats.crystal, Math.max(1, data.crystals.length)]} />
    </group>
  );
}

function AcidPool({ h, y }: { h: Hazard; y: number }) {
  const mat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: shared.time },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vUv;
        void main(){
          vec2 p = vUv - 0.5; float r = length(p) * 2.0;
          if (r > 1.0) discard;
          float w = sin(r * 18.0 - uTime * 3.0) * 0.5 + 0.5;
          float b = sin(p.x * 30.0 + uTime * 2.0) * sin(p.y * 28.0 - uTime * 1.7);
          vec3 col = mix(vec3(0.25, 0.9, 0.1), vec3(0.75, 1.0, 0.3), w * 0.4 + b * 0.15);
          float edge = smoothstep(1.0, 0.82, r);
          float rim = smoothstep(0.75, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
          gl_FragColor = vec4(col * (0.8 + rim * 1.6), edge * 0.85);
        }`,
    });
    return m;
  }, []);
  const bubbles = useRef<(THREE.Mesh | null)[]>([]);
  const bdata = useMemo(() => Array.from({ length: 6 }, (_, i) => ({ a: i * 1.7 + h.id, d: (0.2 + ((i * 37) % 7) / 10) * h.r * 0.8, ph: i * 0.9 })), [h]);
  useFrame(() => {
    const t = shared.time.value;
    bubbles.current.forEach((b, i) => {
      if (!b) return;
      const k = (t * 0.6 + bdata[i].ph) % 1;
      b.scale.setScalar(0.05 + k * 0.18);
      b.position.y = 0.05 + k * 0.1;
      (b.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    });
  });
  const bubMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d6ff7a', transparent: true, toneMapped: false }), []);
  return (
    <group position={[h.x, y, h.z]}>
      <mesh geometry={GEO.plane} material={mat} rotation={[-Math.PI / 2, 0, 0]} scale={h.r * 2} />
      {bdata.map((b, i) => (
        <mesh key={i} ref={(el) => (bubbles.current[i] = el)} geometry={GEO.sphereLo} material={bubMat.clone()} position={[Math.cos(b.a) * b.d, 0.05, Math.sin(b.a) * b.d]} />
      ))}
    </group>
  );
}

function Vent({ h, y }: { h: Hazard; y: number }) {
  const crater = useRef<THREE.Mesh>(null!);
  const column = useRef<THREE.Mesh>(null!);
  const craterMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff7a1a', toneMapped: false }), []);
  const colMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffb36b', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), []);
  const rock = stdMat('#3a2a2a', { emissive: '#ff5c1a', ei: 0.08, rough: 0.9, flat: true });
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff5c1a', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), []);
  useFrame(() => {
    const t = shared.time.value;
    let glow = 0.4 + Math.sin(t * 2 + h.id) * 0.1;
    if (h.state === 'warning') glow = 1 + Math.sin(t * 30) * 0.6;
    if (h.state === 'erupt') glow = 2.5;
    craterMat.color.setRGB(1 * glow, 0.45 * glow, 0.1 * glow);
    ringMat.opacity = h.state === 'warning' ? 0.5 + Math.sin(t * 30) * 0.3 : 0;
    const er = h.state === 'erupt' ? Math.min(1, (1.1 - h.timer) * 6) * Math.min(1, h.timer * 3) : 0;
    column.current.visible = er > 0.01;
    column.current.scale.set(h.r * 0.8 * er, 7 * er, h.r * 0.8 * er);
    colMat.opacity = 0.55 * er;
    if (h.state === 'erupt' && Math.random() < 0.5) fx.burst({ x: h.x, y: y + 1, z: h.z, count: 2, color: '#ff9a3b', speed: 3, life: 0.9, size: 0.35, shape: 'up', gravity: 3 });
    else if (h.state === 'idle' && Math.random() < 0.03) fx.burst({ x: h.x, y: y + 0.3, z: h.z, count: 1, color: '#ffb36b', speed: 0.8, life: 1.4, size: 0.25, shape: 'up', gravity: 0.8 });
  });
  return (
    <group position={[h.x, y, h.z]}>
      <mesh geometry={GEO.cylTaper} material={rock} scale={[h.r * 1.2, 0.45, h.r * 1.2]} rotation={[Math.PI, 0, 0]} position={[0, 0.4, 0]} />
      <mesh ref={crater} geometry={GEO.circle} material={craterMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.42, 0]} scale={h.r * 0.65} />
      <mesh geometry={GEO.ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} scale={h.r + 0.4} />
      <mesh ref={column} geometry={GEO.cylTaper} material={colMat} position={[0, 0.4, 0]} rotation={[Math.PI, 0, 0]} />
    </group>
  );
}

function Spores({ h, y }: { h: Hazard; y: number }) {
  const g = useRef<THREE.Group>(null!);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c08aff', emissive: '#a05cff', emissiveIntensity: 0.6, transparent: true, opacity: 0.22, depthWrite: false, roughness: 1 }), []);
  const puffs = useMemo(() => Array.from({ length: 6 }, (_, i) => ({ a: i * 1.05 + h.id, d: (i % 3) * 0.3 * h.r, s: h.r * (0.5 + (i % 2) * 0.25), y: 0.6 + (i % 3) * 0.4 })), [h]);
  useFrame(() => {
    g.current.rotation.y = shared.time.value * 0.1;
    if (Math.random() < 0.15) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * h.r;
      fx.burst({ x: h.x + Math.cos(a) * d, y: y + 0.3, z: h.z + Math.sin(a) * d, count: 1, color: '#d8b8ff', speed: 0.4, life: 2, size: 0.22, shape: 'up', gravity: 0.15 });
    }
  });
  return (
    <group ref={g} position={[h.x, y, h.z]}>
      {puffs.map((p, i) => (
        <mesh key={i} geometry={GEO.sphereLo} material={mat} position={[Math.cos(p.a) * p.d, p.y, Math.sin(p.a) * p.d]} scale={p.s} />
      ))}
      <mesh geometry={GEO.circle} material={glowMat('#7a3aff', 0.15)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} scale={h.r} />
    </group>
  );
}

function Bramble({ h, world }: { h: Hazard; world: World }) {
  const m = stdMat('#5a1a2a', { emissive: '#ff2a5a', ei: 0.15, rough: 0.6, flat: true });
  const thorns = useMemo(() => {
    const out: { p: THREE.Vector3; r: THREE.Euler; s: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + h.id;
      const d = ((i * 53) % 10) / 10 * h.r;
      const x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d;
      out.push({ p: new THREE.Vector3(x, world.height(x, z), z), r: new THREE.Euler(Math.sin(a) * 0.7, a, Math.cos(a) * 0.7), s: 0.6 + (i % 4) * 0.25 });
    }
    return out;
  }, [h, world]);
  return (
    <group>
      {thorns.map((t, i) => (
        <mesh key={i} geometry={GEO.coneLo} material={m} position={t.p} rotation={t.r} scale={[0.09, t.s, 0.09]} />
      ))}
    </group>
  );
}

export function Hazards({ world }: { world: World }) {
  return (
    <group>
      {world.hazards.map((h) => {
        const y = world.height(h.x, h.z) + 0.04;
        if (h.kind === 'acid') return <AcidPool key={h.id} h={h} y={y} />;
        if (h.kind === 'vent') return <Vent key={h.id} h={h} y={y} />;
        if (h.kind === 'spore') return <Spores key={h.id} h={h} y={y} />;
        return <Bramble key={h.id} h={h} world={world} />;
      })}
    </group>
  );
}
