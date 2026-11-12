import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const { buildHtml } = await import('../artifacts/m9-task06/after/builder.mjs');
const out = 'artifacts/m9-task06/after'; const text = await readFile('artifacts/m9-task06/fixtures/wire-pressure.json', 'utf8'); const html = buildHtml(text);
const probe = /<script>([\s\S]*?)<\/script>/.exec(await readFile(`${out}/prompt-v1.probe.html`, 'utf8'))[1]; const normal = /<script>([\s\S]*?)<\/script>/.exec(html)[1]; const sha = value => createHash('sha256').update(value).digest('base64');
await writeFile(`${out}/wire-pressure.html`, html); await writeFile(`${out}/wire-pressure.probe.html`, html.replace(normal, probe).replace(`sha256-${sha(normal)}`, `sha256-${sha(probe)}`));
