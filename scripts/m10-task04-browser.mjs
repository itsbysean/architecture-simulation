/* global performance, document, setTimeout, probe, bench, window, KeyboardEvent */
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const out='artifacts/m10-task04'; await mkdir(`${out}/screenshots`,{recursive:true});
const percentile = (values,p) => {const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.ceil(sorted.length*p)-1]:null};
const reports=[];
for(const [browserName,type] of Object.entries({chromium,firefox,webkit})) {
 const browser=await type.launch(); const context=await browser.newContext({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'});
 for(const name of ['prompt-v1','repository-v1','repository-v2','dense']) {
  const page=await context.newPage(); const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))external.push(r.url())});
  await page.addInitScript(() => { globalThis.resizeWarnings = []; window.addEventListener('error', event => globalThis.resizeWarnings.push(event.message)); });
  const started=Date.now();await page.goto(pathToFileURL(resolve(`${out}/review/${name}.probe.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor(); const readyMs=Date.now()-started;
  await page.locator('#run').click();await page.locator('#flow-replay[data-state=playing]').waitFor({state:'attached'});await page.evaluate(()=>{const menu=document.querySelector('.results-section-menu');menu.open=true;menu.querySelector('button').click();const control=[...menu.querySelectorAll('button')].find(b=>b.textContent==='Time series');control.click();});await page.waitForTimeout(2000);
  const frames=await page.evaluate(()=>({cpu:[...probe.cpu],intervals:[...probe.intervals],maxPending:probe.maxPending,status:bench.status()}));
  const interactions=await page.evaluate(async()=>{
   const results=[];const next=()=>new Promise(r=>probe.originalFrame(()=>probe.originalFrame(r)));
   for(const [label,selector] of [['collapse-sidebar','[aria-label="Collapse Simulation"]'],['expand-sidebar','[aria-label="Expand Simulation"]'],['collapse-inspector','[aria-label="Collapse Inspector"]'],['expand-inspector','[aria-label="Expand Inspector"]'],['collapse-results','[aria-label="Collapse Results"]'],['expand-results','[aria-label="Expand Results"]']]) {
    const start=performance.now();document.querySelector(selector).click();const handler=performance.now()-start;await next();results.push({label,handlerMs:handler,afterTwoFramesMs:performance.now()-start});
   }
   return results;
  });
  const camera=await page.evaluate(async()=>{const v=bench.viewer;const graph=v.graph;const svg=graph.node;const before=bench.status();const started=performance.now();for(let i=0;i<20;i++){graph.fit();graph.zoom(1.25);graph.actualSize();graph.pan(20,10);}await new Promise(r=>probe.originalFrame(()=>probe.originalFrame(r)));return {cycles:20,elapsedMs:performance.now()-started,sameSvg:graph===v.graph&&svg===graph.node,resultUnchanged:before.resultHash===bench.status().resultHash,dataUnchanged:before.dataHash===bench.status().dataHash}});
  const lifecycle=await page.evaluate(async()=>{
   const count=()=>document.querySelectorAll('.studio-workspace *').length;
   document.getElementById('playback-action').click();const before=count();const inspector=document.querySelector('.inspector-primary');const pose=document.getElementById('flow-replay').dataset.presentationMs;
   for(let i=0;i<20;i++){
    for(const label of ['Collapse Simulation','Expand Simulation','Collapse Inspector','Expand Inspector','Collapse Results','Expand Results'])document.querySelector('[aria-label="'+label+'"]').click();
    const handle=document.querySelector('.resizer-sidebar');handle.dispatchEvent(new KeyboardEvent('keydown',{key:i%2?'ArrowLeft':'ArrowRight',bubbles:true}));
    await new Promise(r=>setTimeout(r,16));
   }
   const sectionMenu=document.querySelector('.results-section-menu');for(let i=0;i<20;i++){for(const name of ['Components','Brokers & partitions','Consumer replica occupancy','Message copies','Time series']){sectionMenu.open=true;[...sectionMenu.querySelectorAll('button')].find(b=>b.textContent===name).click();}}
   const after=count();const sameInspector=inspector===document.querySelector('.inspector-primary');const frozen=document.getElementById('flow-replay').dataset.presentationMs===pose;document.getElementById('show-results').click();const final=bench.status();
   return {cycles:20,beforeNodes:before,afterNodes:after,pausedCursorFrozen:frozen,sameInspector,final};
  });
  const resizeWarnings=await page.evaluate(()=>globalThis.resizeWarnings);
  const cleanup=await page.evaluate(()=>{bench.dispose();return {pending:probe.pending.size,observers:probe.observers.size,particles:document.querySelectorAll('.flow-particle').length,drawer:document.querySelectorAll('dialog').length,chartSvg:document.querySelectorAll('.compact-chart svg').length}});
  const report={browser:browserName,version:browser.version(),name,readyMs,errors,external,frameSampleMs:2000,callbackP95Ms:percentile(frames.cpu,.95),intervalP95Ms:percentile(frames.intervals,.95),intervalMaxMs:Math.max(0,...frames.intervals),maxPending:frames.maxPending,sample:frames.status,interactions,lifecycle,cleanup,camera,resizeWarnings};
  report.pass=camera.sameSvg&&camera.resultUnchanged&&camera.dataUnchanged&&resizeWarnings.length===0&&errors.length===0&&external.length===0&&readyMs<=2000&&report.callbackP95Ms<=8&&report.intervalP95Ms<=33.4&&frames.maxPending<=1&&frames.status.active<=128&&frames.status.pooled<=128&&frames.status.bytes<=2097152&&interactions.every(x=>x.afterTwoFramesMs<=250)&&lifecycle.beforeNodes===lifecycle.afterNodes&&lifecycle.pausedCursorFrozen&&lifecycle.sameInspector&&cleanup.pending===0&&cleanup.observers===0&&cleanup.particles===0&&cleanup.drawer===0&&cleanup.chartSvg===0;
  reports.push(report); await page.close();
 }
 await context.close();await browser.close();
}
await writeFile(`${out}/browser-metrics.json`,JSON.stringify({scope:'Task04 serial 1280x720 two-second 4x sample with active Time series + Inspector history; 20 camera/panel/section cycles and structural cleanup; not the full Task06 performance or heap matrix',reports},null,2)+'\n');
console.log(JSON.stringify(reports.map(r=>({browser:r.browser,name:r.name,pass:r.pass,readyMs:r.readyMs,cpuP95:r.callbackP95Ms,intervalP95:r.intervalP95Ms,maxInput:Math.max(...r.interactions.map(x=>x.afterTwoFramesMs)),nodes:[r.lifecycle.beforeNodes,r.lifecycle.afterNodes],cleanup:r.cleanup,errors:r.errors})),null,2));
if(reports.some(r=>!r.pass))process.exitCode=1;
