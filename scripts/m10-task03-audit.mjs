import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import ts from 'typescript';
const out='artifacts/m10-task03';const read=path=>readFile(path,'utf8');const json=async path=>JSON.parse(await read(path));const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const baseline=await json(`${out}/baseline.json`);const preservation=[];
for(const [path,hash] of Object.entries(baseline.files)){const bytes=await readFile(path);preservation.push({path,sha256:sha(bytes),pass:sha(bytes)===hash})}
const historical=[];for(const row of baseline.historical){const bytes=await readFile(row.path);historical.push({path:row.path,sha256:sha(bytes),pass:sha(bytes)===row.sha256})}
const approved=historical.filter(r=>/^artifacts\/host-acceptance\/published\/(prompt\/v0001|repository\/v000[12])\/(architecture.json|simulation.html)$/.test(r.path));
const assets=text=>JSON.parse(text.split('export default ')[1].trim().slice(0,-1));
function assetSizes(value){
 const syntax=ts.createSourceFile('assets.js',value.js,ts.ScriptTarget.Latest,false,ts.ScriptKind.JS);let worker='';
 const visit=node=>{if((ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))&&node.text.includes('VISUALIZATION_START')&&node.text.includes('onmessage')&&node.text.length>worker.length)worker=node.text;ts.forEachChild(node,visit)};visit(syntax);
 if(!worker)throw new Error('Missing embedded Worker');return{viewerIncludingWorkerBytes:Buffer.byteLength(value.js),embeddedWorkerDecodedBytes:Buffer.byteLength(worker),workerSha256:sha(worker),cssBytes:Buffer.byteLength(value.css)};
}
const oldAssets=assets(execFileSync('git',['show',`${baseline.commit}:packages/builder/src/generated/assets.ts`],{encoding:'utf8',maxBuffer:10*1024*1024}));
const currentAssets=assets(await read('packages/builder/src/generated/assets.ts'));const before=assetSizes(oldAssets),after=assetSizes(currentAssets);
const manifest=await json(`${out}/review/manifest.json`);
const htmlIntegrity=[];
for(const model of manifest.models){
 const text=await read(`${out}/review/${model.name}.html`);const input=await read(model.input);
 const payload=/<script id="psim-model"[^>]*>([A-Za-z0-9+/=]*)<\/script>/.exec(text)?.[1];
 const script=/<script>([\s\S]*?)<\/script>/.exec(text)?.[1];const style=/<style>([\s\S]*?)<\/style>/.exec(text)?.[1];
 htmlIntegrity.push({name:model.name,sha256:sha(text),bytes:Buffer.byteLength(text),pass:sha(text)===model.sha256&&Buffer.byteLength(text)===model.bytes&&script===currentAssets.js&&style===currentAssets.css&&payload!==undefined&&Buffer.from(payload,'base64').toString('utf8')===input});
}
const mjs=await readFile('skills/architecture-simulation/scripts/psim.mjs');
const sizes={before:{htmlBytes:baseline.sizes.htmlBytes,mjsBytes:baseline.sizes.mjsBytes,...before},after:{htmlBytes:manifest.comparison.bytes,mjsBytes:mjs.length,mjsSha256:sha(mjs),...after},htmlDeltaBytes:manifest.comparison.bytes-baseline.sizes.htmlBytes,mjsDeltaBytes:mjs.length-baseline.sizes.mjsBytes,workerIdentical:before.workerSha256===after.workerSha256,pass:manifest.models.every(m=>m.bytes<=5242880)&&manifest.comparison.bytes<=5242880&&mjs.length<=5242880&&before.workerSha256===after.workerSha256};
const metrics=await json(`${out}/browser-metrics.json`);const previous=await json('docs/verification/m9-task04-checks.json');
const canonical=metrics.reports.filter(r=>r.name!=='dense').map(r=>{const expected=previous.models.find(m=>m.name===r.name);return{browser:r.browser,name:r.name,modelResultSha256:r.lifecycle.final.resultHash,visualizationSha256:r.lifecycle.final.dataHash,presentationDurationMs:r.lifecycle.final.duration,pass:r.lifecycle.final.resultHash===expected.resultSha256&&r.lifecycle.final.dataHash===expected.visualizationSha256}});
const screenshots=[];for(const file of await readdir(`${out}/screenshots`)){const path=`${out}/screenshots/${file}`;const bytes=await readFile(path);screenshots.push({path,bytes:bytes.length,sha256:sha(bytes)})}
const token=await json('docs/m10/tokens.json');const css=await read('packages/viewer/src/style.css');const tokensApplied=Object.entries(token.colors).every(([key,value])=>css.includes(`--psim-${key}: ${value};`));
const docs=['README.md','HANDOVER.md','docs/PROGRESS.md','docs/m10/TASK03.md','docs/verification/M10-TASK03.md'];const links=[];
for(const path of docs)for(const match of (await read(path)).matchAll(/\]\(([^)]+)\)/g)){const href=match[1];if(/^(https?:|#)/.test(href))continue;const target=resolve(dirname(path),href.split('#')[0]);links.push({path,href,pass:await stat(target).then(()=>true,()=>false)})}
const logs={};for(const [key,file,pattern] of [['unit24','unit-node24.log','424 passed'],['unit26','unit-node26.log','424 passed'],['browser','browser-e2e.log','141 passed'],['lint','lint.log','--check'],['typecheck','typecheck.log','tsc --noEmit'],['skill','skill.log','byte-identical']]){const text=await read(`${out}/${file}`);logs[key]={file:`${out}/${file}`,pass:text.includes(pattern)&&!text.includes('Command failed')&&!/\n\s*\d+ failed/.test(text)}}
const unchangedPaths=['packages/engine','packages/contract','packages/cli','packages/builder/src/index.ts','packages/viewer/src/controller.ts','packages/viewer/src/worker.ts','packages/viewer/src/protocol.ts','packages/viewer/src/visualization-collector.ts','packages/viewer/src/visualization-transport.ts','packages/viewer/src/flow-timeline.ts','packages/viewer/src/particle-renderer.ts','packages/viewer/src/replay-state.ts','packages/viewer/src/results-view.ts','packages/viewer/src/forms.ts','packages/viewer/src/model.ts','docs/m9','docs/contracts','docs/m10/DESIGN.md','docs/m10/PLAN.md','docs/m10/reference','docs/m10/tokens.json','docs/m10/icons.svg'];
const unchanged=execFileSync('git',['diff','--name-only',baseline.commit,'--',...unchangedPaths],{encoding:'utf8'}).trim()==='';
const visual=await json(`${out}/visual-browser.json`);const resize=await json(`${out}/resize-final.json`);
const result={visual:{cases:visual.reports.length,pass:visual.reports.length===24&&visual.reports.every(r=>r.pass)},resize:{pass:resize.reports.length===3&&resize.reports.every(r=>r.errors.length===0&&r.probe.errors.length===0),reports:resize.reports.map(r=>({browser:r.browser,calls:r.probe.calls,errors:r.errors,windowErrors:r.probe.errors}))},htmlIntegrity:{files:htmlIntegrity,pass:htmlIntegrity.every(r=>r.pass)},baselineCommit:baseline.commit,scope:'M10-Task03 only',accessibility:{fullAllKindsAxe:['chromium','webkit'],firefoxAllKindsFullAxe:'unverified: post-interaction tool/page crash; negative diagnostic retained',nativeKeyboardAndComputedSvgContrast:['chromium','firefox','webkit'],finalMvpAcceptance:false},preservation:{count:preservation.length,pass:preservation.every(r=>r.pass),files:preservation},historical:{count:historical.length,pass:historical.every(r=>r.pass),files:historical},approvedOutputs:{count:approved.length,pass:approved.length===6&&approved.every(r=>r.pass),files:approved},sizes,canonical:{cases:canonical,pass:canonical.length===9&&canonical.every(r=>r.pass)},metrics:{scope:metrics.scope,runs:metrics.reports.length,pass:metrics.reports.length===12&&metrics.reports.every(r=>r.pass)},tokensApplied,unchanged:{paths:unchangedPaths,pass:unchanged},links:{count:links.length,pass:links.every(r=>r.pass),rows:links},screenshots,logs,reviewHtml:manifest.models};
result.pass=result.visual.pass&&result.resize.pass&&result.htmlIntegrity.pass&&result.preservation.pass&&result.historical.pass&&result.approvedOutputs.pass&&sizes.pass&&result.canonical.pass&&result.metrics.pass&&tokensApplied&&unchanged&&result.links.pass&&Object.values(logs).every(r=>r.pass);
await writeFile('docs/verification/m10-task03-checks.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({pass:result.pass,protectedFiles:preservation.length,historicalFiles:historical.length,approved:approved.length,sizes,canonical:result.canonical.pass,metrics:result.metrics.pass,links:links.length,missing:links.filter(r=>!r.pass),logs},null,2));if(!result.pass)process.exitCode=1;
