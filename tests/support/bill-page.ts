import { expect, type Page } from '@playwright/test';

interface ItemEntry {
  name: string;
  price: string;
  sharers?: string[];
}

export async function openBillSplitter(page: Page): Promise<void> {
  await page.goto('/apps/bill-splitter/');
  await expect(page.getByRole('textbox', { name: 'Total you paid, with tax and tip' })).toBeVisible();
}

export async function addItem(page: Page, { name, price, sharers = [] }: ItemEntry): Promise<void> {
  await page.getByRole('button', { name: 'Add an item' }).click();
  await page.getByRole('textbox', { name: /^Item \d+$/ }).fill(name);
  await page.getByRole('textbox', { name: /^Price of item \d+$/ }).fill(price);
  const choices = page.getByRole('group', { name: /^Who had item \d+$/ });
  for (const sharer of sharers) await choices.getByRole('button', { name: sharer, exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
}

// The page ignores presses among the items for a moment after one opens.
export async function waitOutOpeningPause(page: Page): Promise<void> {
  await page.waitForTimeout(450);
}

export async function openItem(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name }).click();
  await waitOutOpeningPause(page);
}

export async function enterDinner(page: Page): Promise<void> {
  await page.getByRole('textbox', { name: 'Total you paid, with tax and tip' }).fill('90.21');
  await page.getByRole('textbox', { name: 'Add names' }).fill('Jed, Ana, Sam');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await addItem(page, { name: 'Ramen', price: '17.50', sharers: ['Jed'] });
  await addItem(page, { name: 'Katsu curry', price: '19.00', sharers: ['Ana'] });
  await addItem(page, { name: 'Gyoza', price: '9.50' });
  await addItem(page, { name: 'Udon', price: '24.00', sharers: ['Sam'] });
}
