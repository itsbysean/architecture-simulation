import type { SimulationResult } from '@architecture-simulation/contract';

export interface RunSignal { id: string; reason: string }

/** Direct rejection counts take priority over backlog and occupancy indicators. */
export function firstSignal(result: SimulationResult): RunSignal | undefined {
  for (const b of result.brokers) {
    if (b.rejectedPublishes) return { id: b.componentId, reason: `Queue full · ${b.rejectedPublishes} rejected publishes` };
  }
  for (const c of result.components) {
    if (c.capacityRejected) return { id: c.componentId, reason: `Capacity reached · ${c.capacityRejected} rejected` };
  }
  for (const b of result.brokers) {
    if (b.queuedCopies) return { id: b.componentId, reason: `${b.queuedCopies} still waiting at cutoff` };
  }
  const busy = result.components.find(c => (c.occupancy ?? 0) >= .85);
  if (busy) return { id: busy.componentId, reason: `Check occupancy · ${((busy.occupancy ?? 0) * 100).toFixed(1)}%` };
}
