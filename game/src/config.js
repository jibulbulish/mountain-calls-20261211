// Every tuning number and colour in one place. The playfield is a fixed text grid
// (96 columns x 40 rows of ASCII cells); the renderer scales it to the window, so no
// rule below depends on the screen size. One keyboard turn at a time.

export const COLS = 96;
export const ROWS = 40;
export const CELL_W = 13;
export const CELL_H = 18;
export const FIELD = { width: COLS * CELL_W, height: ROWS * CELL_H };

// The map occupies the left 72 columns; the side panel the right 24.
export const MAP_W = 72;
export const MAP_H = 40;
export const PANEL_X = 72;

// The pass is 3x3 regions; each region is 24 columns wide.
export const REGION_W = 24;
export const REGION_H = [13, 13, 14];

export const PLAYER = { hp: 20, dmg: 3, dmgVar: 3 };

export const SWORD_BONUS = 3;
export const SHIELD_BLOCK = 1;
export const POTION_HEAL = 6;
export const MAX_POTIONS = 5;
export const STONE_DMG = 2;
export const STONE_RANGE = 4;

export const ENEMIES = {
  wolf: { ch: 'w', name: 'wolf', hp: 6, dmg: 2, chase: 8, color: '#b0b8c8' },
  goat: { ch: 'g', name: 'goat', hp: 8, dmg: 1, chase: 5, color: '#d8cfae' },
  bandit: { ch: 'b', name: 'bandit', hp: 10, dmg: 3, chase: 10, color: '#ff8a7a' },
  wraith: { ch: 'W', name: 'wraith', hp: 12, dmg: 3, chase: 9, color: '#c678dd' },
  sprite: { ch: 's', name: 'snow sprite', hp: 5, dmg: 2, chase: 7, color: '#a5d8e8' },
  beast: { ch: 'B', name: 'Beast', hp: 30, dmg: 5, chase: 12, color: '#ff4d4d' },
};

export const REGIONS = [
  { name: "Pinefoot", desc: 'where the trail begins' },
  { name: "Shepherd's Meadow", desc: 'open grass, grazing goats' },
  { name: 'Whispering Pines', desc: 'the hermit lives here' },
  { name: 'Icefall Shelf', desc: 'slick blue ice' },
  { name: 'The Dark Hollow', desc: 'light dies here' },
  { name: 'Goat Crag', desc: 'a crevasse cuts the rock' },
  { name: 'Stormsaddle', desc: 'the blizzard never stops' },
  { name: 'The Old Shrine', desc: 'stones older than the pass' },
  { name: 'The Summit', desc: 'the mountain answers' },
];

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    intro: 'The Sun Relic was lost in the Old Shrine. Bring it back to Pinefoot.',
    clue: 'The Sun Relic sleeps in the OLD SHRINE, region 8 — beyond the ice and the dark.',
  },
  curse: {
    title: 'Break the Curse',
    intro: 'Three curse-stones bind the pass. Smash all three, then return to Pinefoot.',
    clue: 'Three curse-stones bind the pass: one in the PINES (3), one on the CRAG (6), one on the SUMMIT (9).',
  },
  beast: {
    title: 'Drive Out the Beast',
    intro: 'A beast nests on the Summit and terrorises the pass. Slay it, then carry word back to Pinefoot.',
    clue: 'The Beast nests on the SUMMIT, region 9 — bring a blade, and mind the storm.',
  },
};

export const GEAR = {
  crampons: { ch: '*', name: 'spiked crampons', desc: 'cross the ice' },
  rope: { ch: '*', name: 'stout rope', desc: 'cross the chasm' },
  lantern: { ch: '*', name: 'storm lantern', desc: 'light the Dark Hollow' },
  cloak: { ch: '*', name: 'wool cloak', desc: 'endure the blizzard' },
  sword: { ch: '*', name: 'mountain sword', desc: '+3 damage' },
  shield: { ch: '*', name: 'iron shield', desc: 'block 1 damage' },
};

export const PALETTE = {
  backdrop: '#0b0e14',
  mapBg: '#12161f',
  panelBg: '#0d1119',
  border: '#2a3348',
  text: '#e6e9ef',
  muted: '#8b93a3',
  dim: '#5a6272',
  accent: '#ffd75e',
  hp: '#ff6b6b',
  heal: '#7ee0a3',
  player: '#ffe45e',
  ground: '#8a93a6',
  meadow: '#6fae62',
  pines: '#4e7d4a',
  tree: '#3f7d3a',
  peak: '#c9d1d9',
  rock: '#6b7280',
  stream: '#4fa3c7',
  ice: '#a5d8e8',
  chasm: '#8b5a2b',
  dark: '#1a1d26',
  shrine: '#ffd75e',
  waystone: '#7ee0c2',
  potion: '#ff6b6b',
  gear: '#ffd75e',
  stones: '#c9a86a',
  relic: '#ffd75e',
  curse: '#c678dd',
  hermit: '#e8c07d',
  path: '#c9a86a',
  title: '#ffd75e',
};

export const FONT = '"ui-monospace", "Cascadia Mono", Menlo, Consolas, monospace';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'mountain-calls.best';
