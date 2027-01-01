// Hong Kong rules, as in https://en.wikipedia.org/wiki/Hong_Kong_mahjong_scoring_rules
// The ruby, pearl and jade dragons aren't listed there. Tables that play them count them as limit hands.
import { countOf, hasAllFlowers, isFlowerWin, readHand, tilesInPlay, type Reading, type SetKind } from './hand.ts';
import {
  DRAGON_TILES,
  FLOWER_TILES,
  isBonus,
  isHonor,
  isOneOrNine,
  numberOf,
  seatNumber,
  SEASON_TILES,
  SUIT_NAMES,
  suitOf,
  tileName,
  WIND_TILES,
  WINDS,
  type TileId,
  type Wind,
} from './tiles.ts';

export type RareWin = 'lastTile' | 'afterKong' | 'robbedKong' | 'finishedPair' | 'firstTurn';

export interface Win {
  seat: Wind;
  round: Wind;
  isSelfDrawn: boolean;
  isConcealed: boolean;
  rareWins: ReadonlySet<RareWin>;
  // Tables agree on the most a hand can score.
  mostFaan: number;
}

export interface Part {
  name: string;
  faan: number;
  reason: string;
}

export interface Score {
  total: number;
  parts: Part[];
  isCapped: boolean;
}

interface LimitPart extends Part {
  isAlwaysConcealed?: boolean;
}

export const FAAN_TO_WIN = 3;
export const MAXIMUMS = [8, 10, 13];
export const USUAL_MAXIMUM = 13;
export const DEALER: Wind = 'East';

const NINE_GATES = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9];
const DRAGON_HANDS = [
  { name: 'Ruby dragon', dragon: 'hR', suit: 'c' },
  { name: 'Pearl dragon', dragon: 'hB', suit: 'd' },
  { name: 'Jade dragon', dragon: 'hG', suit: 'b' },
];
const AMOUNTS: Record<number, string> = { 3: 'Three', 4: 'Four' };

export function scoreHand(hand: TileId[], win: Win): Score {
  if (isFlowerWin(hand)) return totalUp([flowerWinPart(hand)], win.mostFaan);
  const scores = scorableReadings(hand, win).flatMap((reading) =>
    waysToScore(reading, hand, win).map((parts) => totalUp(parts, win.mostFaan)),
  );
  return scores.reduce((best, score) => (score.total > best.total ? score : best));
}

export function possibleRareWins(hand: TileId[], win: Win): RareWin[] {
  const readings = scorableReadings(hand, win);
  const isConcealed = win.isConcealed || isAlwaysConcealed(hand);
  const isPossible: Record<RareWin, boolean> = {
    lastTile: true,
    afterKong: win.isSelfDrawn && readings.some(({ sets }) => sets.some(({ kind }) => kind === 'kong')),
    robbedKong: !win.isSelfDrawn,
    finishedPair: isConcealed && !win.isSelfDrawn && readings.some(isAllTriplets),
    // The dealer can win with the tiles they start with, and the others on the dealer's first discard.
    firstTurn: isConcealed && win.isSelfDrawn === (win.seat === DEALER),
  };
  return (Object.keys(isPossible) as RareWin[]).filter((rareWin) => isPossible[rareWin]);
}

// Seven pairs and thirteen orphans can't be made from tiles taken for sets.
export function isAlwaysConcealed(hand: TileId[]): boolean {
  return readHand(hand).every(({ shape }) => shape !== 'sets');
}

export function isNineGates(hand: TileId[]): boolean {
  const tiles = tilesInPlay(hand);
  const isOneSuit = tiles.length === 14 && !isHonor(tiles[0]) && tiles.every((tile) => suitOf(tile) === suitOf(tiles[0]));
  const numbers = tiles.map(numberOf);
  const amount = (all: number[], number: number) => all.filter((each) => each === number).length;
  return isOneSuit && NINE_GATES.every((number) => amount(numbers, number) >= amount(NINE_GATES, number));
}

function scorableReadings(hand: TileId[], win: Win): Reading[] {
  const readings = readHand(hand);
  const canBeConcealed = win.isConcealed || isAlwaysConcealed(hand);
  return readings.filter(({ shape }) => shape === 'sets' || canBeConcealed);
}

function totalUp(parts: Part[], mostFaan: number): Score {
  const sum = parts.reduce((total, { faan }) => total + faan, 0);
  return { total: Math.min(sum, mostFaan), parts, isCapped: sum > mostFaan };
}

// A limit hand can also be scored as an ordinary one, which sometimes pays more.
function waysToScore(reading: Reading, hand: TileId[], win: Win): Part[][] {
  const possibleWin = { ...win, rareWins: new Set(possibleRareWins(hand, win).filter((rareWin) => win.rareWins.has(rareWin))) };
  const ordinary = [
    ...shapeParts(reading),
    ...suitParts(reading),
    ...dragonParts(reading),
    ...windParts(reading, win),
    ...bonusParts(hand, win),
    ...winParts(possibleWin, reading.shape !== 'sets'),
  ];
  const limits = limitParts(reading, possibleWin).map(({ isAlwaysConcealed = false, ...limit }) =>
    limit.faan >= win.mostFaan ? [{ ...limit, faan: win.mostFaan }] : [limit, ...winParts(possibleWin, isAlwaysConcealed)],
  );
  return [...limits, ordinary];
}

function flowerWinPart(hand: TileId[]): Part {
  return hasAllFlowers(hand)
    ? { name: 'Big flowers hand', faan: 8, reason: 'You drew all eight flowers and seasons' }
    : { name: 'Flowers hand', faan: 3, reason: 'You drew seven flowers and seasons' };
}

function limitParts(reading: Reading, win: Win): LimitPart[] {
  const tiles = tilesIn(reading);
  const isConcealed = win.isConcealed || reading.shape !== 'sets';
  const isFirstTurn = win.rareWins.has('firstTurn');
  const isDealer = win.seat === DEALER;
  const isPairOrDraw = win.isSelfDrawn || win.rareWins.has('finishedPair');
  return partsThatApply<LimitPart>([
    [isFirstTurn && isDealer, { name: 'Heavenly hand', faan: 13, reason: 'You were the dealer, and won with the tiles you started with' }],
    [isFirstTurn && !isDealer, { name: 'Earthly hand', faan: 13, reason: 'You won on the dealer’s first discard' }],
    [reading.shape === 'orphans', { name: 'Thirteen orphans', faan: 13, reason: 'One of every 1, 9, wind and dragon, and one more' }],
    [setsOf(reading, 'kong').length === 4, { name: 'Four kongs', faan: 13, reason: 'Every set is a kong' }],
    [WIND_TILES.every((wind) => hasTriplet(reading, wind)), { name: 'Big four winds', faan: 13, reason: 'Three or more of all four winds' }],
    ...DRAGON_HANDS.map(({ name, dragon, suit }): [boolean, LimitPart] => {
      const suitName = SUIT_NAMES[suit].toLowerCase();
      const reason = `Triplets of ${suitName} and ${tileName(dragon).toLowerCase()}s, and a pair of ${suitName}`;
      return [isDragonHand(reading, dragon, suit), { name, faan: 13, reason }];
    }),
    [tiles.every(isHonor), { name: 'All honors', faan: 10, reason: 'Every tile is a wind or dragon' }],
    [tiles.every(isOneOrNine), { name: 'All terminals', faan: 10, reason: 'Every tile is a 1 or a 9' }],
    [
      isAllTriplets(reading) && isConcealed && isPairOrDraw,
      { name: 'Four concealed triplets', faan: 10, reason: 'You drew all four triplets yourself', isAlwaysConcealed: true },
    ],
    [
      isNineGates(tiles) && isConcealed,
      { name: 'Nine gates', faan: 10, reason: '1-1-1-2-3-4-5-6-7-8-9-9-9 and one more of the same suit', isAlwaysConcealed: true },
    ],
  ]);
}

function shapeParts(reading: Reading): Part[] {
  return partsThatApply([
    [reading.shape === 'pairs', { name: 'Seven pairs', faan: 4, reason: 'Pairs instead of four sets' }],
    [setsOf(reading, 'chow').length === 4, { name: 'All chows', faan: 1, reason: 'Every set is three in a row' }],
    [isAllTriplets(reading), { name: 'All triplets', faan: 3, reason: 'Every set is three or four the same' }],
  ]);
}

function suitParts(reading: Reading): Part[] {
  const tiles = tilesIn(reading);
  const suits = new Set(tiles.filter((tile) => !isHonor(tile)).map(suitOf));
  const isOneSuit = suits.size === 1;
  const suitName = SUIT_NAMES[[...suits][0]]?.toLowerCase();
  const honors = honorsIn(tiles);
  return partsThatApply([
    [isOneSuit && !honors, { name: 'Full flush', faan: 7, reason: `Only ${suitName}` }],
    // Little four winds includes it.
    [isOneSuit && honors !== '' && !isLittleFourWinds(reading), { name: 'Half flush', faan: 3, reason: `Only ${suitName}, plus ${honors}` }],
    [
      reading.shape !== 'orphans' && tiles.every((tile) => isHonor(tile) || isOneOrNine(tile)),
      { name: 'Mixed orphans', faan: 1, reason: 'Only 1s, 9s, winds and dragons' },
    ],
  ]);
}

function honorsIn(tiles: TileId[]): string {
  const hasWinds = tiles.some((tile) => WIND_TILES.includes(tile));
  const hasDragons = tiles.some((tile) => DRAGON_TILES.includes(tile));
  return [hasWinds && 'winds', hasDragons && 'dragons'].filter(Boolean).join(' and ');
}

function dragonParts(reading: Reading): Part[] {
  const dragons = DRAGON_TILES.filter((dragon) => hasTriplet(reading, dragon));
  if (dragons.length === 3) return [{ name: 'Big three dragons', faan: 8, reason: 'Three or more of every dragon' }];
  if (dragons.length === 2 && hasPairOf(reading, DRAGON_TILES)) {
    return [{ name: 'Little three dragons', faan: 5, reason: 'Two sets of dragons and a pair of the third' }];
  }
  return dragons.map((dragon) => ({
    name: tileName(dragon),
    faan: 1,
    reason: `${amountOf(reading, dragon)} ${tileName(dragon).toLowerCase()}s`,
  }));
}

function windParts(reading: Reading, { seat, round }: Win): Part[] {
  const windSet = (wind: Wind) => `${amountOf(reading, windTile(wind))} ${wind} tiles`;
  return partsThatApply([
    [isLittleFourWinds(reading), { name: 'Little four winds', faan: 6, reason: 'Three sets of winds and a pair of the fourth' }],
    [hasTriplet(reading, windTile(seat)), { name: 'Seat wind', faan: 1, reason: `${windSet(seat)}, and you sat ${seat}` }],
    [hasTriplet(reading, windTile(round)), { name: 'Round wind', faan: 1, reason: `${windSet(round)} in the ${round} round` }],
  ]);
}

function bonusParts(hand: TileId[], { seat }: Win): Part[] {
  if (!hand.some(isBonus)) return [{ name: 'No flowers', faan: 1, reason: 'You had no flower or season tiles' }];
  return [
    ...bonusGroupParts(hand, FLOWER_TILES, seat, { own: 'Seat flower', all: 'All four flowers' }),
    ...bonusGroupParts(hand, SEASON_TILES, seat, { own: 'Seat season', all: 'All four seasons' }),
  ];
}

function bonusGroupParts(hand: TileId[], group: TileId[], seat: Wind, names: { own: string; all: string }): Part[] {
  if (group.every((tile) => hand.includes(tile))) {
    return [{ name: names.all, faan: 2, reason: group.map(tileName).join(', ') }];
  }
  const number = WINDS.indexOf(seat) + 1;
  return group
    .filter((tile) => hand.includes(tile) && seatNumber(tile) === number)
    .map((tile) => ({ name: names.own, faan: 1, reason: `${tileName(tile)} is number ${number}, which matches ${seat}` }));
}

function winParts({ isSelfDrawn, isConcealed, rareWins }: Win, isAlwaysConcealed: boolean): Part[] {
  return partsThatApply([
    [isSelfDrawn, { name: 'Self-draw', faan: 1, reason: 'The winning tile came from the wall' }],
    [isConcealed && !isAlwaysConcealed, { name: 'Concealed hand', faan: 1, reason: 'You took no discards before winning' }],
    [rareWins.has('lastTile'), { name: 'Last tile', faan: 1, reason: 'You won on the last tile of the game' }],
    [rareWins.has('afterKong'), { name: 'Win by kong', faan: 1, reason: 'The extra tile you drew finished your hand' }],
    [rareWins.has('robbedKong'), { name: 'Robbing the kong', faan: 1, reason: 'You won on the tile they were adding' }],
  ]);
}

function partsThatApply<AnyPart extends Part>(candidates: [boolean, AnyPart][]): AnyPart[] {
  return candidates.filter(([applies]) => applies).map(([, part]) => part);
}

const tilesIn = ({ sets }: Reading) => sets.flatMap(({ tiles }) => tiles);
const setsOf = ({ sets }: Reading, kind: SetKind) => sets.filter((set) => set.kind === kind);
const windTile = (wind: Wind) => WIND_TILES[WINDS.indexOf(wind)];

// A kong counts as a triplet everywhere but in four kongs.
function tripletsIn(reading: Reading) {
  return [...setsOf(reading, 'triplet'), ...setsOf(reading, 'kong')];
}

function hasTriplet(reading: Reading, tile: TileId): boolean {
  return tripletsIn(reading).some(({ tiles }) => tiles[0] === tile);
}

function hasPairOf(reading: Reading, tiles: TileId[]): boolean {
  return setsOf(reading, 'pair').some((pair) => tiles.includes(pair.tiles[0]));
}

function isAllTriplets(reading: Reading): boolean {
  return tripletsIn(reading).length === 4;
}

function isDragonHand(reading: Reading, dragon: TileId, suit: string): boolean {
  const isOnlyDragonAndSuit = tilesIn(reading).every((tile) => tile === dragon || suitOf(tile) === suit);
  return isOnlyDragonAndSuit && isAllTriplets(reading) && hasTriplet(reading, dragon);
}

function isLittleFourWinds(reading: Reading): boolean {
  return WIND_TILES.filter((wind) => hasTriplet(reading, wind)).length === 3 && hasPairOf(reading, WIND_TILES);
}

function amountOf(reading: Reading, tile: TileId): string {
  return AMOUNTS[countOf(tilesInPlay(tilesIn(reading)), tile)];
}
