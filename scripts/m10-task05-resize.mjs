/* global document, ResizeObserver, addEventListener, resizeProbe */
import { chromium, firefox, webkit } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const stage = process.argv[2] ?? 'before';
const reports = [];
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    globalThis.resizeProbe = { calls: 0, changes: [], errors: [] };
    addEventListener('error', e => resizeProbe.errors.push(e.message));
    const Native = ResizeObserver;
    globalThis.ResizeObserver = class extends Native {
      constructor(callback) { super((entries, observer) => {
        const before = document.querySelector('.studio-workspace')?.getAttribute('style');
        callback(entries, observer); resizeProbe.calls++;
        const after = document.querySelector('.studio-workspace')?.getAttribute('style');
        if (before !== after && resizeProbe.changes.length < 100) resizeProbe.changes.push({ targets: entries.map(e => ({ name: e.target.className, width: e.contentRect.width, height: e.contentRect.height })), before, after });
      }); }
    };
  });
  await page.goto('http://127.0.0.1:4173'); await page.locator('#run-state[data-state=ready]').waitFor();
  for (let cycle = 0; cycle < 3; cycle++) {
    for (const [width, height] of [[1280,720],[1440,900],[1024,768],[390,844],[1280,720]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(80);
    }
    for (const label of ['Simulation','Inspector','Results']) {
      await page.getByRole('button', { name: `Collapse ${label}`, exact: true }).click();
      await page.getByRole('button', { name: `Expand ${label}`, exact: true }).click();
      const handle = page.getByRole('separator', { name: `Resize ${label}`, exact: true });
      await handle.focus(); await page.keyboard.press('End'); await page.keyboard.press('Home');
    }
  }
  await page.waitForTimeout(200);
  reports.push({ browser: name, version: browser.version(), errors, probe: await page.evaluate(() => resizeProbe) });
  await browser.close();
}
await writeFile(`artifacts/m10-task05/resize-${stage}.json`, JSON.stringify({ stage, reports }, null, 2)+'\n');
console.log(JSON.stringify(reports.map(r => ({ browser: r.browser, calls: r.probe.calls, changes: r.probe.changes.length, errors: r.errors, windowErrors: r.probe.errors })), null, 2));

if(reports.some(r=>r.errors.length||r.probe.errors.length))process.exitCode=1;
