import { expect, test } from '@playwright/test';
import { ANALYTICS_SCRIPT } from './support/page-checks.ts';

for (const address of ['/', '/apps/', '/apps/bill-splitter/', '/apps/random-pokemon/', '/no-such-page']) {
  test(`${address} counts visits on the live site only`, async ({ page }) => {
    await page.goto(address);
    const analytics = page.locator(`script[src="${ANALYTICS_SCRIPT}"]`);
    await expect(analytics).toHaveCount(1);
    await expect(analytics).toHaveAttribute('data-website-id', '9b0f92d0-9543-4ae7-9764-380ea9890853');
    await expect(analytics).toHaveAttribute('data-domains', 'jedrm.com');
  });
}

test('the site’s own scripts don’t wait for analytics', async ({ page }) => {
  let analyticsRequested = false;
  await page.route(ANALYTICS_SCRIPT, () => {
    analyticsRequested = true;
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveClass(/\breveal-ready\b/);
  expect(analyticsRequested).toBe(true);
});
