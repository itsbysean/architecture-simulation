# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: viewer.spec.ts >> passes accessibility smoke checks and returns explicit cancelled results within the response budget
- Location: tests/e2e/viewer.spec.ts:122:1

# Error details

```
Error: expect(received).toBeLessThanOrEqual(expected)

Expected: <= 250
Received:    251
```

# Test source

```ts
  34  | });
  35  | 
  36  | test('keeps invalid values out, clears approval after edits, and restores the embedded original', async ({ page }) => {
  37  |   const model = fixture('http-fixed'); model.assumptions.forEach(assumption => { assumption.accepted = true; });
  38  |   model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
  39  |   await load(page, model);
  40  |   await inspectorSection(page); const form = page.getByRole('form', { name: 'Component parameters' });
  41  |   await form.getByLabel('Replicas', { exact: true }).fill('0'); await expect(page.locator('#run')).toBeDisabled();
  42  |   await form.getByRole('button', { name: 'Apply changes', exact: true }).click();
  43  |   await expect(form.getByText('Changes were not applied', { exact: false })).toBeVisible();
  44  |   await expect(form.getByLabel('Replicas', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  45  |   await form.getByRole('button', { name: 'Discard changes', exact: true }).click();
  46  |   expect(JSON.parse(await exportJson(page, 'Export architecture JSON'))).toEqual(model);
  47  |   await form.getByLabel('Concurrency', { exact: true }).fill('2'); await form.getByRole('button', { name: 'Apply changes', exact: true }).click();
  48  |   await expect(page.locator('#run')).toBeEnabled();
  49  |   const modified = JSON.parse(await exportJson(page, 'Export architecture JSON')) as Architecture;
  50  |   expect(modified.review).toEqual({ status: 'draft', approvedModelHash: null, approvedAt: null }); expect(modelHash(modified)).not.toBe(modelHash(model));
  51  |   await toolbarMenu(page, 'More'); await page.getByRole('button', { name: 'Restore Original Model', exact: true }).click();
  52  |   const restored = JSON.parse(await exportJson(page, 'Export architecture JSON')) as Architecture;
  53  |   expect(restored.modelId).toBe('order_demo'); expect(restored.components).toHaveLength(6);
  54  | });
  55  | 
  56  | test('supports distribution/traffic changes and keyboard inspection of all twelve kinds', async ({ page }) => {
  57  |   await load(page, fixture('all-kinds'));
  58  |   await expect(page.locator('.graph-node')).toHaveCount(15);
  59  |   await componentPicker(page); await page.locator('#component-select').selectOption('lookup');
  60  |   await inspectorSection(page); await expect(page.getByText('Hit ratio is fixed and independent for every lookup.', { exact: false })).toBeVisible();
  61  |   await inspectorSection(page); const form = page.getByRole('form', { name: 'Component parameters' });
  62  |   await form.getByRole('radio', { name: 'uniform', exact: true }).check();
  63  |   await form.getByLabel('Minimum time (ms)', { exact: true }).fill('1'); await form.getByLabel('Maximum time (ms)', { exact: true }).fill('2');
  64  |   await form.getByRole('button', { name: 'Apply changes', exact: true }).click(); await expect(page.locator('#run')).toBeEnabled();
  65  |   await studioSection(page, 'Traffic & Workload'); const parameters = page.getByRole('form', { name: 'Simulation parameters' });
  66  |   await parameters.getByRole('radio', { name: 'ramp', exact: true }).check();
  67  |   await parameters.getByRole('button', { name: 'Apply changes', exact: true }).click(); await expect(page.locator('#run')).toBeEnabled();
  68  |   const exported = JSON.parse(await exportJson(page, 'Export architecture JSON')) as Architecture;
  69  |   expect(exported.components.find(component => component.id === 'lookup')?.config).toMatchObject({ processing: { kind: 'uniform', minMs: 1, maxMs: 2 } });
  70  |   expect(exported.workloads[0].traffic.kind).toBe('ramp');
  71  |   const node = page.locator('[data-component-id="worker"]'); await node.focus(); await page.keyboard.press('Space');
  72  |   await expect(page.locator('#component-select')).toHaveValue('worker');
  73  | });
  74  | 
  75  | test('handles pause/reset and stop/new-run races without stale snapshots', async ({ page }, testInfo) => {
  76  |   const model = fixture('reference-20-nodes'); await load(page, model);
  77  |   await page.locator('#run').click();
  78  |   await page.waitForFunction(() => (document.querySelector('progress') as HTMLProgressElement).value > 0 && document.querySelector('#run-state')?.getAttribute('data-state') === 'running');
  79  |   const pausedWithin = await page.evaluate(async () => {
  80  |     const start = performance.now(); (document.querySelector('#playback-action[data-action=pause]') as HTMLButtonElement).click();
  81  |     await new Promise<void>((resolve, reject) => {
  82  |       const poll = (): void => { if (document.querySelector('#run-state')?.getAttribute('data-state') === 'paused') resolve(); else if (performance.now() - start > 2000) reject(new Error('Pause did not acknowledge.')); else setTimeout(poll, 1); }; poll();
  83  |     }); return performance.now() - start;
  84  |   });
  85  |   expect(pausedWithin).toBeLessThanOrEqual(250);
  86  |   writeFileSync(testInfo.outputPath('pause-response.json'), JSON.stringify({ browser: testInfo.project.name, pauseMs: pausedWithin, limitMs: 250, fixture: 'reference-20-nodes', afterProgress: true }));
  87  |   await page.evaluate(() => { (document.querySelector('#playback-action[data-action=resume]') as HTMLButtonElement).click(); (document.querySelector('#reset') as HTMLButtonElement).click(); });
  88  |   await expect(page.locator('#run-state')).toHaveAttribute('data-state', 'ready');
  89  |   await expect(page.locator('#export-results')).toBeDisabled();
  90  |   await page.evaluate(() => { (document.querySelector('#run') as HTMLButtonElement).click(); (document.querySelector('#stop') as HTMLButtonElement).click(); (document.querySelector('#run') as HTMLButtonElement).click(); });
  91  |   await expect(page.locator('#export-results')).toBeEnabled();
  92  |   expect(await exportJson(page, 'Export results JSON')).toBe(canonicalJson(runSimulation(model)));
  93  | });
  94  | 
  95  | test('shows partial and unfinished work and rejects unsafe imports as plain data', async ({ page }) => {
  96  |   const model = fixture('async-fixed'); model.simulation.durationMs = 5; model.simulation.drainMs = 0; model.workloads[0].traffic = { kind: 'constant', rps: 1000 };
  97  |   await load(page, model); await page.locator('#run').click(); await expect(page.locator('#export-results')).toBeEnabled();
  98  |   await expect(page.getByText('Drain ended with unfinished work', { exact: true })).toBeVisible();
  99  |   await clickMore(page, '#reset'); await expect(page.locator('#import-model')).toBeEnabled();
  100 |   await page.locator('#import-model').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"__proto__":{}}') });
  101 |   await expect(page.getByText('Import rejected.', { exact: false })).toBeVisible();
  102 |   const malicious = JSON.parse(readFileSync(new URL('../../fixtures/security/plain-text-labels.json', import.meta.url), 'utf8')) as Architecture;
  103 |   await load(page, malicious); await expect(page.locator('main img')).toHaveCount(0);
  104 |   await expect(page.getByRole('heading', { name: malicious.title, exact: true })).toBeVisible();
  105 | });
  106 | 
  107 | test('opens the inspector in a compact drawer at 900px and stays operable at 200 nodes', async ({ page }, testInfo) => {
  108 |   const model = fixture('http-fixed'); model.components = [model.components[0]]; model.flows = [{ id: 'http_flow', entryComponentId: 'api', steps: [] }];
  109 |   for (let i = 0; i < 199; i++) model.components.push({ id: `db_${i}`, kind: 'db', label: `DB ${i}`, config: { concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
  110 |   await load(page, model); await expect(page.locator('.graph-node')).toHaveCount(200);
  111 |   const elapsed = await page.evaluate(() => {
  112 |     const started = performance.now(); const select = document.querySelector('#component-select') as HTMLSelectElement; select.value = 'db_198'; select.dispatchEvent(new Event('change')); return performance.now() - started;
  113 |   }); expect(elapsed).toBeLessThanOrEqual(250);
  114 |   writeFileSync(testInfo.outputPath('graph-response.json'), JSON.stringify({ browser: testInfo.project.name, selectMs: elapsed, nodes: 200, limitMs: 250 }));
  115 |   await page.setViewportSize({ width: 900, height: 900 });
  116 |   await page.locator('.panel-launchers').getByRole('button', { name: 'Inspector', exact: true }).click();
  117 |   await expect(page.getByRole('dialog', { name: 'Inspector', exact: true })).toBeVisible();
  118 |   await expect(page.locator('#component-select')).toHaveValue('db_198');
  119 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  120 | });
  121 | 
  122 | test('passes accessibility smoke checks and returns explicit cancelled results within the response budget', async ({ page }, testInfo) => {
  123 |   const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  124 |   expect(audit.violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) }))).toEqual([]);
  125 |   await load(page, fixture('reference-20-nodes'));
  126 |   await page.locator('#run').click();
  127 |   await page.waitForFunction(() => (document.querySelector('progress') as HTMLProgressElement).value > 0 && document.querySelector('#run-state')?.getAttribute('data-state') === 'running');
  128 |   const stoppedWithin = await page.evaluate(async () => {
  129 |     const start = performance.now(); (document.querySelector('#stop') as HTMLButtonElement).click();
  130 |     await new Promise<void>((resolve, reject) => {
  131 |       const poll = (): void => { if (document.querySelector('#run-state')?.getAttribute('data-state') === 'cancelled') resolve(); else if (performance.now() - start > 2000) reject(new Error('Stop did not acknowledge.')); else setTimeout(poll, 1); }; poll();
  132 |     }); return performance.now() - start;
  133 |   });
> 134 |   expect(stoppedWithin).toBeLessThanOrEqual(250);
      |                         ^ Error: expect(received).toBeLessThanOrEqual(expected)
  135 |   writeFileSync(testInfo.outputPath('stop-response.json'), JSON.stringify({ browser: testInfo.project.name, stopMs: stoppedWithin, limitMs: 250, fixture: 'reference-20-nodes', afterProgress: true, axeViolations: audit.violations.length }));
  136 |   const cancelled = JSON.parse(await exportJson(page, 'Export results JSON')) as { status: string; cutoffReason: string };
  137 |   expect(cancelled).toMatchObject({ status: 'cancelled', cutoffReason: 'cancelled' });
  138 |   await expect(page.getByText('Partial results — cancelled: cancelled', { exact: true })).toBeVisible();
  139 | });
  140 | 
```