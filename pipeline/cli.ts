import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { formatDepth, formatSnowfall, ResortsFile, type ResortIndex } from '@snowglobe/shared';
import { metered, schedule } from './schedule.ts';
import { ensureFiles, loadSkiAreas } from './sources/openskidata.ts';
import { loadScope, shown } from './scope.ts';
import { LIMITS, State } from './state.ts';
import { buildResorts } from './steps/buildResorts.ts';
import { buildGeo } from './steps/buildGeo.ts';
import { mergeSnow } from './steps/buildSnow.ts';
import { dataTime, dueWeather, RESORTS_EVERY } from './steps/due.ts';
import { writeAllAtomic, writeAtomic } from './steps/publish.ts';
import { drawPrints } from './steps/prints.ts';
import { fillSeason } from './steps/season.ts';
import { setSite, site, upload, uploadIfDue } from './steps/site.ts';
import { compareDepth, publish, update } from './steps/update.ts';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const readJson = (p: string, fallback: unknown) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);
const PUBLIC = at('../app/public/data/'), OUT = at('./out/'), DATA = at('./data/');
const { positionals, values: args } = parseArgs({
  allowPositionals: true,
  options: { limit: { type: 'string' }, region: { type: 'string' }, table: { type: 'boolean' }, refresh: { type: 'boolean' }, only: { type: 'string' }, off: { type: 'boolean' } },
});

async function resortsStep() {
  await ensureFiles(['ski_areas', 'runs', 'lifts'], args.refresh);
  const { resorts, slugs, iso2, idToKey, facts } = buildResorts(await loadSkiAreas(), readJson(`${DATA}slugs.json`, {}), readJson(`${DATA}overrides.json`, { exclude: [], rename: {} }));
  const before = readJson(`${PUBLIC}resorts.json`, []).length;
  if (resorts.length < before * 0.9) throw new Error(`Only ${resorts.length} resorts, down from ${before}. Keeping the old list.`);
  writeAtomic(`${DATA}slugs.json`, slugs, true);
  writeAtomic(`${PUBLIC}resorts.json`, resorts);
  writeAtomic(`${OUT}iso2.json`, Object.fromEntries(iso2));
  console.log(`${resorts.length} resorts; tiers ${[1, 2, 3].map((t) => resorts.filter((r) => r.tier === t).length).join(' / ')}`);
  return { resorts, idToKey, facts };
}

async function geoStep() {
  const t0 = Date.now(), { resorts, idToKey, facts } = await resortsStep();
  const geo = await buildGeo(idToKey, facts);
  const empty = resorts.filter((r) => !geo.get(r.key)?.lifts.length).length;
  if (empty > resorts.length * 0.1) throw new Error(`${empty} resorts have no lifts. The files are probably from different builds; run with --refresh.`);
  const built = Date.now(), withGeo = resorts.filter((r) => geo.has(r.key));
  const sizes = await writeAllAtomic(`${PUBLIC}geo`, withGeo.map((r) => [`${r.slug}.json`, geo.get(r.key)]));
  const bytes = sizes.reduce((a, b) => a + b, 0), max = Math.max(...sizes), big = { slug: withGeo[sizes.indexOf(max)]!.slug, kb: Math.round(max / 1024) };
  const all = [...geo.values()];
  console.log(JSON.stringify({ files: all.length, runs: all.reduce((n, g) => n + g.runs.length, 0), lifts: all.reduce((n, g) => n + g.lifts.length, 0), noLifts: empty, noRuns: all.filter((g) => !g.runs.length).length, noBearing: all.filter((g) => g.bearing === null).length, totalMB: Math.round(bytes / 1048576), biggest: big, writeSeconds: Math.round((Date.now() - built) / 1000), seconds: Math.round((Date.now() - t0) / 1000) }));
}

const SCOPE = loadScope();
/** The resorts we work on now: all of them, or only the focus countries (data/scope.json). */
const loadResorts = () => shown(SCOPE, ResortsFile.parse(readJson(`${PUBLIC}resorts.json`, [])));
function record(log: unknown) { mkdirSync(OUT, { recursive: true }); appendFileSync(`${OUT}runs.jsonl`, JSON.stringify(log) + '\n'); console.log(JSON.stringify(log)); }

/** Holds the lock for the whole command, so the hourly task and a run by hand never overlap. */
async function locked(fn: (state: State) => Promise<void>) {
  const state = new State(`${at('./state/')}state.sqlite`), id = `${process.pid}-${Date.now()}`;
  if (!state.lock(id, Date.now())) { console.log(`${new Date().toISOString()} another run is still going`); return; }
  const renew = setInterval(() => { state.lock(id, Date.now()); }, 60_000);
  try { await fn(state); } finally { clearInterval(renew); state.unlock(id); }
}

/** What the hourly task runs. Works out what is due, so a PC that slept simply catches up. */
const updateStep = () => locked(async (state) => {
  const now = Date.now();
  state.set('checkedAt', now);
  // Nothing goes up while the files are being changed, even if this run is cut off halfway.
  const waiting = site(state).pending;
  setSite(state, { pending: false });
  await weekly(state, now);
  const log = await update({ state, resorts: loadResorts(), publicDir: PUBLIC, scope: SCOPE, overrides: readJson(`${DATA}station-overrides.json`, {}) });
  if (!log) { console.log(`${new Date(now).toISOString()} nothing due`); setSite(state, { pending: waiting }); await uploadIfDue(state, () => upload({ ...SITE, ask: false }), Date.now()); return; }
  record(log);
  if (log.stationMatches) {
    const st = state.stations();
    writeAtomic(`${DATA}station-matches.json`, Object.fromEntries(loadResorts().filter((r) => st.has(r.key)).map((r) => [r.key, { resort: r.name, ...st.get(r.key)!.match }])), true);
  }
  if (log.succeeded && now - (state.get<number>('comparedAt') ?? 0) > 23 * 3_600_000) {
    const c = compareDepth(state);
    if (c) { appendFileSync(`${OUT}depth-comparison.jsonl`, JSON.stringify({ at: log.at, ...c }) + '\n'); state.set('comparedAt', now); }
  }
  if (log.error || !log.published) process.exitCode = 1;
  // New and changed resorts get their picture here. The first full round takes longer: npm run prints.
  if (SCOPE.focus) try { const p = await drawDue(5); if (p.due) console.log(JSON.stringify({ prints: p })); } catch (e) { console.error('Mountain pictures not drawn:', e); }
  setSite(state, { pending: log.published });
  await uploadIfDue(state, () => upload({ ...SITE, ask: false }), Date.now());
});

const SITE = { data: PUBLIC, gitDir: at('./cache/site.git'), scope: SCOPE };
/** Puts the site online now, and after every update from then on. --off stops the uploads; what is online stays. */
const uploadStep = () => locked(async (state) => {
  if (args.off) { setSite(state, { on: false }); console.log('Uploads are off. What is online stays there.'); return; }
  const url = await upload({ ...SITE, ask: true });
  setSite(state, { on: true, pending: false, at: Date.now(), error: null });
  console.log(`Uploaded. GitHub shows it in a few minutes at ${url}\nFrom now on every update uploads it too. Stop that with: npm run upload -- --off`);
});

/** Resorts, runs and lifts. A failure keeps the old files and waits a day, since the publisher allows one download a day. */
async function weekly(state: State, now: number) {
  if (now - (state.get<number>('resortsAt') ?? 0) < RESORTS_EVERY || now - (state.get<number>('resortsTriedAt') ?? 0) < 23.5 * 3_600_000) return;
  if (metered()) { console.log('Resort refresh is due but waits for an unmetered connection'); return; }
  state.set('resortsTriedAt', now);
  try { args.refresh = true; await geoStep(); state.set('resortsAt', now); } catch (e) { console.error('Resort refresh failed, old files kept:', e); process.exitCode = 1; }
}

/** Fills this season's missing days from November 1, for the focus countries. Once is enough; run it again if it stopped at a limit. */
const seasonStep = () => locked(async (state) => {
  const { filled, ...log } = await fillSeason({ state, resorts: shown({ ...SCOPE, focus: true }, loadResorts()) });
  console.log(JSON.stringify({ at: new Date().toISOString(), season: log }));
  if (filled.size) {
    const { published } = await publish(state, loadResorts(), PUBLIC, filled, Date.now(), SCOPE);
    if (published) setSite(state, { pending: true });
    await uploadIfDue(state, () => upload({ ...SITE, ask: false }), Date.now());
  }
  if (log.error) process.exitCode = 1;
});

/** Mountain pictures, for the focus countries. Only elevation is downloaded, once per place. */
const drawDue = (minutes?: number) => drawPrints({ resorts: shown({ ...SCOPE, focus: true }, loadResorts()), dir: PUBLIC, views: readJson(`${DATA}views.json`, {}), cache: at('./cache/elevation'), ...(minutes ? { until: Date.now() + minutes * 60_000 } : {}) });
const printsStep = () => locked(async (state) => {
  const log = await drawDue();
  console.log(JSON.stringify({ at: new Date().toISOString(), prints: log }));
  if (log.drawn) { setSite(state, { pending: true }); await uploadIfDue(state, () => upload({ ...SITE, ask: false }), Date.now()); }
  if (log.failed.length) process.exitCode = 1;
});

/** Refreshes chosen resorts now, due or not, inside the same limits. */
const snowStep = () => locked(async (state) => {
  const iso2: Record<string, string | null> = readJson(`${OUT}iso2.json`, {}), only = args.only?.split(','), resorts = loadResorts();
  const force = resorts
    .filter((r) => !args.region || (iso2[r.key] ?? r.country).startsWith(args.region))
    .filter((r) => !only || only.includes(r.slug))
    .slice(0, args.limit ? Number(args.limit) : undefined);
  if (!force.length) throw new Error('No resorts matched. Run `npm run resorts` first, or check --region.');
  record(await update({ state, resorts, force, publicDir: PUBLIC, scope: SCOPE, overrides: readJson(`${DATA}station-overrides.json`, {}) }));
  if (args.table || force.length < 60) table(state, force);
});

function table(state: State, resorts: ResortIndex[]) {
  const weather = state.weather(), stations = state.stations();
  console.table(resorts.flatMap((r) => {
    const w = weather.get(r.key), st = stations.get(r.key);
    if (!w) return [];
    const s = mergeSnow(r.key, w.w.modeled, st?.readings ?? null);
    return [{
      Resort: r.name.slice(0, 30), '24 h': formatSnowfall(s.new24.value, 'imperial'), '48 h': formatSnowfall(s.new48.value, 'imperial'), '72 h': formatSnowfall(s.new72.value, 'imperial'), 'Snow from': s.new72.kind,
      Depth: formatDepth(s.depth.value, 'imperial', s.depth.kind === 'modeled'), Source: s.depth.kind === 'station' ? `${s.depth.sourceName}, ${st!.match.distanceKm} km` : s.new72.sourceName,
      'Age (min)': Math.round((Date.now() - Date.parse(s.new72.observedAt)) / 60000),
    }];
  }));
}

function statusStep() {
  const state = new State(`${at('./state/')}state.sqlite`), now = Date.now(), H = 3_600_000, resorts = loadResorts(), times = state.weatherTimes(), h = state.historySpan(), web = site(state);
  const ago = (ms: number | null) => (ms ? `${((now - ms) / H).toFixed(1)} h ago` : 'never');
  const runs = existsSync(`${OUT}runs.jsonl`) ? readFileSync(`${OUT}runs.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  const recent = runs.filter((r) => now - Date.parse(r.at) < 72 * H), blocked = state.get<number>('blockedUntil') ?? 0;
  console.log(`Last check     ${ago(state.get('checkedAt'))}
Snow data      ${ago(dataTime(resorts, times) || null)} (90% of larger resorts are newer)
Weather due    ${dueWeather(resorts, times, now, SCOPE.focus).length} of ${resorts.length} resorts
Stations       ${ago(state.get('stationsAt'))}
Resort list    ${ago(state.get('resortsAt'))}
History        ${h.first ? `${h.days} days for ${h.resorts.toLocaleString('en-US')} resorts, ${h.first} to ${h.last}` : 'nothing saved yet'}
Calls used     ${LIMITS.map((l) => `${state.used(l.ms, now).toLocaleString('en-US')} of ${l.max.toLocaleString('en-US')} per ${l.name}`).join(', ')}${blocked > now ? `\nBlocked until  ${new Date(blocked).toLocaleString()} by Open-Meteo` : ''}
Website        ${web.on ? `uploaded ${ago(web.at)}${web.error ? `, last try failed: ${web.error}` : ''}` : 'uploads are off'}
Last 3 days    ${recent.length} runs, ${recent.filter((r) => r.error || (!r.published && !r.deferred)).length} with problems`);
  for (const r of recent.filter((r) => r.error || (!r.published && !r.deferred)).slice(-5)) console.log(`  ${r.at}  ${r.error ?? 'not published, under 90% covered'}`);
  // Not a failed run, but worth knowing: a site that refuses us day after day should come off the list (SPEC.md 4.5.1).
  for (const r of recent.filter((r) => r.pageErrors).slice(-3)) console.log(`  ${r.at}  resort page: ${r.pageErrors}`);
}

const commands: Record<string, () => unknown> = { resorts: resortsStep, geo: geoStep, snow: snowStep, update: updateStep, season: seasonStep, prints: printsStep, status: statusStep, schedule: () => schedule(), unschedule: () => schedule(true), upload: uploadStep };
const cmd = commands[positionals[0] ?? ''];
if (cmd) await cmd();
else { console.error('Usage: node pipeline/cli.ts update | season | prints | status | schedule | unschedule | upload [--off] | resorts | geo [--refresh] | snow [--region US-UT] [--only slug,slug] [--limit 20] [--table]'); process.exitCode = 1; }
