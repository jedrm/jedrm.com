import { expect, test, type Page } from '@playwright/test';
import { scoreHand, type Win } from '../src/scripts/mahjong/score.ts';
import { SCORING_SECTIONS } from '../src/scripts/mahjong/scoring-guide.ts';
import { tiles } from '../src/scripts/mahjong/shorthand.ts';
import { doubleTextSize, expectLight, expectNoSidewaysScroll, ownScripts } from './support/page-checks.ts';

const ADDRESS = '/apps/mahjong/scoring/';
// The example tiles need more room than the site's usual 100 KB.
const MOST_BYTES = 140_000;
const PLAIN_HAND = 'd123 b456 c789 b22';

// What the guide leaves out of an example, because the hand's other tiles or answers don't matter there.
const REST_OF_EXAMPLE: Record<string, { tiles?: string; answers?: Partial<Win>; scoredAs?: string }> = {
  'Red, green or white dragon': { tiles: PLAIN_HAND, scoredAs: 'Red dragon' },
  'Seat wind': { tiles: PLAIN_HAND, answers: { seat: 'South' } },
  'Round wind': { tiles: PLAIN_HAND },
  'No flowers': { tiles: `${PLAIN_HAND} hNNN` },
  'Seat flower or season': { tiles: `${PLAIN_HAND} hNNN`, scoredAs: 'Seat season' },
  'All four flowers, or all four seasons': { tiles: `${PLAIN_HAND} hNNN`, scoredAs: 'All four flowers' },
  'Self-draw': { tiles: `${PLAIN_HAND} hNNN`, answers: { isSelfDrawn: true } },
  'Concealed hand': { tiles: `${PLAIN_HAND} hNNN`, answers: { isConcealed: true } },
  'Last tile': { tiles: `${PLAIN_HAND} hNNN`, answers: { rareWins: new Set(['lastTile']) } },
  'Win by kong': { tiles: `${PLAIN_HAND} hNNNN`, answers: { isSelfDrawn: true, rareWins: new Set(['afterKong']) } },
  'Robbing the kong': { tiles: `${PLAIN_HAND} hNNN`, answers: { rareWins: new Set(['robbedKong']) } },
  'Four concealed triplets': { answers: { isConcealed: true, isSelfDrawn: true } },
  'Nine gates': { answers: { isConcealed: true } },
  'Heavenly hand': { tiles: `${PLAIN_HAND} hNNN`, answers: { isConcealed: true, isSelfDrawn: true, rareWins: new Set(['firstTurn']) } },
  'Earthly hand': { tiles: `${PLAIN_HAND} hNNN`, answers: { seat: 'South', isConcealed: true, rareWins: new Set(['firstTurn']) } },
};

const withoutDuplicates = <Item>(items: Item[]) => [...new Set(items)];
const rules = SCORING_SECTIONS.flatMap((section) => section.rules);

for (const { name, faan, example = '' } of rules) {
  test(`the calculator gives ${faan} for ${name}, as the guide says`, () => {
    const rest = REST_OF_EXAMPLE[name] ?? {};
    const hand = tiles(`${example} ${rest.tiles ?? ''}`.trim());
    const win: Win = { seat: 'East', round: 'East', isSelfDrawn: false, isConcealed: false, mostFaan: 13, rareWins: new Set(), ...rest.answers };
    const parts = scoreHand(hand, win).parts.map((part) => `${part.name} ${part.faan}`);
    expect(parts).toContain(`${rest.scoredAs ?? name} ${faan}`);
  });
}

const ruleItems = (page: Page) => page.getByRole('main').locator('.rules > li');

test('lists every rule with its faan', async ({ page }) => {
  await page.goto(ADDRESS);
  await expect(page).toHaveTitle('Mahjong scoring | Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mahjong scoring');
  await expect(ruleItems(page)).toHaveCount(rules.length);
  for (const [position, { name, chinese, faan }] of rules.entries()) {
    await expect(ruleItems(page).nth(position)).toContainText(`${name} ${chinese}`);
    await expect(ruleItems(page).nth(position)).toContainText(`${faan} faan 番`);
  }
  expect(withoutDuplicates(rules.map(({ name }) => name))).toHaveLength(rules.length);
});

test('works through an example that the calculator scores the same', async ({ page }) => {
  await page.goto(ADDRESS);
  const example = page.getByRole('region', { name: 'An example' });
  await expect(example.getByRole('listitem')).toHaveText([/Half flush.*3$/, /Seat wind.*1$/, /Seat flower.*1$/, /Self-draw.*1$/]);
  await expect(example).toContainText('6 faan');
});

test('describes the example tiles to screen readers', async ({ page }) => {
  await page.goto(ADDRESS);
  await expect(page.getByRole('img', { name: '3 Characters 1, 3 Characters 2, 3 Characters 3, 3 Red dragon, 2 Characters 9' })).toBeVisible();
  await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
});

test('every drawn tile exists', async ({ page }) => {
  await page.goto(ADDRESS);
  const missing = await page.locator('use').evaluateAll((uses) => uses.map((use) => use.getAttribute('href')!).filter((address) => !document.querySelector(address)));
  expect(missing).toEqual([]);
});

test('opens beside the calculator, so the hand is kept', async ({ page, context }) => {
  await page.goto('/apps/mahjong/');
  await page.getByRole('button', { name: 'Dots 1', exact: true }).click();
  const opened = context.waitForEvent('page');
  await page.getByRole('link', { name: 'How scoring works (opens a new tab)' }).click();
  const guide = await opened;
  await expect(guide.getByRole('heading', { level: 1 })).toHaveText('Mahjong scoring');
  await expect(page.getByRole('button', { name: 'Remove Dots 1' })).toBeVisible();
});

test('leads back to the calculator and the other apps', async ({ page }) => {
  await page.goto(ADDRESS);
  await expect(page.getByRole('link', { name: 'Mahjong calculator' })).toHaveAttribute('href', '/apps/mahjong/');
  await expect(page.getByRole('link', { name: 'All apps' })).toHaveAttribute('href', '/apps/');
});

test('is light and has no script of its own', async ({ page, baseURL }) => {
  expect(await expectLight(page, ADDRESS, baseURL!, MOST_BYTES)).toEqual([]);
  await expect(ownScripts(page)).toHaveCount(0);
});

for (const { width, isDoubled } of [{ width: 320, isDoubled: false }, { width: 320, isDoubled: true }, { width: 1920, isDoubled: false }]) {
  test(`never scrolls sideways at ${width} px${isDoubled ? ' with text at twice the size' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(ADDRESS);
    if (isDoubled) await doubleTextSize(page);
    await expectNoSidewaysScroll(page);
  });
}
