import { expect, test, type Page } from '@playwright/test';

const pages = [
  { address: '/', picture: 'home.png', pictureDescription: 'Jed Rendo Magracia, under an aurora over snowy mountains' },
  { address: '/apps/', picture: 'apps.png', pictureDescription: 'Apps, under an aurora over snowy mountains' },
  { address: '/apps/bill-splitter/', picture: 'bill-splitter.png', pictureDescription: 'A receipt under an aurora over snowy mountains' },
  { address: '/apps/random-pokemon/', picture: 'random-pokemon.png', pictureDescription: 'A Poké Ball under an aurora' },
  { address: '/apps/mahjong/', picture: 'mahjong.png', pictureDescription: 'Three dragon tiles from mahjong, under an aurora' },
  { address: '/apps/mahjong/scoring/', picture: 'mahjong.png', pictureDescription: 'Three dragon tiles from mahjong, under an aurora' },
  { address: '/apps/choice-spinner/', picture: 'choice-spinner.png', pictureDescription: 'A spinning reel of colored rows under an aurora' },
  { address: '/apps/dice-roller/', picture: 'dice-roller.png', pictureDescription: 'Two dice under an aurora' },
];

const contentOf = (page: Page, tag: string) => page.locator(`meta[${tag}]`).getAttribute('content');
const byteLength = (text: string) => new TextEncoder().encode(text).length;

// The apps that build previews read the page as it is served, without running scripts.
test.use({ javaScriptEnabled: false });

for (const { address, picture, pictureDescription } of pages) {
  test(`${address} describes itself to apps that preview links`, async ({ page }) => {
    await page.goto(address);
    const expected = {
      'property="og:title"': await page.title(),
      'property="og:description"': await contentOf(page, 'name="description"'),
      'property="og:type"': 'website',
      'property="og:url"': `https://jedrm.com${address}`,
      'property="og:site_name"': 'jedrm.com',
      'property="og:image"': `https://jedrm.com/previews/${picture}`,
      'property="og:image:width"': '1200',
      'property="og:image:height"': '630',
      'property="og:image:alt"': pictureDescription,
      'name="twitter:card"': 'summary_large_image',
    };
    for (const [tag, content] of Object.entries(expected)) {
      await expect(page.locator(`meta[${tag}]`), tag).toHaveCount(1);
      expect(await contentOf(page, tag), tag).toBe(content);
    }
  });

  test(`${address} has a title and description Discord shows in full`, async ({ page }) => {
    await page.goto(address);
    expect(byteLength((await contentOf(page, 'property="og:title"'))!)).toBeLessThanOrEqual(70);
    expect(byteLength((await contentOf(page, 'property="og:description"'))!)).toBeLessThanOrEqual(350);
  });
}

for (const picture of new Set(pages.map((page) => page.picture))) {
  test(`${picture} is a large enough picture that is quick to load`, async ({ request }) => {
    const response = await request.get(`/previews/${picture}`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/png');
    const file = await response.body();
    // A PNG keeps its width and height at bytes 16 and 20.
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(file.length).toBeLessThan(600_000);
  });
}

test('the not found page has no preview', async ({ page }) => {
  await page.goto('/apps/no-such-app');
  await expect(page.locator('meta[property^="og:"], meta[name^="twitter:"]')).toHaveCount(0);
});
