import { expect, test } from '@playwright/test';

for (const address of ['/', '/apps/', '/apps/bill-splitter/', '/apps/random-pokemon/', '/apps/no-such-app']) {
  test(`${address} has a tab icon`, async ({ page }) => {
    await page.goto(address);
    await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveAttribute('sizes', '32x32');
    await expect(page.locator('link[rel="icon"][href="/favicon.svg"]')).toHaveAttribute('type', 'image/svg+xml');
  });
}

for (const { address, type } of [
  { address: '/favicon.svg', type: /^image\/svg\+xml/ },
  { address: '/favicon.ico', type: /^image\// },
]) {
  test(`${address} is an image`, async ({ request }) => {
    const response = await request.get(address);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(type);
  });
}
