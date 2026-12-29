import type { Generation } from './pokeapi.ts';

// An empty set of chosen numbers means all generations.
export function toggleGeneration(chosen: ReadonlySet<number>, number: number, generationCount: number): Set<number> {
  const toggled = new Set(chosen);
  if (!toggled.delete(number)) toggled.add(number);
  return toggled.size === generationCount ? new Set() : toggled;
}

export function idsToPickFrom(generations: Generation[], chosen: ReadonlySet<number>): number[] {
  return generations
    .filter(({ number }) => chosen.size === 0 || chosen.has(number))
    .flatMap(({ pokemonIds }) => pokemonIds);
}

export function pickId(ids: number[], previousId: number | undefined, random: () => number = Math.random): number {
  const otherIds = ids.filter((id) => id !== previousId);
  const candidates = otherIds.length > 0 ? otherIds : ids;
  return candidates[Math.floor(random() * candidates.length)];
}
