import { expect, test, type Page } from '@playwright/test';
import { doubleTextSize, expectLightAndSelfContained, expectNoSidewaysScroll, tabTo } from './support/page-checks.ts';

const ADDRESS = '/apps/dice-roller/';
const KINDS = [6, 8, 10, 12, 20];

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const more = (page: Page, sides: number) => button(page, `One more die with ${sides} sides`);
const fewer = (page: Page, sides: number) => button(page, `One fewer die with ${sides} sides`);
const row = (page: Page, sides: number) => page.getByRole('list', { name: 'Dice' }).getByRole('listitem').filter({ hasText: `${sides} sides` });
const tray = (page: Page) => page.locator('#tray');
const dice = (page: Page) => tray(page).locator('.die');
const status = (page: Page) => page.locator('#status');
const pastRolls = (page: Page) => page.getByRole('list', { name: 'Past rolls' }).getByRole('listitem');

async function openWithOneOfEach(page: Page) {
  await page.goto(ADDRESS);
  await fewer(page, 6).click();
  for (const sides of KINDS.slice(1)) await more(page, sides).click();
  await expect(dice(page)).toHaveCount(5);
}

async function roll(page: Page, label = 'Roll') {
  await button(page, label).click();
  await expect(status(page)).toContainText('You rolled');
}

// The numbers in the middle of each die, as someone looking at the tray would read them.
const numbersFacingUp = (page: Page) => dice(page).evaluateAll((all) => all.map((die) => {
  const edges = [...die.querySelectorAll('path')].map((path) => path.getBoundingClientRect());
  const x = (Math.min(...edges.map(({ left }) => left)) + Math.max(...edges.map(({ right }) => right))) / 2;
  const y = (Math.min(...edges.map(({ top }) => top)) + Math.max(...edges.map(({ bottom }) => bottom))) / 2;
  const face = document.elementsFromPoint(x, y).map((each) => each.closest<HTMLElement>('.face')).find((each) => each && die.contains(each));
  return Number(face!.dataset.value);
}));

test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } });

test('starts with two dice with 6 sides', async ({ page }) => {
  await page.goto(ADDRESS);
  await expect(page).toHaveTitle('Dice roller | Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dice roller');
  await expect(row(page, 6)).toContainText('2');
  await expect(page.getByText('2 of 5 dice')).toBeVisible();
  await expect(dice(page)).toHaveCount(2);
  await expect(page.getByText('Past rolls', { exact: true })).toBeHidden();
  await expect(page.getByText('Tap the dice or press Roll')).toBeVisible();
  await expect(button(page, 'Roll')).toBeVisible();
});

test.describe('choosing dice', () => {
  test('mixes dice up to five', async ({ page }) => {
    await openWithOneOfEach(page);
    for (const sides of KINDS) {
      await expect(row(page, sides)).toContainText('1');
      await expect(more(page, sides)).toHaveAttribute('aria-disabled', 'true');
    }
    await expect(page.getByText('5 of 5 dice. That’s the most you can roll.')).toBeVisible();
    await more(page, 20).click({ force: true });
    await expect(dice(page)).toHaveCount(5);
  });

  test('keeps focus on the button, also at the end', async ({ page }) => {
    await page.goto(ADDRESS);
    await fewer(page, 6).click();
    await fewer(page, 6).click();
    await expect(fewer(page, 6)).toBeFocused();
    await expect(fewer(page, 6)).toHaveAttribute('aria-disabled', 'true');
  });

  test('without dice, the button leads to adding one', async ({ page }) => {
    await page.goto(ADDRESS);
    await fewer(page, 6).click();
    await fewer(page, 6).click();
    await expect(page.getByText('0 of 5 dice')).toBeVisible();
    await expect(page.getByText('Add a die to roll')).toBeVisible();
    await button(page, 'Add a die').click();
    await expect(more(page, 6)).toBeFocused();
    await expect(pastRolls(page)).toHaveCount(0);
  });

  test('changing the dice clears the result but keeps past rolls', async ({ page }) => {
    await page.goto(ADDRESS);
    await roll(page);
    await more(page, 20).click();
    await expect(status(page)).toBeEmpty();
    await expect(page.locator('#total')).toBeEmpty();
    await expect(button(page, 'Roll')).toBeVisible();
    await expect(pastRolls(page)).toHaveCount(1);
  });
});

test.describe('rolling', () => {
  test('announces the numbers the dice landed on', async ({ page }) => {
    await openWithOneOfEach(page);
    await roll(page);
    for (let rolls = 0; rolls < 6; rolls++) {
      const numbers = await numbersFacingUp(page);
      const total = numbers.reduce((sum, number) => sum + number, 0);
      const each = KINDS.map((sides, position) => `${sides} sides: ${numbers[position]}`);
      await expect(page.locator('#total')).toHaveText(String(total));
      await expect(page.locator('#each span')).toHaveText(each);
      await expect(status(page)).toHaveText(`You rolled ${total}. ${each.join('. ')}.`);
      await button(page, 'Roll again').click();
    }
  });

  test('tapping the tray rolls too', async ({ page }) => {
    await page.goto(ADDRESS);
    await tray(page).click();
    await expect(pastRolls(page)).toHaveCount(1);
  });

  test('works with only a keyboard', async ({ page }) => {
    await page.goto(ADDRESS);
    await tabTo(page, more(page, 20));
    await page.keyboard.press('Enter');
    await tabTo(page, button(page, 'Roll'));
    await page.keyboard.press('Enter');
    await expect(status(page)).toContainText('20 sides:');
    await expect(button(page, 'Roll again')).toBeFocused();
  });

  test('brings the dice back into view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto(ADDRESS);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(tray(page)).not.toBeInViewport();
    await roll(page);
    await expect(tray(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#each')).toBeInViewport({ ratio: 1 });
  });
});

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('the dice roll in before they land', async ({ page }) => {
    await page.clock.install();
    await openWithOneOfEach(page);
    await button(page, 'Roll').click();
    await page.clock.runFor(500);
    const early = await tray(page).innerHTML();
    await expect(button(page, 'Rolling…')).toHaveAttribute('aria-disabled', 'true');
    await expect(status(page)).toBeEmpty();
    await expect(page.locator('#editor')).toHaveJSProperty('inert', true);
    await page.clock.runFor(400);
    expect(await tray(page).innerHTML()).not.toBe(early);
    // Not button.click(), which scrolls first and would stop the page from scrolling to the dice.
    const { x, y } = (await button(page, 'Rolling…').boundingBox())!;
    await page.mouse.click(x + 10, y + 10);
    await page.clock.runFor(2000);
    await expect(pastRolls(page)).toHaveCount(1);
    await expect(page.locator('#editor')).toHaveJSProperty('inert', false);
    await expect(tray(page)).toBeInViewport({ ratio: 1 });
    const total = (await numbersFacingUp(page)).reduce((sum, number) => sum + number, 0);
    await expect(page.locator('#total')).toHaveText(String(total));
  });
});

test.describe('past rolls', () => {
  test('lists the last ten, newest first', async ({ page }) => {
    await page.goto(ADDRESS);
    await roll(page);
    for (let rolls = 1; rolls < 12; rolls++) await button(page, 'Roll again').click();
    await expect(pastRolls(page)).toHaveCount(10);
    const each = await page.locator('#each').textContent();
    await expect(pastRolls(page).first()).toContainText((await page.locator('#total').textContent())!);
    await expect(pastRolls(page).first()).toContainText(each!);
  });

  test('clears them', async ({ page }) => {
    await page.goto(ADDRESS);
    await roll(page);
    await button(page, 'Clear past rolls').click();
    await expect(page.getByText('Past rolls', { exact: true })).toBeHidden();
    await expect(button(page, 'Roll again')).toBeFocused();
  });
});

test('a refresh clears everything', async ({ page }) => {
  await openWithOneOfEach(page);
  await roll(page);
  await page.reload();
  await expect(page.getByText('2 of 5 dice')).toBeVisible();
  await expect(pastRolls(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('is light and sends nothing', async ({ page, baseURL }) => {
  await expectLightAndSelfContained(page, ADDRESS, baseURL!);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await roll(page);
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
    await openWithOneOfEach(page);
    if (isDoubled) await doubleTextSize(page);
    await expectNoSidewaysScroll(page);
    await roll(page);
    await expectNoSidewaysScroll(page);
    // Clipped buttons would not make the page wider.
    const list = (await page.getByRole('list', { name: 'Dice' }).boundingBox())!;
    const plus = (await more(page, 20).boundingBox())!;
    expect(plus.x + plus.width).toBeLessThanOrEqual(list.x + list.width);
  });
}

test('hides the drawings from screen readers', async ({ page }) => {
  await page.goto(ADDRESS);
  await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('says it needs JavaScript', async ({ page }) => {
    await page.goto(ADDRESS);
    const message = page.getByRole('main').getByRole('paragraph').first();
    await expect(message).toHaveText('The dice roller needs JavaScript, because it rolls the dice in your browser.');
    await expect(message).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(0);
  });
});
