/** Mutation catalog: every body part the organism can evolve. */
import type { AbilityId, Flag, MutationId, Rarity, Slot, StatMods } from './types';

export interface MutationDef {
  id: MutationId;
  name: string;
  slot: Slot;
  rarity: Rarity;
  color: string;
  tagline: string;
  upsides: string[];
  downsides: string[];
  mods: StatMods;
  flags?: Flag[];
  ability?: AbilityId;
  hint: string;
  lore: string;
}

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#7cf5d2',
  rare: '#6fb6ff',
  epic: '#c38bff',
  mythic: '#ffcc5c',
};

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 10, rare: 5, epic: 2, mythic: 0.8 };

export const SLOT_LABEL: Record<Slot, string> = {
  head: 'Head', back: 'Dorsal', sides: 'Limbs', tail: 'Tail', skin: 'Integument', core: 'Core Organ',
};

const M = (d: MutationDef) => d;

export const MUTATIONS: Record<MutationId, MutationDef> = {
  horns: M({
    id: 'horns', name: 'Keratin Horns', slot: 'head', rarity: 'rare', color: '#ffe2b8',
    tagline: 'Turn every dash into a battering ram.',
    upsides: ['+30% bite damage', 'Dashing into creatures gores them'],
    downsides: ['-5% speed'],
    mods: { damagePct: 0.3, speedPct: -0.05 }, flags: ['dashDamage'],
    hint: 'Swordfish carry one as a bill.',
    lore: 'Dense keratin spirals grown from the cranial ridge. Ancient brutes used them to settle disputes the loud way.',
  }),
  mandibles: M({
    id: 'mandibles', name: 'Serrated Mandibles', slot: 'head', rarity: 'common', color: '#ffb36b',
    tagline: 'A slightly sharper bite.',
    upsides: ['+8% bite damage'],
    downsides: [],
    mods: { damagePct: 0.08 },
    hint: 'Humboldt squid and anglerfish bite with these.',
    lore: 'Twin saw-blades of hardened chitin. Every meal is an opportunity to rebuild.',
  }),
  compound_eyes: M({
    id: 'compound_eyes', name: 'Compound Eyes', slot: 'head', rarity: 'rare', color: '#ff4f6d',
    tagline: 'Thousands of lenses find every weak point.',
    upsides: ['+18% critical chance', 'Threat indicators for off-screen predators'],
    downsides: ['-10% max health'],
    mods: { crit: 0.18, hpPct: -0.1 }, flags: ['sense'],
    hint: 'Pistol shrimp watch you through faceted lenses.',
    lore: 'Each facet sees a sliver of the world; together they see the moment before you move.',
  }),
  antennae: M({
    id: 'antennae', name: 'Feeler Antennae', slot: 'head', rarity: 'common', color: '#9effa8',
    tagline: 'Taste the currents. Find more food.',
    upsides: ['+8% biomass gain'],
    downsides: [],
    mods: { biomassPct: 0.08 },
    hint: 'Krill and shrimp twitch long feelers.',
    lore: 'Chemoreceptive filaments that read the soup of the world like a menu.',
  }),
  insect_wings: M({
    id: 'insect_wings', name: 'Gossamer Wings', slot: 'back', rarity: 'rare', color: '#bfefff',
    tagline: 'Blink-fast dashes with less recovery.',
    upsides: ['+40% dash distance', '-25% dash cooldown', '+8% speed'],
    downsides: ['-12% max health'],
    mods: { dashPowerPct: 0.4, dashCdPct: -0.25, speedPct: 0.08, hpPct: -0.12 },
    hint: 'Humboldt squid ripple fin-sails like these.',
    lore: 'Veined panes thinner than a breath. They hum at frequencies that unsettle prey.',
  }),
  membrane_wings: M({
    id: 'membrane_wings', name: 'Membrane Sails', slot: 'back', rarity: 'epic', color: '#d39bff',
    tagline: 'Hover above acid and thorn alike.',
    upsides: ['Immune to ground hazards', '+10% speed'],
    downsides: ['-10% armor'],
    mods: { speedPct: 0.1, armor: -0.1 }, flags: ['hover'],
    hint: 'Gannets ride the wind on these.',
    lore: 'Leathery sheets stretched between elongated digits, buoyed by warm vent air.',
  }),
  spiked_carapace: M({
    id: 'spiked_carapace', name: 'Spiked Carapace', slot: 'back', rarity: 'rare', color: '#ff8a5c',
    tagline: 'Hurt me and you hurt yourself.',
    upsides: ['Reflect 35% of melee damage', '+8% armor'],
    downsides: ['-8% speed'],
    mods: { reflect: 0.35, armor: 0.08, speedPct: -0.08 },
    hint: 'Puffers and swordfish bristle with these.',
    lore: 'A crown of hollow spines. Anything that bites it learns a lesson, briefly.',
  }),
  shell_dome: M({
    id: 'shell_dome', name: 'Dome Shell', slot: 'back', rarity: 'common', color: '#c9b48a',
    tagline: 'A slow, safe little fortress.',
    upsides: ['+10% armor'],
    downsides: [],
    mods: { armor: 0.1 },
    hint: 'Isopods and crabs carry their homes upon their backs.',
    lore: 'Calcified plates fused into a dome. Patience is a survival strategy too.',
  }),
  tentacles: M({
    id: 'tentacles', name: 'Grasping Tentacles', slot: 'sides', rarity: 'rare', color: '#ff7ad9',
    tagline: 'Long reach, sticky grip.',
    upsides: ['+35% bite reach', 'Bites slow targets by 40%'],
    downsides: ['-5% speed'],
    mods: { rangePct: 0.35, speedPct: -0.05 }, flags: ['grab'],
    hint: 'Squid and jellies drift with these trailing.',
    lore: 'Hydrostatic limbs lined with suckers. They never let go willingly.',
  }),
  jointed_legs: M({
    id: 'jointed_legs', name: 'Jointed Legs', slot: 'sides', rarity: 'common', color: '#ffd27a',
    tagline: 'Scuttle across the world at speed.',
    upsides: ['+8% speed'],
    downsides: [],
    mods: { speedPct: 0.08 },
    hint: 'Common among isopods, crabs and shrimp.',
    lore: 'Articulated levers of exoskeleton. Six is good; more is better.',
  }),
  fins: M({
    id: 'fins', name: 'Rudder Fins', slot: 'sides', rarity: 'common', color: '#5cd6ff',
    tagline: 'Slice through the currents.',
    upsides: ['-10% dash cooldown'],
    downsides: [],
    mods: { dashCdPct: -0.1 },
    hint: 'Every fish steers with them.',
    lore: 'Fan-ribbed rudders that turn momentum into agility.',
  }),
  claws: M({
    id: 'claws', name: 'Crusher Claws', slot: 'sides', rarity: 'epic', color: '#ff6b5c',
    tagline: 'Heavy hits that send things flying.',
    upsides: ['+35% damage', 'Bites knock enemies back hard', '15% stun chance'],
    downsides: ['-15% attack speed'],
    mods: { damagePct: 0.35, knockback: 1.2, stun: 0.15, atkSpdPct: -0.15 },
    hint: 'A crab\'s or pistol shrimp\'s claw, if you can take it.',
    lore: 'Asymmetric pincers built to crack shells. Subtlety not included.',
  }),
  flagellum: M({
    id: 'flagellum', name: 'Whip Flagellum', slot: 'tail', rarity: 'common', color: '#7dfcff',
    tagline: 'The original propeller.',
    upsides: ['+7% speed'],
    downsides: [],
    mods: { speedPct: 0.07 },
    hint: 'Even the tiniest plankton have one.',
    lore: 'A rotating whip-tail: the oldest engine in the primordial soup.',
  }),
  stinger: M({
    id: 'stinger', name: 'Venom Stinger', slot: 'tail', rarity: 'rare', color: '#c6ff5c',
    tagline: 'Every bite delivers venom.',
    upsides: ['Bites poison for 6 damage/sec'],
    downsides: ['-8% max health'],
    mods: { poison: 6, hpPct: -0.08 },
    hint: 'Jellies hide thousands of these in their tentacles.',
    lore: 'A segmented tail ending in a hollow barb, pumping a cocktail of neurotoxins.',
  }),
  club_tail: M({
    id: 'club_tail', name: 'Club Tail', slot: 'tail', rarity: 'rare', color: '#d9a066',
    tagline: 'Concuss and knock away.',
    upsides: ['20% stun chance', 'Extra knockback', '+10% damage'],
    downsides: ['-10% attack speed'],
    mods: { stun: 0.2, knockback: 0.8, damagePct: 0.1, atkSpdPct: -0.1 },
    hint: 'Swordfish and orcas power through water with these.',
    lore: 'A bony mace at the end of a muscular tail. Elegant, in its own way.',
  }),
  chitin: M({
    id: 'chitin', name: 'Chitin Plating', slot: 'skin', rarity: 'common', color: '#8fa3c7',
    tagline: 'Layered armor plates.',
    upsides: ['+8% armor'],
    downsides: [],
    mods: { armor: 0.08 },
    hint: 'Isopods, crabs and pistol shrimp grow these thick bands.',
    lore: 'Overlapping plates of polysaccharide armor, flexible at the joints.',
  }),
  bioluminescence: M({
    id: 'bioluminescence', name: 'Bioluminescence', slot: 'skin', rarity: 'rare', color: '#5cffc8',
    tagline: 'Q: Blinding pulse that stuns nearby creatures.',
    upsides: ['Ability: stunning light pulse (Q)', 'Lights up the dark'],
    downsides: ['Predators notice you 20% sooner'],
    mods: { stealth: -0.2 }, ability: 'pulse',
    hint: 'An anglerfish\'s lure glows in the deep.',
    lore: 'Photophores packed with luciferin. Beautiful, blinding, and a little bit loud.',
  }),
  toxic_skin: M({
    id: 'toxic_skin', name: 'Toxic Skin', slot: 'skin', rarity: 'rare', color: '#9dff4f',
    tagline: 'Touch me and suffer.',
    upsides: ['Melee attackers are poisoned', '+5% armor'],
    downsides: ['-0.4 HP/sec regeneration'],
    mods: { armor: 0.05, regen: -0.4 }, flags: ['thorns'],
    hint: 'Puffers and jellies sweat this from their pores.',
    lore: 'Glandular skin weeping alkaloid poisons. The gift that keeps on giving.',
  }),
  cilia: M({
    id: 'cilia', name: 'Cilia Fringe', slot: 'skin', rarity: 'common', color: '#a6fff0',
    tagline: 'Slowly mends small wounds.',
    upsides: ['+0.4 HP/sec regeneration'],
    downsides: [],
    mods: { regen: 0.4 },
    hint: 'Krill and plankton shimmer with these hair-fine oars.',
    lore: 'Microscopic beating hairs: the humble beginnings of locomotion.',
  }),
  camouflage: M({
    id: 'camouflage', name: 'Chromatophores', slot: 'skin', rarity: 'epic', color: '#7a8cff',
    tagline: 'Fade into the background.',
    upsides: ['Predators notice you 45% later', 'First bite on unaware creatures crits'],
    downsides: ['-8% max health'],
    mods: { stealth: 0.45, hpPct: -0.08 }, flags: ['firstStrike', 'shimmer'],
    hint: 'Anglerfish are hard to see for a reason.',
    lore: 'Pigment cells that bloom and fade on command, painting you into the scenery.',
  }),
  second_heart: M({
    id: 'second_heart', name: 'Second Heart', slot: 'core', rarity: 'rare', color: '#ff4f6d',
    tagline: 'Redundancy is resilience.',
    upsides: ['+40% max health', '+0.5 HP/sec regeneration'],
    downsides: ['-5% speed'],
    mods: { hpPct: 0.4, regen: 0.5, speedPct: -0.05 },
    hint: 'Hardy isopods pump with two beats.',
    lore: 'A backup pump wired in parallel. Twice the beat, twice the stubbornness.',
  }),
  acid_gland: M({
    id: 'acid_gland', name: 'Acid Gland', slot: 'core', rarity: 'epic', color: '#b6ff3b',
    tagline: 'Q: Spit a volley of corrosive acid.',
    upsides: ['Ability: acid spit volley (Q)'],
    downsides: ['-5% armor'],
    mods: { armor: -0.05 }, ability: 'acid',
    hint: 'Pistol shrimp and squid store their ammunition here.',
    lore: 'A pressurized bladder of digestive acid. Aim is everything.',
  }),
  ink_sac: M({
    id: 'ink_sac', name: 'Ink Sac', slot: 'core', rarity: 'rare', color: '#7a5cff',
    tagline: 'Q: Burst of ink. Vanish and recover.',
    upsides: ['Ability: ink cloud makes enemies lose track; heal 10% (Q)'],
    downsides: ['-5% damage'],
    mods: { damagePct: -0.05 }, ability: 'ink',
    hint: 'Ambushers vanish in dark clouds when threatened.',
    lore: 'A reservoir of melanin ink. Exit, pursued by nobody.',
  }),
  photosynthetic: M({
    id: 'photosynthetic', name: 'Chloroplasts', slot: 'core', rarity: 'common', color: '#7dff7a',
    tagline: 'Feed on light itself.',
    upsides: ['Regenerate health in clear or warm weather'],
    downsides: [],
    mods: {}, flags: ['photosynth'],
    hint: 'Krill and plankton drift toward light, glowing faintly green.',
    lore: 'Captured algal symbionts that turn sunlight into sugar. Lazy, but effective.',
  }),
  hyper_metabolism: M({
    id: 'hyper_metabolism', name: 'Hyper Metabolism', slot: 'core', rarity: 'epic', color: '#ff9a3b',
    tagline: 'Burn bright, burn fast.',
    upsides: ['+35% attack speed', '+12% speed'],
    downsides: ['-15% max health'],
    mods: { atkSpdPct: 0.35, speedPct: 0.12, hpPct: -0.15 },
    hint: 'Humboldt squid packs burn energy like wildfire.',
    lore: 'Mitochondria running hot. Everything is faster, including the end.',
  }),
};

export const MUTATION_LIST: MutationId[] = Object.keys(MUTATIONS) as MutationId[];
