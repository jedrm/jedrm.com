import { expect, test } from '@playwright/test';
import { changeCount, describe as describeDice, diceOf, KINDS, MOST_DICE, NO_DICE, rollDie, totalOf } from '../src/scripts/dice-roller/dice.ts';
import { dot, facesOf, leaningRotation, rotate, type Face } from '../src/scripts/dice-roller/solids.ts';

const two = { ...NO_DICE, 6: 2 };
const isOpposite = (face: Face, other: Face) => dot(face.normal, other.normal) < -0.999;

test('adds and removes dice', () => {
  expect(changeCount(two, 20, 1)).toEqual({ ...NO_DICE, 6: 2, 20: 1 });
  expect(changeCount(two, 6, -1)).toEqual({ ...NO_DICE, 6: 1 });
});

test('never goes below none or above the most', () => {
  expect(changeCount(NO_DICE, 8, -1)).toEqual(NO_DICE);
  const full = { ...NO_DICE, 6: MOST_DICE };
  expect(changeCount(full, 20, 1)).toEqual(full);
});

test('lists the dice from fewest to most sides', () => {
  expect(diceOf({ ...NO_DICE, 20: 1, 6: 2, 10: 1 })).toEqual([6, 6, 10, 20]);
});

test('adds up a roll and says what each die rolled', () => {
  const dice = [{ sides: 6, value: 5 }, { sides: 6, value: 4 }, { sides: 20, value: 10 }] as const;
  expect(totalOf([...dice])).toBe(19);
  expect(describeDice([...dice])).toEqual(['6 sides: 5, 4', '20 sides: 10']);
});

for (const sides of KINDS) {
  test.describe(`a die with ${sides} sides`, () => {
    test('rolls every number equally often', () => {
      const draws = 120_000;
      const counts = new Map<number, number>();
      for (let draw = 0; draw < draws; draw++) {
        const value = rollDie(sides);
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      expect([...counts.keys()].toSorted((a, b) => a - b)).toEqual(Array.from({ length: sides }, (_, index) => index + 1));
      // Chance alone goes this far off less than once in a billion runs.
      for (const count of counts.values()) expect(Math.abs(count / draws - 1 / sides)).toBeLessThan(0.008);
    });

    test('has every number once, with opposite sides adding up as on real dice', () => {
      const faces = facesOf(sides);
      expect(faces.map(({ value }) => value).toSorted((a, b) => a - b)).toEqual(Array.from({ length: sides }, (_, index) => index + 1));
      for (const face of faces) expect(face.value + faces.find((other) => isOpposite(face, other))!.value).toBe(sides + 1);
    });

    test('rests with its number facing up and readable', () => {
      for (const { value } of facesOf(sides)) {
        for (const tilt of [-0.45, 0, 0.45]) {
          const rotation = leaningRotation({ sides, value }, tilt);
          const byHeight = facesOf(sides).toSorted((a, b) => rotate(rotation, b.normal)[2] - rotate(rotation, a.normal)[2]);
          expect(byHeight[0].value).toBe(value);
          expect(rotate(rotation, byHeight[0].up)[1]).toBeGreaterThan(0.8);
        }
      }
    });
  });
}
