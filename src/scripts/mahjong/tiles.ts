// A suit letter and a face: d1 is Dots 1, hE is East and f1 is the first flower.
export type TileId = string;

export const WINDS = ['East', 'South', 'West', 'North'] as const;
export type Wind = (typeof WINDS)[number];

export const SUIT_NAMES: Record<string, string> = { d: 'Dots', b: 'Bamboo', c: 'Characters' };
export const WIND_TILES: TileId[] = ['hE', 'hS', 'hW', 'hN'];
export const DRAGON_TILES: TileId[] = ['hR', 'hG', 'hB'];
export const FLOWER_TILES: TileId[] = ['f1', 'f2', 'f3', 'f4'];
export const SEASON_TILES: TileId[] = ['f5', 'f6', 'f7', 'f8'];

const OTHER_NAMES: Record<TileId, string> = {
  hE: 'East', hS: 'South', hW: 'West', hN: 'North',
  hR: 'Red dragon', hG: 'Green dragon', hB: 'White dragon',
  f1: 'Plum', f2: 'Orchid', f3: 'Chrysanthemum', f4: 'Bamboo flower',
  f5: 'Spring', f6: 'Summer', f7: 'Autumn', f8: 'Winter',
};

export const TILE_GROUPS: { name: string; tiles: TileId[] }[] = [
  ...Object.entries(SUIT_NAMES).map(([suit, name]) => ({ name, tiles: numbersOf(suit) })),
  { name: 'Winds and dragons', tiles: [...WIND_TILES, ...DRAGON_TILES] },
  { name: 'Flowers and seasons', tiles: [...FLOWER_TILES, ...SEASON_TILES] },
];

export const ALL_TILES = TILE_GROUPS.flatMap(({ tiles }) => tiles);

export const suitOf = (tile: TileId) => tile[0];
export const numberOf = (tile: TileId) => Number(tile[1]);
export const isBonus = (tile: TileId) => suitOf(tile) === 'f';
export const isHonor = (tile: TileId) => suitOf(tile) === 'h';
export const isOneOrNine = (tile: TileId) => suitOf(tile) in SUIT_NAMES && [1, 9].includes(numberOf(tile));

// Flowers and seasons are both numbered 1 to 4, for East to North.
export const seatNumber = (bonusTile: TileId) => ((numberOf(bonusTile) - 1) % 4) + 1;

export function tileName(tile: TileId): string {
  return OTHER_NAMES[tile] ?? `${SUIT_NAMES[suitOf(tile)]} ${numberOf(tile)}`;
}

export function sortTiles(tiles: TileId[]): TileId[] {
  return tiles.toSorted((one, other) => ALL_TILES.indexOf(one) - ALL_TILES.indexOf(other));
}

function numbersOf(suit: string): TileId[] {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => suit + number);
}
