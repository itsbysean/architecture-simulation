import { build } from 'esbuild';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const directory = await mkdtemp(join(tmpdir(), 'architecture-simulation-performance-'));
try {
  const engine = join(directory, 'engine.mjs');
  await build({ entryPoints: ['packages/engine/src/index.ts'], outfile: engine, bundle: true, format: 'esm', platform: 'neutral', target: 'es2023' });
  const backlog = JSON.parse(await readFile('fixtures/valid/async-fixed.json', 'utf8'));
  backlog.simulation.durationMs = 1000; backlog.simulation.drainMs = 0;
  backlog.workloads[0].traffic = { kind: 'constant', rps: 100000 };
  Object.assign(backlog.components.find(component => component.id === 'api').config, { replicas: 128, concurrency: 32, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 0.001 } });
  Object.assign(backlog.components.find(component => component.id === 'worker').config, { replicas: 1, concurrency: 1, processing: { kind: 'fixed', valueMs: 3600000 } });
  backlog.flows.find(flow => flow.entryComponentId === 'worker').steps = [];
  backlog.components.find(component => component.kind === 'queue').config.capacity = 100000;
  const backlogPath = join(directory, 'backlog.json'); await writeFile(backlogPath, JSON.stringify(backlog));
  const reports = [];
  let pass = true;
  for (const [scenario, fixture] of [['reference', resolve('fixtures/valid/reference-20-nodes.json')], ['backlog', backlogPath]]) {
    const child = spawnSync(process.execPath, ['--expose-gc', resolve('scripts/performance-runner.mjs'), engine, fixture, scenario], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    if (child.error || !child.stdout.trim()) throw new Error(`Benchmark process failed: ${child.error?.message ?? child.stderr}`);
    const report = JSON.parse(child.stdout); reports.push(report); pass &&= child.status === 0;
    console.log(`${scenario}: ${report.pass ? 'PASS' : 'FAIL'}; ${report.offered} roots; ${report.processedEvents} events; ${report.elapsedMs.toFixed(1)}ms; RSS +${(report.rssIncreaseBytes / 1024 / 1024).toFixed(1)}MiB; retained state ${report.retainedWorkAfterResult}`);
  }
  await mkdir('artifacts', { recursive: true });
  await writeFile('artifacts/performance.json', JSON.stringify({ pass, measurements: reports, conditions: { warmupRuns: 0, measuredRunsPerScenario: 1, fullEventLogs: false, timingIncludes: 'validation, construction, execution, result aggregation; module loading excluded' } }, null, 2) + '\n');
  process.exitCode = pass ? 0 : 1;
} finally { await rm(directory, { recursive: true, force: true }); }
