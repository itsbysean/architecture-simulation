import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { canonicalJson, modelHash, type Architecture } from '@architecture-simulation/contract';
import { buildHtml } from '../../packages/builder/src/index';
import { runSimulation } from '../../packages/engine/src/index';
import { clickMore, resultsSection, studioSection, toolbarMenu } from '../helpers/studio';

test.use({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
/** Move through the actual sequential focus order. Never substitute pointer/focus(). */
async function tabTo(page:Page,target:Locator):Promise<void>{
  const webkit=process.platform==='darwin'&&page.context().browser()?.browserType().name()==='webkit';
  // macOS WebKit uses Option+Tab for all controls. Reverse navigation also
  // avoids assuming remote keys can traverse the browser chrome boundary.
  const backward=await target.evaluate(n=>{const a=document.activeElement;return Boolean(a&&!a.contains(n)&&(a.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_PRECEDING));});
  const forward=webkit?'Alt+Tab':'Tab',reverse=webkit?'Alt+Shift+Tab':'Shift+Tab';
  for(const key of backward?[reverse,forward]:[forward,reverse])
    for(let i=0;i<180;i++){if(await target.evaluate(n=>document.activeElement===n))return;await page.keyboard.press(key);}
  throw new Error(`Target not reachable by Tab: ${await target.evaluate(n=>n.outerHTML.slice(0,200))}`);
}
async function activate(page:Page,target:Locator):Promise<void>{await tabTo(page,target);await page.keyboard.press('Enter');}
async function typeNumber(page:Page,target:Locator,text:string):Promise<void>{await tabTo(page,target);await page.keyboard.press('ControlOrMeta+A');await page.keyboard.type(text);}
const model=():Architecture=>JSON.parse(readFileSync('docs/verification/host-approved/repository-v2.architecture.json','utf8')) as Architecture;

test('keyboard-only Studio journey reaches graph, Inspector, playback, Results, resize and native exports',async({page},info)=>{
  test.setTimeout(60000);const m=model(),file=info.outputPath('keyboard.html');writeFileSync(file,buildHtml(canonicalJson(m)));await page.goto(pathToFileURL(file).href);await page.locator('#run-state[data-state=ready]').waitFor();
  const zoom = page.getByRole('status',{name:'Canvas zoom',exact:true});
  await expect(zoom).toHaveText(/^\d+(\.\d+)?%$/);
  expect(parseFloat(await zoom.innerText())).toBeLessThanOrEqual(100);
  await expect(page.locator('#studio-inspector')).toBeHidden();
  await expect(page.locator('#studio-results')).toBeHidden();
  await activate(page,page.locator('#run'));await expect(page.locator('#flow-replay')).toHaveAttribute('data-state','playing');
  await activate(page,page.locator('#playback-action'));await expect(page.locator('#flow-replay')).toHaveAttribute('data-state','paused');const cursor=await page.locator('#flow-replay').getAttribute('data-presentation-ms');
  await tabTo(page,page.locator('#playback-speed'));await page.keyboard.press('8');await page.keyboard.press('Tab');await expect(page.locator('#playback-speed')).toHaveValue('8');await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms',cursor!);
  await activate(page,page.locator('.graph-node[tabindex="0"]'));await page.keyboard.press('ArrowRight');const selected=await page.locator('.graph-node[aria-pressed=true]').getAttribute('data-component-id');await expect(page.locator('#component-select')).toHaveValue(selected!);
  await activate(page,page.locator('.edge-hit[tabindex="0"]'));await expect(page.locator('.inspector-semantics')).toBeVisible();
  const resizer=page.getByRole('separator',{name:'Resize Inspector',exact:true});await tabTo(page,resizer);const old=await resizer.getAttribute('aria-valuenow');await page.keyboard.press('Home');expect(await resizer.getAttribute('aria-valuenow')).not.toBe(old);await page.keyboard.press('End');
  await activate(page,page.getByRole('button',{name:'Collapse Inspector',exact:true}));await expect(page.locator('#studio-inspector')).toBeHidden();await expect(page.getByRole('button',{name:'Expand Inspector',exact:true})).toBeFocused();await page.keyboard.press('Enter');
  await activate(page,page.locator('#playback-action'));await expect(page.locator('#flow-replay')).toHaveAttribute('data-state','playing');await activate(page,page.locator('#show-results'));await expect(page.locator('#flow-replay')).toHaveAttribute('data-state','completed');
  await tabTo(page,page.locator('#result-http'));await page.keyboard.press('ArrowRight');await expect(page.locator('#result-e2e')).toBeChecked();await expect(page.locator('.result-kpis [data-metric="Success p95"] dd')).toHaveText('1273 ms');
  await activate(page,page.locator('.results-section-menu > summary'));await activate(page,page.getByRole('button',{name:'Time series',exact:true}));await expect(page.locator('.results-panel .compact-chart svg')).toBeVisible();
  await activate(page,page.locator('.toolbar-menu:has(#reset) > summary'));await tabTo(page,page.locator('#playback-motion'));await page.keyboard.press('Escape');await expect(page.locator('.toolbar-menu:has(#reset) > summary')).toBeFocused();
  const downloaded=page.waitForEvent('download');await activate(page,page.locator('.results-header-controls button').filter({hasText:'Export results'}));expect(readFileSync((await(await downloaded).path())!,'utf8')).toBe(canonicalJson(runSimulation(m)));
  await activate(page,page.locator('.toolbar-menu:has(#export-model) > summary'));const exported=page.waitForEvent('download');await activate(page,page.locator('#export-model'));expect(readFileSync((await(await exported).path())!,'utf8')).toBe(canonicalJson(m));
});

test('keyboard edits validate, invalidate approval, export draft and restore the embedded model',async({page},info)=>{
 test.setTimeout(60000);const m=model(),file=info.outputPath('edit.html');writeFileSync(file,buildHtml(canonicalJson(m)));await page.goto(pathToFileURL(file).href);await page.locator('#run-state[data-state=ready]').waitFor();
 await activate(page,page.getByRole('navigation',{name:'Simulation',exact:true}).getByRole('button',{name:'Configuration',exact:true}));
 const form=page.getByRole('form',{name:'Simulation parameters'});await typeNumber(page,form.getByLabel('Traffic duration (ms)',{exact:true}),'0');await activate(page,form.getByRole('button',{name:'Apply changes',exact:true}));await expect(form.getByLabel('Traffic duration (ms)',{exact:true})).toBeFocused();await expect(form.getByLabel('Traffic duration (ms)',{exact:true})).toHaveAttribute('aria-invalid','true');
 await typeNumber(page,form.getByLabel('Traffic duration (ms)',{exact:true}),'1200');await activate(page,form.getByRole('button',{name:'Apply changes',exact:true}));await expect(page.locator('.approval-badge')).toContainText('UNREVIEWED');
 await activate(page,page.locator('.toolbar-menu:has(#export-model) > summary'));const exported=page.waitForEvent('download');await activate(page,page.locator('#export-model'));const draft=JSON.parse(readFileSync((await(await exported).path())!,'utf8')) as Architecture;expect(draft.simulation.durationMs).toBe(1200);expect(modelHash(draft)).not.toBe(modelHash(m));expect(draft.review.status).toBe('draft');
 await activate(page,page.locator('.toolbar-menu:has(#reset) > summary'));await activate(page,page.getByRole('button',{name:'Restore Original Model',exact:true}));await expect(page.locator('.approval-badge')).toContainText('Approved');
 // File selection itself is provided by Playwright; its native input is reached/activated by keyboard.
 await activate(page,page.locator('.toolbar-menu:has(#reset) > summary'));await tabTo(page,page.locator('#import-model'));const chooser=page.waitForEvent('filechooser');await page.keyboard.press('Enter');await(await chooser).setFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"__proto__":{}}')});await expect(page.locator('.notice')).toContainText('Import rejected');await expect(page.locator('#run')).toBeEnabled();
});

test('untrusted strings remain text in new Inspector, chart and evidence paths under offline CSP',async({page,context},info)=>{
 const m=model(),attack='<img src="https://attacker.invalid/x" onerror="globalThis.pwned=1"><script>globalThis.pwned=1</script>';m.review={status:'draft',approvedAt:null,approvedModelHash:null};m.title=attack;m.components.forEach(c=>{c.label=attack;});m.assumptions[0]!.text=attack;m.assumptions[0]!.impact=attack;m.limitations=[attack];m.sources.push({id:'untrusted',kind:'user-statement',statement:attack});const text=canonicalJson(m),file=info.outputPath('untrusted.html');writeFileSync(file,buildHtml(text));const requests:string[]=[],errors:string[]=[];page.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))requests.push(r.url())});page.on('websocket',s=>requests.push(s.url()));page.on('pageerror',e=>errors.push(e.message));await context.setOffline(true);await page.goto(pathToFileURL(file).href);await page.locator('#run-state[data-state=ready]').waitFor();
 await page.locator('#run').click();await expect(page.locator('#show-results')).toBeEnabled();await page.locator('#show-results').click();await page.locator('[data-explorer-id=order_queue]').click();await expect(page.locator('.inspector-component')).toContainText(attack);
 await page.locator('.inspector-panel > details').filter({has:page.getByText('Sources and assumptions',{exact:true})}).locator(':scope > summary').click();await expect(page.locator('.inspector-panel')).toContainText(attack);await studioSection(page,'Assumptions');await resultsSection(page,'Brokers & partitions');await page.locator('.results-panel details').filter({has:page.getByText('Chart sample values',{exact:true})}).first().locator('summary').click();
 expect(await page.evaluate(()=>Object.hasOwn(globalThis,'pwned'))).toBe(false);await expect(page.locator('#app img,#app script,#app iframe')).toHaveCount(0);expect(requests).toEqual([]);expect(errors).toEqual([]);
 // The axe scan crashes the Firefox page on this screen. Chromium and WebKit run the scan.
 if(info.project.name!=='firefox')expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 else info.annotations.push({type:'audit-limit',description:'The full axe audit crashes the Firefox page on this screen.'});
 await clickMore(page,'#reset');await toolbarMenu(page,'Export');const exported=page.waitForEvent('download');await page.locator('#export-model').click();expect(readFileSync((await(await exported).path())!,'utf8')).toBe(text);
});

test('guided run explains queue rejection, opens the inspector and clears stale results before a rate edit', async ({page}, info) => {
  const file = info.outputPath('guided.html');
  writeFileSync(file, buildHtml(canonicalJson(model())));
  await page.goto(pathToFileURL(file).href);
  const rate = page.getByRole('slider', {name: 'Traffic'});
  await expect(rate).toHaveValue('200');
  await expect(page.locator('#playback-action')).toBeHidden();
  await page.locator('#run').click();
  await expect(page.locator('#flow-replay')).toHaveAttribute('data-state', 'playing');
  await expect(page.locator('#run-state')).toBeHidden();
  await expect(rate).toBeDisabled();
  await expect(page.locator('.run-outcome')).toContainText('180 succeeded · 19 failed');
  await expect(page.locator('.run-signal')).toContainText('19 rejected publishes');
  await expect(page.locator('.graph-node[data-signal]')).toHaveAttribute('data-component-id', 'order_queue');
  await page.locator('.run-signal').click();
  await expect(page.locator('#studio-inspector')).toBeVisible();
  await expect(page.locator('#component-select')).toHaveValue('order_queue');
  await page.locator('#reset-run').click();
  await expect(page.locator('.run-signal')).toBeHidden();
  await expect(page.locator('.graph-node[data-signal]')).toHaveCount(0);
  await expect(rate).toBeFocused();
  await rate.press('Home');
  await expect(rate).toHaveValue('0');
  await expect(page.locator('.approval-badge')).toContainText('UNREVIEWED');
  await rate.press('ArrowRight');
  await expect(rate).toHaveValue('1');
  await page.locator('#run').click();
  await expect(page.locator('.run-outcome')).toContainText('0 failed');
  await expect(page.locator('.run-signal')).toBeHidden();
});
