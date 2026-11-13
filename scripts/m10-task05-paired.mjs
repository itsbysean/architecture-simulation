/* global document, requestAnimationFrame, performance */
import { chromium } from '@playwright/test';
import { readFile,writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { loadavg } from 'node:os';
const reports=[],browser=await chromium.launch();
try{
 for(let repeat=0;repeat<3;repeat++)for(const version of repeat%2?['current','baseline']:['baseline','current']){
  const file=version==='baseline'?'artifacts/m10-task04/review/repository-v1.html':'artifacts/m10-task05/review/repository-v1.html';
  const context=await browser.newContext({offline:true,viewport:{width:1920,height:1200},reducedMotion:'no-preference'}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));const load=loadavg();await page.goto(pathToFileURL(resolve(file)).href);await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();await page.locator('#flow-replay[data-state=playing]').waitFor({state:'attached'});
  await page.evaluate(()=>{const menu=document.querySelector('.results-section-menu');menu.open=true;[...menu.querySelectorAll('button')].find(b=>b.textContent==='Time series').click();document.querySelector('[data-explorer-id=order_queue]').click();});
  const rows=await page.evaluate(async()=>{const rows=[];for(let cycle=0;cycle<5;cycle++)for(const label of ['Collapse Simulation','Expand Simulation','Collapse Inspector','Expand Inspector','Collapse Results','Expand Results']){const before=document.getElementById('flow-replay').dataset.presentationMs,start=performance.now();document.querySelector('[aria-label="'+label+'"]').click();const handlerMs=performance.now()-start;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));rows.push({cycle,label,handlerMs,afterTwoFramesMs:performance.now()-start,before,after:document.getElementById('flow-replay').dataset.presentationMs,visibility:document.visibilityState});}return rows;});
  reports.push({version,repeat,file,htmlSha256:createHash('sha256').update(await readFile(file)).digest('hex'),loadBefore:load,loadAfter:loadavg(),rows,errors,budgetPass:errors.length===0&&rows.every(r=>r.afterTwoFramesMs<=250)});await context.close();
 }
}finally{await browser.close();await writeFile(process.env['PSIM_PAIRED_OUTPUT']??'artifacts/m10-task05/loaded-host-attempt/paired.json',JSON.stringify({recordedUtc:new Date().toISOString(),method:'Serial alternating unchanged Task04/current normal shipping HTML, same repository-v1, charts,1920x1200, five panel cycles, native handler+twoRAF. Fixed250ms target unchanged. Captures host load; no debugger/GC or other launched test browser.',reports},null,2)+'\n');}
console.log(reports.map(r=>({version:r.version,repeat:r.repeat,budgetPass:r.budgetPass,maxInput:Math.max(...r.rows.map(x=>x.afterTwoFramesMs)),maxHandler:Math.max(...r.rows.map(x=>x.handlerMs)),load:r.loadAfter})));

if(reports.length!==6||reports.some(r=>!r.budgetPass))process.exitCode=1;
