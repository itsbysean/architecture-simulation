import { readFile, writeFile } from 'node:fs/promises';
import { compile } from 'json-schema-to-typescript';

const schema = JSON.parse(await readFile(new URL('../packages/contract/schema/architecture.schema.json', import.meta.url), 'utf8'));
const target = new URL('../packages/contract/src/generated/architecture.ts', import.meta.url);
const output = await compile(schema, 'Architecture', {
  bannerComment: '/* Generated from architecture.schema.json. Run pnpm generate:types. */',
  additionalProperties: false,
  declareExternallyReferenced: true,
  enableConstEnums: false,
  format: true,
  style: { singleQuote: true }
});
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== output) {
    console.error('Generated contract types are stale. Run pnpm generate:types.');
    process.exitCode = 1;
  }
} else {
  await writeFile(target, output);
}
