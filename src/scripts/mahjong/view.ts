import { countOf, foursOf, hasAllFlowers, isFlowerWin, readHand, tilesInPlay, tilesNeeded, type TileSet } from './hand.ts';
import { DEALER, type Part, type RareWin, type Score, type Win } from './score.ts';
import { tileSvg } from './tile-art.ts';
import { isBonus, sortTiles, TILE_GROUPS, tileName, type TileId } from './tiles.ts';

export function tileGroupsHtml(): string {
  return TILE_GROUPS.map(
    ({ name, tiles }) => `<div role="group" aria-label="${name}">
      <h2 class="label">${name}</h2>
      <div class="tiles">${tiles.map((tile) => `<button type="button" data-tile="${tile}">${tileSvg(tile)}<span class="count" aria-hidden="true"></span></button>`).join('')}</div>
    </div>`,
  ).join('');
}

export function tileLabel(tile: TileId, count: number): string {
  return count === 0 ? tileName(tile) : `${tileName(tile)}, ${count} in your hand`;
}

export function handStatus(hand: TileId[]): string {
  if (readHand(hand).length > 0) return 'A winning hand';
  if (isFlowerWin(hand)) return hasAllFlowers(hand) ? 'All eight flowers win' : 'Seven flowers win';
  const count = tilesInPlay(hand).length;
  const needed = tilesNeeded(hand);
  return count < needed ? `${count} of ${needed} tiles` : 'Not a winning hand yet';
}

export function handHtml(hand: TileId[]): string {
  const kongs = kongsIn(hand);
  const others = sortTiles(hand.filter((tile) => !kongs.includes(tile)));
  return kongs.map(kongHtml).join('') + others.map(removeButtonHtml).join('');
}

// Until the hand wins, any four of the same tile look like a kong.
function kongsIn(hand: TileId[]): TileId[] {
  const [reading] = readHand(hand);
  if (!reading) return foursOf(hand);
  return reading.sets.filter(({ kind }) => kind === 'kong').map(({ tiles }) => tiles[0]);
}

function kongHtml(tile: TileId): string {
  return `<div class="kong" role="group" aria-label="Kong">${removeButtonHtml(tile).repeat(4)}<span aria-hidden="true">Kong</span></div>`;
}

function removeButtonHtml(tile: TileId): string {
  return `<button type="button" data-tile="${tile}" aria-label="Remove ${tileName(tile)}">${tileSvg(tile)}</button>`;
}

export function setsHtml(hand: TileId[]): string {
  const bonusTiles = sortTiles(hand.filter(isBonus));
  const [reading] = readHand(hand);
  const sets = reading?.sets.map(({ tiles }: TileSet) => tiles) ?? [];
  return [...sets, bonusTiles]
    .filter((tiles) => tiles.length > 0)
    .map((tiles) => `<li role="img" aria-label="${spokenTiles(tiles)}">${tiles.map(tileSvg).join('')}</li>`)
    .join('');
}

export function spokenTiles(tiles: TileId[]): string {
  return [...new Set(tiles)]
    .map((tile) => (countOf(tiles, tile) > 1 ? `${countOf(tiles, tile)} ${tileName(tile)}` : tileName(tile)))
    .join(', ');
}

export function rareWinsHtml(possible: RareWin[], win: Win): string {
  const labels: Record<RareWin, string> = {
    lastTile: 'It was the last tile of the game',
    afterKong: 'I drew it right after a kong',
    robbedKong: 'I took it from someone adding to their kong',
    finishedPair: 'It finished my pair, and I drew all four triplets myself',
    firstTurn: win.seat === DEALER ? 'I was the dealer, and won with my starting tiles' : 'I won on the dealer’s first discard',
  };
  return possible
    .map((rareWin) => {
      const checked = win.rareWins.has(rareWin) ? 'checked' : '';
      return `<label><input type="checkbox" value="${rareWin}" autocomplete="off" ${checked}>${labels[rareWin]}</label>`;
    })
    .join('');
}

export function partsHtml(parts: Part[]): string {
  return parts
    .map(({ name, faan, reason }) => `<li><span>${name}<small>${reason}</small></span><strong>${faan}</strong></li>`)
    .join('');
}

export function capExplanation({ total, isCapped }: Score): string {
  return isCapped ? `${total} is the most a hand can score.` : '';
}
