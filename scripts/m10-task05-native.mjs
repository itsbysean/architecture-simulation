/* global performance, window, document */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { installProbe, quantiles } from './m10-task05-probe.mjs';
const out = 'artifacts/m10-task05/review'; const report = { frames: [], visibility: [] };
// Use a fresh native process and its default context. Normal Playwright launch
// forces focus emulation on its original session, even if another CDP session
// sends false. connectOverCDP(noDefaults:true) skips that override entirely.
const profile = await mkdtemp(resolve(tmpdir(), 'psim-native-'));
const processHandle = spawn(chromium.executablePath(), [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--window-size=1600,1000', 'about:blank'], { stdio: 'ignore' });
let port;
for (let attempt = 0; attempt < 100; attempt++) { try { port = Number((await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; } catch { await sleep(100); } }
if (!port) { processHandle.kill('SIGTERM'); throw new Error('Native Chrome did not expose its local CDP endpoint.'); }
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { noDefaults: true, isLocal: true });
try {
  const context = browser.contexts()[0]; await context.setOffline(true); const page = await context.newPage(); await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.addInitScript(installProbe);
  await page.addInitScript(() => { window.nativeVisibility = []; document.addEventListener('visibilitychange', () => window.nativeVisibility.push({ state: document.visibilityState, at: performance.now(), position: document.getElementById('flow-replay')?.dataset.presentationMs })); });
  await page.goto(pathToFileURL(resolve(`${out}/repository-v2.probe.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); await page.locator('#run').click(); await page.waitForFunction(() => window.bench.stats().state === 'playing');
  await page.bringToFront(); report.focusEmulation = 'Native Chrome process + connectOverCDP(noDefaults:true); no focus/visibility override or synthetic event';
  const secondary = await context.newPage(); await secondary.goto('about:blank'); await secondary.bringToFront(); await page.waitForTimeout(600);
  const root = await browser.newBrowserCDPSession();
  const windowFor = async target => { const session = await context.newCDPSession(target); const { targetInfo } = await session.send('Target.getTargetInfo'); const value = await root.send('Browser.getWindowForTarget', { targetId: targetInfo.targetId }); await session.detach(); return value; };
  const primaryWindow = await windowFor(page), secondaryWindow = await windowFor(secondary); report.windows = { primary: primaryWindow, secondary: secondaryWindow };
  const background = await page.evaluate(() => ({ visibility: document.visibilityState, state: window.bench.stats().state, position: window.bench.viewer.graph.particles.status.frame.presentationMs }));
  await page.waitForTimeout(500); const backgroundLater = await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs);
  await page.bringToFront(); await page.waitForTimeout(300); const returned = await page.evaluate(() => ({ visibility: document.visibilityState, state: window.bench.stats().state, position: window.bench.viewer.graph.particles.status.frame.presentationMs, reason: window.bench.viewer.graph.particles.status.pauseReason }));
  report.visibility.push({ action: 'headed native tab switch, no visibility injection', background, backgroundLater, returned, status: background.visibility === 'hidden' && background.state === 'paused' && background.position === backgroundLater && returned.state === 'paused' && returned.reason === 'visibility' && returned.position === background.position ? 'PASS' : background.visibility==='hidden'&&returned.visibility==='visible'?'FAIL':'LIMITED: browser did not expose native hidden/visible state' });
  if (returned.state === 'paused') await page.locator('#playback-action').click();
  const { windowId } = primaryWindow;
  try {
    await root.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); await page.waitForTimeout(700);
    report.minimizedBounds = await root.send('Browser.getWindowBounds', { windowId });
    const minimized = await page.evaluate(() => ({ visibility: document.visibilityState, state: window.bench.stats().state, position: window.bench.viewer.graph.particles.status.frame.presentationMs })); await page.waitForTimeout(500);
    const frozenPosition = await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs);
    await root.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); await page.bringToFront(); await page.waitForTimeout(300);
    const restored = await page.evaluate(() => ({ visibility: document.visibilityState, state: window.bench.stats().state, position: window.bench.viewer.graph.particles.status.frame.presentationMs, reason: window.bench.viewer.graph.particles.status.pauseReason }));
    report.visibility.push({ action: 'CDP native OS window minimize/restore, no visibility injection', minimized, frozenPosition, restored, status: minimized.visibility === 'hidden' && minimized.position === frozenPosition && restored.state === 'paused' && restored.reason === 'visibility' && restored.position === minimized.position ? 'PASS' : minimized.visibility==='hidden'&&restored.visibility==='visible'?'FAIL':'LIMITED: native minimization/visibility not observed' });
  } catch (error) { report.visibility.push({ action: 'native minimize', status: 'NOT RUN', reason: error.message }); }
  finally { await root.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }).catch(() => {}); await page.bringToFront(); }
  const state = await page.evaluate(() => window.bench.stats().state); if (state === 'paused') await page.locator('#playback-action').click();
  await page.locator('#playback-action').click(); const userPaused = await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs);
  await secondary.bringToFront(); await page.waitForTimeout(300); await page.bringToFront(); await page.waitForTimeout(150);
  const userReturned = await page.evaluate(() => ({ state: window.bench.stats().state, position: window.bench.viewer.graph.particles.status.frame.presentationMs, reason: window.bench.viewer.graph.particles.status.pauseReason }));
  report.visibility.push({ action: 'native tab switch while user-paused', before: userPaused, returned: userReturned, status: userReturned.state === 'paused' && userReturned.reason === 'user' && userReturned.position === userPaused ? 'PASS' : 'FAIL' });
  await page.locator('#playback-action').click();
  for (const speed of [1, 4, 8]) {
    await page.locator('#playback-speed').selectOption(String(speed)); await page.evaluate(() => { const p = window.probe; p.callbacks = []; p.intervals = []; p.longTasks = []; p.longFrames = []; p.enabled = true; }); await page.waitForTimeout(2200); await page.evaluate(() => { window.probe.enabled = false; });
    const raw = await page.evaluate(() => ({ callbacks: window.probe.callbacks, intervals: window.probe.intervals, longTasks: window.probe.longTasks, maxActive: window.probe.maxActive, maxParticles: window.probe.maxParticles }));
    report.frames.push({ speed, ...raw, callbackCpuMs: quantiles(raw.callbacks), rafIntervalMs: quantiles(raw.intervals) });
  }
  await page.locator('#show-results').click(); await page.screenshot({ path: `${out}/headed-final.png`, fullPage: true }); report.events = await page.evaluate(() => window.nativeVisibility);
  const position = await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs); await page.waitForTimeout(150); report.completedFrozen = position === await page.evaluate(() => window.bench.viewer.graph.particles.status.frame.presentationMs);
} finally { await writeFile(`${out}/headed.json`, JSON.stringify({ ...report, recordedAtUtc: new Date().toISOString(), chromium: browser.version(), conditions: 'Native headed bundled Chromium process on macOS, fresh profile, CDP noDefaults; real target/window operations, no focus/visibility override or synthetic visibilitychange. Diagnostic headed frames, separate from the primary controlled headless frame matrix.' }, null, 2) + '\n'); await browser.close(); processHandle.kill('SIGTERM'); await sleep(300); await rm(profile, { recursive: true, force: true }); }
