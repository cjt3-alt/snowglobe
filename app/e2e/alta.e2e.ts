import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outside: string[] = [];
test.beforeEach(async ({ page, baseURL }) => {
  outside.length = 0;
  // Frozen sample data, so the result does not depend on today's weather. Map tiles are left out.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL && url.protocol.startsWith('http')) { outside.push(url.hostname); return route.abort(); }
    if (!url.pathname.startsWith('/data/')) return route.continue();
    const path = fileURLToPath(new URL(`../sample-data/${url.pathname.slice(6)}`, import.meta.url));
    return existsSync(path) ? route.fulfill({ path, contentType: 'application/json' }) : route.fulfill({ status: 404 });
  });
});

test('search "alta", read its new snow, depth and source, go back to the globe', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: /Search resorts/ }).fill('alta');
  await expect(page.getByRole('option').first()).toContainText('Alta Ski Area');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/r\/alta-ski-area-us-ut$/);
  const panel = page.getByRole('complementary', { name: 'Alta Ski Area' });
  await expect(panel.getByRole('heading', { name: 'Alta Ski Area' })).toBeFocused();
  // New snow leads, depth comes second, and each has its own source and age.
  const hero = panel.locator('.hero'), second = panel.locator('.second'), source = /^Atwater station, 0\.9 mi away · .+ ago$/;
  await expect(panel.locator('.answer')).toContainText('16 in of new snow in 3 days.');
  await expect(hero.locator('strong')).toHaveText('16 in');
  await expect(hero.locator('.source')).toHaveText(source);
  await expect(second).toContainText('50 in snow depth');
  await expect(second.locator('.source')).toHaveText(source);

  // The details are folded, and open from the keyboard.
  await expect(panel.locator('.conditions')).toBeHidden();
  await panel.locator('summary', { hasText: 'On the mountain now' }).focus();
  await page.keyboard.press('Enter');
  await expect(panel.locator('.conditions')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Map controls and legend' })).toBeVisible();

  // The browser never calls a weather service.
  expect(outside.filter((h) => !/(mapterhorn\.com|openfreemap\.org)$/.test(h))).toEqual([]);
});

test('when it snows: the next 48 hours, with source and age, and a file without them still opens', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-24T07:30:00Z'); // the samples are frozen, so the clock is too
  await page.goto('/r/alta-ski-area-us-ut');
  const panel = page.getByRole('complementary', { name: 'Alta Ski Area' });
  await expect(panel.getByText('About 3 in of snow before 4 AM Saturday. Most of it Friday 8 PM to Saturday 4 AM, around 14°F with 4 mph wind.')).toBeVisible();
  await expect(panel.locator('.times .bar')).toHaveCount(13);
  await expect(panel.locator('.times + .source')).toHaveText('Modeled · Open-Meteo · 27 h ago. In blocks of 4 hours, local time, at 9,547 ft.');
  // Nothing in the narrow columns may spill over the next one or out of the panel.
  expect(await panel.locator('.times').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);

  await page.goto('/r/niseko-united-jp-01');
  await expect(page.getByText('No forecast by the hour for this resort yet.')).toBeVisible();
  await expect(page.locator('.strip')).toBeVisible();
});

test('a favorite is kept, and comes first in search', async ({ page }) => {
  await page.goto('/r/niseko-united-jp-01');
  await page.getByRole('button', { name: 'Favorite' }).click();
  await page.goto('/');
  await page.getByRole('combobox', { name: /Search resorts/ }).click();
  await expect(page.getByRole('option').first()).toContainText('Niseko United');
});

test('the app opens on my mountain, with the globe one tap away', async ({ page }) => {
  await page.goto('/r/niseko-united-jp-01');
  await expect(page.getByRole('button', { name: 'Make this my mountain' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Favorite' }).click();
  await page.getByRole('button', { name: 'Make this my mountain' }).click();
  await expect(page.locator('.home-line')).toContainText('Snowglobe opens here');

  await page.goto('/');
  await expect(page).toHaveURL(/\/r\/niseko-united-jp-01$/);
  await expect(page.getByRole('heading', { name: 'Niseko United' })).toBeFocused();
  await page.getByRole('button', { name: 'Back to the globe' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('region', { name: 'Map controls and legend' })).toBeVisible();
  // Reloading the globe keeps the globe, and a link to another resort still opens that resort.
  await page.reload();
  await page.getByRole('combobox', { name: /Search resorts/ }).click();
  await expect(page.getByRole('group', { name: 'My mountain' })).toContainText('Niseko United');
  await expect(page).toHaveURL('/');
  await page.goto('/r/alta-ski-area-us-ut');
  await expect(page.getByRole('heading', { name: 'Alta Ski Area' })).toBeVisible();

  // Taking the star away clears it.
  await page.goto('/');
  await page.getByRole('button', { name: 'Favorite' }).click();
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Map controls and legend' })).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('two resorts side by side, each number with its own source', async ({ page }) => {
  await page.goto('/r/alta-ski-area-us-ut');
  await page.getByRole('button', { name: 'Compare' }).click();
  await page.getByRole('combobox', { name: 'Find the second resort' }).fill('st anton');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/compare\/alta-ski-area-us-ut\/st-anton/);
  await expect(page.getByRole('heading', { name: 'Compare two resorts' })).toBeFocused();
  const depth = page.locator('.compare section', { hasText: 'Snow depth' }).getByRole('listitem');
  await expect(depth.nth(0)).toContainText(/50 in\s*Atwater station, 0\.9 mi away/);
  await expect(depth.nth(1)).toContainText('No reliable snow depth here');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/r\/alta-ski-area-us-ut$/);
});

test('pointing at a row in the snow list marks that resort on the globe', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'needs a mouse');
  await page.goto('/');
  await page.mouse.move(640, 400); // start on the map, which clears its highlight as the mouse leaves
  await page.locator('.list').getByRole('link', { name: /^Vail/ }).hover();
  await expect(page.locator('.card')).toContainText('Vail');
});

test('nothing can scroll the page away from under the panel', async ({ page }) => {
  await page.goto('/r/alta-ski-area-us-ut');
  await expect(page.locator('.stake')).toBeVisible();
  // Only once landed: by then the glass rim is thousands of pixels wide, which is what made the page scrollable.
  await expect.poll(() => page.locator('.globe-rim').evaluate((e) => (e as HTMLElement).offsetWidth), { timeout: 15_000 }).toBeGreaterThan(5000);
  const slid = await page.evaluate(() => {
    for (const d of document.querySelectorAll('details')) d.open = true;
    const boxes = ['html', 'body', 'main', '.globe', '.panel'].map((q) => document.querySelector(q)!), most = boxes.map(() => 0);
    for (const e of document.querySelectorAll('.stake, .sources, .panel .sr')) for (const block of ['start', 'center', 'end'] as const) {
      e.scrollIntoView({ block });
      boxes.forEach((b, i) => { most[i] = Math.max(most[i]!, b.scrollTop); }); // the next one may slide it back
    }
    return most;
  });
  expect(slid).toEqual([0, 0, 0, 0, 0]);
});
