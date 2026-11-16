import assert from 'node:assert/strict';
import { readFile,writeFile,mkdir,cp } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join,resolve } from 'node:path';
import { createHash } from 'node:crypto';
const root=resolve('.'),out=join(root,'artifacts/m9-task07/regression'),installation=JSON.parse(await readFile(join(root,'artifacts/m9-task07/packaging/installation.json'),'utf8')),known=JSON.parse(await readFile(join(root,'docs/verification/m10-task05-checks.json'),'utf8')).engines;
const work=join(installation.externalRoot,'regression');await mkdir(work);const guard=join(installation.externalRoot,'network-denied.mjs');await cp(join(root,'tests/helpers/network-denied.mjs'),guard);const rows=[];const sha=b=>createHash('sha256').update(b).digest('hex');
for(const [label,node]of [['node24',process.execPath],['node26','/tmp/node-v26.13.0-darwin-arm64/bin/node']])for(const name of ['prompt-v1','repository-v1','repository-v2']){
 const input=join(work,`${name}.json`);if(label==='node24')await cp(join(root,`docs/verification/host-approved/${name}.architecture.json`),input);
 const expected=known.find(r=>r.name===name);for(let repeat=0;repeat<2;repeat++){
 const destination=join(work,`${name}.${label}.${repeat}.json`),args=['--import',guard,installation.executable,'run','--input',input,'--output',destination],r=spawnSync(node,args,{cwd:work,env:{...process.env,NODE_PATH:''},encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr||r.stdout);const bytes=await readFile(destination),result=JSON.parse(bytes);assert.equal(sha(bytes),expected.resultSha256);assert.equal(result.modelHash,expected.modelHash);await writeFile(join(out,`${name}.${label}.${repeat}.results.json`),bytes);rows.push({name,node:label,repeat,modelHash:result.modelHash,resultSha256:sha(bytes),exitCode:r.status,pass:true});
 }
}
await writeFile(join(out,'canonical-replay.json'),JSON.stringify({recordedAtUtc:new Date().toISOString(),purpose:'Historical three-model regression only, not new Task07 model approval. Current external installed executable, external copied inputs/output/cwd/network-denial preload, Node built-ins only; no development source or node_modules loaded by CLI.',runtimeSha256:sha(await readFile(installation.executable)),rows,pass:rows.length===12&&rows.every(r=>r.pass)},null,2)+'\n');console.log('Final isolated CLI Node24/26 repeated full canonical comparison:12 PASS');
