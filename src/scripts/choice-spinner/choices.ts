export interface Choice {
  id: number;
  name: string;
  // How many times as likely it is as a choice with a weight of 1.
  weight: number;
}

export const MOST_CHOICES = 100;
export const MOST_WEIGHT = 10;

let lastId = 0;

export function createChoice(name = ''): Choice {
  lastId += 1;
  return { id: lastId, name, weight: 1 };
}

export const isNamed = ({ name }: Choice) => name.trim() !== '';

export function linesOf(text: string): string[] {
  return text.split('\n').map((line) => line.trim()).filter(Boolean);
}

// Empty lines make way for names, and names that still don't fit are left out.
export function insertNames(choices: Choice[], position: number, names: string[]): Choice[] {
  const isFull = choices.length + names.length > MOST_CHOICES;
  const kept = (choice: Choice) => isNamed(choice) || !isFull;
  const before = choices.slice(0, position).filter(kept);
  const here = choices.slice(position, position + 1).filter(isNamed);
  const after = choices.slice(position + 1).filter(kept);
  const room = MOST_CHOICES - before.length - here.length - after.length;
  return [...before, ...here, ...names.slice(0, room).map(createChoice), ...after];
}

export function rename(choices: Choice[], id: number, name: string): Choice[] {
  return choices.map((choice) => (choice.id === id ? { ...choice, name } : choice));
}

export function changeWeight(choices: Choice[], id: number, step: number): Choice[] {
  const changed = (weight: number) => Math.min(MOST_WEIGHT, Math.max(1, weight + step));
  return choices.map((choice) => (choice.id === id ? { ...choice, weight: changed(choice.weight) } : choice));
}

// Small shares get a decimal, so 1 in 150 doesn't look like 1 in 100.
export function formatShare(share: number): string {
  const digits = share < 0.1 ? 1 : 0;
  return `${Number((share * 100).toFixed(digits))}%`;
}
