import { expect, test } from '@playwright/test';
import { doubleTextSize, expectLightAndSelfContained, expectNoSidewaysScroll, ownScripts } from './support/page-checks.ts';

test('introduces Jed', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jed Rendo Magracia');
  await expect(page.getByText('I’m a software engineer in New York.')).toBeVisible();
});

test('links within the site work', async ({ page, request, baseURL }) => {
  await page.goto('/');
  const addresses = await page.locator('a[href]').evaluateAll((links) =>
    links.map((link) => (link as HTMLAnchorElement).href),
  );
  for (const address of addresses.filter((address) => address.startsWith(baseURL!))) {
    expect((await request.get(address)).status(), address).toBe(200);
  }
});

test('opens only the links that leave the site in a new tab', async ({ page, baseURL }) => {
  await page.goto('/');
  const links = await page.locator('a[href]').evaluateAll((links) =>
    links.map((link) => ({ address: (link as HTMLAnchorElement).href, target: (link as HTMLAnchorElement).target })),
  );
  for (const { address, target } of links) {
    expect(target, address).toBe(address.startsWith(baseURL!) ? '' : '_blank');
  }
});

test('fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expectNoSidewaysScroll(page);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('still shows the page', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test('shows the projects in order, with links to the code and the live app', async ({ page }) => {
  await page.goto('/');
  const projects = page.getByRole('region', { name: 'Projects' }).getByRole('link');
  await expect(projects).toHaveText(['MediaGrapher', 'Book’d', 'Try Book’d', 'Overhead Imagery', 'Donut PCs']);
  const addresses = await projects.evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(addresses).toEqual([
    'https://github.com/jedrm/MediaGrapher',
    'https://github.com/MonCaptain/bookd',
    'https://bookd.vercel.app/',
    'https://github.com/jedrm/Overhead-Imagery-Hackathon',
    'https://github.com/brandonlam4237/Donut-PCs',
  ]);
});

test('shows experience as one ordered timeline, newest first', async ({ page }) => {
  await page.goto('/');
  const entries = page.getByRole('region', { name: 'Experience' }).getByRole('list').getByRole('listitem');
  await expect(entries).toHaveText([
    /^\s*2025 to now\s*Software Engineer, Bloomberg/,
    /^\s*2024 to 2025\s*IT Product Analyst, Fund for Public Health in New York/,
    /^\s*January 2024\s*Computer science degree, City College of New York/,
    /^\s*Summer 2023\s*Software Engineer Intern, Publicis Sapient/,
    /^\s*Summer 2021\s*Data Analyst Intern, Lam Research/,
  ]);
});

for (const area of ['banner', 'contentinfo'] as const) {
  test(`offers every contact link in the ${area}`, async ({ page }) => {
    await page.goto('/');
    const links = page.getByRole(area);
    await expect(links.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/jedrm');
    await expect(links.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/jedrm/');
    await expect(links.getByRole('link', { name: 'Apps' })).toHaveAttribute('href', '/apps/');
    await expect(links.getByRole('link')).toHaveText(['GitHub', 'LinkedIn', 'Apps']);
    for (const name of ['GitHub', 'LinkedIn', 'Apps']) {
      await expect(links.getByRole('link', { name, exact: true }).locator('svg')).toBeVisible();
    }
  });
}

test('shows no phone number or email address', async ({ page }) => {
  await page.goto('/');
  expect(await page.content()).not.toMatch(/tel:|mailto:|\w@\w|\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}/);
});

test('is light and self-contained', async ({ page, baseURL }) => {
  await expectLightAndSelfContained(page, '/', baseURL!);
  await expect(ownScripts(page)).toHaveCount(1);
  await expect(ownScripts(page).and(page.locator('[src]'))).toHaveCount(0);
});

test('outlines the first link a keyboard reaches', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const firstLink = page.getByRole('banner').getByRole('link', { name: 'GitHub' });
  await expect(firstLink).toBeFocused();
  await expect(firstLink).toHaveCSS('outline', '3px solid rgb(235, 203, 139)');
});

test('hides the drawings from screen readers', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
});

test('fits a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await expectNoSidewaysScroll(page);
});

test('keeps the timeline dot between date and title where the layout switches', async ({ page }) => {
  await page.setViewportSize({ width: 704, height: 800 });
  await page.goto('/');
  const entry = page.getByRole('region', { name: 'Experience' }).getByRole('listitem').first();
  const { dateEnd, dotCenter, titleStart } = await entry.evaluate((item) => {
    const itemStart = item.getBoundingClientRect().left;
    return {
      dateEnd: item.querySelector('p')!.getBoundingClientRect().right,
      dotCenter: itemStart + parseFloat(getComputedStyle(item, '::after').left),
      titleStart: item.querySelector('h3')!.getBoundingClientRect().left,
    };
  });
  expect(dotCenter).toBeGreaterThan(dateEnd);
  expect(dotCenter).toBeLessThan(titleStart);
});

test('keeps background colors in print', async ({ page }) => {
  await page.emulateMedia({ media: 'print' });
  await page.goto('/');
  const colorAdjust = (element: Element, pseudo: string | null) =>
    getComputedStyle(element, pseudo).getPropertyValue('print-color-adjust');
  const entry = page.getByRole('region', { name: 'Experience' }).getByRole('listitem').first();
  for (const area of [page.getByRole('banner'), page.getByRole('contentinfo')]) {
    expect(await area.evaluate(colorAdjust, null)).toBe('exact');
  }
  for (const pseudo of ['::before', '::after']) {
    expect(await entry.evaluate(colorAdjust, pseudo), pseudo).toBe('exact');
  }
});

for (const width of [320, 375]) {
  test(`does not scroll sideways at ${width} px with text at twice the size`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await page.goto('/');
    await doubleTextSize(page);
    await expectNoSidewaysScroll(page);
  });
}
