import type { VisualizationData, VisualizationEvent, VisualizationFrame } from '@architecture-simulation/contract';
import type { FlowFrame } from './flow-timeline';

export interface ReplayState {
  cursor: FlowFrame | undefined;
  aggregate: VisualizationFrame | undefined;
  basis: 'saved' | 'final' | 'unavailable';
  edgeCountersComplete: boolean;
  observed: Map<string, VisualizationEvent>;
}

/** Select exact saved values. A sampled lifecycle is never an aggregate counter. */
export function replayState(data: VisualizationData, cursor?: FlowFrame): ReplayState {
  let aggregate: VisualizationFrame | undefined;
  if (!cursor || cursor.completed) aggregate = data.final;
  else {
    let left = 0; let right = data.frames.length;
    while (left < right) {
      const middle = (left + right) >>> 1; const frame = data.frames[middle]!;
      if (frame.timeUs <= cursor.timeUs && frame.ordinal <= cursor.ordinal) left = middle + 1; else right = middle;
    }
    aggregate = data.frames[left - 1];
  }
  const observed = new Map<string, VisualizationEvent>();
  for (const event of data.events) {
    if (cursor && (event.timeUs > cursor.timeUs || event.ordinal > cursor.ordinal)) break;
    observed.set(event.componentId, event);
  }
  // These are labelled observation cues at their own timestamp, not applied counters.
  for (const event of cursor?.observations ?? []) observed.set(event.componentId, event);
  return { cursor, aggregate, basis: !aggregate ? 'unavailable' : !cursor || cursor.completed ? 'final' : 'saved', edgeCountersComplete: data.coverage.edgeUpdatesOmitted === 0, observed };
}

export function eventLabel(event: VisualizationEvent): string {
  switch (event.type) {
    case 'arrival': return event.admitted ? '→ REST arrival' : '× root budget denied';
    case 'http-completed': return `${event.outcome === 'success' ? '✓' : '×'} HTTP ${event.outcome}`;
    case 'e2e-completed': return `${event.outcome === 'success' ? '✓' : '×'} Root E2E ${event.outcome}`;
    case 'schedule-trigger': return ({ start: '⏱ schedule trigger: start', wait: '⏱ schedule trigger: wait', skip: '× schedule trigger skipped', reject: '× schedule trigger rejected: overlap limit', denied: '× root budget denied' })[event.decision];
    case 'job-started': return '→ job started';
    case 'job-completed': return `${event.outcome === 'success' ? '✓' : '×'} job ${event.outcome}`;
    case 'job-e2e-completed': return `${event.outcome === 'success' ? '✓' : '×'} job E2E ${event.outcome}`;
    case 'publish': return event.phase === 'attempt' ? '→ publish attempt' : event.phase === 'acknowledged' ? '↩ publish acknowledged' : '× publish rejected: capacity';
    case 'message': return ({ enqueued: '⌛ message queued/reserved', dequeued: '→ message dispatched', completed: '✓ message copy complete', failed: '× message copy failed' })[event.phase];
    case 'request': return ({ entered: '→ request entered', queued: '⌛ component waiting', started: '▶ local processing started', 'processing-completed': '◇ local work complete', completed: `${event.outcome === 'success' ? '✓' : '×'} request ${event.outcome}${event.reason ? `: ${event.reason}` : ''}`, rejected: '× request rejected: capacity' })[event.phase];
  }
}

export function eventIdentity(event: VisualizationEvent): string {
  const values = [`root ${event.rootId}`, `component ${event.componentId}`];
  for (const key of ['scheduleId', 'callId', 'parentCallId', 'messageId', 'publishId', 'sourceCallId', 'flowId', 'edgeId', 'subscriptionId', 'consumerId', 'partition', 'replica'] as const) {
    if (key in event) { const value = (event as unknown as Record<string, unknown>)[key]; if (value !== null) values.push(`${key} ${String(value)}`); }
  }
  return values.join(' · ');
}
