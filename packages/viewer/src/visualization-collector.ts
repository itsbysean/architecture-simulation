import { canonicalJson, SCHEDULE_VISUALIZATION_VERSION, VISUALIZATION_LIMITS, VISUALIZATION_VERSION, visualizationBytes } from '@architecture-simulation/contract';
import type { Architecture, ComponentCounters, CopyCounters, EdgeCounters, RootCoverage, ScheduleCounts, SimulationObservation, SimulationResult, VisualizationCounters, VisualizationData, VisualizationEvent, VisualizationFrame, VisualizationPolicy } from '@architecture-simulation/contract';

const copyCounters = (): CopyCounters => ({ publishAttempts: 0, acceptedCopies: 0, rejectedPublishes: 0, queuedCopies: 0, inFlightCopies: 0, completedCopies: 0, failedCopies: 0 });
const edgeCounters = (): Omit<EdgeCounters, 'edgeId'> => ({ entered: 0, completed: 0, failed: 0, rejected: 0 });
const sorted = <T extends { componentId: string }>(items: T[]): T[] => items.sort((a, b) => a.componentId < b.componentId ? -1 : a.componentId > b.componentId ? 1 : 0);

/** Adapter-owned display state. No engine execution, clock, randomness or full history. */
export class VisualizationCollector {
  readonly policy: VisualizationPolicy;
  private readonly roots = { offered: 0, admitted: 0, admissionDenied: 0, httpSucceeded: 0, httpFailed: 0, e2eSucceeded: 0, e2eFailed: 0 };
  private readonly messages = copyCounters();
  private readonly edgeTotals = edgeCounters();
  private readonly components = new Map<string, ComponentCounters>();
  private readonly brokers = new Map<string, CopyCounters & { componentId: string }>();
  private readonly edges = new Map<string, EdgeCounters>();
  private readonly selected = new Map<string, RootCoverage>();
  private events: VisualizationEvent[] = [];
  private frames: { index: number; bytes: number; frame: VisualizationFrame }[] = [];
  private eventBytes = 0;
  private frameBytes = 0;
  private frameIndex = 0;
  private frameStride = 1;
  private observedEvents = 0;
  private omittedRoots = 0;
  private edgeUpdatesOmitted = 0;
  private byteLimited = false;
  private currentWindow = -1;
  private windowRoots = 0;
  private lastTimeUs = 0;
  private lastOrdinal = 0;
  private finalized = false;
  private readonly sampleWindows: Set<number> | undefined;
  private readonly rootWindows = new Map<string, number>();
  private readonly windowUsage = new Map<number, { bytes: number; events: number }>();
  private readonly evicted = new Set<string>();
  private readonly schedules = new Map<string, ScheduleCounts>();
  /** Job runs sample apart from HTTP roots, so neither kind can hide the other. */
  private readonly runs = new Map<string, RootCoverage>();
  private omittedRuns = 0;
  private readonly bandRuns = new Map<number, number>();
  private readonly httpShare: number;
  private readonly jobQuota: { total: number; perBand: number; bands: number; durationUs: number };
  private httpEventBytes = 0;
  private jobEventBytes = 0;

  constructor(private readonly modelHash: string, private readonly seed: number, model: Architecture, overrides: Partial<VisualizationPolicy> = {}) {
    const { maxBytes, maxRoots, rootsPerWindow, windowUs, eventsPerRoot, maxEvents, maxFrames, maxEdges, maxParticles } = VISUALIZATION_LIMITS;
    this.policy = { maxBytes, maxRoots, rootsPerWindow, windowUs, eventsPerRoot, maxEvents, maxFrames, maxEdges, maxParticles, ...overrides };
    for (const key of Object.keys(this.policy) as (keyof VisualizationPolicy)[]) if (!Number.isSafeInteger(this.policy[key]) || this.policy[key] < 1 || this.policy[key] > VISUALIZATION_LIMITS[key]) throw new RangeError(`Invalid visualization policy: ${key}`);
    if (this.policy.maxBytes < 32768) throw new RangeError('Visualization budget must be at least 32KiB.');
    const scheduled = model.schedules !== undefined;
    for (const schedule of model.schedules ?? []) this.schedules.set(schedule.id, { scheduleId: schedule.id, triggered: 0, skipped: 0, rejected: 0, denied: 0, waiting: 0, active: 0, succeeded: 0, failed: 0, e2eSucceeded: 0, e2eFailed: 0 });
    // Both kinds of work get half of the sample limits. One kind alone gets all of them.
    this.httpShare = !scheduled ? 1 : model.workloads.length ? 0.5 : 0;
    const jobTotal = scheduled ? this.policy.maxRoots - Math.ceil(this.policy.maxRoots * this.httpShare) : 0;
    const bands = Math.ceil(this.policy.maxRoots / this.policy.rootsPerWindow);
    this.jobQuota = { total: jobTotal, perBand: Math.ceil(jobTotal / bands), bands, durationUs: model.simulation.durationMs * 1000 };
    const windows = Math.max(1, Math.ceil(model.simulation.durationMs * 1000 / this.policy.windowUs));
    // Keep short-run selection byte-identical. Long runs reserve equal bounded budgets
    // for evenly spaced windows, including the first and last arrival window.
    if (windows > bands) this.sampleWindows = new Set(Array.from({ length: bands }, (_, index) => bands === 1 ? 0 : Math.floor(index * (windows - 1) / (bands - 1))));
    for (const component of model.components) {
      if (['queue', 'pubsub', 'event-stream'].includes(component.kind)) this.brokers.set(component.id, { componentId: component.id, ...copyCounters() });
      else this.components.set(component.id, { componentId: component.id, arrivals: 0, active: 0, queued: 0, processing: 0, succeeded: 0, failed: 0, rejected: 0 });
    }
  }

  private edge(id: string, field: keyof Omit<EdgeCounters, 'edgeId'>): void {
    this.edgeTotals[field]++;
    let counters = this.edges.get(id);
    if (!counters && this.edges.size < this.policy.maxEdges) { counters = { edgeId: id, ...edgeCounters() }; this.edges.set(id, counters); }
    if (counters) counters[field]++; else this.edgeUpdatesOmitted++;
  }
  private copy(brokerId: string, field: keyof CopyCounters, delta = 1): void { this.messages[field] += delta; this.brokers.get(brokerId)![field] += delta; }
  private aggregate(event: VisualizationEvent): void {
    switch (event.type) {
      case 'arrival': this.roots.offered++; if (event.admitted) this.roots.admitted++; else this.roots.admissionDenied++; break;
      case 'http-completed': if (event.outcome === 'success') this.roots.httpSucceeded++; else this.roots.httpFailed++; break;
      case 'e2e-completed': if (event.outcome === 'success') this.roots.e2eSucceeded++; else this.roots.e2eFailed++; break;
      case 'schedule-trigger': {
        const schedule = this.schedules.get(event.scheduleId)!; schedule.triggered++;
        if (event.decision === 'skip') schedule.skipped++; else if (event.decision === 'reject') schedule.rejected++; else if (event.decision === 'denied') schedule.denied++; else schedule.waiting++;
        break;
      }
      case 'job-started': { const schedule = this.schedules.get(event.scheduleId)!; schedule.waiting--; schedule.active++; break; }
      case 'job-completed': { const schedule = this.schedules.get(event.scheduleId)!; schedule.active--; if (event.outcome === 'success') schedule.succeeded++; else schedule.failed++; break; }
      case 'job-e2e-completed': { const schedule = this.schedules.get(event.scheduleId)!; if (event.outcome === 'success') schedule.e2eSucceeded++; else schedule.e2eFailed++; break; }
      case 'request': {
        const component = this.components.get(event.componentId)!;
        switch (event.phase) {
          case 'entered': component.arrivals++; if (event.edgeId) this.edge(event.edgeId, 'entered'); break;
          case 'queued': component.queued++; break;
          case 'started': component.active++; component.processing++; if (event.wasQueued) component.queued--; break;
          case 'processing-completed': component.processing--; break;
          case 'completed':
            component.active--; if (event.outcome === 'success') component.succeeded++; else component.failed++;
            if (event.edgeId) this.edge(event.edgeId, event.outcome === 'success' ? 'completed' : 'failed'); break;
          case 'rejected': component.failed++; component.rejected++; if (event.edgeId) { this.edge(event.edgeId, 'failed'); this.edge(event.edgeId, 'rejected'); } break;
        }
        break;
      }
      case 'publish':
        if (event.phase === 'attempt') { this.copy(event.componentId, 'publishAttempts'); this.edge(event.edgeId, 'entered'); }
        else if (event.phase === 'rejected') { this.copy(event.componentId, 'rejectedPublishes'); this.edge(event.edgeId, 'failed'); this.edge(event.edgeId, 'rejected'); }
        else this.edge(event.edgeId, 'completed');
        break;
      case 'message': {
        const edgeId = `subscription:${event.subscriptionId}`;
        if (event.phase === 'enqueued') { this.copy(event.componentId, 'acceptedCopies'); this.copy(event.componentId, 'queuedCopies'); }
        else if (event.phase === 'dequeued') { this.copy(event.componentId, 'queuedCopies', -1); this.copy(event.componentId, 'inFlightCopies'); this.edge(edgeId, 'entered'); }
        else { this.copy(event.componentId, 'inFlightCopies', -1); this.copy(event.componentId, event.phase === 'completed' ? 'completedCopies' : 'failedCopies'); this.edge(edgeId, event.phase === 'completed' ? 'completed' : 'failed'); }
        break;
      }
    }
  }
  private counters(): VisualizationCounters {
    return {
      roots: { ...this.roots, httpUnfinished: this.roots.offered - this.roots.httpSucceeded - this.roots.httpFailed, e2eUnfinished: this.roots.offered - this.roots.e2eSucceeded - this.roots.e2eFailed },
      messages: { ...this.messages }, edgeTotals: { ...this.edgeTotals },
      components: sorted([...this.components.values()].map(item => ({ ...item }))), brokers: sorted([...this.brokers.values()].map(item => ({ ...item }))),
      edges: [...this.edges.values()].map(item => ({ ...item })).sort((a, b) => a.edgeId < b.edgeId ? -1 : a.edgeId > b.edgeId ? 1 : 0),
      ...(this.schedules.size && { schedules: [...this.schedules.values()].map(item => ({ ...item })).sort((a, b) => a.scheduleId < b.scheduleId ? -1 : 1) })
    };
  }
  private checkpoint(): void {
    const index = this.frameIndex++;
    if (index % this.frameStride !== 0) return;
    const frame = { timeUs: this.lastTimeUs, ordinal: this.lastOrdinal, counters: this.counters() };
    const bytes = visualizationBytes(JSON.stringify(frame)) + 1;
    const budget = Math.floor(this.policy.maxBytes / 3);
    if (bytes > budget) { this.byteLimited = true; return; }
    if (this.frameBytes + bytes > budget) this.byteLimited = true;
    while (this.frames.length >= this.policy.maxFrames || this.frameBytes + bytes > budget) {
      this.frameStride *= 2;
      this.frames = this.frames.filter(item => item.index % this.frameStride === 0);
      this.frameBytes = this.frames.reduce((sum, item) => sum + item.bytes, 0);
      if (this.frames.length === 1 && (this.policy.maxFrames === 1 || this.frameBytes + bytes > budget)) { this.frames = []; this.frameBytes = 0; }
      if (index % this.frameStride !== 0) return;
    }
    this.frames.push({ index, bytes, frame }); this.frameBytes += bytes;
  }
  observe = (event: SimulationObservation): void => {
    if (this.finalized || event.ordinal <= this.lastOrdinal || event.timeUs < this.lastTimeUs) throw new Error('Invalid observation order.');
    this.lastTimeUs = event.timeUs; this.lastOrdinal = event.ordinal;
    if (event.type === 'checkpoint') { this.checkpoint(); return; }
    this.aggregate(event); this.observedEvents++;
    if (event.type === 'arrival') {
      const window = Math.floor(event.timeUs / this.policy.windowUs);
      if (window !== this.currentWindow) { this.currentWindow = window; this.windowRoots = 0; }
      if (++this.windowRoots <= Math.ceil(this.policy.rootsPerWindow * this.httpShare) && this.selected.size < Math.ceil(this.policy.maxRoots * this.httpShare) && (!this.sampleWindows || this.sampleWindows.has(window))) {
        this.selected.set(event.rootId, { rootId: event.rootId, retainedEvents: 0, omittedEvents: 0, terminalRetained: false });
        if (this.sampleWindows) { this.rootWindows.set(event.rootId, window); if (!this.windowUsage.has(window)) this.windowUsage.set(window, { bytes: 0, events: 0 }); }
      }
      else this.omittedRoots++;
    }
    if (event.type === 'schedule-trigger' && (event.decision === 'start' || event.decision === 'wait')) {
      const band = Math.floor(event.timeUs * this.jobQuota.bands / this.jobQuota.durationUs);
      const used = this.bandRuns.get(band) ?? 0;
      if (used < this.jobQuota.perBand && this.runs.size < this.jobQuota.total) {
        this.bandRuns.set(band, used + 1);
        this.runs.set(event.rootId, { rootId: event.rootId, retainedEvents: 0, omittedEvents: 0, terminalRetained: false });
      } else this.omittedRuns++;
    }
    const run = this.runs.get(event.rootId);
    if (run) { this.retainRun(run, event); return; }
    const selected = this.selected.get(event.rootId);
    if (!selected) return;
    if (this.evicted.has(event.rootId)) { selected.omittedEvents++; return; }
    const bytes = visualizationBytes(JSON.stringify(event)) + 1;
    const usage = this.windowUsage.get(this.rootWindows.get(event.rootId)!);
    if (usage) {
      const byteBudget = Math.floor(this.policy.maxBytes * this.httpShare / 3 / this.sampleWindows!.size);
      const countBudget = Math.floor(this.policy.maxEvents * this.httpShare / this.sampleWindows!.size);
      while (usage.bytes + bytes > byteBudget || usage.events + 1 > countBudget) {
        if (usage.bytes + bytes > byteBudget) this.byteLimited = true;
        // Drop a whole selected lifecycle, latest root first in this window. Never
        // manufacture a path from a truncated chain. Coverage declares the gap.
        const root = [...this.rootWindows].reverse().find(([id, window]) => window === this.rootWindows.get(event.rootId) && !this.evicted.has(id));
        if (!root) break;
        const id = root[0]; const coverage = this.selected.get(id)!; this.evicted.add(id);
        coverage.omittedEvents += coverage.retainedEvents; coverage.retainedEvents = 0; coverage.terminalRetained = false;
        this.events = this.events.filter(item => {
          if (item.rootId !== id) return true;
          const removed = visualizationBytes(JSON.stringify(item)) + 1;
          this.eventBytes -= removed; this.httpEventBytes -= removed; usage.bytes -= removed; usage.events--; return false;
        });
        if (id === event.rootId) { selected.omittedEvents++; return; }
      }
    }
    const httpBytes = Math.floor(this.policy.maxBytes * this.httpShare / 3);
    if (selected.retainedEvents >= this.policy.eventsPerRoot || this.events.length >= this.policy.maxEvents || this.httpEventBytes + bytes > httpBytes) {
      selected.omittedEvents++; if (this.httpEventBytes + bytes > httpBytes) this.byteLimited = true;
      return;
    }
    this.events.push({ ...event }); this.eventBytes += bytes; this.httpEventBytes += bytes; selected.retainedEvents++;
    if (usage) { usage.bytes += bytes; usage.events++; }
    if (event.type === 'e2e-completed') selected.terminalRetained = true;
  };

  private retainRun(run: RootCoverage, event: VisualizationEvent): void {
    const bytes = visualizationBytes(JSON.stringify(event)) + 1;
    const budget = Math.floor(this.policy.maxBytes * (1 - this.httpShare) / 3);
    if (run.retainedEvents >= this.policy.eventsPerRoot || this.events.length >= this.policy.maxEvents || this.jobEventBytes + bytes > budget) {
      run.omittedEvents++; if (this.jobEventBytes + bytes > budget) this.byteLimited = true;
      return;
    }
    this.events.push({ ...event }); this.eventBytes += bytes; this.jobEventBytes += bytes; run.retainedEvents++;
    if (event.type === 'job-e2e-completed') run.terminalRetained = true;
  }

  finish(result: SimulationResult): VisualizationData {
    if (this.finalized) throw new Error('Visualization has already been finalized.');
    this.finalized = true;
    const data: VisualizationData = {
      version: this.schedules.size ? SCHEDULE_VISUALIZATION_VERSION : VISUALIZATION_VERSION, modelHash: this.modelHash, seed: this.seed, policy: { ...this.policy },
      events: this.events, frames: this.frames.map(item => item.frame), final: { timeUs: result.simulatedUntilUs, ordinal: this.lastOrdinal, counters: this.counters() },
      status: result.status, cutoffReason: result.cutoffReason,
      coverage: { observedEvents: this.observedEvents, retainedEvents: this.events.length, omittedEvents: this.observedEvents - this.events.length, selectedRoots: this.selected.size, omittedRoots: this.omittedRoots, edgeUpdatesOmitted: this.edgeUpdatesOmitted, framesOmitted: this.frameIndex - this.frames.length, byteLimited: this.byteLimited, details: 'complete', roots: [...this.selected.values()].map(item => ({ ...item })), ...(this.schedules.size && { jobs: { selectedRuns: this.runs.size, omittedRuns: this.omittedRuns, runs: [...this.runs.values()].map(item => ({ ...item })) } }) }
    };
    const fits = (): boolean => visualizationBytes(canonicalJson(data)) <= this.policy.maxBytes;
    if (!fits()) {
      data.coverage.byteLimited = true; data.coverage.framesOmitted += data.frames.length; data.frames = [];
      if (!fits()) {
        data.final.counters.components = []; data.final.counters.brokers = []; data.final.counters.edges = []; data.coverage.details = 'global-only';
        if (!fits()) {
          for (const root of [...data.coverage.roots, ...data.coverage.jobs?.runs ?? []]) { root.omittedEvents += root.retainedEvents; root.retainedEvents = 0; root.terminalRetained = false; }
          data.events = []; data.coverage.retainedEvents = 0; data.coverage.omittedEvents = this.observedEvents;
          if (!fits()) throw new RangeError('Visualization byte limit exceeded.');
        }
      }
    }
    // The one successful full UTF-8 check includes metadata and summaries. The
    // transport computes the canonical digest once; no unused hash is made here.
    this.events = []; this.frames = []; this.selected.clear(); this.runs.clear(); this.schedules.clear(); this.bandRuns.clear(); this.components.clear(); this.brokers.clear(); this.edges.clear();
    this.rootWindows.clear(); this.windowUsage.clear(); this.evicted.clear();
    return data;
  }
}
