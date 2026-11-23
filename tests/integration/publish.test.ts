import { mkdtemp, readFile, readdir, mkdir, writeFile, realpath, rm, symlink, rename, unlink, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { canonicalJson, modelHash } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { buildHtml, verifyHtml } from '../../packages/builder/src/index';
import { publish } from '../../packages/cli/src/publish';

const directories: string[] = [];
async function workspace(): Promise<string> { const path = await mkdtemp(join(await realpath(tmpdir()), 'architecture-simulation-publish-')); directories.push(path); return path; }
async function approved(version = 1): Promise<string> {
  const model = JSON.parse(await readFile('fixtures/valid/http-fixed.json', 'utf8')) as Architecture;
  model.modelVersion = version; model.assumptions.forEach(assumption => { assumption.accepted = true; });
  model.review = { status: 'approved', approvedModelHash: modelHash(model), approvedAt: '2026-11-12T00:00:00Z' };
  return canonicalJson(model);
}
afterEach(async () => { for (const directory of directories.splice(0)) await rm(directory, { recursive: true, force: true }); });

describe('immutable approved publication', () => {
  it('publishes complete pairs, keeps prior bytes, and selects max version plus one', async () => {
    const root = join(await workspace(), 'versions'); const text = await approved();
    await publish(text, root); const html = await readFile(join(root, 'v0001/simulation.html'), 'utf8'); verifyHtml(html, text);
    await rename(join(root, 'v0001'), join(root, 'v0003'));
    expect(await publish(await approved(4), root)).toMatchObject({ version: 4 });
    expect(await readFile(join(root, 'v0003/simulation.html'), 'utf8')).toBe(html);
    expect(await readdir(root)).toEqual(['v0003', 'v0004']);
  });
  it('requires approval, accepted assumptions, matching hash, and the exact next number', async () => {
    const root = join(await workspace(), 'versions'); const good = JSON.parse(await approved()) as Architecture;
    for (const mutate of [(m: Architecture) => { m.review = { status: 'draft', approvedAt: null, approvedModelHash: null }; }, (m: Architecture) => { m.assumptions[0]!.accepted = false; }, (m: Architecture) => { m.simulation.seed++; }, (m: Architecture) => { m.modelVersion = 2; }]) {
      const model = structuredClone(good); mutate(model); await expect(publish(canonicalJson(model), root)).rejects.toThrow();
    }
    expect(await readdir(root)).toEqual([]);
  });
  it('admits exactly one concurrent publisher and never replaces a published pair', async () => {
    const root = join(await workspace(), 'versions'); const text = await approved();
    const outcomes = await Promise.allSettled([publish(text, root), publish(text, root)]);
    expect(outcomes.filter(outcome => outcome.status === 'fulfilled')).toHaveLength(1);
    const original = await readFile(join(root, 'v0001/architecture.json'), 'utf8');
    await expect(publish(text, root)).rejects.toThrow(); expect(await readFile(join(root, 'v0001/architecture.json'), 'utf8')).toBe(original);
  });
  it('preserves unknown locks, crash staging, unknown files, and incomplete versions for recovery', async () => {
    const directory = await workspace(); const text = await approved();
    for (const name of ['.psim.lock', '.psim-stage-abandoned', 'unknown', 'v0001']) {
      const root = join(directory, name.replaceAll('.', '_')); await mkdir(root);
      if (name === '.psim-stage-abandoned' || name === 'v0001') await mkdir(join(root, name)); else await writeFile(join(root, name), 'keep');
      await expect(publish(text, root)).rejects.toThrow(); expect(await readdir(root)).toEqual([name]);
    }
  });
  it('cleans only owned staging files on IO failure and keeps all prior versions', async () => {
    const root = join(await workspace(), 'versions'); await publish(await approved(), root);
    await expect(publish(await approved(2), root, { beforeCommit: async () => { throw Object.assign(new Error('fault'), { code: 'EIO' }); } })).rejects.toThrow('fault');
    expect(await readdir(root)).toEqual(['v0001']);
  });
  it('rejects symlink roots, version entries, replacement roots, and staged file swaps', async () => {
    const directory = await workspace(); const text = await approved(); const real = join(directory, 'real'); await mkdir(real);
    const link = join(directory, 'link'); await symlink(real, link); await expect(publish(text, link)).rejects.toThrow();
    await symlink(real, join(real, 'v0001')); await expect(publish(text, real)).rejects.toThrow(); await unlink(join(real, 'v0001'));
    await expect(publish(text, real, { beforeCommit: async () => { await rename(real, join(directory, 'moved')); await symlink(join(directory, 'moved'), real); } })).rejects.toThrow();
    expect((await readdir(join(directory, 'moved'))).some(name => name.startsWith('.psim-stage-'))).toBe(true);
    const root = join(directory, 'swap'); const foreign = join(directory, 'foreign'); await writeFile(foreign, 'keep');
    await expect(publish(text, root, { beforeCommit: async () => {
      const stage = (await readdir(root)).find(name => name.startsWith('.psim-stage-'))!;
      await unlink(join(root, stage, 'architecture.json')); await symlink(foreign, join(root, stage, 'architecture.json'));
    } })).rejects.toThrow(); expect(await readFile(foreign, 'utf8')).toBe('keep'); expect(await readdir(root)).not.toContain('v0001');
  });
  it('rejects a target created while staging and a root writable by other users', async () => {
    const root = join(await workspace(), 'versions');
    await expect(publish(await approved(), root, { beforeCommit: () => mkdir(join(root, 'v0001')) })).rejects.toThrow('Version already exists');
    expect(await readdir(join(root, 'v0001'))).toEqual([]);
    const other = join(await workspace(), 'writable'); await mkdir(other); await chmod(other, 0o777); await expect(publish(await approved(), other)).rejects.toThrow('not writable');
  });
  it('generates reproducible HTML with no model text in scripts and rejects payload corruption', async () => {
    const text = await approved(); const html = buildHtml(text); expect(buildHtml(text)).toBe(html); expect(Buffer.byteLength(html)).toBeLessThan(5 * 1024 * 1024);
    expect(html).not.toContain('unsafe-eval'); expect(html).not.toContain('sourceMappingURL'); expect(() => verifyHtml(html, text + ' ')).toThrow();
  });
});
