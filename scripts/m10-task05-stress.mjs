/* global window, document */
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { installProbe, quantiles } from './m10-task05-probe.mjs';
const out = 'artifacts/m10-task05/review'; const api = await import(`../${out}/engine.mjs`);
const model = JSON.parse(await readFile('fixtures/valid/http-fixed.json', 'utf8')); const collector = new api.VisualizationCollector(api.modelHash(model), model.simulation.seed, model); const simulation = new api.Simulation(model, { observation: collector.observe }); while (!simulation.terminal) simulation.batch(); const data = collector.finish(simulation.result());
const source = (await build({ stdin: { contents: `import {GraphView} from './packages/viewer/src/graph';import {burstPackage} from './tests/helpers/particles';document.getElementById('app').replaceChildren();const note=document.createElement('p');note.textContent='Renderer-only synthetic burst: 128 particles, 8192 test records. This is not a DES workload or simulation result.';document.getElementById('app').append(note);const g=new GraphView(${JSON.stringify(model)},()=>{});document.getElementById('app').append(g.node);g.particles.load(burstPackage(${JSON.stringify(data)},128,64),false);globalThis.stress=g;`, resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'iife', minify: true })).outputFiles[0].text;
const normal = await readFile(`${out}/prompt-v1.html`, 'utf8'); const original = /<script>([\s\S]*?)<\/script>/.exec(normal)[1]; const sha = s => createHash('sha256').update(s).digest('base64'); const file = `${out}/renderer-only-stress.html`; await writeFile(file, normal.replace(original, source).replace(`sha256-${sha(original)}`, `sha256-${sha(source)}`));
const browser = await chromium.launch({ headless: true }); const runs = [];
try {
  for (const speed of [1, 4, 8]) for (let repeat = 0; repeat < 3; repeat++) {
    const page = await browser.newPage({ offline: true, reducedMotion: 'no-preference' }); await page.addInitScript(installProbe); await page.goto(pathToFileURL(resolve(file)).href);
    await page.evaluate(speed => { window.probe.enabled = true; window.stress.particles.setSpeed(speed); window.stress.particles.play(); }, speed); await page.waitForFunction(() => window.stress.particles.status.state === 'completed', null, { timeout: 15000, polling: 100 }); await page.evaluate(() => { window.probe.enabled = false; });
    const raw = await page.evaluate(() => ({ cpu: window.probe.callbacks, intervals: window.probe.intervals, maxActive: window.probe.maxActive, maxPool: window.probe.maxParticles, maxPending: window.probe.maxPending }));
    const cleanup = await page.evaluate(() => { window.stress.dispose(); return { paths: document.querySelectorAll('.flow-particle').length, pending: window.stress.particles.status.pendingFrame, pooled: window.stress.particles.status.pooled }; }); runs.push({ speed, repeat, ...raw, callbackCpuMs: quantiles(raw.cpu), rafIntervalMs: quantiles(raw.intervals), cleanup }); await page.close();
  }
} finally { await writeFile(`${out}/renderer-stress.json`, JSON.stringify({ recordedAtUtc: new Date().toISOString(), browser: browser.version(), label: 'Renderer-only hand-authored 128-root × 64-move burst (8192 records), not an authoritative DES workload or calculation oracle. Actual SVG/RAF; no second animation loop.', runs }, null, 2) + '\n'); await browser.close(); }

if(runs.length!==9||runs.some(r=>r.maxActive!==128||r.maxPool!==128||r.maxPending!==1||!r.callbackCpuMs||!r.rafIntervalMs||r.callbackCpuMs.p95>8||r.rafIntervalMs.p95>33.4||r.cleanup.pending||r.cleanup.paths!==0||r.cleanup.pooled!==0))process.exitCode=1;
