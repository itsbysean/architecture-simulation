import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fixtures } from './m9-fixtures.mjs';
const phase = process.argv[2] ?? 'before'; const out = `artifacts/m9-task06/${phase}`;
await mkdir(out, { recursive: true }); const cases = await fixtures('artifacts/m9-task06/fixtures');
await build({ entryPoints: ['packages/builder/src/index.ts'], bundle: true, outfile: resolve(`${out}/builder.mjs`), format: 'esm', platform: 'node' });
const { buildHtml } = await import(`../${out}/builder.mjs?${Date.now()}`);
const worker = await build({ entryPoints: ['packages/viewer/src/worker.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', minify: true });
const entry = `
import { Viewer } from './packages/viewer/src/app';
import { SvgParticleRenderer } from './packages/viewer/src/particle-renderer';
import { VisualizationReceiver } from './packages/viewer/src/visualization-transport';
import { GraphView } from './packages/viewer/src/graph';
import { ReplayView } from './packages/viewer/src/replay-view';
import { canonicalJson, fileHash } from '@psim/contract';
const workerSource = ${JSON.stringify(worker.outputFiles[0].text)};
const probe = globalThis.probe;
for (const [owner, method, key] of [[VisualizationReceiver.prototype, 'accept', 'validationMs'], [SvgParticleRenderer.prototype, 'load', 'loadMs'], [GraphView.prototype,'replay','stateMs'],[ReplayView.prototype,'update','inspectorMs']]) {
 const original = owner[method]; owner[method] = function(...args) { if(probe.memory && key==='loadMs'){globalThis.gc();globalThis.gc();globalThis.__memoryPhase='package-received-before-timeline';debugger;} const start = performance.now(); const value = original.apply(this, args); probe[key].push(performance.now()-start); if(probe.memory && key==='loadMs'){globalThis.gc();globalThis.gc();globalThis.__memoryPhase='timeline-ready-before-play';debugger;} return value; };
}
const payload=document.getElementById('psim-model'); const model=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload.textContent), c=>c.charCodeAt(0))));
const root=document.getElementById('app');
globalThis.bench = { viewer: new Viewer(root,model,workerSource), replace(input) { this.old = new WeakRef(this.viewer); this.viewer.dispose(); root.replaceChildren(); this.viewer = new Viewer(root,input,workerSource); }, dispose() { this.old = new WeakRef(this.viewer); this.viewer.dispose(); this.viewer = undefined; root.replaceChildren(); }, resultHash() { return fileHash(canonicalJson(this.viewer.result)); }, dataHash() { return fileHash(canonicalJson(this.viewer.controller.visualization.data)); }, stats() { const s=this.viewer.graph.particles.status; return {state:s.state,active:s.active,pooled:s.pooled,pending:s.pendingFrame,duration:s.timeline?.durationMs,events:s.timeline?.data.events.length,roots:s.timeline?.data.coverage.selectedRoots,resultHash:this.viewer.result&&this.resultHash(),dataHash:s.timeline&&this.dataHash()}; } };
window.addEventListener('pagehide',()=>globalThis.bench.viewer?.dispose(),{once:true});
`;
const harness = (await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'browser', minify: true })).outputFiles[0].text;
for (const name of Object.keys(cases)) {
  const text = await readFile(`artifacts/m9-task06/fixtures/${name}.json`, 'utf8'); const html = buildHtml(text);
  await writeFile(`${out}/${name}.html`, html);
  const original = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const sha = value => createHash('sha256').update(value).digest('base64');
  await writeFile(`${out}/${name}.probe.html`, html.replace(original, harness).replace(`sha256-${sha(original)}`, `sha256-${sha(harness)}`));
}
console.log(`Built ${Object.keys(cases).length} normal HTML and test-only probe HTML pairs.`);
