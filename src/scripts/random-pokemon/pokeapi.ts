export const TIMEOUT_MILLISECONDS = 8000;

export interface Generation {
  number: number;
  region: string;
  pokemonIds: number[];
}

export interface Stat {
  label: string;
  value: number;
}

export interface Pokemon {
  id: number;
  name: string;
  category: string;
  types: string[];
  heightInMeters: number;
  weightInKilograms: number;
  abilities: string[];
  rarity: '' | 'Legendary' | 'Mythical';
  stats: Stat[];
  pictureAddress: string;
}

interface Named {
  name: string;
}

interface Link {
  url: string;
}

interface GenerationAnswer {
  id: number;
  main_region: Named | null;
  pokemon_species: Link[];
}

interface PokemonAnswer {
  height: number;
  weight: number;
  types: { type: Named }[];
  abilities: { ability: Named }[];
  stats: { base_stat: number; stat: Named }[];
  sprites: { other: { home: { front_default: string | null } } };
}

interface SpeciesAnswer {
  name: string;
  names: { name: string; language: Named }[];
  genera: { genus: string; language: Named }[];
  is_legendary: boolean;
  is_mythical: boolean;
}

const API = 'https://pokeapi.co/api/v2/';
const STAT_LABELS: Record<string, string> = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  'special-attack': 'Sp. Atk',
  'special-defense': 'Sp. Def',
  speed: 'Speed',
};

export async function loadGenerations(): Promise<Generation[]> {
  const deadline = AbortSignal.timeout(TIMEOUT_MILLISECONDS);
  const { results } = await request<{ results: Link[] }>('generation', deadline);
  const answers = await Promise.all(
    results.map(({ url }) => request<GenerationAnswer>(`generation/${idFrom(url)}`, deadline)),
  );
  return answers.map(readGeneration).filter(({ pokemonIds }) => pokemonIds.length > 0);
}

export async function loadPokemon(id: number): Promise<Pokemon> {
  const deadline = AbortSignal.timeout(TIMEOUT_MILLISECONDS);
  const [pokemon, species] = await Promise.all([
    request<PokemonAnswer>(`pokemon/${id}`, deadline),
    request<SpeciesAnswer>(`pokemon-species/${id}`, deadline),
  ]);
  return {
    id,
    name: inEnglish(species.names)?.name ?? tidyName(species.name),
    category: inEnglish(species.genera)?.genus ?? '',
    types: pokemon.types.map(({ type }) => type.name),
    heightInMeters: pokemon.height / 10,
    weightInKilograms: pokemon.weight / 10,
    abilities: [...new Set(pokemon.abilities.map(({ ability }) => tidyName(ability.name)))],
    rarity: readRarity(species),
    stats: pokemon.stats.map(({ base_stat, stat }) => ({ label: STAT_LABELS[stat.name], value: base_stat })),
    pictureAddress: pokemon.sprites.other.home.front_default ?? '',
  };
}

async function request<Answer>(path: string, deadline: AbortSignal): Promise<Answer> {
  const response = await fetch(API + path, { signal: deadline });
  if (!response.ok) throw new Error(`PokeAPI answered ${response.status} for ${path}`);
  return response.json();
}

function readGeneration({ id, main_region, pokemon_species }: GenerationAnswer): Generation {
  return {
    number: id,
    region: main_region ? tidyName(main_region.name) : '',
    pokemonIds: pokemon_species.map(({ url }) => idFrom(url)),
  };
}

function readRarity({ is_legendary, is_mythical }: SpeciesAnswer): Pokemon['rarity'] {
  if (is_legendary) return 'Legendary';
  return is_mythical ? 'Mythical' : '';
}

function inEnglish<Entry extends { language: Named }>(entries: Entry[]): Entry | undefined {
  return entries.find(({ language }) => language.name === 'en');
}

function idFrom(url: string): number {
  return Number(url.match(/(\d+)\/?$/)![1]);
}

export function tidyName(name: string): string {
  return name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
