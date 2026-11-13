// Task01 document/design verification only; never builds or changes product assets.
import { readFile, writeFile, stat, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { dirname, resolve, relative } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const read = path => readFile(resolve(root, path));
const json = async path => JSON.parse(await read(path));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const base = await json('artifacts/m10-task01/baseline.json');
const protectedFiles = [];
for (const [path, expected] of Object.entries(base.files)) {
  const bytes = await read(path);
  protectedFiles.push({ path, bytes: bytes.length, sha256: sha(bytes), pass: sha(bytes) === expected });
}
const historicalFiles = [];
for (const row of base.historicalProtection.files) { const bytes = await read(row.path); historicalFiles.push({ path: row.path, bytes: bytes.length, sha256: sha(bytes), pass: sha(bytes) === row.sha256 }); }
const approved = historicalFiles.filter(row => /^artifacts\/host-acceptance\/published\/(prompt\/v0001|repository\/v000[12])\/(architecture.json|simulation.html)$/.test(row.path));
const tokens = await json('docs/m10/tokens.json');
const luminance = hex => {
  const rgb = hex.slice(1).match(/../g).map(n => parseInt(n, 16) / 255).map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
const contrasts = [];
const checkColor = (label, foreground, background, minimum) => {
  const ratio = contrast(foreground, background);
  contrasts.push({ label, foreground, background, ratio, minimum, pass: ratio >= minimum });
};
for (const text of ['text', 'secondary', 'muted']) for (const surface of ['background', 'surface', 'surface-alt']) checkColor(`${text} on ${surface}`, tokens.colors[text], tokens.colors[surface], 4.5);
checkColor('Run white label', '#ffffff', tokens.colors.primary, 4.5);
for (const name of ['control-border', 'focus', 'edge', 'primary']) for (const surface of ['surface', 'background', 'primary-soft']) checkColor(`${name} on ${surface}`, tokens.colors[name], tokens.colors[surface], 3);
for (const name of ['success', 'warning', 'failure']) checkColor(`${name} text`, tokens.colors[name], tokens.colors.surface, 4.5);
for (const [kind, entry] of Object.entries(tokens.kinds)) {
  checkColor(`${kind} accent on tile`, entry.accent, entry.surface, 4.5);
  checkColor(`${kind} accent on white`, entry.accent, '#ffffff', 4.5);
}
const docs = ['HANDOVER.md', 'README.md', 'docs/PROGRESS.md', 'docs/m10/DESIGN.md', 'docs/m10/PLAN.md', 'docs/m10/reference/README.md', 'docs/m10/prototype/README.md', 'docs/verification/M10-TASK01.md'];
const links = [];
for (const path of docs) {
  const text = (await read(path)).toString();
  for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
    const href = match[1];
    if (/^(https?:|#|mailto:)/.test(href)) continue;
    const target = resolve(root, dirname(path), decodeURIComponent(href.split('#')[0]));
    let pass = false;
    try { pass = (await stat(target)).isFile() || (await stat(target)).isDirectory(); } catch { /* missing is reported */ }
    links.push({ source: path, href, target: relative(root, target), pass });
  }
}
const html = (await read('docs/m10/prototype/studio.html')).toString();
const css = /<style>([\s\S]*?)<\/style>/.exec(html)[1];
const styleHash = createHash('sha256').update(css).digest('base64');
const icons = (await read('docs/m10/icons.svg')).toString();
const iconIds = [...icons.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]);
const tokenValuesInPrototype = Object.entries(tokens.colors).every(([key, value]) => css.includes(`--psim-${key}:${value};`));
const symbolDefinitionsInPrototype = icons.split('<defs>')[1].split('</defs>')[0].trim();
const preview = { bytes: Buffer.byteLength(html), sha256: sha(html), noScripts: !/<script\b/i.test(html), noInlineStyleAttributes: !/\sstyle\s*=/i.test(html), hashedCss: html.includes(`style-src 'sha256-${styleHash}'`), noExternalResources: !/(?:src|href)="(?:https?:|\/\/)/i.test(html), tokenValuesInPrototype, symbolsMatch: html.includes(symbolDefinitionsInPrototype), noActiveParticles: !/class="flow-particle"/.test(html) };
const reference = await read('docs/m10/reference/psim-studio-viewer.jpg');
const referenceSha = '1539ab8db5f6365cca19a90954c743055714f31f8cf9af7232d2a1945c19635b';
const design = (await read('docs/m10/DESIGN.md')).toString();
const mappingSection = design.split('## 9. Existing feature mapping')[1].split('## 10.')[0];
const mappingRows = mappingSection.split('\n').filter(line => line.startsWith('|')).length - 2;
const browser = await json('artifacts/m10-task01/browser-checks.json');
const browserPass = browser.results.length === 12 && browser.results.every(r => r.errors.length === 0 && r.external.length === 0 && r.violations.length === 0 && r.skipFocused && r.detailsOpens && r.layout.documentWidth <= r.width);
const artifactFiles = [];
for (const name of await readdir(resolve(root, 'artifacts/m10-task01/screenshots'))) {
  if (name.startsWith('webkit')) continue; // WebKit screenshot helper adds CSS blocked by the correct CSP.
  const path = `artifacts/m10-task01/screenshots/${name}`; const bytes = await read(path);
  artifactFiles.push({ path, bytes: bytes.length, sha256: sha(bytes) });
}
const changedTracked = execFileSync('git', ['diff', '--name-only', base.commit], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const allowedTracked = new Set(['HANDOVER.md', 'README.md', 'docs/PROGRESS.md']);
const result = {
  scope: 'M10-Task01 documents/design assets only; static prototype checks are not production runtime E2E',
  baselineCommit: base.commit,
  preservation: { count: protectedFiles.length, pass: protectedFiles.every(r => r.pass), files: protectedFiles },
  historicalProtection: { count: historicalFiles.length, pass: historicalFiles.every(r => r.pass), source: base.historicalProtection.source, files: historicalFiles },
  approvedOutputs: { count: approved.length, pass: approved.length === 6 && approved.every(r => r.pass), files: approved },
  existingTrackedChanges: { paths: changedTracked, pass: changedTracked.every(p => allowedTracked.has(p) || p.startsWith('docs/m10/') || p.startsWith('artifacts/m10-task01/') || p === 'docs/verification/M10-TASK01.md' || p === 'docs/verification/m10-task01-checks.json') },
  reference: { bytes: reference.length, sha256: sha(reference), pass: sha(reference) === referenceSha },
  tokens: { kindCount: Object.keys(tokens.kinds).length, icons: iconIds, contrasts, pass: iconIds.length === 12 && Object.values(tokens.kinds).every(k => iconIds.includes(k.icon)) && contrasts.every(r => r.pass) },
  mappingRows,
  links: { count: links.length, pass: links.every(r => r.pass), rows: links },
  preview,
  browser: { cases: browser.results.length, pass: browserPass, evidence: 'artifacts/m10-task01/browser-checks.json', screenshots: artifactFiles },
  regression: { command: 'NPM_CONFIG_CACHE=/tmp/psim-npm-cache npx --offline -y pnpm@12.18.0 exec vitest run --project integration tests/integration/playback.test.ts tests/integration/particles.test.ts tests/integration/visualization.test.ts', evidence: 'artifacts/m10-task01/regression.log', pass: (await read('artifacts/m10-task01/regression.log')).toString().includes('Tests  13 passed (13)') },
};
result.pass = result.preservation.pass && result.historicalProtection.pass && result.approvedOutputs.pass && result.existingTrackedChanges.pass && result.reference.pass && result.tokens.pass && result.links.pass && browserPass && result.regression.pass && Object.entries(preview).every(([key, value]) => key === 'bytes' || key === 'sha256' || value === true);
await writeFile(resolve(root, 'docs/verification/m10-task01-checks.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ pass: result.pass, protected: result.preservation.count, approved: approved.length, links: links.length, missingLinks: links.filter(r => !r.pass), contrastFailures: contrasts.filter(r => !r.pass), mappingRows, preview, browserPass, regressionPass: result.regression.pass }, null, 2));
if (!result.pass) process.exitCode = 1;
