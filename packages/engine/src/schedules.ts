import { effectiveSlots } from '@architecture-simulation/contract';
import type { Architecture } from '@architecture-simulation/contract';
import { Fifo } from './fifo';
import { safeInteger } from './heap';

export interface ScheduleCounters {
  scheduleId: string;
  triggered: number; skipped: number; rejected: number; started: number;
  succeeded: number; failed: number;
  /** Active, pending, or denied by maxActiveRoots. */
  unfinished: number;
}

/** One trigger sequence with its overlap state. */
export interface ScheduleScope<Run> {
  readonly id: string;
  readonly targetId: string;
  readonly intervalUs: number;
  readonly activeLimit: number;
  readonly maxPending: number | null;
  nextUs: number | null;
  active: number;
  readonly pending: Fifo<Run>;
  readonly counters: Omit<ScheduleCounters, 'unfinished'>;
}

export type TriggerDecision = 'start' | 'wait' | 'skip' | 'reject';

/** Trigger times and overlap decisions for single fixed-interval schedules. */
export class ScheduleRuns<Run> {
  private readonly scopes: ScheduleScope<Run>[];
  constructor(model: Architecture, private readonly durationUs: number) {
    this.scopes = [...model.schedules ?? []].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(schedule => {
      const { id, targetId, trigger, overlap } = schedule;
      if (trigger.kind !== 'fixed-interval' || !overlap) throw new Error('A fixed-interval schedule is required.');
      const target = model.components.find(component => component.id === targetId)!;
      return {
        id, targetId, intervalUs: Math.round(trigger.intervalMs * 1_000),
        activeLimit: overlap.policy === 'concurrent' ? effectiveSlots(target) : 1,
        maxPending: overlap.policy === 'skip' ? null : overlap.maxPending,
        nextUs: Math.round(trigger.initialDelayMs * 1_000), active: 0, pending: new Fifo<Run>(),
        counters: { scheduleId: id, triggered: 0, skipped: 0, rejected: 0, started: 0, succeeded: 0, failed: 0 }
      };
    });
  }
  get pendingRuns(): number { return this.scopes.reduce((sum, scope) => sum + scope.pending.length, 0); }
  peekTimeUs(): number | null {
    let minimum: number | null = null;
    for (const scope of this.scopes) if (scope.nextUs !== null && (minimum === null || scope.nextUs < minimum)) minimum = scope.nextUs;
    return minimum;
  }
  /** Scopes that trigger at this time, in schedule ID order. Advances each one. */
  takeDue(timeUs: number): ScheduleScope<Run>[] {
    const due = this.scopes.filter(scope => scope.nextUs === timeUs);
    for (const scope of due) {
      const next = safeInteger(timeUs + scope.intervalUs, 'triggerTimeUs');
      scope.nextUs = next < this.durationUs ? next : null;
    }
    return due;
  }
  /** Counts the trigger. The ordinal also counts skipped and rejected triggers. */
  decide(scope: ScheduleScope<Run>): { decision: TriggerDecision; runId: string } {
    const runId = `${scope.id}:${++scope.counters.triggered}`;
    if (scope.active < scope.activeLimit && scope.pending.length === 0) return { decision: 'start', runId };
    if (scope.maxPending === null) { scope.counters.skipped++; return { decision: 'skip', runId }; }
    if (scope.pending.length >= scope.maxPending) { scope.counters.rejected++; return { decision: 'reject', runId }; }
    return { decision: 'wait', runId };
  }
  counters(): ScheduleCounters[] {
    return this.scopes.map(({ counters }) => ({ ...counters, unfinished: counters.triggered - counters.skipped - counters.rejected - counters.succeeded - counters.failed }));
  }
  clear(): void { for (const scope of this.scopes) scope.pending.clear(); }
}
