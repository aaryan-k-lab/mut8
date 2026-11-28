/** Title-screen diorama and creature preview stage (customization, encyclopedia). */
import { Float, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { newAnim } from '../game/entities';
import { SPECIES } from '../game/species';
import type { CreatureLook, MutationId } from '../game/types';
import { World } from '../game/world';
import { useMeta } from '../state/meta';
import { CreatureRig } from './CreatureRig';
import { SEA_MODELS } from './SeaCreatures';

const Anchovy = SEA_MODELS.minnow!;
import { Flora, Obstacles, Terrain, TimeUniform } from './Environment';
import { GEO, glowMat } from './shared';

function Hero({ look, parts, grow, scale = 1 }: { look: CreatureLook; parts: MutationId[]; grow: boolean; scale?: number }) {
  const anim = useMemo(() => newAnim(), []);
  const g = useRef<THREE.Group>(null!);
  useFrame((st, dt) => {
    anim.t += dt;
    anim.speed = 0.35 + Math.sin(anim.t * 0.5) * 0.25;
    // periodic playful bite
    const cyc = anim.t % 5;
    anim.attack = cyc < 0.25 ? 1 - cyc * 4 : 0;
    anim.happy = cyc > 2.5 && cyc < 3.2 ? 1 : Math.max(0, anim.happy - dt * 2);
    g.current.rotation.y = Math.sin(st.clock.elapsedTime * 0.35) * 0.6 + 0.3;
  });
  return (
    <group ref={g} scale={scale}>
      <CreatureRig look={look} parts={parts} anim={anim} grow={grow} isPlayer />
    </group>
  );
}

/** Light shafts falling from the surface: soft vertical gradients, very low opacity. */
const shaftMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#8a7cff') } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
    void main(){
      float edge = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
      float fall = smoothstep(0.0, 0.9, vUv.y);
      float flicker = 0.75 + 0.25 * sin(uTime * 0.6 + vUv.x * 6.0);
      gl_FragColor = vec4(uColor, edge * fall * flicker * 0.07);
    }`,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});

function LightShafts() {
  useFrame((st) => { shaftMat.uniforms.uTime.value = st.clock.elapsedTime; });
  const shafts = useMemo(() => [
    { x: -3.5, z: -4, r: 0.18, w: 2.2 }, { x: -0.8, z: -6, r: 0.12, w: 3.2 },
    { x: 2.4, z: -3, r: 0.22, w: 1.6 }, { x: 5, z: -7, r: 0.1, w: 2.8 }, { x: 0.9, z: 1, r: 0.16, w: 1.2 },
  ], []);
  return (
    <group>
      {shafts.map((s, i) => (
        <mesh key={i} geometry={GEO.plane} material={shaftMat} position={[s.x, 5, s.z]} rotation={[0, 0.3 * i, s.r]} scale={[s.w, 14, 1]} />
      ))}
    </group>
  );
}

/** Marine snow: slow-falling organic flecks. Dim, warm, never glowing. */
function MarineSnow({ count = 420 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null!);
  const { geo, speeds } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const sp = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 22;
      p[i * 3 + 1] = Math.random() * 9 - 1;
      p[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
      sp[i] = 0.05 + Math.random() * 0.12;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return { geo: g, speeds: sp };
  }, [count]);
  const mat = useMemo(() => new THREE.PointsMaterial({ color: '#7ff6ff', size: 0.04, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }), []);
  useFrame((st, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    const t = st.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) - speeds[i] * dt;
      if (y < -1) y = 8;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.3 + i) * 0.0015);
    }
    a.needsUpdate = true;
  });
  return <points ref={ref} geometry={geo} material={mat} />;
}

/** A loose school of minnows crossing the far water. */
function School() {
  const fish = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ dx: (i % 3) * 0.7 + Math.random() * 0.4, dy: Math.floor(i / 3) * 0.35 + Math.random() * 0.2, dz: Math.random() * 0.8, anim: newAnim() })), []);
  const g = useRef<THREE.Group>(null!);
  const kids = useRef<(THREE.Group | null)[]>([]);
  const def = SPECIES.minnow;
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    const x = ((t * 0.7) % 26) - 13;
    g.current.position.set(x, 2.6 + Math.sin(t * 0.4) * 0.3, -5.5);
    fish.forEach((f, i) => {
      f.anim.t += dt;
      f.anim.speed = 1;
      const k = kids.current[i];
      if (k) k.position.set(f.dx + Math.sin(t * 1.3 + i) * 0.12, f.dy + Math.sin(t * 0.9 + i * 2) * 0.08, f.dz);
    });
  });
  return (
    <group ref={g}>
      {fish.map((f, i) => (
        <group key={i} ref={(el) => (kids.current[i] = el)} rotation={[0, Math.PI / 2, 0]} scale={def.size * 0.9}>
          <Anchovy anim={f.anim} />
        </group>
      ))}
    </group>
  );
}

/** Slow handheld drift with a hint of mouse parallax; frames the specimen right of centre. */
function DriftCamera() {
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const px = st.pointer.x * 0.35, py = st.pointer.y * 0.2;
    target.set(-2.4 + Math.sin(t * 0.07) * 0.5 + px, 1.15 + Math.sin(t * 0.11) * 0.12 + py, 5.4 + Math.cos(t * 0.05) * 0.3);
    st.camera.position.lerp(target, 0.04);
    st.camera.lookAt(1.5, 0.55, 0);
  });
  return null;
}

/** Drag anywhere that isn't a button to fling the starfish around; it keeps spinning with inertia. */
function Spinnable({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  const st = useRef({ drag: false, lastX: 0, vel: 0.4 });
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button, a')) return;
      st.current.drag = true;
      st.current.lastX = e.clientX;
    };
    const move = (e: PointerEvent) => {
      if (!st.current.drag) return;
      st.current.vel = (e.clientX - st.current.lastX) * 0.6;
      st.current.lastX = e.clientX;
    };
    const up = () => { st.current.drag = false; };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, []);
  useFrame((_, dt) => {
    const s = st.current;
    g.current.rotation.y += s.vel * dt;
    if (!s.drag) s.vel += (0.4 - s.vel) * Math.min(1, dt * 0.8); // ease back to a lazy idle spin
  });
  return <group ref={g} position={[1.5, 0.22, 0]} scale={0.9}>{children}</group>;
}

/** The title-screen specimen: a starfish resting on the reef shelf. */
const MENU_LOOK: Omit<CreatureLook, 'parts'> = { body: '#c4683f', glow: '#e9a77c', eyes: 2, shape: 'star', pattern: 'spots' };

export function MenuScene({ look, parts }: { look: CreatureLook; parts: MutationId[] }) {
  const world = useMemo(() => new World(424242), []);
  const settings = useMeta((s) => s.data.settings);
  const post = settings.quality !== 'low';
  const ground = world.height(1.5, 0);
  const hero = useMemo(() => ({ ...look, ...MENU_LOOK }), [look]);
  return (
    <Canvas
      dpr={settings.quality === 'high' ? 1.5 : 1}
      camera={{ fov: 42, near: 0.1, far: 80, position: [-2.4, 1.2, 5.4] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        scene.fog = new THREE.FogExp2('#0a0618', 0.075);
        scene.background = new THREE.Color('#0a0618');
      }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <TimeUniform />
      <DriftCamera />
      <hemisphereLight args={['#6a5cff', '#05030c', 0.7]} />
      <directionalLight position={[-3, 10, 2]} intensity={2.1} color="#ffe6c2" />
      <directionalLight position={[4, 3, -6]} intensity={0.8} color="#6f9fb8" />
      <group position={[0, -ground, 0]}>
        <Terrain world={world} />
        <Flora world={world} density={0.45} />
        <Obstacles world={world} />
      </group>
      <Spinnable>
        <Hero look={hero} parts={parts} grow />
      </Spinnable>
      <School />
      <LightShafts />
      <MarineSnow />
      {post && (
        <EffectComposer multisampling={0}>
          <Noise opacity={0.045} premultiply />
          <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.55} radius={0.6} />
          <Vignette offset={0.3} darkness={0.85} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

function Pedestal({ color }: { color: string }) {
  const ring = useRef<THREE.Mesh>(null!);
  useFrame((st) => {
    ring.current.rotation.z = st.clock.elapsedTime * 0.4;
    const s = 1.6 + Math.sin(st.clock.elapsedTime * 2) * 0.05;
    ring.current.scale.setScalar(s);
  });
  return (
    <group position={[0, -1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh geometry={GEO.circle} material={glowMat(color, 0.12)} scale={1.8} />
      <mesh ref={ring} geometry={GEO.ring} material={glowMat(color, 0.7)} />
    </group>
  );
}

export function PreviewStage({ look, parts, grow = true, zoom = 1 }: { look: CreatureLook; parts: MutationId[]; grow?: boolean; zoom?: number }) {
  const settings = useMeta((s) => s.data.settings);
  const bloom = settings.bloom && settings.quality !== 'low';
  return (
    <Canvas
      dpr={1.25}
      camera={{ fov: 40, near: 0.1, far: 60, position: [0, 1.2, 5.6 / zoom] }}
      gl={{ antialias: !bloom, alpha: true }}
      onCreated={({ gl, camera }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.setClearColor(0x000000, 0);
        camera.lookAt(0, 0.1, 0);
      }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <hemisphereLight args={['#bff4ff', '#2a1240', 1.2]} />
      <directionalLight position={[3, 6, 4]} intensity={1.4} />
      <pointLight position={[0, 1.6, 1.5]} color={look.glow} intensity={6} distance={8} />
      <Float speed={2} rotationIntensity={0.15} floatIntensity={0.4}>
        <Hero look={look} parts={parts} grow={grow} />
      </Float>
      <Pedestal color={look.glow} />
      <Sparkles count={30} scale={[5, 3, 5]} size={2} speed={0.4} color={look.glow} opacity={0.8} />
      {bloom && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.6} radius={0.6} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
