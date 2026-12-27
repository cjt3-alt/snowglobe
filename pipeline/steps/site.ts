import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { hideModeledDepth, Print, ResortDetail, ResortsFile, SeasonFile, SnowFile } from '@snowglobe/shared';
import { shown, WORLD, type Scope } from '../scope.ts';
import type { State } from '../state.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), APP = join(ROOT, 'app');
/** The only branch this file ever writes to. GitHub Pages serves it as it is. */
export const BRANCH = 'gh-pages';
const exec = promisify(execFile);

/** What the update remembers about the website. `pending` means finished data is waiting to go up. */
export interface Site { on: boolean; pending: boolean; at: number | null; error: string | null }
export const site = (state: State): Site => state.get<Site>('site') ?? { on: false, pending: false, at: null, error: null };
export const setSite = (state: State, change: Partial<Site>) => state.set('site', { ...site(state), ...change });

/** "https://github.com/owner/snowglobe.git" is served at owner.github.io/snowglobe/. */
export function address(remote: string): { owner: string; base: string; url: string } {
  const m = /github\.com[:/]([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(remote.trim());
  if (!m) throw new Error('The remote "origin" is not a GitHub repository');
  return { owner: m[1]!, base: `/${m[2]}/`, url: `https://${m[1]}.github.io/${m[2]}/` };
}

/**
 * Copies the published files by name, so nothing else in the folder can go up by accident. Every file is read and checked first.
 * Refuses the 8 samples and anything under 90% complete. Returns the slugs.
 */
export function copyData(from: string, to: string, scope: Scope = WORLD, atLeast = scope.focus ? 500 : 1000): string[] {
  const read = (p: string) => JSON.parse(readFileSync(join(from, p), 'utf8'));
  const resorts = shown(scope, ResortsFile.parse(read('resorts.json'))), snow = SnowFile.parse(read('snow.json')), known = new Set(resorts.map((r) => r.key));
  if (resorts.length < atLeast) throw new Error(`Only ${resorts.length} resorts here, so this looks like sample data`);
  const write = (p: string, data: unknown) => writeFileSync(join(to, p), JSON.stringify(data));
  for (const d of ['geo', 'detail', 'season', 'print']) mkdirSync(join(to, d), { recursive: true });
  write('resorts.json', resorts);
  write('snow.json', { ...snow, resorts: snow.resorts.filter((r) => !scope.focus || known.has(r.key)).map(hideModeledDepth) });
  const count = { snow: snow.resorts.filter((r) => known.has(r.key)).length, geo: 0, detail: 0 };
  for (const { slug } of resorts) {
    const file = `${slug}.json`;
    if (existsSync(join(from, 'geo', file))) { copyFileSync(join(from, 'geo', file), join(to, 'geo', file)); count.geo++; }
    if (existsSync(join(from, 'detail', file))) { const d = ResortDetail.parse(read(`detail/${file}`)); write(`detail/${file}`, { ...d, summary: hideModeledDepth(d.summary) }); count.detail++; }
    // Not counted: a resort has none until its first finished day.
    if (existsSync(join(from, 'season', file))) write(`season/${file}`, SeasonFile.parse(read(`season/${file}`)));
    // Not counted either: a new resort waits for its picture, and the page does without.
    const print = [file, `${slug}-wide.webp`, `${slug}-tall.webp`].map((n) => join('print', n));
    if (print.every((n) => existsSync(join(from, n)))) { write(print[0]!, Print.parse(read(print[0]!))); for (const n of print.slice(1)) copyFileSync(join(from, n), join(to, n)); }
  }
  for (const [what, n] of Object.entries(count)) if (n < resorts.length * 0.9) throw new Error(`Only ${n} of ${resorts.length} resorts have ${what} data`);
  return resorts.map((r) => r.slug);
}

/**
 * GitHub Pages has no fallback to index.html. Each resort and the about page get their own copy, so a shared link answers 200.
 * 404.html is the app too, for compare pages and unknown addresses. Git stores the copies once.
 */
export function addPages(dir: string, slugs: string[]) {
  const html = join(dir, 'index.html');
  mkdirSync(join(dir, 'r'), { recursive: true });
  for (const p of ['404', 'about', 'all', 'choose', ...slugs.map((s) => `r/${s}`)]) copyFileSync(html, join(dir, `${p}.html`));
  writeFileSync(join(dir, '.nojekyll'), '');
}

export async function buildSite(o: { data: string; out: string; base: string; scope?: Scope; atLeast?: number }) {
  const { build } = await import('vite'); // only here, so a problem with it cannot stop an update
  await build({ root: APP, configFile: join(APP, 'vite.config.ts'), base: o.base, logLevel: 'warn', build: { outDir: o.out, emptyOutDir: true, copyPublicDir: false } });
  addPages(o.out, copyData(o.data, join(o.out, 'data'), o.scope, o.atLeast));
}

/**
 * Replaces the branch with one commit that has no parent, so the repository does not grow with every update.
 * It works from its own git folder and never touches the project's branches or files.
 */
export async function push(o: { dir: string; gitDir: string; remote: string; owner: string; ask: boolean }) {
  const name = 'Snowglobe', email = `${o.owner}@users.noreply.github.com`;
  // Without a person there, git must fail and not wait for a sign-in window.
  const env = { ...process.env, GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: email, ...(o.ask ? {} : { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }) };
  const git = async (...a: string[]) => (await exec('git', ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'commit.gpgsign=false', '--git-dir', o.gitDir, '--work-tree', o.dir, ...a], { env, cwd: o.dir, timeout: 15 * 60_000, maxBuffer: 1 << 26, windowsHide: true })).stdout.trim();
  if (!existsSync(join(o.gitDir, 'HEAD'))) { mkdirSync(o.gitDir, { recursive: true }); await exec('git', ['init', '-q', '--bare', o.gitDir]); }
  await git('add', '--all', '--force', '.');
  const commit = await git('commit-tree', await git('write-tree'), '-m', 'Publish the site');
  await git('push', '--force', '--quiet', o.remote, `${commit}:refs/heads/${BRANCH}`);
}

/** Builds and uploads. Throws when it cannot, and leaves the live site as it was. */
export async function upload(o: { data: string; gitDir: string; ask: boolean; scope?: Scope }): Promise<string> {
  const git = async (...a: string[]) => (await exec('git', a, { cwd: ROOT, windowsHide: true })).stdout.trim();
  const branch = await git('branch', '--show-current');
  if (branch !== 'main') throw new Error(`This folder is on "${branch}", and the site is only built from main`);
  if (await git('status', '--porcelain', '--', 'app', 'packages', 'package.json', 'package-lock.json')) throw new Error('The app has changes that are not committed');
  const remote = await git('remote', 'get-url', 'origin'), { owner, base, url } = address(remote), out = mkdtempSync(join(tmpdir(), 'snowglobe-site-'));
  try {
    await buildSite({ data: o.data, out, base, ...(o.scope ? { scope: o.scope } : {}) });
    await push({ dir: out, gitDir: o.gitDir, remote, owner, ask: o.ask });
  } finally { rmSync(out, { recursive: true, force: true }); }
  return url;
}

/** After an update. A failed upload is written down and tried again next time; it never fails the update. */
export async function uploadIfDue(state: State, go: () => Promise<string>, now: number) {
  if (!site(state).on || !site(state).pending) return;
  try { console.log(`Website uploaded: ${await go()}`); setSite(state, { pending: false, at: now, error: null }); }
  catch (e) { const error = String((e as Error).message ?? e).slice(0, 500); console.error(`Website not uploaded, the old one stays: ${error}`); setSite(state, { error }); }
}
