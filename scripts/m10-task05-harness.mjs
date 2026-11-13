import { build } from 'esbuild';
import { TextEncoder } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fixtures } from './m9-fixtures.mjs';
const out = 'artifacts/m10-task05/review';
await mkdir(out, { recursive: true }); const cases = await fixtures('artifacts/m10-task05/fixtures');
await build({ entryPoints: ['packages/builder/src/index.ts'], bundle: true, outfile: resolve(`${out}/builder.mjs`), format: 'esm', platform: 'node' });
for (const name of ['default-studio','all-kinds','http-e2e-failure','overflow-unfinished','branching','long-dense']) { const path = name==='all-kinds' ? 'fixtures/valid/all-kinds.json' : name==='default-studio' ? 'fixtures/valid/order-demo.json' : `artifacts/m10-task04/fixtures/${name}.json`; const text=await readFile(path,'utf8'); cases[name]=JSON.parse(text); await writeFile(`artifacts/m10-task05/fixtures/${name}.json`,text); }
const { buildHtml } = await import(`../${out}/builder.mjs?${Date.now()}`);
const worker = await build({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', minify: true });
const entry = `
import { Viewer } from './packages/viewer/src/app';
import { SvgParticleRenderer } from './packages/viewer/src/particle-renderer';
import { VisualizationReceiver } from './packages/viewer/src/visualization-transport';
import { GraphView } from './packages/viewer/src/graph';
import { InspectorView } from './packages/viewer/src/inspector-view';
import { ReplayView } from './packages/viewer/src/replay-view';
import { canonicalJson, fileHash } from '@psim/contract';
const workerSource = ${JSON.stringify(worker.outputFiles[0].text)};
const probe = globalThis.probe;
for (const [owner, method, key] of [[VisualizationReceiver.prototype, 'accept', 'validationMs'], [SvgParticleRenderer.prototype, 'load', 'loadMs'], [GraphView.prototype,'replay','stateMs'],[ReplayView.prototype,'update','inspectorMs'],[InspectorView.prototype,'update','overviewMs']]) {
 const original = owner[method]; owner[method] = function(...args) { if(probe.memory && key==='loadMs'){globalThis.gc();globalThis.gc();globalThis.__memoryPhase='package-received-before-timeline';debugger;} const start = performance.now(); const value = original.apply(this, args); probe[key].push(performance.now()-start); if(probe.memory && key==='loadMs'){globalThis.gc();globalThis.gc();globalThis.__memoryPhase='timeline-ready-before-play';debugger;} return value; };
}
const payload=document.getElementById('psim-model'); const model=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload.textContent), c=>c.charCodeAt(0))));
const root=document.getElementById('app');
globalThis.bench = { viewer: new Viewer(root,model,workerSource), replace(input) { this.old = new WeakRef(this.viewer); this.viewer.dispose(); root.replaceChildren(); this.viewer = new Viewer(root,input,workerSource); }, dispose() { this.old = new WeakRef(this.viewer); this.viewer.dispose(); this.viewer = undefined; root.replaceChildren(); }, resultHash() { return fileHash(canonicalJson(this.viewer.result)); }, dataHash() { return fileHash(canonicalJson(this.viewer.controller.visualization.data)); }, freezeAt(ms) { const r=this.viewer.graph.particles; r.rewind();r.pause();r.elapsedMs=ms;r.currentFrame=r.status.timeline.frameAt(ms);r.paint(r.currentFrame);this.viewer.flowUpdate(r.status);return {virtualUs:r.currentFrame.timeUs,ordinal:r.currentFrame.ordinal}; }, stats() { const s=this.viewer.graph.particles.status; return {state:s.state,active:s.active,pooled:s.pooled,pending:s.pendingFrame,duration:s.timeline?.durationMs,events:s.timeline?.data.events.length,roots:s.timeline?.data.coverage.selectedRoots,bytes:s.timeline?new TextEncoder().encode(canonicalJson(s.timeline.data)).length:0,dom:document.querySelectorAll('.studio-workspace *').length,observers:probe.observers.size,drag:Boolean(this.viewer.graph.drag||this.viewer.workspace.drag),resultHash:this.viewer.result&&this.resultHash(),dataHash:s.timeline&&this.dataHash()}; } };
window.addEventListener('pagehide',()=>globalThis.bench.viewer?.dispose(),{once:true});
`;
const harness = (await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'browser', minify: true })).outputFiles[0].text;
const manifest=[]; const hex = s=>createHash('sha256').update(s).digest('hex');
for (const name of Object.keys(cases)) {
  const text = await readFile(`artifacts/m10-task05/fixtures/${name}.json`, 'utf8'); const html = buildHtml(text);
  await writeFile(`${out}/${name}.html`, html); manifest.push({name,input:`artifacts/m10-task05/fixtures/${name}.json`,bytes:new TextEncoder().encode(html).length,sha256:hex(html)});
  const original = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const sha = value => createHash('sha256').update(value).digest('base64');
  await writeFile(`${out}/${name}.probe.html`, html.replace(original, harness).replace(`sha256-${sha(original)}`, `sha256-${sha(harness)}`));
}
console.log(`Built ${Object.keys(cases).length} normal HTML and test-only probe HTML pairs.`);

const comparison=buildHtml(await readFile('docs/verification/host-candidates/repository-v1.draft.json','utf8'));await writeFile(`${out}/comparison-repository-v1-draft.html`,comparison);await writeFile(`${out}/manifest.json`,JSON.stringify({scope:'Normal shipping HTML plus separate test-only probes; no approved publication',models:manifest,comparison:{bytes:new TextEncoder().encode(comparison).length,sha256:hex(comparison)}},null,2)+'\n');
