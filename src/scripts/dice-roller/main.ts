import { changeCount, describe, diceOf, MOST_DICE, NO_DICE, rollDie, totalOf, type Counts, type Die, type Sides } from './dice.ts';
import { drawWaitingDice, throwDice } from './throw.ts';

const MOST_PAST_ROLLS = 10;

const stage = byId('stage');
const tray = byId('tray');
const total = byId('total');
const each = byId('each');
const status = byId('status');
const editor = byId('editor');
const rows = byId('dice');
const count = byId('count');
const mainButton = byId('main-button');

let counts: Counts = { ...NO_DICE, 6: 2 };
let pastRolls: Die[][] = [];
let hasRolled = false;
let isRolling = false;

rows.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button) changeDice(sidesOf(button), Number(button.dataset.step));
});
tray.addEventListener('click', () => {
  if (diceOf(counts).length > 0) void roll();
});
mainButton.addEventListener('click', () => {
  if (diceOf(counts).length > 0) void roll();
  else rows.querySelector<HTMLElement>('[data-step="1"]')!.focus();
});
byId('clear-rolls').addEventListener('click', () => {
  pastRolls = [];
  drawPastRolls();
  mainButton.focus();
});

byId('roller').hidden = false;
byId('bar').hidden = false;
drawDice();

function changeDice(sides: Sides, step: number) {
  const changed = changeCount(counts, sides, step);
  if (changed === counts) return;
  counts = changed;
  drawDice();
}

async function roll() {
  if (isRolling) return;
  const dice = diceOf(counts).map((sides) => ({ sides, value: rollDie(sides) }));
  clearResult();
  setRolling(true);
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage.scrollIntoView({ block: 'nearest', behavior: isStill ? 'auto' : 'smooth' });
  await throwDice(dice, (drawing) => {
    tray.innerHTML = drawing;
  });
  pastRolls = [dice, ...pastRolls].slice(0, MOST_PAST_ROLLS);
  hasRolled = true;
  setRolling(false);
  drawResult(dice);
  drawPastRolls();
}

// Inert, because the dice can't change while they roll.
function setRolling(isNowRolling: boolean) {
  isRolling = isNowRolling;
  editor.inert = isNowRolling;
  drawMainButton();
}

// Drawing

function drawDice() {
  const dice = diceOf(counts);
  clearResult();
  each.textContent = dice.length > 0 ? 'Tap the dice or press Roll' : 'Add a die to roll';
  tray.innerHTML = drawWaitingDice(dice.map((sides) => ({ sides, value: sides })));
  for (const row of rows.querySelectorAll('li')) drawRow(row, dice.length);
  count.textContent = `${dice.length} of ${MOST_DICE} dice${dice.length === MOST_DICE ? '. That’s the most you can roll.' : ''}`;
  drawMainButton();
}

// Not disabled at the limits, because that would take keyboard focus away from the button.
function drawRow(row: HTMLLIElement, diceCount: number) {
  const ownCount = counts[sidesOf(row)];
  row.querySelector('.count')!.textContent = String(ownCount);
  row.querySelector('[data-step="-1"]')!.setAttribute('aria-disabled', String(ownCount === 0));
  row.querySelector('[data-step="1"]')!.setAttribute('aria-disabled', String(diceCount === MOST_DICE));
}

function drawResult(dice: Die[]) {
  total.textContent = String(totalOf(dice));
  each.innerHTML = eachHtml(dice);
  status.textContent = `You rolled ${totalOf(dice)}. ${describe(dice).join('. ')}.`;
}

function clearResult() {
  hasRolled = false;
  total.textContent = '';
  each.textContent = '';
  status.textContent = '';
}

function drawPastRolls() {
  byId('past-rolls').hidden = pastRolls.length === 0;
  byId('rolls').innerHTML = pastRolls.map((dice) => `<li><span class="past-total">${totalOf(dice)}</span> <span class="each">${eachHtml(dice)}</span></li>`).join('');
}

// Each kind of die stays on one line, so no number ends up away from it.
function eachHtml(dice: Die[]): string {
  return describe(dice).map((text) => `<span>${text}</span>`).join(' ');
}

function drawMainButton() {
  const readyLabel = hasRolled ? 'Roll again' : 'Roll';
  const label = diceOf(counts).length === 0 ? 'Add a die' : readyLabel;
  mainButton.textContent = isRolling ? 'Rolling…' : label;
  mainButton.setAttribute('aria-disabled', String(isRolling));
}

function sidesOf(element: Element): Sides {
  return Number(element.closest('li')!.dataset.sides) as Sides;
}

function byId(id: string): HTMLElement {
  return document.getElementById(id)!;
}
