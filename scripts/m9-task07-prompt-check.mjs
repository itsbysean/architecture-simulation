import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = resolve('.'), base = join(root, 'artifacts/m9-task07');
const installation = JSON.parse(await readFile(join(base, 'packaging/installation.json'), 'utf8'));
const approval = JSON.parse(await readFile(join(base, 'session/prompt-v1-approval.json'), 'utf8'));
const published = join(approval.outputRoot, 'v0001');
const input = join(published, 'architecture.json');
const expected = await readFile(join(base, 'reviews/prompt-v1.results.json'));
const work = join(base, 'publication/prompt-v1-checks');
await mkdir(work, { mode: 0o700 });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const pairBefore = Object.fromEntries(await Promise.all(['architecture.json', 'simulation.html'].map(async name => [name, sha(await readFile(join(published, name)))])));
const guard = join(installation.externalRoot, 'network-denied.mjs');
const calls = [], canonical = [], negative = [];
const invoke = (node, args) => {
  const argv = ['--import', guard, installation.executable, ...args];
  const result = spawnSync(node, argv, { cwd: installation.externalRoot, env: { ...process.env, NODE_PATH: '' }, encoding: 'utf8', timeout: 60000 });
  calls.push({ node, argv, exitCode: result.status, stdout: result.stdout, stderr: result.stderr });
  return result;
};
for (const [label, node] of [['node24', process.execPath], ['node26', '/tmp/node-v26.13.0-darwin-arm64/bin/node']]) {
  for (let repeat = 0; repeat < 2; repeat++) {
    const output = join(work, `${label}.${repeat}.results.json`);
    const result = invoke(node, ['run', '--input', input, '--output', output]);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const bytes = await readFile(output), parsed = JSON.parse(bytes);
    assert.ok(bytes.equals(expected), 'Whole canonical result changed after approval.');
    assert.equal(parsed.modelHash, approval.calculationModelHash);
    canonical.push({ node: label, repeat, resultSha256: sha(bytes), modelHash: parsed.modelHash, pass: true });
  }
}
const rebuilt = join(work, 'node26.rebuilt.html');
const build = invoke('/tmp/node-v26.13.0-darwin-arm64/bin/node', ['build', '--input', input, '--output', rebuilt]);
assert.equal(build.status, 0, build.stderr || build.stdout);
assert.ok((await readFile(rebuilt)).equals(await readFile(join(published, 'simulation.html'))));

// Negative probes cannot grant consent. They retain version1 against the existing
// root that requires version2. No new version or positive revision is requested.
const approved = JSON.parse(await readFile(input, 'utf8'));
const stale = globalThis.structuredClone(approved); stale.workloads[0].traffic.rps = 81;
const unaccepted = globalThis.structuredClone(approved); unaccepted.assumptions[0].accepted = false;
for (const [name, candidate] of [['existing-version', approved], ['draft', JSON.parse(await readFile(join(base, 'drafts/prompt-v1.architecture.json'), 'utf8'))], ['stale-hash', stale], ['unaccepted-assumption', unaccepted]]) {
  const file = join(work, `${name}.negative.json`);
  await writeFile(file, JSON.stringify(candidate, null, 2) + '\n', { flag: 'wx' });
  const result = invoke(process.execPath, ['publish', '--input', file, '--output-root', approval.outputRoot, '--json']);
  assert.notEqual(result.status, 0, `Negative publication unexpectedly accepted: ${name}`);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.ok, false);
  assert.ok(envelope.diagnostics.length > 0);
  const codes = envelope.diagnostics.map(item => item.code);
  const requiredCode = { 'existing-version': 'publication-input', draft: 'approval-required', 'stale-hash': 'approval-hash', 'unaccepted-assumption': 'unaccepted-assumption' }[name];
  assert.ok(codes.includes(requiredCode), `Wrong rejection reason for ${name}: ${codes.join(',')}`);
  negative.push({ name, exitCode: result.status, codes, expectedRejection: true });
}
const pairAfter = Object.fromEntries(await Promise.all(['architecture.json', 'simulation.html'].map(async name => [name, sha(await readFile(join(published, name)))])));
assert.deepEqual(pairAfter, pairBefore);
assert.deepEqual(await readdir(approval.outputRoot), ['v0001']);
const report = { recordedAtUtc: new Date().toISOString(), actualApproval: 'session/prompt-v1-approval.json', scope: 'Approved prompt-v1 only. Node24/26 repeated canonical run and Node26 byte-identical rebuild. Negative version1/approval probes against the already published root; no new revision consent or publication.', canonical, expectedCanonicalSha256: sha(expected), node26HtmlBytesEqual: true, negative, pairBefore, pairAfter, calls, pass: true };
await writeFile(join(base, 'publication/prompt-v1-checks.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ canonicalPass: canonical.length, node26HtmlEqual: true, negative, pairUnchanged: true }));
