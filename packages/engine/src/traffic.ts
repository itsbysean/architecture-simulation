import type { Traffic, Workload } from '@architecture-simulation/contract';
import { portableSqrt } from './math';
import { safeInteger } from './heap';

export interface Arrival { timeUs: number; rootId: string; entryId: string; workloadId: string; index: number }

/** Invert cumulative intensity. Values returned at/beyond the rounded horizon are excluded. */
export function arrivalTimeUs(traffic: Traffic, durationUs: number, index: number): number | null {
  safeInteger(durationUs, 'durationUs'); safeInteger(index, 'arrivalIndex');
  if (index === 0) throw new RangeError('Arrival indices start at one.');
  const duration = durationUs / 1_000_000;
  let seconds: number;
  if (traffic.kind === 'constant') {
    if (traffic.rps === 0) return null;
    seconds = index / traffic.rps;
  } else if (traffic.kind === 'ramp') {
    const slope = (traffic.endRps - traffic.startRps) / duration;
    if (index > (traffic.startRps + traffic.endRps) * duration / 2) return null;
    if (slope === 0) { if (traffic.startRps === 0) return null; seconds = index / traffic.startRps; }
    else {
      const discriminant = Math.max(0, traffic.startRps * traffic.startRps + 2 * slope * index);
      const denominator = traffic.startRps + portableSqrt(discriminant);
      if (denominator === 0) return null;
      seconds = 2 * index / denominator;
    }
  } else {
    const start = Math.round(traffic.startMs * 1_000) / 1_000_000;
    const end = Math.round(traffic.endMs * 1_000) / 1_000_000;
    let remaining = index; let solved: number | null = null;
    for (const [left, right, rate] of [[0, start, traffic.baseRps], [start, end, traffic.peakRps], [end, duration, traffic.baseRps]] as const) {
      const area = (right - left) * rate;
      if (rate > 0 && remaining <= area) { solved = left + remaining / rate; break; }
      remaining -= area;
    }
    if (solved === null) return null;
    seconds = solved;
  }
  const timeUs = Math.round(seconds * 1_000_000);
  return timeUs >= 0 && timeUs < durationUs ? safeInteger(timeUs, 'arrivalTimeUs') : null;
}

/** At most one pending arrival per workload. Equal-time batches use ASCII workload order. */
export class ArrivalSchedule {
  private readonly cursors: { workload: Workload; index: number; timeUs: number | null }[];
  constructor(workloads: Workload[], private readonly durationUs: number) {
    this.cursors = [...workloads].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(workload => ({ workload, index: 1, timeUs: arrivalTimeUs(workload.traffic, durationUs, 1) }));
  }
  peekTimeUs(): number | null {
    let minimum: number | null = null;
    for (const cursor of this.cursors) if (cursor.timeUs !== null && (minimum === null || cursor.timeUs < minimum)) minimum = cursor.timeUs;
    return minimum;
  }
  nextBatch(): Arrival[] {
    const timeUs = this.peekTimeUs();
    if (timeUs === null) return [];
    const arrivals: Arrival[] = [];
    for (const cursor of this.cursors) {
      while (cursor.timeUs === timeUs) {
        const { workload, index } = cursor;
        arrivals.push({ timeUs, rootId: `${workload.id}:${index}`, entryId: workload.entryId, workloadId: workload.id, index });
        cursor.index = safeInteger(index + 1, 'arrivalIndex');
        cursor.timeUs = arrivalTimeUs(workload.traffic, this.durationUs, cursor.index);
      }
    }
    return arrivals;
  }
}
