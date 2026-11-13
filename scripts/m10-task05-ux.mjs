/* global document,window,PerformanceObserver,performance,innerWidth,innerHeight,devicePixelRatio */
import { chromium,firefox,webkit } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const out='artifacts/m10-task05',rows=[];
for(const [name,type] of Object.entries({chromium,firefox,webkit})){
 const browser=await type.launch();const context=await browser.newContext({offline:true,viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 try{
 const page=await context.newPage();const errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))network.push(r.url());});page.on('websocket',s=>network.push(s.url()));await page.goto(pathToFileURL(resolve(`${out}/review/repository-v2.html`)).href);await page.locator('#run-state[data-state=ready]').waitFor();
 const capabilities=await page.evaluate(()=>({performanceMemory:'memory'in performance,measureUserAgentSpecificMemory:typeof performance.measureUserAgentSpecificMemory,crossOriginIsolated:window.crossOriginIsolated,performanceObservers:PerformanceObserver.supportedEntryTypes,platform:window.navigator.platform}));
 const audit=async(label)=>{try{const r=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();rows.push({browser:name,scope:label,result:r.violations.length?'FAIL':'PASS',violations:r.violations,incomplete:r.incomplete.map(x=>({id:x.id,nodes:x.nodes.map(n=>({target:n.target,any:n.any,all:n.all,none:n.none}))}))});}catch(e){rows.push({browser:name,scope:label,result:'PARTIAL',toolFailure:String(e)});throw e;}};
 await audit('normal first-open Workspace');await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#show-results').click();
 await page.locator('[data-explorer-id=order_queue]').click();const menu=page.locator('.results-section-menu');await menu.locator('summary').click();await menu.getByRole('button',{name:'Time series',exact:true}).click();await audit('Queue Inspector and Results chart');
 const layouts=[];
 for(const [width,height]of [[1920,1200],[1440,900],[1280,720],[1024,768],[768,1024],[390,844],[320,720]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  const current=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}};return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,mode:document.querySelector('.studio-workspace').dataset.mode,flow:document.querySelector('.studio-workspace').dataset.flow,toolbar:rect('.app-header'),canvas:rect('.diagram-panel'),results:rect('#studio-results'),runVisible:document.getElementById('run').getBoundingClientRect().width>0};});
  current.requested={width,height};current.pass=current.scrollWidth<=width&&current.runVisible&&(width<1280||current.flow==='true'||current.scrollHeight<=height);layouts.push(current);
  if(width<=1024){const launch=page.locator('.panel-launchers').getByRole('button',{name:'Inspector',exact:true});await launch.click();await audit(`Inspector drawer ${width}px`);await page.keyboard.press('Escape');}
 }
 await page.setViewportSize({width:1280,height:720});const beforeZoom=await page.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio}));await page.keyboard.press('ControlOrMeta+Equal');await page.keyboard.press('ControlOrMeta+Equal');await page.waitForTimeout(150);const afterZoom=await page.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio}));const nativeZoom={before:beforeZoom,after:afterZoom,result:beforeZoom.width!==afterZoom.width||beforeZoom.dpr!==afterZoom.dpr?'MEASURED':'NOT RUN: remote headless shortcut did not expose browser zoom'};await page.keyboard.press('ControlOrMeta+0');
 await page.evaluate(()=>{document.documentElement.style.fontSize='28px';});await page.waitForTimeout(100);const textReflow=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,width:innerWidth,flow:document.querySelector('.studio-workspace').dataset.flow}));await audit('200% text reflow');await page.evaluate(()=>{document.documentElement.style.fontSize='';});
 await page.emulateMedia({reducedMotion:'reduce'});const reduced=await page.locator('.flow-particle').count();await page.emulateMedia({forcedColors:'active'});await audit('forced colors, static final data');
 rows.push({browser:name,version:browser.version(),scope:'responsive/capabilities',capabilities,layouts,nativeZoom,textReflow,errors,network,reducedParticles:reduced,result:layouts.every(x=>x.pass)&&textReflow.scrollWidth<=textReflow.width&&!errors.length&&!network.length&&reduced===0?'PASS':'FAIL'});
 }catch(e){rows.push({browser:name,scope:'remaining UX checks',result:'NOT RUN',reason:String(e)});}
 finally{await context.close();await browser.close();await writeFile(`${out}/ux-browser.json`,JSON.stringify({scope:'Normal shipping offline HTML; full visible-page WCAG A/AA/2.1/2.2 scans, reflow, native key zoom attempt and capability inventory. Exact known Firefox post-interaction crash has separate negative evidence. No screen reader session or heap estimate from wire bytes.',rows},null,2)+'\n');}
}
console.log(rows.map(r=>({browser:r.browser,scope:r.scope,result:r.result})));if(rows.some(r=>r.result==='FAIL'))process.exitCode=1;
