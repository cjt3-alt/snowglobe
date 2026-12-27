import { expect, test, type Page } from '@playwright/test';

const SITE = 'http://localhost:5199/snowglobe', ALTA = `${SITE}/r/alta-ski-area-us-ut`;
const missing: string[] = [];
test.beforeEach(async ({ page }) => {
  missing.length = 0;
  await page.route((url) => url.hostname !== 'localhost', (r) => r.abort());
  page.on('response', (r) => { if (r.status() >= 400 && r.request().resourceType() !== 'document') missing.push(r.url()); });
  page.on('request', (r) => { if (r.url().startsWith('http://localhost') && !r.url().startsWith(SITE)) missing.push(r.url()); });
});
const alta = (page: Page) => page.getByRole('heading', { name: 'Alta Ski Area' });

test('on GitHub Pages: links opened directly, reloads and Back stay inside /snowglobe/', async ({ page }) => {
  expect((await page.goto(ALTA))!.status()).toBe(200);
  await expect(alta(page)).toBeVisible();
  await expect(page.locator('.hero strong')).toHaveText('16 in');
  await page.getByRole('button', { name: 'Favorite' }).click();
  // Every site of one GitHub account shares the browser's storage, so the names carry the site's own.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['snowglobe:favorites']);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Make this my mountain' })).toBeVisible();
  await expect(alta(page)).toBeVisible();
  await page.getByRole('button', { name: 'Back to the globe' }).click();
  await expect(page).toHaveURL(`${SITE}/`);

  await page.getByRole('combobox', { name: /Search resorts/ }).fill('alta');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(ALTA);
  await page.goBack();
  await expect(page).toHaveURL(`${SITE}/`);

  expect((await page.goto(`${SITE}/about`))!.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'About Snowglobe' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(`${SITE}/`);

  await page.goto(`${SITE}/compare/alta-ski-area-us-ut/vail-us-co`);
  await expect(page.getByRole('heading', { name: 'Compare two resorts' })).toBeVisible();
  expect(missing).toEqual([]);
  await page.goto(`${SITE}/r/no-such-resort`);
  await expect(page.getByRole('alert')).toContainText('There is no resort at this address');
});

test('on GitHub Pages: links in the snow list and to the about page work in a new tab', async ({ page }, info) => {
  await page.goto(`${SITE}/`);
  await expect(page.getByRole('region', { name: 'Map controls and legend' }).locator('a[href="/snowglobe/about"]').first()).toBeAttached();
  await expect(page.locator('h1 a')).toHaveAttribute('href', '/snowglobe/');
  if (info.project.name === 'desktop') await expect(page.locator('.list').getByRole('link', { name: /^Vail/ })).toHaveAttribute('href', '/snowglobe/r/vail-us-co');
  expect(missing).toEqual([]);
});
