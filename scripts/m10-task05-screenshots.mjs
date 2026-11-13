/* global document, bench */
import { chromium, firefox, webkit } from '@playwright/test';
import { installProbe } from './m10-task05-probe.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out='artifacts/m10-task05';await mkdir(`${out}/screenshots`,{recursive:true});const reports=[];
const url=(name,probe=false)=>pathToFileURL(resolve(`${out}/review/${name}${probe?'.probe':''}.html`)).href;
const section=async(page,name)=>{const menu=page.locator('.results-section-menu');if(!await menu.evaluate(n=>n.open))await menu.locator(':scope > summary').click();await menu.getByRole('button',{name,exact:true}).click();};
const finish=async page=>{await page.waitForFunction(()=>!document.getElementById('export-results').disabled&&document.getElementById('flow-replay').dataset.durationMs!=='0');if(await page.locator('#show-results').isEnabled())await page.locator('#show-results').click();};
for(const[browserName,type]of Object.entries({chromium,firefox,webkit})){
 const browser=await type.launch();const context=await browser.newContext({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 for(const name of ['default-studio','prompt-v1','repository-v1','repository-v2','all-kinds','http-e2e-failure','overflow-unfinished','long-dense']){
  const page=await context.newPage(),errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});await page.goto(url(name));await page.locator('#run-state[data-state=ready]').waitFor();if(browserName!=='webkit'&&name==='default-studio')await page.screenshot({path:`${out}/screenshots/${browserName}-default-ready.png`});await page.locator('#run').click();await finish(page);
  await page.getByRole('button',{name:'Fit to view',exact:true}).click();const kpis=await page.locator('.result-kpis').innerText();
  for(const name of ['Time series','Components','Brokers & partitions','Consumer replica occupancy','Message copies','Signals to inspect','Overview'])await section(page,name);
  if(browserName!=='webkit')await page.screenshot({path:`${out}/screenshots/${browserName}-${name}-http.png`});await page.getByRole('radio',{name:'Root E2E',exact:true}).check();
  const e2e=await page.locator('.result-kpis').innerText();if(browserName!=='webkit'&&['repository-v2','http-e2e-failure','overflow-unfinished'].includes(name))await page.screenshot({path:`${out}/screenshots/${browserName}-${name}-e2e.png`});
  await page.locator('.component-explorer button').last().click();await page.emulateMedia({reducedMotion:'reduce'});reports.push({browser:browserName,version:browser.version(),name,kpis,e2e,errors,network,pass:!errors.length&&!network.length&&await page.locator('.flow-particle:not([display="none"])').count()===0});await page.close();await writeFile(`${out}/visual-browser-partial.json`,JSON.stringify({scope:'Completed normal offline cases; frozen capture phase follows',reports},null,2)+'\n');
 }
 await context.close();await browser.close();
}
for(const[browserName,type]of Object.entries({chromium,firefox})){
 const browser=await type.launch();const context=await browser.newContext({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 for(const name of ['repository-v2','all-kinds']){
  const page=await context.newPage();await page.addInitScript(installProbe);await page.goto(url(name,true));await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();await page.waitForFunction(()=>bench.stats().duration>0);await page.getByRole('button',{name:'Fit to view',exact:true}).click();
  const shot=async label=>{await page.screenshot({path:`${out}/screenshots/${browserName}-${label}.png`})};
  if(name==='repository-v2'){
   await page.locator('button[data-explorer-id=order_queue]').click();const scene=await page.evaluate(()=>{const timeline=bench.viewer.graph.particles.status.timeline;const f=timeline.data.frames.find(f=>f.counters.brokers.find(b=>b.componentId==='order_queue')?.queuedCopies===100);const w=timeline.waves.find(w=>w.timeUs>=f.timeUs&&w.ordinalBefore>=f.ordinal);const before=bench.stats();const frame=bench.freezeAt(w.startMs);const after=bench.stats();return{frame,hashesUnchanged:before.resultHash===after.resultHash&&before.dataHash===after.dataHash}});await shot('queue-saturation-inspector');
   await page.locator('#playback-action').click();await shot('playing-toolbar');await page.locator('#playback-action').click();await shot('paused');await page.locator('#show-results').click();await shot('queue-drained-inspector');
   await page.locator('button[data-explorer-id=notification]').click();await shot('consumer-inspector');await page.getByText('Final consumer replica occupancy',{exact:true}).click();await shot('consumer-final-replicas');
   await page.locator('.edge-hit[data-edge-id="subscription:order_subscription"]').focus();await page.keyboard.press('Enter');await shot('edge-inspector');
   for(const label of ['Time series','Components','Brokers & partitions']){await section(page,label);await page.getByRole('separator',{name:'Resize Results',exact:true}).focus();await page.keyboard.press('End');await shot(label==='Time series'?'time-series':label==='Components'?'component-chart':'broker-chart');}
   for(const label of ['Simulation','Inspector','Results']){await page.getByRole('button',{name:`Collapse ${label}`,exact:true}).click();await shot(`collapsed-${label.toLowerCase()}`);await page.getByRole('button',{name:`Expand ${label}`,exact:true}).click();}await section(page,'Overview');await page.getByRole('radio',{name:'Root E2E',exact:true}).check();await shot('root-e2e-results');await page.getByRole('radio',{name:'HTTP',exact:true}).check();await shot('http-results');
   await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(80);await shot('studio-1280');await page.setViewportSize({width:390,height:844});await page.locator('.studio-workspace[data-mode=narrow]').waitFor();await shot('narrow');await page.locator('.panel-launchers').getByRole('button',{name:'Inspector',exact:true}).click();await shot('narrow-inspector');reports.push({browser:browserName,name,scope:'test-only frozen authoritative replay + normal controls',...scene,pass:scene.hashesUnchanged});
  }else{
   await page.locator('#show-results').click();await page.locator('button[data-explorer-id=events]').click();await shot('kafka-inspector');await page.getByText('Final partitions and owners',{exact:true}).click();await shot('kafka-final-owners');
  }
  await page.close();
 }
 await context.close();await browser.close();
}
await writeFile(`${out}/visual-browser.json`,JSON.stringify({scope:'24 normal offline model cases +2 test-only frozen exact replay scenes; screenshots use actual data. No WebKit screenshot helper under strict CSP.',reports},null,2)+'\n');console.log(JSON.stringify(reports.map(r=>({browser:r.browser,name:r.name,pass:r.pass,errors:r.errors,frame:r.frame})),null,2));if(reports.some(r=>!r.pass))process.exitCode=1;
