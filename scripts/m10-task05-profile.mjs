/* global document,performance,requestAnimationFrame,PerformanceObserver */
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { loadavg } from 'node:os';
const browser=await chromium.launch(),rows=[];
try{for(const version of ['baseline','current']){
 const context=await browser.newContext({offline:true,viewport:{width:1920,height:1200},reducedMotion:'no-preference'}),page=await context.newPage();
 await page.addInitScript(()=>{globalThis.interactionProbe={enabled:false,longTasks:[],longFrames:[]};for(const[type,key]of [['longtask','longTasks'],['long-animation-frame','longFrames']]){if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{if(globalThis.interactionProbe.enabled)for(const e of list.getEntries())if(globalThis.interactionProbe[key].length<256)globalThis.interactionProbe[key].push({startTime:e.startTime,duration:e.duration,scripts:e.scripts?.map(x=>({duration:x.duration,forcedStyleAndLayoutDuration:x.forcedStyleAndLayoutDuration,sourceFunctionName:x.sourceFunctionName}))});}).observe({type});else globalThis.interactionProbe[key]=null;}});
 const file=version==='baseline'?'artifacts/m10-task04/review/repository-v1.html':'artifacts/m10-task05/review/repository-v1.html';await page.goto(pathToFileURL(resolve(file)).href);await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();await page.locator('#flow-replay[data-state=playing]').waitFor({state:'attached'});
 await page.evaluate(()=>{const m=document.querySelector('.results-section-menu');m.open=true;[...m.querySelectorAll('button')].find(b=>b.textContent==='Time series').click();document.querySelector('[data-explorer-id=order_queue]').click();});
 const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');const before=await cdp.send('Performance.getMetrics'),loadBefore=loadavg();
 const interactions=await page.evaluate(async()=>{globalThis.interactionProbe.enabled=true;const rows=[];for(let cycle=0;cycle<20;cycle++)for(const label of ['Collapse Simulation','Expand Simulation','Collapse Inspector','Expand Inspector','Collapse Results','Expand Results']){const start=performance.now();document.querySelector('[aria-label="'+label+'"]').click();const handlerMs=performance.now()-start;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));rows.push({label,cycle,handlerMs,afterTwoFramesMs:performance.now()-start});}return rows;});
 await page.waitForTimeout(100);const probe=await page.evaluate(()=>{globalThis.interactionProbe.enabled=false;return globalThis.interactionProbe;}),after=await cdp.send('Performance.getMetrics');
 rows.push({version,file,loadBefore,loadAfter:loadavg(),before,after,interactions,probe});await context.close();
}}finally{await browser.close();await writeFile('artifacts/m10-task05/loaded-host-attempt/interaction-profile.json',JSON.stringify({method:'Separate diagnostic profiling, normal shipping HTML,20 panel cycles. CDP Performance cumulative CPU/layout metrics + bounded Long Task/Long Animation Frame entries during interactions. No forced GC/debugger pause. Not the unprofiled frame/input acceptance matrix.',recordedUtc:new Date().toISOString(),rows},null,2)+'\n');}
console.log(rows.map(r=>({version:r.version,maxInput:Math.max(...r.interactions.map(x=>x.afterTwoFramesMs)),maxHandler:Math.max(...r.interactions.map(x=>x.handlerMs)),longTasks:r.probe.longTasks,longFrames:r.probe.longFrames,load:r.loadAfter})));
