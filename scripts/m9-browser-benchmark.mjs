/* global performance, window, document, requestAnimationFrame */
import { chromium, firefox, webkit } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installProbe, quantiles } from './m9-browser-probe.mjs';
const phase = process.argv[2] ?? 'before'; const browserName = process.argv[3] ?? 'chromium';
const out = `artifacts/m9-task06/${phase}`; await mkdir(out, { recursive: true });
const names = process.env['PSIM_CASES']?.split(',') ?? ['prompt-v1', 'repository-v1', 'repository-v2', 'reference', 'dense', 'backlog', 'late-spike', 'kafka-hot', 'budget-pressure'];
const browser = await ({ chromium, firefox, webkit })[browserName].launch({ headless: true }); const reports = process.env['PSIM_APPEND'] ? JSON.parse(await readFile(`${out}/browser-${browserName}.json`, 'utf8')).reports.filter(r => !names.includes(r.name)) : [];
try {
  for (const name of names) for (const speed of (process.env['PSIM_SPEEDS']?.split(',').map(Number) ?? [1, 4, 8])) for (let repeat = 0; repeat < Number(process.env['PSIM_REPEATS'] ?? 3); repeat++) {
    const context = await browser.newContext({ offline: true, reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } }); const page = await context.newPage(); const errors = [], external = [];
    page.on('pageerror', error => errors.push(error.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('request', r => { if (/^https?:/.test(r.url())) external.push(r.url()); });
    await page.addInitScript(installProbe); const started = performance.now(); await page.goto(pathToFileURL(resolve(`${out}/${name}.probe.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); const readyMs = performance.now() - started;
    await page.locator('#playback-speed').selectOption(String(speed)); await page.locator('#run').click(); await page.waitForFunction(() => ['playing', 'completed'].includes(window.bench.stats().state), null, { timeout: 15000 });
    const preparation = await page.evaluate(() => ({ completedToPreparedMs: window.probe.preparedAt - window.probe.completionAt, validationMs: window.probe.validationMs, loadMs: window.probe.loadMs, messages: window.probe.messages }));
    await page.evaluate(() => { window.probe.enabled = true; }); await page.waitForTimeout(1600); await page.evaluate(() => { window.probe.enabled = false; });
    const raw = await page.evaluate(() => ({ ...window.probe, held: undefined }));
    const interactions = {};
    for (const id of ['pause', 'resume', 'show-results', 'reset-playback', 'play', 'stop']) interactions[id] = await page.evaluate(async id => {
      const node = document.getElementById(id); if (node.disabled) return { disabled: true }; const start = performance.now(); node.click(); const handlerMs = performance.now() - start; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { handlerMs, afterTwoFramesMs: performance.now() - start };
    }, id);
    if (await page.locator('#show-results').isEnabled()) await page.locator('#show-results').click(); const final = await page.evaluate(() => window.bench.stats());
    if (browserName === 'chromium' && repeat === 0 && speed === 4 && name.startsWith('repository')) await page.screenshot({ path: `${out}/${name}-${browserName}.png`, fullPage: true });
    reports.push({ name, speed, repeat, readyMs, preparation, callbackCpuMs: quantiles(raw.callbacks), rafIntervalMs: quantiles(raw.intervals), componentEdgeCpuMs: quantiles(raw.stateMs), inspectorSummaryCpuMs: quantiles(raw.inspectorMs), longTasks: raw.longTasks, longFrames: raw.longFrames, maxPending: raw.maxPending, maxParticles: raw.maxParticles, maxActive: raw.maxActive, raw: { callbackCpuMs: raw.callbacks, rafIntervalsMs: raw.intervals, componentEdgeCpuMs: raw.stateMs, inspectorSummaryCpuMs: raw.inspectorMs }, interactions, final, errors, external });
    await context.close(); await writeFile(`${out}/browser-${browserName}.json`, JSON.stringify({ recordedAtUtc: new Date().toISOString(), browser: browserName, version: browser.version(), conditions: 'Serial headless, offline file://, 1920x1200, no debugger/forced GC; 1.6s visible steady sample per run. Probe callback timer excludes its own DOM-count overhead. RAF interval includes browser scheduling/paint, not CPU cost.', reports }, null, 2) + '\n');
    console.log(`${phase}/${browserName}/${name}/${speed}x/${repeat}: p95 callback ${quantiles(raw.callbacks)?.p95}ms; interval ${quantiles(raw.intervals)?.p95}ms`);
  }
} finally { await browser.close(); }
