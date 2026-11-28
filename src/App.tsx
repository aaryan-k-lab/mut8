import { useEffect } from 'react';
import { audio } from './game/audio';
import GameCanvas from './render/GameCanvas';
import { useMeta } from './state/meta';
import { useApp } from './state/session';
import { Encyclopedia } from './ui/Encyclopedia';
import { HUD } from './ui/HUD';
import { MainMenu } from './ui/MainMenu';
import { Achievements, Customize, Daily, Settings, Stats } from './ui/MetaScreens';
import { DeathScreen, MutationChoice, PauseMenu } from './ui/Overlays';
import { Phylogeny } from './ui/Phylogeny';

function GameScreen() {
  return (
    <div className="absolute inset-0 bg-abyss-950">
      <GameCanvas />
      <HUD />
      <MutationChoice />
      <PauseMenu />
      <DeathScreen />
    </div>
  );
}

function Splash() {
  return (
    <div className="bg-abyss-gradient absolute inset-0 flex flex-col items-center justify-center">
      <div className="title-glow animate-pulseGlow font-display text-5xl font-black text-white">MUT8</div>
      <div className="mt-2 font-display text-[10px] uppercase tracking-[0.4em] text-lume-soft/60">Sequencing genome…</div>
    </div>
  );
}

export default function App() {
  const loaded = useMeta((s) => s.loaded);
  const load = useMeta((s) => s.load);
  const screen = useApp((s) => s.screen);
  const settings = useMeta((s) => s.data.settings);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    audio.setVolume(settings.volume, settings.music);
  }, [settings.volume, settings.music]);

  // Browsers require a gesture before audio can start.
  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      if (useApp.getState().screen !== 'game') audio.startAmbient('menu');
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (screen === 'game') return;
    // menus keep a soft ambient bed (no-op until audio is unlocked by a gesture)
    audio.startAmbient('menu');
  }, [screen]);

  if (!loaded) return <Splash />;

  return (
    <div className="relative h-full w-full overflow-hidden" key={screen === 'game' ? 'game' : 'meta'}>
      {screen === 'game' && <GameScreen />}
      {screen === 'menu' && <MainMenu />}
      {screen !== 'game' && screen !== 'menu' && (
        <div className="absolute inset-0 animate-rise" key={screen}>
          {screen === 'phylogeny' && <Phylogeny />}
          {screen === 'encyclopedia' && <Encyclopedia />}
          {screen === 'customize' && <Customize />}
          {screen === 'achievements' && <Achievements />}
          {screen === 'stats' && <Stats />}
          {screen === 'settings' && <Settings />}
          {screen === 'daily' && <Daily />}
        </div>
      )}
    </div>
  );
}
