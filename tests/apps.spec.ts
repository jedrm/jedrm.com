import { expect, test, type Page } from '@playwright/test';
import { doubleTextSize, expectLightAndSelfContained, expectNoSidewaysScroll, ownScripts } from './support/page-checks.ts';
import { answerAsPokeApi } from './support/pokeapi.ts';

const appNames = ['Bill splitter', 'Random Pokémon', 'Mahjong calculator', 'Choice spinner', 'Dice roller'];

const boxes = (page: Page) => page.getByRole('main').getByRole('listitem').getByRole('link');
const box = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name, exact: true });
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const nextPage = (page: Page) => page.waitForResponse((response) => response.request().isNavigationRequest());

test.beforeEach(({ page }) => answerAsPokeApi(page));

test('lists the apps', async ({ page }) => {
  await page.goto('/apps/');
  await expect(page).toHaveTitle('Apps | Jed Rendo Magracia');
  await expect(heading(page)).toHaveText('Apps');
  await expect(page.getByText('Nothing you type is sent or saved.', { exact: true })).toBeVisible();
  await expect(boxes(page)).toHaveCount(appNames.length);
  for (const name of appNames) await expect(box(page, name)).toBeVisible();
});

test('every box opens its app', async ({ page }) => {
  for (const name of appNames) {
    await page.goto('/apps/');
    const opened = nextPage(page);
    await box(page, name).click();
    expect((await opened).status()).toBe(200);
    await expect(heading(page)).toHaveText(name);
  }
});

test('the whole box is the link', async ({ page }) => {
  const inset = 5;
  for (const name of appNames) {
    for (const [across, down] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      await page.goto('/apps/');
      await box(page, name).scrollIntoViewIfNeeded();
      const { x, y, width, height } = (await box(page, name).locator('svg').boundingBox())!;
      await page.mouse.click(x + inset + across * (width - 2 * inset), y + inset + down * (height - 2 * inset));
      await expect(heading(page)).toHaveText(name);
    }
  }
});

test('outlines the whole box a keyboard reaches', async ({ page }) => {
  await page.goto('/apps/');
  await page.keyboard.press('Tab');
  await expect(box(page, appNames[0])).toBeFocused();
  await expect(box(page, appNames[0])).toHaveCSS('outline', '3px solid rgb(94, 129, 172)');
});

test('goes back', async ({ page }) => {
  await page.goto('/apps/bill-splitter/');
  await page.getByRole('link', { name: 'All apps' }).click();
  await expect(page).toHaveURL('/apps/');
  await page.getByRole('link', { name: 'Jed’s home page' }).click();
  await expect(page).toHaveURL('/');
});

test('has no script of its own', async ({ page }) => {
  await page.goto('/apps/');
  await expect(ownScripts(page)).toHaveCount(0);
});

for (const { address, title } of [
  { address: '/apps/', title: 'Apps' },
  { address: '/apps/bill-splitter/', title: 'Bill splitter' },
]) {
  test.describe(address, () => {
    test('is light and self-contained', async ({ page, baseURL }) => {
      await expectLightAndSelfContained(page, address, baseURL!);
    });

    for (const width of [320, 1920]) {
      test(`does not scroll sideways at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 667 });
        await page.goto(address);
        await expectNoSidewaysScroll(page);
      });
    }

    for (const width of [320, 375]) {
      test(`does not scroll sideways at ${width} px with text at twice the size`, async ({ page }) => {
        await page.setViewportSize({ width, height: 667 });
        await page.goto(address);
        await doubleTextSize(page);
        await expectNoSidewaysScroll(page);
      });
    }

    test('hides the drawings from screen readers', async ({ page }) => {
      await page.goto(address);
      await expect(page.locator('svg').first()).toBeAttached();
      await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
    });

    test('also opens without the final slash', async ({ page }) => {
      const response = await page.goto(address.slice(0, -1));
      expect(response!.status()).toBe(200);
      await expect(heading(page)).toHaveText(title);
    });
  });
}
