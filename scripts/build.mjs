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
await viteBuild({ configFile: 'packages/viewer/vite.config.ts' });
console.log('Built the M1 contract and development viewer. No engine or Skill bundle is available yet.');
