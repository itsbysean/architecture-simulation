import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { checkSkill, distribution } from './skill-package.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)); const require = createRequire(import.meta.url);
const skillsCli = require.resolve('skills/bin/cli.mjs'); const networkGuard = join(root, 'tests/helpers/network-denied.mjs');
const env = { ...process.env, DISABLE_TELEMETRY: '1', DO_NOT_TRACK: '1', NODE_PATH: '', CI: '1' };
const temporary = await mkdtemp(join(await realpath(tmpdir()), 'architecture-simulation-install-'));
const run = (file, args, cwd) => {
  const result = spawnSync(process.execPath, ['--import', networkGuard, file, ...args], { cwd, env, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 30000 });
  assert.equal(result.status, 0, result.stderr || result.stdout); assert.ok(!result.stderr.includes('ARCHITECTURE_SIMULATION_TEST_NETWORK_DENIED'));
  return result.stdout;
};
try {
  await checkSkill(distribution);
  const version = run(skillsCli, ['--version'], temporary).trim(); assert.equal(version, '1.8.1');
  const listText = stripVTControlCharacters(run(skillsCli, ['add', root, '--list', '--full-depth'], temporary));
  const listing = { count: Number(/Found (\d+) skill/.exec(listText)?.[1]), text: listText };
  assert.equal(listing.count, 1); assert.ok(/\n[^\n]*architecture-simulation\n/.test(listText));
  await writeFile(join(temporary, 'discovery.json'), JSON.stringify(listing, null, 2));
  const report = { skillsCliVersion: version, discovery: listing, installs: [] };
  for (const copy of [false, true]) {
    const cwd = join(temporary, copy ? 'copied' : 'linked'); await mkdir(cwd); await mkdir(join(cwd, '.claude'));
    await writeFile(join(cwd, 'package.json'), '{"private":true}\n');
    const output = JSON.parse(run(skillsCli, ['add', root, '--skill', 'architecture-simulation', '--agent', 'codex', 'claude-code', '--yes', '--json', ...(copy ? ['--copy'] : [])], cwd));
    const canonical = join(cwd, '.agents/skills/architecture-simulation'); const agent = join(cwd, '.claude/skills/architecture-simulation');
    assert.equal((await lstat(agent)).isSymbolicLink(), !copy); await checkSkill(canonical); await checkSkill(agent);
    assert.equal((await readFile(join(canonical, 'SKILL.md'), 'utf8')).includes('name: architecture-simulation'), true);
    const isolated = join(temporary, copy ? 'isolated-copy' : 'isolated-link'); await cp(await realpath(agent), isolated, { recursive: true });
    // Remove every installed path and retain only the distribution copy for runtime checks.
    await rm(cwd, { recursive: true, force: true });
    const input = join(isolated, 'candidate.json'); await cp(join(root, 'fixtures/valid/http-fixed.json'), input);
    const executable = join(isolated, 'scripts/architecture-simulation.mjs');
    assert.equal(JSON.parse(run(executable, ['validate', '--input', input, '--json'], isolated)).ok, true);
    const result = JSON.parse(run(executable, ['run', '--input', input], isolated)); assert.equal(result.http.succeeded, 9);
    const scheduled = JSON.parse(await readFile(input, 'utf8'));
    scheduled.schemaVersion = scheduled.engine.version = '1.1.0';
    scheduled.components.push({ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
    scheduled.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [] });
    scheduled.schedules = [{ id: 'sync', targetId: 'job', execution: 'single', trigger: { kind: 'fixed-delay', initialDelayMs: 0, delayMs: 1 } }];
    const scheduledInput = join(isolated, 'scheduled.json'); await writeFile(scheduledInput, JSON.stringify(scheduled));
    const jobs = JSON.parse(run(executable, ['run', '--input', scheduledInput], isolated)).schedules[0];
    assert.ok(jobs.succeeded > 0); assert.equal(jobs.failed, 0);
    const preview = join(temporary, copy ? 'copy-preview.html' : 'link-preview.html'); run(executable, ['build', '--input', input, '--output', preview], isolated);
    assert.ok((await readFile(preview, 'utf8')).includes("connect-src &#39;none&#39;") || (await readFile(preview, 'utf8')).includes("connect-src 'none'"));
    report.installs.push({ mode: copy ? 'copy' : 'symlink', canonical: '.agents/skills/architecture-simulation', agent: '.claude/skills/architecture-simulation', isolatedRuntime: 'validate/run/build passed without network or node_modules', installer: output });
  }
  await mkdir(join(root, 'artifacts/m11'), { recursive: true });
  // Strip temporary/development absolute locations from the durable evidence.
  const serialized = JSON.stringify(report, null, 2).replaceAll(temporary, '<temporary>').replaceAll(resolve(root), '<development-repository>');
  await writeFile(join(root, 'artifacts/m11/installation.json'), serialized + '\n');
  console.log('One Skill discovered. Official skills 1.8.1 copied/linked installations and isolated offline CLI checks passed.');
} finally { await rm(temporary, { recursive: true, force: true }); }
