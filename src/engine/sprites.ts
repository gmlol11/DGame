import { Direction, ShopItem, TILE_SIZE } from '../types/game';

export type SpritePalette = Record<string, string>;

function makeOffscreen(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Renders an ASCII pixel grid onto an offscreen canvas upscaled cleanly to TILE_SIZE (48x48)
 */
function bakePixelGrid(
  grid: string[],
  palette: SpritePalette,
  targetSize = TILE_SIZE,
): HTMLCanvasElement {
  const gh = grid.length;
  const gw = grid[0].length;
  const raw = makeOffscreen(gw, gh);
  const rctx = raw.getContext('2d')!;

  for (let y = 0; y < gh; y++) {
    const row = grid[y];
    for (let x = 0; x < gw; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      rctx.fillStyle = color;
      rctx.fillRect(x, y, 1, 1);
    }
  }

  const out = makeOffscreen(targetSize, targetSize);
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(raw, 0, 0, targetSize, targetSize);
  return out;
}

// 16x16 Stone Wall (3x -> 48x48)
const WALL_GRID = [
  'OOOOOOOOOOOOOOOO',
  'OHHHHHHHHHHHHHHO',
  'OHMMMMMMMMMMMMMO',
  'OMMMMMSSMMMMMMMO',
  'OMSSMMMMMMMSSMMO',
  'OOOOOOOOOOOOOOOO',
  'ODDDODDDDDDODDDO',
  'ODMDODMMMMDODMDO',
  'ODMDODMMMMDODMDO',
  'ODDDDDDODDDDDDDO',
  'OOODDDDOOODDDDOO',
  'ODMMMDODMMMMMDDO',
  'ODMGMDODMMGMMDDO',
  'ODDDDOODDDDDDDOO',
  'OOOOOOOOOOOOOOOO',
  'SSSSSSSSSSSSSSSS',
];

const CRACKED_WALL_GRID = [
  'OOOOOOOOOOOOOOOO',
  'OHHHHHHKHHHHHHHO',
  'OHMMMMKMMMMMMMOO',
  'OMMMMKSSMMMMMMMO',
  'OMSSMMKKMMMSSMMO',
  'OOOOOOOKOOOOOOOO',
  'ODDDODDKDDKODDDO',
  'ODMDODMKKMDODMDO',
  'ODMDODKMMKDODMDO',
  'ODDDDKODDDKDDDDO',
  'OOODDKOOOODDDDOO',
  'ODMMKDOGMMMMMDDO',
  'ODMKMDODMMGMMDDO',
  'ODDKDOODDDDDDDOO',
  'OOOOOOOOOOOOOOOO',
  'SSSSSSSSSSSSSSSS',
];

const WALL_PALETTE: SpritePalette = {
  O: '#130e1e',
  H: '#5d5379',
  M: '#3e3656',
  D: '#2a233d',
  S: '#1b152a',
  G: '#3b7a57',
  K: '#fbbf24',
};

// 16x16 Floor tile variants
const FLOOR_GRID_A = [
  'BBBBBBBBBBBBBBBB',
  'BMMMMMMBMMMMMMMB',
  'BMHHHMMBMMMMMMMB',
  'BMMMMMMBMMSSMMMB',
  'BMMMMMMBMMMMMMMB',
  'BMMSSMMBMMMMMMMB',
  'BMMMMDDBMMMMDDMB',
  'BBBBBBBBBBBBBBBB',
  'BMMBMMMMMMMMBMMB',
  'BMMBMMHHHMMMBMMB',
  'BMMBMMMMMMMMBMMB',
  'BSSBMMMMMMMMBSSB',
  'BMMBMMMMSSMMBMMB',
  'BMMBMMMMMMMDBMMB',
  'BDDBDDDDDDDDBDDB',
  'BBBBBBBBBBBBBBBB',
];

const FLOOR_GRID_B = [
  'BBBBBBBBBBBBBBBB',
  'BMMMMMMBMMMMMMMB',
  'BMHHHMMBMMMGMMMB',
  'BMMMMMMBMMMMMMMB',
  'BMMMMMMBMMSSMMMB',
  'BMMMMMMBMMMMMMMB',
  'BMMDDDDBMMMMDDMB',
  'BBBBBBBBBBBBBBBB',
  'BMMBMMMMMMMMBMMB',
  'BMMBMMMMMMMMBMMB',
  'BMMBMMGMMMMMBMMB',
  'BSSBMMMMMMMMBSSB',
  'BMMBMMHHHMMMBMMB',
  'BMMBMMMMMMMDBMMB',
  'BDDBDDDDDDDDBDDB',
  'BBBBBBBBBBBBBBBB',
];

const FLOOR_PALETTE: SpritePalette = {
  B: '#1b1629',
  M: '#28223a',
  H: '#352e4d',
  D: '#201b30',
  S: '#1f1a2d',
  G: '#2e5945',
};

// 16x16 Torch Wall Overlay (draws flame over torch_wall)
const TORCH_SCONCE_FRAMES: string[][] = [
  [
    '................',
    '.......YY.......',
    '......YWWY......',
    '......YOYY......',
    '.....YORROY.....',
    '.....ORRRRO.....',
    '......ORRO......',
    '......KKKK......',
    '.......KK.......',
    '.......KK.......',
    '......KKKK......',
    '.......KK.......',
    '................',
    '................',
    '................',
    '................',
  ],
  [
    '.......Y........',
    '......YWY.......',
    '......YOWY......',
    '.....YORYY......',
    '.....ORRRRY.....',
    '.....ORRRO......',
    '......ORRO......',
    '......KKKK......',
    '.......KK.......',
    '.......KK.......',
    '......KKKK......',
    '.......KK.......',
    '................',
    '................',
    '................',
    '................',
  ],
  [
    '........Y.......',
    '......YYWY......',
    '.....YOWOY......',
    '.....YORRY......',
    '......RRRRO.....',
    '.....OORRO......',
    '......ORRO......',
    '......KKKK......',
    '.......KK.......',
    '.......KK.......',
    '......KKKK......',
    '.......KK.......',
    '................',
    '................',
    '................',
    '................',
  ],
];

const TORCH_PALETTE: SpritePalette = {
  W: '#fef9c3',
  Y: '#fde047',
  O: '#fb923c',
  R: '#ef4444',
  K: '#78716c',
};

// 16x16 Lava frames
const LAVA_FRAMES: string[][] = [
  [
    'RRRRRRRRRRRRRRRR',
    'RROOORRRRRROORRR',
    'ROYYOORRRROYYORR',
    'ROWWORRRRROOORRR',
    'RROOORRRRRRRRRRR',
    'RRRRRRRROOORRRRR',
    'RRRRRRROYYOORRRR',
    'RRRRRRRROOORRRRR',
    'RRRRRRRRRRRRRRRR',
    'RROORRRRRRRRROOR',
    'ROYYORRRRRRROYYO',
    'RROORRRRRRRRROOR',
    'RRRRRROOORRRRRRR',
    'RRRRROWWORRRRRRR',
    'RRRRRROOORRRRRRR',
    'RRRRRRRRRRRRRRRR',
  ],
  [
    'RRRRRRRRRRRRRRRR',
    'RRRROOORRRRRROOR',
    'RRROYYOORRRROOOR',
    'RRRROOORRRRRRRRR',
    'RRRRRRRRROOORRRR',
    'RROORRRROWWORRRR',
    'ROYYORRRROOORRRR',
    'RROORRRRRRRRRRRR',
    'RRRRRRRRRRRROOOR',
    'RRRRRRRRRRROYYOR',
    'RRRRROOORRRROOOR',
    'RRRROYYORRRRRRRR',
    'RRRROOORRRRRRRRR',
    'RRRRRRRRROOORRRR',
    'RRRRRRRROWWORRRR',
    'RRRRRRRRRRRRRRRR',
  ],
];

const LAVA_PALETTE: SpritePalette = {
  R: '#991b1b',
  O: '#ea580c',
  Y: '#facc15',
  W: '#fef08a',
};

// 16x16 Rune Track
const TRACK_GRID = [
  'BBBBBBBBBBBBBBBB',
  'BMMMMMMBMMMMMMMB',
  'BGGGGGGGGGGGGGGB',
  'BCCCCCCCCCCCCCGB',
  'BMMGMMMMMMMGMMMB',
  'BMMGMMMMMMMGMMMB',
  'BGGGGGGGGGGGGGGB',
  'BCCCCCCCCCCCCCGB',
  'BMMGMMMMMMMGMMMB',
  'BMMGMMMMMMMGMMMB',
  'BGGGGGGGGGGGGGGB',
  'BCCCCCCCCCCCCCGB',
  'BMMGMMMMMMMGMMMB',
  'BGGGGGGGGGGGGGGB',
  'BDDBDDDDDDDDBDDB',
  'BBBBBBBBBBBBBBBB',
];

const TRACK_PALETTE: SpritePalette = {
  B: '#1b1629',
  M: '#28223a',
  D: '#201b30',
  G: '#854d0e',
  C: '#38bdf8',
};

// 24x24 Hero Sprite (2x -> 48x48)
const HERO_GRID_RIGHT = [
  '........................',
  '.........OOOOOO.........',
  '........OPPPPPPO........',
  '.......OPPPPPPPPO.......',
  '......OPPPAAAAAPPO......',
  '......OPPFSSSSFPPO......',
  '......OPFFSFFEFFPO......',
  '......OPFFFFFFEFPO......',
  '.......OSSSSSSSSO.......',
  '......OPPPPPPPPPPO......',
  '.....OPPPPAAAAPPPPO.....',
  '.....OPPPSSSSSSPPPOGGGG.',
  '....OSSSSPPPPPPSSOGCCCG.',
  '....OSSSSPPPPPPSSOGYYCG.',
  '.....OSSPPPPPPPSOOGGGG..',
  '......OPPPAAAAPPO.......',
  '......OPPPPPPPPPO.......',
  '......OSSSSSSSSSO.......',
  '.......ODDDODDDDO.......',
  '.......ODDDODDDDO.......',
  '.......OBBBOBBBBO.......',
  '.......OOOO.OOOO........',
  '........................',
  '........................',
];

const HERO_GRID_LEFT = HERO_GRID_RIGHT.map((r) => r.split('').reverse().join(''));

// 24x24 Boulder
const BOULDER_GRID = [
  '........................',
  '.......OOOOOOOOOO.......',
  '.....OOHHHHHHHHHHOO.....',
  '....OHHHMMMMMMMMHHHO....',
  '...OHMMMRRMMMMRRRMMHO...',
  '..OHMMMRRRMMMMRRMMMMSO..',
  '..OMMMMRMMMMMRRMMMMMSO..',
  '.OMMMMMMMMMMRRRMMMMMMSO.',
  '.OMMMRRRRRRRRMMMMMMMMSO.',
  '.OMMMRRMMMMRMMMMMMMMSSO.',
  '.OMMMMMMMMRRRMMMMMMMSSO.',
  '.OMMMMMMMMRMRRMMMMMMSSO.',
  '.ODMMMMMMMRMMMMMMMDSSSO.',
  '..ODMMMMMRRRMMMMDDSSSO..',
  '..ODDDDDDDDDDDDDDSSSO...',
  '...OODDDDDDDDDDDSSOO....',
  '....OOSSSSSSSSSSSOO.....',
  '......OOOOOOOOOOO.......',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Guard Golem
const GUARD_GRID = [
  '........................',
  '........OOOOOOOO........',
  '.......OMMMMMMMMO.......',
  '......OMHHHHHHHHMO......',
  '......OMOOEEEEOOMO......',
  '......OMOOOOOOOOOO......',
  '.....OOMMMMMMMMMMOO.....',
  '....OHHHMMMMMMMMHHHO....',
  '...OHMMMOCCGGCCOMMMHO...',
  '...OHMMMOCCCCCCOMMMHO...',
  '...ODMMMOCCCCCCOMMMDO...',
  '....ODMMOOOOOOOOOMDO....',
  '....ODMMMMMMMMMMMMDO....',
  '.....ODMMDDDDDDMMDO.....',
  '.....ODMMDDDDDDMMDO.....',
  '.....ODDDDO..ODDDDO.....',
  '.....ODDDDO..ODDDDO.....',
  '.....OSSSSO..OSSSSO.....',
  '.....OOOOOO..OOOOOO.....',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Ballista
const BALLISTA_GRID = [
  '........................',
  '...........OO...........',
  '.........OOCCOO.........',
  '....OOOOOBBYYBBOOOOO....',
  '...OWWWBBBBYYBBBBWWWO...',
  '..OWW..OBBBYYBBBO..WWO..',
  '..OW...OBBGGGGGBO...WO..',
  '.......OBBGYYGGBO.......',
  '......OOBBGGGGGBBOO.....',
  '.....OWWWBBBBBBWWWO.....',
  '....OWW..OBBBBO..WWO....',
  '....OO...OBBBBO...OO....',
  '........OOBBBBOO........',
  '.......ODDDDDDDDO.......',
  '......ODMMDDDDMMDO......',
  '......ODDDDOODDDDO......',
  '.....OSSSSO..OSSSSO.....',
  '.....OOOOOO..OOOOOO.....',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Goblin
const GOBLIN_GRID = [
  '........................',
  '.....OO..........OO.....',
  '....OGGO..OOOO..OGGO....',
  '.....OGGOGGGGGGGOGGO....',
  '......OGGGGGGGGGGO......',
  '......OGGGOEEOGGGO......',
  '......OGGGGGGGGGGO......',
  '.......OGGWWWWGGO.......',
  '.......OORRRRRROO.......',
  '......ORRRRRRRRRRO......',
  '.....ORRDDDDDDDDRRO.....',
  '.....OGGDDDDDDDDGGO.....',
  '......OODDDDDDDDOO......',
  '.......ODDD..DDDO.......',
  '.......ODDD..DDDO.......',
  '.......OBBB..BBBO.......',
  '.......OOOO..OOOO.......',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Chest
const CHEST_CLOSED_GRID = [
  '........................',
  '........................',
  '........................',
  '....OOOOOOOOOOOOOOOO....',
  '...OGGYYYYYYYYYYYYGGO...',
  '...OGBBBBBBBBBBBBBBGO...',
  '...OGBBGGGGGGGGGGGBGO...',
  '...OGBBBBBBBBBBBBBBGO...',
  '...OYYYYYYYYYYYYYYYYO...',
  '...OYYYYYYWWWWYYYYYYO...',
  '...OBBBBBBYWWYBBBBBBO...',
  '...OBBDDDDYYYYDDDDBBO...',
  '...OBBDDDDDDDDDDDDBBO...',
  '...OGBDDDDDDDDDDDDBGO...',
  '...OGGGGGGGGGGGGGGGGO...',
  '....OOOOOOOOOOOOOOOO....',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

const CHEST_OPEN_GRID = [
  '........................',
  '....OOOOOOOOOOOOOOOO....',
  '...OGGYYYYYYYYYYYYGGO...',
  '...OGDDDDDDDDDDDDDDGO...',
  '...OYYYYYYYYYYYYYYYYO...',
  '....OCCCCCCCCCCCCCCO....',
  '....OCWWWWWWWWWWWWCO....',
  '...OYYYYYYYYYYYYYYYYO...',
  '...OBBBBBBYWWYBBBBBBO...',
  '...OBBDDDDDDDDDDDDBBO...',
  '...OBBDDDDDDDDDDDDBBO...',
  '...OGBDDDDDDDDDDDDBGO...',
  '...OGGGGGGGGGGGGGGGGO...',
  '....OOOOOOOOOOOOOOOO....',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Portal
const PORTAL_GRID = [
  '........................',
  '.......OOOOOOOOOO.......',
  '.....OOHHHHHHHHHHOO.....',
  '....OHHCCCCCCCCCCCHHO...',
  '...OHCCWWWWWWWWWWWCCHO..',
  '..OHCCWBBBBBBBBBBWCCCHO.',
  '..OHCWBBCCCCCCCCBBWCCHO.',
  '..OHCWBBCWWWWWWCBWCCCHO.',
  '..OHCWBBCWCCCCWCBWCCCHO.',
  '..OHCWBBCWCCCCWCBWCCCHO.',
  '..OHCWBBCWWWWWWCBWCCCHO.',
  '..OHCWBBCCCCCCCCBBWCCHO.',
  '..OHCCWBBBBBBBBBBWCCCHO.',
  '...OHCCWWWWWWWWWWWCCHO..',
  '....OHHCCCCCCCCCCCHHO...',
  '.....OOHHHHHHHHHHOO.....',
  '......ODDDDDDDDDDDO.....',
  '......OOOOOOOOOOOOO.....',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Chrono Key Golem
const CHRONO_KEY_GRID = [
  '........................',
  '........OOOOOOOO........',
  '.......OGYYYYYYGO.......',
  '......OCCCCCCCCCCO......',
  '.......OCCWWWWCCO.......',
  '........OCCWWCCO........',
  '.........OCWWCO.........',
  '..........OWWO..........',
  '.........OCWWCO.........',
  '........OCCWWCCO........',
  '.......OCCWWWWCCO.......',
  '......OCCCCCCCCCCO......',
  '.......OGYYYYYYGO.......',
  '........OOOOOOOO........',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

// 24x24 Magic Barrier
const BARRIER_ACTIVE_GRID = [
  '........................',
  '........OOOOOOOO........',
  '.......OCCWWWWCCO.......',
  '........OCWWWWCO........',
  '........OCCCCCCOO.......',
  '.........OCWWCO.........',
  '........OCCCCCCOO.......',
  '.........OCWWCO.........',
  '........OCCCCCCOO.......',
  '.........OCWWCO.........',
  '........OCCCCCCOO.......',
  '.........OCWWCO.........',
  '........OCCCCCCOO.......',
  '.......OCCWWWWCCO.......',
  '........OOOOOOOO........',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
];

export interface SpriteCache {
  wall: HTMLCanvasElement;
  crackedWall: HTMLCanvasElement;
  floorA: HTMLCanvasElement;
  floorB: HTMLCanvasElement;
  track: HTMLCanvasElement;
  torchFrames: HTMLCanvasElement[];
  lavaFrames: HTMLCanvasElement[];
  portal: HTMLCanvasElement;
  boulderFixed: HTMLCanvasElement;
  boulderGlitch: HTMLCanvasElement;
  guardFixed: HTMLCanvasElement;
  guardGlitch: HTMLCanvasElement;
  ballistaFixed: HTMLCanvasElement;
  ballistaGlitch: HTMLCanvasElement;
  goblin: HTMLCanvasElement;
  chestClosed: HTMLCanvasElement;
  chestOpen: HTMLCanvasElement;
  chronoFixed: HTMLCanvasElement;
  chronoGlitch: HTMLCanvasElement;
  barrierActive: HTMLCanvasElement;
  heroRight: HTMLCanvasElement;
  heroLeft: HTMLCanvasElement;
}

function applyHatOverlay(
  sprite: HTMLCanvasElement,
  hat: ShopItem | undefined,
  facingRight: boolean,
): HTMLCanvasElement {
  if (!hat || hat.id === 'hat_none') return sprite;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    const mappedX = facingRight ? x : 24 - (x + w);
    ctx.fillStyle = color;
    ctx.fillRect(mappedX * 2, y * 2, w * 2, h * 2);
  };

  if (hat.id === 'hat_mage_cap') {
    px(10, 0, 4, 1, '#0f0a19');
    px(10, 1, 4, 1, hat.primaryColor);
    px(8, 2, 8, 2, hat.primaryColor);
    px(5, 4, 14, 1, hat.secondaryColor);
    px(9, 3, 6, 1, hat.accentColor);
  } else if (hat.id === 'hat_goggles') {
    px(7, 4, 10, 2, hat.primaryColor);
    px(8, 4, 3, 2, hat.accentColor);
    px(13, 4, 3, 2, hat.accentColor);
    px(11, 4, 2, 2, hat.secondaryColor);
  }
  return sprite;
}

export function buildSpriteCache(
  cloak: ShopItem,
  gauntlet: ShopItem,
  hat?: ShopItem,
): SpriteCache {
  const heroPalette: SpritePalette = {
    O: '#0f0a19',
    P: cloak.primaryColor,
    S: cloak.secondaryColor,
    A: cloak.accentColor,
    F: '#fbd3b6',
    E: '#1e1b4b',
    D: '#475569',
    B: '#1e293b',
    G: gauntlet.primaryColor,
    C: gauntlet.accentColor,
    Y: '#fef08a',
  };

  return {
    wall: bakePixelGrid(WALL_GRID, WALL_PALETTE),
    crackedWall: bakePixelGrid(CRACKED_WALL_GRID, WALL_PALETTE),
    floorA: bakePixelGrid(FLOOR_GRID_A, FLOOR_PALETTE),
    floorB: bakePixelGrid(FLOOR_GRID_B, FLOOR_PALETTE),
    track: bakePixelGrid(TRACK_GRID, TRACK_PALETTE),
    torchFrames: TORCH_SCONCE_FRAMES.map((g) => bakePixelGrid(g, TORCH_PALETTE)),
    lavaFrames: LAVA_FRAMES.map((g) => bakePixelGrid(g, LAVA_PALETTE)),
    portal: bakePixelGrid(PORTAL_GRID, {
      O: '#0f0a19',
      H: '#6366f1',
      C: '#38bdf8',
      W: '#e0f2fe',
      B: '#1e3a8a',
      D: '#312e81',
    }),
    boulderFixed: bakePixelGrid(BOULDER_GRID, {
      O: '#0f0a19',
      H: '#94a3b8',
      M: '#64748b',
      D: '#475569',
      S: '#334155',
      R: '#38bdf8',
    }),
    boulderGlitch: bakePixelGrid(BOULDER_GRID, {
      O: '#0f0a19',
      H: '#7f728f',
      M: '#544a63',
      D: '#3c334a',
      S: '#251e30',
      R: '#f43f5e',
    }),
    guardFixed: bakePixelGrid(GUARD_GRID, {
      O: '#0f0a19',
      H: '#cbd5e1',
      M: '#64748b',
      D: '#475569',
      S: '#1e293b',
      E: '#22d3ee',
      C: '#34d399',
      G: '#fbbf24',
    }),
    guardGlitch: bakePixelGrid(GUARD_GRID, {
      O: '#0f0a19',
      H: '#9f87a8',
      M: '#5c4b68',
      D: '#3f324a',
      S: '#1e1628',
      E: '#f43f5e',
      C: '#a855f7',
      G: '#fb7185',
    }),
    ballistaFixed: bakePixelGrid(BALLISTA_GRID, {
      O: '#0f0a19',
      B: '#92400e',
      D: '#78350f',
      M: '#b45309',
      W: '#e2e8f0',
      Y: '#fbbf24',
      G: '#10b981',
      C: '#38bdf8',
      S: '#334155',
    }),
    ballistaGlitch: bakePixelGrid(BALLISTA_GRID, {
      O: '#0f0a19',
      B: '#7c2d12',
      D: '#451a03',
      M: '#9a3412',
      W: '#cbd5e1',
      Y: '#f43f5e',
      G: '#a855f7',
      C: '#fb7185',
      S: '#292524',
    }),
    goblin: bakePixelGrid(GOBLIN_GRID, {
      O: '#0f0a19',
      G: '#4ade80',
      E: '#ef4444',
      W: '#fef9c3',
      R: '#b91c1c',
      D: '#451a03',
      B: '#1c1917',
    }),
    chestClosed: bakePixelGrid(CHEST_CLOSED_GRID, {
      O: '#0f0a19',
      G: '#f59e0b',
      Y: '#fde047',
      B: '#92400e',
      D: '#78350f',
      W: '#ffffff',
    }),
    chestOpen: bakePixelGrid(CHEST_OPEN_GRID, {
      O: '#0f0a19',
      G: '#f59e0b',
      Y: '#fde047',
      B: '#92400e',
      D: '#451a03',
      C: '#38bdf8',
      W: '#fef08a',
    }),
    chronoFixed: bakePixelGrid(CHRONO_KEY_GRID, {
      O: '#0f0a19',
      G: '#d97706',
      Y: '#fbbf24',
      C: '#38bdf8',
      W: '#e0f2fe',
    }),
    chronoGlitch: bakePixelGrid(CHRONO_KEY_GRID, {
      O: '#0f0a19',
      G: '#a855f7',
      Y: '#f43f5e',
      C: '#e879f9',
      W: '#fecdd3',
    }),
    barrierActive: bakePixelGrid(BARRIER_ACTIVE_GRID, {
      O: '#1e1b4b',
      C: '#c084fc',
      W: '#f43f5e',
    }),
    heroRight: applyHatOverlay(bakePixelGrid(HERO_GRID_RIGHT, heroPalette), hat, true),
    heroLeft: applyHatOverlay(bakePixelGrid(HERO_GRID_LEFT, heroPalette), hat, false),
  };
}

export function drawHeroFacing(
  ctx: CanvasRenderingContext2D,
  cache: SpriteCache,
  px: number,
  py: number,
  facing: Direction,
  bobOffset: number,
) {
  const sprite = facing === 'left' ? cache.heroLeft : cache.heroRight;
  ctx.drawImage(sprite, px, py + bobOffset);
}
