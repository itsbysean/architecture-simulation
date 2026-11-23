import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  build: { outDir: '../../dist/viewer', emptyOutDir: true },
  server: { host: '127.0.0.1' },
  plugins: [{
    name: 'architecture-simulation-development-assets',
    resolveId(id) { if (id === 'virtual:architecture-simulation-worker' || id === 'virtual:architecture-simulation-model') return `\0${id}`; },
    load(id) {
      if (id === '\0virtual:architecture-simulation-model') return `export default ${readFileSync(fileURLToPath(new URL('../../fixtures/valid/order-demo.json', import.meta.url)), 'utf8')}`;
      if (id === '\0virtual:architecture-simulation-worker') {
        const source = buildSync({ entryPoints: [fileURLToPath(new URL('./src/worker.ts', import.meta.url))], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2023' }).outputFiles[0]!.text;
        return `export default ${JSON.stringify(source)}`;
      }
    }
  }]
});
