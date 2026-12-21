import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { samples } from '../website/samples.mjs';
import { pages, shell } from '../website/pages.mjs';

const root = resolve('.');
const out = join(root, 'dist', process.argv.includes('--test-site') ? `website-test-${process.pid}` : 'website');
const cli = join(root, 'skills/architecture-simulation/scripts/architecture-simulation.mjs');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
await cp('website/assets', join(out, 'assets'), { recursive: true });
const records = [];
for (const sample of samples) {
  const lookup = sample.slug === 'synchronous-api';
  const grouped = sample.slug === 'order-app';
  const input = lookup || grouped ? join(root, 'website/models', sample.slug + '.json')
    : join(root, 'artifacts/m9-task07/published', sample.source, 'architecture.json');
  const bytes = await readFile(input), text = bytes.toString('utf8'), model = JSON.parse(text);
  if (lookup || grouped) {
    if (grouped) assert.deepEqual(model.view.applications[0].componentIds, ['api', 'worker']);
    else {
    assert.equal(model.review.status, 'draft');
      assert.deepEqual(model.components.map(c => c.kind), ['http-service', 'db']);
      assert.equal(model.flows.length, 1);
      assert.equal(model.flows[0].entryComponentId, model.components[0].id);
      assert.deepEqual(model.flows[0].steps.map(s => [s.kind, s.targetId]), [['access', model.components[1].id]]);
    }
    const run = spawnSync(process.execPath, [cli, 'run', '--input', input, '--json'], { encoding: 'utf8', timeout: 30000 });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const { data } = JSON.parse(run.stdout);
    for (const [result, p95] of [[data.http, sample.httpP95], [data.e2e, sample.e2eP95]]) {
      assert.equal(result.offered, sample.offered);
      assert.equal(result.succeeded, sample.succeeded);
      assert.equal(result.failed, sample.failed);
      assert.equal(result.successLatency.p95Us, p95 * 1000);
    }
    if (grouped) assert.equal(data.brokers[0].maxBacklog, sample.backlog);
    if (lookup) assert.deepEqual(data.snapshots.find(s => s.atUs === 108000)?.components.map(c => c.active), [1, 1]);
  } else {
    assert.equal(model.review.status, 'approved');
    assert.ok(model.assumptions.every(item => item.accepted));
  }
  // Do not redact/rewrite an approved model. Fail closed if public provenance is unsuitable.
  assert.ok(!/(?:\/Users\/|\/home\/|\/private\/|[A-Z]:\\\\|-----BEGIN .*PRIVATE KEY|AKIA[A-Z0-9]{16}|gh[pousr]_[A-Za-z0-9]{20,})/.test(text), 'Private path or credential-like value in sample model');
  const target = join(out, 'samples', sample.slug); await mkdir(target, { recursive: true });
  await writeFile(join(target, 'architecture.json'), bytes);
  const result = spawnSync(process.execPath, [cli, 'build', '--input', input, '--output', join(target, 'simulation.html'), '--json'], { encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const html = await readFile(join(target, 'simulation.html'), 'utf8');
  const payload = /<script id="architecture-simulation-model"[^>]+data-model-hash="([a-f0-9]+)">([A-Za-z0-9+/=]*)<\/script>/.exec(html);
  assert.ok(payload); assert.ok(Buffer.from(payload[2], 'base64').equals(bytes));
  assert.equal(payload[1], lookup || grouped ? JSON.parse(result.stdout).data.modelHash : model.review.approvedModelHash); assert.ok(Buffer.byteLength(html) <= 5 * 1024 * 1024);
  records.push({ slug: sample.slug, modelHash: payload[1], modelSha256: sha(bytes), htmlSha256: sha(html), htmlBytes: Buffer.byteLength(html) });
}
if (!process.argv.includes('--samples-only')) {
  for (const sample of samples) await readFile(join(out, 'assets', `${sample.slug}.webp`));
  await cp('website/styles.css', join(out, 'styles.css'));
  const bundle = await build({ entryPoints: ['website/language.ts'], bundle: true, write: false, minify: true, target: 'es2023' });
  const script = bundle.outputFiles[0].contents;
  const scriptHash = createHash('sha256').update(script).digest('base64');
  assert.ok(!/<\/script/i.test(bundle.outputFiles[0].text));
  for (const page of pages) await writeFile(join(out, page.file), shell(page, scriptHash, bundle.outputFiles[0].text));
  await writeFile(join(out, '.nojekyll'), '');
  await writeFile(join(out, 'sample-manifest.json'), JSON.stringify(records, null, 2) + '\n');
  // The output contains no local evidence paths or deployment claim.
  const walk = async path => { const rows = []; for (const e of await readdir(path, { withFileTypes: true })) rows.push(...(e.isDirectory() ? await walk(join(path, e.name)) : [join(path, e.name)])); return rows; };
  for (const path of await walk(out)) if (/\.(?:html|json|css|svg)$/.test(path)) assert.ok(!/(?:\/Users\/|\/private\/|\/home\/)/.test(await readFile(path, 'utf8')), `Private path in ${path}`);
}
console.log(JSON.stringify({ output: process.argv.includes('--test-site') ? out : 'dist/website', samples: records, pages: process.argv.includes('--samples-only') ? 0 : pages.length }, null, 2));
