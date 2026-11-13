/* global performance, window, document, MutationObserver, requestAnimationFrame */
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setInterval, clearInterval } from 'node:timers';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = 'artifacts/m10-task05/review'; const browser = await chromium.launch({ headless: true }); const reports = process.env['PSIM_RESUME'] ? JSON.parse(await readFile(`${out}/durations.json`, 'utf8')).reports : [];
try {
  for (const name of (process.env['PSIM_CASES']?.split(',')??['prompt-v1', 'repository-v1', 'repository-v2', 'late-spike'])) for (const speed of (process.env['PSIM_SPEEDS']?.split(',').map(Number) ?? [4,8])) {
    const currentHtmlSha=createHash('sha256').update(await readFile(`${out}/${name}.html`)).digest('hex');
    const previous=reports.findIndex(r=>r.name===name&&r.speed===speed);
    if(previous>=0&&reports[previous].pass&&reports[previous].htmlSha256===currentHtmlSha)continue;
    if(previous>=0)reports.splice(previous,1);
    const context = await browser.newContext({ offline: true, reducedMotion: 'no-preference', viewport: { width: 1920, height: 1200 } }); const page = await context.newPage();
    await page.addInitScript(() => { window.durationProbe = {}; new MutationObserver(() => { const node = document.getElementById('flow-replay'); if (node?.dataset.state === 'playing' && !window.durationProbe.start) { window.durationProbe.start = performance.now(); window.durationProbe.logicalMs = Number(node.dataset.durationMs); } if (node?.dataset.state === 'completed' && window.durationProbe.start && !window.durationProbe.end) window.durationProbe.end = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] }); });
    await page.goto(pathToFileURL(resolve(`${out}/${name}.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); await page.locator('#playback-speed').selectOption(String(speed)); await page.locator('#run').click();
    const heartbeat = setInterval(() => { page.evaluate(() => ({ virtualUs: document.getElementById('flow-replay').dataset.virtualUs, presentationMs: document.getElementById('flow-replay').dataset.presentationMs })).then(value => console.log(`Progress ${name}/${speed}x ${JSON.stringify(value)}`)).catch(() => {}); }, 30000); heartbeat.unref();
    await page.waitForFunction(() => window.durationProbe.end, null, { timeout: 330000 });
    clearInterval(heartbeat);
    const duration = await page.evaluate(() => ({ ...window.durationProbe, actualWallMs: window.durationProbe.end - window.durationProbe.start, roots: document.querySelector('.replay-roots').textContent, copies: document.querySelector('.replay-copies').textContent }));
    await page.locator('#playback-action').click(); const show = await page.evaluate(async () => { const start = performance.now(); document.getElementById('show-results').click(); const handlerMs = performance.now() - start; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { handlerMs, afterTwoFramesMs: performance.now() - start }; });
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(()=>document.getElementById('reset-playback').click()); const reduced = await page.evaluate(() => { const start = performance.now(); document.getElementById('playback-action').click(); return { handlerMs: performance.now() - start, state: document.getElementById('flow-replay').dataset.state, particles: document.querySelectorAll('.flow-particle').length }; });
    const downloaded = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export results', exact: true }).click(); const bytes = await readFile(await (await downloaded).path()); const expected = duration.logicalMs / speed;
    const pass = Math.abs(duration.actualWallMs - expected) <= Math.max(2500, expected * 0.05) && reduced.state === 'completed' && reduced.particles === 0;
    reports.push({ name, speed, htmlSha256: createHash('sha256').update(await readFile(`${out}/${name}.html`)).digest('hex'), ...duration, expectedWallMs: expected, pass, resultSha256: createHash('sha256').update(bytes).digest('hex'), show, reduced }); await writeFile(`${out}/durations.json`, JSON.stringify({ recordedAtUtc: new Date().toISOString(), version: browser.version(), conditions: 'Serial real wall playback, offline normal standalone HTML, one full run per model/speed; 30s primitive progress heartbeat, no debugger or forced GC. Observer timestamps after DOM mutations, not latency or GPU paint.', reports }, null, 2) + '\n'); await context.close(); console.log(`Duration ${name}/${speed}x: ${duration.actualWallMs.toFixed(1)}ms ${pass ? 'PASS' : 'FAIL'}`); if (!pass) process.exitCode = 1;
  }
} finally { await browser.close(); }
