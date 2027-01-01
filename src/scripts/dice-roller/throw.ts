import { randomShare } from '../random.ts';
import type { Die } from './dice.ts';
import { drawDie, drawLandedDie, type PlacedDie } from './drawing.ts';
import { combine, leaningRotation, rotationAround, unit } from './solids.ts';

// The tray's drawing is 360 wide and 300 high. Each row is for one more die.
export const TRAY = { width: 360, height: 300 };
const SIZES = [0, 82, 66, 57, 53, 50];
const SPOTS = [
  [],
  [[180, 150]],
  [[103, 150], [257, 150]],
  [[92, 92], [268, 92], [180, 210]],
  [[95, 82], [265, 82], [95, 218], [265, 218]],
  [[72, 76], [288, 76], [180, 150], [72, 224], [288, 224]],
];

const THROW_MILLISECONDS = 1500;
const MOST_TILT = 0.45;

interface ThrownDie extends PlacedDie {
  from: { x: number; y: number };
  // How far it turns on the way, in radians.
  turning: number;
  // The share of the throw after which it lies still.
  stopsAt: number;
}

// Dice in a neat order, showing what the values say.
export function drawWaitingDice(dice: Die[]): string {
  return dice
    .map((die, position) => {
      const [x, y] = SPOTS[dice.length][position];
      const placed = { ...die, x, y, size: SIZES[dice.length], rotation: leaningRotation(die, 0) };
      return shadow(placed, 0) + drawDie(placed);
    })
    .join('');
}

// Hands over each new drawing, and ends with the dice at rest.
export function throwDice(dice: Die[], show: (drawing: string) => void): Promise<void> {
  const thrown = aim(dice);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show(drawThrow(thrown, 1));
    return Promise.resolve();
  }
  const began = performance.now();
  return new Promise((resolve) => {
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, now - began) / THROW_MILLISECONDS);
      show(drawThrow(thrown, progress));
      if (progress === 1) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// Each die gets a random spot, and comes in from below the tray.
function aim(dice: Die[]): ThrownDie[] {
  const spots = shuffle(SPOTS[dice.length]);
  const size = SIZES[dice.length];
  const loose = dice.length === 1 ? 20 : 9;
  return dice.map((die, position) => ({
    ...die,
    size,
    x: spots[position][0] + between(-loose, loose),
    y: spots[position][1] + between(-loose, loose),
    rotation: leaningRotation(die, between(-MOST_TILT, MOST_TILT)),
    from: { x: TRAY.width / 2 + (position - (dice.length - 1) / 2) * 46, y: TRAY.height + size * 1.1 + (position % 2) * 30 },
    turning: between(9, 13),
    stopsAt: 1 - position * 0.06,
  }));
}

function drawThrow(dice: ThrownDie[], progress: number): string {
  const moments = dice.map((die) => momentOf(die, Math.min(1, progress / die.stopsAt)));
  // Shadows go first, so none falls on another die.
  return [...moments.map(({ shadow }) => shadow), ...moments.map(({ die }) => die)].join('');
}

function momentOf(die: ThrownDie, progress: number): { shadow: string; die: string } {
  if (progress === 1) return { shadow: shadow(die, 0), die: drawLandedDie(die) };
  const covered = 1 - (1 - progress) ** 3;
  const height = (1 - progress) ** 1.5 * Math.abs(Math.cos(progress * Math.PI * 3.5));
  const [alongX, alongY] = [die.x - die.from.x, die.y - die.from.y];
  const ground = { ...die, x: die.from.x + alongX * covered, y: die.from.y + alongY * covered };
  // Around the line across its path, so it rolls the way it moves.
  const roll = rotationAround(unit([alongY, alongX, 0]), -(1 - covered) * die.turning);
  const inAir = { ...ground, y: ground.y - height * 34, size: die.size * (1 + height * 0.22), rotation: combine(roll, die.rotation) };
  return { shadow: shadow(ground, height), die: drawDie(inAir) };
}

// The higher the die, the fainter and further away.
function shadow({ x, y, size }: PlacedDie, height: number): string {
  const [centerX, centerY] = [x + 5 + height * 14, y + size * 0.3 + height * 26];
  return `<ellipse cx="${centerX.toFixed(1)}" cy="${centerY.toFixed(1)}" rx="${size * 0.95}" ry="${size * 0.82}" fill="#1b1f27" opacity="${(0.55 - height * 0.3).toFixed(2)}"/>`;
}

function between(low: number, high: number): number {
  return low + randomShare() * (high - low);
}

function shuffle<Item>(items: Item[]): Item[] {
  return items
    .map((item) => ({ item, order: randomShare() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item);
}
