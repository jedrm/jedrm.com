import type { TileId } from './tiles.ts';

// 'd123 hEEE' stands for Dots 1, 2 and 3 and three Easts.
export function tiles(shorthand: string): TileId[] {
  return shorthand.split(' ').flatMap(([suit, ...faces]) => faces.map((face) => suit + face));
}
