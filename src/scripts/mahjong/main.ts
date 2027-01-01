import { canAdd, countOf, isFlowerWin, isWinning } from './hand.ts';
import { FAAN_TO_WIN, isAlwaysConcealed, isNineGates, possibleRareWins, scoreHand, USUAL_MAXIMUM, type RareWin, type Win } from './score.ts';
import { summarize } from './summary.ts';
import type { TileId, Wind } from './tiles.ts';
import { capExplanation, handHtml, handStatus, partsHtml, rareWinsHtml, setsHtml, tileGroupsHtml, tileLabel } from './view.ts';

type Screen = 'tiles' | 'questions' | 'result';

const COPIED_MILLISECONDS = 2500;
const COPY_LABELS = { ready: 'Copy result', copied: 'Copied', failed: 'Couldn’t copy' };

const screens: Record<Screen, HTMLElement> = {
  tiles: byId('tiles-screen'),
  questions: byId('questions-screen'),
  result: byId('result-screen'),
};
const bars = { tiles: byId('hand-bar'), questions: byId('questions-bar') };
const tileGroups = byId('tile-groups');
const status = byId('hand-status');
const removeHint = byId('remove-hint');
const handTiles = byId('hand');
const nextButton = byId('next');
const questions = byId('questions');
const rareWins = byId('rare-wins');
const copyButton = byId('copy');
const blockedCopy = byId('blocked-copy');
const copyStatus = byId('copy-status');
const summary = byId('summary');

let hand: TileId[] = [];
let win = createWin();
let copiedTimer: number | undefined;

const answers: Record<string, (value: string) => Partial<Win>> = {
  seat: (value) => ({ seat: value as Wind }),
  round: (value) => ({ round: value as Wind }),
  drawn: (value) => ({ isSelfDrawn: value === 'Yes' }),
  concealed: (value) => ({ isConcealed: value === 'Yes' }),
  maximum: (value) => ({ mostFaan: Number(value) }),
};

tileGroups.addEventListener('click', ({ target }) => {
  const tile = tileOf(target);
  if (tile && canAdd(hand, tile)) changeHand([...hand, tile]);
});
handTiles.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button) removeTile(button);
});
questions.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button) answer(button.dataset.question!, button.value);
});
rareWins.addEventListener('change', () => {
  const checked = rareWins.querySelectorAll<HTMLInputElement>(':checked');
  win = { ...win, rareWins: new Set([...checked].map(({ value }) => value as RareWin)) };
});
nextButton.addEventListener('click', () => open('questions'));
byId('change-tiles').addEventListener('click', () => open('tiles'));
byId('see-result').addEventListener('click', () => open('result'));
byId('change-answers').addEventListener('click', () => open('questions'));
byId('start-over').addEventListener('click', startOver);
copyButton.addEventListener('click', () => void copyResult());
window.addEventListener('popstate', ({ state }) => {
  show((state as { screen?: Screen } | null)?.screen ?? 'tiles');
});
window.addEventListener('resize', publishBarHeight);

tileGroups.innerHTML = tileGroupsHtml();
history.replaceState({ screen: 'tiles' }, '');
drawHand();
reveal('tiles');

function createWin(): Win {
  return { seat: 'East', round: 'East', isSelfDrawn: false, isConcealed: false, rareWins: new Set(), mostFaan: USUAL_MAXIMUM };
}

function tileOf(target: EventTarget | null): TileId | undefined {
  return (target as Element).closest<HTMLElement>('[data-tile]')?.dataset.tile;
}

// The hand keeps its place when the phone's Back button leaves a screen.
function open(screen: Screen) {
  history.pushState({ screen }, '');
  show(screen);
}

function show(screen: Screen) {
  // Back can lead to a hand that has been cleared since.
  const isReachable = screen === 'tiles' || isWinning(hand);
  const shown = isReachable ? screen : 'tiles';
  if (shown === 'questions') drawQuestions();
  if (shown === 'result') drawResult();
  reveal(shown);
  screens[shown].scrollIntoView();
  screens[shown].focus({ preventScroll: true });
}

function reveal(shown: Screen) {
  for (const [name, screen] of Object.entries(screens)) screen.hidden = name !== shown;
  for (const [name, bar] of Object.entries(bars)) bar.hidden = name !== shown;
  publishBarHeight();
}

function changeHand(changed: TileId[]) {
  hand = changed;
  // Answers about the last hand could be wrong for this one.
  win = { ...win, rareWins: new Set() };
  drawHand();
}

function removeTile(button: HTMLButtonElement) {
  const position = [...handTiles.querySelectorAll('button')].indexOf(button);
  changeHand(hand.toSpliced(hand.indexOf(button.dataset.tile!), 1));
  const buttons = handTiles.querySelectorAll('button');
  const samePlace = buttons[Math.min(position, buttons.length - 1)] ?? tileGroups.querySelector('button');
  samePlace.focus({ preventScroll: true });
}

function drawHand() {
  for (const button of tileGroups.querySelectorAll('button')) drawTileButton(button);
  status.textContent = handStatus(hand);
  removeHint.hidden = hand.length === 0;
  handTiles.innerHTML = handHtml(hand);
  nextButton.hidden = !isWinning(hand);
  publishBarHeight();
}

// Not disabled, because that would take keyboard focus away from the button.
function drawTileButton(button: HTMLButtonElement) {
  const tile = button.dataset.tile!;
  const count = countOf(hand, tile);
  button.setAttribute('aria-label', tileLabel(tile, count));
  button.setAttribute('aria-disabled', String(!canAdd(hand, tile)));
  button.querySelector('.count')!.textContent = count > 0 ? String(count) : '';
}

function answer(question: string, value: string) {
  win = { ...win, ...answers[question](value) };
  drawQuestions();
}

function drawQuestions() {
  const possible = possibleRareWins(hand, win);
  win = { ...win, rareWins: new Set(possible.filter((rareWin) => win.rareWins.has(rareWin))) };
  byId('sets').innerHTML = setsHtml(hand);
  byId('flower-win').hidden = !isFlowerWin(hand);
  byId('win-questions').hidden = isFlowerWin(hand);
  byId('concealed-question').hidden = isAlwaysConcealed(hand);
  byId('nine-gates').hidden = !isNineGates(hand);
  drawAnswers();
  rareWins.innerHTML = rareWinsHtml(possible, win);
}

function drawAnswers() {
  const chosen: Record<string, string> = {
    seat: win.seat,
    round: win.round,
    drawn: win.isSelfDrawn ? 'Yes' : 'No',
    concealed: win.isConcealed ? 'Yes' : 'No',
    maximum: String(win.mostFaan),
  };
  for (const button of questions.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(chosen[button.dataset.question!] === button.value));
  }
}

function drawResult() {
  const score = scoreHand(hand, win);
  byId('total').textContent = String(score.total);
  byId('too-low').hidden = score.total >= FAAN_TO_WIN;
  byId('parts').innerHTML = partsHtml(score.parts);
  byId('cap').textContent = capExplanation(score);
  summary.textContent = summarize(score);
  showCopyState('ready');
}

async function copyResult() {
  const text = summary.textContent;
  const isWritten = await writeToClipboard(text);
  const isStillShown = text === summary.textContent && !screens.result.hidden;
  if (!isStillShown) return;
  showCopyState(isWritten ? 'copied' : 'failed');
  if (isWritten) copiedTimer = window.setTimeout(() => showCopyState('ready'), COPIED_MILLISECONDS);
}

async function writeToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function showCopyState(state: keyof typeof COPY_LABELS) {
  clearTimeout(copiedTimer);
  copyButton.textContent = COPY_LABELS[state];
  copyStatus.textContent = state === 'ready' ? '' : COPY_LABELS[state];
  blockedCopy.hidden = state !== 'failed';
}

function startOver() {
  hand = [];
  // The next hand is most likely at the same table.
  win = { ...createWin(), mostFaan: win.mostFaan };
  drawHand();
  open('tiles');
}

// The stylesheet uses it to keep focus above the bar.
function publishBarHeight() {
  const height = Math.max(...Object.values(bars).map((bar) => bar.offsetHeight));
  document.documentElement.style.setProperty('--bar-height', `${height}px`);
}

function byId(id: string): HTMLElement {
  return document.getElementById(id)!;
}
