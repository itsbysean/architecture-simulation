/* global performance, document, setTimeout, probe, bench, window, KeyboardEvent */
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const out='artifacts/m10-task02'; await mkdir(`${out}/screenshots`,{recursive:true});
const percentile = (values,p) => {const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.ceil(sorted.length*p)-1]:null};
const reports=[];
for(const [browserName,type] of Object.entries({chromium,firefox,webkit})) {
 const browser=await type.launch(); const context=await browser.newContext({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'});
 for(const name of ['prompt-v1','repository-v1','repository-v2','dense']) {
  const page=await context.newPage(); const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))external.push(r.url())});
  const started=Date.now();await page.goto(pathToFileURL(resolve(`${out}/review/${name}.probe.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor(); const readyMs=Date.now()-started;
  await page.locator('#run').click();await page.locator('#flow-replay[data-state=playing]').waitFor({state:'attached'});await page.waitForTimeout(2000);
  const frames=await page.evaluate(()=>({cpu:[...probe.cpu],intervals:[...probe.intervals],maxPending:probe.maxPending,status:bench.status()}));
  const interactions=await page.evaluate(async()=>{
   const results=[];const next=()=>new Promise(r=>probe.originalFrame(()=>probe.originalFrame(r)));
   for(const [label,selector] of [['collapse-sidebar','[aria-label="Collapse Simulation"]'],['expand-sidebar','[aria-label="Expand Simulation"]'],['collapse-inspector','[aria-label="Collapse Inspector"]'],['expand-inspector','[aria-label="Expand Inspector"]'],['collapse-results','[aria-label="Collapse Results"]'],['expand-results','[aria-label="Expand Results"]']]) {
    const start=performance.now();document.querySelector(selector).click();const handler=performance.now()-start;await next();results.push({label,handlerMs:handler,afterTwoFramesMs:performance.now()-start});
   }
   return results;
  });
  const lifecycle=await page.evaluate(async()=>{
   const count=()=>document.querySelectorAll('.studio-workspace *').length;
   document.getElementById('pause').click();const before=count();const pose=document.getElementById('flow-replay').dataset.presentationMs;
   for(let i=0;i<20;i++){
    for(const label of ['Collapse Simulation','Expand Simulation','Collapse Inspector','Expand Inspector','Collapse Results','Expand Results'])document.querySelector('[aria-label="'+label+'"]').click();
    const handle=document.querySelector('.resizer-sidebar');handle.dispatchEvent(new KeyboardEvent('keydown',{key:i%2?'ArrowLeft':'ArrowRight',bubbles:true}));
    await new Promise(r=>setTimeout(r,16));
   }
   const after=count();const frozen=document.getElementById('flow-replay').dataset.presentationMs===pose;document.getElementById('show-results').click();const final=bench.status();
   return {cycles:20,beforeNodes:before,afterNodes:after,pausedCursorFrozen:frozen,final};
  });
  const cleanup=await page.evaluate(()=>{bench.dispose();return {pending:probe.pending.size,observers:probe.observers.size,particles:document.querySelectorAll('.flow-particle').length,drawer:document.querySelectorAll('dialog').length}});
  const report={browser:browserName,version:browser.version(),name,readyMs,errors,external,frameSampleMs:2000,callbackP95Ms:percentile(frames.cpu,.95),intervalP95Ms:percentile(frames.intervals,.95),intervalMaxMs:Math.max(0,...frames.intervals),maxPending:frames.maxPending,sample:frames.status,interactions,lifecycle,cleanup};
  report.pass=errors.length===0&&external.length===0&&readyMs<=2000&&report.callbackP95Ms<=8&&report.intervalP95Ms<=33.4&&frames.maxPending<=1&&frames.status.active<=128&&frames.status.pooled<=128&&frames.status.bytes<=2097152&&interactions.every(x=>x.afterTwoFramesMs<=250)&&lifecycle.beforeNodes===lifecycle.afterNodes&&lifecycle.pausedCursorFrozen&&cleanup.pending===0&&cleanup.observers===0&&cleanup.particles===0&&cleanup.drawer===0;
  reports.push(report); await page.close();
 }
 await context.close();await browser.close();
}
await writeFile(`${out}/browser-metrics.json`,JSON.stringify({scope:'Task02 serial two-second 4x functional/frame/input sample and 20-cycle structural cleanup; not the full Task06 performance or heap matrix',reports},null,2)+'\n');
console.log(JSON.stringify(reports.map(r=>({browser:r.browser,name:r.name,pass:r.pass,readyMs:r.readyMs,cpuP95:r.callbackP95Ms,intervalP95:r.intervalP95Ms,maxInput:Math.max(...r.interactions.map(x=>x.afterTwoFramesMs)),nodes:[r.lifecycle.beforeNodes,r.lifecycle.afterNodes],cleanup:r.cleanup,errors:r.errors})),null,2));
if(reports.some(r=>!r.pass))process.exitCode=1;
// Screenshots use normal shipping HTML. Keep WebKit's screenshot helper out of strict-CSP measurements.
for(const [browserName,type] of Object.entries({chromium,firefox})) {
 const browser=await type.launch();const context=await browser.newContext({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'});const page=await context.newPage();
 await page.goto(pathToFileURL(resolve(`${out}/review/repository-v2.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor();
 const shot=async name=>{await page.evaluate(()=>{document.activeElement?.blur();for(const n of document.querySelectorAll('.panel-scroll'))n.scrollTo(0,0);window.scrollTo(0,0)});await page.screenshot({path:`${out}/screenshots/${browserName}-${name}.png`,fullPage:true})};
 await shot('default');
 for(const [label,short] of [['Simulation','sidebar'],['Inspector','inspector'],['Results','results']]) {await page.getByRole('button',{name:`Collapse ${label}`,exact:true}).click();await shot(`${short}-collapsed`);await page.getByRole('button',{name:`Expand ${label}`,exact:true}).click()}
 await page.setViewportSize({width:1440,height:900});for(const [label,key] of [['Simulation','ArrowRight'],['Inspector','ArrowLeft'],['Results','ArrowUp']]) {await page.getByRole('separator',{name:`Resize ${label}`,exact:true}).focus();await page.keyboard.press(`Shift+${key}`)}await shot('resized');
 await page.locator('#run').click();await page.locator('#flow-replay[data-state=playing]').waitFor({state:'attached'});await page.waitForFunction(()=>document.querySelectorAll('.flow-particle:not([display="none"])').length>0);await shot('playing');await page.locator('#show-results').click();await shot('final');
 await page.setViewportSize({width:1024,height:768});await page.locator('.studio-workspace[data-mode=compact]').waitFor();await shot('laptop');
 await page.setViewportSize({width:390,height:844});await page.locator('.studio-workspace[data-mode=narrow]').waitFor();await shot('narrow');
 await page.locator('.panel-launchers').getByRole('button',{name:'Inspector',exact:true}).click();await shot('narrow-inspector');
 await context.close();await browser.close();
}
