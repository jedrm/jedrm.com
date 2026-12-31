import { expect, test } from '@playwright/test';
import { canAdd, readHand, tilesNeeded, type Reading } from '../src/scripts/mahjong/hand.ts';
import { sortTiles, tileName } from '../src/scripts/mahjong/tiles.ts';
import { tiles } from '../src/scripts/mahjong/shorthand.ts';

const kinds = ({ sets }: Reading) => sets.map(({ kind }) => kind).sort();
const kongsIn = (hand: string) => readHand(tiles(hand))[0].sets.filter(({ kind }) => kind === 'kong').map((set) => set.tiles[0]);

test('names and sorts tiles', () => {
  expect(['d1', 'b2', 'c9', 'hE', 'hB', 'f1', 'f8'].map(tileName)).toEqual([
    'Dots 1', 'Bamboo 2', 'Characters 9', 'East', 'White dragon', 'Plum', 'Winter',
  ]);
  expect(sortTiles(['f6', 'hR', 'hE', 'c1', 'b9', 'd2', 'd1'])).toEqual(['d1', 'd2', 'b9', 'c1', 'hE', 'hR', 'f6']);
});

test('reads four sets and a pair', () => {
  const readings = readHand(tiles('d123 d456 d888 hEEE hRR'));
  expect(readings).toHaveLength(1);
  expect(kinds(readings[0])).toEqual(['chow', 'chow', 'pair', 'triplet', 'triplet']);
  expect(readings[0].sets.map((set) => set.tiles)).toContainEqual(['d1', 'd2', 'd3']);
});

test('does not care about the order the tiles were tapped in', () => {
  expect(readHand(tiles('hR d8 hE d3 d6 hE d8 d1 d5 hR d2 d8 hE d4'))).toHaveLength(1);
});

test('reads seven pairs and thirteen orphans', () => {
  expect(readHand(tiles('d1122 b33 c44 hEERRGG')).map(({ shape }) => shape)).toEqual(['pairs']);
  expect(readHand(tiles('d1111 b33 c44 hEERRGG')).map(({ shape }) => shape)).toEqual(['pairs']);
  expect(readHand(tiles('d19 b19 c19 hESWNRGB hE')).map(({ shape }) => shape)).toEqual(['orphans']);
});

test('gives every way to read a hand', () => {
  const threeOfEach = readHand(tiles('d111222333 b456 hEE')).map(kinds);
  expect(threeOfEach).toContainEqual(['chow', 'chow', 'chow', 'chow', 'pair']);
  expect(threeOfEach).toContainEqual(['chow', 'pair', 'triplet', 'triplet', 'triplet']);
  expect(readHand(tiles('d112233 b445566 hEE')).map(({ shape }) => shape).sort()).toEqual(['pairs', 'sets']);
});

test('gives each way to read a hand once', () => {
  expect(readHand(tiles('d1111 d23 b555 hEEERR'))).toHaveLength(1);
});

test('finds kongs from the number of tiles', () => {
  expect(kongsIn('d123 d456 d8888 hEEE hRR')).toEqual(['d8']);
  expect(kongsIn('d1111 b2222 c333 hEEE hRR').sort()).toEqual(['b2', 'd1']);
  expect(kongsIn('d1111 b2222 c3333 hEEEE hRR')).toHaveLength(4);
});

test('four of a tile used in two sets are not a kong', () => {
  expect(kongsIn('d1111 d23 b555 hEEERR')).toEqual([]);
});

test('picks out the kong when only one of two fours is a kong', () => {
  expect(kongsIn('d1111 d23 b5555 hEEE hRR')).toEqual(['b5']);
});

for (const [why, hand] of [
  ['no tiles', ''],
  ['too few tiles', 'd123 d456 d888 hEEE hR'],
  ['no pair', 'd123 d456 d888 hEEE hRG'],
  ['a gap in a chow', 'd124 d456 d888 hEEE hRR'],
  ['a chow across suits', 'd12 b3 d456 d888 hEEE hRR'],
  ['a chow of winds', 'hESW d456 d888 b111 hRR'],
  ['a missing 4 with two kongs', 'd1111 d2222 d3 d56789 hBB'],
  ['six pairs and two odd tiles', 'd1122 b33 c44 hEERR hGB'],
  ['twelve orphans', 'd19 b19 c19 hESWNRG hEE'],
]) {
  test(`does not win with ${why}`, () => {
    expect(readHand(hand ? tiles(hand) : [])).toEqual([]);
  });
}

test('each four of the same tile makes room for one more tile', () => {
  expect(tilesNeeded([])).toBe(14);
  expect(tilesNeeded(tiles('d888'))).toBe(14);
  expect(tilesNeeded(tiles('d8888'))).toBe(15);
  expect(tilesNeeded(tiles('d1111 d2222 d3333 d4444'))).toBe(18);
});

test('stops at the tiles a hand can have', () => {
  const full = tiles('d123 d456 d888 hEEE hRR');
  expect(canAdd(tiles('d888'), 'd8')).toBe(true);
  expect(canAdd(tiles('d8888'), 'd8')).toBe(false);
  expect(canAdd(full, 'b1')).toBe(false);
  expect(canAdd(full, 'd8')).toBe(true);
  expect(canAdd([...full, 'd8'], 'b1')).toBe(false);
  expect(canAdd(tiles('d1111 d2222 d3333 d4444 hEE'), 'hE')).toBe(false);
  expect(canAdd(tiles('d1111 d2222 d3333 d4444 b11'), 'b1')).toBe(false);
});

test('has one of each flower and season, on top of a full hand', () => {
  const full = tiles('d123 d456 d888 hEEE hRR');
  expect(canAdd(full, 'f1')).toBe(true);
  expect(canAdd([...full, 'f1'], 'f1')).toBe(false);
  expect(canAdd([...tiles('d123 d456 d888 hEEE hR'), 'f1', 'f2'], 'hR')).toBe(true);
});
