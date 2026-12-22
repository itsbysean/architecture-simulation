import { spawn, spawnSync } from 'node:child_process';
import { buildSync } from 'esbuild';
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { architectureSchema, canonicalJson, modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';

const directory = mkdtempSync(join(realpathSync(tmpdir()), 'architecture-simulation cli test '));
const executable = join(directory, 'architecture-simulation.mjs');
const input = resolve('fixtures/valid/http-fixed.json');
const execute = (...args: string[]) => spawnSync(process.execPath, [executable, ...args], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
beforeAll(() => { buildSync({ entryPoints: ['packages/cli/src/main.ts'], outfile: executable, bundle: true, format: 'esm', platform: 'node', target: 'node24' }); });
afterAll(() => rmSync(directory, { recursive: true, force: true }));

describe('headless CLI', () => {
  it('shows brand, versions, and safe help', () => {
    expect(execute('--help').stdout).toContain('Architecture Simulation');
    const version = execute('--version', '--json'); expect(version.status).toBe(0);
    const data = JSON.parse(version.stdout) as { data: { version: string; engineVersion: string } };
    expect(data.data.version).toBe((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version);
    expect(data.data.engineVersion).toBe('1.0.0');
    expect(data.data).toMatchObject({ supportedSchemaVersions: ['1.0.0', '1.1.0'], supportedEngineVersions: ['1.0.0', '1.1.0'] });
  });
  it('prints the embedded local schema without writing files', () => {
    const result = execute('schema'); expect(result.status).toBe(0); expect(JSON.parse(result.stdout)).toEqual(architectureSchema); expect(result.stderr).toBe('');
  });
  it('validates drafts with warnings and a structured JSON envelope', () => {
    const result = execute('validate', '--input', input, '--json'); expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, command: 'validate', data: { valid: true, reviewStatus: 'draft' }, diagnostics: [{ code: 'unaccepted-assumption', severity: 'warning' }] });
    expect(result.stderr).toBe('');
  });
  it('matches direct engine bytes and writes through paths with spaces', () => {
    const copied = join(directory, 'input model.json'); const output = join(directory, 'run results.json'); writeFileSync(copied, readFileSync(input));
    const result = execute('run', '--input', copied, '--output', output);
    expect(result.status).toBe(0);
    const expected = canonicalJson(runSimulation(JSON.parse(readFileSync(input, 'utf8'))));
    expect(result.stdout).toBe(expected); expect(readFileSync(output, 'utf8')).toBe(expected);
  });
  it('returns code 2 for invalid input and unknown arguments without leaking file content', () => {
    const invalid = join(directory, 'invalid.json'); writeFileSync(invalid, '{"secret":"DO_NOT_ECHO","secret":"other"}');
    const result = execute('validate', '--input', invalid, '--json'); expect(result.status).toBe(2);
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: false, diagnostics: [{ code: 'duplicate-key', path: '/secret' }] });
    expect(result.stdout).not.toContain('DO_NOT_ECHO'); expect(result.stderr).toBe('');
    expect(execute('run', '--input', input, '--unknown').status).toBe(2);
    expect(execute('run').status).toBe(2);
  });
  it('returns code 3 for IO conflicts and never overwrites input or existing output', () => {
    const output = join(directory, 'existing.json'); writeFileSync(output, 'keep');
    expect(execute('run', '--input', input, '--output', output).status).toBe(3); expect(readFileSync(output, 'utf8')).toBe('keep');
    const original = readFileSync(input, 'utf8'); expect(execute('run', '--input', input, '--output', input).status).toBe(3); expect(readFileSync(input, 'utf8')).toBe(original);
    expect(execute('validate', '--input', join(directory, 'missing.json')).status).toBe(3);
  });
  it('rejects final input/output symlinks and symlinked output parents', () => {
    const inputLink = join(directory, 'input-link.json'); symlinkSync(input, inputLink);
    expect(execute('validate', '--input', inputLink).status).toBe(3);
    const outputLink = join(directory, 'output-link.json'); symlinkSync(input, outputLink);
    expect(execute('run', '--input', input, '--output', outputLink).status).toBe(3);
    const real = join(directory, 'real'); mkdirSync(real); const link = join(directory, 'linked-parent'); symlinkSync(real, link);
    expect(execute('run', '--input', input, '--output', join(link, 'output.json')).status).toBe(3);
  });
  it('returns code 4 and retains explicit partial results on an event limit', () => {
    const model = JSON.parse(readFileSync(input, 'utf8')) as Architecture; model.simulation.budgets.maxEvents = 1;
    const path = join(directory, 'limited.json'); writeFileSync(path, JSON.stringify(model));
    const result = execute('run', '--input', path, '--json'); expect(result.status).toBe(4);
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: false, data: { status: 'limit-exceeded', cutoffReason: 'max-events' } });
  });
  it('builds draft HTML exclusively and publishes only matching reviewed version pairs', () => {
    const preview = join(directory, 'draft preview.html');
    const built = execute('build', '--input', input, '--output', preview, '--json'); expect(built.status).toBe(0);
    expect(JSON.parse(built.stdout)).toMatchObject({ ok: true, command: 'build', diagnostics: expect.arrayContaining([expect.objectContaining({ code: 'unreviewed-model' })]) });
    expect(readFileSync(preview, 'utf8')).toContain('data-file-hash='); expect(execute('build', '--input', input, '--output', preview).status).toBe(3);
    expect(execute('build', '--input', input).status).toBe(2);
    const outputRoot = join(directory, 'published'); expect(execute('publish', '--input', input, '--output-root', outputRoot).status).toBe(2);
    const model = JSON.parse(readFileSync(input, 'utf8')) as Architecture; model.assumptions.forEach(assumption => { assumption.accepted = true; });
    model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
    const reviewed = join(directory, 'reviewed.json'); writeFileSync(reviewed, canonicalJson(model));
    expect(execute('publish', '--input', reviewed, '--output-root', outputRoot, '--json').status).toBe(0);
    expect(readFileSync(join(outputRoot, 'v0001/architecture.json'), 'utf8')).toBe(canonicalJson(model));
    expect(execute('publish', '--input', reviewed, '--output-root', outputRoot).status).toBe(2);
  });
  it('serializes two real CLI publisher processes without overwriting a version', async () => {
    const model = JSON.parse(readFileSync(input, 'utf8')) as Architecture; model.assumptions.forEach(assumption => { assumption.accepted = true; });
    model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
    const source = join(directory, 'concurrent-reviewed.json'); const root = join(directory, 'concurrent-output'); const text = canonicalJson(model); writeFileSync(source, text);
    const launch = (): Promise<number | null> => new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [executable, 'publish', '--input', source, '--output-root', root], { stdio: 'ignore' }); child.once('error', reject); child.once('exit', resolve);
    });
    const codes = await Promise.all([launch(), launch()]); expect(codes.filter(code => code === 0)).toHaveLength(1); expect(codes.filter(code => code === 2 || code === 3)).toHaveLength(1);
    expect(readdirSync(root)).toEqual(['v0001']); expect(readFileSync(join(root, 'v0001/architecture.json'), 'utf8')).toBe(text);
  });
});

describe('scheduled jobs', () => {
  it('validates, runs and builds a 1.1.0 model', () => {
    const model = JSON.parse(readFileSync(input, 'utf8')) as Architecture;
    model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
    model.components.push({ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
    model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [] });
    model.schedules = [{ id: 'sync', targetId: 'job', execution: 'single', trigger: { kind: 'fixed-delay', initialDelayMs: 0, delayMs: 100 } }];
    const file = join(directory, 'scheduled.json'); writeFileSync(file, JSON.stringify(model));
    expect(execute('validate', '--input', file).status).toBe(0);
    const results = join(directory, 'scheduled-results.json');
    expect(execute('run', '--input', file, '--output', results).status).toBe(0);
    expect(JSON.parse(readFileSync(results, 'utf8'))).toMatchObject({ schedules: [{ scheduleId: 'sync', failed: 0 }] });
    expect(execute('build', '--input', file, '--output', join(directory, 'scheduled.html')).status).toBe(0);
  });
  it('publishes a 1.1.0 model only after approval', () => {
    const model = JSON.parse(readFileSync(input, 'utf8')) as Architecture;
    model.schemaVersion = '1.1.0'; model.engine.version = '1.1.0';
    model.components.push({ id: 'job', kind: 'processor', label: 'Job', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 1 } } });
    model.flows.push({ id: 'job_flow', entryComponentId: 'job', steps: [] });
    model.schedules = [{ id: 'sync', targetId: 'job', execution: 'per-instance', trigger: { kind: 'fixed-interval', initialDelayMs: 0, intervalMs: 100 }, overlap: { policy: 'skip' } }];
    const file = join(directory, 'scheduled-publish.json'); const root = join(directory, 'scheduled-publication');
    writeFileSync(file, canonicalJson(model));
    expect(execute('publish', '--input', file, '--output-root', root).status).toBe(2);
    for (const assumption of model.assumptions) assumption.accepted = true;
    model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-12-23T00:00:00Z' };
    const text = canonicalJson(model); writeFileSync(file, text);
    expect(execute('publish', '--input', file, '--output-root', root).status).toBe(0);
    expect(readFileSync(join(root, 'v0001/architecture.json'), 'utf8')).toBe(text);
  });
});
