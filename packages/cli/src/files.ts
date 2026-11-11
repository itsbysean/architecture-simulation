import { constants } from 'node:fs';
import { lstat, open, unlink } from 'node:fs/promises';
import { dirname, join, parse, relative, resolve, sep } from 'node:path';

export class FileConflictError extends Error {}

/** No symlinks in selected output paths. Use physical paths for OS aliases such as /tmp. */
export async function assertDirectoryPath(path: string): Promise<void> {
  const absolute = resolve(path); const root = parse(absolute).root;
  let current = root;
  for (const segment of relative(root, absolute).split(sep).filter(Boolean)) {
    current = join(current, segment);
    const info = await lstat(current);
    if (info.isSymbolicLink() || !info.isDirectory()) throw new FileConflictError('Output parents must be real directories.');
  }
}

export async function readModelBytes(path: string, maximumBytes: number): Promise<Uint8Array> {
  const selected = await lstat(path);
  if (selected.isSymbolicLink() || !selected.isFile()) throw new FileConflictError('Input must be a regular file.');
  const handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const info = await handle.stat();
    if (!info.isFile() || selected.dev !== info.dev || selected.ino !== info.ino) throw new FileConflictError('Input identity changed while opening.');
    if (info.size > maximumBytes) throw new InputSizeError();
    return await handle.readFile();
  } finally { await handle.close(); }
}
export class InputSizeError extends Error {}

export async function writeNewFile(path: string, content: string): Promise<void> {
  const absolute = resolve(path);
  await assertDirectoryPath(dirname(absolute));
  const handle = await open(absolute, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0), 0o600);
  const owned = await handle.stat();
  try { await handle.writeFile(content, 'utf8'); await handle.sync(); }
  catch (error) {
    await handle.close();
    const current = await lstat(absolute).catch(() => null);
    if (current && current.dev === owned.dev && current.ino === owned.ino && !current.isSymbolicLink()) await unlink(absolute);
    throw error;
  }
  await handle.close();
}
