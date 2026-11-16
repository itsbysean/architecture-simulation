import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const root = resolve('.'), base = join(root, 'artifacts/m9-task07'), sha = bytes => createHash('sha256').update(bytes).digest('hex');
const v1Audit = JSON.parse(await readFile(join(base, 'publication/repository-v1-final-audit.json'), 'utf8'));
assert.equal(v1Audit.pass, true, 'V1 verification must be completed before v2 drafting.');
const v1Path = join(base, 'published/repository/v0001/architecture.json'), v1Bytes = await readFile(v1Path), v1 = JSON.parse(v1Bytes);
const before = {};
for (const name of ['architecture.json', 'simulation.html']) before[name] = sha(await readFile(join(base, 'published/repository/v0001', name)));
const v2 = structuredClone(v1); v2.modelVersion = 2; v2.title = 'Task07 Order notification v2: increased traffic and consumers';
v2.workloads[0].traffic.rps = 200; v2.components[2].config.replicas = 2;
v2.review = { status: 'draft', approvedModelHash: null, approvedAt: null };
for (const a of v2.assumptions) {
  a.accepted = false;
  if (a.id === 'arrivals') { a.text = 'Use evenly spaced Constant200/s arrivals with no t=0 arrival and exclude arrivals at or beyond the1000ms horizon.'; a.impact = 'Actual offered count is199, not the integrated intensity200. No unprovided burst or stochastic arrival shape is added.'; }
  if (a.id === 'bounded_admission') a.impact = 'Full waiting capacity rejects new admission; accepted work and in-flight accounting remain separate. This revised load can fill Queue100. Rejection is an HTTP/Root E2E failure, not a failed accepted message copy; no retry or recovery is invented.';
  if (a.id === 'finite_run') a.impact = 'Maximum cutoff remains3000ms; stop earlier if work empties. Actual endpoint is calculated separately. Unfinished work is distinct from failure; display sampling does not change authoritative counters.';
}
v2.sources.push({ id: 'task07_v2_draft_request', kind: 'user-statement', statement: 'Actual current-user Task07 Repository v1 approval message requests a v2 draft only after v1 publication and verification. Change /workloads/0/traffic/rps100→200 and /components/2/config/replicas1→2; retain every other calculation setting and IDs/labels. This is a draft request, not v2 model/assumption/output approval. A separate v2 review and actual user reapproval are mandatory. V1 verified completion is recorded in publication/repository-v1-final-audit.json outside this distributed model.' });
for (const c of v2.claims) if (c.id === 'claim_current_configuration_2' || c.id === 'claim_current_configuration_4') { c.sourceIds.push('task07_v2_draft_request'); c.note = 'Baseline settings were supplied by the actual Task07 user. This v2 draft changes only requested Consumer replicas1→2 or Constant traffic100→200; all other settings remain. User-provided simulation inputs are not measured deployment facts or v2 approval.'; }
v2.claims.push({ id: 'claim_v2_traffic', path: '/workloads/0/traffic/rps', classification: 'user-provided', sourceIds: ['task07_v2_draft_request'], note: 'Actual requested revision draft value200/s, not inferred from source and not approved for publication.' }, { id: 'claim_v2_replicas', path: '/components/2/config/replicas', classification: 'user-provided', sourceIds: ['task07_v2_draft_request'], note: 'Actual requested revision draft Consumer replicas2, not confirmed deployment and not approved for publication.' });
v2.limitations[3] = 'Only Task07 Repository v1 was approved. This v2 has ten unaccepted assumptions and draft/null review metadata. V1 approval is not reused; a new actual user approval is required before publication.';
v2.limitations[4] = 'This v2 draft applies only the requested200/s and Consumer2 calculation changes. V1 remains immutable; no v2 output is published.';
const sections = ['engine', 'simulation', 'components', 'flows', 'subscriptions', 'workloads'], differences = [];
const diff = (a, b, path) => { if (a && b && typeof a === 'object' && typeof b === 'object') { assert.deepEqual(Object.keys(a), Object.keys(b)); for (const key of Object.keys(a)) diff(a[key], b[key], `${path}/${key}`); } else if (a !== b) differences.push({ path, before: a, after: b }); };
for (const section of sections) diff(v1[section], v2[section], `/${section}`);
assert.deepEqual(differences.map(d => d.path).sort(), ['/components/2/config/replicas', '/workloads/0/traffic/rps']);
const m8 = JSON.parse(await readFile('docs/verification/host-approved/repository-v2.architecture.json', 'utf8'));
for (const section of sections) assert.deepEqual(v2[section], m8[section]);
assert.equal(v2.components[3].kind, 'external-service'); assert.ok(v2.assumptions.every(a => !a.accepted));
const input = join(base, 'drafts/repository-v2.architecture.json'), text = JSON.stringify(v2, null, 2) + '\n'; await writeFile(input, text, { flag: 'wx' });
const installation = JSON.parse(await readFile(join(base, 'packaging/installation.json'), 'utf8')), calls = [];
assert.equal(sha(await readFile(installation.executable)), 'f5bf4a667fe25e82ac33619e9c5d43b2fbebbf8690914f8ee8c7d395b2ee8066');
const cli = (node, args) => { assert.ok(['validate', 'run'].includes(args[0])); const argv = ['--import', join(installation.externalRoot, 'network-denied.mjs'), installation.executable, ...args]; const r = spawnSync(node, argv, { cwd: installation.externalRoot, env: { ...process.env, NODE_PATH: '' }, encoding: 'utf8', timeout: 30000 }); calls.push({ node, argv, exitCode: r.status, stdout: r.stdout, stderr: r.stderr }); assert.equal(r.status, 0, r.stderr || r.stdout); return r; };
const validation = JSON.parse(cli(process.execPath, ['validate', '--input', input, '--json']).stdout); assert.equal(validation.data.modelHash, '12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1');
await writeFile(join(base, 'reviews/repository-v2.validation.json'), JSON.stringify(validation, null, 2) + '\n', { flag: 'wx' });
const expected = await readFile(join(base, 'regression/repository-v2.node24.0.results.json')), canonical = [];
for (const [label, node] of [['node24', process.execPath], ['node26', '/tmp/node-v26.13.0-darwin-arm64/bin/node']]) {
  const output = join(base, `reviews/repository-v2.${label}.results.json`); cli(node, ['run', '--input', input, '--output', output]); const bytes = await readFile(output); assert.ok(bytes.equals(expected)); canonical.push({ node: label, bytes: bytes.length, canonicalSha256: sha(bytes), entireCanonicalEqualsM8: true });
}
const after = {}; for (const name of Object.keys(before)) after[name] = sha(await readFile(join(base, 'published/repository/v0001', name))); assert.deepEqual(after, before); assert.deepEqual(await readdir(join(base, 'published/repository')), ['v0001']);
const report = { preparedAtUtc: new Date().toISOString(), v1VerifiedGate: 'publication/repository-v1-final-audit.json', actualDraftRequest: 'session/repository-v1-approval.md (Next Revision section only)', v1PublishedJsonSha256: sha(v1Bytes), modelId: v2.modelId, modelVersion: v2.modelVersion, draftJsonSha256: sha(text), modelHash: validation.data.modelHash, exactCalculationDifferences: differences, calculationSectionsEqualM8V2: sections, assumptionsUnaccepted: v2.assumptions.length, approval: v2.review, metadataChanges: ['modelVersion/title', 'Add actual draft-request provenance and two exact-path claims', 'Reset every accepted flag and review metadata; no v1 consent reuse', 'Update arrival/bounded-admission/run impact text for new scenario; no other execution meaning changed'], canonical, proposedPublicationRoot: join(base, 'published/repository'), exactProposedPair: ['v0002/architecture.json', 'v0002/simulation.html'], v1FilesBefore: before, v1FilesAfter: after, v2PublicationAbsent: true, calls, pass: true };
await writeFile(join(base, 'reviews/repository-v2.draft-checks.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ pass: true, modelHash: report.modelHash, draftJsonSha256: report.draftJsonSha256, differences, canonical, v1Unchanged: true, v2Published: false }));
