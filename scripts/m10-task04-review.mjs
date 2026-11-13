import { Buffer } from 'node:buffer';
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const out = 'artifacts/m10-task04'; await mkdir(`${out}/review`, { recursive: true });
await build({ entryPoints: ['packages/builder/src/index.ts'], outfile: `${out}/builder.mjs`, bundle: true, platform: 'node', format: 'esm' });
const { buildHtml } = await import(`../${out}/builder.mjs`);
const worker = (await build({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, platform: 'browser', format: 'iife', minify: true, target: 'es2023' })).outputFiles[0].text;
const entry = `
import { Viewer } from './packages/viewer/src/app';
import { canonicalJson, fileHash } from '@psim/contract';
const original = requestAnimationFrame.bind(window); const cancel = cancelAnimationFrame.bind(window); const pending = new Set();
const probe = globalThis.probe = { cpu: [], intervals: [], maxPending: 0, observers: new Set(), originalFrame: original, pending };
const Observer = ResizeObserver;
globalThis.ResizeObserver = class extends Observer { constructor(callback){super(callback);probe.observers.add(this)} disconnect(){probe.observers.delete(this);super.disconnect()} };
let previous;
globalThis.requestAnimationFrame = callback => { let id = original(time=>{pending.delete(id); if(previous!==undefined&&probe.intervals.length<10000)probe.intervals.push(time-previous);previous=time;const start=performance.now();callback(time);if(probe.cpu.length<10000)probe.cpu.push(performance.now()-start)});pending.add(id);probe.maxPending=Math.max(probe.maxPending,pending.size);return id; };
globalThis.cancelAnimationFrame = id => { pending.delete(id);cancel(id); };
const text = new TextDecoder().decode(Uint8Array.from(atob(document.getElementById('psim-model').textContent),x=>x.charCodeAt(0)));
const viewer = new Viewer(document.getElementById('app'),JSON.parse(text),${JSON.stringify(worker)});
globalThis.bench = { viewer, freezeAt(ms){const r=viewer.graph.particles;r.rewind();r.pause();r.elapsedMs=ms;r.currentFrame=r.status.timeline.frameAt(ms);r.paint(r.currentFrame);viewer.flowUpdate(r.status);return {presentationMs:ms,virtualUs:r.currentFrame.timeUs,ordinal:r.currentFrame.ordinal,asOf:viewer.replay.summary.dataset.asOfUs};}, status(){const s=viewer.graph.particles.status;return {state:s.state,active:s.active,pooled:s.pooled,pending:s.pendingFrame,duration:s.timeline?.durationMs,bytes:s.timeline?new TextEncoder().encode(canonicalJson(s.timeline.data)).length:0,resultHash:viewer.result?fileHash(canonicalJson(viewer.result)):null,dataHash:s.timeline?fileHash(canonicalJson(s.timeline.data)):null};},dispose(){viewer.dispose();} };
`;
const harness = (await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2023', minify: true })).outputFiles[0].text;
const sha = text => createHash('sha256').update(text).digest('base64'); const digest = text => createHash('sha256').update(text).digest('hex');
const models = [];
for (const name of ['prompt-v1', 'repository-v1', 'repository-v2', 'dense', 'all-kinds', 'branching', 'long-dense', 'http-e2e-failure', 'overflow-unfinished']) {
  const input = name === 'dense' ? 'artifacts/m9-task06/fixtures/dense.json' : name === 'all-kinds' ? 'fixtures/valid/all-kinds.json' : ['branching','long-dense','http-e2e-failure','overflow-unfinished'].includes(name) ? `${out}/fixtures/${name}.json` : `docs/verification/host-approved/${name}.architecture.json`;
  const text = await readFile(input, 'utf8'); const html = buildHtml(text); const originalScript = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  await writeFile(`${out}/review/${name}.html`, html);
  await writeFile(`${out}/review/${name}.probe.html`, html.replace(originalScript, harness).replace(`sha256-${sha(originalScript)}`, `sha256-${sha(harness)}`));
  models.push({ name, input, bytes: Buffer.byteLength(html), sha256: digest(html) });
}
const draft = await readFile('docs/verification/host-candidates/repository-v1.draft.json', 'utf8');
const comparison = buildHtml(draft); await writeFile(`${out}/review/comparison-repository-v1-draft.html`, comparison);
await writeFile(`${out}/review/manifest.json`, JSON.stringify({ scope: 'Normal review HTML plus explicitly test-only probe HTML; never published outputs', models, comparison: { bytes: Buffer.byteLength(comparison), sha256: digest(comparison) } }, null, 2)+'\n');
console.log(JSON.stringify({ output: resolve(out), models: models.map(x=>[x.name,x.bytes]), comparisonBytes: Buffer.byteLength(comparison) }));
