import { createReadStream, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../../pipeline/steps/site.ts';

/** Serves the uploaded form of the site, with the sample resorts, the way GitHub Pages does: "/x" may be x.html, and anything unknown is 404.html with status 404. */
const out = mkdtempSync(join(tmpdir(), 'snowglobe-pages-')), base = '/snowglobe/';
await buildSite({ data: fileURLToPath(new URL('../sample-data/', import.meta.url)), out, base, atLeast: 1 });
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
createServer((req, res) => {
  const path = new URL(req.url!, 'http://x').pathname;
  const name = path.startsWith(base) && !path.includes('..') ? path.slice(base.length) : null;
  const file = name === null ? undefined : [name || 'index.html', `${name}.html`].map((n) => join(out, n)).find((f) => existsSync(f) && statSync(f).isFile());
  res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(file ?? '404.html')] ?? 'application/octet-stream' });
  createReadStream(file ?? join(out, '404.html')).pipe(res);
}).listen(5199, () => console.log('ready'));
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { rmSync(out, { recursive: true, force: true }); process.exit(); });
