/* global window,document,Worker,TextDecoder,MutationObserver */
import assert from 'node:assert/strict';
import { chromium, firefox, webkit, expect } from '@playwright/test';
import { readFile, writeFile, mkdir, mkdtemp, copyFile, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';

const runLabel = process.env['PSIM_TASK07_BROWSER_RUN'] ?? 'prompt-v1-accepted';
assert.match(runLabel, /^[a-z0-9-]+$/);
const engines = Object.entries({ chromium, firefox, webkit }).filter(([name]) => !process.env['PSIM_TASK07_ENGINE'] || process.env['PSIM_TASK07_ENGINE'] === name);
assert.ok(engines.length > 0);
const base = resolve('artifacts/m9-task07'), out = join(base, 'browser', runLabel);
await mkdir(out, { recursive: true });
const approval = JSON.parse(await readFile(join(base, 'session/prompt-v1-approval.json'), 'utf8'));
const published = join(approval.outputRoot, 'v0001');
const expectedBytes = await readFile(join(base, 'reviews/prompt-v1.results.json'));
const model = JSON.parse(await readFile(join(published, 'architecture.json'), 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const isolated = await mkdtemp('/private/tmp/psim-task07-browser-');
const isolatedHtml = join(isolated, 'simulation.html');
await copyFile(join(published, 'simulation.html'), isolatedHtml);
assert.equal(sha(await readFile(isolatedHtml)), sha(await readFile(join(published, 'simulation.html'))));
const rows = [];
const report = async () => writeFile(join(out, 'verification.json'), JSON.stringify({
  scope: 'Actual approved prompt-v1 shipping HTML copied alone outside repository, file:// and offline. Normal shipping bootstrap/CSP retained. Test-only passive Worker/message/DOM observers do not replace assets or advance playback. No new full performance/accessibility matrix or heap claim.',
  inputHtmlSha256: sha(await readFile(isolatedHtml)), approval: 'session/prompt-v1-approval.json', rows,
  requestedEngines: engines.map(([name]) => name), pass: rows.length === engines.length && rows.every(row => row.result === 'PASS'),
}, null, 2) + '\n');
try {
  for (const [name, type] of engines) {
    let browser, context;
    const row = { browser: name, result: 'NOT RUN', checks: [], errors: [], network: [], cspViolations: [] };
    try {
      browser = await type.launch(); row.version = browser.version();
      context = await browser.newContext({ offline: true, acceptDownloads: true, viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
      const page = await context.newPage();
      page.on('pageerror', error => row.errors.push(error.message));
      page.on('request', request => { if (/^(https?|wss?):/.test(request.url())) row.network.push(request.url()); });
      page.on('websocket', socket => row.network.push(socket.url()));
      await page.addInitScript(() => {
        const state = window.task07 = { workers: 0, terminated: 0, commands: [], responses: [], manifest: null, parts: [], maxPool: 0, maxActive: 0, csp: [] };
        const NativeWorker = Worker;
        window.Worker = class extends NativeWorker {
          constructor(...args) {
            super(...args); state.workers++;
            let decoder = new TextDecoder('utf-8', { fatal: true });
            this.addEventListener('message', event => {
              const message = event.data; state.responses.push(message.type);
              if (message.type === 'VISUALIZATION_START') { state.manifest = message.manifest; state.parts = []; decoder = new TextDecoder('utf-8', { fatal: true }); }
              if (message.type === 'VISUALIZATION_CHUNK') state.parts.push(decoder.decode(message.chunk.data, { stream: true }));
            });
          }
          postMessage(message, ...rest) { state.commands.push(message.type); return super.postMessage(message, ...rest); }
          terminate() { state.terminated++; return super.terminate(); }
        };
        document.addEventListener('securitypolicyviolation', event => state.csp.push({ directive: event.violatedDirective, blocked: event.blockedURI }));
        document.addEventListener('DOMContentLoaded', () => {
          new MutationObserver(() => {
            state.maxPool = Math.max(state.maxPool, document.querySelectorAll('.flow-particle').length);
            state.maxActive = Math.max(state.maxActive, document.querySelectorAll('.flow-particle:not([display="none"])').length);
          }).observe(document.querySelector('#app'), { subtree: true, childList: true });
        }, { once: true });
      });
      await page.goto(pathToFileURL(isolatedHtml).href);
      await page.locator('#run-state[data-state=ready]').waitFor();
      await expect(page.locator('.approval-badge')).toContainText('Approved');
      await expect(page.locator('.graph-node')).toHaveCount(3);
      await expect(page.locator('.edge')).toHaveCount(2);
      await expect(page.locator('button[data-explorer-id]')).toHaveCount(3);
      await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
      row.checks.push('Normal bootstrap, approved badge, three actual components/two edges, Explorer and Fit');
      await page.locator('#playback-speed').selectOption('0.5');
      await page.locator('#run').click();
      await page.locator('#show-results:not([disabled])').waitFor();
      await page.locator('.flow-particle:not([display="none"])').first().waitFor();
      await page.locator('#playback-action[data-action=pause]').click();
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
      const position = await page.locator('#flow-replay').getAttribute('data-presentation-ms');
      const positions = () => page.locator('.flow-particle:not([display="none"])').evaluateAll(nodes => nodes.map(node => ({ transform: node.getAttribute('transform'), edge: node.getAttribute('data-edge-id'), ordinal: Number(node.getAttribute('data-event-ordinal')), root: node.getAttribute('data-root-id'), virtualUs: Number(node.getAttribute('data-virtual-us')), direction: Number(node.getAttribute('data-direction')) })));
      const particles = await positions(); assert.ok(particles.length > 0 && particles.length <= 128);
      await page.waitForTimeout(180);
      assert.equal(await page.locator('#flow-replay').getAttribute('data-presentation-ms'), position);
      assert.deepEqual(await positions(), particles);
      const paths = await page.evaluate(() => Array.from(document.querySelectorAll('.flow-particle:not([display="none"])'), particle => {
        const edge = Array.from(document.querySelectorAll('.edge')).find(path => path.getAttribute('data-visualization-id') === particle.getAttribute('data-edge-id'));
        const xy = /translate\(([-\d.]+),([-\d.]+)\)/.exec(particle.getAttribute('transform'));
        if (!edge || !xy) return { matched: false };
        let distance = Infinity;
        const length = edge.getTotalLength();
        for (let i = 0; i <= 400; i++) { const point = edge.getPointAtLength(length * i / 400); distance = Math.min(distance, Math.hypot(point.x - Number(xy[1]), point.y - Number(xy[2]))); }
        return { edge: particle.getAttribute('data-edge-id'), distance, matched: distance < 2 };
      }));
      assert.ok(paths.every(path => path.matched)); row.particlePathSamples = paths;
      const receipt = await page.evaluate(() => ({ manifest: window.task07.manifest, text: window.task07.parts.join('') }));
      assert.ok(receipt.manifest.bytes <= 2 * 1024 * 1024);
      assert.equal(Buffer.byteLength(receipt.text), receipt.manifest.bytes);
      assert.equal(sha(receipt.text), receipt.manifest.sha256);
      const visualization = JSON.parse(receipt.text);
      for (const particle of particles) {
        const event = visualization.events.find(event => event.ordinal === particle.ordinal);
        assert.ok(event && event.rootId === particle.root && event.timeUs === particle.virtualUs);
      }
      await writeFile(join(out, `${name}.visualization.json`), receipt.text, { flag: 'wx' });
      row.visualization = { bytes: receipt.manifest.bytes, sha256: receipt.manifest.sha256, coverage: visualization.coverage };
      row.checks.push('Worker data budget/hash; visible particles map to authoritative ordinal/root/timestamp and actual SVG path; Pause freezes position');
      await page.locator('[data-explorer-id=database]').click();
      await expect(page.locator('#component-select')).toHaveValue('database');
      await expect(page.locator('.inspector-component')).toContainText('DB');
      // A horizontal SVG path has a zero-height geometric bounding box. Use
      // the visible stroke's native screen point, not Playwright's box click.
      const edgePoint = await page.locator('.edge-hit').first().evaluate(path => {
        const point = path.getPointAtLength(path.getTotalLength() / 2), matrix = path.getScreenCTM();
        return { x: matrix.a * point.x + matrix.c * point.y + matrix.e, y: matrix.b * point.x + matrix.d * point.y + matrix.f };
      });
      await page.mouse.click(edgePoint.x, edgePoint.y);
      await expect(page.locator('.inspector-semantics')).toBeVisible();
      await page.getByRole('button', { name: 'Zoom in', exact: true }).first().click();
      await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', position);
      if (name !== 'webkit') await page.screenshot({ path: join(out, `${name}.paused-particles.png`), fullPage: true });
      await page.locator('#playback-speed').selectOption('2');
      await page.locator('#playback-action[data-action=resume]').click();
      await page.getByRole('button', { name: 'Collapse Inspector', exact: true }).click();
      await page.getByRole('button', { name: 'Expand Inspector', exact: true }).click();
      const resizer = page.getByRole('separator', { name: 'Resize Inspector', exact: true });
      await resizer.focus(); await page.keyboard.press('Home'); await page.keyboard.press('End');
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
      await page.locator('#show-results').click();
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
      await expect(page.locator('.flow-particle')).toHaveCount(0);
      row.checks.push('Explorer/Node/Edge/Inspector selection, zoom/Fit, Resume, panel collapse/resize, Show results');
      const menu = async selector => { const details = page.locator(selector); if (!await details.evaluate(node => node.open)) await details.locator(':scope > summary').click(); };
      const section = async name => { await menu('.results-section-menu'); await page.locator('.results-section-menu').getByRole('button', { name, exact: true }).click(); };
      const download = async selector => { const pending = page.waitForEvent('download'); await page.locator(selector).click(); return readFile(await (await pending).path()); };
      for (const label of ['HTTP', 'Root E2E']) {
        await page.getByRole('radio', { name: label, exact: true }).check();
        for (const [metric, value] of [['Offered', '79'], ['Succeeded', '79'], ['Failed', '0'], ['Unfinished', '0'], ['Success p95', '10 ms']]) await expect(page.locator(`.result-kpis [data-metric="${metric}"] dd`)).toHaveText(value);
      }
      await section('Time series'); assert.ok(await page.locator('.results-panel .compact-chart svg').count() > 0);
      await section('Message copies'); await section('Overview');
      await menu('.toolbar-menu:has(#export-model)');
      const resultBytes = await download('#export-results'); assert.ok(resultBytes.equals(expectedBytes));
      await menu('.toolbar-menu:has(#export-model)');
      assert.deepEqual(JSON.parse(await download('#export-model')), model);
      await writeFile(join(out, `${name}.results.json`), resultBytes, { flag: 'wx' });
      await expect(page.locator('#playback-action')).toHaveText('Replay');
      await page.locator('#playback-action').click();
      await page.locator('#playback-action[data-action=pause]').click();
      await menu('.toolbar-menu:has(#reset)'); await page.locator('#reset-playback').click();
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'ready');
      await expect(page.locator('.flow-particle')).toHaveCount(0);
      await page.locator('#playback-action[data-action=play]').click();
      await page.locator('#show-results').click();
      const runCount = await page.evaluate(() => window.task07.commands.filter(type => type === 'RUN').length);
      assert.equal(runCount, 1); row.runCountBeforeNewSimulation = runCount;
      row.checks.push('HTTP/Root E2E KPI, time-series/copy navigation, exact result/model export, Replay/Reset without DES recalculation');
      await menu('.toolbar-menu:has(#reset)'); await page.locator('#reset').click();
      await page.locator('#run-state[data-state=ready]').waitFor();
      await page.locator('[data-explorer-id=http]').click();
      const configuration = page.locator('.inspector-configuration');
      if (!await configuration.evaluate(node => node.open)) await configuration.locator(':scope > summary').click();
      const form = page.getByRole('form', { name: 'Component parameters' });
      await form.getByLabel('Concurrency', { exact: true }).fill('2');
      await form.getByRole('button', { name: 'Apply changes', exact: true }).click();
      await expect(page.locator('.approval-badge')).toContainText('UNREVIEWED');
      await menu('.toolbar-menu:has(#reset)'); await page.getByRole('button', { name: 'Restore Original Model', exact: true }).click();
      await expect(page.locator('.approval-badge')).toContainText('Approved');
      await page.locator('#run-state[data-state=ready]').waitFor();
      await page.locator('#import-model').setInputFiles(join(published, 'architecture.json'));
      await page.locator('#run-state[data-state=ready]').waitFor();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('#run').click();
      await expect(page.locator('#export-results')).toBeEnabled();
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed');
      await expect(page.locator('#show-results')).toBeDisabled();
      await expect(page.locator('.flow-particle')).toHaveCount(0);
      await page.locator('[data-explorer-id=database]').click();
      await expect(page.locator('.inspector-asof')).toContainText('Final state');
      await menu('.toolbar-menu:has(#export-model)');
      assert.ok((await download('#export-results')).equals(expectedBytes));
      if (name !== 'webkit') await page.screenshot({ path: join(out, `${name}.final-studio.png`), fullPage: true });
      row.checks.push('View-only edit becomes unreviewed; Restore Original; one actual file-input import; reduced-motion final state and exact unchanged results');
      row.observed = await page.evaluate(() => ({ workers: window.task07.workers, terminated: window.task07.terminated, commands: window.task07.commands, responses: window.task07.responses, maxPool: window.task07.maxPool, maxActive: window.task07.maxActive, csp: window.task07.csp }));
      row.cspViolations = row.observed.csp;
      assert.ok(row.observed.maxPool <= 128 && row.observed.maxActive <= 128);
      assert.ok(row.observed.responses.includes('COMPLETED') && row.observed.responses.includes('VISUALIZATION_START'));
      assert.deepEqual(row.network, []); assert.deepEqual(row.errors, []); assert.deepEqual(row.cspViolations, []);
      row.resultSha256 = sha(resultBytes); row.screenshot = name === 'webkit' ? 'NOT RUN: preserve strict CSP; existing screenshot-helper limitation' : `${name}.final-studio.png`;
      row.result = 'PASS'; console.log(`${name}: approved prompt-v1 offline integrated journey PASS`);
    } catch (error) { row.result = 'FAIL'; row.failure = String(error); console.error(`${name}: ${error}`); }
    finally { await context?.close(); await browser?.close(); rows.push(row); await report(); }
  }
} finally { await report(); await rm(isolated, { recursive: true, force: true }); }
assert.ok(rows.length === engines.length && rows.every(row => row.result === 'PASS'), 'A final-artifact browser journey failed; inspect raw evidence.');
