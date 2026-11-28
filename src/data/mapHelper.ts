import type { TileType } from '../types/game';

export function parseMap(rows: string[]): TileType[][] {
  const charToTile: Record<string, TileType> = {
    '#': 'wall',
    T: 'torch_wall',
    '.': 'floor',
    C: 'cracked_wall',
    '~': 'lava',
    P: 'portal',
    _: 'pit',
    '=': 'rune_track',
  };

  return rows.map((row) =>
    row.split('').map((ch) => charToTile[ch] ?? 'floor'),
  );
}
