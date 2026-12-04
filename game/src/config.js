// Farlight Survey — shared constants: world size, palette, tuning, names.
// One job: every number the other modules agree on lives here.
export const WORLD = { width: 6400, height: 4200 };
export const VIEW = { width: 1280, height: 720 };

export const MISSION = {
  totalSols: 12,
  solSeconds: 25,
  startFuel: 100,
  maxFuel: 100,
  startCredits: 40,
  startHull: 100,
  goalCredits: 1200,
  goalSurveys: 8,
  scanRange: 950,
  scanCooldownSeconds: 3,
  surveyRange: 110,
  surveySeconds: 2.5,
  refuelRate: 18,
  refuelCostPerUnit: 0.5,
};

export const SHIP_TUNING = {
  thrust: 300,
  turnRate: 3.4,
  drag: 0.12,
  maxSpeed: 430,
  burnPerSecond: 2.2,
};

export const PALETTE = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1030',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(20, 120, 140, 0.16)',
  nebulaC: 'rgba(180, 60, 90, 0.12)',
  hudPanel: 'rgba(6, 12, 26, 0.78)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  hudText: '#cfe6ff',
  hudDim: '#7fa3c9',
  hudGold: '#ffd27a',
  hudGreen: '#7dffb0',
  hudRed: '#ff7d7d',
  shipHull: '#e8eef7',
  shipAccent: '#ff9d45',
  flameCore: '#ffe9a8',
  flameEdge: '#ff7a2f',
  scanRing: 'rgba(110, 220, 255, 0.85)',
  targetRing: '#ffd27a',
  stationRing: '#7dffb0',
};

export const STAR_CLASSES = [
  { name: 'G-type', color: '#ffd27a', glow: 'rgba(255, 210, 122, 0.55)' },
  { name: 'K-type', color: '#ffb37a', glow: 'rgba(255, 179, 122, 0.5)' },
  { name: 'M-type', color: '#ff9d7a', glow: 'rgba(255, 157, 122, 0.5)' },
  { name: 'B-type', color: '#a8c8ff', glow: 'rgba(168, 200, 255, 0.55)' },
  { name: 'A-type', color: '#e8f2ff', glow: 'rgba(232, 242, 255, 0.5)' },
];

export const BODY_KINDS = {
  rocky: { label: 'Rocky world', colors: ['#b08a6a', '#7a5a44', '#c9a582'] },
  desert: { label: 'Desert world', colors: ['#d9a45b', '#a87c3a', '#f0c98a'] },
  ice: { label: 'Ice world', colors: ['#bfe3f2', '#7fb8d9', '#e8f6ff'] },
  ocean: { label: 'Ocean world', colors: ['#2f7fc9', '#1d4f8a', '#5fb2e8'] },
  gas: { label: 'Gas giant', colors: ['#d9b380', '#a87c4a', '#e8cfa0'] },
  crystal: { label: 'Crystal world', colors: ['#9fd8ff', '#5a7fd9', '#d9f2ff'] },
  relic: { label: 'Relic world', colors: ['#8a7fd9', '#5a4a9a', '#c9bfff'] },
  volcanic: { label: 'Volcanic world', colors: ['#e85a3a', '#7a2418', '#ffb37a'] },
};

export const RESOURCES = {
  metals: { label: 'Titanium ore', unit: 't', value: 2, color: '#c9a582' },
  helium: { label: 'Helium-3', unit: 'can', value: 6, color: '#ffd27a' },
  ice: { label: 'Water ice', unit: 't', value: 3, color: '#bfe3f2' },
  xenocrystal: { label: 'Xenocrystal', unit: 'shard', value: 14, color: '#9fd8ff' },
  relic: { label: 'Precursor relic', unit: 'piece', value: 40, color: '#c9bfff' },
  spores: { label: 'Spore samples', unit: 'vial', value: 9, color: '#7dffb0' },
  sulphur: { label: 'Sulphur vents', unit: 't', value: 4, color: '#e8c95a' },
};

export const SECTOR_NAME = 'The Vireo Reach';
export const SHIP_NAME = 'SS Kestrel';
export const STATION_NAME = 'Port Vireo';
