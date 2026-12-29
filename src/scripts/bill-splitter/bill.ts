export interface Person {
  name: string; // '' until named
}

export interface Item {
  name: string;
  price: string; // as typed
  sharers: Set<Person>; // none means everyone
}

export interface Bill {
  total: string; // as typed
  people: Person[];
  items: Item[];
}

// All amounts are in cents, so that nothing is lost to rounding.
export interface Settlement {
  typedTotal: number;
  ordered: number;
  total: number;
  shares: number[]; // in the order of the bill's people
}

export const MAX_PEOPLE = 99;

export function createBill(): Bill {
  return { total: '', people: [{ name: '' }, { name: '' }], items: [] };
}

export function parseCents(text: string): number {
  if (text.includes('-')) return 0;
  const cents = Math.round(Number(withDecimalPoint(text).replace(/[^\d.]/g, '')) * 100);
  return Number.isSafeInteger(cents) ? cents : 0;
}

function withDecimalPoint(text: string): string {
  const upToLastDigit = text.replace(/\D+$/, '');
  const endsInDecimalComma = /,\d{1,2}$/.test(upToLastDigit);
  return endsInDecimalComma ? upToLastDigit.replaceAll('.', '').replace(/,(?=\d{1,2}$)/, '.') : upToLastDigit;
}

export function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export function divide(total: number, weights: number[]): number[] {
  const usedWeights = weights.some((weight) => weight > 0) ? weights : weights.map(() => 1);
  // BigInt, because total × weight can pass the largest safe integer.
  const weightSum = usedWeights.reduce((accumulated, weight) => accumulated + BigInt(weight), 0n);
  const products = usedWeights.map((weight) => BigInt(total) * BigInt(weight));
  const shares = products.map((product) => Number(product / weightSum));
  const remainders = products.map((product) => product % weightSum);
  const leftoverCents = total - shares.reduce((accumulated, share) => accumulated + share, 0);
  for (const index of indexesByLargest(remainders).slice(0, leftoverCents)) shares[index] += 1;
  return shares;
}

// Sorting is stable, so equal values keep the earlier index first.
function indexesByLargest(values: bigint[]): number[] {
  return [...values.keys()].sort((first, second) => Number(values[second] - values[first]));
}

export function displayName(bill: Bill, person: Person): string {
  return person.name || `Person ${bill.people.indexOf(person) + 1}`;
}

export function setPeopleCount(bill: Bill, count: number): void {
  const clampedCount = Math.min(Math.max(count, 1), MAX_PEOPLE);
  while (bill.people.length < clampedCount) bill.people.push({ name: '' });
  while (bill.people.length > clampedCount) removePerson(bill, bill.people[bill.people.length - 1]);
}

export function addPeople(bill: Bill, names: string): void {
  for (const name of names.split(',').map((part) => part.trim()).filter(Boolean)) addPerson(bill, name);
}

function addPerson(bill: Bill, name: string): void {
  const unnamed = bill.people.find((person) => !person.name);
  if (unnamed) unnamed.name = name;
  else if (bill.people.length < MAX_PEOPLE) bill.people.push({ name });
}

export function removePerson(bill: Bill, person: Person): void {
  if (bill.people.length === 1) return;
  bill.people = bill.people.filter((other) => other !== person);
  for (const item of bill.items) item.sharers.delete(person);
}

export function settle(bill: Bill): Settlement {
  const orderedByPerson = amountsOrdered(bill);
  const typedTotal = parseCents(bill.total);
  const ordered = sum(orderedByPerson);
  const total = typedTotal || ordered;
  return { typedTotal, ordered, total, shares: divide(total, orderedByPerson) };
}

function amountsOrdered(bill: Bill): number[] {
  const amountsPerItem = bill.items.map((item) => amountsForItem(bill, item));
  return bill.people.map((_, position) => sum(amountsPerItem.map((amounts) => amounts[position])));
}

function amountsForItem(bill: Bill, item: Item): number[] {
  const weights = bill.people.map((person) => (item.sharers.size === 0 || item.sharers.has(person) ? 1 : 0));
  return divide(parseCents(item.price), weights);
}

function sum(amounts: number[]): number {
  return amounts.reduce((accumulated, amount) => accumulated + amount, 0);
}

export function explain({ typedTotal, ordered }: Settlement): string {
  if (!typedTotal && !ordered) return '';
  if (!typedTotal) return 'No total yet, so this counts only the items.';
  if (!ordered) return 'Nothing priced yet, so the total is split evenly.';
  const itemsSentence = `The items add up to ${formatMoney(ordered)}`;
  if (typedTotal > ordered) {
    return `${itemsSentence}. The other ${formatMoney(typedTotal - ordered)} is tax, tip and fees, shared in proportion to what each person had.`;
  }
  if (typedTotal < ordered) {
    return `${itemsSentence}, which is ${formatMoney(ordered - typedTotal)} more than the total. That’s fine if you had a discount. If not, check the prices.`;
  }
  return `${itemsSentence}.`;
}

export function summarize(bill: Bill, settlement: Settlement): string {
  const lines = bill.people.map(
    (person, position) => `${displayName(bill, person)}: ${formatMoney(settlement.shares[position])}`,
  );
  return [`Total: ${formatMoney(settlement.total)}`, ...lines].join('\n');
}
