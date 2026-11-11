import { cpus, totalmem, platform, release, arch } from 'node:os';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const testRequire = createRequire(require.resolve('@playwright/test/package.json'));
const playwrightRequire = createRequire(testRequire.resolve('playwright/package.json'));
const browserMetadata = JSON.parse(readFileSync(new URL('browsers.json', pathToFileURL(playwrightRequire.resolve('playwright-core/package.json'))), 'utf8'));
console.log(JSON.stringify({
  node: process.version,
  platform: platform(),
  release: release(),
  arch: arch(),
  cpu: cpus()[0]?.model ?? null,
  logicalCpus: cpus().length,
  ramBytes: totalmem(),
  playwright: require('@playwright/test/package.json').version,
  browsers: browserMetadata.browsers.map(({ name, browserVersion, revision }) => ({ name, browserVersion, revision }))
}, null, 2));
