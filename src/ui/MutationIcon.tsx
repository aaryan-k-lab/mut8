/** Hand-built SVG glyphs for every mutation, used across the HUD, cards, and the Phylogeny Tree. */
import type { MutationId } from '../game/types';
import { MUTATIONS } from '../game/mutations';

const glyphs: Record<MutationId, JSX.Element> = {
  horns: <path d="M7 19c0-6 3-9 6-10M25 19c0-6-3-9-6-10M8 18c-3-4-3-9 0-12M24 18c3-4 3-9 0-12" />,
  mandibles: <path d="M10 10c-4 4-4 10 2 13l2-3M22 10c4 4 4 10-2 13l-2-3M13 14h6" />,
  compound_eyes: (
    <g>
      <circle cx="11" cy="16" r="5" />
      <circle cx="21" cy="16" r="5" />
      <path d="M8 14h6M8 18h6M18 14h6M18 18h6M11 11v10M21 11v10" opacity=".6" />
    </g>
  ),
  antennae: <path d="M14 24c0-8-4-12-7-16M18 24c0-8 4-12 7-16M7 8a1.5 1.5 0 1 0 .1 0M25 8a1.5 1.5 0 1 0 .1 0" />,
  insect_wings: <path d="M16 10v14M16 12c-6-6-12-4-11 1 1 4 7 4 11 1M16 12c6-6 12-4 11 1-1 4-7 4-11 1M16 16c-5 1-8 5-6 7 2 1 5-2 6-5M16 16c5 1 8 5 6 7-2 1-5-2-6-5" />,
  membrane_wings: <path d="M16 12l-12-4 2 6 3-1 1 5 3-2 3 4M16 12l12-4-2 6-3-1-1 5-3-2-3 4M16 12v10" />,
  spiked_carapace: <path d="M5 22c2-8 8-12 11-12s9 4 11 12M8 16l-3-5M12 12l-1-6M16 11V4M20 12l1-6M24 16l3-5" />,
  shell_dome: <path d="M4 22c0-8 5-13 12-13s12 5 12 13zM10 22c0-6 3-10 6-10s6 4 6 10M16 9v13" />,
  tentacles: <path d="M8 6c0 8 4 6 4 12s-4 6-2 9M16 6c0 7-3 8-1 13s2 5 1 8M24 6c0 8-4 6-4 12s4 6 2 9" />,
  jointed_legs: <path d="M16 12v6M16 14l-6-4-4 10M16 14l6-4 4 10M16 17l-7 2-2 7M16 17l7 2 2 7" />,
  fins: <path d="M6 20c4-10 10-12 18-12-2 4-2 8 0 12-8 0-14-2-18 0zM10 17h10M12 13l8 1" />,
  claws: <path d="M8 26v-8c0-4 2-6 4-6M12 12c-3-1-5-4-4-7 3 0 5 2 5 5M12 12c0-3 2-6 5-6 0 3-2 5-5 6M24 26v-8c0-4-2-6-4-6" />,
  flagellum: <path d="M24 8a3 3 0 1 0 .1 0M21 10c-6 2-2 6-8 8s-2 6-8 8" />,
  stinger: <path d="M8 24c4 0 6-3 7-7s3-9 8-9c3 0 3 3 1 4l-3 1M23 8l4-3" />,
  club_tail: <path d="M4 24c5-1 8-4 12-8M20 12a4 4 0 1 0 .1 0M20 6v2M26 12h-2M24 7l-1 1" />,
  chitin: <path d="M6 10h20M5 16h22M6 22h20M10 10c-2 2-2 10 0 12M22 10c2 2 2 10 0 12" />,
  bioluminescence: (
    <g>
      <circle cx="16" cy="16" r="4" />
      <path d="M16 5v4M16 23v4M5 16h4M23 16h4M8 8l3 3M21 21l3 3M24 8l-3 3M11 21l-3 3" />
    </g>
  ),
  toxic_skin: (
    <g>
      <path d="M16 5c5 6 7 9 7 13a7 7 0 0 1-14 0c0-4 2-7 7-13z" />
      <circle cx="14" cy="18" r="1.5" />
      <circle cx="18" cy="14" r="1" />
    </g>
  ),
  cilia: (
    <g>
      <circle cx="16" cy="16" r="6" />
      <path d="M16 6v3M16 23v3M6 16h3M23 16h3M9 9l2 2M21 21l2 2M23 9l-2 2M11 21l-2 2" />
    </g>
  ),
  camouflage: <path d="M5 16c3-5 7-8 11-8s8 3 11 8c-3 5-7 8-11 8s-8-3-11-8zM12 14l2 3M18 13l2 2M15 19l3 1" strokeDasharray="2 2" />,
  second_heart: <path d="M16 26s-10-6-10-13a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 7-10 13-10 13zM11 15h3l2-3 2 6 2-3h2" />,
  acid_gland: (
    <g>
      <path d="M12 6h8M13 6v6l-6 10a3 3 0 0 0 3 4h12a3 3 0 0 0 3-4l-6-10V6" />
      <path d="M10 20h12" opacity=".6" />
    </g>
  ),
  ink_sac: (
    <g>
      <path d="M16 6c6 0 9 5 9 10 0 6-4 10-9 10s-9-4-9-10c0-5 3-10 9-10z" />
      <path d="M12 16c2 2 6 2 8 0" />
    </g>
  ),
  photosynthetic: <path d="M16 26V14M16 14c-6 0-9-4-9-9 6 0 9 4 9 9zM16 18c5 0 8-3 8-7-5 0-8 3-8 7z" />,
  hyper_metabolism: <path d="M17 4l-8 14h6l-2 10 9-15h-6z" />,
};

export function MutationIcon({ id, size = 28, color, locked = false, className = '' }: { id: MutationId; size?: number; color?: string; locked?: boolean; className?: string }) {
  const c = locked ? 'rgba(255,255,255,0.18)' : color ?? MUTATIONS[id].color;
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke={c} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}
      style={locked ? undefined : { filter: `drop-shadow(0 0 4px ${c})` }}>
      {locked ? <text x="16" y="21" textAnchor="middle" fontSize="14" fill={c} stroke="none" fontFamily="Unbounded">?</text> : glyphs[id]}
    </svg>
  );
}
