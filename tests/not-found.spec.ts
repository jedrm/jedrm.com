import { expect, test } from '@playwright/test';

const unknownAddress = '/apps/no-such-app';

test('an unknown address says so and links home', async ({ page }) => {
  const response = await page.goto(unknownAddress);
  expect(response!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page doesn’t exist');
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
});

test('an unknown address several levels deep keeps its look', async ({ page }) => {
  await page.goto(unknownAddress);
  await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgb(46, 52, 64)');
  const letteringLoaded = await page.evaluate(async () => {
    const faces = await document.fonts.load('16px "Hedvig Letters Serif"');
    return faces.length > 0;
  });
  expect(letteringLoaded).toBe(true);
});

test('the not found page fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(unknownAddress);
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(320);
});

test('the heading is readable when lettering is blocked', async ({ page }) => {
  await page.route('**/*.woff2', (route) => route.abort());
  await page.goto(unknownAddress);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
