import { addPeople, createBill, explain, removePerson, setPeopleCount, settle, type Item } from './bill.ts';
import { itemsHtml, owedListHtml, owedRowHtml, peopleHtml } from './view.ts';

const MOST_PEOPLE_IN_ROW = 4;

const totalBox = byId<HTMLInputElement>('total');
const countBox = byId<HTMLInputElement>('count');
const oneMoreButton = byId('one-more');
const people = byId('people');
const newNamesBox = byId<HTMLInputElement>('new-names');
const items = byId('items');
const addItemButton = byId('add-item');
const note = byId('note');
const bar = byId('bar');
const owedRow = byId('owed-row');
const owedList = byId('owed-list');
const listToggle = byId('toggle-list');

let bill = createBill();
let openItem: Item | undefined;
let isListOpen = false;

const itemActions: Record<string, (item: Item, button: HTMLButtonElement) => void> = {
  open: startEditing,
  done: stopEditing,
  remove: removeItem,
  everyone: shareWithEveryone,
  person: (item, button) => togglePerson(item, Number(button.dataset.person)),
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
  drawAmounts();
});
items.addEventListener('click', ({ target }) => {
  const button = (target as Element).closest('button');
  if (button) itemActions[button.dataset.control!](bill.items[Number(button.dataset.item)], button);
});
addItemButton.addEventListener('click', addItem);
byId('clear').addEventListener('click', startOver);
listToggle.addEventListener('click', toggleList);
window.addEventListener('resize', fitBar);
// Fallback letters have other widths.
document.fonts.addEventListener('loadingdone', fitBar);

byId('bill').hidden = false;
bar.hidden = false;
drawBill();

function applyTypedCount() {
  const typedCount = Number.parseInt(countBox.value, 10);
  if (typedCount >= 1) setPeopleCount(bill, typedCount);
  afterPress(drawBill);
}

// A press elsewhere is what usually ends the typing. Drawing before it is over would move or replace what was
// pressed, and the browser would drop the click.
function afterPress(draw: () => void) {
  const isPressing = document.querySelector(':active') !== null;
  if (isPressing) window.addEventListener('mouseup', () => setTimeout(draw), { once: true });
  else setTimeout(draw);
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
  const item: Item = { name: '', price: '', sharers: new Set() };
  bill.items.push(item);
  startEditing(item);
  drawAmounts();
}

function startEditing(item: Item) {
  openItem = item;
  drawItems();
  moveFocus(byId(`item-${bill.items.indexOf(item)}-name`));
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

function shareWithEveryone({ sharers }: Item) {
  sharers.clear();
  drawItems();
  drawAmounts();
}

function togglePerson({ sharers }: Item, position: number) {
  const person = bill.people[position];
  // Typing a smaller number and then pressing someone it removed gets here before the redraw.
  if (!person) return;
  if (!sharers.delete(person)) sharers.add(person);
  drawItems();
  drawAmounts();
}

function toggleList() {
  isListOpen = !isListOpen;
  fitBar();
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
}

function drawAmounts() {
  const settlement = settle(bill);
  note.textContent = explain(settlement);
  note.classList.toggle('warning', settlement.ordered > settlement.total);
  owedRow.innerHTML = owedRowHtml(bill, settlement);
  owedList.innerHTML = owedListHtml(bill, settlement);
  fitBar();
}

function fitBar() {
  labelListToggle();
  chooseRowOrList();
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
  const focusedId = container.contains(document.activeElement) ? document.activeElement!.id : '';
  container.innerHTML = html;
  document.getElementById(focusedId)?.focus({ preventScroll: true });
}

// Scrolls only as far as needed, and not at all if the control already shows.
function moveFocus(control: HTMLElement) {
  control.focus({ preventScroll: true });
  control.scrollIntoView({ block: 'nearest' });
}

function byId<ElementType extends HTMLElement = HTMLElement>(id: string): ElementType {
  return document.getElementById(id) as ElementType;
}
