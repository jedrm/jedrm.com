import { expect, test } from '@playwright/test';
import {
  addPeople,
  createBill,
  divide,
  explain,
  explainLostSharers,
  formatMoney,
  parseCents,
  removePerson,
  setPeopleCount,
  settle,
  shareWithEveryone,
  summarize,
  toggleSharer,
  type Bill,
  type Item,
  type Person,
} from '../src/scripts/bill-splitter/bill.ts';

const item = (name: string, price: string, sharers: Person[] = []): Item => ({
  name,
  price,
  sharers: new Set(sharers),
  hasLostSharers: false,
});
const dinner = (): Bill => {
  const [jed, ana, sam] = ['Jed', 'Ana', 'Sam'].map((name) => ({ name }));
  return {
    total: '90.21',
    people: [jed, ana, sam],
    items: [
      item('Ramen', '17.50', [jed]),
      item('Katsu curry', '19.00', [ana]),
      item('Gyoza', '9.50'),
      item('Udon', '24.00', [sam]),
    ],
  };
};
const unnamedPeople = (count: number): Person[] => Array.from({ length: count }, () => ({ name: '' }));
const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
const randomNumbers = (seed: number) => (limit: number) => (seed = (seed * 48271) % 2147483647) % limit;

// People come in a few groups that share the same items, so many of them have identical orders.
function madeUpBills(): Bill[] {
  const next = randomNumbers(7);
  const price = (limit: number) => (next(limit) / 100).toFixed(2);
  return Array.from({ length: 1000 }, () => {
    const people = unnamedPeople(1 + next(99));
    const groups = people.map(() => next(4));
    const items = Array.from({ length: 1 + next(12) }, () => {
      const sharingGroups = [0, 1, 2, 3].filter(() => next(2));
      return item('', price(20_000), people.filter((_, position) => sharingGroups.includes(groups[position])));
    });
    return { total: price(1_000_000), people, items };
  });
}

test('splits the known dinner', () => {
  expect(settle(dinner())).toEqual({ typedTotal: 9021, ordered: 7000, total: 9021, shares: [2663, 2857, 3501] });
});

test('odd cents do not pile up over many shared items', () => {
  const items = Array.from({ length: 10 }, () => item('', '9.50'));
  expect(settle({ total: '120', people: unnamedPeople(3), items }).shares).toEqual([4000, 4000, 4000]);
});

test('a small shared item does not skew a large total', () => {
  const bill = { total: '900', people: unnamedPeople(30), items: [item('', '5')] };
  expect(settle(bill).shares).toEqual(Array(30).fill(3000));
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
  expect(divide(10000, [1n, 1n, 1n])).toEqual([3334, 3333, 3333]);
  expect(divide(100, [1n, 2n, 4n])).toEqual([14, 29, 57]);
  expect(divide(100, [0n, 0n])).toEqual([50, 50]);
});

test('shares always add up to the total', () => {
  const next = randomNumbers(7);
  for (let round = 0; round < 5000; round++) {
    const weights = Array.from({ length: 1 + next(99) }, () => BigInt(next(3) && next(100_000_000)));
    const total = next(1_000_000_000);
    const shares = divide(total, weights);
    expect(sum(shares)).toBe(total);
    expect(Math.min(...shares)).toBeGreaterThanOrEqual(0);
  }
});

test('shares of made-up bills add up to the total', () => {
  for (const bill of madeUpBills()) {
    const { total, shares } = settle(bill);
    expect(sum(shares)).toBe(total);
  }
});

test('people with identical orders never differ by more than a cent', () => {
  for (const bill of madeUpBills()) {
    const sharesByOrder = new Map<string, number[]>();
    for (const [position, share] of settle(bill).shares.entries()) {
      const order = bill.items.map(({ sharers }) => Number(sharers.has(bill.people[position]))).join('');
      sharesByOrder.set(order, [...(sharesByOrder.get(order) ?? []), share]);
    }
    for (const shares of sharesByOrder.values()) {
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
    }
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

test('lowering the number of people removes them from the end and off items others still share', () => {
  const bill = dinner();
  const [jed, ana, sam] = bill.people;
  bill.items[2].sharers = new Set([ana, sam]);
  setPeopleCount(bill, 2);
  expect(bill.people).toEqual([jed, ana]);
  expect([...bill.items[2].sharers]).toEqual([ana]);
});

test('nothing is said while everyone picked is still there', () => {
  const bill = dinner();
  bill.items[3].sharers.add(bill.people[0]);
  removePerson(bill, bill.people[2]);
  expect(explainLostSharers(bill)).toBe('');
});

test('says which items everyone shares because nobody who had them is left', () => {
  const bill = dinner();
  bill.items[0].name = '';
  setPeopleCount(bill, 1);
  removePerson(bill, bill.people[0]);
  expect(explainLostSharers(bill)).toBe('Now shared by everyone, because nobody who had it is left: Katsu curry, Udon.');
  addPeople(bill, 'Ben, Cy');
  removePerson(bill, bill.people[0]);
  expect(explainLostSharers(bill)).toBe('Now shared by everyone, because nobody who had it is left: Item 1, Katsu curry, Udon.');
});

for (const { choice, choose } of [
  { choice: 'a person', choose: (bill: Bill) => toggleSharer(bill.items[3], bill.people[0]) },
  { choice: 'everyone', choose: (bill: Bill) => shareWithEveryone(bill.items[3]) },
]) {
  test(`choosing ${choice} for an item that lost its sharers settles it`, () => {
    const bill = dinner();
    removePerson(bill, bill.people[2]);
    choose(bill);
    expect(explainLostSharers(bill)).toBe('');
  });
}

test('the last person cannot be removed', () => {
  const bill = createBill();
  for (const person of [...bill.people]) removePerson(bill, person);
  expect(bill.people).toHaveLength(1);
});

test('summarizes who owes what, with or without names', () => {
  const bill = dinner();
  expect(summarize(bill, settle(bill))).toBe('Total: $90.21\nJed: $26.63\nAna: $28.57\nSam: $35.01');
  const unnamed = { ...createBill(), total: '100' };
  expect(summarize(unnamed, settle(unnamed))).toBe('Total: $100.00\nPerson 1: $50.00\nPerson 2: $50.00');
});
