import type { Reading, TileSet } from './hand.ts';
import { FAAN_TO_WIN, MOST_FAAN, type Score } from './score.ts';
import { numberOf, SUIT_NAMES, suitOf, tileName } from './tiles.ts';

const ADDRESS = 'https://jedrm.com/apps/mahjong/';

export const CAP_EXPLANATION = `${MOST_FAAN} is the most a hand can score.`;

export function summarize({ total, parts, reading, isCapped }: Score): string {
  const breakdown = parts.map(({ name, faan }) => `${name}: ${faan}`);
  if (isCapped) breakdown.push(CAP_EXPLANATION);
  return [announce(total), describe(reading), '', ...breakdown, '', ADDRESS].join('\n');
}

function announce(total: number): string {
  return total >= FAAN_TO_WIN
    ? `I won a mahjong hand with ${total} faan!`
    : `My mahjong hand scored ${total} faan (${FAAN_TO_WIN} needed to win)`;
}

function describe({ shape, sets }: Reading): string {
  return shape === 'orphans' ? describeOrphans(sets[0]) : sets.map(describeSet).join(', ');
}

function describeOrphans({ tiles }: TileSet): string {
  const second = tiles.find((tile, position) => tiles.indexOf(tile) !== position)!;
  return `Every 1, 9, wind and dragon, plus a second ${tileName(second)}`;
}

function describeSet({ kind, tiles }: TileSet): string {
  if (kind === 'chow') return `${SUIT_NAMES[suitOf(tiles[0])]} ${tiles.map(numberOf).join('-')}`;
  return `${tileName(tiles[0])} ×${tiles.length}${kind === 'kong' ? ' (kong)' : ''}`;
}
