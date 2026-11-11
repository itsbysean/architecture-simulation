import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { schemaForCompiler } from '../packages/contract/src/schema-compiler.ts';

const require = createRequire(new URL('../packages/contract/package.json', import.meta.url));
const Ajv = require('ajv/dist/2020.js').default;
const standalone = require('ajv/dist/standalone/index.js').default;
for (const name of ['architecture', 'result']) {
  const schema = JSON.parse(await readFile(new URL(`../packages/contract/schema/${name}.schema.json`, import.meta.url), 'utf8'));
  const ajv = new Ajv({ allErrors: true, strict: true, strictNumbers: true, ownProperties: true, discriminator: true, code: { source: true, esm: true } });
  const source = standalone(ajv, ajv.compile(schemaForCompiler(schema)));
  const built = await build({ stdin: { contents: source, resolveDir: fileURLToPath(new URL('../packages/contract', import.meta.url)) }, bundle: true, write: false, platform: 'neutral', format: 'esm', target: 'es2023', minify: true, legalComments: 'none' });
  const output = `// Generated from ${name}.schema.json. Run pnpm generate:validators.\n${built.outputFiles[0].text}`;
  const target = new URL(`../packages/contract/src/generated/${name}-validator.mjs`, import.meta.url);
  if (process.argv.includes('--check')) {
    if (await readFile(target, 'utf8') !== output) { console.error(`Generated ${name} validator is stale.`); process.exitCode = 1; }
  } else await writeFile(target, output);
}
