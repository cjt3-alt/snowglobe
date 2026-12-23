// Fills app/public/data from the committed samples, for a clone that has no pipeline output. Never touches real data.
import { cpSync, existsSync } from 'node:fs';
const to = new URL('./public/data/', import.meta.url);
if (existsSync(new URL('resorts.json', to))) console.log('app/public/data already has data, so nothing was changed.');
else { cpSync(new URL('./sample-data/', import.meta.url), to, { recursive: true }); console.log('Sample resorts loaded. Real readings, frozen on 2026-12-23.'); }
