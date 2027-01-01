import { changeWeight, createChoice, formatShare, insertNames, isNamed, linesOf, MOST_CHOICES, MOST_WEIGHT, rename, type Choice } from './choices.ts';
import { reelHtml, reelTransform, spinReel } from './reel.ts';
import { middleOf, pickSlice, restingPoint, shareOf, sliceAt, slicesOf, type Slice } from './slices.ts';
import { linesHtml, picksHtml } from './view.ts';

type NextStep = 'add' | 'spin' | 'restart';

interface Removal {
  text: string;
  choices: Choice[];
  position: number;
}

const FEWEST_CHOICES = 2;
const LEFT_OUT = 'That’s the most it can hold, so some were left out.';

const editor = byId('editor');
const list = byId('choices');
const addButton = byId('add');
const count = byId('count');
const notice = byId('notice');
const undoButton = byId('undo');
const takeOut = byId('take-out') as HTMLInputElement;
const picksSection = byId('picks');
const clearPicks = byId('clear-picks');
const stage = byId('stage');
const reel = byId('reel');
const strip = byId('strip');
const readout = byId('readout');
const odds = byId('odds');
const status = byId('status');
const mainButton = byId('main-button');

let choices: Choice[] = [createChoice(), createChoice()];
let takenOut = new Set<number>();
let picks: string[] = [];
let slices: Slice[] = [];
let point = 0;
let winner: Slice | undefined;
let removal: Removal | undefined;
let isSpinning = false;

list.addEventListener('input', ({ target }) => {
  forgetRemoval();
  choices = rename(choices, idOf(target), (target as HTMLInputElement).value);
  drawList();
});
list.addEventListener('keydown', (event) => {
  // While someone picks a word from a keyboard's suggestions, these keys belong to it.
  if (!(event.target instanceof HTMLInputElement) || event.isComposing) return;
  const position = positionOf(event.target);
  if (event.key === 'Enter') {
    event.preventDefault();
    addAfter(position);
  }
  if (event.key === 'Backspace' && event.target.value === '' && choices.length > 1) {
    event.preventDefault();
    forgetRemoval();
    replaceChoices(choices.toSpliced(position, 1));
    focusName(Math.max(0, position - 1));
  }
});
list.addEventListener('paste', (event) => {
  const names = linesOf(event.clipboardData?.getData('text') ?? '');
  if (names.length < 2) return;
  event.preventDefault();
  pasteNames(names, positionOf(event.target));
});
list.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button?.dataset.action === 'remove') removeAt(positionOf(button));
  else if (button) weigh(idOf(button), button.dataset.action === 'more' ? 1 : -1);
});
addButton.addEventListener('click', () => addAfter(choices.length - 1));
byId('remove-all').addEventListener('click', () => remove([], { text: 'Removed all.', choices, position: 0 }));
undoButton.addEventListener('click', undoRemoval);
takeOut.addEventListener('change', () => {
  if (takeOut.checked) return;
  takenOut = new Set();
  drawList();
});
clearPicks.addEventListener('click', restart);
reel.addEventListener('click', () => {
  if (nextStep() === 'spin') void spin();
});
mainButton.addEventListener('click', () => {
  const steps: Record<NextStep, () => void> = { add: focusEmptyName, spin: () => void spin(), restart };
  steps[nextStep()]();
});

byId('spinner').hidden = false;
byId('bar').hidden = false;
replaceChoices(choices);

// Changing the list

function addAfter(position: number) {
  if (choices.length >= MOST_CHOICES) return;
  forgetRemoval();
  replaceChoices(choices.toSpliced(position + 1, 0, createChoice()));
  focusName(position + 1);
}

function pasteNames(names: string[], position: number) {
  forgetRemoval();
  const before = choices.filter(isNamed).length;
  replaceChoices(insertNames(choices, position, names));
  const added = choices.filter(isNamed).length - before;
  if (added < names.length) notice.textContent = LEFT_OUT;
  focusName(Math.min(position + added, choices.length - 1));
}

function weigh(id: number, step: number) {
  forgetRemoval();
  choices = changeWeight(choices, id, step);
  drawList();
}

function removeAt(position: number) {
  const name = choices[position].name.trim() || 'an empty line';
  remove(choices.toSpliced(position, 1), { text: `Removed ${name}.`, choices, position });
  focusRemoveButton(Math.min(position, choices.length - 1));
}

function remove(kept: Choice[], removed: Removal) {
  removal = removed;
  notice.textContent = removed.text;
  undoButton.hidden = false;
  replaceChoices(kept.length > 0 ? kept : [createChoice()]);
}

function undoRemoval() {
  const { choices: restored, position } = removal!;
  forgetRemoval();
  replaceChoices(restored);
  focusRemoveButton(position);
}

// Undo would throw away whatever was changed since.
function forgetRemoval() {
  removal = undefined;
  notice.textContent = '';
  undoButton.hidden = true;
}

function replaceChoices(changed: Choice[]) {
  choices = changed;
  list.innerHTML = linesHtml(choices);
  drawList();
}

// Spinning

function nextStep(): NextStep {
  if (choices.filter(isNamed).length < FEWEST_CHOICES) return 'add';
  const left = inPlay().filter(({ id }) => !(takeOut.checked && id === winner?.choice.id));
  return left.length === 0 ? 'restart' : 'spin';
}

async function spin() {
  if (isSpinning) return;
  takeOutWinner();
  clearResult();
  const picked = pickSlice(slices);
  const stop = restingPoint(picked);
  const isStill = slices.length === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.scrollIntoView({ block: 'nearest', behavior: isStill ? 'auto' : 'smooth' });
  if (!isStill) await spinTo(stop);
  movePoint(stop);
  land(picked);
}

function takeOutWinner() {
  if (!takeOut.checked || !winner) return;
  takenOut.add(winner.choice.id);
  drawList();
}

async function spinTo(stop: number) {
  setSpinning(true);
  await spinReel(slices, point, stop, (passed) => {
    movePoint(passed);
    readout.textContent = sliceAt(slices, passed).choice.name;
  });
  setSpinning(false);
}

// Inert, because changing the list would change the reel while it moves.
function setSpinning(isNowSpinning: boolean) {
  isSpinning = isNowSpinning;
  editor.inert = isNowSpinning;
  drawMainButton();
}

function land(slice: Slice) {
  winner = slice;
  const name = slice.choice.name.trim();
  picks = [...picks, name];
  readout.textContent = name;
  odds.textContent = `It had a ${formatShare(shareOf(slice))} chance.`;
  status.textContent = `${name}. ${odds.textContent}`;
  reel.dataset.landed = '';
  for (const row of strip.querySelectorAll<HTMLElement>('.reel-row')) row.classList.toggle('won', Number(row.dataset.choice) === slice.choice.id);
  drawPicks();
  drawMainButton();
}

function restart() {
  takenOut = new Set();
  picks = [];
  drawList();
  mainButton.focus();
}

// Drawing

function inPlay(): Choice[] {
  return choices.filter((choice) => isNamed(choice) && !takenOut.has(choice.id));
}

function drawList() {
  clearResult();
  const named = choices.filter(isNamed);
  slices = named.length < FEWEST_CHOICES ? [] : slicesOf(inPlay());
  strip.innerHTML = slices.length > 0 ? reelHtml(slices) : '';
  byId('empty-reel').hidden = slices.length > 0;
  if (slices.length > 0) movePoint(middleOf(slices[0]));
  for (const line of list.querySelectorAll('li')) drawLine(line);
  const takenOutCount = named.filter(({ id }) => takenOut.has(id)).length;
  count.textContent = `${named.length} of ${MOST_CHOICES} choices${takenOutCount > 0 ? `, ${takenOutCount} taken out` : ''}`;
  addButton.setAttribute('aria-disabled', String(choices.length >= MOST_CHOICES));
  drawPicks();
  drawMainButton();
}

function clearResult() {
  winner = undefined;
  readout.textContent = '';
  odds.textContent = '';
  status.textContent = '';
  delete reel.dataset.landed;
}

// Changes the line in place, so the control in focus keeps it.
function drawLine(line: HTMLLIElement) {
  const position = positionOf(line);
  const choice = choices[position];
  const name = choice.name.trim() || `Choice ${position + 1}`;
  const slice = slices.find((each) => each.choice.id === choice.id);
  line.style.setProperty('--slice', slice?.color ?? 'transparent');
  line.querySelector('small')!.textContent = chanceText(choice, slice);
  line.querySelector('.weight')!.textContent = `×${choice.weight}`;
  drawWeightButton(line, 'less', `${name} less likely`, choice.weight === 1);
  drawWeightButton(line, 'more', `${name} more likely`, choice.weight === MOST_WEIGHT);
  line.querySelector('[data-action="remove"]')!.setAttribute('aria-label', `Remove ${name}`);
}

function chanceText(choice: Choice, slice: Slice | undefined): string {
  if (slice) return `${formatShare(shareOf(slice))} chance`;
  return isNamed(choice) && takenOut.has(choice.id) ? 'Taken out' : '';
}

function drawWeightButton(line: HTMLLIElement, action: 'less' | 'more', label: string, isAtLimit: boolean) {
  const button = line.querySelector(`[data-action="${action}"]`)!;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-disabled', String(isAtLimit));
}

function drawPicks() {
  picksSection.hidden = picks.length === 0;
  byId('picked').innerHTML = picksHtml(picks);
  clearPicks.textContent = takenOut.size > 0 ? 'Clear picks and put everything back' : 'Clear picks';
}

// Not disabled while spinning, because that would take keyboard focus away from the button.
function drawMainButton() {
  const labels: Record<NextStep, string> = { add: 'Add your choices', spin: winner ? 'Spin again' : 'Spin', restart: 'Put everything back' };
  mainButton.textContent = isSpinning ? 'Spinning…' : labels[nextStep()];
  mainButton.setAttribute('aria-disabled', String(isSpinning));
}

function movePoint(moved: number) {
  point = moved;
  strip.style.transform = reelTransform(slices, point);
}

// Finding lines

function idOf(target: EventTarget | null): number {
  return Number((target as Element).closest('li')!.dataset.id);
}

function positionOf(target: EventTarget | null): number {
  const id = idOf(target);
  return choices.findIndex((choice) => choice.id === id);
}

function focusName(position: number) {
  list.querySelectorAll('input')[position].focus();
}

function focusEmptyName() {
  const empty = choices.findIndex((choice) => !isNamed(choice));
  if (empty === -1) addAfter(choices.length - 1);
  else focusName(empty);
}

function focusRemoveButton(position: number) {
  list.querySelectorAll<HTMLElement>('[data-action="remove"]')[position].focus();
}

function byId(id: string): HTMLElement {
  return document.getElementById(id)!;
}
