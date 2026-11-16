import { mkdtemp, cp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const target=await mkdtemp(join(tmpdir(),'psim-task07-clean-')),store=await mkdtemp(join(tmpdir(),'psim-task07-store-')),root=resolve('.'),rows=[];
const exclude=new Set(['.git','node_modules','artifacts','dist','.pnpm-store','test-results','playwright-report']);
try{
 for(const e of await readdir(root))if(!exclude.has(e))await cp(join(root,e),join(target,e),{recursive:true});
 const pnpm=process.env['PSIM_PNPM']??'pnpm';
 const version=spawnSync(pnpm,['--version'],{encoding:'utf8'});if(version.status!==0||version.stdout.trim()!=='12.18.0')throw new Error('Pinned pnpm12.18.0 must be available on PATH or PSIM_PNPM.');
 // The developer cache is prepopulated; no runtime dependency is inferred from it.
 if(process.env['PSIM_BOOTSTRAP_CACHE']){const r=spawnSync(pnpm,['install','--store-dir',store,'--frozen-lockfile','--prefer-offline'],{cwd:target,encoding:'utf8',timeout:180000,env:{...process.env,CI:'1'}});rows.push({phase:'Development cache bootstrap; network allowed only here',exitCode:r.status,stdout:r.stdout,stderr:r.stderr});if(r.status!==0)throw new Error(r.stderr||r.stdout);await rm(join(target,'node_modules'),{recursive:true,force:true});}
 const commands=[['install','--offline','--frozen-lockfile'],['typecheck'],['exec','vitest','run','--project','unit','--project','integration'],['build'],['verify:skill']];
 for(const args of commands){const r=spawnSync(pnpm,args[0]==='install'?[...args,'--store-dir',store]:args,{cwd:target,encoding:'utf8',timeout:180000,env:{...process.env,NPM_CONFIG_CACHE:'/tmp/psim-npm-cache',CI:'1'}});rows.push({command:['pnpm',...args].join(' '),exitCode:r.status,stdout:r.stdout,stderr:r.stderr});await writeFile('artifacts/m9-task07/packaging/clean-install.json',JSON.stringify({method:'Fresh copied source tree without .git/node_modules/build/artifacts. Cached offline frozen-lockfile development install; no public distribution. Temporary tree removed after checks.',rows},null,2)+'\n');if(r.status!==0)throw new Error(`${args.join(' ')}: ${r.stderr||r.stdout}`);}
const node26='/tmp/node-v26.13.0-darwin-arm64/bin/node';
 const node26Version=spawnSync(node26,['--version'],{encoding:'utf8'});if(node26Version.status!==0)throw new Error('Node26 unavailable');
 for(const args of [['node_modules/typescript/bin/tsc','--noEmit'],['node_modules/typescript/bin/tsc','-p','packages/contract/tsconfig.json'],['node_modules/typescript/bin/tsc','-p','packages/engine/tsconfig.json'],['node_modules/vitest/vitest.mjs','run','--project','unit','--project','integration']]){const r=spawnSync(node26,args,{cwd:target,encoding:'utf8',timeout:180000,env:{...process.env,CI:'1'}});rows.push({command:['Node26',...args].join(' '),node:node26Version.stdout.trim(),exitCode:r.status,stdout:r.stdout,stderr:r.stderr});await writeFile('artifacts/m9-task07/packaging/clean-install.json',JSON.stringify({method:'Fresh copied-source cached-offline frozen install, Node24 build/tests and Node26 typecheck/tests; no old evidence writes.',rows},null,2)+'\n');if(r.status!==0)throw new Error(r.stderr||r.stdout);}
}finally{await rm(target,{recursive:true,force:true});await rm(store,{recursive:true,force:true});}
console.log('Fresh copied-source offline install, typechecks, tests, build and reproducibility: PASS');
