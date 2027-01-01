import { expect, test } from '@playwright/test';
import { possibleRareWins, scoreHand, type RareWin, type Win } from '../src/scripts/mahjong/score.ts';
import { summarize } from '../src/scripts/mahjong/summary.ts';
import { tiles } from '../src/scripts/mahjong/shorthand.ts';

type Answers = Partial<Omit<Win, 'rareWins'>> & { rareWins?: RareWin[] };

// A win that adds nothing: West has no use for the first flower.
const winWith = ({ rareWins = [], ...answers }: Answers): Win => ({
  seat: 'West', round: 'West', isSelfDrawn: false, isConcealed: false, mostFaan: 13, ...answers, rareWins: new Set(rareWins),
});
const score = (hand: string, answers: Answers = {}) => scoreHand(tiles(hand), winWith(answers));
const partsOf = (hand: string, answers: Answers = {}) => score(hand, answers).parts.map(({ name, faan }) => `${name} ${faan}`);

const CHOWS = 'd123 d456 b234 c678 hNN';
const TRIPLETS = 'd222 b333 c555 hEEE c88';
const CONCEALED = { isConcealed: true };
const SELF_DRAWN = { isSelfDrawn: true };

for (const [hand, ...parts] of [
  [CHOWS, 'All chows 1'],
  [TRIPLETS, 'All triplets 3'],
  ['d2222 b333 c555 hEEE c88', 'All triplets 3'],
  ['d123 d456 d888 hNNN hRR', 'Half flush 3'],
  ['d123 d345 d678 d999 d55', 'Full flush 7'],
  ['d111 b999 c111 hEEE hRR', 'All triplets 3', 'Mixed orphans 1'],
  ['d1199 b1199 c11 hEE hRR', 'Seven pairs 4', 'Mixed orphans 1'],
  ['d11223344 hEE hRR hGG', 'Seven pairs 4', 'Half flush 3'],
  ['d11223344556677', 'All chows 1', 'Full flush 7'],
  ['d123 b456 hRRR hGGG hBB', 'Little three dragons 5'],
  ['d123 b44 hRRR hGGG hBBB', 'Big three dragons 8'],
  ['d123 d44 hRRR hGGG hBBB', 'Half flush 3', 'Big three dragons 8'],
  ['d123 hEEE hSSS hNNN hWW', 'Little four winds 6'],
  ['d1122 b33 c44 hEERRGG', 'Seven pairs 4'],
  ['d123 b456 c789 hRRR b22', 'Red dragon 1'],
  ['d123 b456 hBBB hGGGG b22', 'Green dragon 1', 'White dragon 1'],
  ['d123 b456 c789 hWWW b22', 'Seat wind 1', 'Round wind 1'],
  ['d123 b456 c789 hEEE b22'],
]) {
  test(`${hand} scores ${parts.join(', ') || 'nothing'}`, () => {
    expect(partsOf(`${hand} f1`)).toEqual(parts);
  });
}

for (const [name, hand, faan, answers] of [
  ['All honors', 'hEEE hSSS hRRR hGGG hNN', 10, {}],
  ['All honors', 'hEESSWWNNRRGGBB', 10, {}],
  ['All terminals', 'd111 d999 b111 b999 c11', 10, {}],
  ['Four concealed triplets', TRIPLETS, 10, { ...CONCEALED, rareWins: ['finishedPair'] }],
  ['Nine gates', 'd11123455678999', 10, CONCEALED],
  ['Nine gates', 'c11123456788999', 10, CONCEALED],
  ['Ruby dragon', 'c222 c333 c555 hRRR c88', 13, {}],
  ['Ruby dragon', 'c111222333 hRRRR c88', 13, {}],
  ['Pearl dragon', 'd2222 d333 d555 hBBB d88', 13, {}],
  ['Jade dragon', 'b222 b333 b555 hGGG b88', 13, {}],
  ['Big four winds', 'hEEE hSSS hWWW hNNN d22', 13, {}],
  ['Four kongs', 'd1111 b2222 c3333 hEEEE hRR', 13, {}],
  ['Thirteen orphans', 'd19 b19 c19 hESWNRGB hE', 13, {}],
] as [string, string, number, Answers][]) {
  test(`${name} with ${hand} is a limit hand, where winds, dragons and flowers don’t count`, () => {
    expect(partsOf(hand, answers)).toEqual([`${name} ${faan}`]);
  });
}

test('adds how the hand was won', () => {
  expect(partsOf(`${CHOWS} f1`, { ...SELF_DRAWN, ...CONCEALED })).toEqual(['All chows 1', 'Self-draw 1', 'Concealed hand 1']);
  expect(partsOf(`${TRIPLETS}`, { ...SELF_DRAWN, ...CONCEALED })).toEqual(['Four concealed triplets 10', 'Self-draw 1']);
  expect(partsOf('hEEE hSSS hRRR hGGG hNN', CONCEALED)).toEqual(['All honors 10', 'Concealed hand 1']);
});

test('hands that are always concealed get nothing extra for it', () => {
  expect(partsOf('d1122 b33 c44 hEERRGG f1', CONCEALED)).toEqual(['Seven pairs 4']);
});

test('four triplets finished by someone’s discard are not all concealed', () => {
  expect(partsOf(`${TRIPLETS} f1`, CONCEALED)).toEqual(['All triplets 3', 'Concealed hand 1']);
  expect(partsOf(`${TRIPLETS} f1`, SELF_DRAWN)).toEqual(['All triplets 3', 'Self-draw 1']);
});

test('nine gates must be concealed', () => {
  expect(partsOf('d11123455678999 f1')).toEqual(['Full flush 7']);
});

for (const [reason, hand, ...parts] of [
  ['another dragon', 'c222 c333 c555 hGGG c88', 'All triplets 3', 'Half flush 3', 'Green dragon 1'],
  ['a chow', 'c222 c333 c567 hRRR c88', 'Half flush 3', 'Red dragon 1'],
  ['a pair of winds', 'c222 c333 c555 hRRR hNN', 'All triplets 3', 'Half flush 3', 'Red dragon 1'],
  ['a second suit', 'c222 c333 d555 hRRR c88', 'All triplets 3', 'Red dragon 1'],
]) {
  test(`a hand with ${reason} is not a ruby dragon`, () => {
    expect(partsOf(`${hand} f1`)).toEqual(parts);
  });
}

test('counts flowers and seasons', () => {
  const flowers = (bonus: string) => partsOf(`${CHOWS} ${bonus}`).slice(1);
  expect(partsOf(CHOWS).slice(1)).toEqual(['No flowers 1']);
  expect(flowers('f12')).toEqual([]);
  expect(flowers('f3')).toEqual(['Seat flower 1']);
  expect(flowers('f37')).toEqual(['Seat flower 1', 'Seat season 1']);
  expect(flowers('f1234')).toEqual(['All four flowers 2']);
  expect(flowers('f35678')).toEqual(['Seat flower 1', 'All four seasons 2']);
});

test('gives a true reason for each part', () => {
  const reasons = (hand: string, answers: Answers) => score(hand, answers).parts.map(({ reason }) => reason);
  expect(reasons('d123 d456 d8888 hEEE hRR f16', { ...SELF_DRAWN, seat: 'East', round: 'South' })).toEqual([
    'Only dots, plus winds and dragons',
    'Three East tiles, and you sat East',
    'Plum is number 1, which matches East',
    'The winning tile came from the wall',
  ]);
  expect(reasons('b123 b456 b888 hEEEE b99', { ...CONCEALED, round: 'East' })).toEqual([
    'Only bamboo, plus winds',
    'Four East tiles in the East round',
    'You had no flower or season tiles',
    'You took no discards before winning',
  ]);
  expect(reasons('c222 c333 c555 hRRR c88', {})).toEqual(['Triplets of characters and red dragons, and a pair of characters']);
});

test('scores a hand the way that pays most', () => {
  expect(partsOf('d111222333 b456 hNN f1')).toEqual(['All chows 1']);
  expect(partsOf('d112233 b445566 hNN f1', CONCEALED)).toEqual(['Seven pairs 4']);
});

test('does not count seven pairs if tiles were taken for sets', () => {
  expect(partsOf('d112233 b445566 hNN f1')).toEqual(['All chows 1']);
});

test('scores at most 13', () => {
  const { total, isCapped } = score('d123 d99 hRRR hGGG hBBB', { ...SELF_DRAWN, ...CONCEALED });
  expect({ total, isCapped }).toEqual({ total: 13, isCapped: true });
  expect(score('hEEE hSSS hWWW hNNN d22', SELF_DRAWN)).toMatchObject({ total: 13, isCapped: false });
});

test('offers only the rare wins that are possible', () => {
  const offered = (hand: string, answers: Answers = {}) => possibleRareWins(tiles(hand), winWith(answers));
  const kong = 'd123 d456 d8888 hEEE hRR';
  expect(offered(CHOWS)).toEqual(['lastTile', 'robbedKong']);
  expect(offered(CHOWS, SELF_DRAWN)).toEqual(['lastTile']);
  expect(offered(kong, SELF_DRAWN)).toEqual(['lastTile', 'afterKong']);
  expect(offered(TRIPLETS, CONCEALED)).toEqual(['lastTile', 'robbedKong', 'finishedPair', 'firstTurn']);
  expect(offered(CHOWS, { ...CONCEALED, seat: 'East' })).toEqual(['lastTile', 'robbedKong']);
  expect(offered(CHOWS, { ...CONCEALED, ...SELF_DRAWN, seat: 'East' })).toEqual(['lastTile', 'firstTurn']);
  expect(offered('d1122 b33 c44 hEERRGG')).toEqual(['lastTile', 'robbedKong', 'firstTurn']);
});

test('adds rare wins', () => {
  const kong = 'd123 d456 d8888 hNNN hRR f1';
  expect(partsOf(kong, { ...SELF_DRAWN, rareWins: ['lastTile', 'afterKong'] })).toEqual([
    'Half flush 3', 'Self-draw 1', 'Last tile 1', 'Win by kong 1',
  ]);
  expect(partsOf(kong, { rareWins: ['robbedKong'] })).toEqual(['Half flush 3', 'Robbing the kong 1']);
  expect(partsOf(CHOWS, { ...CONCEALED, rareWins: ['firstTurn'] })).toEqual(['Earthly hand 13']);
});

test('leaves out rare wins that another answer rules out', () => {
  expect(partsOf(`${CHOWS} f1`, { rareWins: ['afterKong', 'finishedPair', 'firstTurn'] })).toEqual(['All chows 1']);
});

test('writes a win to share', () => {
  const win = { ...SELF_DRAWN, seat: 'East', round: 'South' } as const;
  expect(summarize(score('d123 d456 d8888 hEEE hRR f16', win))).toBe(`Total: 6 faan
Half flush: 3
Seat wind: 1
Seat flower: 1
Self-draw: 1

https://jedrm.com/apps/mahjong/`);
});

test('does not claim a win under 3 faan', () => {
  expect(summarize(score(`${CHOWS} f1`)).split('\n')[0]).toBe('Total: 1 faan (3 needed to win)');
  expect(summarize(score(`${TRIPLETS} f1`)).split('\n')[0]).toBe('Total: 3 faan');
});

test('explains a total that is less than its parts', () => {
  const [firstLine] = summarize(score('d123 d99 hRRR hGGG hBBB', { ...SELF_DRAWN, ...CONCEALED })).split('\n');
  expect(firstLine).toBe('Total: 13 faan (the most possible)');
});

test('only the dealer can have a heavenly hand', () => {
  const firstTurn = { ...CONCEALED, rareWins: ['firstTurn'] } satisfies Answers;
  expect(partsOf(CHOWS, { ...firstTurn, ...SELF_DRAWN, seat: 'East' })).toEqual(['Heavenly hand 13']);
  expect(partsOf(CHOWS, { ...firstTurn, seat: 'South' })).toEqual(['Earthly hand 13']);
});

for (const [hand, part] of [
  ['f1234567', 'Flowers hand 3'],
  ['f12345678', 'Big flowers hand 8'],
  ['d1379 b258 hESWRG f1234567', 'Flowers hand 3'],
]) {
  test(`${hand} wins with only its flowers`, () => {
    expect(partsOf(hand, { ...SELF_DRAWN, ...CONCEALED, seat: 'East' })).toEqual([part]);
  });
}

test('a hand that wins without its flowers is scored as usual', () => {
  expect(partsOf(`${CHOWS} f1234567`)).toEqual(['All chows 1', 'All four flowers 2', 'Seat season 1']);
});

for (const [mostFaan, hand, ...parts] of [
  [8, 'd19 b19 c19 hESWNRGB hE', 'Thirteen orphans 8'],
  [10, 'd19 b19 c19 hESWNRGB hE', 'Thirteen orphans 10'],
  [8, 'hEEE hSSS hRRR hGGG hNN', 'All honors 8'],
  [10, 'hEEE hSSS hRRR hGGG hNN', 'All honors 10'],
  [13, 'hEEE hSSS hRRR hGGG hNN', 'All honors 10', 'Self-draw 1'],
  [8, 'f12345678', 'Big flowers hand 8'],
] as [number, string, ...string[]][]) {
  test(`${hand} scores ${parts.join(', ')} when ${mostFaan} is the most`, () => {
    expect(partsOf(hand, { ...SELF_DRAWN, mostFaan })).toEqual(parts);
  });
}

test('no hand scores more than the table allows', () => {
  const totals = [8, 10, 13].map((mostFaan) => score('d111 d333 d555 d777 d99', { ...SELF_DRAWN, mostFaan }).total);
  expect(totals).toEqual([8, 10, 12]);
});

test('says when a total stops at the table’s maximum', () => {
  expect(summarize(score('d111 d333 d555 d777 d99', { mostFaan: 10 })).split('\n')[0]).toBe('Total: 10 faan (the most possible)');
});
