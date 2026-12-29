import {
  addPeople,
  createBill,
  explain,
  explainLostSharers,
  removePerson,
  setPeopleCount,
  settle,
  shareWithEveryone,
  summarize,
  toggleSharer,
  type Item,
} from './bill.ts';
import { itemsHtml, owedListHtml, owedRowHtml, peopleHtml } from './view.ts';

const MOST_PEOPLE_IN_ROW = 4;
const COPIED_MILLISECONDS = 2500;
const OPENING_PAUSE_MILLISECONDS = 400;
const COPY_LABELS = { ready: 'Copy who owes what', copied: 'Copied', failed: 'Couldn’t copy' };

const totalBox = byId<HTMLInputElement>('total');
const countBox = byId<HTMLInputElement>('count');
const oneMoreButton = byId('one-more');
const people = byId('people');
const lostSharers = byId('lost-sharers');
const newNamesBox = byId<HTMLInputElement>('new-names');
const items = byId('items');
const addItemButton = byId('add-item');
const note = byId('note');
const bar = byId('bar');
const owedRow = byId('owed-row');
const owedList = byId('owed-list');
const listToggle = byId('toggle-list');
const copyButton = byId('copy');
const listCopyButton = byId('copy-from-list');
const blockedCopy = byId('blocked-copy');
const blockedText = byId<HTMLTextAreaElement>('blocked-text');
const copyStatus = byId('copy-status');

let bill = createBill();
let openItem: Item | undefined;
let openedAt = -Infinity;
let isListOpen = false;
let countRedraw = Promise.resolve();
// A copy that finishes after this has moved on is out of date.
let latestCopy = 0;
let copiedTimer: number | undefined;

const itemActions: Record<string, (item: Item, button: HTMLButtonElement) => void> = {
  open: startEditing,
  done: stopEditing,
  remove: removeItem,
  everyone: chooseEveryone,
  person: (item, button) => choosePerson(item, Number(button.dataset.person)),
};

totalBox.addEventListener('input', () => {
  bill.total = totalBox.value;
  drawAmounts();
});
countBox.addEventListener('change', applyTypedCount);
byId('one-fewer').addEventListener('click', () => changeCount(bill.people.length - 1));
oneMoreButton.addEventListener('click', () => changeCount(bill.people.length + 1));
people.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button) removePersonAt(Number(button.dataset.person));
});
byId('add-names').addEventListener('submit', (event) => {
  event.preventDefault();
  addTypedNames();
});
items.addEventListener('input', ({ target }) => {
  const { value, dataset } = target as HTMLInputElement;
  bill.items[Number(dataset.item)][dataset.control as 'name' | 'price'] = value;
  keepItemsInPlace(drawLostSharers);
  drawAmounts();
});
items.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button && !isJustOpened()) itemActions[button.dataset.control!](bill.items[Number(button.dataset.item)], button);
});
addItemButton.addEventListener('click', addItem);
for (const area of [items, addItemButton]) area.addEventListener('keydown', ignoreHeldEnter);
byId('clear').addEventListener('click', startOver);
listToggle.addEventListener('click', toggleList);
for (const button of [copyButton, listCopyButton]) button.addEventListener('click', () => copyWhoOwesWhat(button));
window.addEventListener('resize', fitBar);
// Fallback letters have other widths.
document.fonts.addEventListener('loadingdone', fitBar);

byId('bill').hidden = false;
bar.hidden = false;
drawBill();

// Opening an item and Done both move focus to another button, which a held Enter would then press.
function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.repeat && event.key === 'Enter') event.preventDefault();
}

function applyTypedCount() {
  const typedCount = Number.parseInt(countBox.value, 10);
  if (typedCount >= 1) setPeopleCount(bill, typedCount);
  countRedraw = afterPress(drawBill);
}

// A press elsewhere is what usually ends the typing. Drawing before it is over would move or replace what was
// pressed, and the browser would drop the click.
function afterPress(draw: () => void): Promise<void> {
  return new Promise((resolve) => {
    const drawAndResolve = () => {
      draw();
      resolve();
    };
    const isPressing = document.querySelector(':active') !== null;
    if (isPressing) window.addEventListener('mouseup', () => setTimeout(drawAndResolve), { once: true });
    else setTimeout(drawAndResolve);
  });
}

function changeCount(count: number) {
  setPeopleCount(bill, count);
  drawBill();
}

function removePersonAt(position: number) {
  removePerson(bill, bill.people[position]);
  drawBill();
  const samePlace = Math.min(position, bill.people.length - 1);
  moveFocus(document.getElementById(`remove-person-${samePlace}`) ?? oneMoreButton);
}

function addTypedNames() {
  addPeople(bill, newNamesBox.value);
  newNamesBox.value = '';
  drawBill();
  moveFocus(newNamesBox);
}

function addItem() {
  const item: Item = { name: '', price: '', sharers: new Set(), hasLostSharers: false };
  bill.items.push(item);
  unfold(item);
  moveFocus(itemControl(item, 'name'));
  drawAmounts();
}

// Starts at a button, because a focused box would raise a phone's keyboard.
function startEditing(item: Item) {
  unfold(item);
  // Folding a tall item above can push the start of this one off the screen.
  itemControl(item, 'name').scrollIntoView({ block: 'nearest' });
  moveFocus(itemControl(item, 'everyone'));
  openedAt = performance.now();
}

// Opening can scroll a choice to where the item was, and the second press of a double tap would change who had it.
function isJustOpened(): boolean {
  return performance.now() - openedAt < OPENING_PAUSE_MILLISECONDS;
}

function unfold(item: Item) {
  openItem = item;
  drawItems();
}

function itemControl(item: Item, control: string): HTMLElement {
  return byId(`item-${bill.items.indexOf(item)}-${control}`);
}

function stopEditing() {
  openItem = undefined;
  drawItems();
  moveFocus(addItemButton);
}

function removeItem(item: Item) {
  bill.items = bill.items.filter((other) => other !== item);
  stopEditing();
  drawAmounts();
}

function chooseEveryone(item: Item) {
  shareWithEveryone(item);
  drawChoice();
}

function choosePerson(item: Item, position: number) {
  const person = bill.people[position];
  // Typing a smaller number and then pressing someone it removed gets here before the redraw.
  if (!person) return;
  toggleSharer(item, person);
  drawChoice();
}

function drawChoice() {
  keepItemsInPlace(drawItems);
  drawAmounts();
}

// The line above the items can grow or go away, and the next tap must not land on something else.
function keepItemsInPlace(draw: () => void) {
  const topBefore = items.getBoundingClientRect().top;
  draw();
  window.scrollBy(0, items.getBoundingClientRect().top - topBefore);
}

function toggleList() {
  isListOpen = !isListOpen;
  fitBar();
}

async function copyWhoOwesWhat(pressedButton: HTMLElement) {
  const text = summarize(bill, settle(bill));
  const writing = writeToClipboard(text);
  // The press that copies can also end typing the count, and that redraw would put the button back.
  await countRedraw;
  const thisCopy = ++latestCopy;
  const isWritten = await writing;
  if (thisCopy !== latestCopy) return;
  if (isWritten) showCopied();
  else showBlockedCopy(text, pressedButton);
}

// Never rejects, so nothing goes unhandled while the redraw is awaited.
async function writeToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function showCopied() {
  showCopyState('copied');
  copiedTimer = window.setTimeout(() => showCopyState('ready'), COPIED_MILLISECONDS);
}

function showBlockedCopy(text: string, pressedButton: HTMLElement) {
  blockedText.value = text;
  blockedText.rows = bill.people.length + 1;
  showCopyState('failed');
  if (pressedButton === listCopyButton) revealBlockedText();
}

// The open list would hide it.
function revealBlockedText() {
  isListOpen = false;
  fitBar();
  moveFocus(blockedText);
}

function showCopyState(state: keyof typeof COPY_LABELS) {
  clearTimeout(copiedTimer);
  copyButton.textContent = listCopyButton.textContent = COPY_LABELS[state];
  copyStatus.textContent = state === 'ready' ? '' : COPY_LABELS[state];
  blockedCopy.hidden = state !== 'failed';
  publishBarHeight();
}

function forgetCopy() {
  latestCopy++;
  showCopyState('ready');
}

function startOver() {
  bill = createBill();
  openItem = undefined;
  isListOpen = false;
  totalBox.value = '';
  newNamesBox.value = '';
  drawBill();
}

function drawBill() {
  countBox.value = String(bill.people.length);
  redraw(people, peopleHtml(bill));
  drawItems();
  drawAmounts();
}

function drawItems() {
  redraw(items, itemsHtml(bill, openItem));
  drawLostSharers();
}

function drawLostSharers() {
  const explanation = explainLostSharers(bill);
  // Writing the same text again could make a screen reader repeat it.
  if (lostSharers.textContent !== explanation) lostSharers.textContent = explanation;
}

function drawAmounts() {
  const settlement = settle(bill);
  note.textContent = explain(settlement);
  note.classList.toggle('warning', settlement.ordered > settlement.total);
  owedRow.innerHTML = owedRowHtml(bill, settlement);
  owedList.innerHTML = owedListHtml(bill, settlement);
  copyButton.hidden = settlement.total === 0;
  forgetCopy();
  fitBar();
}

function fitBar() {
  labelListToggle();
  chooseRowOrList();
  listCopyButton.hidden = owedList.hidden || copyButton.hidden;
  publishBarHeight();
}

function labelListToggle() {
  listToggle.textContent = isListOpen ? 'Hide' : openListLabel(bill.people.length);
  listToggle.setAttribute('aria-expanded', String(isListOpen));
}

function openListLabel(peopleCount: number): string {
  return peopleCount === 1 ? 'See what 1 person owes' : `See what all ${peopleCount} people owe`;
}

function chooseRowOrList() {
  // Only a visible row can be measured.
  owedRow.hidden = false;
  const showsRow = bill.people.length <= MOST_PEOPLE_IN_ROW && !isAnyCellCut();
  owedRow.hidden = !showsRow;
  owedList.hidden = showsRow || !isListOpen;
  listToggle.hidden = showsRow;
}

function isAnyCellCut(): boolean {
  return [...owedRow.querySelectorAll('li')].some((cell) => cell.scrollWidth > cell.clientWidth);
}

// The stylesheet uses it to keep focus above the bar.
function publishBarHeight() {
  document.documentElement.style.setProperty('--bar-height', `${bar.offsetHeight}px`);
}

function redraw(container: HTMLElement, html: string) {
  const focused = document.activeElement as HTMLInputElement;
  const { id, selectionStart, selectionEnd } = focused;
  const willReplaceFocused = container.contains(focused);
  container.innerHTML = html;
  if (!willReplaceFocused) return;
  const replacement = document.getElementById(id);
  replacement?.focus({ preventScroll: true });
  if (replacement instanceof HTMLInputElement) replacement.setSelectionRange(selectionStart, selectionEnd);
}

// Scrolls only as far as needed, and not at all if the control already shows.
function moveFocus(control: HTMLElement) {
  control.focus({ preventScroll: true });
  control.scrollIntoView({ block: 'nearest' });
}

function byId<ElementType extends HTMLElement = HTMLElement>(id: string): ElementType {
  return document.getElementById(id) as ElementType;
}
