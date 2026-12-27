import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outside: string[] = [], MORNING = fileURLToPath(new URL('./alta-morning.json', import.meta.url));
let detail: string | null; // stands in for Alta's own file
test.beforeEach(async ({ page, baseURL }) => {
  outside.length = 0; detail = null;
  // Frozen sample data and a frozen clock, so the result does not depend on today's weather.
  await page.clock.setFixedTime('2026-12-27T19:30:00Z');
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL && url.protocol.startsWith('http')) { outside.push(url.hostname); return route.abort(); }
    if (!url.pathname.startsWith('/data/')) return route.continue();
    if (detail && url.pathname === '/data/detail/alta-ski-area-us-ut.json') return route.fulfill({ body: detail, contentType: 'application/json' });
    const path = fileURLToPath(new URL(`../sample-data/${url.pathname.slice(6)}`, import.meta.url));
    return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
  });
});

test('first visit: search for a mountain, and the site opens on it from then on', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Which mountain is yours?' })).toBeVisible();
  await page.getByLabel('Search by name').fill('palis');
  await expect(page.locator('.rows').getByRole('link')).toHaveCount(1);
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Palisades Tahoe', level: 1 })).toBeFocused();
  // The answer, the number that leads, and the depth, each with its source and age.
  await expect(page.locator('.answer')).toContainText('13 inches fell in the last day. No snow today, then about 85 inches by Friday.');
  await expect(page.locator('.huge')).toHaveText(/^13 in\s*new in the last 24 hours\s*Station, read at 10 am$/);
  await expect(page.locator('.depth')).toContainText('43 in on the ground');
  await expect(page.locator('.depth .source')).toHaveText('Station at 8,009 ft, 0.7 mi from the resort. Read at 10 am.');
  await expect(page.getByRole('link', { name: 'Open Palisades Tahoe\u2019s report' })).toHaveAttribute('href', 'https://www.palisadestahoe.com/mountain-information/mountain-report');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Palisades Tahoe', level: 1 })).toBeVisible();
  // The browser talks to nobody else: no weather service, no map tiles.
  expect(outside).toEqual([]);
});

test('first visit: choose from a state, then change to another mountain', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Or choose a state or province').selectOption({ label: 'Vermont (1)' });
  await page.getByRole('link', { name: /Stowe/ }).click();
  await expect(page.getByRole('heading', { name: 'Stowe', level: 1 })).toBeVisible();
  // No sensor: said in words, and nothing stands in for the depth.
  await expect(page.locator('.depth')).toHaveText('No snow depth here. There is no working sensor near Stowe, and the weather model is too far off to show.');
  await expect(page.locator('.huge')).toContainText('Modeled by Open-Meteo');

  await page.getByRole('link', { name: 'Find another mountain' }).click();
  await page.getByRole('link', { name: 'Vail' }).click();
  await expect(page).toHaveURL('/r/vail-us-co');
  await page.getByRole('button', { name: 'Make this my mountain' }).click();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Vail', level: 1 })).toBeVisible();
  await expect(page.locator('.others')).toContainText('Stowe');
});

test('the picture and its lifts line up at every size, and nothing spills sideways', async ({ page }) => {
  for (const width of [360, 640, 1000, 1700]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/r/whistler-blackcomb-ca-bc');
    const img = page.locator('.print img'), lifts = page.locator(width < 640 ? '.lifts.tall' : '.lifts.wide');
    await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(width < 640 ? 840 : 1800);
    await expect(lifts).toBeVisible();
    const [a, b] = [(await img.boundingBox())!, (await lifts.boundingBox())!];
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(1.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('in the morning: last night leads, and the day is listed by the hour', async ({ page }) => {
  detail = readFileSync(MORNING, 'utf8');
  await page.clock.setFixedTime('2026-12-22T17:20:00Z');
  await page.goto('/r/alta-ski-area-us-ut');
  await expect(page.locator('.answer')).toContainText('3 inches fell overnight.');
  await expect(page.locator('.huge')).toHaveText(/^3 in\s*new overnight, since 4 pm\s*Station, read at 7 am$/);
  const day = page.getByRole('table');
  await expect(day.getByRole('row')).toHaveCount(6);
  await expect(day.locator('.now th')).toHaveText(/^10 am\s*now$/);
  expect(await day.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test('when readings differ in age, each says its own, in small print', async ({ page }) => {
  const d = JSON.parse(readFileSync(MORNING, 'utf8'));
  for (const k of ['new24', 'new48', 'new72']) d.summary[k].observedAt = '2026-12-22T17:00:00.000Z';
  detail = JSON.stringify(d);
  await page.clock.setFixedTime('2026-12-22T17:20:00Z');
  await page.goto('/r/alta-ski-area-us-ut');
  const source = page.locator('.spans .source').first(), size = (e: Element) => getComputedStyle(e).fontSize;
  await expect(source).toHaveText('Station, read at 10 am');
  // The word once took on the bold size of the number beside it.
  expect(await source.locator('b').evaluate(size)).toBe(await source.evaluate(size));
});

test('open lifts show with the resort\u2019s name and time today, and only the link tomorrow', async ({ page }) => {
  const list = (n: number, open: number) => Array.from({ length: n }, (_, i) => ({ name: `Lift ${i + 1}`, status: i < open ? 'open' : 'closed', hours: null }));
  detail = JSON.stringify({ ...JSON.parse(readFileSync(MORNING, 'utf8')), open: {
    sourceName: 'Alta', url: 'https://www.example.com/report', readAt: '2026-12-22T14:05:00Z', reportDay: '2026-12-22', updatedAt: '2026-12-22T13:00:00Z', updatedText: null,
    lifts: { open: 2, total: 5, list: list(5, 2) }, trails: { open: 1, total: 1, groomed: 1, unit: 'trail', list: [{ name: 'Main', area: 'Front', rating: 'easier', status: 'open', groomed: true }] } } });
  await page.clock.setFixedTime('2026-12-22T17:20:00Z');
  await page.goto('/r/alta-ski-area-us-ut');
  const open = page.locator('.open');
  await expect(open).toContainText('2 of 5 lifts are open, and 1 of 1 trail. 1 is groomed.');
  await expect(open.locator('.source')).toHaveText('Reported by Alta, updated at 6 am.');
  await open.locator('summary', { hasText: 'Lifts' }).focus();
  await page.keyboard.press('Enter');
  await expect(open.getByText('Lift 5')).toBeVisible();

  await page.clock.setFixedTime('2026-12-23T17:20:00Z');
  await page.reload();
  await expect(open).toContainText('Alta posts its own lift and trail report.');
  await expect(open).not.toContainText('2 of 5');
  await expect(open.getByRole('link', { name: 'Open Alta\u2019s report' })).toHaveAttribute('href', 'https://www.alta.com/lift-terrain-status');
});

test('old numbers are called old, and parked mountains are explained', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-30T19:30:00Z');
  await page.goto('/r/alta-ski-area-us-ut');
  await expect(page.locator('.notice')).toContainText('These numbers are old. They were last updated Sunday at');
  await page.goto('/r/niseko-united-jp-01');
  await expect(page.locator('.notice')).toContainText('outside the United States and Canada');
});
