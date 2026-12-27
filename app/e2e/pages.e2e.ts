import { expect, test } from '@playwright/test';

const SITE = 'http://localhost:5199/snowglobe', ALTA = `${SITE}/r/alta-ski-area-us-ut`;
const missing: string[] = [];
test.beforeEach(async ({ page }) => {
  missing.length = 0;
  await page.route((url) => url.hostname !== 'localhost', (r) => r.abort());
  page.on('response', (r) => { if (r.status() >= 400 && r.request().resourceType() !== 'document') missing.push(r.url()); });
  page.on('request', (r) => { if (r.url().startsWith('http://localhost') && !r.url().startsWith(SITE)) missing.push(r.url()); });
});

test('on GitHub Pages: links opened directly, reloads and Back stay inside /snowglobe/', async ({ page }) => {
  const alta = page.getByRole('heading', { name: 'Alta', level: 1 });
  expect((await page.goto(ALTA))!.status()).toBe(200);
  await expect(alta).toBeVisible();
  await expect.poll(() => page.locator('.print img').evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Make this my mountain' }).click();
  // Every site of one GitHub account shares the browser's storage, so the names carry the site's own.
  expect((await page.evaluate(() => Object.keys(localStorage))).sort()).toEqual(['snowglobe:favorites', 'snowglobe:home']);
  await page.goto(`${SITE}/`);
  await expect(alta).toBeVisible();

  await page.getByRole('link', { name: 'Choose' }).click();
  await expect(page).toHaveURL(`${SITE}/choose`);
  await expect.poll(() => page.locator('.band img').first().evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Find another mountain' }).click();
  await expect(page).toHaveURL(`${SITE}/all`);
  await expect.poll(() => page.locator('.wall img').first().evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(`${SITE}/`);
  await expect(alta).toBeVisible();
  for (const [path, title] of [['about', 'About Snowglobe'], ['choose', 'Where to ski'], ['all', 'All mountains']]) {
    expect((await page.goto(`${SITE}/${path}`))!.status()).toBe(200);
    await expect(page.getByRole('heading', { name: title! })).toBeVisible();
  }
  await expect(page.locator('.wall').getByRole('link', { name: 'Vail' })).toHaveAttribute('href', '/snowglobe/r/vail-us-co');
  expect(missing).toEqual([]);
  await page.goto(`${SITE}/r/no-such-resort`);
  await expect(page.getByRole('status')).toContainText('There is no mountain at this address');
});
