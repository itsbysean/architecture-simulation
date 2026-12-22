import { VISUALIZATION_LIMITS } from '@architecture-simulation/contract';
import type { VisualizationData, VisualizationEvent } from '@architecture-simulation/contract';

export const FLOW_MOVE_MS = 120;
export interface FlowPoint { x: number; y: number }
export interface FlowEdge { id: string; from: string; to: string; async: boolean; pointAt: (progress: number) => FlowPoint }
export type FlowKind = 'request' | 'response' | 'publish' | 'acknowledgement' | 'delivery';
export interface FlowTransition {
  event: VisualizationEvent; edge: FlowEdge; direction: 1 | -1; kind: FlowKind;
  outcome: 'success' | 'failure' | null;
}
export interface FlowWave { startMs: number; endMs: number; timeUs: number; ordinalBefore: number; transitions: FlowTransition[]; observations: VisualizationEvent[] }
export interface FlowCoverage { sourceOmittedEvents: number; gappedRoots: number; gappedCues: number; invalidRoots: number; invalidCues: number; missingEdges: number; cappedRoots: number; capOmissions: number; retainedCues: number }
export interface FlowFrame { presentationMs: number; timeUs: number; ordinal: number; staged: boolean; completed: boolean; observations: VisualizationEvent[]; active: { transition: FlowTransition; progress: number }[] }
interface Candidate { event: VisualizationEvent; edgeId: string; from: string; to: string; async: boolean; direction: 1 | -1; kind: FlowKind; outcome: FlowTransition['outcome'] }

export const CLIENT_ID = ':client';
export const clientEdgeId = (entry: string): string => `client:${entry}`;
export const scheduleNodeId = (id: string): string => `:schedule:${id}`;
export const scheduleEdgeId = (id: string): string => `schedule:${id}`;

function candidate(event: VisualizationEvent): Candidate | undefined {
  if (event.type === 'arrival' || event.type === 'http-completed') {
    const edgeId = clientEdgeId(event.componentId);
    const incoming = event.type === 'arrival';
    return { event, edgeId, from: CLIENT_ID, to: event.componentId, async: false,
      direction: incoming ? 1 : -1, kind: incoming ? 'request' : 'response', outcome: incoming ? null : event.outcome };
  }
  if (event.type === 'request' && event.edgeId && event.sourceComponentId && ['entered', 'completed', 'rejected'].includes(event.phase)) return {
    event, edgeId: event.edgeId, from: event.sourceComponentId, to: event.componentId, async: false,
    direction: event.phase === 'entered' ? 1 : -1, kind: event.phase === 'entered' ? 'request' : 'response', outcome: event.outcome
  };
  if (event.type === 'job-started') return { event, edgeId: scheduleEdgeId(event.scheduleId), from: scheduleNodeId(event.scheduleId), to: event.componentId, async: false, direction: 1, kind: 'request', outcome: null };
  if (event.type === 'publish') return { event, edgeId: event.edgeId, from: event.sourceComponentId, to: event.componentId, async: false, direction: event.phase === 'attempt' ? 1 : -1, kind: event.phase === 'attempt' ? 'publish' : 'acknowledgement', outcome: event.phase === 'attempt' ? null : event.phase === 'acknowledged' ? 'success' : 'failure' };
  if (event.type === 'message' && event.phase === 'dequeued') return { event, edgeId: `subscription:${event.subscriptionId}`, from: event.componentId, to: event.consumerId, async: true, direction: 1, kind: 'delivery', outcome: null };
}

/** Pure presentation plan; no DES execution, metric updates, DOM or wall clock. */
export class FlowTimeline {
  readonly waves: FlowWave[] = [];
  readonly coverage: FlowCoverage;
  readonly maximum: number;
  readonly durationMs: number;
  private readonly stamps: { timeUs: number; ordinal: number }[];
  constructor(readonly data: VisualizationData, resolve: (id: string) => FlowEdge | undefined, maximum: number = VISUALIZATION_LIMITS.maxParticles, lifecycle = false) {
    if (!Number.isSafeInteger(maximum) || maximum < 1) throw new RangeError('Invalid particle limit.');
    if (data.events.length > VISUALIZATION_LIMITS.maxEvents || data.coverage.roots.length + (data.coverage.jobs?.runs.length ?? 0) > VISUALIZATION_LIMITS.maxRoots) throw new RangeError('Display package exceeds timeline limits.');
    this.maximum = Math.min(maximum, data.policy.maxParticles, VISUALIZATION_LIMITS.maxParticles);
    const sampled = [...data.coverage.roots, ...data.coverage.jobs?.runs ?? []];
    const roots = new Map(sampled.map(root => [root.rootId, root]));
    const invalid = new Set<string>(); const capped = new Set<string>(); const transitions = new Map<number, FlowTransition>();
    this.coverage = { sourceOmittedEvents: data.coverage.omittedEvents, gappedRoots: sampled.filter(root => root.omittedEvents > 0).length, gappedCues: 0, invalidRoots: 0, invalidCues: 0, missingEdges: 0, cappedRoots: 0, capOmissions: 0, retainedCues: 0 };
    for (const event of data.events) {
      const cue = candidate(event); if (!cue) continue;
      const root = roots.get(event.rootId);
      if (!root || root.omittedEvents > 0) { this.coverage.gappedCues++; continue; }
      try {
        const edge = resolve(cue.edgeId);
        // A standalone timeline may have only model edges.
        if (!edge && cue.from.startsWith(':')) continue;
        if (!edge || edge.from !== cue.from || edge.to !== cue.to || edge.async !== cue.async || ![edge.pointAt(0), edge.pointAt(1)].every(point => Number.isFinite(point.x) && Number.isFinite(point.y))) throw new Error('Missing edge geometry.');
        transitions.set(event.ordinal, { event, edge, direction: cue.direction, kind: cue.kind, outcome: cue.outcome });
      } catch { invalid.add(event.rootId); this.coverage.missingEdges++; }
    }
    this.coverage.invalidRoots = invalid.size;
    this.coverage.invalidCues = this.coverage.missingEdges;
    // Contract order is retained. No sorting can hide a bad timestamp/ordinal sequence.
    let previousTime = -1; let previousOrdinal = 0;
    for (const event of data.events) {
      if (event.timeUs < previousTime || event.ordinal <= previousOrdinal) throw new Error('Invalid visualization event order.');
      previousTime = event.timeUs; previousOrdinal = event.ordinal;
    }
    let endMs = 0; let lastTimeUs: number | undefined; let groupTimeUs = -1; let groupStartMs = 0; let waveIndex = 0;
    const rootWaves = new Map<string, number>(); let group: FlowWave[] = [];
    const flush = (): void => {
      for (const wave of group) {
        if (!wave.observations.length) continue;
        wave.startMs = endMs; wave.endMs = endMs + FLOW_MOVE_MS;
        this.waves.push(wave); endMs = wave.endMs;
      }
      group = [];
    };
    for (const event of data.events) {
      const transition = transitions.get(event.ordinal);
      if (!transition && !lifecycle) continue;
      const root = roots.get(event.rootId);
      if (!root || root.omittedEvents > 0) continue;
      if (invalid.has(event.rootId)) { if (transition) this.coverage.invalidCues++; continue; }
      if (capped.has(event.rootId)) { if (transition) this.coverage.capOmissions++; continue; }
      if (event.timeUs !== groupTimeUs) {
        flush();
        if (lastTimeUs !== undefined) endMs += (event.timeUs - lastTimeUs) / 1000;
        groupTimeUs = event.timeUs; lastTimeUs = event.timeUs; groupStartMs = endMs; waveIndex = 0; rootWaves.clear();
      }
      waveIndex = Math.max(waveIndex, (rootWaves.get(event.rootId) ?? -1) + 1); rootWaves.set(event.rootId, waveIndex);
      let wave = group[waveIndex];
      if (!wave) { wave = { startMs: groupStartMs, endMs: groupStartMs, timeUs: event.timeUs, ordinalBefore: event.ordinal - 1, transitions: [], observations: [] }; group[waveIndex] = wave; }
      if (transition && wave.transitions.length >= this.maximum) { capped.add(event.rootId); this.coverage.capOmissions++; continue; }
      wave.observations.push(event);
      if (transition) { wave.transitions.push(transition); this.coverage.retainedCues++; }
    }
    flush(); this.coverage.cappedRoots = capped.size;
    this.durationMs = this.waves.length ? endMs + Math.max(0, data.final.timeUs - lastTimeUs!) / 1000 : 0;
    this.stamps = [...data.events, ...data.frames, data.final].map(item => ({ timeUs: item.timeUs, ordinal: item.ordinal })).sort((a, b) => a.timeUs - b.timeUs || a.ordinal - b.ordinal);
  }
  frameAt(presentationMs: number): FlowFrame {
    const elapsed = Math.max(0, Math.min(this.durationMs, presentationMs));
    if (elapsed >= this.durationMs) return { presentationMs: elapsed, timeUs: this.data.final.timeUs, ordinal: this.data.final.ordinal, staged: false, completed: true, observations: [], active: [] };
    let left = 0; let right = this.waves.length;
    while (left < right) { const middle = (left + right) >>> 1; if (this.waves[middle]!.startMs <= elapsed) left = middle + 1; else right = middle; }
    const wave = this.waves[left - 1]!;
    if (elapsed < wave.endMs) return { presentationMs: elapsed, timeUs: wave.timeUs, ordinal: wave.ordinalBefore, staged: true, completed: false, observations: wave.observations, active: wave.transitions.map(transition => ({ transition, progress: (elapsed - wave.startMs) / FLOW_MOVE_MS })) };
    const next = this.waves[left];
    const timeUs = Math.min(next ? next.timeUs - 1 : this.data.final.timeUs, wave.timeUs + Math.floor((elapsed - wave.endMs) * 1000));
    left = 0; right = this.stamps.length;
    while (left < right) { const middle = (left + right) >>> 1; if (this.stamps[middle]!.timeUs <= timeUs) left = middle + 1; else right = middle; }
    return { presentationMs: elapsed, timeUs, ordinal: this.stamps[left - 1]?.ordinal ?? 0, staged: false, completed: false, observations: [], active: [] };
  }
}
