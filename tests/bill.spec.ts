import { expect, test } from '@playwright/test';
import {
  addPeople,
  createBill,
  divide,
  explain,
  formatMoney,
  parseCents,
  removePerson,
  setPeopleCount,
  settle,
  summarize,
  type Bill,
} from '../src/scripts/bill-splitter/bill.ts';

const dinner = (): Bill => {
  const [jed, ana, sam] = ['Jed', 'Ana', 'Sam'].map((name) => ({ name }));
  return {
    total: '90.21',
    people: [jed, ana, sam],
    items: [
      { name: 'Ramen', price: '17.50', sharers: new Set([jed]) },
      { name: 'Katsu curry', price: '19.00', sharers: new Set([ana]) },
      { name: 'Gyoza', price: '9.50', sharers: new Set() },
      { name: 'Udon', price: '24.00', sharers: new Set([sam]) },
    ],
  };
};
const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

test('splits the known dinner', () => {
  expect(settle(dinner())).toEqual({ typedTotal: 9021, ordered: 7000, total: 9021, shares: [2664, 2857, 3500] });
});

for (const [typed, cents] of [
  ['90.21', 9021], ['$1,234.50', 123450], ['1,234', 123400], ['12,50', 1250], ['1.234,50', 123450],
  ['.5', 50], [' 7 ', 700], ['19.99', 1999], ['', 0], ['abc', 0], ['-5', 0],
  ['12,50 €', 1250], ['12,50.', 1250], ['1,234 ', 123400], ['9'.repeat(400), 0],
] as const) {
  const shownText = typed.length > 20 ? `${typed.length} digits` : `"${typed}"`;
  test(`reads ${shownText} as ${cents} cents`, () => expect(parseCents(typed)).toBe(cents));
}

test('writes money with commas and two decimals', () => {
  expect([0, 5, 9021, 122500].map(formatMoney)).toEqual(['$0.00', '$0.05', '$90.21', '$1,225.00']);
});

test('gives leftover cents to the largest fractions, then to whoever comes first', () => {
  expect(divide(10000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
  expect(divide(100, [1, 2, 4])).toEqual([14, 29, 57]);
  expect(divide(100, [0, 0])).toEqual([50, 50]);
});

test('shares always add up to the total', () => {
  let seed = 7;
  const next = (limit: number) => (seed = (seed * 48271) % 2147483647) % limit;
  for (let round = 0; round < 5000; round++) {
    const weights = Array.from({ length: 1 + next(99) }, () => next(3) && next(100_000_000));
    const total = next(1_000_000_000);
    const shares = divide(total, weights);
    expect(sum(shares)).toBe(total);
    expect(Math.min(...shares)).toBeGreaterThanOrEqual(0);
  }
});

test('explains what the amounts are based on', () => {
  const explained = (changes: Partial<Bill>) => explain(settle({ ...dinner(), ...changes }));
  expect(explained({})).toBe('The items add up to $70.00. The other $20.21 is tax, tip and fees, shared in proportion to what each person had.');
  expect(explained({ total: '70' })).toBe('The items add up to $70.00.');
  expect(explained({ total: '60' })).toBe('The items add up to $70.00, which is $10.00 more than the total. That’s fine if you had a discount. If not, check the prices.');
  expect(explained({ total: '' })).toBe('No total yet, so this counts only the items.');
  expect(explained({ items: [] })).toBe('Nothing priced yet, so the total is split evenly.');
  expect(explained({ total: '', items: [] })).toBe('');
});

test('a discount is shared in proportion', () => {
  expect(settle({ ...dinner(), total: '35' }).shares).toEqual([1034, 1108, 1358]);
});

test('new names fill unnamed people first, then add more', () => {
  const bill = createBill();
  addPeople(bill, ' Ana, ,Ben,Cy ');
  expect(bill.people.map(({ name }) => name)).toEqual(['Ana', 'Ben', 'Cy']);
});

test('the number of people stays between 1 and 99', () => {
  const bill = createBill();
  for (const [asked, expected] of [[250, 99], [0, 1], [12, 12]]) {
    setPeopleCount(bill, asked);
    expect(bill.people).toHaveLength(expected);
  }
  addPeople(bill, Array(120).fill('Ana').join());
  expect(bill.people).toHaveLength(99);
});

test('a removed person comes off every item', () => {
  const bill = dinner();
  bill.items[2].sharers = new Set(bill.people.slice(0, 2));
  removePerson(bill, bill.people[0]);
  expect(bill.people.map(({ name }) => name)).toEqual(['Ana', 'Sam']);
  expect([...bill.items[2].sharers]).toEqual([bill.people[0]]);
});

test('the last person cannot be removed', () => {
  const bill = createBill();
  for (const person of [...bill.people]) removePerson(bill, person);
  expect(bill.people).toHaveLength(1);
});

test('summarizes who owes what, with or without names', () => {
  const bill = dinner();
  expect(summarize(bill, settle(bill))).toBe('Total: $90.21\nJed: $26.64\nAna: $28.57\nSam: $35.00');
  const unnamed = { ...createBill(), total: '100' };
  expect(summarize(unnamed, settle(unnamed))).toBe('Total: $100.00\nPerson 1: $50.00\nPerson 2: $50.00');
});
