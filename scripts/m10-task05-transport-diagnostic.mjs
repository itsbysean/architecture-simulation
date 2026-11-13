/* global window, document, Worker, performance */
import { webkit } from '@playwright/test';
import { readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { installProbe } from './m10-task05-probe.mjs';
const out='artifacts/m10-task05',rows=[];
const expected=JSON.parse(await readFile(`${out}/review/engine.json`,'utf8')).reports.find(r=>r.name==='repository-v1').runs[0].resultSha256;
const browser=await webkit.launch();
try{
 for(let repeat=0;repeat<6;repeat++)for(const variant of ['task04-normal','current-normal','current-probe']){
  const file=variant==='task04-normal'?'artifacts/m10-task04/review/repository-v1.html':`${out}/review/repository-v1${variant==='current-probe'?'.probe':''}.html`;
  const context=await browser.newContext({offline:true,viewport:{width:1920,height:1200},reducedMotion:'no-preference'}),page=await context.newPage();
  const errors=[],network=[],omitted={errors:0,network:0};const collect=(key,value)=>{const a=key==='errors'?errors:network;if(a.length<200)a.push(value);else omitted[key]++;};page.on('pageerror',e=>collect('errors',e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))collect('network',r.url())});page.on('websocket',s=>collect('network',s.url()));
  await page.addInitScript(installProbe);
  await page.addInitScript(()=>{const events=window.transportDiagnostic=[];const meta=window.transportDiagnosticMeta={omitted:0};const append=r=>{if(events.length<200)events.push(r);else meta.omitted++;};const mark=(direction,m)=>append({direction,type:m.type,sequence:m.sequence,index:m.index??m.chunk?.index,bytes:m.chunk?.data?.byteLength,reason:m.reason,at:performance.now()});const Native=Worker;window.Worker=class extends Native{constructor(...args){super(...args);this.addEventListener('message',e=>mark('Worker→Main',e.data));this.addEventListener('error',e=>append({direction:'Worker error',message:e.message,filename:e.filename,line:e.lineno,at:performance.now()}));}postMessage(m,...args){mark('Main→Worker',m);return super.postMessage(m,...args)}terminate(){append({direction:'Main terminated Worker',at:performance.now()});return super.terminate();}};});
  let row;
  try{
   await page.goto(pathToFileURL(resolve(file)).href);await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();
   await page.waitForFunction(()=>['playing','completed'].includes(document.getElementById('flow-replay')?.dataset.state)||document.getElementById('flow-replay')?.textContent.includes('unavailable'),null,{timeout:15000});
   const state=await page.evaluate(()=>{const c=window.bench?.viewer.controller.visualization;return{run:document.getElementById('run-state').dataset.state,replay:document.getElementById('flow-replay').dataset.state,note:document.getElementById('flow-replay').textContent,receipt:c?.status==='unavailable'?c:c?.status,events:window.transportDiagnostic,transcriptMeta:window.transportDiagnosticMeta};});
   const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Export results',exact:true}).click();const bytes=await readFile(await(await downloaded).path()),resultSha256=createHash('sha256').update(bytes).digest('hex');
   row={variant,repeat,file,htmlSha256:createHash('sha256').update(await readFile(file)).digest('hex'),...state,resultSha256,canonicalPass:resultSha256===expected,displayReady:['playing','completed'].includes(state.replay),errors,network,omitted};
  }catch(error){row={variant,repeat,file,error:error.message,errors,network,omitted,events:await page.evaluate(()=>window.transportDiagnostic).catch(()=>[]),canonicalPass:false,displayReady:false};}
  finally{await context.close();}
  rows.push(row);await writeFile(`${out}/transport-diagnostic.json`,JSON.stringify({method:'Diagnostic only: six alternating repeats of archived Task04 normal, current normal and current test probe; extra bounded Worker command/message/error transcript. No forced GC, debugger, CSP change or modified timeout. Not a primary performance gate.',browser:browser.version(),recordedAtUtc:new Date().toISOString(),rows},null,2)+'\n');console.log(`${variant}/${repeat}: canonical=${row.canonicalPass}, display=${row.displayReady}, reason=${row.receipt?.reason??row.error??'none'}`);
 }
}finally{await browser.close();}
if(rows.some(r=>!r.canonicalPass||!r.displayReady||r.errors.length||r.network.length||r.omitted.errors||r.omitted.network||r.transcriptMeta?.omitted))process.exitCode=1;
