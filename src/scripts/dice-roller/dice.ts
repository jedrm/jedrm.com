import { randomShare } from '../random.ts';

export const KINDS = [6, 8, 10, 12, 20] as const;
export type Sides = (typeof KINDS)[number];

export interface Die {
  sides: Sides;
  value: number;
}

export type Counts = Readonly<Record<Sides, number>>;

export const MOST_DICE = 5;
export const NO_DICE: Counts = { 6: 0, 8: 0, 10: 0, 12: 0, 20: 0 };

export function diceOf(counts: Counts): Sides[] {
  return KINDS.flatMap((sides) => Array<Sides>(counts[sides]).fill(sides));
}

export function changeCount(counts: Counts, sides: Sides, step: number): Counts {
  const changed = { ...counts, [sides]: counts[sides] + step };
  return changed[sides] < 0 || diceOf(changed).length > MOST_DICE ? counts : changed;
}

export function rollDie(sides: Sides): number {
  return 1 + Math.floor(randomShare() * sides);
}

export function totalOf(dice: Die[]): number {
  return dice.reduce((total, { value }) => total + value, 0);
}

// One text for each kind of die, such as "6 sides: 5, 4".
export function describe(dice: Die[]): string[] {
  const valuesOf = (kind: Sides) => dice.filter(({ sides }) => sides === kind).map(({ value }) => value);
  return KINDS.filter((kind) => valuesOf(kind).length > 0).map((kind) => `${kind} sides: ${valuesOf(kind).join(', ')}`);
}
