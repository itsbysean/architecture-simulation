// Records or checks the 1.0.0 results that scheduled-job work must not change.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = 'skills/architecture-simulation/scripts/architecture-simulation.mjs';
const target = new URL('../tests/oracles/scheduled-jobs-baseline.json', import.meta.url);
const sha256 = text => createHash('sha256').update(text).digest('hex');
const run = args => execFileSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const list = async (directory, match) => (await readdir(new URL(`../${directory}/`, import.meta.url), { recursive: true }))
  .map(name => name.replaceAll('\\', '/')).filter(name => match.test(name)).map(name => `${directory}/${name}`);

async function paths() {
  const manifest = JSON.parse(await readFile(new URL('../fixtures/manifest.json', import.meta.url), 'utf8'));
  const candidates = [
    ...Object.entries(manifest).filter(([, entry]) => entry.valid).map(([name]) => `fixtures/${name}`),
    ...await list('docs/verification/host-approved', /\.architecture\.json$/),
    ...await list('artifacts/m9-task07/published', /(^|\/)architecture\.json$/),
    'docs/verification/host-revision/architecture.json',
    ...await list('website/models', /\.json$/)
  ].sort();
  // Only 1.0.0 models belong to the baseline. Later versions have no earlier behavior to keep.
  const versions = await Promise.all(candidates.map(async path => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8')).schemaVersion));
  return candidates.filter((_, index) => versions[index] === '1.0.0');
}

const cases = [];
for (const path of await paths()) {
  const validation = JSON.parse(run(['validate', '--input', `${root}${path}`, '--json']));
  const text = run(['run', '--input', `${root}${path}`]);
  const result = JSON.parse(text);
  cases.push({
    path, fileSha256: sha256(await readFile(new URL(`../${path}`, import.meta.url))), modelHash: validation.data.modelHash, resultSha256: sha256(text),
    status: result.status, offered: result.http.offered, httpSucceeded: result.http.succeeded, e2eSucceeded: result.e2e.succeeded
  });
}
const output = `${JSON.stringify({ baselineCommit: '6d23c97', cases }, null, 2)}\n`;
if (process.argv.includes('--write')) await writeFile(target, output);
else assert.equal(output, await readFile(target, 'utf8'), 'The 1.0.0 baseline differs.');
console.log(`${process.argv.includes('--write') ? 'Recorded' : 'Checked'} ${cases.length} cases, sha256 ${sha256(output)}.`);
