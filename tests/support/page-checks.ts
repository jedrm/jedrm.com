import { expect, type Locator, type Page, type Response } from '@playwright/test';

export const ANALYTICS_SCRIPT = 'https://cloud.umami.is/script.js';

export const ownScripts = (page: Page) => page.locator(`script:not([src="${ANALYTICS_SCRIPT}"])`);

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function doubleTextSize(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
}

export async function tabTo(page: Page, control: Locator): Promise<void> {
  const isFocused = () => control.evaluateAll((matches) => matches.includes(document.activeElement as HTMLElement));
  for (let presses = 0; presses < 30 && !(await isFocused()); presses++) await page.keyboard.press('Tab');
  await expect(control).toBeFocused();
}

export async function expectLightAndSelfContained(page: Page, address: string, baseURL: string): Promise<void> {
  expect(await expectLight(page, address, baseURL)).toEqual([]);
}

// Returns the addresses outside the site that the page contacted, except the analytics script. What they send doesn't count towards the size.
export async function expectLight(page: Page, address: string, baseURL: string, mostBytes = 100_000): Promise<string[]> {
  const isOwn = (url: string) => url.startsWith(baseURL);
  const requested: string[] = [];
  const ownResponses: Response[] = [];
  page.on('request', (request) => requested.push(request.url()));
  page.on('response', (response) => {
    if (isOwn(response.url())) ownResponses.push(response);
  });
  const pageResponse = await page.goto(address, { waitUntil: 'networkidle' });
  expect(pageResponse!.status()).toBe(200);
  const sizes: number[] = await Promise.all(ownResponses.map(async (response) => (await response.body()).length));
  expect(sizes.reduce((total, size) => total + size, 0)).toBeLessThan(mostBytes);
  return requested.filter((url) => !isOwn(url) && url !== ANALYTICS_SCRIPT);
}
