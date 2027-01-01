import { expect, test, type Page } from '@playwright/test';
import { tileName } from '../src/scripts/mahjong/tiles.ts';
import { doubleTextSize, expectLight, expectNoSidewaysScroll, tabTo } from './support/page-checks.ts';
import { tiles } from '../src/scripts/mahjong/shorthand.ts';

const ADDRESS = '/apps/mahjong/';
// The tiles need more room than the site's usual 100 KB.
const MOST_BYTES = 115_000;
const WINNING_HAND = 'd123 d456 d888 hEEE hRR';
const MAXIMUM = 'The most faan a hand can score at your table';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tileButton = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}(, \\d in your hand)?$`) });
const heldTiles = (page: Page) => page.getByRole('region', { name: 'Your hand' }).getByRole('button', { name: /^Remove / });
const handStatus = (page: Page) => page.getByRole('region', { name: 'Your hand' }).getByRole('status');
const kongs = (page: Page) => page.getByRole('group', { name: 'Kong', exact: true });
const nextButton = (page: Page) => button(page, 'Next: how you won');
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name, exact: true });
const question = (page: Page, name: string | RegExp) => page.getByRole('group', { name });
const parts = (page: Page) => page.getByRole('list', { name: 'What earned faan' }).getByRole('listitem');
const total = (page: Page) => page.getByText(/^\d+ faan$/);
const copiedText = (page: Page) => page.getByText(/https:\/\/jedrm\.com\/apps\/mahjong\//);

async function openCalculator(page: Page) {
  await page.goto(ADDRESS);
  await expect(handStatus(page)).toHaveText('0 of 14 tiles');
}

async function tapIn(page: Page, hand: string) {
  for (const tile of tiles(hand)) await tileButton(page, tileName(tile)).click();
}

async function answer(page: Page, name: string | RegExp, option: string) {
  await question(page, name).getByRole('button', { name: option, exact: true }).click();
}

async function openQuestions(page: Page, hand = WINNING_HAND) {
  await openCalculator(page);
  await tapIn(page, hand);
  await nextButton(page).click();
  await expect(heading(page, 'How you won')).toBeVisible();
}

async function openResult(page: Page, hand = WINNING_HAND) {
  await openQuestions(page, hand);
  await button(page, 'See the result').click();
  await expect(heading(page, 'Your result')).toBeVisible();
}

test.use({ viewport: { width: 390, height: 844 } });

test('starts with every tile and an empty hand', async ({ page }) => {
  await openCalculator(page);
  await expect(page).toHaveTitle('Mahjong calculator | Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mahjong calculator');
  await expect(page.getByRole('region', { name: 'Your tiles' }).getByRole('button')).toHaveCount(42);
  await expect(heldTiles(page)).toHaveCount(0);
  await expect(nextButton(page)).toBeHidden();
});

test('shows every tile on a phone without scrolling', async ({ page }) => {
  // What a phone's browser leaves of the screen.
  await page.setViewportSize({ width: 390, height: 664 });
  await openCalculator(page);
  await expect(tileButton(page, 'Dots 1')).toBeInViewport({ ratio: 1 });
  await expect(tileButton(page, 'Winter')).toBeInViewport({ ratio: 1 });
  const barTop = (await page.getByRole('region', { name: 'Your hand' }).boundingBox())!.y;
  const lastTile = (await tileButton(page, 'Winter').boundingBox())!;
  expect(lastTile.y + lastTile.height).toBeLessThanOrEqual(barTop);
});

test('builds a sorted hand one tap at a time', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, 'hR d3 f5 d1 d1');
  await expect(handStatus(page)).toHaveText('4 of 14 tiles');
  await expect(tileButton(page, 'Dots 1')).toHaveAccessibleName('Dots 1, 2 in your hand');
  const names = await heldTiles(page).evaluateAll((held) => held.map((each) => each.getAttribute('aria-label')));
  expect(names).toEqual(['Remove Dots 1', 'Remove Dots 1', 'Remove Dots 3', 'Remove Red dragon', 'Remove Spring']);
});

test('removes a tile', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, WINNING_HAND);
  await expect(handStatus(page)).toHaveText('A winning hand');
  await button(page, 'Remove Dots 1').click();
  await expect(handStatus(page)).toHaveText('13 of 14 tiles');
  await expect(nextButton(page)).toBeHidden();
  await expect(tileButton(page, 'Dots 1')).toHaveAccessibleName('Dots 1');
});

test('the fourth of a tile makes a kong and room for one more', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, 'd123 d456 d8888 hEEE hR');
  await expect(handStatus(page)).toHaveText('14 of 15 tiles');
  await expect(kongs(page)).toHaveCount(1);
  await tapIn(page, 'hR');
  await expect(handStatus(page)).toHaveText('A winning hand');
  await expect(kongs(page)).toHaveCount(1);
});

test('drops the kong label when the hand wins without one', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, 'd1111 d23 b555 hEEE hR');
  await expect(kongs(page)).toHaveCount(1);
  await tapIn(page, 'hR');
  await expect(handStatus(page)).toHaveText('A winning hand');
  await expect(kongs(page)).toHaveCount(0);
});

test('says when a full hand does not win', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, 'd1111 d2222 d3 d56789 hBB');
  await expect(handStatus(page)).toHaveText('Not a winning hand yet');
  await expect(nextButton(page)).toBeHidden();
});

test('ignores taps on tiles that no longer fit', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, WINNING_HAND);
  await expect(tileButton(page, 'Bamboo 1')).toHaveAttribute('aria-disabled', 'true');
  // Playwright would otherwise wait for it to be enabled.
  await tileButton(page, 'Bamboo 1').click({ force: true });
  await expect(heldTiles(page)).toHaveCount(14);
  await tapIn(page, 'f1');
  await expect(heldTiles(page)).toHaveCount(15);
});

test('scores a hand and says why', async ({ page }) => {
  await openQuestions(page, 'd123 d456 d8888 hEEE hRR f16');
  await expect(page.getByRole('list', { name: 'Your hand' }).getByRole('img')).toHaveCount(6);
  await answer(page, 'Round', 'South');
  await answer(page, 'Did you draw the winning tile yourself?', 'Yes');
  await button(page, 'See the result').click();
  await expect(total(page)).toHaveText('6 faan');
  await expect(parts(page)).toHaveText([
    'Half flushOnly dots, plus winds and dragons3',
    'Seat windThree East tiles, and you sat East1',
    'Seat flowerPlum is number 1, which matches East1',
    'Self-drawThe winning tile came from the wall1',
  ]);
  await expect(page.getByText('Too low to win.')).toBeHidden();
});

test('changing an answer changes the score', async ({ page }) => {
  await openResult(page);
  await expect(total(page)).toHaveText('6 faan');
  await button(page, 'Change your answers').click();
  await answer(page, 'Your seat', 'West');
  await expect(question(page, 'Your seat').getByRole('button', { pressed: true })).toHaveText('West');
  await button(page, 'See the result').click();
  await expect(total(page)).toHaveText('5 faan');
});

test('offers only rare wins that are possible, and forgets one that no longer is', async ({ page }) => {
  await openQuestions(page, 'd123 d456 d8888 hEEE hRR');
  await page.getByText('Anything rare?').click();
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await answer(page, 'Did you draw the winning tile yourself?', 'Yes');
  await page.getByRole('checkbox', { name: 'I drew it right after a kong' }).check();
  await button(page, 'See the result').click();
  await expect(parts(page).filter({ hasText: 'Win by kong' })).toBeVisible();
  await button(page, 'Change your answers').click();
  await answer(page, 'Did you draw the winning tile yourself?', 'No');
  await answer(page, 'Did you draw the winning tile yourself?', 'Yes');
  await expect(page.getByRole('checkbox', { name: 'I drew it right after a kong' })).not.toBeChecked();
});

test('does not ask whether seven pairs were concealed', async ({ page }) => {
  await openQuestions(page, 'd1122 b33 c44 hEERRGG');
  await expect(question(page, /concealed/)).toBeHidden();
  await button(page, 'See the result').click();
  await expect(parts(page).first()).toContainText('Seven pairs');
});

test('says that nine gates has to be concealed', async ({ page }) => {
  const note = page.getByText('These tiles are nine gates, but only if your hand was concealed.');
  await openQuestions(page, 'c11123456788999');
  await expect(note).toBeVisible();
  await answer(page, /concealed/, 'Yes');
  await button(page, 'See the result').click();
  await expect(parts(page)).toHaveText([/^Nine gates.*10$/]);
});

test('does not mention nine gates for other hands', async ({ page }) => {
  await openQuestions(page);
  await expect(page.getByText(/nine gates/)).toBeHidden();
});

test('says when a hand scores too low to win', async ({ page }) => {
  await openResult(page, 'd123 b567 c234 b888 c99 f3');
  await expect(total(page)).toHaveText('0 faan');
  await expect(page.getByText('Too low to win. You need at least 3 faan.')).toBeVisible();
  await expect(copiedText(page)).toContainText('Total: 0 faan (3 needed to win)');
});

test('says when the parts add up to more than a hand can score', async ({ page }) => {
  await openQuestions(page, 'd123 d99 hRRR hGGG hBBB');
  await answer(page, 'Did you draw the winning tile yourself?', 'Yes');
  await answer(page, /concealed/, 'Yes');
  await button(page, 'See the result').click();
  await expect(total(page)).toHaveText('13 faan');
  await expect(page.getByText('13 is the most a hand can score.', { exact: true })).toBeVisible();
});

test('lets the table choose the most a hand can score', async ({ page }) => {
  await openQuestions(page, 'd123 d99 hRRR hGGG hBBB');
  await expect(question(page, MAXIMUM).getByRole('button', { name: '13' })).toHaveAttribute('aria-pressed', 'true');
  await answer(page, MAXIMUM, '10');
  await button(page, 'See the result').click();
  await expect(total(page)).toHaveText('10 faan');
  await expect(page.getByText('10 is the most a hand can score.', { exact: true })).toBeVisible();
});

test('remembers the maximum for the next hand', async ({ page }) => {
  await openQuestions(page);
  await answer(page, MAXIMUM, '8');
  await button(page, 'See the result').click();
  await button(page, 'Score another hand').click();
  await tapIn(page, WINNING_HAND);
  await nextButton(page).click();
  await expect(question(page, MAXIMUM).getByRole('button', { name: '8' })).toHaveAttribute('aria-pressed', 'true');
});

test('seven flowers win without a full hand', async ({ page }) => {
  await openCalculator(page);
  await tapIn(page, 'd1 f123456');
  await expect(nextButton(page)).toBeHidden();
  await tapIn(page, 'f7');
  await expect(handStatus(page)).toHaveText('Seven flowers win');
  await nextButton(page).click();
  await expect(page.getByText('Your flowers win on their own, so nothing else adds faan.')).toBeVisible();
  await expect(question(page, 'Your seat')).toBeHidden();
  await expect(page.getByText('Anything rare?')).toBeHidden();
  await expect(question(page, MAXIMUM)).toBeVisible();
  await button(page, 'See the result').click();
  await expect(total(page)).toHaveText('3 faan');
  await expect(parts(page)).toHaveText(['Flowers handYou drew seven flowers and seasons3']);
});

test('Back returns to the previous screen and keeps the hand', async ({ page }) => {
  await openResult(page);
  await page.goBack();
  await expect(heading(page, 'How you won')).toBeVisible();
  await page.goBack();
  await expect(heldTiles(page)).toHaveCount(14);
  await expect(handStatus(page)).toHaveText('A winning hand');
});

test('starts over with an empty hand, also when going back', async ({ page }) => {
  await openResult(page);
  await button(page, 'Score another hand').click();
  await expect(handStatus(page)).toHaveText('0 of 14 tiles');
  await page.goBack();
  await expect(handStatus(page)).toHaveText('0 of 14 tiles');
  await expect(heading(page, 'Your result')).toBeHidden();
});

test('a refresh clears everything', async ({ page }) => {
  await openResult(page);
  await page.reload();
  await expect(handStatus(page)).toHaveText('0 of 14 tiles');
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(ADDRESS);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test.describe('copying the result', () => {
  test('copies the text shown', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openResult(page);
    await button(page, 'Copy result').click();
    await expect(button(page, 'Copied')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(await copiedText(page).textContent());
    expect(copied).toContain('Total: 6 faan\nHalf flush: 3\nSeat wind: 1\nRound wind: 1\nNo flowers: 1\n');
    await expect(button(page, 'Copy result')).toBeVisible();
  });

  test('says so when the browser blocks it', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Blocked')) } });
    });
    await openResult(page);
    await button(page, 'Copy result').click();
    await expect(button(page, 'Couldn’t copy')).toBeVisible();
    await expect(page.getByText('Your browser blocked it. Select the text below and copy it instead.')).toBeVisible();
    await expect(copiedText(page)).toBeVisible();
  });
});

test('works with only a keyboard', async ({ page }) => {
  await openCalculator(page);
  await tabTo(page, tileButton(page, 'Dots 1'));
  for (let presses = 0; presses < 3; presses++) await page.keyboard.press('Enter');
  await expect(heldTiles(page)).toHaveCount(3);
  await expect(tileButton(page, 'Dots 1')).toBeFocused();
  await heldTiles(page).last().focus();
  await page.keyboard.press('Enter');
  await expect(heldTiles(page)).toHaveCount(2);
  await expect(heldTiles(page).last()).toBeFocused();
  for (let presses = 0; presses < 2; presses++) await page.keyboard.press('Enter');
  await expect(heldTiles(page)).toHaveCount(0);
  await expect(tileButton(page, 'Dots 1')).toBeFocused();
});

test('moves a screen reader to each new screen', async ({ page }) => {
  await openQuestions(page);
  await expect(page.getByRole('region', { name: 'How you won' })).toBeFocused();
  await button(page, 'See the result').click();
  await expect(page.getByRole('region', { name: 'Your result' })).toBeFocused();
});

test('is light and sends nothing', async ({ page, baseURL }) => {
  expect(await expectLight(page, ADDRESS, baseURL!, MOST_BYTES)).toEqual([]);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await tapIn(page, WINNING_HAND);
  await nextButton(page).click();
  await button(page, 'See the result').click();
  await button(page, 'Copy result').click();
  await page.waitForLoadState('networkidle');
  expect(requests).toEqual([]);
});

for (const { width, isDoubled } of [
  { width: 320, isDoubled: false },
  { width: 320, isDoubled: true },
  { width: 375, isDoubled: true },
  { width: 1920, isDoubled: false },
]) {
  test(`never scrolls sideways at ${width} px${isDoubled ? ' with text at twice the size' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await openCalculator(page);
    if (isDoubled) await doubleTextSize(page);
    await expectNoSidewaysScroll(page);
    await tapIn(page, 'd1111 b2222 c3333 hEEEE hRR f12345678');
    await expectNoSidewaysScroll(page);
    await nextButton(page).click();
    await page.getByText('Anything rare?').click();
    await expectNoSidewaysScroll(page);
    await button(page, 'See the result').click();
    await expectNoSidewaysScroll(page);
  });
}

test('hides the drawings from screen readers', async ({ page }) => {
  await openQuestions(page);
  await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('says it needs JavaScript', async ({ page }) => {
    await page.goto(ADDRESS);
    // getByText ignores everything inside a noscript element.
    const message = page.getByRole('main').getByRole('paragraph').first();
    await expect(message).toHaveText('The mahjong calculator needs JavaScript, because it works everything out in your browser.');
    await expect(message).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(0);
  });
});
