/* global window, document */
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installProbe } from './m10-task05-probe.mjs';
const browser = await chromium.launch({ headless: true }); const rows = [];
try {
  const context = await browser.newContext({ offline: true, reducedMotion: 'no-preference' }); const page = await context.newPage(); const cdp = await browser.newBrowserCDPSession(); let created = 0, closed = 0;
  page.on('worker', worker => { created++; worker.on('close', () => closed++); });
  await page.addInitScript(installProbe); await page.addInitScript(() => { const active = new Set(); window.activeBlobUrls = active; const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL); URL.createObjectURL = value => { const url = create(value); active.add(url); return url; }; URL.revokeObjectURL = url => { active.delete(url); revoke(url); }; });
  const model = JSON.parse(await readFile('artifacts/m10-task05/fixtures/repository-v2.json', 'utf8'));
  await page.goto(pathToFileURL(resolve('artifacts/m10-task05/review/repository-v2.probe.html')).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready');
  for (let cycle = 0; cycle < 20; cycle++) {
    await page.locator('#run').click(); await page.waitForFunction(() => window.bench.stats().state === 'playing'); await page.waitForTimeout(30);
    const targets = (await cdp.send('Target.getTargets')).targetInfos.filter(t => t.type === 'worker').length; const handoffCreated = created, handoffClosed = closed;
    const ready = await page.evaluate(() => ({ urls: window.activeBlobUrls.size, pending: window.bench.viewer.graph.particles.status.pendingFrame, particles: document.querySelectorAll('.flow-particle').length }));
    await page.evaluate(m => window.bench.replace(m), model); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); await page.waitForTimeout(30);
    const resetTargets = (await cdp.send('Target.getTargets')).targetInfos.filter(t => t.type === 'worker').length;
    rows.push({ cycle, afterHandoff: { workerTargets: targets, created: handoffCreated, closed: handoffClosed, ...ready }, afterReplacement: { workerTargets: resetTargets, ...await page.evaluate(() => ({ urls: window.activeBlobUrls.size, particles: document.querySelectorAll('.flow-particle').length })) } });
  }
  await page.evaluate(() => window.bench.dispose()); await page.waitForTimeout(100);
  const disposed = { workerTargets: (await cdp.send('Target.getTargets')).targetInfos.filter(t => t.type === 'worker').length, created, closed, ...await page.evaluate(() => ({ urls: window.activeBlobUrls.size, particles: document.querySelectorAll('.flow-particle').length, retainedPoolDom: document.querySelectorAll('.flow-particles').length,charts:document.querySelectorAll('.compact-chart svg').length,observers:window.probe.observers.size })) };
  const pass = rows.every(r => r.afterHandoff.workerTargets === 0 && r.afterHandoff.urls === 0 && r.afterReplacement.workerTargets === 1 && r.afterReplacement.urls === 1 && r.afterReplacement.particles === 0) && disposed.workerTargets === 0 && disposed.urls === 0 && created === closed && disposed.particles === 0 && disposed.charts===0 && disposed.observers===0;
  await writeFile('artifacts/m10-task05/review/lifecycle.json', JSON.stringify({ recordedAtUtc: new Date().toISOString(), browser: browser.version(), method: 'Native Worker close events, CDP Target inventory and intercepted Blob URL create/revoke ownership. No GC inference or synthetic close events.', pass, rows, disposed }, null, 2) + '\n'); if (!pass) process.exitCode = 1;
} finally { await browser.close(); }
