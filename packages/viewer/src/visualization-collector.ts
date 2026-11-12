import { canonicalJson, encodeVisualization, VISUALIZATION_LIMITS, VISUALIZATION_VERSION, visualizationBytes } from '@psim/contract';
import type { Architecture, ComponentCounters, CopyCounters, EdgeCounters, RootCoverage, SimulationObservation, SimulationResult, VisualizationCounters, VisualizationData, VisualizationEvent, VisualizationFrame, VisualizationPolicy } from '@psim/contract';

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

  constructor(private readonly modelHash: string, private readonly seed: number, model: Architecture, overrides: Partial<VisualizationPolicy> = {}) {
    const { maxBytes, maxRoots, rootsPerWindow, windowUs, eventsPerRoot, maxEvents, maxFrames, maxEdges, maxParticles } = VISUALIZATION_LIMITS;
    this.policy = { maxBytes, maxRoots, rootsPerWindow, windowUs, eventsPerRoot, maxEvents, maxFrames, maxEdges, maxParticles, ...overrides };
    for (const key of Object.keys(this.policy) as (keyof VisualizationPolicy)[]) if (!Number.isSafeInteger(this.policy[key]) || this.policy[key] < 1 || this.policy[key] > VISUALIZATION_LIMITS[key]) throw new RangeError(`Invalid visualization policy: ${key}`);
    if (this.policy.maxBytes < 32768) throw new RangeError('Visualization budget must be at least 32KiB.');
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
      edges: [...this.edges.values()].map(item => ({ ...item })).sort((a, b) => a.edgeId < b.edgeId ? -1 : a.edgeId > b.edgeId ? 1 : 0)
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
      if (++this.windowRoots <= this.policy.rootsPerWindow && this.selected.size < this.policy.maxRoots) this.selected.set(event.rootId, { rootId: event.rootId, retainedEvents: 0, omittedEvents: 0, terminalRetained: false });
      else this.omittedRoots++;
    }
    const selected = this.selected.get(event.rootId);
    if (!selected) return;
    const bytes = visualizationBytes(JSON.stringify(event)) + 1;
    if (selected.retainedEvents >= this.policy.eventsPerRoot || this.events.length >= this.policy.maxEvents || this.eventBytes + bytes > Math.floor(this.policy.maxBytes / 3)) {
      selected.omittedEvents++; if (this.eventBytes + bytes > Math.floor(this.policy.maxBytes / 3)) this.byteLimited = true;
      return;
    }
    this.events.push({ ...event }); this.eventBytes += bytes; selected.retainedEvents++;
    if (event.type === 'e2e-completed') selected.terminalRetained = true;
  };

  finish(result: SimulationResult): VisualizationData {
    if (this.finalized) throw new Error('Visualization has already been finalized.');
    this.finalized = true;
    const data: VisualizationData = {
      version: VISUALIZATION_VERSION, modelHash: this.modelHash, seed: this.seed, policy: { ...this.policy },
      events: this.events, frames: this.frames.map(item => item.frame), final: { timeUs: result.simulatedUntilUs, ordinal: this.lastOrdinal, counters: this.counters() },
      status: result.status, cutoffReason: result.cutoffReason,
      coverage: { observedEvents: this.observedEvents, retainedEvents: this.events.length, omittedEvents: this.observedEvents - this.events.length, selectedRoots: this.selected.size, omittedRoots: this.omittedRoots, edgeUpdatesOmitted: this.edgeUpdatesOmitted, framesOmitted: this.frameIndex - this.frames.length, byteLimited: this.byteLimited, details: 'complete', roots: [...this.selected.values()].map(item => ({ ...item })) }
    };
    const fits = (): boolean => visualizationBytes(canonicalJson(data)) <= this.policy.maxBytes;
    if (!fits()) { data.coverage.byteLimited = true; data.coverage.framesOmitted += data.frames.length; data.frames = []; }
    if (!fits()) { data.final.counters.components = []; data.final.counters.brokers = []; data.final.counters.edges = []; data.coverage.details = 'global-only'; }
    if (!fits()) {
      for (const root of data.coverage.roots) { root.omittedEvents += root.retainedEvents; root.retainedEvents = 0; root.terminalRetained = false; }
      data.events = []; data.coverage.retainedEvents = 0; data.coverage.omittedEvents = this.observedEvents;
    }
    encodeVisualization(data); // Enforce the exact final UTF-8 budget, including metadata and summaries.
    this.events = []; this.frames = []; this.selected.clear(); this.components.clear(); this.brokers.clear(); this.edges.clear();
    return data;
  }
}
