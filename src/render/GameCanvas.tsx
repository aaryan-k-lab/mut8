/** The in-game 3D scene. */
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { audio } from '../game/audio';
import { fx } from '../game/fx';
import { input } from '../game/input';
import { useMeta } from '../state/meta';
import { getGame, useApp } from '../state/session';
import { CameraRig, Atmosphere, FloatingText, Particles, WeatherFX } from './Effects';
import {
  CreaturesView, GibsView, InkView_, PickupsView, PlayerView, ProjectilesView, ShockwavesView, TelegraphsView,
} from './Entities';
import { Flora, Hazards, Liquid, Obstacles, Terrain, TimeUniform } from './Environment';

function SimDriver() {
  const paused = useApp((s) => s.paused);
  const choice = useApp((s) => s.choice);
  useFrame((_, rawDt) => {
    const g = getGame();
    if (!g) return;
    const dt = Math.min(rawDt, 1 / 20);
    if (!paused && !choice) g.update(dt);
    else if (g.phase === 'dead') g.update(dt);
    // ambient tension follows the danger around you
    if (Math.random() < 0.05) {
      const near = g.creatures.filter((c) => c.aware && Math.hypot(c.x - g.player.x, c.z - g.player.z) < 14).length;
      audio.setAmbientTension(Math.min(1, near / 5 + (g.weather === 'bloom_night' ? 0.2 : 0)));
    }
  }, -2);
  return null;
}

function World3D() {
  const runId = useApp((s) => s.runId);
  const quality = useMeta((s) => s.data.settings.quality);
  const g = getGame();
  if (!g) return null;
  const density = quality === 'low' ? 0.45 : quality === 'medium' ? 0.75 : 1;
  return (
    <group key={runId}>
      <Terrain world={g.world} />
      <Liquid />
      <Flora world={g.world} density={density} />
      <Obstacles world={g.world} />
      <Hazards world={g.world} />
      <PlayerView />
      <CreaturesView />
      <PickupsView />
      <ProjectilesView />
      <GibsView />
      <TelegraphsView />
      <InkView_ />
      <ShockwavesView />
    </group>
  );
}

export default function GameCanvas() {
  const settings = useMeta((s) => s.data.settings);
  const [dpr, setDpr] = useState(settings.quality === 'high' ? 1.5 : settings.quality === 'medium' ? 1.15 : 0.85);
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    fx.shakeEnabled = settings.shake && !settings.reducedMotion;
    audio.setVolume(settings.volume, settings.music);
  }, [settings]);

  useEffect(() => {
    if (!canvasEl) return;
    input.attach(canvasEl);
    audio.startAmbient('game');
    return () => {
      input.detach();
      audio.stopAmbient();
    };
  }, [canvasEl]);

  useEffect(() => {
    setDpr(settings.quality === 'high' ? 1.5 : settings.quality === 'medium' ? 1.15 : 0.85);
  }, [settings.quality]);

  const maxDpr = settings.quality === 'high' ? 2 : settings.quality === 'medium' ? 1.4 : 1;
  const bloom = settings.bloom && settings.quality !== 'low';
  return (
    <Canvas
      dpr={dpr}
      shadows={settings.quality === 'high'}
      camera={{ fov: 55, near: 0.1, far: 220, position: [0, 6, 10] }}
      gl={{ antialias: settings.quality !== 'low' && !bloom, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.1;
        setCanvasEl(gl.domElement);
      }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.6, d - 0.2))} onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.1))} />
      <TimeUniform />
      <SimDriver />
      <CameraRig />
      <Atmosphere shadows={settings.quality === 'high'} />
      <World3D />
      <Particles max={settings.quality === 'low' ? 700 : 1500} />
      <WeatherFX density={settings.quality === 'low' ? 0.4 : settings.quality === 'medium' ? 0.7 : 1} />
      <FloatingText />
      {bloom && (
        <EffectComposer multisampling={settings.quality === 'high' ? 4 : 0}>
          <Bloom mipmapBlur intensity={0.4} luminanceThreshold={0.82} luminanceSmoothing={0.25} radius={0.7} />
          <Vignette eskil={false} offset={0.22} darkness={0.75} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
