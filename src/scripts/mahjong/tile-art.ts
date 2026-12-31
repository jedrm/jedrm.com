import { GLYPHS } from './glyphs.ts';
import { isBonus, numberOf, SEASON_TILES, seatNumber, suitOf, type TileId } from './tiles.ts';

// Each tile is 30 wide and 40 tall, and its face ends at 36.
type Spot = [x: number, y: number, turn?: number];

const INK = '#2e3440';
const RED = '#bf616a';
const GREEN = '#4f7a4a';
const LIGHT_GREEN = '#7fa36a';
const BLUE = '#5e81ac';
const ORANGE = '#d08770';
const GOLD = '#ebcb8b';
const PURPLE = '#b48ead';
const DARK_PURPLE = '#8f5f88';

const GLYPH_UNITS = 100;
const NUMERALS = '一二三四五六七八九';
const HONOR_GLYPHS: Record<TileId, { glyph: string; color: string }> = {
  hE: { glyph: '東', color: INK },
  hS: { glyph: '南', color: INK },
  hW: { glyph: '西', color: INK },
  hN: { glyph: '北', color: INK },
  hR: { glyph: '中', color: RED },
  hG: { glyph: '發', color: GREEN },
};

const TWO: Spot[] = [[15, 10], [15, 26]];
const FOUR: Spot[] = [[9, 10], [21, 10], [9, 26], [21, 26]];
const FIVE: Spot[] = [[8, 9], [22, 9], [15, 18], [8, 27], [22, 27]];
const NINE: Spot[] = [[7, 8], [15, 8], [23, 8], [7, 18], [15, 18], [23, 18], [7, 28], [15, 28], [23, 28]];
const DOT_SPOTS: Record<number, Spot[]> = {
  2: TWO,
  3: [[7.5, 8], [15, 18], [22.5, 28]],
  4: FOUR,
  5: FIVE,
  6: [[9, 8], [21, 8], [9, 18], [21, 18], [9, 28], [21, 28]],
  7: [[7, 6], [15, 9], [23, 12], [9, 21], [21, 21], [9, 30], [21, 30]],
  8: [[9, 6], [21, 6], [9, 14], [21, 14], [9, 22], [21, 22], [9, 30], [21, 30]],
  9: NINE,
};
const STICK_SPOTS: Record<number, Spot[]> = {
  2: TWO,
  3: [[15, 10], [9, 26], [21, 26]],
  4: FOUR,
  5: FIVE,
  6: [[7, 10], [15, 10], [23, 10], [7, 26], [15, 26], [23, 26]],
  7: [[15, 7], [7, 18], [15, 18], [23, 18], [7, 29], [15, 29], [23, 29]],
  8: [[6, 10], [12, 10, 28], [18, 10, -28], [24, 10], [6, 26], [12, 26, -28], [18, 26, 28], [24, 26]],
  9: NINE,
};
// One letter for each spot: r is red, g is green and b is blue.
const COLORS: Record<string, string> = { r: RED, g: GREEN, b: BLUE };
const DOT_COLORS: Record<number, string> = {
  2: 'bb', 3: 'brb', 4: 'bbbb', 5: 'bbrbb', 6: 'ggrrrr', 7: 'gggrrrr', 8: 'bbbbbbbb', 9: 'bbbrrrbbb',
};
const STICK_COLORS: Record<number, string> = {
  2: 'gg', 3: 'ggg', 4: 'gggg', 5: 'ggrgg', 6: 'gggggg', 7: 'rgggggg', 8: 'gggggggg', 9: 'grggrggrg',
};

export const BLANK_TILE =
  '<rect width="30" height="40" rx="3.5" fill="#7fa68c"/><rect width="30" height="37" rx="3.5" fill="#d8dee9"/><rect x=".5" y=".5" width="29" height="35" rx="3" fill="#fffefa"/>';
const ONE_DOT = `<circle cx="15" cy="18" r="10" fill="${GREEN}"/><circle cx="15" cy="18" r="7" fill="#fff"/><circle cx="15" cy="18" r="5" fill="${RED}"/>`;
const BIRD = `<path d="M9 30c3-3 3-6 2-10-1-6 3-11 8-11 2 0 3 1 4 3l3 1-3 1c0 6-3 8-5 11-1 2-1 4 0 6" fill="${GREEN}"/><path d="M11 21c-4 0-6 3-6 8 3 0 6-2 7-5z" fill="${BLUE}"/><circle cx="20" cy="12" r="1.2" fill="#fff"/><path d="M14 30v4M17 30v4" stroke="${RED}" stroke-width="1.5"/>`;
const WHITE_DRAGON = `<g fill="none" stroke="${BLUE}"><rect x="5.5" y="5.5" width="19" height="26" rx="1.5" stroke-width="2.4"/><rect x="9" y="9" width="12" height="19"/></g>`;

// Centered on 0, 0 and about 22 across.
const BONUS_ART: Record<TileId, { glyph: string; picture: string }> = {
  f1: {
    glyph: '梅',
    picture: `${around(5, `<circle cy="-5.8" r="4.7" fill="${RED}"/>`)}<circle r="3.6" fill="${GOLD}"/>`,
  },
  f2: {
    glyph: '蘭',
    picture: `<path d="M0 11C-2 5-7 3-11 5c4 0 7 2 9 6zM0 11C2 5 7 3 11 5c-4 0-7 2-9 6z" fill="${GREEN}"/><path d="M0 11V0" stroke="${GREEN}" stroke-width="1.6"/><g transform="translate(0-3)">${around(5, `<path d="M0 0C-4.4-3-3.4-7 0-9 3.4-7 4.4-3 0 0z" fill="${PURPLE}"/>`)}<path d="M-2.6 0h5.2L0 5z" fill="${DARK_PURPLE}"/><circle r="1.7" fill="${GOLD}"/></g>`,
  },
  f3: {
    glyph: '菊',
    picture: `${around(12, `<ellipse cy="-7" rx="2" ry="4.2" fill="${ORANGE}"/>`)}${around(8, `<ellipse cy="-3.6" rx="1.6" ry="2.8" fill="${GOLD}"/>`)}<circle r="1.8" fill="${ORANGE}"/>`,
  },
  f4: {
    glyph: '竹',
    picture: `<path d="M-4-11h4v6.4h-4zM-4-3.8h4v7h-4zM-4 4h4v7h-4z" fill="${GREEN}"/><path d="M0-4C3-9 7-10 11-9 9-5 5-3 0-4zM0 3.6C4 0 8 0 11 2 8 5 4 6 0 3.6zM-4-4C-7-8-9-8-11-7c1 3 4 4 7 3zM-4 3.6C-7 1-9 1-11 3c2 2 5 2 7 .6z" fill="${LIGHT_GREEN}"/>`,
  },
  f5: {
    glyph: '春',
    picture: `<path d="M0 10V-1" stroke="${GREEN}" stroke-width="2.2" stroke-linecap="round"/><path d="M0 0C-1-7-6-9-11-8-10-2-6 1 0 0z" fill="${LIGHT_GREEN}"/><path d="M0-1C0-8 5-11 11-10 11-4 6 0 0-1z" fill="${GREEN}"/><path d="M-9 11q9-5 18 0z" fill="${ORANGE}"/>`,
  },
  f6: {
    glyph: '夏',
    picture: `${around(8, `<rect x="-1.1" y="-11" width="2.2" height="4" rx="1.1" fill="${ORANGE}"/>`)}<circle r="5.8" fill="${GOLD}" stroke="${ORANGE}" stroke-width="1.2"/>`,
  },
  f7: {
    glyph: '秋',
    picture: `<path d="M0-10 2-6 4.6-7.6 4-2.6 6.6-4.6 7.4-3 10-3.2 8.6 0 10 1.2 4.6 5 5 6.8.7 6.2.7 10.5-.7 10.5-.7 6.2-5 6.8-4.6 5-10 1.2-8.6 0-10-3.2-7.4-3-6.6-4.6-4-2.6-4.6-7.6-2-6z" fill="${ORANGE}"/><path d="M0 9V-5M0 3 5-1M0 3-5-1" stroke="${RED}" stroke-width=".9" fill="none"/>`,
  },
  f8: {
    glyph: '冬',
    picture: `<g stroke="${BLUE}" stroke-width="1.7" stroke-linecap="round" fill="none">${around(6, '<path d="M0 0V-10M0-6.2-2.8-8.8M0-6.2 2.8-8.8"/>')}</g>`,
  },
};

export function tileSvg(tile: TileId): string {
  return `<svg class="tile" viewBox="0 0 30 40" aria-hidden="true">${tileShapes(tile)}</svg>`;
}

export function tileShapes(tile: TileId): string {
  return BLANK_TILE + faceOf(tile);
}

export function faceOf(tile: TileId): string {
  const number = numberOf(tile);
  if (isBonus(tile)) return bonusFace(tile);
  if (suitOf(tile) === 'd') return number === 1 ? ONE_DOT : dots(number);
  if (suitOf(tile) === 'b') return number === 1 ? BIRD : sticks(number);
  if (suitOf(tile) === 'c') return characterFace(number);
  return tile === 'hB' ? WHITE_DRAGON : honorFace(tile);
}

function dots(number: number): string {
  const radius = number < 4 ? 5 : number < 7 ? 4.4 : 3.5;
  return DOT_SPOTS[number]
    .map(([x, y], position) => {
      const color = COLORS[DOT_COLORS[number][position]];
      return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${radius * 0.35}" fill="#fff"/>`;
    })
    .join('');
}

function sticks(number: number): string {
  const height = number === 7 || number === 9 ? 8 : 12;
  return STICK_SPOTS[number]
    .map(([x, y, turn = 0], position) => {
      const color = COLORS[STICK_COLORS[number][position]];
      return `<g transform="translate(${x} ${y}) rotate(${turn})" fill="${color}"><rect x="-1.7" y="${-height / 2}" width="3.4" height="${height}" rx="1.5"/><rect x="-2.4" y="-.8" width="4.8" height="1.6" rx=".8"/></g>`;
    })
    .join('');
}

function characterFace(number: number): string {
  return drawGlyph(NUMERALS[number - 1], 16.5, 17, 14, INK) + drawGlyph('萬', 15, 32.5, 15, RED) + cornerText(String(number));
}

function honorFace(tile: TileId): string {
  const { glyph, color } = HONOR_GLYPHS[tile];
  const isWind = color === INK;
  return isWind ? drawGlyph(glyph, 15, 29, 19, color) + cornerText(tile[1]) : drawGlyph(glyph, 15, 26.5, 22, color);
}

// Like Hong Kong sets: flowers have a blue number on the left, and seasons a red one on the right.
function bonusFace(tile: TileId): string {
  const { glyph, picture } = BONUS_ART[tile];
  const { numberX, anchor, glyphX, color } = SEASON_TILES.includes(tile)
    ? { numberX: 27, anchor: 'end', glyphX: 7.8, color: RED }
    : { numberX: 3, anchor: 'start', glyphX: 22.2, color: BLUE };
  return `<g transform="translate(15 24) scale(.82)">${picture}</g>${drawGlyph(glyph, glyphX, 11.5, 10, color)}<text x="${numberX}" y="10.5" text-anchor="${anchor}" font-size="10" font-family="system-ui,sans-serif" font-weight="700" fill="${color}">${seatNumber(tile)}</text>`;
}

function drawGlyph(glyph: string, centerX: number, baselineY: number, size: number, color: string): string {
  return `<path transform="translate(${centerX} ${baselineY}) scale(${size / GLYPH_UNITS})" fill="${color}" d="${GLYPHS[glyph]}"/>`;
}

function cornerText(text: string): string {
  return `<text x="3" y="8.5" font-size="7.5" font-family="system-ui,sans-serif" font-weight="600" fill="${INK}">${text}</text>`;
}

function around(times: number, shape: string): string {
  return Array.from({ length: times }, (_, turn) => `<g transform="rotate(${(360 / times) * turn})">${shape}</g>`).join('');
}
