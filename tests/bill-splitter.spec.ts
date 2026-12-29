import { expect, test, type Locator, type Page } from '@playwright/test';
import { addItem, enterDinner, openBillSplitter, openItem, waitOutOpeningPause } from './support/bill-page.ts';
import { doubleTextSize, expectNoSidewaysScroll } from './support/page-checks.ts';

const longNames = [
  'Alexandria Montgomery-Fitzgerald', 'Christopher Vandenberg', 'Wolfeschlegelsteinhausen', 'Bartholomew Featherstonehaugh',
  'Leo', 'Kai Nakamura', 'Noor', 'Eli', 'Zoe Papadopoulou', 'Ravi Subramaniam', 'Iris', 'Theo',
];

const totalBox = (page: Page) => page.getByRole('textbox', { name: 'Total you paid, with tax and tip' });
const countBox = (page: Page) => page.getByRole('textbox', { name: 'Number of people' });
const namesBox = (page: Page) => page.getByRole('textbox', { name: 'Add names' });
const people = (page: Page) => page.getByRole('list', { name: 'People' }).getByRole('listitem');
const itemBox = (page: Page, number: number) => page.getByRole('textbox', { name: `Item ${number}`, exact: true });
const priceBox = (page: Page, number: number) => page.getByRole('textbox', { name: `Price of item ${number}`, exact: true });
const choice = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Who had item' }).getByRole('button', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const bar = (page: Page) => page.getByRole('region', { name: 'What each person owes' });
const amounts = (page: Page) => bar(page).getByRole('listitem');
const formCopyButton = (page: Page) => page.getByRole('main').getByRole('button', { name: /^(Copy who|Copied|Couldn’t)/ });
const barCopyButton = (page: Page) => bar(page).getByRole('button', { name: /^(Copy who|Copied|Couldn’t)/ });
const blockedMessage = (page: Page) => page.getByText('Your browser blocked it. Select this text and copy it instead.');
const blockedText = (page: Page) => page.getByRole('textbox', { name: 'Who owes what' });
const lostSharersLine = (page: Page) => page.getByRole('status').first();
const copyStatus = (page: Page) => page.getByRole('status').last();
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

const dinnerSummary = 'Total: $90.21\nJed: $26.63\nAna: $28.57\nSam: $35.01';
const twelveNames = longNames.join(', ');

async function addNames(page: Page, names: string) {
  await namesBox(page).fill(names);
  await namesBox(page).press('Enter');
}

async function typeCount(page: Page, count: string) {
  await countBox(page).selectText();
  await countBox(page).pressSequentially(count);
}

async function tabTo(page: Page, control: Locator) {
  const isFocused = () => control.evaluateAll((matches) => matches.includes(document.activeElement as HTMLElement));
  for (let presses = 0; presses < 30 && !(await isFocused()); presses++) await page.keyboard.press('Tab');
  await expect(control).toBeFocused();
}

async function expectStartingState(page: Page) {
  await expect(totalBox(page)).toHaveValue('');
  await expect(countBox(page)).toHaveValue('2');
  await expect(people(page)).toContainText(['Person 1', 'Person 2']);
  await expect(people(page)).toHaveCount(2);
  await expect(page.getByRole('main').getByRole('button', { name: '$' })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: /^Item/ })).toHaveCount(0);
  await expect(amounts(page)).toHaveText(['Person 1$0.00', 'Person 2$0.00']);
}

async function expectNothingCutInBar(page: Page) {
  const cutTexts = await bar(page).locator('li, li *').evaluateAll((parts) =>
    parts.filter((part) => part.scrollWidth > part.clientWidth).map((part) => part.textContent),
  );
  expect(cutTexts).toEqual([]);
}

test.use({ viewport: { width: 375, height: 780 } });

test('has a title and a heading', async ({ page }) => {
  await openBillSplitter(page);
  await expect(page).toHaveTitle('Bill splitter | Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bill splitter');
});

test('splits the known dinner', async ({ page }) => {
  await openBillSplitter(page);
  await enterDinner(page);
  await expect(amounts(page)).toHaveText(['Jed$26.63', 'Ana$28.57', 'Sam$35.01']);
  await expect(page.getByText(
    'The items add up to $70.00. The other $20.21 is tax, tip and fees, shared in proportion to what each person had.',
  )).toBeVisible();
});

test('starts empty', async ({ page }) => {
  await openBillSplitter(page);
  await expectStartingState(page);
});

test('splits evenly when there are no items', async ({ page }) => {
  await openBillSplitter(page);
  await totalBox(page).fill('100');
  await addNames(page, 'Ana, Ben, Cy');
  await expect(amounts(page)).toHaveText(['Ana$33.34', 'Ben$33.33', 'Cy$33.33']);
});

test('a new item belongs to everyone until someone is picked', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Ana, Ben');
  await button(page, 'Add an item').click();
  await expect(choice(page, 'Everyone')).toHaveAttribute('aria-pressed', 'true');
  await choice(page, 'Ana').click();
  await expect(choice(page, 'Ana')).toHaveAttribute('aria-pressed', 'true');
  await expect(choice(page, 'Everyone')).toHaveAttribute('aria-pressed', 'false');
  await choice(page, 'Everyone').click();
  await expect(choice(page, 'Everyone')).toHaveAttribute('aria-pressed', 'true');
  await expect(choice(page, 'Ana')).toHaveAttribute('aria-pressed', 'false');
});

test('only one item is open at a time', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Ana, Ben');
  await addItem(page, { name: 'Ramen', price: '17.5', sharers: ['Ana'] });
  await addItem(page, { name: 'Gyoza', price: '9.50' });
  await openItem(page, 'Ramen');
  await expect(priceBox(page, 1)).toHaveValue('17.5');
  await openItem(page, 'Gyoza');
  await expect(priceBox(page, 2)).toBeVisible();
  await expect(priceBox(page, 1)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ramen' })).toHaveText(/Ramen\s*\$17\.50\s*Ana/);
});

test('typing a new number of people keeps every name', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Jed, Ana, Sam');
  await typeCount(page, '12');
  await countBox(page).press('Enter');
  await expect(people(page)).toHaveCount(12);
  await expect(people(page)).toContainText(['Jed', 'Ana', 'Sam', 'Person 4']);
});

test('a negative number of people changes nothing', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Jed, Ana, Sam');
  await typeCount(page, '-3');
  await countBox(page).press('Enter');
  await expect(countBox(page)).toHaveValue('3');
  await expect(people(page)).toContainText(['Jed', 'Ana', 'Sam']);
  await expect(people(page)).toHaveCount(3);
});

for (const { way, removeSam } of [
  { way: 'one fewer', removeSam: (page: Page) => button(page, 'One fewer').click() },
  { way: 'the remove button', removeSam: (page: Page) => button(page, 'Remove Sam').click() },
  {
    way: 'a smaller number',
    removeSam: async (page: Page) => {
      await typeCount(page, '2');
      await countBox(page).press('Enter');
    },
  },
]) {
  test(`says when removing someone by ${way} leaves an item to everyone`, async ({ page }) => {
    await openBillSplitter(page);
    await enterDinner(page);
    await removeSam(page);
    await expect(lostSharersLine(page)).toHaveText(
      'Now shared by everyone, because nobody who had it is left: Udon.',
    );
  });
}

test('the line about an item left to everyone stays until someone chooses again', async ({ page }) => {
  await openBillSplitter(page);
  await enterDinner(page);
  await button(page, 'One fewer').click();
  await button(page, 'One more').click();
  await expect(lostSharersLine(page)).toContainText('Udon');
  await openItem(page, 'Udon');
  await expect(lostSharersLine(page)).toContainText('Udon');
  await choice(page, 'Ana').click();
  await expect(lostSharersLine(page)).toBeEmpty();
});

for (const { ending, end } of [
  { ending: 'removing the item', end: (page: Page) => button(page, 'Remove item 4').click() },
  { ending: 'clearing everything', end: (page: Page) => button(page, 'Clear everything').click() },
]) {
  test(`${ending} ends the line about it`, async ({ page }) => {
    await openBillSplitter(page);
    await enterDinner(page);
    await button(page, 'One fewer').click();
    await openItem(page, 'Udon');
    await expect(lostSharersLine(page)).toContainText('Udon');
    await end(page);
    await expect(lostSharersLine(page)).toBeEmpty();
  });
}

test('the buttons stay in place when choosing again ends the line above them', async ({ page }) => {
  await openBillSplitter(page);
  await enterDinner(page);
  await button(page, 'One fewer').click();
  await openItem(page, 'Udon');
  const top = async () => (await choice(page, 'Ana').boundingBox())!.y;
  await choice(page, 'Ana').scrollIntoViewIfNeeded();
  const topBefore = await top();
  await choice(page, 'Jed').click();
  await expect(lostSharersLine(page)).toBeEmpty();
  expect(Math.abs((await top()) - topBefore)).toBeLessThanOrEqual(1);
});

test('the line about items left to everyone follows their names, exactly as typed', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Ana, Ben');
  await addItem(page, { name: '', price: '5', sharers: ['Ben'] });
  await button(page, 'Remove Ben').click();
  await expect(lostSharersLine(page)).toHaveText(/: Item 1\.$/);
  await openItem(page, 'Item 1');
  await itemBox(page, 1).fill('<b>"Soup" & rice</b>');
  await expect(lostSharersLine(page)).toHaveText(/: <b>"Soup" & rice<\/b>\.$/);
  await expect(page.locator('main b')).toHaveCount(0);
});

test('the line about items left to everyone takes no space when empty', async ({ page }) => {
  await openBillSplitter(page);
  const list = (await page.getByRole('list', { name: 'People' }).boundingBox())!;
  const form = (await page.locator('#add-names').boundingBox())!;
  expect(form.y - (list.y + list.height)).toBeCloseTo(16);
});

test.describe('on a small phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('one person with a long name is not called people', async ({ page }) => {
    await openBillSplitter(page);
    await button(page, 'One fewer').click();
    await addNames(page, 'Alexandria Montgomery-Fitzgerald of Featherstonehaugh');
    await button(page, 'See what 1 person owes').click();
    await expect(amounts(page)).toHaveCount(1);
  });

  test('whole amounts for four people on a small phone', async ({ page }) => {
    await openBillSplitter(page);
    await addNames(page, 'Ana, Ben, Cy, Di');
    const listButton = button(page, 'See what all 4 people owe');
    for (const [total, share] of [['90', '$22.50'], ['800', '$200.00'], ['4900', '$1,225.00']]) {
      await totalBox(page).fill(total);
      if (await listButton.isVisible()) await listButton.click();
      await expect(amounts(page)).toHaveText(['Ana', 'Ben', 'Cy', 'Di'].map((name) => name + share));
      await expectNothingCutInBar(page);
    }
  });

  test('long names are shown whole', async ({ page }) => {
    await openBillSplitter(page);
    await totalBox(page).fill('406.60');
    await addNames(page, longNames.join(', '));
    await button(page, 'See what all 12 people owe').click();
    await expect(amounts(page)).toHaveCount(12);
    for (const [position, name] of longNames.entries()) await expect(amounts(page).nth(position)).toContainText(name);
    await expectNothingCutInBar(page);
    const overflows = await bar(page).locator('li, li *').evaluateAll((parts) =>
      parts.map((part) => getComputedStyle(part).textOverflow),
    );
    expect(new Set(overflows)).toEqual(new Set(['clip']));
    await expectNoSidewaysScroll(page);
  });

  test('a long item name left to everyone does not scroll sideways', async ({ page }) => {
    await openBillSplitter(page);
    await doubleTextSize(page);
    await addNames(page, 'Ana, Ben');
    await addItem(page, { name: 'Wolfeschlegelsteinhausenbergerdorff'.repeat(2), price: '5', sharers: ['Ben'] });
    await button(page, 'Remove Ben').click();
    await expect(lostSharersLine(page)).toContainText('Wolfe');
    await expectNoSidewaysScroll(page);
  });

  test('works with 99 people', async ({ page }) => {
    await openBillSplitter(page);
    await typeCount(page, '250');
    await countBox(page).press('Enter');
    await expect(countBox(page)).toHaveValue('99');
    await button(page, 'See what all 99 people owe').click();
    await expect(amounts(page)).toHaveCount(99);
    await expectNoSidewaysScroll(page);
    await amounts(page).last().scrollIntoViewIfNeeded();
    await expect(amounts(page).last()).toBeInViewport();
    await expect(amounts(page).first()).not.toBeInViewport();
    await expect(button(page, 'Hide')).toBeInViewport();
  });
});

for (const { width, height } of [{ width: 375, height: 780 }, { width: 1280, height: 800 }]) {
  test(`the open list shows all 12 long names at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openBillSplitter(page);
    await totalBox(page).fill('406.60');
    await addNames(page, twelveNames);
    await button(page, 'See what all 12 people owe').click();
    await expect(amounts(page).last()).toBeInViewport({ ratio: 1 });
  });
}

test('the open list leaves room for its buttons on a sideways phone', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await openBillSplitter(page);
  await totalBox(page).fill('406.60');
  await addNames(page, twelveNames);
  await button(page, 'See what all 12 people owe').click();
  await expect(button(page, 'Hide')).toBeInViewport({ ratio: 1 });
  await expect(barCopyButton(page)).toBeInViewport({ ratio: 1 });
});

test('the bar shows amounts directly only where every name fits', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Alexandria, Christopher, Bartholomew, Wolfgang');
  const listButton = button(page, 'See what all 4 people owe');
  await expect(listButton).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 780 });
  await expect(listButton).toBeHidden();
  await expect(amounts(page)).toHaveCount(4);
  await page.setViewportSize({ width: 375, height: 780 });
  await expect(listButton).toBeVisible();
});

test('names are shown exactly as typed', async ({ page }) => {
  await openBillSplitter(page);
  const names = ['<b>Al</b>', '"Jo" & Co'];
  await addNames(page, names.join(', '));
  await button(page, 'Add an item').click();
  for (const [position, name] of names.entries()) {
    await expect(people(page).nth(position)).toContainText(name);
    await expect(button(page, `Remove ${name}`)).toBeVisible();
    await expect(choice(page, name)).toBeVisible();
    await expect(amounts(page).nth(position)).toContainText(name);
  }
  await itemBox(page, 1).fill('<b>"Soup" & rice</b>');
  await choice(page, names[1]).click();
  await expect(itemBox(page, 1)).toHaveValue('<b>"Soup" & rice</b>');
  await button(page, 'Done').click();
  await expect(page.getByRole('button', { name: '<b>"Soup" & rice</b>' })).toContainText(names[1]);
  await expect(page.locator('main b, main img')).toHaveCount(0);
});

test.describe('on a short screen', () => {
  test.use({ viewport: { width: 375, height: 600 } });

  test('the bar never covers the control in focus', async ({ page }) => {
    await openBillSplitter(page);
    await enterDinner(page);
    await button(page, 'Add an item').click();
    await totalBox(page).focus();
    const isAtTheEnd = () => button(page, 'Clear everything').evaluate((end) => end === document.activeElement);
    for (let presses = 0; presses < 40 && !(await isAtTheEnd()); presses++) {
      await page.keyboard.press('Tab');
      const { name, focusedBottom } = await page.evaluate(() => {
        const focused = document.activeElement!;
        return { name: focused.outerHTML, focusedBottom: focused.getBoundingClientRect().bottom };
      });
      const barTop = (await bar(page).boundingBox())!.y;
      expect(focusedBottom, name).toBeLessThanOrEqual(barTop);
    }
    await expect(button(page, 'Clear everything')).toBeFocused();
  });
});

test('works with only the keyboard', async ({ page }) => {
  await openBillSplitter(page);
  await tabTo(page, totalBox(page));
  await page.keyboard.type('30');
  await tabTo(page, namesBox(page));
  await page.keyboard.type('Ana, Ben');
  await page.keyboard.press('Enter');
  await tabTo(page, button(page, 'Add an item'));
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ramen');
  await tabTo(page, priceBox(page, 1));
  await page.keyboard.type('20');
  await tabTo(page, choice(page, 'Ben'));
  await page.keyboard.press('Space');
  await expect(amounts(page)).toHaveText(['Ana$0.00', 'Ben$30.00']);
});

test('focus outlines stand out in the form and in the bar', async ({ page }) => {
  const [blue, gold] = ['rgb(94, 129, 172)', 'rgb(235, 203, 139)'];
  await openBillSplitter(page);
  await typeCount(page, '5');
  await tabTo(page, button(page, 'One more'));
  await expect(button(page, 'One more')).toHaveCSS('outline-color', blue);
  const listButton = button(page, 'See what all 5 people owe');
  await tabTo(page, listButton);
  await expect(listButton).toHaveCSS('outline-color', gold);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Tab');
  const list = page.getByRole('group', { name: 'Amounts' });
  await expect(list).toBeFocused();
  await expect(list).toHaveCSS('outline-color', gold);
});

test('keeps focus after a change', async ({ page }) => {
  await openBillSplitter(page);
  await button(page, 'One more').click();
  await expect(button(page, 'One more')).toBeFocused();
  await button(page, 'Add an item').click();
  await expect(itemBox(page, 1)).toBeFocused();
  await choice(page, 'Person 2').click();
  await expect(choice(page, 'Person 2')).toBeFocused();
  await button(page, 'Remove item 1').click();
  await expect(button(page, 'Add an item')).toBeFocused();
});

test('an existing item opens at who had it, one step from its price', async ({ page }) => {
  await openBillSplitter(page);
  await addItem(page, { name: 'Ramen', price: '17.50' });
  await tabTo(page, page.getByRole('button', { name: 'Ramen' }));
  await page.keyboard.press('Enter');
  await expect(choice(page, 'Everyone')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(priceBox(page, 1)).toBeFocused();
});

test('holding Enter to open an item keeps who had it', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Ana, Ben');
  await addItem(page, { name: 'Ramen', price: '17.50', sharers: ['Ana'] });
  await page.getByRole('button', { name: 'Ramen' }).focus();
  await page.keyboard.down('Enter');
  await expect(choice(page, 'Everyone')).toBeFocused();
  await waitOutOpeningPause(page);
  // A second press without letting go is what the browser sees as a repeat.
  await page.keyboard.down('Enter');
  await expect(choice(page, 'Ana')).toHaveAttribute('aria-pressed', 'true');
});

test('holding Enter on Done adds no item', async ({ page }) => {
  await openBillSplitter(page);
  await button(page, 'Add an item').click();
  await button(page, 'Done').focus();
  await page.keyboard.down('Enter');
  await expect(button(page, 'Add an item')).toBeFocused();
  await page.keyboard.down('Enter');
  await expect(button(page, 'Add an item')).toBeFocused();
  await expect(page.getByRole('textbox', { name: /^Item/ })).toHaveCount(0);
});

for (const { device, viewport, pressTwice } of [
  {
    device: 'mouse',
    viewport: { width: 1280, height: 800 },
    pressTwice: (page: Page, x: number, y: number) => page.mouse.dblclick(x, y, { delay: 40 }),
  },
  {
    device: 'finger',
    viewport: { width: 375, height: 780 },
    pressTwice: async (page: Page, x: number, y: number) => {
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
    },
  },
]) {
  test.describe(`a double press with a ${device}`, () => {
    test.use({ viewport, hasTouch: device === 'finger' });

    test(`on an item right above the bar only opens it with a ${device}`, async ({ page }) => {
      await openBillSplitter(page);
      await addNames(page, 'Ana, Ben');
      for (const name of ['Ramen', 'Gyoza', 'Udon', 'Sake', 'Tea']) {
        await addItem(page, { name, price: '5', sharers: ['Ana'] });
      }
      const folded = page.getByRole('button', { name: 'Udon' });
      const barTop = (await bar(page).boundingBox())!.y;
      await folded.evaluate((item, top) => window.scrollBy(0, item.getBoundingClientRect().bottom - top), barTop);
      const { x, y, height } = (await folded.boundingBox())!;
      expect(Math.abs(y + height - barTop)).toBeLessThanOrEqual(1);
      await pressTwice(page, x + 30, y + height / 2);
      await expect(itemBox(page, 3)).toBeVisible();
      await expect(choice(page, 'Ana')).toHaveAttribute('aria-pressed', 'true');
      await expect(choice(page, 'Ben')).toHaveAttribute('aria-pressed', 'false');
    });
  });
}

test('someone can be picked soon after an item opens', async ({ page }) => {
  await openBillSplitter(page);
  await addItem(page, { name: 'Ramen', price: '17.50' });
  await openItem(page, 'Ramen');
  await choice(page, 'Person 2').click();
  await expect(choice(page, 'Person 2')).toHaveAttribute('aria-pressed', 'true');
});

test('quick presses on one person pick and unpick them, even in a new item', async ({ page }) => {
  await openBillSplitter(page);
  await button(page, 'Add an item').click();
  const pressedStates = await choice(page, 'Person 2').evaluate((person) => {
    const press = () => {
      document.getElementById(person.id)!.click();
      return document.getElementById(person.id)!.ariaPressed;
    };
    return [press(), press(), press()];
  });
  expect(pressedStates).toEqual(['true', 'false', 'true']);
});

test('opening an item below a tall open one keeps its name in view', async ({ page }) => {
  await openBillSplitter(page);
  await typeCount(page, '60');
  await countBox(page).press('Enter');
  await addItem(page, { name: 'Ramen', price: '17.50' });
  await addItem(page, { name: 'Gyoza', price: '9.50' });
  await openItem(page, 'Ramen');
  await openItem(page, 'Gyoza');
  await expect(choice(page, 'Everyone')).toBeInViewport({ ratio: 1 });
  await expect(itemBox(page, 2)).toBeInViewport({ ratio: 1 });
});

test('a click that ends typing the count keeps the caret where it was put', async ({ page }) => {
  await openBillSplitter(page);
  await button(page, 'Add an item').click();
  await priceBox(page, 1).fill('17');
  await typeCount(page, '12');
  const { width, height } = (await priceBox(page, 1).boundingBox())!;
  await priceBox(page, 1).click({ position: { x: width - 5, y: height / 2 } });
  await expect(people(page)).toHaveCount(12);
  await page.keyboard.type('5');
  await expect(priceBox(page, 1)).toHaveValue('175');
});

test('picked buttons stand out in high-contrast mode', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openBillSplitter(page);
  await addNames(page, 'Ana, Ben');
  await button(page, 'Add an item').click();
  // Backgrounds differ in computed style even where they look the same, so the letters are compared.
  const letterColor = (name: string) => choice(page, name).evaluate((control) => getComputedStyle(control).color);
  expect(await letterColor('Everyone')).not.toBe(await letterColor('Ana'));
  await choice(page, 'Ana').click();
  expect(await letterColor('Ana')).not.toBe(await letterColor('Ben'));
  // Otherwise the browser puts a page-colored box behind the letters, which hides them.
  await expect(choice(page, 'Ana')).toHaveCSS('forced-color-adjust', 'none');
});

test('removing people keeps focus nearby', async ({ page }) => {
  await openBillSplitter(page);
  await addNames(page, 'Ana, Ben, Cy');
  await button(page, 'Remove Ana').click();
  await expect(button(page, 'Remove Ben')).toBeFocused();
  await button(page, 'Remove Cy').click();
  await expect(people(page)).toHaveText(['Ben']);
  await expect(button(page, 'One more')).toBeFocused();
});

// Leaving the count box applies the number, which moves everything below it.
for (const { device, hasTouch } of [{ device: 'mouse', hasTouch: false }, { device: 'finger', hasTouch: true }]) {
  test.describe(`with a ${device}`, () => {
    test.use({ hasTouch });

    test(`the press that ends typing the count still works with a ${device}`, async ({ page }) => {
      await openBillSplitter(page);
      await typeCount(page, '12');
      const { x, y, width, height } = (await button(page, 'Add an item').boundingBox())!;
      const [middleX, middleY] = [x + width / 2, y + height / 2];
      if (hasTouch) await page.touchscreen.tap(middleX, middleY);
      else await page.mouse.click(middleX, middleY, { delay: 100 });
      await expect(people(page)).toHaveCount(12);
      await expect(itemBox(page, 1)).toBeFocused();
    });
  });
}

test('clear everything starts over', async ({ page }) => {
  await openBillSplitter(page);
  await enterDinner(page);
  await button(page, 'Clear everything').click();
  await expectStartingState(page);
});

test('a refresh starts over, and typing sends and stores nothing', async ({ page }) => {
  await openBillSplitter(page);
  await page.waitForLoadState('networkidle');
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await enterDinner(page);
  await openItem(page, 'Ramen');
  expect(requests).toEqual([]);
  expect(page.url()).not.toMatch(/[?#]/);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
  await expect(page.locator('input:not([autocomplete="off"])')).toHaveCount(0);
  await page.reload();
  await expectStartingState(page);
});

for (const width of [320, 375]) {
  test(`does not scroll sideways at ${width} px with text at twice the size`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await openBillSplitter(page);
    await doubleTextSize(page);
    await enterDinner(page);
    await openItem(page, 'Ramen');
    await expectNoSidewaysScroll(page);
  });
}

test.describe('copying who owes what', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  const blockedClipboards = [
    {
      browser: 'refuses to write',
      block: () => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
      },
    },
    { browser: 'has no clipboard', block: () => Object.defineProperty(navigator, 'clipboard', { value: undefined }) },
  ];

  test('copies who owes what', async ({ page }) => {
    await openBillSplitter(page);
    await enterDinner(page);
    await formCopyButton(page).click();
    await expect(formCopyButton(page)).toHaveText('Copied');
    await expect(copyStatus(page)).toHaveText('Copied');
    await expect(formCopyButton(page)).toBeFocused();
    expect(await clipboard(page)).toBe(dinnerSummary);
    await expect(formCopyButton(page)).toHaveText('Copy who owes what', { timeout: 4000 });
    await expect(copyStatus(page)).toHaveText('');
  });

  test('a second copy restarts the time', async ({ page }) => {
    await page.clock.install();
    await openBillSplitter(page);
    await totalBox(page).fill('10');
    await formCopyButton(page).click();
    await expect(formCopyButton(page)).toHaveText('Copied');
    await page.clock.runFor(2000);
    await formCopyButton(page).click();
    await page.clock.runFor(2000);
    await expect(formCopyButton(page)).toHaveText('Copied');
    await page.clock.runFor(600);
    await expect(formCopyButton(page)).toHaveText('Copy who owes what');
  });

  test('copies from the open list too', async ({ page }) => {
    await openBillSplitter(page);
    await totalBox(page).fill('406.60');
    await addNames(page, twelveNames);
    await expect(barCopyButton(page)).toBeHidden();
    await button(page, 'See what all 12 people owe').click();
    await barCopyButton(page).click();
    await expect(barCopyButton(page)).toHaveText('Copied');
    await expect(formCopyButton(page)).toHaveText('Copied');
    await expect(barCopyButton(page)).toBeFocused();
    expect((await clipboard(page)).split('\n')).toHaveLength(13);
    await button(page, 'Hide').click();
    await expect(barCopyButton(page)).toBeHidden();
  });

  test('a change resets the button', async ({ page }) => {
    await openBillSplitter(page);
    await enterDinner(page);
    await formCopyButton(page).click();
    await expect(formCopyButton(page)).toHaveText('Copied');
    await totalBox(page).fill('100');
    await expect(formCopyButton(page)).toHaveText('Copy who owes what', { timeout: 500 });
    await formCopyButton(page).click();
    await expect(formCopyButton(page)).toHaveText('Copied');
    expect(await clipboard(page)).toMatch(/^Total: \$100\.00\nJed: /);
  });

  test('a result that arrives after a change is ignored', async ({ page }) => {
    await openBillSplitter(page);
    await totalBox(page).fill('10');
    await page.evaluate(() => {
      navigator.clipboard.writeText = () =>
        new Promise((resolve) => Object.assign(window, { finishCopying: resolve }));
    });
    await formCopyButton(page).click();
    await totalBox(page).fill('20');
    await page.evaluate(() => (window as unknown as { finishCopying: () => void }).finishCopying());
    await expect(formCopyButton(page)).toHaveText('Copy who owes what');
    await expect(copyStatus(page)).toHaveText('');
  });

  test('the press that ends typing the count still says it copied', async ({ page }) => {
    await openBillSplitter(page);
    await totalBox(page).fill('90');
    await typeCount(page, '3');
    await formCopyButton(page).click({ delay: 100 });
    await expect(people(page)).toHaveCount(3);
    await expect(formCopyButton(page)).toHaveText('Copied');
    expect(await clipboard(page)).toBe('Total: $90.00\nPerson 1: $30.00\nPerson 2: $30.00\nPerson 3: $30.00');
  });

  test('nothing to copy yet', async ({ page }) => {
    await openBillSplitter(page);
    await expect(formCopyButton(page)).toBeHidden();
    await addNames(page, twelveNames);
    await button(page, 'See what all 12 people owe').click();
    await expect(barCopyButton(page)).toBeHidden();
  });

  for (const { browser, block } of blockedClipboards) {
    test(`shows the text when the browser ${browser}`, async ({ page }) => {
      await openBillSplitter(page);
      await enterDinner(page);
      await page.evaluate(block);
      await formCopyButton(page).click();
      await expect(formCopyButton(page)).toHaveText('Couldn’t copy');
      await expect(copyStatus(page)).toHaveText('Couldn’t copy');
      await expect(formCopyButton(page)).toBeFocused();
      await expect(blockedMessage(page)).toBeVisible();
      await expect(blockedText(page)).toHaveValue(dinnerSummary);
      await expect(blockedText(page)).not.toBeEditable();
      await totalBox(page).fill('100');
      await expect(blockedText(page)).toBeHidden();
      await expect(blockedMessage(page)).toBeHidden();
      await expect(formCopyButton(page)).toHaveText('Copy who owes what');
    });
  }

  test('a blocked copy from the open list closes it and moves to the text', async ({ page }) => {
    await openBillSplitter(page);
    await totalBox(page).fill('406.60');
    await addNames(page, twelveNames);
    await page.evaluate(blockedClipboards[0].block);
    await button(page, 'See what all 12 people owe').click();
    await barCopyButton(page).click();
    await expect(blockedText(page)).toBeFocused();
    await expect(blockedText(page)).toBeInViewport();
    await expect(button(page, 'See what all 12 people owe')).toBeVisible();
    await expect(barCopyButton(page)).toBeHidden();
  });

  test('copying sends nothing', async ({ page }) => {
    await openBillSplitter(page);
    await page.waitForLoadState('networkidle');
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await enterDinner(page);
    await formCopyButton(page).click();
    await expect(formCopyButton(page)).toHaveText('Copied');
    expect(requests).toEqual([]);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('says it needs JavaScript', async ({ page }) => {
    await page.goto('/apps/bill-splitter/');
    // getByText ignores everything inside a noscript element.
    const message = page.getByRole('main').getByRole('paragraph');
    await expect(message).toHaveText('The bill splitter needs JavaScript, because it works everything out in your browser.');
    await expect(message).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button')).toHaveCount(0);
  });
});
