/* global document, bench, getComputedStyle */
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const out='artifacts/m10-task03';await mkdir(`${out}/screenshots`,{recursive:true});const reports=[];
for(const [browserName,type]of Object.entries({chromium,firefox,webkit})){
 const browser=await type.launch();const context=await browser.newContext({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 for(const name of ['prompt-v1','repository-v1','repository-v2','all-kinds','branching','long-dense']){
  const page=await context.newPage(),errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))external.push(r.url())});
  await page.goto(pathToFileURL(resolve(`${out}/review/${name}.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor();
  await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#show-results').click();
  const before=await page.locator('.graph-node').count();await page.getByRole('button',{name:'Fit to view',exact:true}).click();
  const selected=page.locator('.component-explorer button').last();const id=await selected.getAttribute('data-explorer-id');await selected.click();
  if(await page.locator('#component-select').inputValue()!==id)throw new Error('Explorer selection mismatch');
  await page.locator('.graph-node[aria-pressed=true]').focus();await page.keyboard.press('ArrowRight');
  const nodeId=await page.locator('.graph-node[aria-pressed=true]').getAttribute('data-component-id');if(await page.locator('#component-select').inputValue()!==nodeId)throw new Error('Keyboard selection mismatch');
  await page.getByRole('button',{name:'Fit to view',exact:true}).click();
  const summary=await page.evaluate(()=>({cards:document.querySelectorAll('.graph-node').length,edges:document.querySelectorAll('.edge').length,zoom:document.querySelector('.zoom-level').textContent,states:[...document.querySelectorAll('.graph-node')].map(n=>[n.dataset.componentId,n.dataset.asOfUs]),fonts:[...document.querySelectorAll('.graph-card .node-label')].slice(0,12).map(n=>getComputedStyle(n).fontSize)}));
  if(browserName!=='webkit')await page.screenshot({path:`${out}/screenshots/${browserName}-${name}.png`});
  await page.getByRole('button',{name:'Collapse Simulation',exact:true}).click();await page.getByRole('button',{name:'Collapse Inspector',exact:true}).click();await page.getByRole('button',{name:'Collapse Results',exact:true}).click();await page.getByRole('button',{name:'Fit to view',exact:true}).click();
  if(browserName==='chromium'&&name==='repository-v2')await page.screenshot({path:`${out}/screenshots/chromium-expanded-canvas.png`});
  await page.emulateMedia({reducedMotion:'reduce'});const active=await page.locator('.flow-particle:not([display="none"])').count();
  reports.push({browser:browserName,version:browser.version(),name,summary,errors,external,pass:errors.length===0&&external.length===0&&before===summary.cards&&active===0});await page.close();
 }
 await context.close();await browser.close();
}
// Freeze real authoritative packages only in a separately labelled test harness.
// This is test control, not a production seek/time-travel feature.
for(const browserName of ['chromium','firefox']){
 const browser=await({chromium,firefox}[browserName]).launch();const context=await browser.newContext({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 for(const name of ['repository-v2','branching','all-kinds']){
  const page=await context.newPage();await page.goto(pathToFileURL(resolve(`${out}/review/${name}.probe.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#pause').click();
  await page.getByRole('button',{name:'Fit to view',exact:true}).click();
  const scene=await page.evaluate(name=>{
   const timeline=bench.viewer.graph.particles.status.timeline;let ms;
   if(name==='repository-v2'){
    const peak=timeline.data.frames.reduce((best,f)=>{const n=f.counters.brokers.find(b=>b.componentId==='order_queue')?.queuedCopies??0;return n>(best?.value??-1)?{value:n,frame:f}:best;},null);
    const wave=timeline.waves.find(w=>w.timeUs>=peak.frame.timeUs&&w.ordinalBefore>=peak.frame.ordinal);ms=wave?.startMs??0;
   }else {const wave=timeline.waves.find(w=>w.transitions.some(t=>Math.abs(t.edge.pointAt(0).y-t.edge.pointAt(1).y)>10));ms=(wave?.startMs??timeline.waves.find(w=>w.transitions.length).startMs)+60;}
   const before=bench.status();const frame=bench.freezeAt(ms);const after=bench.status();return{name,frame,resultUnchanged:before.resultHash===after.resultHash,dataUnchanged:before.dataHash===after.dataHash,active:after.active,queue:[...document.querySelectorAll('.graph-card')].find(n=>n.dataset.cardId==='order_queue')?.textContent};
  },name);
  if(name==='repository-v2')await page.locator('button[data-explorer-id=order_queue]').click();
  await page.screenshot({path:`${out}/screenshots/${browserName}-${name==='repository-v2'?'queue-saturation':'curved-particle-'+name}.png`});
  if(name==='repository-v2'){const edge=page.locator('.edge-hit[data-edge-id="step:order_handler:publish_order"]');await edge.focus();await page.keyboard.press('Enter');await page.screenshot({path:`${out}/screenshots/${browserName}-selected-edge.png`});}
  reports.push({browser:browserName,scope:'test-only frozen authoritative replay',...scene,pass:scene.resultUnchanged&&scene.dataUnchanged});await page.close();
 }
 await context.close();await browser.close();
}
// Match the official reference viewport with normal shipping HTML.
{
 const browser=await chromium.launch();const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}});const page=await context.newPage();
 await page.goto(pathToFileURL(resolve(`${out}/review/repository-v2.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#show-results').click();await page.getByRole('button',{name:'Fit to view',exact:true}).click();await page.screenshot({path:`${out}/screenshots/chromium-default-1280.png`});await context.close();await browser.close();
}
await writeFile(`${out}/visual-browser.json`,JSON.stringify({scope:'Normal offline HTML functional cases and separate test-only frozen authoritative replay screenshots. WebKit screenshot helper excluded under strict CSP.',reports},null,2)+'\n');console.log(JSON.stringify(reports.map(r=>({browser:r.browser,name:r.name,pass:r.pass,frame:r.frame,errors:r.errors})),null,2));if(reports.some(r=>!r.pass))process.exitCode=1;
