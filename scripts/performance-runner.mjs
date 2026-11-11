import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { cpus, totalmem, platform, release, arch } from 'node:os';
import { createHash } from 'node:crypto';

const { Simulation } = await import(pathToFileURL(process.argv[2]).href);
const bytes = readFileSync(process.argv[3]);
const model = JSON.parse(bytes.toString('utf8'));
globalThis.gc?.();
const baselineRss = process.memoryUsage().rss;
let peakRss = baselineRss; let peakRetainedWork = 0;
const started = performance.now();
const simulation = new Simulation(model);
while (!simulation.terminal) {
  simulation.batch();
  peakRss = Math.max(peakRss, process.memoryUsage().rss);
  peakRetainedWork = Math.max(peakRetainedWork, simulation.retainedWork);
}
const result = simulation.result();
const elapsedMs = performance.now() - started;
peakRss = Math.max(peakRss, process.resourceUsage().maxRSS * 1024);
const scenario = process.argv[4];
const engineHash = createHash('sha256').update(readFileSync(process.argv[2])).digest('hex');
const pass = result.status === 'completed' && simulation.retainedWork === 0 && (scenario !== 'reference' || (result.http.offered === 100000 && result.http.succeeded === 100000 && simulation.processedEvents <= 1000000 && elapsedMs <= 10000 && peakRss - baselineRss <= 256 * 1024 * 1024));
console.log(JSON.stringify({
  scenario, pass, node: process.version, platform: platform(), osRelease: release(), arch: arch(), cpu: cpus()[0]?.model, logicalCpus: cpus().length, ramBytes: totalmem(),
  fixtureHash: createHash('sha256').update(bytes).digest('hex'), engineHash, elapsedMs, baselineRss, peakRss, rssIncreaseBytes: peakRss - baselineRss,
  processedEvents: simulation.processedEvents, peakRetainedWork, retainedWorkAfterResult: simulation.retainedWork,
  status: result.status, cutoffReason: result.cutoffReason, offered: result.http.offered, succeeded: result.http.succeeded, e2eUnfinished: result.e2e.unfinished, messages: result.messages
}));
process.exitCode = pass ? 0 : 1;
