/* global window, document */
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installProbe } from './m10-task05-probe.mjs';
import { setTimeout, clearTimeout } from 'node:timers';

// CDP non-flat child sessions use the documented Target message envelope. No
// inspector object handles or copied visualization histories are retained.
function children(parent) {
  let next = 0; const pending = new Map(), listeners = new Map();
  parent.on('Target.receivedMessageFromTarget', ({ sessionId, message }) => {
    const data = JSON.parse(message);
    if (data.id) { const key = `${sessionId}:${data.id}`, callback = pending.get(key); pending.delete(key); if (data.error) callback?.reject(new Error(data.error.message)); else callback?.resolve(data.result); }
    else for (const listener of listeners.get(`${sessionId}:${data.method}`) ?? []) listener(data.params);
  });
  return sessionId => ({
    send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++next; const timer = setTimeout(() => reject(new Error(`CDP timeout: ${method}`)), 10000); pending.set(`${sessionId}:${id}`, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } }); parent.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(reject); }); },
    on(method, callback) { const key = `${sessionId}:${method}`; listeners.set(key, [...listeners.get(key) ?? [], callback]); }
  });
}
const out='artifacts/m10-task05/review';
const browser = await chromium.launch({ headless: true, args: ['--js-flags=--expose-gc'] }); const report = { method: 'Dedicated Chromium CDP Runtime.getHeapUsage after two GC requests. Paused phase: two in-isolate exposed gc() calls immediately before debugger; running phase: HeapProfiler.collectGarbage twice. V8 isolate used/total, embedder heap, backing storage reported separately. Debugger/GC only in profiling runs. Not timing evidence.', phases: [], cycles: [] };
async function heap(session, label, thread, mode, name, paused = false) {
  if (!paused) { await session.send('HeapProfiler.collectGarbage'); await session.send('HeapProfiler.collectGarbage'); }
  const usage = await session.send('Runtime.getHeapUsage');
  const entry = { name, mode, thread, label, gc: paused ? 'two in-isolate gc() calls before pause' : 'two CDP collectGarbage calls', ...usage }; report.phases.push(entry); return usage;
}
async function save() { await writeFile(`${out}/${process.env['PSIM_MEMORY_OUTPUT'] ?? 'memory.json'}`, JSON.stringify({ ...report, recordedAtUtc: new Date().toISOString(), chromium: browser.version(), crossBrowserHeap: 'NOT RUN: Firefox/WebKit do not expose Chromium CDP isolate measurements; no inferred values.' }, null, 2) + '\n'); }
try {
  for (const name of (process.env['PSIM_MEMORY_CASES']?.split(',') ?? ['repository-v2', 'reference', 'dense', 'late-spike', 'budget-pressure', 'wire-pressure'])) for (const mode of ['off', 'on']) {
    const context = await browser.newContext({ offline: true, reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } }); context.setDefaultTimeout(15000); const page = await context.newPage();
    await page.addInitScript(installProbe); await page.addInitScript(mode => { window.probe.off = mode === 'off'; window.probe.holdTermination = true; }, mode);
    const main = await context.newCDPSession(page); const child = children(main); const workerSamples = []; let worker; const failures = [];
    main.on('Target.attachedToTarget', async ({ sessionId, targetInfo }) => {
      if (targetInfo.type !== 'worker') return; worker = child(sessionId);
      console.log(`Attach ${name}/${mode}: ${targetInfo.type}`);
      try {
        await worker.send('Runtime.enable'); await worker.send('Debugger.enable');
        worker.on('Debugger.paused', async () => {
          try { const v = await worker.send('Runtime.evaluate', { expression: 'globalThis.__memoryPhase', returnByValue: true }); await heap(worker, v.result.value, 'Worker', mode, name, true); workerSamples.push(v.result.value); }
          catch (error) { failures.push(error.message); console.log(`Worker profile error: ${error.message}`); }
          finally { await worker.send('Debugger.resume').catch(() => {}); }
        });
        await worker.send('Runtime.evaluate', { expression: `globalThis.__originalPost=globalThis.postMessage;globalThis.postMessage=function(m,...args){if(m.type==='COMPLETED'||m.type==='VISUALIZATION_START'){globalThis.gc();globalThis.gc();globalThis.__memoryPhase=m.type==='COMPLETED'?'des-completed-before-result-send':'package-encoded-before-start-send';debugger;}return globalThis.__originalPost.call(this,m,...args)}` });
        await worker.send('Runtime.runIfWaitingForDebugger');
      } catch (error) { failures.push(error.message); await worker.send('Runtime.runIfWaitingForDebugger').catch(() => {}); }
    });
    await main.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: false });
    await page.goto(pathToFileURL(resolve(`${out}/${name}.probe.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready');
    await heap(main, 'loaded-ready', 'Main', mode, name); await heap(worker, 'initialized-ready', 'Worker', mode, name);
    await main.send('Debugger.enable');
    main.on('Debugger.paused', async () => {
      try { const value = await main.send('Runtime.evaluate', { expression: 'globalThis.__memoryPhase', returnByValue: true }); await heap(main, value.result.value, 'Main', mode, name, true); }
      catch (error) { failures.push(error.message); }
      finally { await main.send('Debugger.resume').catch(() => {}); }
    });
    await page.evaluate(() => { window.probe.memory = true; });
    await page.locator('#run').click(); await page.waitForFunction(() => ['completed', 'limit-exceeded', 'cancelled'].includes(document.getElementById('run-state')?.dataset.state), null, { timeout: 30000 });
    if (mode === 'on') await page.waitForFunction(() => ['playing', 'completed'].includes(window.bench.stats().state), null, { timeout: 10000 });
    await page.waitForTimeout(100); await heap(main, 'package-and-timeline-ready', 'Main', mode, name); await heap(worker, 'handoff-cleared-before-release', 'Worker', mode, name);
    if (mode === 'on') {
      await heap(main, 'playing', 'Main', mode, name);
      if (await page.locator('#show-results').isEnabled()) await page.locator('#show-results').click(); await heap(main, 'show-results', 'Main', mode, name);
      await page.evaluate(()=>document.getElementById('reset-playback').click()); await heap(main, 'playback-reset', 'Main', mode, name);
    }
    await page.evaluate(() => { window.probe.held.splice(0).forEach(fn => fn()); window.probe.holdTermination = false; });
    await page.evaluate(()=>document.getElementById('reset').click()); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); await heap(main, 'simulation-reset', 'Main', mode, name);
    await page.evaluate(() => window.bench.dispose()); await heap(main, 'disposed-and-unmounted', 'Main', mode, name);
    report.phases.push({ name, mode, thread: 'Worker', label: 'released', status: 'target terminated, not a zero-byte heap measurement', sampledPhases: workerSamples, failures });
    await context.close(); await save(); console.log(`Heap ${name}/${mode}: ${failures.length} errors`);
  }
  // Hold one prepared package for replay; use primitive probes and WeakRef only.
  for (const kind of (process.env['PSIM_MEMORY_NO_CYCLES'] ? [] : ['replay-reset', 'simulation-reset', 'model-replace', 'motion-toggle', 'viewer-dispose', 'studio-details', 'run-stop'])) {
    const context = await browser.newContext({ offline: true, reducedMotion: 'no-preference' }); const page = await context.newPage(); await page.addInitScript(installProbe);
    const main = await context.newCDPSession(page); const model = JSON.parse(await readFile('artifacts/m10-task05/fixtures/repository-v2.json', 'utf8'));
    await page.goto(pathToFileURL(resolve(`${out}/repository-v2.probe.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready');
    for (let cycle = -2; cycle < 20; cycle++) {
      if (kind !== 'replay-reset' || cycle === -2) {
        await page.locator('#run').click(); await page.waitForFunction(() => window.bench.stats().state === 'playing', null, { timeout: 15000 });
      } else await page.locator('#playback-action').click();
      await page.waitForTimeout(25); await page.locator('#playback-action').click();
      const frozen = await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs); await page.waitForTimeout(25);
      if (frozen !== await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs)) throw new Error('Paused memory-cycle cursor advanced');
      await page.locator('#playback-action').click(); await page.locator('#show-results').click();
      if (kind === 'studio-details') { await page.evaluate(() => { const v=window.bench.viewer;for(const id of ['api','order_queue','notification','mailer']){if(v.draft.model.components.some(c=>c.id===id))v.select(id);} for(const name of ['Components','Brokers & partitions','Consumer replica occupancy','Message copies','Time series','Overview']){const menu=document.querySelector('.results-section-menu');menu.open=true;[...menu.querySelectorAll('button')].find(b=>b.textContent===name).click();}for(const id of ['sidebar','inspector','results']){document.querySelector('[aria-label="Collapse '+(id==='sidebar'?'Simulation':id==='inspector'?'Inspector':'Results')+'"]').click();document.querySelector('[aria-label="Expand '+(id==='sidebar'?'Simulation':id==='inspector'?'Inspector':'Results')+'"]').click();} });await page.evaluate(()=>document.getElementById('reset').click());await page.waitForFunction(()=>document.getElementById('run-state').dataset.state==='ready'); }
      if (kind === 'run-stop') {await page.evaluate(()=>document.getElementById('reset').click());await page.waitForFunction(()=>document.getElementById('run-state').dataset.state==='ready');await page.locator('#run').click();await page.evaluate(()=>document.getElementById('stop').click());await page.waitForFunction(()=>['cancelled','completed'].includes(document.getElementById('run-state').dataset.state));await page.evaluate(()=>document.getElementById('reset').click());await page.waitForFunction(()=>document.getElementById('run-state').dataset.state==='ready');}
      if (kind === 'replay-reset') await page.evaluate(()=>document.getElementById('reset-playback').click());
      if (kind === 'simulation-reset') { await page.evaluate(()=>document.getElementById('reset').click()); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); }
      if (kind === 'model-replace' || kind === 'viewer-dispose') { await page.evaluate(m => window.bench.replace(m), model); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); }
      if (kind === 'motion-toggle') { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.evaluate(()=>document.getElementById('reset').click()); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); }
      await main.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(10); await main.send('HeapProfiler.collectGarbage');
      const usage = await main.send('Runtime.getHeapUsage'); const dom = await main.send('Memory.getDOMCounters'); const policies = await main.send('Runtime.evaluate', { expression: '({oldCollected:!globalThis.bench.old||!globalThis.bench.old.deref(),particles:document.querySelectorAll(".flow-particle").length,observers:globalThis.probe.observers.size,chartSvgs:document.querySelectorAll(".compact-chart svg").length,drag:Boolean(globalThis.bench.viewer?.graph.drag||globalThis.bench.viewer?.workspace.drag)})', returnByValue: true });
      report.cycles.push({ kind, cycle, warmup: cycle < 0, ...usage, dom, ...policies.result.value }); await save();
    }
    await context.close(); console.log(`Heap cycles ${kind}: 20 measured + 2 warmup`);
  }
  if (!process.env['PSIM_MEMORY_NO_CYCLES']) {
    const context = await browser.newContext({ offline: true, reducedMotion: 'no-preference' }); const page = await context.newPage(); await page.addInitScript(installProbe); const main = await context.newCDPSession(page);
    await page.goto(pathToFileURL(resolve(`${out}/repository-v2.probe.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); await page.locator('#playback-speed').selectOption('8'); await page.locator('#run').click(); await page.waitForFunction(() => window.bench.stats().state === 'completed', null, { timeout: 30000 });
    await heap(main, 'natural-playback-completed', 'Main', 'on', 'repository-v2'); await context.close();
  }
} finally { await save(); await browser.close(); }
