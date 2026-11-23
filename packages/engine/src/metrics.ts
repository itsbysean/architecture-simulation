import type { CompletionMetrics, IntervalThroughput, LatencySummary } from '@architecture-simulation/contract';

export function latencySummary(samples: number[]): LatencySummary {
  const sorted = [...samples].sort((a, b) => a - b);
  let sum = 0n;
  for (const sample of samples) sum += BigInt(sample);
  const percentile = (p: number): number | null => sorted.length ? sorted[Math.ceil(p * sorted.length) - 1]! : null;
  return { count: samples.length, sumUs: sum.toString(), p50Us: percentile(0.5), p95Us: percentile(0.95), p99Us: percentile(0.99), maxUs: sorted.at(-1) ?? null };
}

export class CompletionAccumulator {
  offered = 0;
  private readonly succeeded: number[] = [];
  private readonly failed: number[] = [];
  private arrivalSuccesses = 0;
  private drainSuccesses = 0;
  constructor(private readonly durationUs: number) {}
  get successCount(): number { return this.succeeded.length; }
  get failureCount(): number { return this.failed.length; }
  complete(success: boolean, arrivedUs: number, finishedUs: number): void {
    (success ? this.succeeded : this.failed).push(finishedUs - arrivedUs);
    if (success) { if (finishedUs <= this.durationUs) this.arrivalSuccesses++; else this.drainSuccesses++; }
  }
  result(untilUs: number): CompletionMetrics {
    const interval = (startUs: number, endUs: number, succeeded: number): IntervalThroughput => ({ startUs, endUs, succeeded, perSecond: endUs > startUs ? succeeded * 1_000_000 / (endUs - startUs) : null });
    const unfinished = this.offered - this.successCount - this.failureCount;
    return {
      offered: this.offered, succeeded: this.successCount, failed: this.failureCount, unfinished,
      failureRate: this.offered ? this.failureCount / this.offered : null, unfinishedRatio: this.offered ? unfinished / this.offered : null,
      successLatency: latencySummary(this.succeeded), failedLatency: latencySummary(this.failed),
      arrivalInterval: interval(0, Math.min(untilUs, this.durationUs), this.arrivalSuccesses),
      drainInterval: interval(this.durationUs, Math.max(this.durationUs, untilUs), this.drainSuccesses)
    };
  }
}
