import type { Architecture } from '@architecture-simulation/contract';
import { Fifo } from './fifo';
import { EventHeap, safeInteger } from './heap';
import type { OrderedEvent } from './heap';

export interface ScheduleCounters {
  scheduleId: string;
  triggered: number; skipped: number; rejected: number; started: number;
  succeeded: number; failed: number;
  /** Active, pending, or denied by maxActiveRoots. */
  unfinished: number;
}

/** One trigger sequence with its overlap state: one for each schedule, or one for each replica. */
export interface ScheduleScope<Run> {
  readonly id: string;
  readonly targetId: string;
  /** Null for single execution. */
  readonly replica: number | null;
  /** Exactly one of intervalUs and delayUs is set. */
  readonly intervalUs: number | null;
  readonly delayUs: number | null;
  readonly activeLimit: number;
  readonly maxPending: number | null;
  /** Trigger count, including skipped and rejected triggers. */
  ordinal: number;
  active: number;
  readonly pending: Fifo<Run>;
  /** Shared by all scopes of one schedule. */
  readonly counters: Omit<ScheduleCounters, 'unfinished'>;
}

export type TriggerDecision = 'start' | 'wait' | 'skip' | 'reject';

interface Trigger<Run> extends OrderedEvent { scope: ScheduleScope<Run> }

/** Trigger times and overlap decisions. */
export class ScheduleRuns<Run> {
  private readonly scopes: ScheduleScope<Run>[] = [];
  private readonly totals: ScheduleScope<Run>['counters'][] = [];
  /** At most one next trigger for each scope. The scope index gives the order at equal time. */
  private readonly triggers = new EventHeap<Trigger<Run>>();
  private readonly order = new Map<ScheduleScope<Run>, number>();
  constructor(model: Architecture, private readonly durationUs: number) {
    for (const schedule of [...model.schedules ?? []].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
      const { id, targetId, execution, trigger, overlap } = schedule;
      const target = model.components.find(component => component.id === targetId)!;
      if (target.kind !== 'processor') throw new Error('A Processor schedule target is required.');
      const counters = { scheduleId: id, triggered: 0, skipped: 0, rejected: 0, started: 0, succeeded: 0, failed: 0 };
      this.totals.push(counters);
      const { replicas, concurrency } = target.config;
      const perInstance = execution === 'per-instance';
      for (let index = 0; index < (perInstance ? replicas : 1); index++) {
        const scope: ScheduleScope<Run> = {
          id, targetId, replica: perInstance ? index : null,
          intervalUs: trigger.kind === 'fixed-interval' ? Math.round(trigger.intervalMs * 1_000) : null,
          delayUs: trigger.kind === 'fixed-delay' ? Math.round(trigger.delayMs * 1_000) : null,
          activeLimit: overlap?.policy === 'concurrent' ? (perInstance ? concurrency : replicas * concurrency) : 1,
          maxPending: !overlap || overlap.policy === 'skip' ? null : overlap.maxPending,
          ordinal: 0, active: 0, pending: new Fifo<Run>(), counters
        };
        this.order.set(scope, this.scopes.push(scope) - 1);
        this.arm(scope, Math.round(trigger.initialDelayMs * 1_000));
      }
    }
  }
  get pendingRuns(): number { return this.scopes.reduce((sum, scope) => sum + scope.pending.length, 0); }
  peekTimeUs(): number | null { return this.triggers.peek()?.timeUs ?? null; }
  /** Scopes that trigger at this time, by schedule ID and replica. Arms the next interval trigger. */
  takeDue(timeUs: number): ScheduleScope<Run>[] {
    const due: ScheduleScope<Run>[] = [];
    while (this.peekTimeUs() === timeUs) due.push(this.triggers.pop()!.scope);
    for (const scope of due) if (scope.intervalUs !== null) this.arm(scope, timeUs + scope.intervalUs);
    return due;
  }
  /** Arms the next delay trigger. Returns false when the chain ends. */
  completed(scope: ScheduleScope<Run>, timeUs: number): boolean {
    return scope.delayUs !== null && this.arm(scope, timeUs + scope.delayUs);
  }
  private arm(scope: ScheduleScope<Run>, timeUs: number): boolean {
    if (safeInteger(timeUs, 'triggerTimeUs') >= this.durationUs) return false;
    this.triggers.push({ timeUs, priority: 2, sequence: this.order.get(scope)!, scope });
    return true;
  }
  decide(scope: ScheduleScope<Run>): { decision: TriggerDecision; runId: string } {
    scope.counters.triggered++; scope.ordinal++;
    const runId = scope.replica === null ? `${scope.id}:${scope.ordinal}` : `${scope.id}:${scope.replica}:${scope.ordinal}`;
    if (scope.active < scope.activeLimit && scope.pending.length === 0) return { decision: 'start', runId };
    if (scope.maxPending === null) { scope.counters.skipped++; return { decision: 'skip', runId }; }
    if (scope.pending.length >= scope.maxPending) { scope.counters.rejected++; return { decision: 'reject', runId }; }
    return { decision: 'wait', runId };
  }
  counters(): ScheduleCounters[] {
    return this.totals.map(counters => ({ ...counters, unfinished: counters.triggered - counters.skipped - counters.rejected - counters.succeeded - counters.failed }));
  }
  clear(): void { this.triggers.clear(); for (const scope of this.scopes) scope.pending.clear(); }
}
