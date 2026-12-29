import { expect, type Page, type Route } from '@playwright/test';

export const API = 'https://pokeapi.co/api/v2/';
export const PICTURES = 'https://raw.githubusercontent.com/PokeAPI/';

interface MadeUpPokemon {
  name: string;
  types?: string[];
  abilities?: string[];
  isLegendary?: boolean;
}

// The widest real name so far.
export const widestName = 'Crabominable';
export const longName = 'Wolfeschlegelsteinhausenbergerdorff';
export const awkwardName = 'Farfetch’d <b>& "Co"</b>';

const pokemon: Record<number, MadeUpPokemon> = {
  1: { name: 'Budling', types: ['grass', 'poison'], abilities: ['quick-feet', 'moody'] },
  2: { name: 'Kingling', isLegendary: true },
  3: { name: widestName },
  4: { name: 'Fernling' },
  5: { name: longName, abilities: ['a', 'b', 'c'].map((ending) => longName.toLowerCase() + ending) },
  6: { name: awkwardName },
};
const generations = [generationAnswer(1, 'kanto', [1, 2, 3]), generationAnswer(2, 'johto', [4, 5]), generationAnswer(3, 'hoenn', [6])];

export function generationAnswer(id: number, region: string, pokemonIds: number[]) {
  return {
    id,
    main_region: { name: region },
    pokemon_species: pokemonIds.map((pokemonId) => ({ url: `${API}pokemon-species/${pokemonId}/` })),
  };
}

export function generationListAnswer(ids: number[]) {
  return { results: ids.map((id) => ({ url: `${API}generation/${id}/` })) };
}

export function pokemonAnswer(id: number) {
  const { types = ['electric'], abilities = ['static'] } = pokemon[id];
  const stats = { hp: 35, attack: 55, defense: 40, 'special-attack': 50, 'special-defense': 50, speed: 90 };
  return {
    height: 4,
    weight: 60,
    types: types.map((name) => ({ type: { name } })),
    abilities: abilities.map((name) => ({ ability: { name } })),
    stats: Object.entries(stats).map(([name, value]) => ({ base_stat: value, stat: { name } })),
    sprites: { other: { home: { front_default: `${PICTURES}sprites/${id}.png` } } },
  };
}

function speciesAnswer(id: number) {
  const { name, isLegendary = false } = pokemon[id];
  const language = { name: 'en' };
  return {
    names: [{ name, language }],
    genera: [{ genus: 'Sprout Pokémon', language }],
    is_legendary: isLegendary,
    is_mythical: false,
  };
}

function answerFor(path: string): unknown {
  const [kind, id] = path.split('/');
  if (kind === 'pokemon') return pokemonAnswer(Number(id));
  if (kind === 'pokemon-species') return speciesAnswer(Number(id));
  return id ? generations.find((generation) => generation.id === Number(id)) : generationListAnswer(generations.map(({ id }) => id));
}

export async function answerJson(route: Route, json: unknown): Promise<void> {
  await route.fulfill({ json, headers: { 'access-control-allow-origin': '*' } });
}

// Everything else outside the site is blocked. A route added later goes first, so a test can change one answer.
export async function answerAsPokeApi(page: Page): Promise<void> {
  await page.route(({ hostname }) => hostname !== 'localhost', (route) => route.abort());
  await page.route(`${API}**`, (route) => answerJson(route, answerFor(route.request().url().replace(API, ''))));
  await page.route(`${PICTURES}**`, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><circle cx="256" cy="256" r="200"/></svg>',
    }),
  );
}

export async function openRandomPokemon(page: Page): Promise<void> {
  await answerAsPokeApi(page);
  await page.goto('/apps/random-pokemon/');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toBeVisible();
}

// Holds matching requests until the returned function is called, then lets the usual answer through.
export async function holdRequests(page: Page, address: string): Promise<() => void> {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(address, async (route) => {
    await released;
    await route.fallback();
  });
  return release;
}
