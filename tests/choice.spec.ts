import { expect, test } from '@playwright/test';
import { idsToPickFrom, pickId, toggleGeneration } from '../src/scripts/random-pokemon/choice.ts';
import type { Generation } from '../src/scripts/random-pokemon/pokeapi.ts';

const generations: Generation[] = [
  { number: 1, region: 'Kanto', pokemonIds: [1, 2, 3] },
  { number: 2, region: 'Johto', pokemonIds: [4, 5] },
  { number: 3, region: 'Hoenn', pokemonIds: [6] },
];

test('turns generations on and off', () => {
  expect(toggleGeneration(new Set(), 2, 3)).toEqual(new Set([2]));
  expect(toggleGeneration(new Set([2]), 1, 3)).toEqual(new Set([1, 2]));
  expect(toggleGeneration(new Set([1, 2]), 1, 3)).toEqual(new Set([2]));
});

test('goes back to all when the last is turned off or all are turned on', () => {
  expect(toggleGeneration(new Set([2]), 2, 3)).toEqual(new Set());
  expect(toggleGeneration(new Set([1, 2]), 3, 3)).toEqual(new Set());
});

test('picks only from the chosen generations', () => {
  expect(idsToPickFrom(generations, new Set([1, 3]))).toEqual([1, 2, 3, 6]);
  expect(idsToPickFrom(generations, new Set())).toEqual([1, 2, 3, 4, 5, 6]);
});

test('gives every Pokémon but the previous one the same chance', () => {
  const picks = [0, 0.25, 0.5, 0.75].map((chance) => pickId([1, 2, 3, 4, 5], 3, () => chance));
  expect(picks).toEqual([1, 2, 4, 5]);
});

test('repeats a Pokémon only if it is the only one', () => {
  expect(pickId([6], 6)).toBe(6);
});
