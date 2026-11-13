import {chromium,firefox,webkit} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {writeFile,mkdir} from 'node:fs/promises';
const root=process.cwd();
await mkdir(root+'/artifacts/m10-task01/screenshots',{recursive:true});
const results=[];
for(const [name,type] of Object.entries({chromium,firefox,webkit})){
 const browser=await type.launch(); const context=await browser.newContext({offline:true});
 for(const [label,width,height] of [['reference',1280,720],['desktop',1440,900],['mobile',390,844],['narrow',320,720]]){
  const page=await context.newPage();await page.setViewportSize({width,height});const errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))external.push(r.url())});
  await page.goto('file://'+root+'/docs/m10/prototype/studio.html'); await page.locator('h1').waitFor();
  const layout=await page.evaluate(()=>{
   const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
   return {documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,documentHeight:document.documentElement.scrollHeight,viewportHeight:innerHeight,canvas:box('.canvas'),left:box('.left'),inspector:box('.inspector'),results:box('.results'),toolbar:box('.top'),scriptCount:document.scripts.length,inlineStyleAttrs:document.querySelectorAll('[style]').length,liveParticleCount:document.querySelectorAll('.flow-particle').length,svgUseCount:document.querySelectorAll('use').length};
  });
  const violations=(await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}));
  await page.locator('.skip').focus(); await page.keyboard.press('Enter'); const skipFocused=await page.locator('h1').evaluate(el=>el===document.activeElement);
  await page.locator('summary').focus();await page.keyboard.press('Space');const detailsOpens=await page.locator('details').getAttribute('open')!==null;await page.keyboard.press('Space');
  await page.evaluate(()=>{document.activeElement?.blur();for(const s of ['.left','.inspector','.drawing','.results'])document.querySelector(s).scrollTo(0,0);window.scrollTo(0,0)});
  if(name!=='webkit') await page.screenshot({path:root+`/artifacts/m10-task01/screenshots/${name}-${label}.png`,fullPage:true});
  results.push({browser:name,version:browser.version(),label,width,height,errors,external,violations,skipFocused,detailsOpens,layout}); await page.close();
 }
 await context.close();await browser.close();
}
await writeFile(root+'/artifacts/m10-task01/browser-checks.json',JSON.stringify({scope:'Static design preview only; no production runtime or simulation E2E',results},null,2)+'\n');
console.log(JSON.stringify(results.map(r=>({browser:r.browser,label:r.label,errors:r.errors.length,external:r.external.length,violations:r.violations.length,skipKeyboardActivation:r.skipFocused,detailsKeyboard:r.detailsOpens,documentWidth:r.layout.documentWidth,documentHeight:r.layout.documentHeight})),null,2));
if(results.some(r=>r.errors.length||r.external.length||r.violations.length||!r.skipFocused||!r.detailsOpens||r.layout.documentWidth>r.width))process.exitCode=1;
