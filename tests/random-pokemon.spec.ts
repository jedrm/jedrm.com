import { expect, test, type Page, type Route } from '@playwright/test';
import { doubleTextSize, expectLight, expectNoSidewaysScroll, tabTo } from './support/page-checks.ts';
import {
  answerAsPokeApi,
  answerJson,
  API,
  awkwardName,
  generationAnswer,
  generationListAnswer,
  holdRequests,
  longName,
  openRandomPokemon,
  PICTURES,
  pokemonAnswer,
  widestName,
} from './support/pokeapi.ts';

const generationButtons = (page: Page) => page.getByRole('group', { name: 'Generations' }).getByRole('button');
const pressedGenerations = (page: Page) => page.getByRole('group', { name: 'Generations' }).getByRole('button', { pressed: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const generateButton = (page: Page) => button(page, 'Generate a Pokémon');
const busyButton = (page: Page) => button(page, 'Finding a Pokémon…');
const result = (page: Page) => page.getByRole('region', { name: 'Your Pokémon' });
const pokemonName = (page: Page) => result(page).getByRole('heading', { level: 2 });
const picture = (page: Page) => result(page).getByRole('img');
const status = (page: Page) => page.getByRole('status');
const unavailableMessage = (page: Page) => page.getByRole('heading', { name: 'This app isn’t available right now' });
const unavailablePicture = (page: Page) => result(page).getByText('The picture isn’t available right now.', { exact: true });
const hiddenMark = (page: Page) => result(page).getByText('?', { exact: true });
const tryAgainButton = (page: Page) => button(page, 'Try again');

async function choose(page: Page, ...generations: string[]) {
  for (const generation of generations) await button(page, generation).click();
}

async function generate(page: Page) {
  await generateButton(page).click();
  await expect(generateButton(page)).toBeVisible();
  await expect(result(page)).toBeVisible();
}

async function shownNumber(page: Page): Promise<number> {
  return Number((await result(page).getByText(/#\d+$/).textContent())!.split('#')[1]);
}

async function generateUntil(page: Page, number: number) {
  for (let taps = 0; taps < 30; taps++) {
    await generate(page);
    if ((await shownNumber(page)) === number) return;
  }
  throw new Error(`Number ${number} never came up`);
}

function recordRequests(page: Page, address: string): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(address)) requests.push(request.url());
  });
  return requests;
}

async function expectStartingState(page: Page) {
  await expect(generationButtons(page)).toHaveText(['All', '1 Kanto', '2 Johto', '3 Hoenn']);
  await expect(pressedGenerations(page)).toHaveText(['All']);
  await expect(page.getByText('6 Pokémon to pick from', { exact: true })).toBeVisible();
  await expect(generateButton(page)).toBeVisible();
  await expect(result(page)).toHaveCount(0);
}

// A picture that is still loading already counts as visible.
async function expectLoadedPicture(page: Page) {
  await expect(picture(page)).toBeVisible();
  await expect.poll(() => picture(page).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

test.use({ viewport: { width: 375, height: 812 } });

test('starts with every generation', async ({ page }) => {
  await openRandomPokemon(page);
  await expect(page).toHaveTitle('Random Pokémon | Jed Rendo Magracia');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Random Pokémon');
  await expectStartingState(page);
});

test('shows a Pokémon', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '1 Kanto');
  await generateUntil(page, 1);
  await expect(pokemonName(page)).toHaveText('Budling');
  await expect(result(page)).toContainText('Sprout Pokémon, #1');
  await expect(result(page).getByRole('list', { name: 'Types' }).getByRole('listitem')).toHaveText(['Grass', 'Poison']);
  await expect(result(page).getByRole('term')).toHaveText([
    'Generation', 'Height', 'Weight', 'Abilities', 'HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed',
  ]);
  await expect(result(page).getByRole('definition')).toHaveText([
    '1 (Kanto)', '0.4 m', '6.0 kg', 'Quick Feet, Moody', '35', '55', '40', '50', '50', '90',
  ]);
});

test('says when a Pokémon is legendary', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '1 Kanto');
  await generateUntil(page, 2);
  await expect(result(page).getByRole('term').filter({ hasText: 'Rarity' })).toBeVisible();
  await expect(result(page).getByRole('definition').filter({ hasText: 'Legendary' })).toBeVisible();
});

test('picks only from the chosen generations', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '1 Kanto', '3 Hoenn');
  await expect(page.getByText('4 Pokémon to pick from', { exact: true })).toBeVisible();
  let previous = 0;
  for (let taps = 0; taps < 30; taps++) {
    await generate(page);
    const number = await shownNumber(page);
    expect([1, 2, 3, 6]).toContain(number);
    expect(number).not.toBe(previous);
    previous = number;
  }
});

test('a new generation shows up by itself', async ({ page }) => {
  await answerAsPokeApi(page);
  await page.route(`${API}generation`, (route) => answerJson(route, generationListAnswer([1, 10])));
  await page.route(`${API}generation/10`, (route) => answerJson(route, generationAnswer(10, 'new-region', [4])));
  await page.goto('/apps/random-pokemon/');
  await choose(page, '10 New Region');
  for (let taps = 0; taps < 2; taps++) {
    await generate(page);
    await expect(pokemonName(page)).toHaveText('Fernling');
  }
});

test('keeps a choice made while loading', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '3 Hoenn');
  const release = await holdRequests(page, `${API}pokemon/**`);
  await generateButton(page).click();
  await choose(page, '3 Hoenn', '2 Johto');
  release();
  await expect(pokemonName(page)).toHaveText(awkwardName);
  await expect(pressedGenerations(page)).toHaveText(['2 Johto']);
  await generate(page);
  expect([4, 5]).toContain(await shownNumber(page));
});

test('the picture waits to be asked for', async ({ page }) => {
  await openRandomPokemon(page);
  const pictureRequests = recordRequests(page, PICTURES);
  await generate(page);
  await expect(picture(page)).toHaveCount(0);
  expect(pictureRequests).toEqual([]);
  await button(page, 'Show picture').click();
  await expect(picture(page)).toHaveAccessibleName((await pokemonName(page).textContent())!);
  await expectLoadedPicture(page);
  expect(pictureRequests).toHaveLength(1);
  await button(page, 'Hide picture').click();
  await expect(picture(page)).toHaveCount(0);
});

test('the picture hides again for each new Pokémon', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  await button(page, 'Show picture').click();
  await generate(page);
  await expect(button(page, 'Show picture')).toBeVisible();
  await expect(picture(page)).toHaveCount(0);
});

test('nothing jumps when the picture shows', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  const topOnPage = (name: string) =>
    button(page, name).evaluate((toggle) => toggle.getBoundingClientRect().top + window.scrollY);
  const topWhileHidden = await topOnPage('Show picture');
  await button(page, 'Show picture').click();
  await expectLoadedPicture(page);
  expect(await topOnPage('Hide picture')).toBeCloseTo(topWhileHidden, 1);
});

test('extra taps while loading do nothing', async ({ page }) => {
  await openRandomPokemon(page);
  const pokemonRequests = recordRequests(page, `${API}pokemon/`);
  const release = await holdRequests(page, `${API}pokemon/**`);
  await generateButton(page).click();
  for (let taps = 0; taps < 3; taps++) await busyButton(page).click({ force: true });
  release();
  await expect(result(page)).toBeVisible();
  await expect(generateButton(page)).toBeVisible();
  expect(pokemonRequests).toHaveLength(1);
});

test('tells screen readers which Pokémon it is', async ({ page }) => {
  await openRandomPokemon(page);
  for (let taps = 0; taps < 2; taps++) {
    await generate(page);
    await expect(status(page)).toHaveText((await pokemonName(page).textContent())!);
  }
});

test('shows names exactly as PokeAPI gives them', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '3 Hoenn');
  await generate(page);
  await expect(pokemonName(page)).toHaveText(awkwardName);
  await button(page, 'Show picture').click();
  await expect(picture(page)).toHaveAccessibleName(awkwardName);
  await expect(page.locator('main b')).toHaveCount(0);
});

test('works with only the keyboard', async ({ page }) => {
  await openRandomPokemon(page);
  await tabTo(page, button(page, '2 Johto'));
  await page.keyboard.press('Space');
  await expect(button(page, '2 Johto')).toBeFocused();
  await expect(pressedGenerations(page)).toHaveText(['2 Johto']);
  await tabTo(page, generateButton(page));
  for (let taps = 0; taps < 2; taps++) {
    const previousName = taps === 0 ? '' : (await pokemonName(page).textContent())!;
    await page.keyboard.press('Enter');
    await expect(pokemonName(page)).not.toHaveText(previousName);
    await expect(generateButton(page)).toBeFocused();
  }
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, 'Show picture')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Hide picture')).toBeFocused();
  await expectLoadedPicture(page);
});

test('the bar never covers the control in focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await openRandomPokemon(page);
  await generate(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await button(page, 'All').focus();
  const allApps = page.getByRole('link', { name: 'All apps' });
  const isAtTheEnd = () => allApps.evaluate((end) => end === document.activeElement);
  for (let presses = 0; presses < 20 && !(await isAtTheEnd()); presses++) {
    await page.keyboard.press('Tab');
    const focusedBottom = await page.evaluate(() => document.activeElement!.getBoundingClientRect().bottom);
    const barTop = await page.locator('.bar').evaluate((bar) => bar.getBoundingClientRect().top);
    expect(focusedBottom).toBeLessThanOrEqual(barTop);
  }
  await expect(allApps).toBeFocused();
});

for (const { width, isTextDoubled } of [
  { width: 320, isTextDoubled: false },
  { width: 320, isTextDoubled: true },
  { width: 375, isTextDoubled: true },
]) {
  test(`long names fit at ${width} px${isTextDoubled ? ' with text at twice the size' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await openRandomPokemon(page);
    if (isTextDoubled) await doubleTextSize(page);
    await choose(page, '2 Johto');
    await generateUntil(page, 5);
    await expect(pokemonName(page)).toHaveText(longName);
    await expectNoSidewaysScroll(page);
    const cutTexts = await result(page).locator('*').evaluateAll((parts) =>
      parts.filter((part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0).map((part) => part.textContent),
    );
    expect(cutTexts).toEqual([]);
  });
}

for (const width of [320, 640, 1280]) {
  test(`the widest real name stays on one line at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openRandomPokemon(page);
    await choose(page, '1 Kanto');
    await generateUntil(page, 3);
    await expect(pokemonName(page)).toHaveText(widestName);
    const lines = await pokemonName(page).evaluate((heading) => heading.clientHeight / parseFloat(getComputedStyle(heading).lineHeight));
    expect(Math.round(lines)).toBe(1);
  });
}

test('contacts only PokeAPI', async ({ page, baseURL }) => {
  await answerAsPokeApi(page);
  const outside = await expectLight(page, '/apps/random-pokemon/', baseURL!);
  expect(outside).not.toEqual([]);
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!)) outside.push(request.url());
  });
  await generate(page);
  await button(page, 'Show picture').click();
  await expectLoadedPicture(page);
  expect(outside.filter((url) => !url.startsWith(API) && !url.startsWith(PICTURES))).toEqual([]);
});

test('stores nothing, and a refresh starts over', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '2 Johto');
  await generate(page);
  expect(page.url()).not.toMatch(/[?#]/);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
  await page.reload();
  await expectStartingState(page);
});

test('hides the drawings from screen readers', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  await expect(page.locator('svg').first()).toBeAttached();
  await expect(page.locator('svg:not([aria-hidden="true"])')).toHaveCount(0);
});

test('also opens without the final slash', async ({ page }) => {
  await answerAsPokeApi(page);
  const response = await page.goto('/apps/random-pokemon');
  expect(response!.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Random Pokémon');
});

const outages: { name: string; fail: (route: Route) => Promise<void> }[] = [
  { name: 'the connection drops', fail: (route) => route.abort() },
  { name: 'PokeAPI answers with an error', fail: (route) => route.fulfill({ status: 500 }) },
  {
    name: 'a Wi-Fi sign-in page answers instead',
    fail: (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<h1>Welcome to the hotel</h1>',
        headers: { 'access-control-allow-origin': '*' },
      }),
  },
];

for (const { name, fail } of outages) {
  test(`says it isn’t available when ${name}`, async ({ page }) => {
    await openRandomPokemon(page);
    await choose(page, '2 Johto');
    await generate(page);
    await page.route(`${API}**`, fail);
    await generateButton(page).click();
    await expect(unavailableMessage(page)).toBeInViewport();
    const explanation = 'PokeAPI, where the Pokémon come from, isn’t responding. Please try again in a little while.';
    await expect(page.getByText(explanation, { exact: true })).toBeVisible();
    await expect(status(page)).toHaveText(`This app isn’t available right now. ${explanation}`);
    await expect(result(page)).toHaveCount(0);
    await expect(tryAgainButton(page)).toBeVisible();
    await expect(pressedGenerations(page)).toHaveText(['2 Johto']);
  });
}

test('gives up after 8 seconds', async ({ page }) => {
  await openRandomPokemon(page);
  await holdRequests(page, `${API}**`);
  await generateButton(page).click();
  await page.waitForTimeout(6000);
  await expect(busyButton(page)).toBeVisible();
  await expect(unavailableMessage(page)).toBeVisible({ timeout: 4000 });
});

test('recovers with Try again', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '3 Hoenn');
  await page.route(`${API}**`, (route) => route.abort());
  await generateButton(page).click();
  await expect(unavailableMessage(page)).toBeVisible();
  await page.unroute(`${API}**`);
  await answerAsPokeApi(page);
  await tryAgainButton(page).click();
  await expect(pokemonName(page)).toHaveText(awkwardName);
  await expect(unavailableMessage(page)).toHaveCount(0);
  await expect(generateButton(page)).toBeVisible();
});

test('says so when it fails as the page opens, and recovers', async ({ page }) => {
  await page.route(`${API}**`, (route) => route.abort());
  await page.goto('/apps/random-pokemon/');
  await expect(unavailableMessage(page)).toBeVisible();
  await expect(generationButtons(page)).toHaveCount(0);
  await page.unroute(`${API}**`);
  await answerAsPokeApi(page);
  await tryAgainButton(page).click();
  await expect(result(page)).toBeVisible();
  await expect(pressedGenerations(page)).toHaveText(['All']);
  await expect(unavailableMessage(page)).toHaveCount(0);
});

test('keeps the Pokémon when only the picture fails', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  const failPicture = (route: Route) => route.abort();
  await page.route(`${PICTURES}**`, failPicture);
  await button(page, 'Show picture').click();
  await expect(unavailablePicture(page)).toBeVisible();
  await expect(pokemonName(page)).toBeVisible();
  await page.unroute(`${PICTURES}**`, failPicture);
  await button(page, 'Hide picture').click();
  await expect(unavailablePicture(page)).toHaveCount(0);
  await button(page, 'Show picture').click();
  await expectLoadedPicture(page);
});

test('gives up on a picture after 8 seconds, and tries again', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  await holdRequests(page, `${PICTURES}**`);
  await button(page, 'Show picture').click();
  await page.waitForTimeout(6000);
  await expect(hiddenMark(page)).toBeVisible();
  await expect(unavailablePicture(page)).toBeVisible({ timeout: 4000 });
  await page.unroute(`${PICTURES}**`);
  await answerAsPokeApi(page);
  await button(page, 'Hide picture').click();
  await button(page, 'Show picture').click();
  await expectLoadedPicture(page);
});

test('hiding a stalled picture and showing it again asks for it again', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  await holdRequests(page, `${PICTURES}**`);
  const stalled = page.waitForRequest(`${PICTURES}**`);
  await button(page, 'Show picture').click();
  await stalled;
  await button(page, 'Hide picture').click();
  await page.unroute(`${PICTURES}**`);
  await answerAsPokeApi(page);
  await button(page, 'Show picture').click();
  await expectLoadedPicture(page);
});

test('says so when there is no picture', async ({ page }) => {
  await openRandomPokemon(page);
  await choose(page, '3 Hoenn');
  const sprites = { other: { home: { front_default: null } } };
  await page.route(`${API}pokemon/6`, (route) => answerJson(route, { ...pokemonAnswer(6), sprites }));
  const pictureRequests = recordRequests(page, PICTURES);
  await generate(page);
  await button(page, 'Show picture').click();
  await expect(unavailablePicture(page)).toBeVisible();
  expect(pictureRequests).toEqual([]);
});

test('an old picture’s failure doesn’t touch the new Pokémon', async ({ page }) => {
  await openRandomPokemon(page);
  await generate(page);
  let failOldPicture = () => {};
  const oldPictureFailed = new Promise<void>((resolve) => {
    void page.route(`${PICTURES}**`, (route) => {
      failOldPicture = () => void route.abort().then(resolve);
    });
  });
  const oldPictureRequested = page.waitForRequest(`${PICTURES}**`);
  await button(page, 'Show picture').click();
  await oldPictureRequested;
  await generate(page);
  failOldPicture();
  await oldPictureFailed;
  await page.waitForTimeout(200);
  await expect(button(page, 'Show picture')).toBeVisible();
  await expect(unavailablePicture(page)).toHaveCount(0);
  await expect(hiddenMark(page)).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('says it needs JavaScript', async ({ page }) => {
    await page.goto('/apps/random-pokemon/');
    // getByText ignores everything inside a noscript element.
    const message = page.getByRole('main').getByRole('paragraph').first();
    await expect(message).toHaveText('Random Pokémon needs JavaScript, because it gets each Pokémon from PokeAPI as you play.');
    await expect(message).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(0);
  });
});
