import { expect, type Page, type Response } from '@playwright/test';

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function doubleTextSize(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
}

export async function expectLightAndSelfContained(page: Page, address: string, baseURL: string): Promise<void> {
  const responses: Response[] = [];
  page.on('response', (response) => responses.push(response));
  const pageResponse = await page.goto(address, { waitUntil: 'networkidle' });
  expect(pageResponse!.status()).toBe(200);
  expect(responses.filter((response) => !response.url().startsWith(baseURL))).toEqual([]);
  const sizes: number[] = await Promise.all(responses.map(async (response) => (await response.body()).length));
  expect(sizes.reduce((total, size) => total + size, 0)).toBeLessThan(100_000);
}
