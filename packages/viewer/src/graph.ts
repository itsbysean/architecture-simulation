import type { Architecture, SimulationSnapshot, Step } from '@psim/contract';
import { svg } from './dom';
import { SvgParticleRenderer } from './particle-renderer';
import type { ParticleStatus } from './particle-renderer';
import type { FlowEdge, FlowPoint } from './flow-timeline';
import { eventLabel } from './replay-state';
import type { ReplayState } from './replay-state';

export const kindLabels = {
  'http-service': 'HTTP Service', 'message-consumer': 'Message Consumer', processor: 'Processor', db: 'DB', nosql: 'NoSQL', cache: 'Cache', queue: 'Queue',
  'event-stream': 'Event Stream', pubsub: 'Pub/Sub', 'object-storage': 'Object Storage', 'external-service': 'External Service', 'load-balancer': 'Load Balancer'
} as const;
export interface Connection { id: string; visualizationId: string; from: string; to: string; async: boolean; label: string; flowId: string | null }
export function connections(model: Architecture): Connection[] {
  const edges: Connection[] = [];
  const steps = (items: Step[], from: string, flowId: string, miss = false): void => {
    for (const step of items) {
      edges.push({ id: step.id, visualizationId: `step:${flowId}:${step.id}`, from, to: step.targetId, async: false, label: `${miss ? 'miss: ' : ''}${step.kind === 'publish' ? 'publish ack' : step.kind}`, flowId });
      if (step.kind === 'cache') steps(step.missSteps, from, flowId, true);
    }
  };
  for (const flow of model.flows) steps(flow.steps, flow.entryComponentId, flow.id);
  for (const subscription of model.subscriptions) edges.push({ id: subscription.id, visualizationId: `subscription:${subscription.id}`, from: subscription.brokerId, to: subscription.consumerId, async: true, label: 'delivery', flowId: null });
  for (const component of model.components) if (component.kind === 'load-balancer') component.config.targetFlowIds.forEach((target, index) => edges.push({ id: `${component.id}_${index}`, visualizationId: `route:${component.id}:${target}`, from: component.id, to: model.flows.find(flow => flow.id === target)!.entryComponentId, async: false, label: 'route', flowId: null }));
  return edges.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** One cubic defines both the visible SVG edge and its particle positions. */
export function connectionGeometry(edge: Connection, from: FlowPoint, to: FlowPoint): FlowEdge & { d: string } {
  const x1 = from.x + 190; const y1 = from.y + 38; const x2 = to.x; const y2 = to.y + 38;
  return { id: edge.visualizationId, from: edge.from, to: edge.to, async: edge.async, d: `M${x1},${y1} C${x1 + 30},${y1} ${x2 - 30},${y2} ${x2},${y2}`,
    pointAt: progress => {
      const t = Math.max(0, Math.min(1, progress)); const u = 1 - t;
      return { x: u * u * u * x1 + 3 * u * u * t * (x1 + 30) + 3 * u * t * t * (x2 - 30) + t * t * t * x2, y: u * u * u * y1 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y2 };
    } };
}

export function layout(model: Architecture): Map<string, { x: number; y: number }> {
  const ids = model.components.map(component => component.id).sort(); const edges = connections(model);
  const levels = new Map(ids.map(id => [id, 0])); const incoming = new Map(ids.map(id => [id, 0]));
  for (const edge of edges) incoming.set(edge.to, incoming.get(edge.to)! + 1);
  const ready = ids.filter(id => incoming.get(id) === 0);
  while (ready.length) {
    ready.sort(); const id = ready.shift()!;
    for (const edge of edges.filter(edge => edge.from === id)) {
      levels.set(edge.to, Math.max(levels.get(edge.to)!, levels.get(id)! + 1)); incoming.set(edge.to, incoming.get(edge.to)! - 1);
      if (incoming.get(edge.to) === 0) ready.push(edge.to);
    }
  }
  const rows = new Map<number, number>(); const positions = new Map<string, { x: number; y: number }>();
  for (const id of ids) { const level = levels.get(id)!; const row = rows.get(level) ?? 0; positions.set(id, { x: 24 + level * 235, y: 30 + row * 112 }); rows.set(level, row + 1); }
  for (const position of model.view?.positions ?? []) positions.set(position.componentId, { x: Math.max(-10000, Math.min(10000, position.x)), y: Math.max(-10000, Math.min(10000, position.y)) });
  return positions;
}

export class GraphView {
  private readonly interactions = new AbortController();
  private disposed = false;
  readonly node: SVGSVGElement;
  readonly particles: SvgParticleRenderer;
  private readonly groups = new Map<string, SVGGElement>();
  private readonly captions = new Map<string, SVGTextElement>();
  private readonly observations = new Map<string, SVGTextElement>();
  private readonly edges: { edge: Connection; path: SVGPathElement }[] = [];
  private readonly geometry = new Map<string, FlowEdge>();
  private selected = '';
  private scale = 1;
  private readonly width: number;
  private readonly height: number;
  constructor(model: Architecture, select: (id: string) => void, flowChanged?: (status: ParticleStatus) => void) {
    const positions = layout(model); const all = [...positions.values()];
    const minX = Math.min(0, ...all.map(point => point.x)); const minY = Math.min(0, ...all.map(point => point.y));
    this.width = Math.max(600, ...all.map(point => point.x - minX + 220)); this.height = Math.max(300, ...all.map(point => point.y - minY + 112));
    this.node = svg('svg', { class: 'architecture-graph', role: 'group', 'aria-label': 'Architecture components; Tab selects a node, Enter or Space inspects it', viewBox: `${minX} ${minY} ${this.width} ${this.height}`, width: this.width, height: this.height });
    this.node.append(svg('title', {}, 'Architecture diagram'));
    const defs = svg('defs'); const marker = svg('marker', { id: 'psim-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto' }); marker.append(svg('path', { d: 'M0 0 L8 4 L0 8 Z', fill: 'currentColor' })); defs.append(marker); this.node.append(defs);
    for (const edge of connections(model)) {
      const from = positions.get(edge.from)!; const to = positions.get(edge.to)!;
      const geometry = connectionGeometry(edge, from, to); this.geometry.set(edge.visualizationId, geometry);
      const path = svg('path', { d: geometry.d, class: edge.async ? 'edge edge-async' : 'edge', 'marker-end': 'url(#psim-arrow)', 'data-visualization-id': edge.visualizationId });
      path.append(svg('title', {}, `${edge.from} → ${edge.to}: ${edge.label}`)); this.node.append(path); this.edges.push({ edge, path });
    }
    const components = [...model.components].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    components.forEach((component, index) => {
      const point = positions.get(component.id)!;
      const uid = `psim-node-${component.id}`;
      const group = svg('g', { transform: `translate(${point.x},${point.y})`, class: 'graph-node', role: 'button', tabindex: index === 0 ? 0 : -1, 'aria-labelledby': `${uid}-kind ${uid}-name`, 'aria-describedby': `${uid}-title ${uid}-metrics`, 'data-component-id': component.id, 'aria-pressed': 'false' });
      group.append(svg('rect', { width: 190, height: 78, rx: 7 }));
      group.append(svg('text', { id: `${uid}-kind`, x: 12, y: 21, class: 'node-kind' }, `${kindLabels[component.kind]} `));
      const label = [...component.label].length > 23 ? [...component.label].slice(0, 22).join('') + '…' : component.label;
      const clipId = `psim-label-${component.id}`; const clip = svg('clipPath', { id: clipId }); clip.append(svg('rect', { x: 12, y: 26, width: 166, height: 23 })); defs.append(clip);
      group.append(svg('text', { id: `${uid}-name`, x: 12, y: 42, class: 'node-label', 'clip-path': `url(#${clipId})` }, label));
      defs.append(svg('desc', { id: `${uid}-title` }, component.label));
      const caption = svg('text', { id: `${uid}-metrics`, x: point.x + 12, y: point.y + 62, class: 'node-metrics' }, 'active 0 · waiting 0'); this.captions.set(component.id, caption);
      const observation = svg('text', { x: point.x + 5, y: point.y + 94, class: 'node-observation', 'aria-hidden': 'true' }); this.observations.set(component.id, observation);
      const activate = (): void => { this.select(component.id); select(component.id); };
      group.addEventListener('click', activate, { signal: this.interactions.signal });
      group.addEventListener('keydown', event => {
        if (event.key === 'Enter') activate();
        if (event.key === ' ') event.preventDefault();
        if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
          event.preventDefault(); const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
          const target = components[(index + direction + components.length) % components.length]!;
          this.select(target.id); this.groups.get(target.id)?.focus(); select(target.id);
        }
      }, { signal: this.interactions.signal });
      group.addEventListener('keyup', event => { if (event.key === ' ') { event.preventDefault(); activate(); } }, { signal: this.interactions.signal });
      this.node.append(group, caption, observation); this.groups.set(component.id, group);
    });
    const layer = svg('g', { class: 'flow-particles', 'aria-hidden': 'true', 'pointer-events': 'none' }); this.node.append(layer);
    this.particles = new SvgParticleRenderer(layer, id => this.geometry.get(id), flowChanged);
  }
  select(id: string): void {
    if (this.disposed) return;
    this.selected = id;
    for (const [key, group] of this.groups) { group.setAttribute('aria-pressed', String(key === id)); group.setAttribute('tabindex', key === id ? '0' : '-1'); }
  }
  displayFlow(id: string): void { if (!this.disposed) for (const item of this.edges) item.path.classList.toggle('edge-selected', item.edge.flowId === id); }
  snapshot(snapshot: SimulationSnapshot): void { if (!this.disposed) for (const component of snapshot.components) { const text = this.captions.get(component.componentId); if (text) text.textContent = `active ${component.active} · waiting ${component.queued}`; } }
  replay(state: ReplayState): void {
    if (this.disposed) return;
    const counters = state.aggregate?.counters;
    const components = new Map(counters?.components.map(item => [item.componentId, item]));
    const brokers = new Map(counters?.brokers.map(item => [item.componentId, item]));
    for (const [id, caption] of this.captions) {
      const component = components.get(id); const broker = brokers.get(id);
      const text = broker ? `queued ${broker.queuedCopies} · in flight ${broker.inFlightCopies}` : component ? `active ${component.active} · waiting ${component.queued}` : 'saved details unavailable';
      if (caption.textContent !== text) caption.textContent = text;
      const event = state.observed.get(id); const label = event ? eventLabel(event) : '';
      const observed = this.observations.get(id)!; const clipped = [...label].slice(0, 29).join('');
      if (observed.textContent !== clipped) observed.textContent = clipped;
      const group = this.groups.get(id)!; group.setAttribute('data-observed', label);
      group.classList.toggle('node-failure', Boolean(event && label.startsWith('×')));
      group.setAttribute('data-processing', component ? String(component.processing) : 'unavailable');
      group.setAttribute('data-blocked', component ? String(component.active - component.processing) : 'unavailable');
      group.setAttribute('data-waiting', component ? String(component.queued) : 'unavailable');
    }
    const counts = new Map(counters?.edges.map(item => [item.edgeId, item]));
    const observations = new Map<string, string>();
    for (const event of state.cursor?.observations ?? []) {
      const id = 'edgeId' in event ? event.edgeId : event.type === 'message' ? `subscription:${event.subscriptionId}` : undefined;
      if (id) observations.set(id, eventLabel(event));
    }
    for (const item of this.edges) {
      const count = counts.get(item.edge.visualizationId); const label = observations.get(item.edge.visualizationId);
      item.path.classList.toggle('edge-observed', Boolean(label)); item.path.classList.toggle('edge-failed', Boolean(count?.failed));
      item.path.setAttribute('data-observed', label ?? '');
      item.path.querySelector('title')!.textContent = `${item.edge.from} → ${item.edge.to}: ${item.edge.label}. ${count ? `Saved counts${state.edgeCountersComplete ? '' : ' (partial updates)'}: entered ${count.entered}, success ${count.completed}, failure ${count.failed} (including ${count.rejected} rejections).` : 'No saved per-edge counts.'}${label ? ` Observed cue: ${label}.` : ''}`;
    }
  }
  clearReplay(): void {
    for (const caption of this.captions.values()) caption.textContent = 'no replay frame';
    for (const text of this.observations.values()) text.textContent = '';
    for (const group of this.groups.values()) { group.classList.remove('node-failure'); for (const name of ['data-observed', 'data-processing', 'data-blocked', 'data-waiting']) group.removeAttribute(name); }
    for (const item of this.edges) { item.path.classList.remove('edge-observed', 'edge-failed'); item.path.removeAttribute('data-observed'); item.path.querySelector('title')!.textContent = `${item.edge.from} → ${item.edge.to}: ${item.edge.label}`; }
  }
  zoom(factor: number): void { if (!this.disposed) { this.scale = Math.max(0.25, Math.min(2, this.scale * factor)); this.node.setAttribute('width', String(this.width * this.scale)); this.node.setAttribute('height', String(this.height * this.scale)); } }
  get selectedId(): string { return this.selected; }
  connectedEdges(id: string): string[] { return this.disposed ? [] : this.edges.filter(item => item.edge.from === id || item.edge.to === id).map(item => item.edge.visualizationId); }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.interactions.abort(); this.particles.dispose(); this.clearReplay(); this.geometry.clear();
    for (const group of this.groups.values()) { group.setAttribute('tabindex', '-1'); group.setAttribute('aria-disabled', 'true'); }
  }
}
