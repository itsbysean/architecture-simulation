import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Architecture } from '@architecture-simulation/contract';
import { canonicalJson } from '@architecture-simulation/contract';
import { buildHtml } from '../../packages/builder/src/index';
import { runSimulation } from '../../packages/engine/src/index';
import { single, fixture } from '../helpers/visualization';
import { componentPicker, inspectorSection, resultsSection, toolbarMenu, clickMore } from '../helpers/studio';
test.use({ viewport: { width:1280,height:720 }, reducedMotion:'no-preference' });
const load = async(page:import('@playwright/test').Page,model:Architecture):Promise<void>=>{await page.goto('/');await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#import-model').setInputFiles({name:'m.json',mimeType:'application/json',buffer:Buffer.from(canonicalJson(model))});await page.locator('#run-state[data-state=ready]').waitFor();};
for(const name of ['prompt-v1','repository-v1','repository-v2'])test(`offline ${name} shows exact KPI scopes and preserves replay across result sections`,async({page,context},info)=>{
  const model=JSON.parse(readFileSync(`docs/verification/host-approved/${name}.architecture.json`,'utf8')) as Architecture;const result=runSimulation(model);const file=info.outputPath('studio.html');writeFileSync(file,buildHtml(canonicalJson(model)));const errors:string[]=[],network:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});await context.setOffline(true);await page.goto(pathToFileURL(file).href);await page.locator('#run-state[data-state=ready]').waitFor();
  const sent=await page.evaluate(()=>{const calls:string[]=[];(globalThis as typeof globalThis&{studioCommands:string[]}).studioCommands=calls;const post=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m:unknown,...args:unknown[]){calls.push((m as{type:string}).type);Reflect.apply(post,this,[m,...args]);};return calls.length;});expect(sent).toBe(0);
  await page.locator('#run').click();await expect(page.locator('#show-results')).toBeEnabled();await page.locator('#show-results').click();
  const kpi=(label:string)=>page.locator(`.result-kpis [data-metric="${label}"] dd`);
  for(const [scope,label]of [['http','HTTP'],['e2e','End to end']]as const){await page.getByRole('radio',{name:label,exact:true}).check();await expect(kpi('Offered')).toHaveText(String(result[scope].offered));await expect(kpi('Succeeded')).toHaveText(String(result[scope].succeeded));await expect(kpi('Failed')).toHaveText(String(result[scope].failed));await expect(kpi('Unfinished')).toHaveText(String(result[scope].unfinished));await expect(kpi('Success p95')).toHaveText(`${result[scope].successLatency.p95Us!/1000} ms`);}
  if(name==='repository-v2'){await expect(kpi('Failure rate')).toHaveText('9.548%');await expect(kpi('Success p95')).toHaveText('1273 ms');await page.getByRole('radio',{name:'HTTP',exact:true}).check();await expect(kpi('Success p95')).toHaveText('3 ms');}
  // First priority counts are actually within the default scroll viewport.
  const bounds=await page.locator('#studio-results-content').boundingBox();for(const label of ['Offered','Succeeded','Failed','Unfinished']){const box=(await kpi(label).boundingBox())!;expect(box.y).toBeGreaterThanOrEqual(bounds!.y);expect(box.y+box.height).toBeLessThanOrEqual(bounds!.y+bounds!.height);}
  const position=await page.locator('#flow-replay').getAttribute('data-presentation-ms');
  for(const section of ['Time series','Components','Brokers & partitions','Consumer replica occupancy','Message copies','Signals to inspect','Overview']){await resultsSection(page,section);await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms',position!);}
  const commands=await page.evaluate(()=>(globalThis as typeof globalThis&{studioCommands:string[]}).studioCommands);expect(commands.filter(x=>x==='RUN')).toHaveLength(1);expect(network).toEqual([]);expect(errors).toEqual([]);
});

test('configuration revision refreshes real capacity, preserves pending input on Escape and keeps edge selection on Discard',async({page})=>{
  const model=fixture('async-fixed');await load(page,model);await componentPicker(page);await page.locator('#component-select').selectOption('events');await inspectorSection(page);await page.getByRole('form',{name:'Component parameters'}).getByLabel('Max queued messages',{exact:true}).fill('7');await page.getByRole('form',{name:'Component parameters'}).getByRole('button',{name:'Apply changes',exact:true}).click();
  await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#show-results').click();await expect(page.locator('.inspector-primary strong')).toHaveText('0 / 7');await expect(page.locator('.graph-card[data-card-id=events] .node-metric-value')).toHaveText('0 / 7');
  await clickMore(page,'#reset');await componentPicker(page);await page.locator('#component-select').selectOption('api');await inspectorSection(page);const field=page.getByRole('form',{name:'Component parameters'}).getByLabel('Instances',{exact:true});await field.fill('7');await page.locator('.diagram-scroll').focus();await page.keyboard.press('Escape');await expect(field).toHaveValue('7');await expect(page.locator('#run')).toBeDisabled();await page.getByRole('form',{name:'Component parameters'}).getByRole('button',{name:'Discard changes',exact:true}).click();
  const edge=page.locator('.edge-hit').first();await edge.focus();await page.keyboard.press('Enter');const id=await edge.getAttribute('data-edge-id');await inspectorSection(page);await page.getByRole('form',{name:'Component parameters'}).getByRole('button',{name:'Discard changes',exact:true}).click();await expect(edge).toHaveAttribute('aria-pressed','true');await expect(page.locator('.inspector-semantics')).toContainText(id!);
  await page.locator('#run').click(); await page.locator('#show-results:not([disabled])').waitFor(); await page.locator('#show-results').click(); await componentPicker(page); await page.locator('#component-select').selectOption('worker'); await inspectorSection(page,'Detailed counters and sampled events'); await page.locator('#replay-edge').selectOption('subscription:order_subscription'); await expect(page.locator('#component-select')).toHaveValue('events'); await inspectorSection(page); await expect(page.getByRole('form',{name:'Component parameters'}).getByLabel('Max queued messages',{exact:true})).toHaveValue('7');
});

test('all kinds expose correct saved vs final overview and real histories without replica history fabrication',async({page})=>{
  await load(page,fixture('all-kinds'));await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#show-results').click();
  for(const c of fixture('all-kinds').components){await page.locator(`button[data-explorer-id="${c.id}"]`).click();await expect(page.locator('.inspector-component')).toContainText(c.label);await expect(page.locator('.inspector-asof')).toContainText('Final state');await expect(page.locator('.inspector-primary strong')).not.toHaveText('—');}
  const stream=fixture('all-kinds').components.find(c=>c.kind==='event-stream')!;await page.locator(`button[data-explorer-id="${stream.id}"]`).click();await expect(page.locator('.inspector-overview')).toContainText('replication, commits and rebalancing are not modeled');await expect(page.locator('.compact-chart').first().locator('figcaption')).toContainText('Full calculated run');
  await resultsSection(page,'Consumer replica occupancy');await expect(page.getByText('Exact current replica history is unavailable',{exact:false})).toBeVisible();
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});

test('HTTP success remains separate from asynchronous E2E failure and unfinished work',async({page})=>{
  const model=single('async-fixed');const resource=model.components.find(c=>c.id==='documents')!;Object.assign(resource,{kind:'external-service'});Object.assign(resource.config,{failureProbability:1});model.flows[1]!.steps[0]!.kind='call';await load(page,model);await page.locator('#run').click();await page.locator('#show-results:not([disabled])').waitFor();await page.locator('#show-results').click();
  await expect(page.locator('.result-kpis [data-metric=Succeeded] dd')).toHaveText('1');await page.getByRole('radio',{name:'End to end',exact:true}).check();await expect(page.locator('.result-kpis [data-metric=Succeeded] dd')).toHaveText('0');await expect(page.locator('.result-kpis [data-metric=Failed] dd')).toHaveText('1');
  await resultsSection(page,'Message copies');await expect(page.locator('[data-metric="Failed copies"] dd')).toHaveText('1');
  await clickMore(page,'#reset');model.simulation.drainMs=0;await page.locator('#import-model').setInputFiles({name:'cutoff.json',mimeType:'application/json',buffer:Buffer.from(canonicalJson(model))});await page.locator('#run-state[data-state=ready]').waitFor();await page.locator('#run').click();await expect(page.locator('#export-results')).toBeEnabled();await resultsSection(page,'Overview');await expect(page.locator('.result-kpis [data-metric=Unfinished] dd')).toHaveText('1');
});

test('contextual controls, menu Escape/outside focus and current chart cursor keep one lifecycle',async({page})=>{
  await load(page,fixture('async-fixed'));await page.locator('#playback-speed').selectOption('0.5');await page.locator('#run').click();await expect(page.locator('#playback-action')).toHaveAttribute('data-action','pause');await page.locator('#playback-action').focus();await page.keyboard.press('Space');await expect(page.locator('#playback-action')).toHaveAccessibleName('Resume playback');
  const frame=await page.locator('#flow-replay').getAttribute('data-presentation-ms');await resultsSection(page,'Time series');const path=await page.locator('.results-panel .chart-line').first().getAttribute('d');await page.locator('#playback-speed').selectOption('8');await expect(page.locator('#flow-replay')).toHaveAttribute('data-presentation-ms',frame!);expect(await page.locator('.results-panel .chart-line').first().getAttribute('d')).toBe(path);
  await toolbarMenu(page,'More');await page.locator('#playback-motion').focus();await page.keyboard.press('Escape');await expect(page.locator('.toolbar-menu[open]')).toHaveCount(0);await expect(page.locator('.toolbar-menu').filter({has:page.getByText('More',{exact:true})}).locator(':scope > summary')).toBeFocused();
  await toolbarMenu(page,'More');await page.locator('#playback-motion').focus();const box=(await page.locator('.diagram-scroll').boundingBox())!;await page.mouse.click(box.x+10,box.y+10);await expect(page.locator('.toolbar-menu[open]')).toHaveCount(0);expect(await page.evaluate(()=>(()=>{const active=document.activeElement,closed=active?.closest('details:not([open])');return Boolean(closed&&active!==closed.querySelector(':scope > summary'));})())).toBe(false);
  await page.locator('#show-results').click();await expect(page.locator('#playback-action')).toHaveAccessibleName('Replay');await clickMore(page,'#reset-playback');await expect(page.locator('#playback-action')).toHaveAccessibleName('Play');
});

test('Results section popup stays inside desktop and narrow viewports', async ({page})=>{
 await load(page,fixture('http-fixed')); await page.locator('#run').click(); await expect(page.locator('#export-results')).toBeEnabled();
 await page.getByRole('button',{name:'Expand Results'}).click();
 for(const [width,height]of [[1280,720],[1024,768],[390,844]]){await page.setViewportSize({width:width!,height:height!});const menu=page.locator('.results-section-menu');await menu.locator(':scope > summary').click();await expect.poll(async()=>{const r=(await page.locator('.results-navigation').boundingBox())!;return r.x>=0&&r.y>=0&&r.x+r.width<=width!&&r.y+r.height<=height!;}).toBe(true);if(width===1280)expect(await page.evaluate(()=>document.documentElement.scrollHeight)).toBe(720);await page.keyboard.press('Escape');}
});
