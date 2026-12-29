import { escapeHtml } from '../escape-html.ts';
import { tidyName, type Generation, type Pokemon, type Stat } from './pokeapi.ts';

const HIGHEST_STAT = 255;
const TYPE_COLORS: Record<string, string> = {
  normal: '#d8dee9',
  fire: '#d08770',
  water: '#5e81ac',
  grass: '#a3be8c',
  electric: '#ebcb8b',
  ice: '#88c0d0',
  fighting: '#bf616a',
  poison: '#b48ead',
  ground: '#c9a77c',
  flying: '#81a1c1',
  psychic: '#d8a0b8',
  bug: '#b5bd68',
  rock: '#a89984',
  ghost: '#7b6f9c',
  dragon: '#6a7fc1',
  dark: '#434c5e',
  steel: '#a9b4c6',
  fairy: '#e5bfd3',
};

export function generationButtonsHtml(generations: Generation[]): string {
  const choices = [
    { number: 0, label: 'All' },
    ...generations.map(({ number, region }) => ({ number, label: `${number} ${region}`.trim() })),
  ];
  return choices
    .map(({ number, label }) => `<button type="button" data-generation="${number}">${escapeHtml(label)}</button>`)
    .join('');
}

export function detailsHtml(pokemon: Pokemon, generation: Generation): string {
  const { id, name, category, types } = pokemon;
  return `<h2>${escapeHtml(name)}</h2>
    <p>${escapeHtml([category, `#${id}`].filter(Boolean).join(', '))}</p>
    <ul class="types" aria-label="Types">${types.map(typeHtml).join('')}</ul>
    <dl class="facts">${factsHtml(pokemon, generation)}</dl>`;
}

function typeHtml(type: string): string {
  const color = TYPE_COLORS[type] ?? 'var(--color-snow-shade)';
  return `<li style="--type:${color}">${escapeHtml(tidyName(type))}</li>`;
}

function factsHtml(pokemon: Pokemon, { number, region }: Generation): string {
  const facts = [
    ['Generation', region ? `${number} (${region})` : String(number)],
    ['Height', `${pokemon.heightInMeters.toFixed(1)} m`],
    ['Weight', `${pokemon.weightInKilograms.toFixed(1)} kg`],
    ['Abilities', pokemon.abilities.join(', ')],
    ['Rarity', pokemon.rarity],
  ];
  return facts
    .filter(([, value]) => value)
    .map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`)
    .join('');
}

export function statsHtml(stats: Stat[]): string {
  return stats
    .map(({ label, value }) => `<div style="--share:${(value / HIGHEST_STAT) * 100}%"><dt>${label}</dt><dd>${value}</dd></div>`)
    .join('');
}
