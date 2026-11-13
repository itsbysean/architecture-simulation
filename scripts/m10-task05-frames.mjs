/* global performance, window, document, requestAnimationFrame, KeyboardEvent */
import { chromium, firefox, webkit } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { loadavg } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { installProbe, quantiles } from './m10-task05-probe.mjs';
const phase='m10-task05';const browserName=process.argv[2]??'chromium';
const out='artifacts/m10-task05/review'; await mkdir(out, { recursive: true });
const names = process.env['PSIM_CASES']?.split(',') ?? ['prompt-v1', 'repository-v1', 'repository-v2', 'reference', 'dense', 'backlog', 'late-spike', 'kafka-hot', 'budget-pressure', 'kafka-p-less', 'kafka-p-equal', 'kafka-p-more', 'wire-pressure'];
const browser = await ({ chromium, firefox, webkit })[browserName].launch({ headless: true }); const reports = process.env['PSIM_APPEND'] ? JSON.parse(await readFile(`${out}/browser-${browserName}.json`, 'utf8')).reports.filter(r => !names.includes(r.name)) : [];
try {
  for (const name of names) for (const speed of (process.env['PSIM_SPEEDS']?.split(',').map(Number) ?? [1, 4, 8])) for (let repeat = 0; repeat < Number(process.env['PSIM_REPEATS'] ?? 3); repeat++) {
    let context,page,probeSha256; const errors = [], external = []; const loadBefore=loadavg();
    try {
    probeSha256=createHash('sha256').update(await readFile(`${out}/${name}.probe.html`)).digest('hex');
    context=await browser.newContext({offline:true,reducedMotion:'no-preference',viewport:{width:1920,height:1200}});page=await context.newPage();
    page.on('pageerror', error => errors.push(error.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('request', r => { if (/^https?:/.test(r.url())) external.push(r.url()); });page.on('websocket',s=>external.push(s.url()));
    await page.addInitScript(installProbe); const started = performance.now(); await page.goto(pathToFileURL(resolve(`${out}/${name}.probe.html`)).href); await page.waitForFunction(() => document.getElementById('run-state')?.dataset.state === 'ready'); const readyMs = performance.now() - started;
    await page.locator('#playback-speed').selectOption(String(speed)); await page.locator('#run').click(); await page.waitForFunction(() => ['playing', 'completed'].includes(window.bench.stats().state), null, { timeout: 15000 });
    const preparation = await page.evaluate(() => ({ completedToPreparedMs: window.probe.preparedAt - window.probe.completionAt, validationMs: window.probe.validationMs, loadMs: window.probe.loadMs, messages: window.probe.messages }));
    await page.evaluate(() => { const menu=document.querySelector('.results-section-menu');menu.open=true;[...menu.querySelectorAll('button')].find(b=>b.textContent==='Time series').click();const v=window.bench.viewer;const broker=v.draft.model.components.find(c=>['queue','event-stream','pubsub'].includes(c.kind));if(broker)v.select(broker.id);window.probe.sampleStart=performance.now();window.probe.enabled = true; }); await page.waitForTimeout(1600); await page.evaluate(() => { window.probe.enabled = false;window.probe.sampleEnd=performance.now(); });
    const raw = await page.evaluate(() => ({ ...window.probe, held: undefined }));
    const studio=await page.evaluate(async()=>{const v=window.bench.viewer;const before=window.bench.stats();const times=[];for(const label of ['Collapse Simulation','Expand Simulation','Collapse Inspector','Expand Inspector','Collapse Results','Expand Results']){const start=performance.now();document.querySelector('[aria-label="'+label+'"]').click();const handlerMs=performance.now()-start;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));times.push({label,handlerMs,afterTwoFramesMs:performance.now()-start});}const start=performance.now();v.graph.fit();v.graph.zoom(1.1);v.graph.pan(20,10);const handlerMs=performance.now()-start;const positions={before:before.state,after:window.bench.stats().state};for(const h of document.querySelectorAll('[role=separator]'))h.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));return {positions,times,cameraHandlerMs:handlerMs,resultUnchanged:before.resultHash===window.bench.stats().resultHash,dataUnchanged:before.dataHash===window.bench.stats().dataHash};});
    const interactions = {};
    for (const id of ['playback-action', 'playback-action', 'show-results', 'reset-playback', 'playback-action', 'stop']) interactions[`${id}-${Object.keys(interactions).length}`] = await page.evaluate(async id => {
      const node = document.getElementById(id); if (node.disabled) return { disabled: true }; const start = performance.now(); node.click(); const handlerMs = performance.now() - start; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { handlerMs, afterTwoFramesMs: performance.now() - start };
    }, id);
    if (await page.locator('#show-results').isEnabled()) await page.locator('#show-results').click(); const final = await page.evaluate(() => ({...window.bench.stats(),waves:window.bench.viewer.graph.particles.status.timeline?.waves.length}));

    reports.push({ name, speed, repeat, probeSha256, loadBefore, loadAfter:loadavg(), readyMs, preparation, callbackCpuMs: quantiles(raw.callbacks), rafIntervalMs: quantiles(raw.intervals), componentEdgeCpuMs: quantiles(raw.stateMs), inspectorSummaryCpuMs: quantiles(raw.inspectorMs), inspectorOverviewCpuMs:quantiles(raw.overviewMs), longTasks: raw.longTasks, longFrames: raw.longFrames, maxPending: raw.maxPending, maxParticles: raw.maxParticles, maxActive: raw.maxActive, raw: { callbackCpuMs: raw.callbacks, rafIntervalsMs: raw.intervals, componentEdgeCpuMs: raw.stateMs, inspectorSummaryCpuMs: raw.inspectorMs }, sampleElapsedMs:raw.sampleEnd-raw.sampleStart,observedIntervalSpanMs:raw.intervals.reduce((n,x)=>n+x,0),studio, delayedIntervals:raw.intervals.filter(x=>x>33.4).length, interactions, final, errors, external });
    const r=reports.at(-1);r.frameResult=r.callbackCpuMs&&r.rafIntervalMs?'MEASURED':final.waves===0?'NOT RUN: aggregate-only, no moving timeline':'FAIL: no callback/interval sample for moving timeline';r.pass=errors.length===0&&external.length===0&&readyMs<=2000&&preparation.completedToPreparedMs>=0&&preparation.completedToPreparedMs<=4500&&preparation.validationMs.length>0&&preparation.loadMs.length>0&&preparation.validationMs.every(x=>x<=250)&&preparation.loadMs.every(x=>x<=250)&&(r.callbackCpuMs&&r.rafIntervalMs?r.callbackCpuMs.p95<=8&&r.rafIntervalMs.p95<=33.4:final.waves===0)&&!(raw.longTasks??[]).some(t=>t.duration>250)&&r.maxPending<=1&&r.maxParticles<=128&&r.maxActive<=128&&r.final.bytes<=2097152&&Object.values(interactions).every(x=>x.disabled||x.afterTwoFramesMs<=250)&&studio.times.every(x=>x.afterTwoFramesMs<=250)&&studio.cameraHandlerMs<=250&&studio.resultUnchanged&&studio.dataUnchanged;if(!r.pass)console.log('BUDGET FAILURE '+JSON.stringify({name,speed,repeat,readyMs,preparation,callback:r.callbackCpuMs,interval:r.rafIntervalMs}));
    console.log(`${phase}/${browserName}/${name}/${speed}x/${repeat}: p95 callback ${r.callbackCpuMs?.p95}ms; interval ${r.rafIntervalMs?.p95}ms`);
    } catch(error) {
      const diagnostic=page?await Promise.race([page.evaluate(()=>({runState:document.getElementById('run-state')?.dataset.state,runText:document.getElementById('run-state')?.textContent,visualization:window.bench?.viewer?.controller?.visualization?.status,stats:window.bench?.stats(),messages:window.probe?.messages})).catch(e=>({error:e.message})),delay(2000).then(()=>({error:'Diagnostic read timed out'}))]):{error:'Page setup failed'};
      reports.push({name,speed,repeat,probeSha256,loadBefore,loadAfter:loadavg(),pass:false,frameResult:'NOT RUN: execution failed before complete frame/input measurement',error:error.message,diagnostic,errors,external,callbackCpuMs:null,rafIntervalMs:null,interactions:{},studio:{times:[]}});
      console.log(`EXECUTION FAILURE ${name}/${speed}x/${repeat}: ${error.message}`);
    } finally {
      try{await context?.close();}catch(error){const row=reports.at(-1);row.pass=false;row.cleanupError=error.message;} await writeFile(`${out}/browser-${browserName}.json`, JSON.stringify({ recordedAtUtc: new Date().toISOString(), browser: browserName, version: browser.version(), conditions: 'Serial headless, offline file://, 1920x1200, no debugger/forced GC; 1.6s visible steady sample per run. Probe callback timer excludes its own DOM-count overhead. RAF interval includes browser scheduling/paint and bounded probe overhead, not CPU cost. Charts shown; Studio panel/camera interactions are separate from steady sample; no inferred dropped GPU frames. Exceptions are retained as failed rows and do not suppress later independent cases.', reports }, null, 2) + '\n');
    }
  }
} finally { await browser.close(); }
if(reports.some(r=>!r.pass))process.exitCode=1;

