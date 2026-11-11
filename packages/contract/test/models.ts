import { readFileSync } from 'node:fs';
import type { Architecture } from '../src/index';

export function fixture(name = 'http-fixed'): Architecture {
  return JSON.parse(readFileSync(new URL(`../../../fixtures/valid/${name}.json`, import.meta.url), 'utf8')) as Architecture;
}
