import { constants } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readdir, readFile, realpath, rename, rmdir, unlink } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { buildHtml, verifyHtml } from '@architecture-simulation/builder';
import { canonicalJson, parseArchitecture } from '@architecture-simulation/contract';
import { assertDirectoryPath, assertNotInstalledSkill, FileConflictError, writeNewFile } from './files';

export class PublicationInputError extends Error {}
const same = (a: Stats, b: Stats): boolean => a.dev === b.dev && a.ino === b.ino && !b.isSymbolicLink();
export interface PublicationHooks { beforeCommit?: () => Promise<void> }

/** One cooperative publisher per private, owned output root. Unknown artifacts block recovery. */
export async function publish(text: string, selectedRoot: string, hooks: PublicationHooks = {}): Promise<{ version: number; directory: string }> {
  const parsed = parseArchitecture(text, 'publish');
  if (!parsed.ok) throw new PublicationInputError('Publication requires approved, matching review and accepted assumptions.');
  const root = resolve(selectedRoot);
  assertNotInstalledSkill(root);
  await assertDirectoryPath(dirname(root));
  try { await mkdir(root, { mode: 0o700 }); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  await assertDirectoryPath(root);
  const rootInfo = await lstat(root);
  if ((process.getuid && rootInfo.uid !== process.getuid()) || (rootInfo.mode & 0o022) !== 0 || await realpath(root) !== root) throw new FileConflictError('Output root must be owned, physical, and not writable by other users.');
  const assertRoot = async (): Promise<void> => {
    await assertDirectoryPath(root);
    const now = await lstat(root);
    if (!same(rootInfo, now) || (now.mode & 0o022) !== 0) throw new FileConflictError('Output root changed.');
  };
  const lockPath = join(root, '.psim.lock');
  const lock = await open(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600);
  const lockInfo = await lock.stat(); const token = randomUUID(); let stage: string | undefined; let stageInfo: Stats | undefined;
  const ownedFiles = new Map<string, Stats>();
  try {
    await lock.writeFile(canonicalJson({ token, pid: process.pid })); await lock.sync();
    const names = await readdir(root); const versions: number[] = [];
    for (const name of names) {
      if (name === '.psim.lock') continue;
      if (name.startsWith('.psim-stage-')) throw new FileConflictError('Crash staging found. Preserve it; inspect both files and move the staging directory aside before retrying.');
      if (!/^v[0-9]{4,}$/.test(name)) throw new FileConflictError('Unknown output-root entry. Select a dedicated output root.');
      const version = Number(name.slice(1));
      if (!Number.isSafeInteger(version) || version < 1 || name !== `v${String(version).padStart(4, '0')}`) throw new FileConflictError('Invalid version directory.');
      const directory = join(root, name); await assertDirectoryPath(directory);
      const children = await readdir(directory);
      if (children.length !== 2 || !children.includes('architecture.json') || !children.includes('simulation.html')) throw new FileConflictError('Existing version pair is incomplete or contains unknown files.');
      for (const child of children) { const info = await lstat(join(directory, child)); if (!info.isFile() || info.isSymbolicLink()) throw new FileConflictError('Existing version contains an unsafe file.'); }
      versions.push(version);
    }
    const version = Math.max(0, ...versions) + 1;
    if (parsed.model.modelVersion !== version) throw new PublicationInputError(`Candidate modelVersion must equal the next version ${version}.`);
    await assertRoot();
    stage = await mkdtemp(join(root, '.psim-stage-')); stageInfo = await lstat(stage);
    const html = buildHtml(text);
    await writeNewFile(join(stage, 'architecture.json'), text);
    ownedFiles.set('architecture.json', await lstat(join(stage, 'architecture.json')));
    await writeNewFile(join(stage, 'simulation.html'), html);
    ownedFiles.set('simulation.html', await lstat(join(stage, 'simulation.html')));
    const stagedText = await readFile(join(stage, 'architecture.json'), 'utf8');
    verifyHtml(await readFile(join(stage, 'simulation.html'), 'utf8'), stagedText);
    if (stagedText !== text || !parseArchitecture(stagedText, 'publish').ok) throw new FileConflictError('Staged pair failed validation.');
    if (hooks.beforeCommit) await hooks.beforeCommit();
    await assertRoot();
    if (!same(stageInfo, await lstat(stage))) throw new FileConflictError('Staging identity changed.');
    const finalNames = await readdir(stage);
    if (finalNames.length !== 2) throw new FileConflictError('Staging contains unknown files.');
    for (const [name, info] of ownedFiles) if (!same(info, await lstat(join(stage, name)))) throw new FileConflictError('Staged file identity changed.');
    const finalText = await readFile(join(stage, 'architecture.json'), 'utf8');
    if (finalText !== text) throw new FileConflictError('Staged model changed.');
    verifyHtml(await readFile(join(stage, 'simulation.html'), 'utf8'), finalText);
    const stageHandle = await open(stage, constants.O_RDONLY);
    try { await stageHandle.sync(); } finally { await stageHandle.close(); }
    const directory = join(root, `v${String(version).padStart(4, '0')}`);
    if (await lstat(directory).then(() => true, error => { if (error.code === 'ENOENT') return false; throw error; })) throw new FileConflictError('Version already exists.');
    const currentLock = await lstat(lockPath);
    if (!same(lockInfo, currentLock)) throw new FileConflictError('Publication lock changed.');
    await rename(stage, directory); stage = undefined;
    const directoryHandle = await open(root, constants.O_RDONLY);
    try { await directoryHandle.sync(); } finally { await directoryHandle.close(); }
    return { version, directory };
  } finally {
    await lock.close();
    // Never follow replacement paths or remove unknown files during cleanup.
    if (same(rootInfo, await lstat(root).catch(() => rootInfo)) && await realpath(root).catch(() => '') === root) {
      if (stage && stageInfo && same(stageInfo, await lstat(stage).catch(() => rootInfo))) {
        for (const name of ['architecture.json', 'simulation.html']) {
          const file = join(stage, name); const info = await lstat(file).catch(() => null);
          const owned = ownedFiles.get(name);
          if (info?.isFile() && owned && same(owned, info)) await unlink(file);
        }
        await rmdir(stage).catch(() => undefined);
      }
      if (same(lockInfo, await lstat(lockPath).catch(() => rootInfo))) await unlink(lockPath);
    }
  }
}
