/** GPU particle pool, weather precipitation, atmosphere/lighting, camera rig, floating combat text. */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { fx } from '../game/fx';
import { input } from '../game/input';
import { clamp, damp, lerp } from '../game/rng';
import { WEATHER } from '../game/weather';
import type { WeatherId } from '../game/types';
import { useMeta } from '../state/meta';
import { getGame } from '../state/session';
import { softDotTexture } from './shared';

// ─────────────────────────────────────────────────────────────── particles
const particleVert = /* glsl */ `
  attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
  varying float vAlpha; varying vec3 vColor;
  uniform float uScale;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
    vAlpha = aAlpha; vColor = aColor;
  }`;
const particleFrag = /* glsl */ `
  uniform sampler2D uTex; varying float vAlpha; varying vec3 vColor;
  void main(){
    vec4 t = texture2D(uTex, gl_PointCoord);
    gl_FragColor = vec4(vColor * 1.6, t.a * vAlpha);
  }`;

export function Particles({ max = 1400 }: { max?: number }) {
  const { size } = useThree();
  const state = useMemo(() => {
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const sz = new Float32Array(max);
    const al = new Float32Array(max);
    const vel = new Float32Array(max * 3);
    const life = new Float32Array(max);
    const maxLife = new Float32Array(max);
    const grav = new Float32Array(max);
    const baseSize = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: softDotTexture() }, uScale: { value: 400 } },
      vertexShader: particleVert,
      fragmentShader: particleFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { pos, col, sz, al, vel, life, maxLife, grav, baseSize, geo, mat, cursor: 0 };
  }, [max]);
  const tmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    state.mat.uniforms.uScale.value = size.height * 0.9;
  }, [size.height, state]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = state;
    // spawn queued bursts
    for (const b of fx.bursts) {
      tmp.set(b.color);
      for (let i = 0; i < b.count; i++) {
        const k = s.cursor;
        s.cursor = (s.cursor + 1) % max;
        let vx = 0, vy = 0, vz = 0;
        const sp = b.speed * (0.5 + Math.random() * 0.7);
        if (b.shape === 'ring') {
          const a = Math.random() * Math.PI * 2;
          vx = Math.cos(a) * sp; vz = Math.sin(a) * sp; vy = (Math.random() - 0.3) * sp * 0.15;
        } else if (b.shape === 'up') {
          vx = (Math.random() - 0.5) * sp * 0.6; vz = (Math.random() - 0.5) * sp * 0.6; vy = sp * (0.6 + Math.random());
        } else if (b.shape === 'cone') {
          const a = Math.atan2(b.dirX ?? 0, b.dirZ ?? 1) + (Math.random() - 0.5) * 1.2;
          vx = Math.sin(a) * sp; vz = Math.cos(a) * sp; vy = (Math.random() - 0.5) * sp * 0.4;
        } else if (b.shape === 'trail') {
          vx = (Math.random() - 0.5) * sp; vy = (Math.random() - 0.5) * sp; vz = (Math.random() - 0.5) * sp;
        } else {
          const u = Math.random() * 2 - 1;
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(1 - u * u);
          vx = r * Math.cos(a) * sp; vy = u * sp * 0.8 + sp * 0.3; vz = r * Math.sin(a) * sp;
        }
        s.pos[k * 3] = b.x; s.pos[k * 3 + 1] = b.y; s.pos[k * 3 + 2] = b.z;
        s.vel[k * 3] = vx; s.vel[k * 3 + 1] = vy; s.vel[k * 3 + 2] = vz;
        const v = 0.85 + Math.random() * 0.3;
        s.col[k * 3] = tmp.r * v; s.col[k * 3 + 1] = tmp.g * v; s.col[k * 3 + 2] = tmp.b * v;
        const l = b.life * (0.6 + Math.random() * 0.6);
        s.life[k] = l; s.maxLife[k] = l;
        s.grav[k] = b.gravity;
        s.baseSize[k] = b.size * (0.6 + Math.random() * 0.8);
      }
    }
    fx.bursts.length = 0;
    // simulate
    for (let k = 0; k < max; k++) {
      if (s.life[k] <= 0) {
        if (s.al[k] !== 0) { s.al[k] = 0; s.sz[k] = 0; }
        continue;
      }
      s.life[k] -= dt;
      const drag = 1 - Math.min(1, dt * 2.2);
      s.vel[k * 3] *= drag; s.vel[k * 3 + 2] *= drag;
      s.vel[k * 3 + 1] = s.vel[k * 3 + 1] * drag + s.grav[k] * dt;
      s.pos[k * 3] += s.vel[k * 3] * dt;
      s.pos[k * 3 + 1] += s.vel[k * 3 + 1] * dt;
      s.pos[k * 3 + 2] += s.vel[k * 3 + 2] * dt;
      const t = Math.max(0, s.life[k] / s.maxLife[k]);
      s.al[k] = t < 0.7 ? t / 0.7 : 1;
      s.sz[k] = s.baseSize[k] * (0.4 + t * 0.6);
    }
    const g = s.geo;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  });
  return <points geometry={state.geo} material={state.mat} frustumCulled={false} renderOrder={5} />;
}

// ─────────────────────────────────────────────────────────────── weather precipitation
const precipVert = /* glsl */ `
  uniform float uTime; uniform vec3 uCenter; uniform float uSpeed; uniform float uDrift; uniform float uSize; uniform float uScale;
  attribute float aSeed;
  varying float vSeed;
  void main(){
    vec3 p = position;
    float h = 22.0;
    p.y = mod(p.y - uTime * uSpeed * (0.7 + aSeed * 0.6), h) - 4.0;
    p.x += sin(uTime * 0.7 + aSeed * 30.0) * uDrift;
    p.z += cos(uTime * 0.5 + aSeed * 20.0) * uDrift;
    vec3 wp = vec3(uCenter.x + mod(p.x - uCenter.x + 30.0, 60.0) - 30.0, uCenter.y + p.y, uCenter.z + mod(p.z - uCenter.z + 30.0, 60.0) - 30.0);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_PointSize = uSize * uScale * (0.6 + aSeed * 0.8) / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
    vSeed = aSeed;
  }`;
const precipFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; uniform float uStreak; uniform sampler2D uTex;
  varying float vSeed;
  void main(){
    vec2 c = gl_PointCoord - 0.5;
    float a;
    if (uStreak > 0.5) a = smoothstep(0.08, 0.0, abs(c.x)) * smoothstep(0.5, 0.1, abs(c.y));
    else a = texture2D(uTex, gl_PointCoord).a;
    gl_FragColor = vec4(uColor, a * uOpacity * (0.5 + vSeed * 0.5));
  }`;

interface PrecipCfg { color: string; speed: number; drift: number; size: number; streak: boolean; opacity: number }
const PRECIP: Partial<Record<WeatherId, PrecipCfg>> = {
  acid_rain: { color: '#c6ff8a', speed: 18, drift: 0.3, size: 1.4, streak: true, opacity: 0.7 },
  spore_storm: { color: '#e0b8ff', speed: 1.2, drift: 3, size: 0.9, streak: false, opacity: 0.85 },
  bloom_night: { color: '#7dffd8', speed: -0.4, drift: 2, size: 0.55, streak: false, opacity: 1 },
  thermal_surge: { color: '#ffb36b', speed: -2.5, drift: 1.2, size: 0.45, streak: false, opacity: 0.9 },
  clear: { color: '#bff4ff', speed: -0.25, drift: 1.5, size: 0.3, streak: false, opacity: 0.45 },
};

function PrecipLayer({ id, count }: { id: WeatherId; count: number }) {
  const cfg = PRECIP[id]!;
  const { size } = useThree();
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.random() * 60;
      pos[i * 3 + 1] = Math.random() * 22;
      pos[i * 3 + 2] = Math.random() * 60;
      seed[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSpeed: { value: cfg.speed }, uDrift: { value: cfg.drift },
        uSize: { value: cfg.size }, uScale: { value: 300 }, uColor: { value: new THREE.Color(cfg.color) }, uOpacity: { value: 0 },
        uStreak: { value: cfg.streak ? 1 : 0 }, uTex: { value: softDotTexture() },
      },
      vertexShader: precipVert,
      fragmentShader: precipFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geo: g, mat: m };
  }, [count, cfg]);
  useFrame((st, dt) => {
    const g = getGame();
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uScale.value = size.height * 0.6;
    const c = g ? g.player : st.camera.position;
    mat.uniforms.uCenter.value.set(c.x, (g ? g.player.y : 0) - 2, c.z);
    let w = 0;
    if (g) {
      if (g.weather === id) w = g.weatherBlend;
      else if (g.prevWeather === id) w = 1 - g.weatherBlend;
    } else w = id === 'clear' ? 1 : 0;
    mat.uniforms.uOpacity.value = damp(mat.uniforms.uOpacity.value, w * cfg.opacity, 3, dt);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

export function WeatherFX({ density = 1 }: { density?: number }) {
  const n = (k: number) => Math.floor(k * density);
  return (
    <>
      <PrecipLayer id="acid_rain" count={n(1600)} />
      <PrecipLayer id="spore_storm" count={n(900)} />
      <PrecipLayer id="bloom_night" count={n(300)} />
      <PrecipLayer id="thermal_surge" count={n(400)} />
      <PrecipLayer id="clear" count={n(250)} />
    </>
  );
}

// ─────────────────────────────────────────────────────────────── lighting + atmosphere
export function Atmosphere({ shadows }: { shadows: boolean }) {
  const { scene } = useThree();
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const amb = useRef<THREE.AmbientLight>(null!);
  const cur = useMemo(
    () => ({ fog: new THREE.Color('#0c2a3a'), sky: new THREE.Color('#0d3346'), top: new THREE.Color(), bot: new THREE.Color(), sunC: new THREE.Color(), density: 0.02, sun: 1, ambient: 0.7 }),
    [],
  );
  const a = useMemo(() => new THREE.Color(), []);
  const b = useMemo(() => new THREE.Color(), []);
  useEffect(() => {
    scene.fog = new THREE.FogExp2(cur.fog.getHex(), cur.density);
    scene.background = cur.sky.clone();
    return () => {
      scene.fog = null;
      scene.background = null;
    };
  }, [scene, cur]);
  useFrame((_, dt) => {
    const g = getGame();
    const w1 = WEATHER[g ? g.prevWeather : 'clear'];
    const w2 = WEATHER[g ? g.weather : 'clear'];
    const t = g ? g.weatherBlend : 1;
    const k = Math.min(1, dt * 2);
    const mix = (c1: string, c2: string, target: THREE.Color) => target.lerp(a.set(c1).lerp(b.set(c2), t), k);
    mix(w1.fog, w2.fog, cur.fog);
    mix(w1.sky, w2.sky, cur.sky);
    mix(w1.hemiTop, w2.hemiTop, cur.top);
    mix(w1.hemiBottom, w2.hemiBottom, cur.bot);
    mix(w1.sunColor, w2.sunColor, cur.sunC);
    cur.density = lerp(cur.density, lerp(w1.fogDensity, w2.fogDensity, t), k);
    cur.sun = lerp(cur.sun, lerp(w1.sun, w2.sun, t), k);
    cur.ambient = lerp(cur.ambient, lerp(w1.ambient, w2.ambient, t), k);
    if (g?.surfaced) {
      const ks = Math.min(1, dt * 0.8);
      cur.fog.lerp(a.set('#a8d8f0'), ks);
      cur.sky.lerp(b.set('#79c2f0'), ks);
      cur.top.lerp(a.set('#ffffff'), ks);
      cur.density = lerp(cur.density, 0.006, ks);
      cur.sun = lerp(cur.sun, 1.8, ks);
      cur.ambient = lerp(cur.ambient, 1.1, ks);
    }
    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.copy(cur.fog);
      fog.density = cur.density;
    }
    if (scene.background instanceof THREE.Color) scene.background.copy(cur.sky);
    hemi.current.color.copy(cur.top);
    hemi.current.groundColor.copy(cur.bot);
    hemi.current.intensity = cur.ambient * 1.4;
    amb.current.intensity = cur.ambient * 0.35;
    sun.current.color.copy(cur.sunC);
    sun.current.intensity = cur.sun * 1.6;
    if (g) {
      const p = g.player;
      sun.current.position.set(p.x + 12, p.y + 22, p.z + 8);
      sun.current.target.position.set(p.x, p.y, p.z);
      sun.current.target.updateMatrixWorld();
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} intensity={1} />
      <ambientLight ref={amb} intensity={0.25} />
      <directionalLight
        ref={sun}
        position={[12, 22, 8]}
        intensity={1.5}
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0015}
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────── camera
export function CameraRig() {
  const { camera } = useThree();
  const st = useRef({ yaw: 0.0, pitch: 0.5, zoom: 1, x: 0, y: 5, z: 10, tx: 0, ty: 0, tz: 0, deathSpin: 0, init: false });
  const settings = useMeta((s) => s.data.settings);
  useFrame((_, rawDt) => {
    const g = getGame();
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const s = st.current;
    const p = g.player;
    const sens = settings.sensitivity;
    s.yaw -= input.mouseDX * 0.0032 * sens;
    s.pitch = clamp(s.pitch + input.mouseDY * 0.0026 * sens * (settings.invertY ? -1 : 1), 0.18, 1.25);
    s.zoom = clamp(s.zoom + input.wheel * 0.08, 0.6, 1.7);
    if (input.isDown('KeyZ')) s.yaw += dt * 2;
    if (input.isDown('KeyC')) s.yaw -= dt * 2;
    if (!p.alive) {
      s.deathSpin += dt;
      s.yaw += dt * 0.25;
    } else s.deathSpin = 0;
    g.camYaw = s.yaw;
    const dist = (5.2 + p.visualSize * 4.2) * s.zoom * (p.alive ? 1 : 0.8 + Math.min(0.5, s.deathSpin * 0.2));
    const tx = p.x, ty = p.y + p.visualSize * 0.6, tz = p.z;
    if (!s.init) {
      s.tx = tx; s.ty = ty; s.tz = tz; s.init = true;
    }
    s.tx = damp(s.tx, tx, 10, dt);
    s.ty = damp(s.ty, ty, 6, dt);
    s.tz = damp(s.tz, tz, 10, dt);
    let cx = s.tx + Math.sin(s.yaw) * Math.cos(s.pitch) * dist;
    let cy = s.ty + Math.sin(s.pitch) * dist;
    let cz = s.tz + Math.cos(s.yaw) * Math.cos(s.pitch) * dist;
    const ground = g.world.height(cx, cz) + 0.8;
    if (cy < ground) cy = ground;
    // shake
    const sh = fx.shake;
    if (sh > 0) {
      const amt = sh * sh * 0.45;
      const t = performance.now() * 0.05;
      cx += Math.sin(t * 1.7) * amt;
      cy += Math.sin(t * 2.3 + 1) * amt * 0.7;
      cz += Math.cos(t * 1.9) * amt;
      fx.shake = Math.max(0, sh - dt * 2.5);
    }
    camera.position.set(cx, cy, cz);
    camera.lookAt(s.tx, s.ty, s.tz);
    const cam = camera as THREE.PerspectiveCamera;
    const wantFov = 55 + Math.min(8, p.anim.dash * 8) + (g.timeScale < 0.9 ? -4 : 0);
    if (Math.abs(cam.fov - wantFov) > 0.05) {
      cam.fov = damp(cam.fov, wantFov, 6, dt);
      cam.updateProjectionMatrix();
    }
    input.endFrame();
  }, -1);
  return null;
}

// ─────────────────────────────────────────────────────────────── floating combat text
let textLayer: HTMLDivElement | null = null;
export function registerTextLayer(el: HTMLDivElement | null) {
  textLayer = el;
}

interface TextSlot { el: HTMLDivElement; life: number; x: number; y: number; z: number; vy: number; big: boolean }

export function FloatingText() {
  const { camera, size } = useThree();
  const slots = useRef<TextSlot[]>([]);
  const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    if (!textLayer) return;
    const layer = textLayer;
    const els: TextSlot[] = [];
    for (let i = 0; i < 28; i++) {
      const el = document.createElement('div');
      el.className = 'float-text';
      layer.appendChild(el);
      els.push({ el, life: 0, x: 0, y: 0, z: 0, vy: 0, big: false });
    }
    slots.current = els;
    return () => {
      els.forEach((s) => s.el.remove());
      slots.current = [];
    };
  }, []);
  useFrame((_, dt) => {
    const list = slots.current;
    if (!list.length) {
      fx.texts.length = 0;
      return;
    }
    for (const t of fx.texts) {
      let slot = list.find((s) => s.life <= 0);
      if (!slot) slot = list.reduce((a, b) => (a.life < b.life ? a : b));
      slot.life = t.big ? 1.1 : 0.85;
      slot.x = t.x + (Math.random() - 0.5) * 0.5;
      slot.y = t.y;
      slot.z = t.z + (Math.random() - 0.5) * 0.5;
      slot.vy = t.big ? 2.2 : 1.6;
      slot.big = t.big;
      slot.el.textContent = t.text;
      slot.el.style.color = t.color;
      slot.el.style.fontSize = t.big ? '22px' : '14px';
    }
    fx.texts.length = 0;
    for (const s of list) {
      if (s.life <= 0) {
        if (s.el.style.opacity !== '0') s.el.style.opacity = '0';
        continue;
      }
      s.life -= dt;
      s.y += s.vy * dt;
      s.vy *= 1 - Math.min(1, dt * 2.5);
      v.set(s.x, s.y, s.z).project(camera);
      if (v.z > 1) { s.el.style.opacity = '0'; continue; }
      const px = (v.x * 0.5 + 0.5) * size.width;
      const py = (-v.y * 0.5 + 0.5) * size.height;
      const age = (s.big ? 1.1 : 0.85) - s.life;
      const pop = age < 0.1 ? 0.6 + age * 6 : 1;
      s.el.style.transform = `translate(-50%, -50%) translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${pop.toFixed(2)})`;
      s.el.style.opacity = String(Math.min(1, s.life * 3));
    }
  });
  return null;
}
