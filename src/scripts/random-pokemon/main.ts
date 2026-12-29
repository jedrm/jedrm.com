import { idsToPickFrom, pickId, toggleGeneration } from './choice.ts';
import { loadGenerations, loadPokemon, type Generation, type Pokemon } from './pokeapi.ts';
import { detailsHtml, generationButtonsHtml, statsHtml } from './view.ts';

const GENERATE_LABELS = { ready: 'Generate a Pokémon', loading: 'Finding a Pokémon…' };

const choices = byId('choices');
const generationButtons = byId('generations');
const poolSize = byId('pool-size');
const result = byId('result');
const details = byId('details');
const pictureFrame = byId('picture-frame');
const pictureToggle = byId('toggle-picture');
const stats = byId('stats');
const status = byId('status');
const generateButton = byId('generate');

let generations: Generation[] = [];
let chosenNumbers: ReadonlySet<number> = new Set();
let pokemon: Pokemon | undefined;
let isPictureShown = false;
let isLoading = false;

generationButtons.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button) chooseGeneration(Number(button.dataset.generation));
});
generateButton.addEventListener('click', () => {
  if (!isLoading) void load(showNextPokemon);
});
pictureToggle.addEventListener('click', () => {
  isPictureShown = !isPictureShown;
  drawPicture();
});

byId('bar').hidden = false;
void load(showGenerations);

async function load(work: () => Promise<void>) {
  startLoading();
  await work();
  finishLoading();
}

// Not disabled while loading, because that would take keyboard focus away from the button.
function startLoading() {
  isLoading = true;
  generateButton.setAttribute('aria-disabled', 'true');
  generateButton.textContent = GENERATE_LABELS.loading;
  // Screen readers stay quiet if the next text is the same as the last.
  status.textContent = '';
}

function finishLoading() {
  isLoading = false;
  generateButton.removeAttribute('aria-disabled');
  generateButton.textContent = GENERATE_LABELS.ready;
}

async function showGenerations() {
  generations = await loadGenerations();
  generationButtons.innerHTML = generationButtonsHtml(generations);
  choices.hidden = false;
  drawChoices();
}

function chooseGeneration(number: number) {
  chosenNumbers = number === 0 ? new Set() : toggleGeneration(chosenNumbers, number, generations.length);
  drawChoices();
}

// Changes the buttons in place, so the one in focus keeps it.
function drawChoices() {
  for (const button of generationButtons.querySelectorAll('button')) {
    const number = Number(button.dataset.generation);
    const isPressed = number === 0 ? chosenNumbers.size === 0 : chosenNumbers.has(number);
    button.setAttribute('aria-pressed', String(isPressed));
  }
  const count = idsToPickFrom(generations, chosenNumbers).length;
  poolSize.textContent = `${count.toLocaleString('en-US')} Pokémon to pick from`;
}

async function showNextPokemon() {
  pokemon = await loadPokemon(pickId(idsToPickFrom(generations, chosenNumbers), pokemon?.id));
  isPictureShown = false;
  drawPokemon(pokemon);
  drawPicture();
  result.hidden = false;
  result.scrollIntoView();
  status.textContent = pokemon.name;
}

function drawPokemon(pokemon: Pokemon) {
  const generation = generations.find(({ pokemonIds }) => pokemonIds.includes(pokemon.id))!;
  details.innerHTML = detailsHtml(pokemon, generation);
  stats.innerHTML = statsHtml(pokemon.stats);
}

function drawPicture() {
  pictureToggle.textContent = isPictureShown ? 'Hide picture' : 'Show picture';
  pictureFrame.replaceChildren(isPictureShown ? createPicture(pokemon!) : createHiddenMark());
}

function createPicture({ name, pictureAddress }: Pokemon): HTMLElement {
  const picture = document.createElement('img');
  picture.alt = name;
  picture.src = pictureAddress;
  return picture;
}

function createHiddenMark(): HTMLElement {
  const mark = document.createElement('span');
  mark.className = 'hidden-mark';
  mark.ariaHidden = 'true';
  mark.textContent = '?';
  return mark;
}

function byId(id: string): HTMLElement {
  return document.getElementById(id)!;
}
