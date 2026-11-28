/** Dynamic weather definitions. Each weather reshapes lighting, fog, and survival rules. */
import type { WeatherId } from './types';

export interface WeatherDef {
  id: WeatherId;
  name: string;
  icon: string;
  description: string;
  effect: string;
  fog: string;
  fogDensity: number;
  sky: string;
  ambient: number;
  sun: number;
  sunColor: string;
  hemiTop: string;
  hemiBottom: string;
  sunlit: boolean;
}

export const WEATHER: Record<WeatherId, WeatherDef> = {
  clear: {
    id: 'clear', name: 'Tidal Calm', icon: '☀', description: 'Warm shafts of light pierce the shallows.',
    effect: 'Chloroplasts photosynthesize.',
    fog: '#0c2a3a', fogDensity: 0.018, sky: '#0d3346', ambient: 0.75, sun: 1.6, sunColor: '#fff1d6',
    hemiTop: '#9fe8ff', hemiBottom: '#2a1240', sunlit: true,
  },
  spore_storm: {
    id: 'spore_storm', name: 'Spore Storm', icon: '❋', description: 'A choking blizzard of drifting spores.',
    effect: 'Heavy fog. -12% speed without Cilia. Motes multiply.',
    fog: '#3a2448', fogDensity: 0.045, sky: '#2b1a3a', ambient: 0.6, sun: 0.7, sunColor: '#ffb8f0',
    hemiTop: '#e0a8ff', hemiBottom: '#1a0c26', sunlit: false,
  },
  acid_rain: {
    id: 'acid_rain', name: 'Acid Rain', icon: '☂', description: 'Corrosive droplets hiss as they fall.',
    effect: 'Corrodes 1-2 HP/sec unless armored (Shell, Chitin, or 25%+ armor) or hovering.',
    fog: '#1e3318', fogDensity: 0.03, sky: '#18301a', ambient: 0.55, sun: 0.6, sunColor: '#d6ff9e',
    hemiTop: '#c6ff8a', hemiBottom: '#0d1a0a', sunlit: false,
  },
  bloom_night: {
    id: 'bloom_night', name: 'Bloom Night', icon: '☾', description: 'Darkness falls and the world glows.',
    effect: 'Predators hunt from farther away. +25% biomass.',
    fog: '#050816', fogDensity: 0.03, sky: '#03050f', ambient: 0.28, sun: 0.18, sunColor: '#8aa0ff',
    hemiTop: '#3a4aa0', hemiBottom: '#05020c', sunlit: false,
  },
  thermal_surge: {
    id: 'thermal_surge', name: 'Thermal Surge', icon: '♨', description: 'Vents roar to life across the floor.',
    effect: 'Thermal vents erupt far more often. Counts as warm light.',
    fog: '#3a1a10', fogDensity: 0.024, sky: '#2a120a', ambient: 0.65, sun: 1.2, sunColor: '#ffb07a',
    hemiTop: '#ffb38a', hemiBottom: '#200a08', sunlit: true,
  },
};

export const WEATHER_LIST = Object.keys(WEATHER) as WeatherId[];
