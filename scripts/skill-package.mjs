import { build } from 'esbuild';
import { Buffer } from 'node:buffer';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { viewerAssets } from './generate-assets.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = join(root, 'skill-src/architecture-simulation');
export const distribution = join(root, 'skills/architecture-simulation');
async function inventory(directory) {
  const files = [];
  for (const name of await readdir(directory)) {
    const path = join(directory, name); const info = await lstat(path);
    if (info.isSymbolicLink()) throw new Error('Skill distribution cannot contain symlinks.');
    if (info.isDirectory()) files.push(...(await inventory(path)).map(child => `${name}/${child}`));
    else if (info.isFile()) files.push(name); else throw new Error('Unexpected distribution file type.');
  }
  return files.sort();
}
export async function checkSkill(directory) {
  const files = await inventory(directory);
  if (!files.includes('SKILL.md') || files.filter(file => file.endsWith('/SKILL.md')).length || files.filter(file => file.startsWith('scripts/')).join() !== 'scripts/architecture-simulation.mjs') throw new Error('Skill must have one entrypoint and one executable.');
  for (const file of files) if (file !== 'SKILL.md' && file !== 'scripts/architecture-simulation.mjs' && !/^references\/[^/]+\.md$/.test(file)) throw new Error(`Unexpected packaged file: ${file}`);
  const entry = await readFile(join(directory, 'SKILL.md'), 'utf8');
  if (!/^---\nname: architecture-simulation\ndescription: .+\n---\n/.test(entry)) throw new Error('Invalid Skill frontmatter.');
  for (const file of files.filter(file => file.endsWith('.md'))) {
    const content = await readFile(join(directory, file), 'utf8');
    for (const link of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(link[1])) continue;
      const target = resolve(directory, dirname(file), link[1].split('#')[0]);
      if (relative(directory, target).startsWith('..') || !(await lstat(target)).isFile()) throw new Error(`Broken packaged reference: ${file}`);
    }
  }
  const executable = join(directory, 'scripts/architecture-simulation.mjs'); const code = await readFile(executable, 'utf8');
  if (code.includes(root) || /(?:\/\/[#@]\s*sourceMappingURL=|\/\*[#@]\s*sourceMappingURL=)|__require\(|Dynamic require of /.test(code) || Buffer.byteLength(code) > 5 * 1024 * 1024) throw new Error('Bundle path, dynamic require, source map, or size violation.');
  execFileSync(process.execPath, [executable, '--version'], { cwd: directory, env: { ...process.env, NODE_PATH: '' }, stdio: 'pipe' });
  return files;
}
export async function buildSkill(target) {
  execFileSync(process.execPath, ['scripts/generate-validators.mjs', '--check'], { cwd: root, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/generate-assets.mjs', '--check'], { cwd: root, stdio: 'inherit' });
  await mkdir(join(target, 'scripts'), { recursive: true }); await mkdir(join(target, 'references'), { recursive: true });
  await cp(join(source, 'references'), join(target, 'references'), { recursive: true });
  await cp(join(source, 'SKILL.template.md'), join(target, 'SKILL.md'));
  const { notices } = await viewerAssets(); await writeFile(join(target, 'references/third-party-notices.md'), `# Licenses and third-party notices\n\n${notices}`);
  const result = await build({ absWorkingDir: root, entryPoints: ['packages/cli/src/main.ts'], outfile: join(target, 'scripts/architecture-simulation.mjs'), bundle: true, splitting: false, format: 'esm', platform: 'node', target: 'node24', minify: true, legalComments: 'none', metafile: true, banner: { js: `/*! ${notices.replaceAll('*/', '* /')} */` } });
  for (const output of Object.values(result.metafile.outputs)) for (const dependency of output.imports) if (dependency.external && !isBuiltin(dependency.path)) throw new Error(`External runtime import: ${dependency.path}`);
  return checkSkill(target);
}
async function equalDirectories(a, b) {
  const names = await inventory(a); const other = await inventory(b);
  if (JSON.stringify(names) !== JSON.stringify(other)) throw new Error('Distribution file inventory is stale.');
  for (const name of names) if (!(await readFile(join(a, name))).equals(await readFile(join(b, name)))) throw new Error(`Distribution is stale: ${name}`);
}
async function main(mode) {
  const temporary = await mkdtemp(join(tmpdir(), 'architecture-simulation-skill-'));
  try {
    const first = join(temporary, 'first'); await buildSkill(first);
    if (mode === 'verify') {
      const second = join(temporary, 'second'); await buildSkill(second);
      await equalDirectories(first, second); await equalDirectories(first, distribution);
      console.log('Two clean builds and committed distribution are byte-identical.');
    } else if (mode === 'publish') {
      await mkdir(dirname(distribution), { recursive: true });
      const staging = await mkdtemp(join(dirname(distribution), '.psim-package-'));
      const candidate = join(staging, 'candidate'); const backup = join(staging, 'previous');
      try {
        await cp(first, candidate, { recursive: true }); await checkSkill(candidate);
        const exists = await lstat(distribution).then(() => true, () => false);
        if (exists) { await checkSkill(distribution); await rename(distribution, backup); }
        try { await rename(candidate, distribution); } catch (error) { if (exists) await rename(backup, distribution); throw error; }
      } finally { await rm(staging, { recursive: true, force: true }); }
      console.log('Updated local skills/architecture-simulation; no remote publication.');
    } else if (mode === 'build') {
      const output = join(root, 'dist/skill/architecture-simulation'); await rm(output, { recursive: true, force: true }); await cp(first, output, { recursive: true });
      console.log('Validated staging Skill at dist/skill/architecture-simulation.');
    } else throw new Error('Expected build, publish, or verify.');
  } finally { await rm(temporary, { recursive: true, force: true }); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv[2]);
