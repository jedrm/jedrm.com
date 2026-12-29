import { expect, test } from '@playwright/test';
import { loadGenerations, loadPokemon } from '../src/scripts/random-pokemon/pokeapi.ts';

const API = 'https://pokeapi.co/api/v2/';
const realFetch = globalThis.fetch;

const pictureAddress = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/25.png';
const statsAsAnswered = [
  ['hp', 35], ['attack', 55], ['defense', 40], ['special-attack', 50], ['special-defense', 50], ['speed', 90],
].map(([name, value]) => ({ base_stat: value, stat: { name } }));
const pikachu = {
  height: 4,
  weight: 60,
  types: [{ type: { name: 'electric' } }],
  abilities: [{ ability: { name: 'static' } }, { ability: { name: 'lightning-rod' } }],
  stats: statsAsAnswered,
  sprites: { other: { home: { front_default: pictureAddress as string | null } } },
};
const pikachuSpecies = {
  names: [
    { name: 'ピカチュウ', language: { name: 'ja' } },
    { name: 'Pikachu', language: { name: 'en' } },
  ],
  genera: [
    { genus: 'ねずみポケモン', language: { name: 'ja' } },
    { genus: 'Mouse Pokémon', language: { name: 'en' } },
  ],
  is_legendary: false,
  is_mythical: false,
};
const kanto = { id: 1, main_region: { name: 'kanto' }, pokemon_species: speciesLinks(1, 2, 3) };
const johto = { id: 2, main_region: { name: 'johto' }, pokemon_species: speciesLinks(4, 5) };

function speciesLinks(...ids: number[]) {
  return ids.map((id) => ({ url: `${API}pokemon-species/${id}/` }));
}

function answerWith(answers: Record<string, unknown>) {
  globalThis.fetch = async (address) => {
    const path = String(address).replace(API, '');
    return path in answers ? Response.json(answers[path]) : new Response('Not found', { status: 404 });
  };
}

function answerWithGenerations(...generations: { id: number }[]) {
  const results = generations.map(({ id }) => ({ url: `${API}generation/${id}/` }));
  const details = generations.map((generation) => [`generation/${generation.id}`, generation]);
  answerWith({ generation: { results }, ...Object.fromEntries(details) });
}

function answerWithPikachu(changes: { pokemon?: object; species?: object } = {}) {
  answerWith({
    'pokemon/25': { ...pikachu, ...changes.pokemon },
    'pokemon-species/25': { ...pikachuSpecies, ...changes.species },
  });
}

test.afterEach(() => {
  globalThis.fetch = realFetch;
});

test('reads the generations', async () => {
  answerWithGenerations(kanto, johto);
  expect(await loadGenerations()).toEqual([
    { number: 1, region: 'Kanto', pokemonIds: [1, 2, 3] },
    { number: 2, region: 'Johto', pokemonIds: [4, 5] },
  ]);
});

test('leaves out a generation without Pokémon', async () => {
  answerWithGenerations(kanto, johto, { id: 3, main_region: { name: 'hoenn' }, pokemon_species: [] } as { id: number });
  expect((await loadGenerations()).map(({ number }) => number)).toEqual([1, 2]);
});

test('accepts a generation without a region', async () => {
  answerWithGenerations({ ...kanto, main_region: null } as { id: number });
  expect(await loadGenerations()).toEqual([{ number: 1, region: '', pokemonIds: [1, 2, 3] }]);
});

test('reads a Pokémon', async () => {
  answerWithPikachu();
  expect(await loadPokemon(25)).toEqual({
    id: 25,
    name: 'Pikachu',
    category: 'Mouse Pokémon',
    types: ['electric'],
    heightInMeters: 0.4,
    weightInKilograms: 6,
    abilities: ['Static', 'Lightning Rod'],
    rarity: '',
    stats: [
      { label: 'HP', value: 35 },
      { label: 'Attack', value: 55 },
      { label: 'Defense', value: 40 },
      { label: 'Sp. Atk', value: 50 },
      { label: 'Sp. Def', value: 50 },
      { label: 'Speed', value: 90 },
    ],
    pictureAddress,
  });
});

test('lists an ability once', async () => {
  const ability = { name: 'static' };
  answerWithPikachu({ pokemon: { abilities: [{ ability }, { ability }] } });
  expect((await loadPokemon(25)).abilities).toEqual(['Static']);
});

test('marks legendary and mythical Pokémon', async () => {
  answerWithPikachu({ species: { is_legendary: true } });
  expect((await loadPokemon(25)).rarity).toBe('Legendary');
  answerWithPikachu({ species: { is_mythical: true } });
  expect((await loadPokemon(25)).rarity).toBe('Mythical');
});

test('accepts a Pokémon without a category or picture', async () => {
  answerWithPikachu({
    pokemon: { sprites: { other: { home: { front_default: null } } } },
    species: { genera: [pikachuSpecies.genera[0]] },
  });
  expect(await loadPokemon(25)).toMatchObject({ category: '', pictureAddress: '' });
});

test('uses the short name of a Pokémon without an English name', async () => {
  answerWithPikachu({ species: { name: 'new-one', names: [pikachuSpecies.names[0]] } });
  expect((await loadPokemon(25)).name).toBe('New One');
});

test('fails when PokeAPI answers with an error', async () => {
  globalThis.fetch = async () => Response.json({}, { status: 500 });
  await expect(loadGenerations()).rejects.toThrow('500');
  await expect(loadPokemon(25)).rejects.toThrow('500');
});
