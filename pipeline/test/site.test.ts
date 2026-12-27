import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WORLD } from '../scope.ts';
import { State } from '../state.ts';
import { addPages, address, copyData, push, setSite, site, uploadIfDue } from '../steps/site.ts';

const SAMPLE = fileURLToPath(new URL('../../app/sample-data/', import.meta.url));
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snowglobe-')); vi.spyOn(console, 'log').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { rmSync(dir, { recursive: true }); vi.restoreAllMocks(); });
const json = (p: string) => JSON.parse(readFileSync(join(dir, p), 'utf8'));

it('knows where a repository is served', () => {
  for (const r of ['https://github.com/me/snowglobe', 'https://github.com/me/snowglobe.git\n', 'git@github.com:me/snowglobe.git'])
    expect(address(r)).toEqual({ owner: 'me', base: '/snowglobe/', url: 'https://me.github.io/snowglobe/' });
  expect(() => address('https://example.com/me/snowglobe')).toThrow('not a GitHub');
});
it('copies only published files, without modeled depth', () => {
  cpSync(SAMPLE, join(dir, 'in'), { recursive: true });
  for (const f of ['state.sqlite', 'print/drawn.json', 'snow.json.tmp', 'detail/vail-us-co.json.tmp', 'detail/gone.json']) writeFileSync(join(dir, 'in', f), '{}');
  const stowe = 'in/detail/stowe-mountain-resort-us-vt.json', d = json(stowe);
  d.summary.depth.value = 99;
  writeFileSync(join(dir, stowe), JSON.stringify(d));
  const slugs = copyData(join(dir, 'in'), join(dir, 'out'), WORLD, 8);
  expect(slugs).toHaveLength(8);
  expect(readdirSync(join(dir, 'out')).sort()).toEqual(['detail', 'geo', 'print', 'resorts.json', 'season', 'snow.json']);
  expect(readdirSync(join(dir, 'out/print')).sort()).toEqual(slugs.flatMap((s) => [`${s}-tall.webp`, `${s}-wide.webp`, `${s}.json`]).sort());
  expect(readdirSync(join(dir, 'out/detail')).sort()).toEqual(slugs.map((s) => `${s}.json`).sort());
  expect(json('out/detail/stowe-mountain-resort-us-vt.json').summary.depth.value).toBeNull();
});
it('refuses sample data and unfinished data', () => {
  expect(() => copyData(SAMPLE, join(dir, 'out'))).toThrow('sample data');
  cpSync(SAMPLE, join(dir, 'in'), { recursive: true });
  rmSync(join(dir, 'in/detail/vail-us-co.json'));
  expect(() => copyData(join(dir, 'in'), join(dir, 'out'), WORLD, 8)).toThrow('Only 7 of 8 resorts have detail data');
});
it('replaces the branch with a single commit each time, and leaves other branches alone', async () => {
  const remote = join(dir, 'remote.git'), web = join(dir, 'web'), git = (...a: string[]) => execFileSync('git', ['--git-dir', remote, ...a], { encoding: 'utf8' }).trim();
  execFileSync('git', ['init', '-q', '--bare', remote]);
  const main = git('-c', 'user.name=a', '-c', 'user.email=a@b.c', 'commit-tree', git('hash-object', '-t', 'tree', '-w', '--stdin'), '-m', 'main');
  git('update-ref', 'refs/heads/main', main);
  cpSync(join(SAMPLE, 'geo'), web, { recursive: true });
  writeFileSync(join(web, 'index.html'), 'one');
  addPages(web, ['vail-us-co']);
  const go = () => push({ dir: web, gitDir: join(dir, 'site.git'), remote, owner: 'me', ask: false });
  await go();
  expect(git('show', 'gh-pages:r/vail-us-co.html')).toBe('one');
  writeFileSync(join(web, 'index.html'), 'two');
  rmSync(join(web, 'about.html'));
  await go();
  expect(git('show', 'gh-pages:index.html')).toBe('two');
  expect(git('ls-tree', '--name-only', 'gh-pages').split('\n')).not.toContain('about.html');
  expect(git('rev-list', '--count', 'gh-pages')).toBe('1');
  expect(git('log', '-1', '--format=%an %ae', 'gh-pages')).toBe('Snowglobe me@users.noreply.github.com');
  expect(git('rev-parse', 'main')).toBe(main);
  expect(existsSync(join(web, '.git'))).toBe(false);
}, 20_000);
it('uploads only when turned on, and a failure waits for the next update', async () => {
  const state = new State(':memory:'), go = vi.fn(async () => 'https://x');
  setSite(state, { pending: true });
  await uploadIfDue(state, go, 1);
  expect(go).not.toHaveBeenCalled();
  setSite(state, { on: true });
  await uploadIfDue(state, async () => { throw new Error('offline'); }, 2);
  expect(site(state)).toEqual({ on: true, pending: true, at: null, error: 'offline' });
  await uploadIfDue(state, go, 3);
  await uploadIfDue(state, go, 4);
  expect(go).toHaveBeenCalledTimes(1);
  expect(site(state)).toEqual({ on: true, pending: false, at: 3, error: null });
  state.db.close();
});
