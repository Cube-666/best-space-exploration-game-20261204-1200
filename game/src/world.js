// Farlight Survey — the sector: stars, planets, moons and survey sites.
// One job: build the map of The Vireo Reach and answer where everything is.
import { BODY_KINDS, MISSION, RESOURCES, STAR_CLASSES, WORLD } from './config.js';
import { makeRng, pick, range, rangeInt } from './random.js';

// Hand-placed systems: home at the west edge, richer finds further east.
const SYSTEM_LAYOUT = [
  { star: 'Aureline', x: 700, y: 2100, cls: 0, tier: 1 },
  { star: 'Korr', x: 1650, y: 1050, cls: 1, tier: 1 },
  { star: 'Thessaly', x: 1750, y: 3150, cls: 2, tier: 1 },
  { star: 'Maribel', x: 2850, y: 1750, cls: 3, tier: 2 },
  { star: 'Ostran', x: 3050, y: 3300, cls: 4, tier: 2 },
  { star: 'Nerys Deep', x: 3950, y: 800, cls: 2, tier: 2 },
  { star: 'Caldwen', x: 4400, y: 2500, cls: 1, tier: 3 },
  { star: 'Vex Hollow', x: 5200, y: 1400, cls: 0, tier: 3 },
  { star: 'The Pale Twins', x: 5550, y: 3200, cls: 3, tier: 3 },
];

const BODY_NAMES = [
  'Emberwick', 'Tessell', 'Dunemere', 'Glaciermere', 'Sable-9', 'Lumen Reef',
  'Ossuary', 'Brighthollow', 'Mirefall', 'Vantablue', 'Cindral', 'Polarn',
  'Hollowmere', 'Kestrel Rest', 'Ashenfield', 'Tidepool', 'Gallowglass',
  'Serpentine', 'Moonwash', 'Frostfall', 'Emberline', 'Quietus', 'Starfall',
  'Deepwell', 'Brightmere', 'Ironwake', 'Silversand', 'Nightglass',
];

const DISCOVERY_LINES = {
  metals: [
    'Titanium veins run right under the dust — easy digging, good yield.',
    'Old impact craters expose raw ore seams the drills can reach.',
  ],
  helium: [
    'Regolith traps Helium-3 in the top metre — scoop it and go.',
    'The solar wind has salted this dust with Helium-3 for a billion years.',
  ],
  ice: [
    'Glaciers of clean water ice, metres thick, under a dust blanket.',
    'A frozen sea, cracked and bright — fuel and drinking water both.',
  ],
  xenocrystal: [
    'Crystals hum faintly when the scanner passes — they store charge.',
    'A crystal field grows in perfect lattices no geology explains.',
  ],
  relic: [
    'A Precursor arch, half-buried, still warm to the touch. Who built it?',
    'Glyphs under the sand, older than any colony. The archive will pay well.',
  ],
  spores: [
    'Spore clouds drift in the shallows — alive, patient, and valuable.',
    'Bioluminescent spores pulse in rhythm with the tides.',
  ],
  sulphur: [
    'Sulphur vents hiss around a warm caldera — rich chemistry here.',
    'Yellow fumaroles stain the rock; the vents run hot and steady.',
  ],
};

const KIND_BY_TIER = {
  1: ['rocky', 'desert', 'ice', 'rocky', 'ocean'],
  2: ['desert', 'ocean', 'gas', 'volcanic', 'ice'],
  3: ['crystal', 'relic', 'gas', 'crystal', 'volcanic'],
};

const RESOURCE_BY_KIND = {
  rocky: 'metals',
  desert: 'metals',
  ice: 'ice',
  ocean: 'spores',
  gas: 'helium',
  crystal: 'xenocrystal',
  relic: 'relic',
  volcanic: 'sulphur',
};

/** Build the sector from a seed. Bodies orbit their stars as mission time passes. */
export function buildSector(seed) {
  const rng = makeRng(seed);
  const usedNames = new Set();
  const systems = [];
  const bodies = [];
  for (const layout of SYSTEM_LAYOUT) {
    const starClass = STAR_CLASSES[layout.cls];
    const system = {
      name: layout.star,
      x: layout.x + range(rng, -60, 60),
      y: layout.y + range(rng, -60, 60),
      radius: range(rng, 46, 62),
      starClass,
      tier: layout.tier,
      bodies: [],
    };
    const count = rangeInt(rng, 2, 3);
    for (let i = 0; i < count; i += 1) {
      let name = pick(rng, BODY_NAMES);
      while (usedNames.has(name)) name = pick(rng, BODY_NAMES);
      usedNames.add(name);
      const kind = pick(rng, KIND_BY_TIER[layout.tier]);
      const resourceKey = RESOURCE_BY_KIND[kind];
      const resource = RESOURCES[resourceKey];
      const richness = layout.tier === 3 ? rangeInt(rng, 14, 26)
        : layout.tier === 2 ? rangeInt(rng, 9, 18)
        : rangeInt(rng, 6, 12);
      const body = {
        id: `body-${bodies.length}`,
        name,
        kind,
        kindLabel: BODY_KINDS[kind].label,
        colors: BODY_KINDS[kind].colors,
        system: layout.star,
        tier: layout.tier,
        orbitRadius: 170 + i * 150 + range(rng, 0, 70),
        orbitAngle: range(rng, 0, Math.PI * 2),
        orbitSpeed: range(rng, 0.008, 0.02) * (rng() < 0.5 ? 1 : -1),
        radius: kind === 'gas' ? range(rng, 42, 54) : range(rng, 22, 34),
        resourceKey,
        resourceLabel: resource.label,
        resourceUnit: resource.unit,
        amount: richness,
        credits: richness * resource.value,
        discovery: pick(rng, DISCOVERY_LINES[resourceKey]),
        surveyed: false,
        charted: false,
        ring: kind === 'gas' || rng() < 0.18,
        x: 0,
        y: 0,
      };
      body.x = system.x + Math.cos(body.orbitAngle) * body.orbitRadius;
      body.y = system.y + Math.sin(body.orbitAngle) * body.orbitRadius;
      system.bodies.push(body);
      bodies.push(body);
    }
    systems.push(system);
  }
  return { systems, bodies, seed };
}

/** Advance every orbit by dt seconds of mission time. */
export function stepSector(sector, dt) {
  for (const body of sector.bodies) {
    body.orbitAngle += body.orbitSpeed * dt;
    const system = sector.systems.find((s) => s.name === body.system);
    body.x = system.x + Math.cos(body.orbitAngle) * body.orbitRadius;
    body.y = system.y + Math.sin(body.orbitAngle) * body.orbitRadius;
  }
}

/** The home station, parked beside the Aureline star. */
export function homeStation(sector) {
  const home = sector.systems[0];
  return { name: 'Port Vireo', x: home.x - 260, y: home.y + 40, radius: 34 };
}

export function totalSurveyValue(sector) {
  return sector.bodies.reduce((sum, b) => sum + b.credits, 0);
}

export function clampToWorld(x, y) {
  return {
    x: Math.max(60, Math.min(WORLD.width - 60, x)),
    y: Math.max(60, Math.min(WORLD.height - 60, y)),
  };
}

export { MISSION };
