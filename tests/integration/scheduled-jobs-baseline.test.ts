import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, fileHash, modelHash, parseArchitecture } from '@architecture-simulation/contract';
import { runSimulation } from '../../packages/engine/src/index';

interface Case { path: string; fileSha256: string; modelHash: string; resultSha256: string; status: string; offered: number; httpSucceeded: number; e2eSucceeded: number }
const read = (path: string): Buffer => readFileSync(new URL(`../../${path}`, import.meta.url));
const baseline = JSON.parse(read('tests/oracles/scheduled-jobs-baseline.json').toString('utf8')) as { cases: Case[] };

// Never regenerate the baseline to make this pass: a difference changes approved 1.0.0 behavior.
describe('1.0.0 compatibility baseline for scheduled jobs', () => {
  it.each(baseline.cases)('$path keeps its bytes, hash and result', recorded => {
    const bytes = read(recorded.path);
    expect(fileHash(bytes)).toBe(recorded.fileSha256);
    const parsed = parseArchitecture(bytes);
    if (!parsed.ok) throw new Error('Baseline model is invalid.');
    expect(modelHash(parsed.model)).toBe(recorded.modelHash);
    const result = runSimulation(parsed.model);
    expect(fileHash(canonicalJson(result))).toBe(recorded.resultSha256);
    expect([result.status, result.http.offered, result.http.succeeded, result.e2e.succeeded])
      .toEqual([recorded.status, recorded.offered, recorded.httpSucceeded, recorded.e2eSucceeded]);
  }, 120_000);
});
