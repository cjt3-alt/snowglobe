import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ResortDetail } from '@snowglobe/shared';
import { SnowTimes } from './SnowTimes.tsx';

const read = (slug: string) => ResortDetail.parse(JSON.parse(readFileSync(new URL(`../../sample-data/detail/${slug}.json`, import.meta.url), 'utf8')));
const alta = read('alta-ski-area-us-ut'), now = Date.parse('2026-12-23T05:30:00Z');
const draw = (d: ResortDetail, at = now) => renderToStaticMarkup(<SnowTimes detail={d} units="imperial" now={at} />);

it('gives every block in words, with the source and age once below', () => {
  const html = draw(alta);
  expect(html).toContain('No snow forecast before midnight Thursday.');
  expect(html).toContain('Between now and midnight: snow 0 in, temperature −4°F, wind 13 mph, gusts 22 mph');
  expect(html).toContain('<b>Modeled</b> · Open-Meteo · 30 min ago');
});
it('shows a missing value as missing, never as 0', () => {
  const blocks = alta.forecast.blocks!.map((b) => ({ ...b, cm: null, windKmh: null }));
  const html = draw({ ...alta, forecast: { ...alta.forecast, blocks } });
  expect(html).toContain('snow No reading, temperature −4°F, wind No reading');
  expect(html).toContain('<b>n/a</b>');
  expect(html).not.toContain('<b>0</b>');
});
it('says so when a file has no blocks, or only old ones', () => {
  expect(draw(read('niseko-united-jp-01'))).toContain('No forecast by the hour for this resort yet.');
  expect(draw(alta, now + 10 * 86_400_000)).toContain('has run out. It was read 10 days ago.');
});
