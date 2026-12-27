import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (p: string) => fileURLToPath(new URL(`../sample-data/${p}`, import.meta.url));
let days: ((slug: string) => object) | null; // adds wind and temperature, which the samples were saved without
test.beforeEach(async ({ page, baseURL }) => {
  days = null;
  await page.clock.setFixedTime('2026-12-27T19:30:00Z'); // Sunday, 12:30 pm at Alta
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL && url.protocol.startsWith('http')) return route.abort();
    if (!url.pathname.startsWith('/data/')) return route.continue();
    const p = url.pathname.slice(6), slug = /^detail\/(.+)\.json$/.exec(p)?.[1];
    if (!existsSync(file(p))) return route.fulfill({ status: 404 });
    if (!slug || !days) return route.fulfill({ path: file(p) });
    const d = JSON.parse(readFileSync(file(p), 'utf8')), more = days(slug);
    d.forecast.days = d.forecast.days.map((x: object) => ({ ...x, ...more }));
    return route.fulfill({ json: d });
  });
});
const names = '.side h2';

test('compare mountains for the days you pick, and it is still there next time', async ({ page }) => {
  await page.goto('/choose');
  await expect(page.getByRole('heading', { name: 'Where to ski' })).toBeVisible();
  for (const [typed, name] of [['alta', 'Alta'], ['palis', 'Palisades Tahoe'], ['stowe', 'Stowe']]) {
    await page.getByLabel('Add a mountain by name').fill(typed!);
    await page.keyboard.press('Enter');
    await expect(page.locator(names).filter({ hasText: name! })).toBeVisible();
  }
  await page.getByLabel('First day').selectOption({ label: 'Thursday' });
  await page.getByLabel('Last day').selectOption({ label: 'Friday' });
  await expect(page.locator('.verdict')).toHaveText('Palisades Tahoe should get the most snow by Friday night: about 85 inches.');
  await expect(page.locator(names)).toHaveText(['Palisades Tahoe', 'Stowe', 'Alta']);
  await expect(page.locator('.side').first().locator('.on')).toHaveCount(2);
  // Every number has its source. These samples know no wind, so it is not offered.
  await expect(page.locator('.side').first().locator('.ahead .source')).toContainText('Modeled by Open-Meteo at 11 am');
  await expect(page.getByLabel('Put first').locator('option')).toHaveText(['Snow on the way', 'New snow, last 3 days', 'Snow this season']);
  await page.getByLabel('Put first').selectOption('season');
  await expect(page.locator(names).first()).toHaveText('Alta');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Take Stowe off' }).click();
  await page.reload();
  await expect(page.locator(names)).toHaveCount(2);
});

test('sort by wind and cold, with a tie called a tie', async ({ page }) => {
  days = (slug) => (slug.startsWith('alta') ? { highC: -10, gustKmh: 70 } : slug.startsWith('vail') ? { highC: -4, gustKmh: 30 } : { highC: null, gustKmh: 30.2 });
  await page.goto('/compare/alta-ski-area-us-ut/vail-us-co/stowe-mountain-resort-us-vt');
  await page.getByLabel('Put first').selectOption('cold');
  await expect(page.locator('.verdict')).toHaveText('Alta should stay the coldest today. One has no reading.');
  await expect(page.locator(names)).toHaveText(['Alta', 'Vail', 'Stowe']);
  await expect(page.locator('.side').last().locator('.lead-fact')).toContainText('No reading');
  await page.getByLabel('Put first').selectOption('wind');
  await expect(page.locator('.verdict')).toHaveText('2 of them come out the same: gusts up to 19 mph today.');
  // A shared link does not replace the reader's own list until they change it.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await page.getByRole('button', { name: 'Take Vail off' }).click();
  await expect(page).toHaveURL('/choose');
  await expect(page.locator(names)).toHaveCount(2);
});

test('the most snow, near my mountain, and one press compares it', async ({ page }) => {
  await page.goto('/r/alta-ski-area-us-ut');
  await page.getByRole('button', { name: 'Make this my mountain' }).click();
  await page.getByRole('link', { name: 'Choose' }).click();
  await expect(page.locator(names)).toHaveText(['Alta']);
  await page.getByLabel('Snow', { exact: true }).selectOption('depth');
  await page.getByLabel('Where').selectOption({ label: 'Within 100 miles of Alta' });
  await expect(page.locator('.ranks li .row b')).toHaveText(['Alta', 'Snowbird']);
  await expect(page.locator('.ranks li').first()).toContainText(/Station, \d+ h ago/);
  await page.getByRole('button', { name: 'Compare Snowbird' }).click();
  await expect(page.locator(names)).toHaveCount(2);
});
