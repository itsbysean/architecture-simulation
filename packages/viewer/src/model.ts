import { canonicalJson, modelHash, parseArchitecture, validateArchitecture } from '@architecture-simulation/contract';
import type { Architecture, Diagnostic, Distribution, Traffic } from '@architecture-simulation/contract';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export type EditResult = { ok: true; model: Architecture; changed: boolean } | { ok: false; diagnostics: Diagnostic[] };
const tokens = (path: string): string[] => path.slice(1).split('/').map(value => value.replaceAll('~1', '/').replaceAll('~0', '~'));
export function valueAt(model: unknown, path: string): unknown {
  if (path === '') return model;
  let value = model;
  for (const token of tokens(path)) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, token)) return undefined;
    value = (value as Record<string, unknown>)[token];
  }
  return value;
}

export class DraftModel {
  readonly original: Architecture;
  private current: Architecture;
  constructor(input: unknown) {
    const validation = validateArchitecture(input, 'execute');
    if (!validation.ok) throw new Error('Initial architecture is invalid.');
    this.original = clone(validation.model); this.current = clone(validation.model);
  }
  get model(): Architecture { return this.current; }
  get hash(): string { return modelHash(this.current); }
  restore(): Architecture { this.current = clone(this.original); return this.current; }
  import(bytes: Uint8Array): EditResult {
    const validation = parseArchitecture(bytes, 'execute');
    if (!validation.ok) return validation;
    this.current = clone(validation.model); return { ok: true, model: this.current, changed: true };
  }
  commit(path: string, value: unknown): EditResult {
    return this.apply([{ path, value }]);
  }
  apply(changes: { path: string; value: unknown }[]): EditResult {
    const candidate = clone(this.current);
    let changed = false;
    for (const { path, value } of changes) {
    const allowed = /^\/simulation\/(seed|durationMs|drainMs|sampleIntervalMs|budgets\/(maxEvents|maxActiveRoots|maxMessages))$/.test(path)
      || /^\/components\/(0|[1-9][0-9]*)\/config\/[a-zA-Z]+(?:\/[a-zA-Z]+)?$/.test(path)
      || /^\/workloads\/(0|[1-9][0-9]*)\/traffic(?:\/[a-zA-Z]+)?$/.test(path)
      || /^\/schedules\/(0|[1-9][0-9]*)\/(trigger\/(initialDelayMs|intervalMs|delayMs)|overlap\/maxPending)$/.test(path);
    const old = valueAt(this.current, path);
    if (!allowed || old === undefined || typeof old === 'string' || (typeof old !== 'number' && (old === null || typeof old !== 'object'))) {
      return { ok: false, diagnostics: [{ code: 'edit-path', path, message: 'Only existing numeric values, distributions, and traffic can be edited.', severity: 'error' }] };
    }
    if (old && typeof old === 'object' && !('kind' in old)) return { ok: false, diagnostics: [{ code: 'edit-path', path, message: 'This configuration is read-only.', severity: 'error' }] };
    const parts = tokens(path); const key = parts.pop()!;
    const parent = valueAt(candidate, `/${parts.map(token => token.replaceAll('~', '~0').replaceAll('/', '~1')).join('/')}`) as Record<string, unknown>;
    parent[key] = value;
    try { changed ||= canonicalJson(old) !== canonicalJson(value); } catch { changed = true; }
    for (const claim of candidate.claims) if (claim.path === path || claim.path.startsWith(`${path}/`) || path.startsWith(`${claim.path}/`)) {
      const oldPath = claim.path;
      if (valueAt(candidate, claim.path) === undefined) claim.path = path;
      claim.classification = 'assumed'; claim.note = `Edited in the simulator; unreviewed experiment. Original path: ${oldPath}. Original note: ${claim.note}`.slice(0, 4000);
    }
    }
    candidate.review = { status: 'draft', approvedModelHash: null, approvedAt: null };
    const validation = validateArchitecture(candidate);
    if (!validation.ok) return validation;
    if (!changed) return { ok: true, model: this.current, changed: false };
    this.current = candidate; return { ok: true, model: candidate, changed: true };
  }
}

export function distributionAs(kind: Distribution['kind'], current: Distribution): Distribution {
  const center = current.kind === 'fixed' ? current.valueMs : current.kind === 'uniform' ? (current.minMs + current.maxMs) / 2 : current.meanMs;
  const mean = Math.max(0.001, center);
  switch (kind) {
    case 'fixed': return { kind, valueMs: center };
    case 'uniform': return { kind, minMs: Math.max(0.001, mean / 2), maxMs: Math.min(3_600_000, mean * 1.5) };
    case 'lognormal': return { kind, meanMs: mean, stddevMs: mean / 5, maxMs: Math.min(3_600_000, mean * 10) };
  }
}
export function trafficAs(kind: Traffic['kind'], current: Traffic, durationMs: number): Traffic {
  const rate = current.kind === 'constant' ? current.rps : current.kind === 'ramp' ? (current.startRps + current.endRps) / 2 : current.baseRps;
  switch (kind) {
    case 'constant': return { kind, rps: rate };
    case 'ramp': return { kind, startRps: rate / 2, endRps: Math.min(100_000, rate * 1.5) };
    case 'spike': return { kind, baseRps: rate, peakRps: Math.min(100_000, rate * 3), startMs: durationMs / 3, endMs: durationMs * 2 / 3 };
  }
}
