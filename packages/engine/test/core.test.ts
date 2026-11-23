import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ArrivalSchedule, arrivalTimeUs, compileDistribution, EventHeap, EventKernel, fnv1a, portableCos, portableExp, portableLog, portableLog1p, portableSqrt, RandomStream, RandomStreams, StateBudgets } from '../src/index';
import type { TraceEvent } from '../src/index';
import type { Traffic, Workload } from '@architecture-simulation/contract';

const oracle = JSON.parse(readFileSync(new URL('../../../tests/oracles/core-v1.json', import.meta.url), 'utf8')) as {
  random: { seed: number; uint32: number[] }[];
  fnv: { text: string; hash: number }[];
  log: { input: number; expected: number }[];
  exp: { input: number; expected: number }[];
  sqrt: { input: number; expected: number }[];
  cos: { input: number; expected: number }[];
};

describe('event heap and integer clock', () => {
  it('orders time, priority, and sequence regardless of insertion order', () => {
    const heap = new EventHeap<TraceEvent>();
    for (const [timeUs, priority, sequence] of [[10, 3, 1], [11, 0, 2], [10, 0, 4], [10, 0, 3], [9, 2, 5]] as const) heap.push({ timeUs, priority, sequence, label: '' });
    expect(Array.from({ length: 5 }, () => heap.pop()?.sequence)).toEqual([5, 3, 4, 1, 2]);
    expect(heap.pop()).toBeUndefined();
  });
  it.each([1, 2, 7, 10_000])('matches a same-time golden trace with batch size %s', batch => {
    const trace: string[] = []; const kernel = new EventKernel(1000, 100, event => trace.push(event.label));
    kernel.schedule(100, 2, () => {}, 'arrival');
    kernel.schedule(100, 3, () => {}, 'snapshot');
    kernel.schedule(100, 0, () => {
      kernel.schedule(100, 1, () => { kernel.schedule(100, 0, () => {}, 'nested-completion'); }, 'allocate');
      kernel.schedule(100, 0, () => {}, 'release');
    }, 'complete');
    while (!kernel.terminal) { kernel.batch(batch); kernel.pause(); expect(kernel.batch(batch)).toBe(0); kernel.resume(); }
    expect(trace).toEqual(['complete', 'release', 'allocate', 'nested-completion', 'arrival', 'snapshot']);
    expect(kernel.cutoffReason).toBe('empty');
  });
  it('includes cutoff completions and excludes later events', () => {
    const calls: number[] = []; const kernel = new EventKernel(10, 100);
    kernel.schedule(10, 0, () => calls.push(10)); kernel.schedule(11, 0, () => calls.push(11));
    kernel.batch(); expect(calls).toEqual([10]); expect(kernel.nowUs).toBe(10); expect(kernel.cutoffReason).toBe('drain');
  });
  it('marks limits and cancellation as partial, and releases pending callbacks', () => {
    const limited = new EventKernel(100, 1);
    limited.schedule(1, 0, () => {}); limited.schedule(2, 0, () => {}); limited.batch();
    expect([limited.state, limited.cutoffReason, limited.nowUs, limited.pendingEvents]).toEqual(['limit-exceeded', 'max-events', 1, 0]);
    const cancelled = new EventKernel(100, 100); cancelled.schedule(10, 0, () => {}); cancelled.cancel();
    expect([cancelled.state, cancelled.batch(), cancelled.pendingEvents]).toEqual(['cancelled', 0, 0]);
  });
  it('rejects unsafe or backward clocks and oversized batches', () => {
    const kernel = new EventKernel(100, 100);
    expect(() => kernel.schedule(0.5, 0, () => {})).toThrow();
    expect(() => kernel.schedule(Number.MAX_SAFE_INTEGER + 1, 0, () => {})).toThrow();
    expect(() => kernel.batch(10001)).toThrow();
    kernel.schedule(10, 0, () => {}); kernel.batch(1);
    expect(() => kernel.schedule(9, 0, () => {})).toThrow();
  });
  it('stops when real work is empty even if sampling events remain', () => {
    const kernel = new EventKernel(100, 100);
    kernel.schedule(5, 0, () => kernel.finish()); kernel.schedule(100, 3, () => { throw new Error('Must not retain snapshot work.'); });
    kernel.batch(); expect([kernel.state, kernel.nowUs, kernel.pendingEvents]).toEqual(['completed', 5, 0]);
  });
  it('limits live roots/messages atomically and releases reusable state', () => {
    const reasons: string[] = []; const budgets = new StateBudgets({ maxActiveRoots: 2, maxMessages: 3 }, reason => reasons.push(reason));
    expect(budgets.reserve('roots', 2)).toBe(true); expect(budgets.reserve('roots')).toBe(false);
    expect(budgets.activeRoots).toBe(2); budgets.release('roots'); expect(budgets.reserve('roots')).toBe(true);
    expect(budgets.reserve('messages', 2)).toBe(true); expect(budgets.reserve('messages', 2)).toBe(false);
    expect(budgets.activeMessages).toBe(2); expect(reasons).toEqual(['max-active-roots', 'max-messages']);
    expect(() => budgets.release('messages', 3)).toThrow();
  });
});

describe('portable PRNG and math', () => {
  for (const vector of oracle.random) it(`matches independent uint32 seed ${vector.seed}`, () => {
    const random = new RandomStream(vector.seed);
    expect(vector.uint32.map(() => random.nextUint32())).toEqual(vector.uint32);
  });
  for (const vector of oracle.fnv) it(`matches independent UTF-8 FNV ${JSON.stringify(vector.text)}`, () => expect(fnv1a(vector.text)).toBe(vector.hash));
  it('replaces lone surrogates consistently with UTF-8', () => expect(fnv1a('\ud800')).toBe(fnv1a('�')));
  for (const [name, calculate] of [['log', portableLog], ['exp', portableExp], ['sqrt', portableSqrt], ['cos', portableCos]] as const) {
    for (const vector of oracle[name]) it(`matches high-precision ${name}(${vector.input})`, () => {
      const actual = calculate(vector.input);
      const tolerance = name === 'cos' ? 8e-16 : Math.max(Number.MIN_VALUE, Math.abs(vector.expected) * 8e-15);
      expect(Math.abs(actual - vector.expected)).toBeLessThanOrEqual(tolerance);
    });
  }
  it('retains small log1p arguments and math endpoints', () => {
    expect(portableLog1p(1e-20)).toBe(1e-20);
    expect(portableLog(0)).toBe(-Infinity); expect(portableLog(-1)).toBeNaN();
    expect(portableExp(-Infinity)).toBe(0); expect(portableExp(Infinity)).toBe(Infinity);
    expect(portableSqrt(0)).toBe(0); expect(portableSqrt(-1)).toBeNaN();
  });
  it('keeps purpose and component streams independent, with open uniform endpoints', () => {
    const a = new RandomStreams(42); const b = new RandomStreams(42);
    a.get('api', 'flow', '', 'cache-hit').nextUint32();
    expect(a.get('api', 'flow', '', 'processing').nextUint32()).toBe(b.get('api', 'flow', '', 'processing').nextUint32());
    for (let i = 0; i < 1000; i++) { const u = a.get('api', 'flow', '', 'uniform').uniform(); expect(u).toBeGreaterThan(0); expect(u).toBeLessThan(1); }
  });
});

describe('processing distributions', () => {
  it('supports Fixed, minimum clamping, and LB-only zero', () => {
    const random = new RandomStream(1);
    expect(compileDistribution({ kind: 'fixed', valueMs: 2 })(random)).toEqual({ timeUs: 2000, clamped: false });
    expect(compileDistribution({ kind: 'fixed', valueMs: 0.0001 })(random)).toEqual({ timeUs: 1, clamped: true });
    expect(compileDistribution({ kind: 'fixed', valueMs: 0 }, true)(random)).toEqual({ timeUs: 0, clamped: false });
  });
  it('makes Lognormal stddev zero equivalent to Fixed without consuming randomness', () => {
    const a = new RandomStream(42); const b = new RandomStream(42);
    expect(compileDistribution({ kind: 'lognormal', meanMs: 3, stddevMs: 0, maxMs: 10 })(a)).toEqual(compileDistribution({ kind: 'fixed', valueMs: 3 })(b));
    expect(a.nextUint32()).toBe(b.nextUint32());
  });
  it('maps Uniform values with an independent integer PRNG vector', () => {
    const random = new RandomStream(42); const sampler = compileDistribution({ kind: 'uniform', minMs: 1, maxMs: 3 });
    const vector = oracle.random.find(row => row.seed === 42)!;
    expect(vector.uint32.map(() => sampler(random).timeUs)).toEqual(vector.uint32.map(value => Math.round(1000 + ((value + 0.5) / 4294967296) * 2000)));
  });
  it('uses arithmetic Lognormal mean/stddev and reports clamp counts', () => {
    const sampler = compileDistribution({ kind: 'lognormal', meanMs: 10, stddevMs: 2, maxMs: 100 });
    const random = new RandomStream(42); const values = Array.from({ length: 50_000 }, () => sampler(random).timeUs);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
    expect(mean).toBeGreaterThan(9900); expect(mean).toBeLessThan(10100);
    expect(Math.sqrt(variance)).toBeGreaterThan(1900); expect(Math.sqrt(variance)).toBeLessThan(2100);
    const bounded = compileDistribution({ kind: 'lognormal', meanMs: 10, stddevMs: 100, maxMs: 10 });
    const samples = Array.from({ length: 1000 }, () => bounded(random));
    expect(samples.some(sample => sample.clamped)).toBe(true);
    expect(samples.every(sample => sample.timeUs >= 1 && sample.timeUs <= 10_000)).toBe(true);
  });
  it('handles extreme finite arithmetic inputs without overflow or NaN', () => {
    const sampler = compileDistribution({ kind: 'lognormal', meanMs: Number.MIN_VALUE, stddevMs: 3_600_000, maxMs: 3_600_000 });
    const random = new RandomStream(1);
    expect(Array.from({ length: 100 }, () => sampler(random)).every(sample => Number.isSafeInteger(sample.timeUs) && sample.timeUs >= 1)).toBe(true);
  });
});

describe('lazy inverse-integrated arrivals', () => {
  function all(traffic: Traffic, durationUs: number): number[] {
    const schedule = new ArrivalSchedule([{ id: 'load', entryId: 'api', traffic }], durationUs); const times: number[] = [];
    while (schedule.peekTimeUs() !== null) times.push(...schedule.nextBatch().map(arrival => arrival.timeUs));
    return times;
  }
  it('has no forced zero arrival, and excludes an arrival exactly at the horizon', () => {
    expect(all({ kind: 'constant', rps: 10 }, 1_000_000)).toEqual([100000, 200000, 300000, 400000, 500000, 600000, 700000, 800000, 900000]);
    expect(all({ kind: 'constant', rps: 0 }, 1_000_000)).toEqual([]);
  });
  it('matches an independent bisection oracle for increasing and decreasing ramps', () => {
    for (const [startRps, endRps] of [[0, 100], [100, 0], [99.99, 100], [10, 50]]) {
      const traffic: Traffic = { kind: 'ramp', startRps: startRps!, endRps: endRps! };
      const times = all(traffic, 1_000_000);
      times.forEach((time, index) => {
        let left = 0; let right = 1;
        for (let i = 0; i < 60; i++) { const middle = (left + right) / 2; const intensity = startRps! * middle + (endRps! - startRps!) * middle * middle / 2; if (intensity < index + 1) left = middle; else right = middle; }
        expect(time).toBe(Math.round((left + right) / 2 * 1_000_000));
      });
    }
  });
  it('preserves cumulative phase across a zero-rate spike segment', () => {
    expect(all({ kind: 'spike', baseRps: 10, peakRps: 0, startMs: 150, endMs: 450 }, 1_000_000)).toEqual([100000, 500000, 600000, 700000, 800000, 900000]);
  });
  it('sorts equal-time workloads independently of input and prior scheduling order', () => {
    const workloads: Workload[] = [{ id: 'z', entryId: 'api', traffic: { kind: 'constant', rps: 10 } }, { id: 'a', entryId: 'api', traffic: { kind: 'constant', rps: 20 } }];
    const schedule = new ArrivalSchedule(workloads, 200_000);
    expect(schedule.nextBatch().map(arrival => arrival.rootId)).toEqual(['a:1']);
    expect(schedule.nextBatch().map(arrival => arrival.rootId)).toEqual(['a:2', 'z:1']);
  });
  it('excludes microsecond rounding onto the horizon', () => {
    expect(arrivalTimeUs({ kind: 'constant', rps: 1000.0001 }, 1000, 1)).toBeNull();
  });
});
