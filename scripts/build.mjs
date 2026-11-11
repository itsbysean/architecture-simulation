import { build as esbuild } from 'esbuild';
import { build as viteBuild } from 'vite';

await esbuild({
  entryPoints: ['packages/contract/src/index.ts'],
  outfile: 'dist/contract/index.mjs',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2023'
});
await esbuild({ entryPoints: ['packages/engine/src/index.ts'], outfile: 'dist/engine/index.mjs', bundle: true, format: 'esm', platform: 'neutral', target: 'es2023' });
await esbuild({ entryPoints: ['packages/cli/src/main.ts'], outfile: 'dist/cli/psim.mjs', bundle: true, format: 'esm', platform: 'node', target: 'node24' });
await viteBuild({ configFile: 'packages/viewer/vite.config.ts' });
console.log('Built contract, engine, headless CLI, and development viewer. The installable Skill is not available yet.');
