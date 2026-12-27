import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MAJORS } from '../marks/majors.ts';
import { REPORTS, reportLink } from './reports.ts';

it('has a direct lift and trail page for every major resort', () => expect(Object.keys(MAJORS).filter((s) => !REPORTS[s])).toEqual([]));
it('links under addresses that exist, never to a front page', () => {
  const slugs = new Set(Object.values(JSON.parse(readFileSync(new URL('../../../pipeline/data/slugs.json', import.meta.url), 'utf8'))));
  for (const [slug, href] of Object.entries(REPORTS)) {
    const { protocol, pathname, search } = new URL(href);
    expect(slugs.has(slug), slug).toBe(true);
    expect([protocol, search, pathname.length > 1], slug).toEqual(['https:', '', true]);
  }
  expect(new Set(Object.values(REPORTS)).size).toBe(Object.keys(REPORTS).length);
});
it('says so when it only knows the website, and gives no link when it knows nothing', () => {
  expect(reportLink('vail-us-co', 'Vail', 'https://www.vail.com')).toMatchObject({ href: REPORTS['vail-us-co'], label: 'Open Vail’s report' });
  const link = reportLink('small-hill', 'Small Hill', 'https://smallhill.example/');
  expect(link).toMatchObject({ href: 'https://smallhill.example/', label: 'Go to Small Hill’s website' });
  expect(link!.note).toContain('no direct link');
  expect(reportLink('small-hill', 'Small Hill', null)).toBeNull();
});
