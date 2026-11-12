import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { cpus, totalmem, platform, release } from 'node:os';
import { fixtures } from './m9-fixtures.mjs';
const phase = process.argv[2] ?? 'before'; const out = `artifacts/m9-task06/${phase}`;
await mkdir(out, { recursive: true });
const cases = await fixtures('artifacts/m9-task06/fixtures');
const bundle = resolve(`${out}/engine.mjs`);
if (!process.env['PSIM_REUSE_BUNDLE']) await build({ stdin: { contents: `export { Simulation } from './packages/engine/src/index.ts'; export { VisualizationCollector } from './packages/viewer/src/visualization-collector.ts'; export { FlowTimeline } from './packages/viewer/src/flow-timeline.ts'; export { geometry } from './tests/helpers/particles.ts'; export { canonicalJson, modelHash, fileHash, encodeVisualization } from '@psim/contract';`, resolveDir: process.cwd() }, outfile: bundle, bundle: true, format: 'esm', platform: 'node', target: 'node24' });
const selected = process.env['PSIM_CASES']?.split(',') ?? Object.keys(cases);
const reports = process.env['PSIM_REUSE_BUNDLE'] ? JSON.parse(await readFile(`${out}/engine.json`, 'utf8')).reports.filter(r => !selected.includes(r.name)) : [];
for (const name of selected) {
  const runs = [];
  for (const mode of ['off', 'noop', 'on', 'trace-off', 'trace-on']) {
    const count = mode.startsWith('trace') ? 1 : 4;
    for (let n = 0; n < count; n++) {
      const child = spawnSync(process.execPath, ['--expose-gc', 'scripts/m9-engine-runner.mjs', bundle, resolve(`artifacts/m9-task06/fixtures/${name}.json`), mode], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
      if (child.status !== 0) throw new Error(`${name}/${mode}: ${child.stderr}`);
      const report = JSON.parse(child.stdout); runs.push({ warmup: !mode.startsWith('trace') && n === 0, repeat: n, ...report });
    }
  }
  reports.push({ name, runs });
  await writeFile(`${out}/engine.json`, JSON.stringify({ recordedAtUtc: new Date().toISOString(), environment: { node: process.version, os: platform(), release: release(), cpu: cpus()[0].model, ram: totalmem() }, conditions: 'Serial fresh processes; one discarded warmup + three measured runs per mode. Trace hashes measured separately. Includes validation/collector creation/execution/finalization/encoding; module import excluded.', reports }, null, 2) + '\n');
  console.log(`${phase}/${name}: measured ${runs.length} runs`);
}
