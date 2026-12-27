import react from '@vitejs/plugin-react';
import { createReadStream, existsSync } from 'node:fs';
import { defineConfig, type Connect, type Plugin } from 'vite';

/** Serves /data straight from disk: files the pipeline adds while running show up, and a missing one is a real 404, not index.html. */
const dataIs404: Plugin = (() => {
  const guard = (root: string): Connect.NextHandleFunction => (req, res, next) => {
    const path = (req.url ?? '').split('?')[0]!;
    if (!/^\/data\/([a-z0-9-]+\/)?[a-z0-9.-]+\.(json|webp)$/.test(path)) return path.startsWith('/data/') ? void res.writeHead(404).end() : next();
    const file = `${root}${path}`;
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': path.endsWith('.webp') ? 'image/webp' : 'application/json', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  };
  return { name: 'data-404', configureServer: (s) => { s.middlewares.use(guard(s.config.publicDir)); }, configurePreviewServer: (s) => { s.middlewares.use(guard(s.config.publicDir)); } };
})();

export default defineConfig({ plugins: [react(), dataIs404], worker: { format: 'es' }, server: { watch: { ignored: ['**/public/data/**'] } }, build: { target: 'es2023', chunkSizeWarningLimit: 1500, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'maplibre', test: /node_modules[\\/]maplibre-gl/ }] } } } } });
