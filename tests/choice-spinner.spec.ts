import { expect, test, type Page } from '@playwright/test';
import { doubleTextSize, expectLightAndSelfContained, expectNoSidewaysScroll, tabTo } from './support/page-checks.ts';

const ADDRESS = '/apps/choice-spinner/';
const LUNCHES = ['Ramen', 'Tacos', 'Pizza'];

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const lines = (page: Page) => page.getByRole('list', { name: 'Choices' }).getByRole('listitem');
const nameBoxes = (page: Page) => page.getByRole('list', { name: 'Choices' }).getByRole('textbox');
const line = (page: Page, position: number) => lines(page).nth(position);
const reel = (page: Page) => page.locator('#reel');
const status = (page: Page) => page.locator('#status');
const picks = (page: Page) => page.getByRole('list', { name: 'Picked so far' }).getByRole('listitem');
const takeOut = (page: Page) => page.getByRole('checkbox', { name: 'Take each pick out before the next spin' });
const names = (page: Page) => nameBoxes(page).evaluateAll((boxes) => boxes.map((box) => (box as HTMLInputElement).value));
const numbered = (count: number) => Array.from({ length: count }, (_, position) => `Ticket ${position + 1}`);

async function paste(page: Page, position: number, text: string) {
  await nameBoxes(page).nth(position).evaluate((box, pasted) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text', pasted);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, text);
}

async function openWith(page: Page, choices = LUNCHES) {
  await page.goto(ADDRESS);
  await paste(page, 0, choices.join('\n'));
  if (choices.length < 100) await nameBoxes(page).last().press('Backspace');
  await expect(lines(page)).toHaveCount(choices.length);
}

async function spin(page: Page, label = 'Spin') {
  await button(page, label).click();
  await expect(status(page)).toContainText('chance');
}

// The name drawn on the line that the reel stopped on.
const nameAtPointer = (page: Page) => reel(page).evaluate((element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return document.elementsFromPoint(left + width / 2, top + height / 2).find((each) => each.matches('.reel-row'))?.textContent;
});

test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } });

test('starts with two empty lines', async ({ page }) => {
  await page.goto(ADDRESS);
  await expect(page).toHaveTitle('Choice spinner | Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choice spinner');
  await expect(lines(page)).toHaveCount(2);
  await expect(page.getByText('Add at least two choices')).toBeVisible();
  await expect(page.getByText('0 of 100 choices')).toBeVisible();
  await expect(page.getByText('Picked so far')).toBeHidden();
});

test('leads to the first empty line until there is something to spin', async ({ page }) => {
  await page.goto(ADDRESS);
  await nameBoxes(page).first().fill('Ramen');
  await button(page, 'Add your choices').click();
  await expect(nameBoxes(page).nth(1)).toBeFocused();
  await page.keyboard.type('Tacos');
  await expect(button(page, 'Spin')).toBeVisible();
});

test.describe('the list', () => {
  test('Enter starts a new line, and Backspace removes an empty one', async ({ page }) => {
    await page.goto(ADDRESS);
    await nameBoxes(page).first().click();
    await page.keyboard.type('Ramen');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Tacos');
    expect(await names(page)).toEqual(['Ramen', 'Tacos', '']);
    await nameBoxes(page).last().press('Backspace');
    expect(await names(page)).toEqual(['Ramen', 'Tacos']);
    await expect(nameBoxes(page).last()).toBeFocused();
  });

  test('a pasted list becomes one choice per line', async ({ page }) => {
    await page.goto(ADDRESS);
    await paste(page, 0, 'Ramen\nFish, chips\n\nTacos\n');
    expect(await names(page)).toEqual(['Ramen', 'Fish, chips', 'Tacos', '']);
    await expect(page.getByText('3 of 100 choices')).toBeVisible();
  });

  test('stops at 100 choices and says so', async ({ page }) => {
    await page.goto(ADDRESS);
    await paste(page, 0, numbered(120).join('\n'));
    await expect(lines(page)).toHaveCount(100);
    await expect(page.getByText('That’s the most it can hold, so some were left out.')).toBeVisible();
    await expect(button(page, 'Add a choice')).toHaveAttribute('aria-disabled', 'true');
    await nameBoxes(page).last().press('Enter');
    await expect(lines(page)).toHaveCount(100);
  });

  test('shows how likely each choice is', async ({ page }) => {
    await openWith(page);
    await expect(line(page, 0)).toContainText('33% chance');
    await button(page, 'Ramen more likely').click();
    await button(page, 'Ramen more likely').click();
    await expect(line(page, 0)).toContainText('60% chance');
    await expect(line(page, 0)).toContainText('×3');
    await expect(line(page, 1)).toContainText('20% chance');
    await expect(button(page, 'Ramen more likely')).toBeFocused();
    await button(page, 'Ramen less likely').click();
    await expect(line(page, 0)).toContainText('50% chance');
    await expect(button(page, 'Tacos less likely')).toHaveAttribute('aria-disabled', 'true');
  });

  test('a choice without a name is left out', async ({ page }) => {
    await openWith(page);
    await nameBoxes(page).nth(1).fill('  ');
    await expect(line(page, 1)).not.toContainText('chance');
    await expect(line(page, 0)).toContainText('50% chance');
    await expect(page.getByText('2 of 100 choices')).toBeVisible();
  });

  test('removes a choice and brings it back', async ({ page }) => {
    await openWith(page);
    await button(page, 'Tacos more likely').click();
    await button(page, 'Remove Tacos').click();
    expect(await names(page)).toEqual(['Ramen', 'Pizza']);
    await expect(button(page, 'Remove Pizza')).toBeFocused();
    await expect(page.getByText('Removed Tacos.')).toBeVisible();
    await button(page, 'Undo').click();
    expect(await names(page)).toEqual(LUNCHES);
    await expect(line(page, 1)).toContainText('×2');
    await expect(button(page, 'Remove Tacos')).toBeFocused();
    await expect(button(page, 'Undo')).toBeHidden();
  });

  test('removes everything and brings it back', async ({ page }) => {
    await openWith(page);
    await button(page, 'Remove all').click();
    await expect(page.getByText('0 of 100 choices')).toBeVisible();
    await button(page, 'Undo').click();
    expect(await names(page)).toEqual(LUNCHES);
  });

  test('another change ends Undo, so it can’t throw that change away', async ({ page }) => {
    await openWith(page);
    await button(page, 'Remove Tacos').click();
    await button(page, 'Ramen more likely').click();
    await expect(button(page, 'Undo')).toBeHidden();
  });

  test('shows names as they are typed', async ({ page }) => {
    const awkward = '<b>Fish</b> & "chips"';
    await openWith(page, [awkward, 'Tacos']);
    await button(page, 'Remove Tacos').click();
    await button(page, 'Undo').click();
    expect(await names(page)).toEqual([awkward, 'Tacos']);
    await expect(reel(page)).toContainText(awkward);
  });
});

test.describe('spinning', () => {
  test('lands on the choice it announces', async ({ page }) => {
    await openWith(page, numbered(100));
    await spin(page);
    for (let spins = 0; spins < 5; spins++) {
      const picked = (await nameAtPointer(page))!;
      await expect(status(page)).toHaveText(`${picked}. It had a 1% chance.`);
      await expect(picks(page).last()).toHaveText(picked);
      await button(page, 'Spin again').click();
    }
  });

  test('lands on the right choice when chances differ', async ({ page }) => {
    await openWith(page);
    for (let taps = 0; taps < 9; taps++) await button(page, 'Tacos more likely').click();
    await spin(page);
    for (let spins = 0; spins < 5; spins++) {
      await expect(status(page)).toContainText(`${await nameAtPointer(page)}. It had a`);
      await button(page, 'Spin again').click();
    }
  });

  test('brings the reel back into view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await openWith(page, numbered(100));
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(reel(page)).not.toBeInViewport();
    await spin(page);
    await expect(reel(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#odds')).toBeInViewport({ ratio: 1 });
  });

  test('changing the list clears the result but keeps the picks', async ({ page }) => {
    await openWith(page);
    await spin(page);
    await button(page, 'Ramen more likely').click();
    await expect(status(page)).toBeEmpty();
    await expect(button(page, 'Spin')).toBeVisible();
    await expect(picks(page)).toHaveCount(1);
  });

  test('works with only a keyboard', async ({ page }) => {
    await openWith(page);
    await tabTo(page, button(page, 'Spin'));
    await page.keyboard.press('Enter');
    await expect(picks(page)).toHaveCount(1);
    await expect(button(page, 'Spin again')).toBeFocused();
  });
});

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('spins for a few seconds before it lands', async ({ page }) => {
    await page.clock.install();
    await openWith(page);
    await button(page, 'Spin').click();
    await page.clock.runFor(1000);
    const early = await reel(page).innerHTML();
    await expect(button(page, 'Spinning…')).toHaveAttribute('aria-disabled', 'true');
    await expect(status(page)).toBeEmpty();
    await expect(page.locator('#editor')).toHaveJSProperty('inert', true);
    await page.clock.runFor(1000);
    expect(await reel(page).innerHTML()).not.toBe(early);
    await button(page, 'Spinning…').click({ force: true });
    await page.clock.runFor(4000);
    await expect(picks(page)).toHaveCount(1);
    await expect(status(page)).toContainText(`${await nameAtPointer(page)}. It had a 33% chance.`);
    await expect(page.locator('#editor')).toHaveJSProperty('inert', false);
  });
});

test.describe('taking picks out', () => {
  test('draws every choice once, then puts everything back', async ({ page }) => {
    await openWith(page);
    await takeOut(page).check();
    await spin(page);
    await button(page, 'Spin again').click();
    await expect(page.getByText('3 of 100 choices, 1 taken out')).toBeVisible();
    await expect(lines(page).filter({ hasText: 'Taken out' })).toHaveCount(1);
    await button(page, 'Spin again').click();
    await expect(picks(page)).toHaveCount(3);
    expect((await picks(page).allTextContents()).toSorted()).toEqual(LUNCHES.toSorted());
    await button(page, 'Put everything back').click();
    await expect(page.getByText('3 of 100 choices', { exact: true })).toBeVisible();
    await expect(page.getByText('Picked so far')).toBeHidden();
    await expect(button(page, 'Spin')).toBeVisible();
  });

  test('turning it off puts the picks back in play', async ({ page }) => {
    await openWith(page);
    await takeOut(page).check();
    await spin(page);
    await button(page, 'Spin again').click();
    await takeOut(page).uncheck();
    await expect(page.getByText('3 of 100 choices', { exact: true })).toBeVisible();
    await expect(picks(page)).toHaveCount(2);
  });

  test('clears the picks', async ({ page }) => {
    await openWith(page);
    await spin(page);
    await button(page, 'Clear picks').click();
    await expect(page.getByText('Picked so far')).toBeHidden();
    await expect(button(page, 'Spin')).toBeFocused();
  });
});

test('a refresh clears everything', async ({ page }) => {
  await openWith(page);
  await page.reload();
  expect(await names(page)).toEqual(['', '']);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('is light and sends nothing', async ({ page, baseURL }) => {
  await expectLightAndSelfContained(page, ADDRESS, baseURL!);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await paste(page, 0, LUNCHES.join('\n'));
  await spin(page);
  await page.waitForLoadState('networkidle');
  expect(requests).toEqual([]);
});

for (const { width, isDoubled } of [
  { width: 320, isDoubled: false },
  { width: 320, isDoubled: true },
  { width: 1000, isDoubled: false },
  { width: 1920, isDoubled: false },
]) {
  test(`never scrolls sideways at ${width} px${isDoubled ? ' with text at twice the size' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await openWith(page, ['An unusually long choice with quite a few words in it', 'W'.repeat(60), 'Pizza']);
    if (isDoubled) await doubleTextSize(page);
    await expectNoSidewaysScroll(page);
    await spin(page);
    await button(page, 'Remove Pizza').click();
    await expectNoSidewaysScroll(page);
  });
}

test('hides the drawings from screen readers', async ({ page }) => {
  await openWith(page);
  await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('says it needs JavaScript', async ({ page }) => {
    await page.goto(ADDRESS);
    const message = page.getByRole('main').getByRole('paragraph').first();
    await expect(message).toHaveText('The choice spinner needs JavaScript, because it works everything out in your browser.');
    await expect(message).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(0);
  });
});
