/** Shared geometries, material factories and procedural textures for the renderer. */
import * as THREE from 'three';

export const GEO = {
  sphere: new THREE.SphereGeometry(1, 28, 20),
  sphereLo: new THREE.SphereGeometry(1, 12, 8),
  ico: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  octa: new THREE.OctahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  cone: new THREE.ConeGeometry(1, 1, 10),
  coneLo: new THREE.ConeGeometry(1, 1, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cylTaper: new THREE.CylinderGeometry(0.6, 1, 1, 8),
  torus: new THREE.TorusGeometry(1, 0.08, 6, 28),
  circle: new THREE.CircleGeometry(1, 32),
  ring: new THREE.RingGeometry(0.92, 1, 48),
  plane: new THREE.PlaneGeometry(1, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
};

// Cones/cylinders pivot from their base so parts can rotate naturally.
GEO.cone.translate(0, 0.5, 0);
GEO.coneLo.translate(0, 0.5, 0);
GEO.cyl.translate(0, 0.5, 0);
GEO.cylTaper.translate(0, 0.5, 0);

const matCache = new Map<string, THREE.Material>();

export function stdMat(color: string, opts: { emissive?: string; ei?: number; rough?: number; metal?: number; flat?: boolean; opacity?: number } = {}) {
  const key = `${color}|${opts.emissive}|${opts.ei}|${opts.rough}|${opts.metal}|${opts.flat}|${opts.opacity}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      emissive: opts.emissive ?? color,
      emissiveIntensity: (opts.ei ?? 0.15) * 0.35,
      roughness: opts.rough ?? 0.45,
      metalness: opts.metal ?? 0.05,
      flatShading: !!opts.flat,
      transparent: opts.opacity !== undefined && opts.opacity < 1,
      opacity: opts.opacity ?? 1,
      side: opts.opacity !== undefined && opts.opacity < 1 ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: !(opts.opacity !== undefined && opts.opacity < 1),
    });
    matCache.set(key, m);
  }
  return m;
}

export function glowMat(color: string, opacity = 1) {
  const key = `glow|${color}|${opacity}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    matCache.set(key, m);
  }
  return m;
}

/** Fresnel rim shell: gives every creature a soft bioluminescent outline. */
export function rimMaterial(color: string) {
  const key = `rim|${color}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: 2.6 }, uStrength: { value: 0.45 } },
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uPower; uniform float uStrength;
        varying vec3 vN; varying vec3 vV;
        void main(){
          float f = pow(1.0 - max(dot(vN, vV), 0.0), uPower) * uStrength;
          gl_FragColor = vec4(uColor * f, f);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    matCache.set(key, m);
  }
  return m;
}

const texCache = new Map<string, THREE.Texture>();

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/**
 * Realistic skin albedo (multiplied with body color): dorsal countershading, pale belly,
 * soft-edged pattern, mottling and fine speckle.
 */
export function skinTexture(kind: 'none' | 'spots' | 'stripes' | 'rings'): THREE.Texture {
  const key = 'skin|' + kind;
  const cached = texCache.get(key);
  if (cached) return cached;
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#6e6e74');
  grad.addColorStop(0.35, '#c4c4c8');
  grad.addColorStop(0.6, '#f0f0f0');
  grad.addColorStop(1, '#ffffff');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const r = rng(11);
  // large soft mottling
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = r() * H * 0.7, rad = 10 + r() * 40;
    const m = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > 0.5;
    m.addColorStop(0, dark ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.10)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.filter = 'blur(2px)';
  g.fillStyle = 'rgba(20,18,24,0.5)';
  g.strokeStyle = 'rgba(20,18,24,0.45)';
  if (kind === 'spots') {
    for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(r() * W, 20 + r() * 150, 3 + r() * 9, 2 + r() * 6, r() * 3, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'stripes') {
    g.lineWidth = 9;
    for (let x = 0; x < W; x += 38) { g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 16, 60, x - 14, 110, x + 8, 170); g.stroke(); }
  } else if (kind === 'rings') {
    g.lineWidth = 6;
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r() * W, 20 + r() * 140, 6 + r() * 10, 0, Math.PI * 2); g.stroke(); }
  }
  g.filter = 'none';
  // fine speckle
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
    g.fillRect(r() * W, r() * H, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

/** Height map of overlapping scales + pores, used as a bump map for organic surface detail. */
export function scaleBump(): THREE.Texture {
  const cached = texCache.get('bump');
  if (cached) return cached;
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, W, H);
  const step = 9;
  for (let y = 0, row = 0; y < H + step; y += step * 0.7, row++) {
    for (let x = (row % 2) * step * 0.5; x < W + step; x += step) {
      const m = g.createRadialGradient(x, y - 2, 0, x, y, step * 0.75);
      m.addColorStop(0, 'rgba(255,255,255,0.55)');
      m.addColorStop(0.8, 'rgba(128,128,128,0.2)');
      m.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = m;
      g.beginPath();
      g.arc(x, y, step * 0.75, 0, Math.PI * 2);
      g.fill();
    }
  }
  const r = rng(5);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.2})`; g.fillRect(r() * W, r() * H, 1, 1); }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  texCache.set('bump', tex);
  return tex;
}

/** Grayscale body pattern textures (multiplied with the body color). */
export function patternTexture(kind: 'none' | 'spots' | 'stripes' | 'rings'): THREE.Texture | null {
  if (kind === 'none') return null;
  const cached = texCache.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = 'rgba(30,30,40,0.55)';
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'spots') {
    for (let i = 0; i < 46; i++) {
      g.beginPath();
      g.arc(rnd() * 256, 16 + rnd() * 96, 3 + rnd() * 9, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'stripes') {
    for (let x = 0; x < 256; x += 22) {
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 10, 40, x - 10, 80, x + 6, 128);
      g.lineWidth = 7;
      g.strokeStyle = 'rgba(30,30,40,0.5)';
      g.stroke();
    }
  } else {
    for (let y = 14; y < 128; y += 20) {
      g.fillRect(0, y, 256, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  texCache.set(kind, tex);
  return tex;
}

/** Soft radial sprite used by particles and glows. */
export function softDotTexture(): THREE.Texture {
  const cached = texCache.get('dot');
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  texCache.set('dot', tex);
  return tex;
}

/** Points on a unit sphere (deterministic) for scattering surface details. */
export function surfacePoints(n: number, seed: number, minY = -0.2): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  while (out.length < n) {
    const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    if (v.lengthSq() > 1 || v.lengthSq() < 0.01) continue;
    v.normalize();
    if (v.y < minY) continue;
    if (v.z > 0.75) continue; // keep face clear
    out.push(v);
  }
  return out;
}

const UP = new THREE.Vector3(0, 1, 0);
export function quatFromNormal(n: THREE.Vector3) {
  return new THREE.Quaternion().setFromUnitVectors(UP, n);
}

export const SHAPE_SCALE: Record<string, [number, number, number]> = {
  round: [1, 1, 1],
  oval: [0.88, 0.86, 1.22],
  tear: [0.86, 0.92, 1.3],
  squat: [1.18, 0.74, 1.08],
  star: [0.62, 0.32, 0.62],
  tall: [0.55, 1.45, 0.5],
};
