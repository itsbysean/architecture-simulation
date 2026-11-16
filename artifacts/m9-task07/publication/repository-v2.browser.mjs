import assert from 'node:assert/strict';
import { chromium, firefox, webkit, expect } from '@playwright/test';
import { readFile, writeFile, mkdir, mkdtemp, copyFile, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
const base = resolve('artifacts/m9-task07'), label = process.env.PSIM_TASK07_BROWSER_RUN ?? 'repository-v2-accepted';
assert.match(label, /^[a-z0-9-]+$/);
const out = join(base, 'browser', label); await mkdir(out, { recursive: true });
const approval = JSON.parse(await readFile(join(base, 'session/repository-v2-approval.json'), 'utf8'));
const source = join(approval.outputRoot, 'v0002'), input = JSON.parse(await readFile(join(source, 'architecture.json'), 'utf8'));
const expected = await readFile(join(base, 'publication/repository-v2-checks/node24.0.results.json'));
const known = JSON.parse(await readFile('docs/verification/m10-task05-checks.json', 'utf8')).engines.find(r => r.name === 'repository-v2');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const isolated = await mkdtemp('/private/tmp/psim-task07-repository-browser-'), file = join(isolated, 'simulation.html');
await copyFile(join(source, 'simulation.html'), file); const htmlSha = sha(await readFile(file));
const rows = [], types = Object.entries({ chromium, firefox, webkit }).filter(([name]) => !process.env.PSIM_TASK07_ENGINE || process.env.PSIM_TASK07_ENGINE === name);
const report = async () => writeFile(join(out, 'verification.json'), JSON.stringify({ scope: 'Actual approved Repository v2 normal shipping HTML copied alone outside repository, file:// offline. Passive bounded Worker/DOM observers; no replacement assets, clock seeking, CSP weakening, synthetic requests or performance/heap claim.', htmlSha256: htmlSha, rows, requestedEngines: types.map(([name]) => name), pass: rows.length === types.length && rows.every(r => r.result === 'PASS') }, null, 2) + '\n');
try {
  for (const [name, type] of types) {
    let browser, context; const row = { browser: name, result: 'NOT RUN', checks: [], errors: [], network: [] };
    try {
      browser = await type.launch(); row.version = browser.version();
      context = await browser.newContext({ offline: true, acceptDownloads: true, viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
      const page = await context.newPage();
      page.on('pageerror', e => row.errors.push(e.message)); page.on('request', r => { if (/^(https?|wss?):/.test(r.url())) row.network.push(r.url()); }); page.on('websocket', s => row.network.push(s.url()));
      await page.addInitScript(() => {
        const s = window.task07 = { workers: 0, terminated: 0, commands: [], manifest: null, parts: [], samples: {}, maxActive: 0, maxPool: 0, csp: [] };
        const Original = Worker;
        window.Worker = class extends Original {
          constructor(...args) { super(...args); s.workers++; let decoder = new TextDecoder('utf-8', { fatal: true }); this.addEventListener('message', e => { const m = e.data; if (m.type === 'VISUALIZATION_START') { s.manifest = m.manifest; s.parts = []; decoder = new TextDecoder('utf-8', { fatal: true }); } if (m.type === 'VISUALIZATION_CHUNK') s.parts.push(decoder.decode(m.chunk.data, { stream: true })); }); }
          postMessage(m, ...rest) { s.commands.push(m.type); return super.postMessage(m, ...rest); }
          terminate() { s.terminated++; return super.terminate(); }
        };
        document.addEventListener('securitypolicyviolation', e => s.csp.push({ directive: e.violatedDirective, blocked: e.blockedURI }));
        document.addEventListener('DOMContentLoaded', () => {
          new MutationObserver(() => {
            const nodes = [...document.querySelectorAll('.flow-particle:not([display="none"])')];
            s.maxPool = Math.max(s.maxPool, document.querySelectorAll('.flow-particle').length); s.maxActive = Math.max(s.maxActive, nodes.length);
            for (const n of nodes) {
              const edge = n.getAttribute('data-edge-id'), direction = Number(n.getAttribute('data-direction')), key = `${edge}:${direction}${n.classList.contains('flow-failure') ? ':failure' : ''}`, transform = n.getAttribute('transform'), ordinal = Number(n.getAttribute('data-event-ordinal'));
              if (s.samples[key]) { if (s.samples[key].ordinal === ordinal) s.samples[key].lastTransform = transform; continue; }
              if (Object.keys(s.samples).length >= 20) continue;
              const path = [...document.querySelectorAll('.edge')].find(p => p.getAttribute('data-visualization-id') === edge), xy = /translate\(([-\d.]+),([-\d.]+)\)/.exec(transform ?? '');
              let distance = Infinity;
              if (path && xy) { const length = path.getTotalLength(); for (let i = 0; i <= 400; i++) { const p = path.getPointAtLength(length * i / 400); distance = Math.min(distance, Math.hypot(p.x - Number(xy[1]), p.y - Number(xy[2]))); } }
              s.samples[key] = { edge, direction, ordinal, root: n.getAttribute('data-root-id'), timeUs: Number(n.getAttribute('data-virtual-us')), kind: n.getAttribute('class'), firstTransform: transform, lastTransform: transform, pathDistance: distance };
            }
          }).observe(document.querySelector('#app'), { subtree: true, childList: true, attributes: true, attributeFilter: ['transform', 'data-event-ordinal', 'display'] });
        }, { once: true });
      });
      await page.goto(pathToFileURL(file).href); await page.locator('#run-state[data-state=ready]').waitFor();
      await expect(page.locator('.approval-badge')).toContainText('Approved'); await expect(page.locator('.graph-node')).toHaveCount(4); await expect(page.locator('.edge')).toHaveCount(3); await expect(page.locator('.edge-async')).toHaveCount(1);
      await expect(page.locator('.graph-card[data-card-id=mail_provider] .node-kind')).toHaveText('External Service');
      await page.getByRole('button', { name: 'Fit to view', exact: true }).click(); await page.locator('#playback-speed').selectOption('0.5'); await page.locator('#run').click();
      await page.locator('#show-results:not([disabled])').waitFor();
      await page.waitForFunction(() => Object.keys(window.task07.samples).length >= 5);
      await page.locator('#playback-speed').selectOption('8');
      await page.waitForFunction(() => {
        const q = document.querySelector('.graph-node[data-component-id=order_queue]'), c = document.querySelector('.graph-card[data-card-id=notification] .node-metric-value'), b = document.querySelector('.graph-card[data-card-id=order_queue] .node-metric-value');
        const saturated = Number(q?.getAttribute('data-as-of-us')) >= 1000000 && Number(c?.textContent.split('/')[0]) === 2 && Number(b?.textContent.split('/')[0]) === 100; if (saturated) document.querySelector('#playback-action[data-action=pause]').click(); return saturated;
      }, undefined, { timeout: 60000 });
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'paused');
      const paused = await page.locator('#flow-replay').getAttribute('data-presentation-ms');
      await page.locator('[data-explorer-id=order_queue]').click();
      const asOf = await page.locator('.inspector-asof').textContent(), stamp = /([\d.]+) ms · ordinal (\d+)/.exec(asOf); assert.ok(stamp);
      const wire = await page.evaluate(() => ({ manifest: window.task07.manifest, text: window.task07.parts.join('') }));
      assert.equal(Buffer.byteLength(wire.text), wire.manifest.bytes); assert.equal(sha(wire.text), wire.manifest.sha256); assert.ok(wire.manifest.bytes <= 2 * 1024 * 1024); assert.equal(wire.manifest.sha256, known.visualizationSha256);
      const data = JSON.parse(wire.text), frame = data.frames.find(f => f.timeUs === Number(stamp[1]) * 1000 && f.ordinal === Number(stamp[2])); assert.ok(frame);
      const broker = frame.counters.brokers.find(b => b.componentId === 'order_queue'), consumer = frame.counters.components.find(c => c.componentId === 'notification'); assert.equal(broker.queuedCopies, 100); assert.equal(broker.rejectedPublishes, 19); assert.equal(consumer.active, 2);
      await expect(page.locator('.inspector-primary strong')).toHaveText(`${broker.queuedCopies} / 100`);
      await expect(page.locator('.inspector-values > div').filter({has:page.getByText('Rejected publishes so far',{exact:true})}).locator('dd')).toHaveText('19');
      await expect(page.locator('.graph-card[data-card-id=order_queue]')).toContainText('Capacity reached');
      if (name !== 'webkit') await page.screenshot({path:join(out,`${name}.queue-saturation.png`),fullPage:true});
      await page.locator('[data-explorer-id=notification]').click(); await expect(page.locator('.inspector-primary strong')).toHaveText(`${consumer.active} / 2`);
      const local = Number(await page.locator('.graph-node[data-component-id=notification]').getAttribute('data-processing')), blocked = Number(await page.locator('.graph-node[data-component-id=notification]').getAttribute('data-blocked'));
      assert.equal(local, consumer.processing); assert.equal(blocked, consumer.active - consumer.processing);
      row.savedState = { timeUs: frame.timeUs, ordinal: frame.ordinal, queue: broker, consumer, local, downstreamBlocked: blocked };
      await page.waitForTimeout(150); await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms', paused);
      await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
      if (name !== 'webkit') await page.screenshot({ path: join(out, `${name}.queue-consumer.png`), fullPage: true });
      await page.getByRole('button', { name: 'Collapse Inspector', exact: true }).click(); await page.getByRole('button', { name: 'Expand Inspector', exact: true }).click();
      await page.locator('#playback-action[data-action=resume]').click(); await page.locator('#show-results').click();
      await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0);
      await page.locator('[data-explorer-id=order_queue]').click(); await expect(page.locator('.inspector-primary strong')).toHaveText('0 / 100'); await expect(page.locator('.inspector-asof')).toContainText('Final state');
      const finalBroker = data.final.counters.brokers.find(b => b.componentId === 'order_queue');
      assert.equal(finalBroker.queuedCopies, 0); assert.equal(finalBroker.inFlightCopies, 0);
      // Broker state is backlog/in-flight. It has no compute processing slots;
      // its processing/waiting component attributes correctly remain unavailable.
      for (const c of input.components.filter(c => c.kind !== 'queue')) {
        await expect(page.locator(`.graph-node[data-component-id=${c.id}]`)).toHaveAttribute('data-processing', '0');
        await expect(page.locator(`.graph-node[data-component-id=${c.id}]`)).toHaveAttribute('data-waiting', '0');
      }
      const menu = async selector => { const m = page.locator(selector); if (!await m.evaluate(n => n.open)) await m.locator(':scope > summary').click(); };
      const section = async name => { await menu('.results-section-menu'); await page.locator('.results-section-menu').getByRole('button', { name, exact: true }).click(); };
      for (const [scope, p95] of [['HTTP', '3 ms'], ['Root E2E', '1273 ms']]) {
        await page.getByRole('radio', { name: scope, exact: true }).check();
        for (const [key, value] of [['Offered', '199'], ['Succeeded', '180'], ['Failed', '19'], ['Unfinished', '0'], ['Success p95', p95]]) await expect(page.locator(`.result-kpis [data-metric="${key}"] dd`)).toHaveText(value);
      }
      await section('Time series'); assert.ok(await page.locator('.results-panel .compact-chart svg').count()); await section('Message copies'); await expect(page.locator('[data-metric="Completed copies"] dd')).toHaveText('180'); await expect(page.locator('[data-metric="Failed copies"] dd')).toHaveText('0'); await expect(page.locator('[data-metric="Rejected publishes"] dd')).toHaveText('19'); await section('Overview');
      await menu('.toolbar-menu:has(#export-model)'); const pending = page.waitForEvent('download'); await page.locator('#export-results').click(); const resultBytes = await readFile(await (await pending).path()); assert.ok(resultBytes.equals(expected));
      await writeFile(join(out, `${name}.results.json`), resultBytes, { flag: 'wx' }); await writeFile(join(out, `${name}.visualization.json`), wire.text, { flag: 'wx' });
      await page.locator('#playback-action').click(); await page.locator('#playback-action[data-action=pause]').click(); await menu('.toolbar-menu:has(#reset)'); await page.locator('#reset-playback').click(); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'ready'); await expect(page.locator('.flow-particle')).toHaveCount(0);
      await page.locator('#playback-action').click(); await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'completed'); await expect(page.locator('.flow-particle')).toHaveCount(0);
      await expect(page.locator('.result-kpis [data-metric=Succeeded] dd')).toHaveText('180'); await page.getByRole('button', { name: 'Fit to view', exact: true }).click();
      if (name !== 'webkit') await page.screenshot({ path: join(out, `${name}.final-studio.png`), fullPage: true });
      const observed = await page.evaluate(() => window.task07); assert.equal(observed.commands.filter(t => t === 'RUN').length, 1);
      const expectedKeys = ['step:order_handler:publish_order:1', 'step:order_handler:publish_order:-1', 'subscription:order_subscription:1', 'step:notification_handler:send_mail:1', 'step:notification_handler:send_mail:-1'];
      for (const key of expectedKeys) {
        const sample = observed.samples[key]; assert.ok(sample && sample.pathDistance < 2);
        const event = data.events.find(e => e.ordinal === sample.ordinal); assert.ok(event && event.rootId === sample.root && event.timeUs === sample.timeUs);
      }
      assert.ok(Object.values(observed.samples).some(s => s.firstTransform !== s.lastTransform)); assert.ok(observed.maxActive <= 128 && observed.maxPool <= 128);
      assert.deepEqual(row.errors, []); assert.deepEqual(row.network, []); assert.deepEqual(observed.csp, []);
      row.retainedPublishRejections = data.events.filter(e=>e.type==='publish'&&e.phase==='rejected').length; assert.ok(row.retainedPublishRejections > 0); row.rejectionParticleObserved = Object.values(observed.samples).some(s=>s.kind.includes('flow-failure')); row.particleSamples = observed.samples; row.observed = { workers: observed.workers, terminated: observed.terminated, commands: observed.commands, maxActive: observed.maxActive, maxPool: observed.maxPool, csp: observed.csp };
      row.visualization = { bytes: wire.manifest.bytes, sha256: wire.manifest.sha256, coverage: data.coverage }; row.resultSha256 = sha(resultBytes);
      row.checks = ['Normal final shipping HTML/Worker offline bootstrap and existing external-service kind', 'Authoritative publish/ack/async delivery/mail request/response particles on all three paths', 'Exact saved Queue backlog and Consumer local/downstream-held occupancy, pause/resume/panels', 'Queue100/100 and19 rejected publishes; Consumer2/2 exact saved occupancy; final drain0 backlog/inflight and no compute work; HTTP3ms vs E2E1273ms p95', 'Canonical export and data hash equal Node/M8, charts/copies, Replay/Reset without RUN, reduced-motion final state'];
      row.screenshots = name === 'webkit' ? 'NOT RUN — retain strict-CSP screenshot-helper limit' : [`${name}.queue-saturation.png`, `${name}.queue-consumer.png`, `${name}.final-studio.png`]; row.result = 'PASS'; console.log(`${name}: approved Repository v2 offline journey PASS`);
    } catch (e) { row.result = 'FAIL'; row.failure = String(e); console.error(`${name}: ${e}`); }
    finally { await context?.close(); await browser?.close(); rows.push(row); await report(); }
  }
} finally { await report(); await rm(isolated, { recursive: true, force: true }); }
assert.ok(rows.length === types.length && rows.every(r => r.result === 'PASS'), 'Read the preserved browser evidence.');
