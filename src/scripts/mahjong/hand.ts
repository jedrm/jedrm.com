import { ALL_TILES, isBonus, isHonor, isOneOrNine, numberOf, sortTiles, suitOf, type TileId } from './tiles.ts';

export type SetKind = 'chow' | 'triplet' | 'kong' | 'pair' | 'orphans';

export interface TileSet {
  kind: SetKind;
  tiles: TileId[];
}

// One way to see a winning hand. The same tiles can have several.
export interface Reading {
  shape: 'sets' | 'pairs' | 'orphans';
  sets: TileSet[];
}

type Counts = Record<TileId, number>;

const TILES_WITHOUT_KONGS = 14;
const MOST_KONGS = 4;
const COPIES_OF_A_TILE = 4;
const FLOWERS_TO_WIN = 7;
const ORPHANS = ALL_TILES.filter((tile) => isHonor(tile) || isOneOrNine(tile));

export const tilesInPlay = (hand: TileId[]) => hand.filter((tile) => !isBonus(tile));

export function countOf(hand: TileId[], tile: TileId): number {
  return hand.filter((held) => held === tile).length;
}

export function foursOf(hand: TileId[]): TileId[] {
  return ALL_TILES.filter((tile) => countOf(hand, tile) === COPIES_OF_A_TILE);
}

export function tilesNeeded(hand: TileId[]): number {
  return TILES_WITHOUT_KONGS + Math.min(foursOf(hand).length, MOST_KONGS);
}

export function canAdd(hand: TileId[], tile: TileId): boolean {
  if (isBonus(tile)) return !hand.includes(tile);
  return countOf(hand, tile) < COPIES_OF_A_TILE && tilesInPlay(hand).length < tilesNeeded([...hand, tile]);
}

export function readHand(hand: TileId[]): Reading[] {
  const tiles = sortTiles(tilesInPlay(hand));
  if (tiles.length < TILES_WITHOUT_KONGS) return [];
  return [...readSets(tiles), ...readPairs(tiles), ...readOrphans(tiles)];
}

export function isWinning(hand: TileId[]): boolean {
  return readHand(hand).length > 0 || isFlowerWin(hand);
}

// Someone whose other tiles win too must have played on, so those are what count.
export function isFlowerWin(hand: TileId[]): boolean {
  return hand.filter(isBonus).length >= FLOWERS_TO_WIN && readHand(hand).length === 0;
}

export function hasAllFlowers(hand: TileId[]): boolean {
  return ALL_TILES.filter(isBonus).every((tile) => hand.includes(tile));
}

// Every kong adds one tile, so the number of tiles tells how many of the fours are kongs.
function readSets(tiles: TileId[]): Reading[] {
  const kongCount = tiles.length - TILES_WITHOUT_KONGS;
  return combinations(foursOf(tiles), kongCount).flatMap((kongs) => {
    const rest = countTiles(tiles.filter((tile) => !kongs.includes(tile)));
    const kongSets = kongs.map((tile) => copies('kong', tile, 4));
    return pairsIn(rest).flatMap((pair) =>
      splitIntoSets(without(rest, pair.tiles)).map((sets): Reading => ({ shape: 'sets', sets: [...sortSets([...sets, ...kongSets]), pair] })),
    );
  });
}

function pairsIn(counts: Counts): TileSet[] {
  return Object.keys(counts).filter((tile) => counts[tile] >= 2).map((tile) => copies('pair', tile, 2));
}

// The lowest tile left can only be in a triplet of itself or start a chow.
function splitIntoSets(counts: Counts): TileSet[][] {
  const lowest = Object.keys(counts).find((tile) => counts[tile] > 0);
  if (!lowest) return [[]];
  const candidates = [copies('triplet', lowest, 3), ...chowsFrom(lowest)];
  const splits = candidates
    .filter(({ tiles }) => holds(counts, tiles))
    .flatMap((set) => splitIntoSets(without(counts, set.tiles)).map((others) => sortSets([set, ...others])));
  return uniqueSplits(splits);
}

function chowsFrom(tile: TileId): TileSet[] {
  if (isHonor(tile) || numberOf(tile) > 7) return [];
  return [{ kind: 'chow', tiles: [0, 1, 2].map((step) => suitOf(tile) + (numberOf(tile) + step)) }];
}

function sortSets(sets: TileSet[]): TileSet[] {
  const position = ({ tiles, kind }: TileSet) => ALL_TILES.indexOf(tiles[0]) * 2 + (kind === 'chow' ? 1 : 0);
  return sets.toSorted((one, other) => position(one) - position(other));
}

// The same split turns up twice when a tile is in both a triplet and a chow.
function uniqueSplits(splits: TileSet[][]): TileSet[][] {
  return [...new Map(splits.map((sets) => [JSON.stringify(sets), sets])).values()];
}

function readPairs(tiles: TileId[]): Reading[] {
  const counts = countTiles(tiles);
  const isAllPairs = tiles.length === TILES_WITHOUT_KONGS && Object.values(counts).every((count) => count % 2 === 0);
  if (!isAllPairs) return [];
  const sets = tiles.filter((_, position) => position % 2 === 0).map((tile) => copies('pair', tile, 2));
  return [{ shape: 'pairs', sets }];
}

function readOrphans(tiles: TileId[]): Reading[] {
  const isAllOrphans = tiles.length === TILES_WITHOUT_KONGS && tiles.every((tile) => ORPHANS.includes(tile));
  const hasEachOrphan = ORPHANS.every((tile) => tiles.includes(tile));
  return isAllOrphans && hasEachOrphan ? [{ shape: 'orphans', sets: [{ kind: 'orphans', tiles }] }] : [];
}

function copies(kind: SetKind, tile: TileId, amount: number): TileSet {
  return { kind, tiles: Array<TileId>(amount).fill(tile) };
}

// Keys stay in the order of the sorted tiles.
function countTiles(tiles: TileId[]): Counts {
  const counts: Counts = {};
  for (const tile of tiles) counts[tile] = (counts[tile] ?? 0) + 1;
  return counts;
}

function holds(counts: Counts, tiles: TileId[]): boolean {
  return tiles.every((tile) => (counts[tile] ?? 0) >= countOf(tiles, tile));
}

function without(counts: Counts, tiles: TileId[]): Counts {
  const left = { ...counts };
  for (const tile of tiles) left[tile] -= 1;
  return left;
}

function combinations<Choice>(choices: Choice[], size: number): Choice[][] {
  if (size === 0) return [[]];
  return choices.flatMap((choice, position) =>
    combinations(choices.slice(position + 1), size - 1).map((others) => [choice, ...others]),
  );
}
