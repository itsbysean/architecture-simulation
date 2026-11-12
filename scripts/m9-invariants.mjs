import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const before = await import('../artifacts/m9-task06/before/engine.mjs');
const after = await import('../artifacts/m9-task06/after/engine.mjs');
const cases = JSON.parse(await readFile('artifacts/m9-task06/after/engine.json', 'utf8')).reports.map(r => r.name);
const report = [];
const random = JSON.parse(await readFile('fixtures/valid/all-kinds.json', 'utf8')); random.simulation.durationMs = 1000; random.simulation.sampleIntervalMs = 100; random.workloads[0].traffic = { kind: 'constant', rps: 1000 };
for (const c of random.components) { if ('processing' in c.config) c.config.processing = { kind: 'lognormal', meanMs: 3, stddevMs: 1, maxMs: 10 }; if (c.kind === 'external-service') c.config.failureProbability = 0.2; }
await writeFile('artifacts/m9-task06/fixtures/seeded-random.json', JSON.stringify(random, null, 2) + '\n');
for (const name of [...cases, 'seeded-random']) {
  const model = name === 'seeded-random' ? random : JSON.parse(await readFile(`artifacts/m9-task06/fixtures/${name}.json`, 'utf8')); const runs = [];
  for (const [phase, api] of [['before', before], ['after', after]]) for (const mode of ['off', 'on', 'capped']) {
    const kernel = createHash('sha256'); const collector = mode !== 'off' ? new api.VisualizationCollector(api.modelHash(model), model.simulation.seed, model, mode === 'capped' ? { maxBytes: 32768, maxEvents: 8 } : {}) : undefined;
    const simulation = new api.Simulation(model, { observation: collector ? collector.observe : undefined, trace: event => kernel.update(api.canonicalJson(event)) });
    while (!simulation.terminal) simulation.batch(7919);
    const result = simulation.result(); const data = collector && collector.finish(result); const encoded = data && api.encodeVisualization(data); const geometry = data && api.geometry(model); const timeline = data && new api.FlowTimeline(data, id => geometry.get(id), 128, true);
    const bins = Array.from({ length: 10 }, () => ({ roots: 0, events: 0, rejections: 0, failures: 0, terminals: 0 }));
    for (const e of data?.events ?? []) { const bin = bins[Math.min(9, Math.floor(e.timeUs / (model.simulation.durationMs * 100)))]; bin.events++; if (e.type === 'arrival') bin.roots++; if (e.phase === 'rejected') bin.rejections++; if (e.outcome === 'failure') bin.failures++; if (e.type === 'e2e-completed') bin.terminals++; }
    runs.push({ phase, mode, modelHash: api.modelHash(model), resultHash: api.fileHash(api.canonicalJson(result)), kernelHash: kernel.digest('hex'), observerFailed: simulation.observationFailed, status: result.status, cutoffReason: result.cutoffReason, simulatedUntilUs: result.simulatedUntilUs, http: result.http, e2e: result.e2e, messages: result.messages, bytes: encoded?.manifest.bytes, visualizationHash: encoded?.manifest.sha256, timelineHash: timeline && api.fileHash(api.canonicalJson(timeline.waves.map(w => ({ startMs: w.startMs, timeUs: w.timeUs, ordinals: w.observations.map(e => e.ordinal) })))), timelineMs: timeline?.durationMs, coverage: data?.coverage, temporalDeciles: bins });
  }
  const pass = new Set(runs.map(r => r.modelHash)).size === 1 && new Set(runs.map(r => r.resultHash)).size === 1 && new Set(runs.map(r => r.kernelHash)).size === 1 && !runs.some(r => r.observerFailed);
  report.push({ name, pass, runs }); await writeFile('artifacts/m9-task06/invariants.json', JSON.stringify({ recordedAtUtc: new Date().toISOString(), method: 'Separate from timing: streamed DES kernel trace SHA-256, exact canonical result/model digests with old/new collectors, off/on/32KiB-capped, batch7919. Seeded twelve-kind random fixture exercises lognormal, cache, external failure and broker streams without retaining traces.', report }, null, 2) + '\n'); console.log(`Invariants ${name}: ${pass ? 'PASS' : 'FAIL'}`); if (!pass) process.exitCode = 1;
}
