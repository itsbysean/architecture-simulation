import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const base = resolve('artifacts/m9-task07');
const install = JSON.parse(await readFile(join(base, 'packaging/installation.json'), 'utf8'));
const approval = JSON.parse(await readFile(join(base, 'session/repository-v1-approval.json'), 'utf8'));
const published = join(approval.outputRoot, 'v0001'), input = join(published, 'architecture.json');
const work = join(base, 'publication/repository-v1-checks'); await mkdir(work, { mode: 0o700 });
const expected = await readFile(join(base, 'regression/repository-v1.node24.0.results.json'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const pair = async () => Object.fromEntries(await Promise.all(['architecture.json', 'simulation.html'].map(async name => [name, sha(await readFile(join(published, name)))])));
const before = await pair(), calls = [], canonical = [];
const invoke = (node, args) => {
  const argv = ['--import', join(install.externalRoot, 'network-denied.mjs'), install.executable, ...args];
  const result = spawnSync(node, argv, { cwd: install.externalRoot, env: { ...process.env, NODE_PATH: '' }, encoding: 'utf8', timeout: 60000 });
  calls.push({ node, argv, exitCode: result.status, stdout: result.stdout, stderr: result.stderr }); return result;
};
for (const [label, node] of [['node24', process.execPath], ['node26', '/tmp/node-v26.13.0-darwin-arm64/bin/node']]) {
  for (let repeat = 0; repeat < 2; repeat++) {
    const output = join(work, `${label}.${repeat}.results.json`);
    const run = invoke(node, ['run', '--input', input, '--output', output]); assert.equal(run.status, 0, run.stderr || run.stdout);
    const bytes = await readFile(output); assert.ok(bytes.equals(expected)); assert.equal(JSON.parse(bytes).modelHash, approval.calculationModelHash);
    canonical.push({ node: label, repeat, canonicalSha256: sha(bytes), bytes: bytes.length, entireCanonicalEqualsM8: true });
  }
}
const html = join(work, 'node26.rebuilt.html');
const build = invoke('/tmp/node-v26.13.0-darwin-arm64/bin/node', ['build', '--input', input, '--output', html]); assert.equal(build.status, 0, build.stderr || build.stdout);
assert.ok((await readFile(html)).equals(await readFile(join(published, 'simulation.html'))));
const duplicate = invoke(process.execPath, ['publish', '--input', input, '--output-root', approval.outputRoot, '--json']);
assert.equal(duplicate.status, 2); const rejected = JSON.parse(duplicate.stdout); assert.equal(rejected.ok, false); assert.ok(rejected.diagnostics.some(d => d.code === 'publication-input'));
const after = await pair(); assert.deepEqual(after, before); assert.deepEqual(await readdir(approval.outputRoot), ['v0001']);
const report = { recordedAtUtc: new Date().toISOString(), scope: 'Actual approved Repository v1 only. Four repeated full canonical Node24/26 runs, byte-identical Node26 HTML rebuild, duplicate v1 rejection; no v2 publication.', canonical, node26HtmlBytesEqual: true, duplicatePublication: rejected, pairBefore: before, pairAfter: after, calls, pass: true };
await writeFile(join(base, 'publication/repository-v1-checks.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ pass: true, canonical: canonical.length, canonicalSha256: sha(expected), node26HtmlEqual: true, v1Unchanged: true }));
