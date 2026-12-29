import { displayName, formatMoney, parseCents, type Bill, type Item, type Settlement } from './bill.ts';

const PERSON_COLORS = ['#a3be8c', '#88c0d0', '#ebcb8b', '#b48ead', '#d08770', '#8fbcbb', '#81a1c1', '#a9b4c6'];
const LONGEST_NAME_IN_TWO_COLUMNS = 11;

export function peopleHtml(bill: Bill): string {
  const canRemove = bill.people.length > 1;
  return bill.people
    .map((person, position) => {
      const name = escapeHtml(displayName(bill, person));
      const removeButton = `<button type="button" id="remove-person-${position}" data-person="${position}" aria-label="Remove ${name}">×</button>`;
      return `<li class="${person.name ? '' : 'unnamed'}"><span>${name}</span>${canRemove ? removeButton : ''}</li>`;
    })
    .join('');
}

export function itemsHtml(bill: Bill, openItem: Item | undefined): string {
  return bill.items
    .map((item, position) => (item === openItem ? openItemHtml(bill, position) : foldedItemHtml(bill, position)))
    .join('');
}

function foldedItemHtml(bill: Bill, position: number): string {
  const item = bill.items[position];
  return `<div class="item">
    <button type="button" class="folded" ${controlAttributes(position, 'open')}>
      <span class="item-name">${escapeHtml(item.name || defaultItemName(position))}</span>
      <span>${formatMoney(parseCents(item.price))}</span>
      <small>${sharersHtml(bill, item)}</small>
    </button>
  </div>`;
}

function sharersHtml(bill: Bill, item: Item): string {
  if (item.sharers.size === 0) return 'Everyone';
  return bill.people
    .map((person, position) => {
      const tag = `<span class="tag" ${colorAttribute(position)}>${escapeHtml(displayName(bill, person))}</span>`;
      return item.sharers.has(person) ? tag : '';
    })
    .filter(Boolean)
    .join(' ');
}

function openItemHtml(bill: Bill, position: number): string {
  const item = bill.items[position];
  const label = defaultItemName(position);
  return `<div class="item open">
    <div class="item-line">
      <span class="box">
        <input ${controlAttributes(position, 'name')} aria-label="${label}" placeholder="${label}" value="${escapeHtml(item.name)}" autocomplete="off">
      </span>
      <span class="box">
        <span aria-hidden="true">$</span>
        <input ${controlAttributes(position, 'price')} aria-label="Price of item ${position + 1}" inputmode="decimal" maxlength="10" placeholder="0.00" value="${escapeHtml(item.price)}" autocomplete="off">
      </span>
    </div>
    <div class="choices" role="group" aria-label="Who had item ${position + 1}">
      <button type="button" ${controlAttributes(position, 'everyone')} aria-pressed="${item.sharers.size === 0}">Everyone</button>
      ${personChoicesHtml(bill, position)}
    </div>
    <div class="ends">
      <button type="button" class="plain" ${controlAttributes(position, 'done')}>Done</button>
      <button type="button" class="plain" ${controlAttributes(position, 'remove')} aria-label="Remove item ${position + 1}">Remove</button>
    </div>
  </div>`;
}

function personChoicesHtml(bill: Bill, itemPosition: number): string {
  const { sharers } = bill.items[itemPosition];
  return bill.people
    .map((person, position) => {
      const attributes = `id="item-${itemPosition}-person-${position}" data-item="${itemPosition}" data-control="person" data-person="${position}"`;
      return `<button type="button" ${attributes} aria-pressed="${sharers.has(person)}" ${colorAttribute(position)}>${escapeHtml(displayName(bill, person))}</button>`;
    })
    .join('');
}

export function owedRowHtml(bill: Bill, settlement: Settlement): string {
  const cells = bill.people.map(
    (person, position) =>
      `<li ${colorAttribute(position)}>${escapeHtml(displayName(bill, person))}<strong>${formatMoney(settlement.shares[position])}</strong></li>`,
  );
  return `<ul class="owed-row">${cells.join('')}</ul>`;
}

export function owedListHtml(bill: Bill, settlement: Settlement): string {
  const hasLongName = bill.people.some((person) => displayName(bill, person).length > LONGEST_NAME_IN_TWO_COLUMNS);
  const rows = bill.people.map(
    (person, position) =>
      `<li ${colorAttribute(position)}><span>${escapeHtml(displayName(bill, person))}</span><span>${formatMoney(settlement.shares[position])}</span></li>`,
  );
  return `<ul class="owed-list${hasLongName ? ' one-column' : ''}">${rows.join('')}</ul>`;
}

function defaultItemName(position: number): string {
  return `Item ${position + 1}`;
}

// The id lets focus return to the same control after a redraw.
function controlAttributes(itemPosition: number, control: string): string {
  return `id="item-${itemPosition}-${control}" data-item="${itemPosition}" data-control="${control}"`;
}

function colorAttribute(position: number): string {
  return `style="--person:${PERSON_COLORS[position % PERSON_COLORS.length]}"`;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (symbol) => `&#${symbol.charCodeAt(0)};`);
}
