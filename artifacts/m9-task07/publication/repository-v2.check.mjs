import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const base = resolve('artifacts/m9-task07'), install = JSON.parse(await readFile(join(base, 'packaging/installation.json'), 'utf8'));
const approval = JSON.parse(await readFile(join(base, 'session/repository-v2-approval.json'), 'utf8')), root = approval.outputRoot, input = join(root, 'v0002/architecture.json');
const work = join(base, 'publication/repository-v2-checks'); await mkdir(work, { mode: 0o700 });
const sha = b => createHash('sha256').update(b).digest('hex'), before = {}, calls = [], canonical = [];
for (const version of ['v0001', 'v0002']) for (const name of ['architecture.json', 'simulation.html']) before[`${version}/${name}`] = sha(await readFile(join(root, version, name)));
const invoke = (node, args) => { const argv = ['--import', join(install.externalRoot, 'network-denied.mjs'), install.executable, ...args]; const r = spawnSync(node, argv, { cwd: install.externalRoot, env: { ...process.env, NODE_PATH: '' }, encoding: 'utf8', timeout: 60000 }); calls.push({ node, argv, exitCode: r.status, stdout: r.stdout, stderr: r.stderr }); return r; };
const expected = await readFile(join(base, 'regression/repository-v2.node24.0.results.json'));
for (const [label, node] of [['node24', process.execPath], ['node26', '/tmp/node-v26.13.0-darwin-arm64/bin/node']]) for (let repeat = 0; repeat < 2; repeat++) {
  const output = join(work, `${label}.${repeat}.results.json`), r = invoke(node, ['run', '--input', input, '--output', output]); assert.equal(r.status, 0, r.stderr || r.stdout); const bytes = await readFile(output); assert.ok(bytes.equals(expected)); assert.equal(JSON.parse(bytes).modelHash, approval.calculationModelHash); canonical.push({ node: label, repeat, bytes: bytes.length, sha256: sha(bytes), entireCanonicalEqualsM8: true });
}
const rebuilt = join(work, 'node26.rebuilt.html'), rebuiltResult = invoke('/tmp/node-v26.13.0-darwin-arm64/bin/node', ['build', '--input', input, '--output', rebuilt]); assert.equal(rebuiltResult.status, 0); assert.ok((await readFile(rebuilt)).equals(await readFile(join(root, 'v0002/simulation.html'))));
const approved = JSON.parse(await readFile(input, 'utf8')), stale = structuredClone(approved), unaccepted = structuredClone(approved); stale.workloads[0].traffic.rps = 201; unaccepted.assumptions[0].accepted = false;
const draft = JSON.parse(await readFile(join(base, 'drafts/repository-v2.architecture.json'), 'utf8')), negative = [];
for (const [name, candidate, expectedCode] of [['duplicate-version', approved, 'publication-input'], ['stale-hash', stale, 'approval-hash'], ['unaccepted-assumption', unaccepted, 'unaccepted-assumption'], ['draft', draft, 'approval-required']]) {
  const path = join(work, `${name}.negative.json`); await writeFile(path, JSON.stringify(candidate, null, 2) + '\n', { flag: 'wx' });
  // All invalid probes retain version2 against a root requiring version3. They
  // are rejection checks, not new approval or a positive version3 request.
  const r = invoke(process.execPath, ['publish', '--input', path, '--output-root', root, '--json']); assert.equal(r.status, 2); const envelope = JSON.parse(r.stdout); assert.equal(envelope.ok, false); assert.ok(envelope.diagnostics.some(d => d.code === expectedCode)); negative.push({ name, exitCode: r.status, expectedCode, diagnostics: envelope.diagnostics });
}
const after = {}; for (const path of Object.keys(before)) after[path] = sha(await readFile(join(root, path))); assert.deepEqual(after, before); assert.deepEqual((await readdir(root)).sort(), ['v0001', 'v0002']);
await writeFile(join(base, 'publication/repository-v2-checks.json'), JSON.stringify({ recordedAtUtc: new Date().toISOString(), scope: 'Actual independently approved v2; four full canonical runs, deterministic rebuild and negative approval/version checks. No positive v3 approval or publication.', canonical, node26HtmlBytesEqual: true, negative, pairBefore: before, pairAfter: after, calls, pass: true }, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ pass: true, canonicalRuns: canonical.length, resultSha256: sha(expected), deterministicHtml: true, negativeChecks: negative.length, v1AndV2Unchanged: true }));
