import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';

const root = resolve('.');
const outputName = process.argv[2];
assert.match(outputName ?? '', /^[a-z0-9-]+\.json$/, 'Provide a new evidence basename.');
const baseline = JSON.parse(await readFile(join(root, 'artifacts/m9-task07/baseline.json'), 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const currentStatusDocs = new Set(['README.md', 'HANDOVER.md', 'docs/PROGRESS.md']);
const tracked = [];
for (const [path, expected] of Object.entries(baseline.files)) {
  const actual = sha(await readFile(join(root, path)));
  tracked.push({ path, expected, actual, unchanged: actual === expected, currentStatusDoc: currentStatusDocs.has(path) });
}
const compare = rows => Promise.all(rows.map(async row => {
  // Historical artifacts can be ignored by Git; read them, not just the tracked index.
  const actual = sha(await readFile(join(root, row.path)));
  return { path: row.path, expected: row.sha256, actual, pass: actual === row.sha256 };
}));
const protectedEvidence = await compare(baseline.protectedEvidence);
const prior210 = await compare(baseline.prior210);
const approvedSix = await compare(baseline.approvedSix);
const unexpectedChanges = tracked.filter(row => !row.unchanged && !row.currentStatusDoc);
const runtime = tracked.find(row => row.path === 'skills/architecture-simulation/scripts/psim.mjs');
const pass = unexpectedChanges.length === 0 &&
  [...protectedEvidence, ...prior210, ...approvedSix].every(row => row.pass) &&
  runtime?.actual === baseline.runtimeBundleSha256;
await writeFile(join(root, 'artifacts/m9-task07', outputName), JSON.stringify({
  recordedAtUtc: new Date().toISOString(), baseCommit: baseline.baseCommit,
  method: 'Read SHA-256 of every original tracked file. Only three current status documents may differ; historical evidence and runtime have no exception.',
  tracked, protectedEvidence, prior210, approvedSix,
  runtimeBundleSha256: runtime?.actual, unexpectedChanges, pass,
}, null, 2) + '\n', { flag: 'wx' });
assert.ok(pass, 'Unexpected tracked changes or protected hash mismatch.');
console.log(`Task07 preservation: ${protectedEvidence.length} protected records, ${prior210.length} prior records, ${approvedSix.length} approved files PASS; runtime unchanged.`);
