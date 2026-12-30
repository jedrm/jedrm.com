import { expect, test, type Locator, type Page } from '@playwright/test';

const project = (page: Page, name: string) => page.getByRole('article').filter({ hasText: name });
const jobs = (page: Page) => page.getByRole('region', { name: 'Experience' }).getByRole('listitem');
const animationCount = (row: Locator) => row.evaluate((element) => element.getAnimations({ subtree: true }).length);

async function scrollTo(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await expect(row).toHaveClass(/\bseen\b/);
}

const focusWithoutScrolling = (link: Locator) => link.evaluate((element: HTMLElement) => element.focus({ preventScroll: true }));
const lineStyle = (row: Locator) =>
  row.evaluate((element) => {
    const { animationName, borderTopStyle, borderTopWidth, backgroundColor } = getComputedStyle(element, '::before');
    return { animationName, borderTopStyle, borderTopWidth, backgroundColor };
  });

async function expectEveryRowShown(page: Page) {
  const rows = page.locator('[data-reveal]');
  await expect(rows).toHaveCount(9);
  for (const row of await rows.all()) await expect(row).toHaveCSS('opacity', '1');
}

test.use({ viewport: { width: 1280, height: 600 } });

test('rows appear when they are reached', async ({ page }) => {
  await page.goto('/');
  for (const row of [project(page, 'Donut PCs'), jobs(page).last()]) {
    await expect(row).toHaveCSS('opacity', '0');
    await scrollTo(page, row);
    await expect(row).toHaveCSS('opacity', '1');
  }
});

test('rows that were skipped are already there', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const skipped = project(page, 'MediaGrapher');
  await expect(skipped).toHaveCSS('opacity', '1');
  expect(await animationCount(skipped)).toBe(0);
});

test('focusing a link shows its row at once', async ({ page }) => {
  await page.goto('/');
  const row = project(page, 'Donut PCs');
  await expect(row).toHaveCSS('opacity', '0');
  // Scrolling would reveal the row anyway, so focus the link without it.
  await focusWithoutScrolling(page.getByRole('link', { name: 'Donut PCs' }));
  await expect(row).toHaveCSS('opacity', '1');
  expect(await animationCount(row)).toBe(0);
});

test('focusing a link in a row that is still animating shows it at once', async ({ page }) => {
  await page.goto('/');
  const row = project(page, 'Donut PCs');
  await scrollTo(page, row);
  await focusWithoutScrolling(page.getByRole('link', { name: 'Donut PCs' }));
  await expect(row).toHaveClass(/\bpassed\b/);
  await expect(row).not.toHaveClass(/\bseen\b/);
  expect(await animationCount(row)).toBe(0);
});

test('a reached project draws its line across, and a reached job draws it down', async ({ page }) => {
  await page.goto('/');
  for (const [row, animation] of [[project(page, 'MediaGrapher'), 'draw-across'], [jobs(page).first(), 'draw-down']] as const) {
    await scrollTo(page, row);
    expect((await lineStyle(row)).animationName).toBe(animation);
  }
});

// A background would be repainted in forced colors and hide the divider. A border stays visible.
test('the drawn project line is a border', async ({ page }) => {
  await page.goto('/');
  expect(await lineStyle(project(page, 'MediaGrapher'))).toMatchObject({
    borderTopStyle: 'solid',
    borderTopWidth: '2px',
    backgroundColor: 'rgba(0, 0, 0, 0)',
  });
});

test('a running script keeps unreached rows hidden', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\breveal-ready\b/);
  await page.waitForTimeout(2500);
  await expect(project(page, 'Donut PCs')).toHaveCSS('opacity', '0');
});

test('rows that are already showing stay when the script starts late', async ({ page }) => {
  let startScript!: () => void;
  const held = new Promise<void>((resolve) => (startScript = resolve));
  let script = '';
  await page.route('/', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/<script type="module">([\s\S]*?)<\/script>/, (_, code) => {
      script = code;
      return '<script type="module" async src="/late.js"></script>';
    });
    await route.fulfill({ response, body });
  });
  await page.route('/late.js', async (route) => {
    await held;
    await route.fulfill({ contentType: 'text/javascript', body: script });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expectEveryRowShown(page);
  startScript();
  await expect(page.locator('html')).toHaveClass(/\breveal-ready\b/);
  await expectEveryRowShown(page);
});

test('nothing replays after printing', async ({ page }) => {
  await page.goto('/');
  for (const row of [project(page, 'MediaGrapher'), jobs(page).first()]) await scrollTo(page, row);
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
  await page.pdf();
  const running = await page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length);
  expect(running).toBe(0);
});

test('printing straight after load shows the whole heading', async ({ page }) => {
  await page.goto('/');
  await page.emulateMedia({ media: 'print' });
  // Read once: a retrying assertion would simply wait for the animations to finish.
  const opacities = await page.locator('.sky .page-column > *').evaluateAll((parts) => parts.map((part) => getComputedStyle(part).opacity));
  const transforms = await page.locator('.aurora polygon').evaluateAll((layers) => layers.map((layer) => getComputedStyle(layer).transform));
  expect(opacities).toEqual(['1', '1', '1']);
  expect(transforms).toEqual(['none', 'none', 'none']);
});

test.describe('on a tall screen', () => {
  test.use({ viewport: { width: 1280, height: 3000 } });

  test('each section starts its own count', async ({ page }) => {
    await page.goto('/');
    for (const firstRow of [project(page, 'MediaGrapher'), jobs(page).first()]) {
      await expect(firstRow).toHaveClass(/\bseen\b/);
      expect(await firstRow.evaluate((row) => row.style.getPropertyValue('--position'))).toBe('0');
    }
  });
});

test('every row shows even when the script never runs', async ({ page }) => {
  await page.route('/', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/<script[\s\S]*?<\/script>/g, '');
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  await expect(page.locator('script')).toHaveCount(0);
  await expectEveryRowShown(page);
});

test('nothing moves for visitors who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expectEveryRowShown(page);
  const heading = page.locator('.aurora polygon, .sky .page-column > *');
  await expect(heading).toHaveCount(6);
  for (const part of await heading.all()) await expect(part).toHaveCSS('animation-name', 'none');
});

test('every row prints without scrolling', async ({ page }) => {
  await page.goto('/');
  await page.emulateMedia({ media: 'print' });
  await expectEveryRowShown(page);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every row shows', async ({ page }) => {
    await page.goto('/');
    await expectEveryRowShown(page);
  });
});

for (const address of ['/', '/apps/no-such-app']) {
  test(`${address} unfurls the aurora once`, async ({ page }) => {
    await page.goto(address);
    const layers = page.locator('.aurora polygon');
    await expect(layers).toHaveCount(3);
    for (const layer of await layers.all()) {
      await expect(layer).toHaveCSS('animation-name', 'unfurl');
      await expect(layer).toHaveCSS('animation-iteration-count', '1');
    }
  });
}
