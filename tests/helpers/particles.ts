import type { Architecture, VisualizationData, VisualizationEvent } from '@architecture-simulation/contract';
import { connections, connectionGeometry, layout } from '../../packages/viewer/src/graph';
import type { FlowEdge } from '../../packages/viewer/src/flow-timeline';
import type { ParticleEnvironment } from '../../packages/viewer/src/particle-renderer';

export function geometry(model: Architecture): Map<string, FlowEdge> {
  const positions = layout(model);
  return new Map(connections(model).map(edge => [edge.visualizationId, connectionGeometry(edge, positions.get(edge.from)!, positions.get(edge.to)!)]));
}
export class TestPath {
  readonly attributes = new Map<string, string>();
  setAttribute(key: string, value: string): void { this.attributes.set(key, value); }
  removeAttribute(key: string): void { this.attributes.delete(key); }
  getAttribute(key: string): string | null { return this.attributes.get(key) ?? null; }
}
export class TestLayer {
  children: TestPath[] = []; isConnected = true;
  append(node: TestPath): void { this.children.push(node); }
  replaceChildren(): void { this.children = []; }
  remove(): void { this.isConnected = false; }
  get svg(): SVGGElement { return this as unknown as SVGGElement; }
}
export class TestFrames {
  readonly pending = new Map<number, FrameRequestCallback>();
  now = 0; created = 0; requests = 0; cancelled = 0; allowed = true; hidden = false;
  readonly environment: ParticleEnvironment = {
    request: callback => { const id = ++this.requests; this.pending.set(id, callback); return id; },
    cancel: id => { this.pending.delete(id); this.cancelled++; },
    create: () => { this.created++; return new TestPath() as unknown as SVGPathElement; },
    motionAllowed: () => this.allowed, now: () => this.now, hidden: () => this.hidden
  };
  tick(time = this.now): void { this.now = time; const callbacks = [...this.pending.values()]; this.pending.clear(); callbacks.forEach(callback => callback(time)); }
}

/** Hand-authored burst input for presentation bounds, not a calculation oracle. */
export function burstPackage(base: VisualizationData, rootCount: number, moves = 1): VisualizationData {
  const data = structuredClone(base); const events: VisualizationEvent[] = []; let ordinal = 1;
  data.coverage.roots = [];
  for (let root = 0; root < rootCount; root++) {
    const rootId = `burst:${root}`;
    data.coverage.roots.push({ rootId, retainedEvents: moves, omittedEvents: 0, terminalRetained: false });
  }
  for (let move = 0; move < moves; move++) for (let root = 0; root < rootCount; root++) {
    const rootId = `burst:${root}`;
    events.push({ type: 'request', phase: 'entered', timeUs: 1000, ordinal: ordinal++, rootId, componentId: 'logic', callId: `${rootId}/call/${move}`, parentCallId: null, messageId: null, sourceComponentId: 'api', flowId: 'logic_flow', edgeId: 'step:http_flow:step_logic', wasQueued: false, outcome: null, reason: null });
  }
  data.events = events; data.frames = []; data.final = { ...data.final, timeUs: 1000, ordinal };
  data.coverage.selectedRoots = rootCount; data.coverage.omittedRoots = 0; data.coverage.observedEvents = events.length; data.coverage.retainedEvents = events.length; data.coverage.omittedEvents = 0;
  return data;
}
