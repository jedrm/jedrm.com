import { expect, test } from '@playwright/test';
import { changeWeight, createChoice, formatShare, insertNames, linesOf, MOST_CHOICES, MOST_WEIGHT, type Choice } from '../src/scripts/choice-spinner/choices.ts';
import { pickSlice, sliceAt, slicesOf, type Slice } from '../src/scripts/choice-spinner/slices.ts';

const choice = (name: string, weight = 1): Choice => ({ ...createChoice(name), weight });
const namesOf = (choices: Choice[]) => choices.map(({ name }) => name);
const numbered = (count: number) => Array.from({ length: count }, (_, position) => `Choice ${position + 1}`);

test('splits pasted text into lines', () => {
  expect(linesOf('  Ramen \r\n\n Fish, chips\nTacos x3\n')).toEqual(['Ramen', 'Fish, chips', 'Tacos x3']);
});

test('a pasted list replaces an empty line and keeps its place', () => {
  const choices = [choice('Pizza'), choice(''), choice('Soup')];
  expect(namesOf(insertNames(choices, 1, ['Ramen', 'Tacos']))).toEqual(['Pizza', 'Ramen', 'Tacos', 'Soup']);
});

test('a pasted list goes after a line with a name', () => {
  const choices = [choice('Pizza'), choice('Soup')];
  expect(namesOf(insertNames(choices, 0, ['Ramen']))).toEqual(['Pizza', 'Ramen', 'Soup']);
});

test('a pasted list never pushes out what was already there', () => {
  const choices = [choice('First'), ...numbered(MOST_CHOICES - 2).map((name) => choice(name))];
  const names = namesOf(insertNames(choices, 0, ['Fits', 'Too many']));
  expect(names).toHaveLength(MOST_CHOICES);
  expect(names.slice(0, 2)).toEqual(['First', 'Fits']);
  expect(names.at(-1)).toBe(`Choice ${MOST_CHOICES - 2}`);
});

test('empty lines make way for a full pasted list', () => {
  const names = numbered(MOST_CHOICES);
  expect(namesOf(insertNames([choice(''), choice('')], 0, names))).toEqual(names);
});

test('keeps chances between 1 and the most', () => {
  const choices = [choice('Ramen', MOST_WEIGHT), choice('Tacos')];
  const weightsAfter = (position: number, step: number) => changeWeight(choices, choices[position].id, step).map(({ weight }) => weight);
  expect(weightsAfter(0, 1)).toEqual([MOST_WEIGHT, 1]);
  expect(weightsAfter(0, -1)).toEqual([MOST_WEIGHT - 1, 1]);
  expect(weightsAfter(1, -1)).toEqual([MOST_WEIGHT, 1]);
});

test('gives each choice its share', () => {
  const slices = slicesOf([choice('Ramen', 3), choice('Tacos')]);
  expect(slices.map(({ start, end }) => [start, end])).toEqual([[0, 0.75], [0.75, 1]]);
  expect(sliceAt(slices, 0.74).choice.name).toBe('Ramen');
  expect(sliceAt(slices, 0.75).choice.name).toBe('Tacos');
  expect(sliceAt(slices, 0.9999999999).choice.name).toBe('Tacos');
});

test('neighbors never share a color, also where the reel repeats', () => {
  for (let count = 2; count <= MOST_CHOICES; count++) {
    const colors = slicesOf(numbered(count).map((name) => choice(name))).map(({ color }) => color);
    colors.forEach((color, position) => expect(color, `${count} choices`).not.toBe(colors.at(position - 1)));
  }
});

test('picks as often as the chances say', () => {
  const slices = slicesOf([choice('Ramen', 7), choice('Tacos', 2), choice('Pizza')]);
  const draws = 100_000;
  const counts = new Map<Slice, number>();
  for (let draw = 0; draw < draws; draw++) {
    const slice = pickSlice(slices);
    counts.set(slice, (counts.get(slice) ?? 0) + 1);
  }
  // Chance alone goes this far off less than once in a billion runs.
  for (const slice of slices) expect(Math.abs(counts.get(slice)! / draws - (slice.end - slice.start))).toBeLessThan(0.01);
});

for (const [share, text] of [[1, '100%'], [3 / 7, '43%'], [0.1, '10%'], [0.0714, '7.1%'], [0.01, '1%'], [1 / 991, '0.1%']] as const) {
  test(`writes ${share} as ${text}`, () => expect(formatShare(share)).toBe(text));
}
