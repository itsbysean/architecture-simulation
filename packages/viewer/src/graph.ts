import type { Architecture, SimulationResult, SimulationSnapshot, Step } from '@architecture-simulation/contract';
import { arrangeApplications, applicationPanel, deploymentFolders } from './application';
import { svg } from './dom';
import { SvgParticleRenderer } from './particle-renderer';
import type { ParticleStatus } from './particle-renderer';
import { CLIENT_ID, clientEdgeId, scheduleEdgeId, scheduleNodeId, type FlowPoint } from './flow-timeline';
import { ClientView } from './client-view';
import { ScheduleView } from './schedule-view';
import { eventLabel } from './replay-state';
import { componentIcon } from './icons';
import { nodePresentation, componentCapacity, occupancyRatio, nodeNameLines } from './node-presentation';
import { boundsOf, connectionGeometry, fitScale, NODE_WIDTH, NODE_HEIGHT } from './graph-geometry';
import type { Bounds, EdgeGeometry } from './graph-geometry';
import type { ReplayState } from './replay-state';
export const kindLabels = {
    'http-service': 'HTTP Service', 'message-consumer': 'Message Consumer', processor: 'Processor', db: 'DB', nosql: 'NoSQL', cache: 'Cache', queue: 'Queue',
    'event-stream': 'Event Stream', pubsub: 'Pub/Sub', 'object-storage': 'Object Storage', 'external-service': 'External Service', 'load-balancer': 'Load Balancer'
} as const;
export interface Connection {
    id: string;
    visualizationId: string;
    from: string;
    to: string;
    async: boolean;
    label: string;
}
export function connections(model: Architecture): Connection[] {
    const edges: Connection[] = [];
    const steps = (items: Step[], from: string, flowId: string, miss = false): void => {
        for (const step of items) {
            edges.push({ id: step.id, visualizationId: `step:${flowId}:${step.id}`, from, to: step.targetId, async: false, label: `${miss ? 'miss: ' : ''}${step.kind === 'publish' ? 'publish ack' : step.kind}` });
            if (step.kind === 'cache')
                steps(step.missSteps, from, flowId, true);
        }
    };
    for (const flow of model.flows)
        steps(flow.steps, flow.entryComponentId, flow.id);
    for (const subscription of model.subscriptions)
        edges.push({ id: subscription.id, visualizationId: `subscription:${subscription.id}`, from: subscription.brokerId, to: subscription.consumerId, async: true, label: 'delivery' });
    for (const component of model.components)
        if (component.kind === 'load-balancer')
            component.config.targetFlowIds.forEach((target, index) => edges.push({ id: `${component.id}_${index}`, visualizationId: `route:${component.id}:${target}`, from: component.id, to: model.flows.find(flow => flow.id === target)!.entryComponentId, async: false, label: 'route' }));
    return edges.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
export { connectionGeometry } from './graph-geometry';
/** Steps between the same two components share one drawn line. Each step keeps its own ID. */
export function bundleConnections(edges: Connection[]): Connection[][] {
    const bundles = new Map<string, Connection[]>();
    for (const edge of edges) {
        const key = JSON.stringify([edge.from, edge.to, edge.async]);
        const bundle = bundles.get(key);
        if (bundle) bundle.push(edge); else bundles.set(key, [edge]);
    }
    return [...bundles.values()];
}
const bundleLabel = (members: Connection[]): string => {
    const counts = new Map<string, number>();
    for (const { label } of members) counts.set(label, (counts.get(label) ?? 0) + 1);
    const steps = [...counts].map(([label, count]) => members.length > 1 ? `${count} × ${label}` : label).join(', ');
    return `${members[0]!.from} → ${members[0]!.to}: ${steps}`;
};
export function layout(model: Architecture): Map<string, {
    x: number;
    y: number;
}> {
    const ids = model.components.map(component => component.id).sort();
    const edges = connections(model);
    const levels = new Map(ids.map(id => [id, 0]));
    const incoming = new Map(ids.map(id => [id, 0]));
    for (const edge of edges)
        incoming.set(edge.to, incoming.get(edge.to)! + 1);
    const ready = ids.filter(id => incoming.get(id) === 0);
    while (ready.length) {
        ready.sort();
        const id = ready.shift()!;
        for (const edge of edges.filter(edge => edge.from === id)) {
            levels.set(edge.to, Math.max(levels.get(edge.to)!, levels.get(id)! + 1));
            incoming.set(edge.to, incoming.get(edge.to)! - 1);
            if (incoming.get(edge.to) === 0)
                ready.push(edge.to);
        }
    }
    const rows = new Map<number, number>();
    const positions = new Map<string, {
        x: number;
        y: number;
    }>();
    for (const id of ids) {
        const level = levels.get(id)!;
        const row = rows.get(level) ?? 0;
        positions.set(id, { x: 32 + level * 304, y: 32 + row * 228 });
        rows.set(level, row + 1);
    }
    for (const position of model.view?.positions ?? [])
        positions.set(position.componentId, { x: Math.max(-10000, Math.min(10000, position.x)), y: Math.max(-10000, Math.min(10000, position.y)) });
    arrangeApplications(model, positions);
    return positions;
}
interface Card {
    group: SVGGElement;
    label: SVGTextElement;
    value: SVGTextElement;
    bar: SVGRectElement;
    state: SVGTextElement;
    secondary: SVGTextElement;
    description: SVGDescElement;
}
const text = (node: Element, value: string): void => { if (node.textContent !== value)
    node.textContent = value; };
const attribute = (node: Element, key: string, value: string): void => { if (node.getAttribute(key) !== value)
    node.setAttribute(key, value); };
const clipped = (value: string, count: number): string => [...value].length > count ? [...value].slice(0, count - 1).join('') + '…' : value;
let graphId = 0;
export class GraphView {
    private readonly interactions = new AbortController();
    private disposed = false;
    readonly node: SVGSVGElement;
    readonly particles: SvgParticleRenderer;
    private readonly cards = new Map<string, Card>();
    private readonly edges: {
        edge: Connection;
        members: Connection[];
        path: SVGPathElement;
        hit: SVGPathElement;
        outcome: SVGTextElement;
    }[] = [];
    private readonly geometry = new Map<string, EdgeGeometry>();
    private readonly positions: Map<string, FlowPoint>;
    private selected = '';
    private selectedEdge = '';
    private scale = 1;
    private readonly bounds: Bounds;
    private viewport: HTMLElement | undefined;
    private cameraChanged: ((scale: number) => void) | undefined;
    private drag: {
        pointer: number;
        x: number;
        y: number;
        left: number;
        top: number;
    } | undefined;
    readonly overlaps: boolean;
    private readonly client: ClientView | undefined;
    private readonly schedules: ScheduleView[];
    constructor(private model: Architecture, select: (id: string) => void, flowChanged?: (status: ParticleStatus) => void, private readonly edgeSelected?: (id: string, from: string) => void) {
        const positions = this.positions = layout(model);
        const all = [...positions.values()];
        const entries = [...new Set(model.workloads.map(w => w.entryId))];
        const sourceX = Math.min(...all.map(p => p.x)) - 304;
        // Vertical space that a source card occupies. The Client folder is taller than its card.
        const taken: [number, number][] = [];
        if (entries.length) {
            const ys = entries.map(id => positions.get(id)!.y);
            const source = { x: sourceX, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
            this.client = new ClientView(source);
            this.client.update(model);
            positions.set(CLIENT_ID, source);
            all.push(source);
            taken.push([source.y - 52, source.y + NODE_HEIGHT + 18]);
        }
        // Each schedule sits left of its target. It moves down only to avoid another source card.
        const targets = [...model.schedules ?? []].sort((a, b) => positions.get(a.targetId)!.y - positions.get(b.targetId)!.y || (a.id < b.id ? -1 : 1));
        this.schedules = targets.map(schedule => {
            let y = positions.get(schedule.targetId)!.y;
            for (const [top, bottom] of taken.slice().sort((a, b) => a[0] - b[0]))
                if (y < bottom + 16 && y + NODE_HEIGHT > top - 16) y = bottom + 16;
            const source = { x: sourceX, y };
            taken.push([y, y + NODE_HEIGHT]);
            positions.set(scheduleNodeId(schedule.id), source);
            all.push(source);
            const view = new ScheduleView(schedule.id, source);
            view.update(model);
            return view;
        });
        const clientEdges = entries.map(to => ({ id: clientEdgeId(to), visualizationId: clientEdgeId(to), from: CLIENT_ID, to, async: false, label: 'HTTP' }));
        const triggerEdges = (model.schedules ?? []).map(s => ({ id: scheduleEdgeId(s.id), visualizationId: scheduleEdgeId(s.id), from: scheduleNodeId(s.id), to: s.targetId, async: false, label: 'trigger' }));
        const items = [...connections(model), ...clientEdges, ...triggerEdges];
        const compact = new Set<string>();
        const grouped = Boolean(model.view?.applications?.length);
        const bundles = bundleConnections(items);
        const routes = bundles.map(members => {
            const edge = members[0]!;
            const parallel = bundles.map(other => other[0]!).filter(other => other.from === edge.from && other.to === edge.to).sort((a, b) => a.visualizationId < b.visualizationId ? -1 : 1);
            const route = () => connectionGeometry(edge, positions.get(edge.from)!, positions.get(edge.to)!, {
                positions, index: parallel.indexOf(edge), count: parallel.length, grouped, compact
            });
            const geometry = route();
            // Particles find geometry by step ID. Each step needs its own object with its own ID.
            const steps = members.map((member, index) => index ? { ...geometry, id: member.visualizationId } : geometry);
            steps.forEach(step => this.geometry.set(step.id, step));
            return { route, geometry, steps };
        });
        const ports = svg('g', { class: 'connection-ports', 'aria-hidden': 'true', 'pointer-events': 'none' });
        const paths: SVGPathElement[] = [];
        const panels = deploymentFolders(model).map(app => applicationPanel(app, positions, this.interactions.signal,
            (id, top, height) => {
                const x = positions.get(id)!.x;
                if (height < NODE_HEIGHT) compact.add(id); else compact.delete(id);
                positions.set(id, { x, y: top + (height - NODE_HEIGHT) / 2 });
                if (id === CLIENT_ID) {
                    this.client!.node.classList.toggle('compact', height < NODE_HEIGHT);
                    return;
                }
                const group = this.cards.get(id)!.group;
                const shell = group.parentElement!;
                shell.classList.toggle('compact', height < NODE_HEIGHT);
                attribute(shell, 'transform', `translate(${x},${top})`);
                attribute(group.querySelector('.node-surface')!, 'height', String(height));
            }, () => {
                ports.replaceChildren();
                routes.forEach(({ route, geometry, steps }, index) => {
                    // Active transitions hold these exact geometry objects, including while paused.
                    const next = route();
                    for (const step of steps) Object.assign(step, next, { id: step.id });
                    attribute(paths[index]!, 'd', geometry.d);
                    const target = this.edges[index];
                    if (target) {
                        attribute(target.hit, 'd', geometry.d);
                        const middle = geometry.pointAt(.5);
                        attribute(target.outcome, 'x', String(middle.x));
                        attribute(target.outcome, 'y', String(middle.y - 10));
                    }
                    for (const p of [geometry.start, geometry.end])
                        ports.append(svg('circle', { cx: p.x, cy: p.y, r: 4, class: 'connection-port' }));
                });
                this.particles.refreshGeometry();
            }));
        this.bounds = boundsOf([...panels.flatMap(p => p.corners), ...all.flatMap(p => [p, { x: p.x + NODE_WIDTH, y: p.y + NODE_HEIGHT }]), ...[...this.geometry.values()].flatMap(g => [{ x: g.bounds.x, y: g.bounds.y }, { x: g.bounds.x + g.bounds.width, y: g.bounds.y + g.bounds.height }])], 24);
        this.overlaps = all.some((p, i) => all.some((q, j) => j > i && Math.abs(p.x - q.x) < NODE_WIDTH && Math.abs(p.y - q.y) < NODE_HEIGHT));
        const uid = `architecture-simulation-graph-${++graphId}`;
        this.node = svg('svg', { class: 'architecture-graph', role: 'group', 'aria-label': 'Architecture components; Tab selects a node, Enter or Space inspects it', viewBox: `${this.bounds.x} ${this.bounds.y} ${this.bounds.width} ${this.bounds.height}`, width: this.bounds.width, height: this.bounds.height });
        this.node.append(svg('title', {}, 'Architecture diagram'), svg('desc', {}, this.overlaps ? 'Supplied positions overlap larger cards. Use Explorer and Inspector for full details; positions are preserved.' : 'Use + or − to zoom and Fit to show the diagram. When zoomed in, drag blank space or scroll to pan.'));
        this.node.dataset['overlaps'] = String(this.overlaps);
        const defs = svg('defs');
        const marker = svg('marker', { id: `${uid}-arrow`, markerWidth: 8, markerHeight: 8, refX: 12, refY: 4, orient: 'auto', markerUnits: 'userSpaceOnUse' });
        marker.append(svg('path', { d: 'M0 0 L8 4 L0 8 Z', fill: 'context-stroke' }));
        defs.append(marker);
        this.node.append(defs, ...panels.map(p => p.panel));
        this.updateApplications(model);
        for (const [edgeIndex, members] of bundles.entries()) {
            const edge = members[0]!;
            const geometry = this.geometry.get(edge.visualizationId)!;
            const path = svg('path', { d: geometry.d, class: edge.async ? 'edge edge-async' : 'edge', 'marker-end': `url(#${uid}-arrow)`, 'data-visualization-id': edge.visualizationId });
            paths.push(path);
            if (edge.from.startsWith(':')) {
                // Source edges show particles. They are not selectable model connections.
                path.append(svg('title', {}, edge.from === CLIENT_ID ? `Client → ${edge.to} (HTTP)` : `Schedule → ${edge.to} (trigger)`));
                this.node.append(path);
                for (const p of [geometry.start, geometry.end])
                    ports.append(svg('circle', { cx: p.x, cy: p.y, r: 4, class: 'connection-port' }));
                continue;
            }
            const label = bundleLabel(members);
            path.append(svg('title', {}, label));
            const hit = svg('path', { d: geometry.d, class: 'edge-hit', role: 'button', tabindex: edgeIndex === 0 ? 0 : -1, 'aria-label': label, 'aria-pressed': 'false', 'data-edge-id': edge.visualizationId });
            const activate = (): void => { if (!this.disposed)
                edgeSelected?.(edge.visualizationId, edge.from); };
            hit.addEventListener('click', activate, { signal: this.interactions.signal });
            hit.addEventListener('focus', () => path.classList.add('edge-focused'), { signal: this.interactions.signal });
            hit.addEventListener('blur', () => path.classList.remove('edge-focused'), { signal: this.interactions.signal });
            hit.addEventListener('keydown', e => {
                if (e.key === 'Enter')
                    activate();
                if (e.key === ' ')
                    e.preventDefault();
                if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
                    e.preventDefault();
                    const direction = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
                    const index = e.key === 'Home' ? 0 : e.key === 'End' ? this.edges.length - 1 : (edgeIndex + direction + this.edges.length) % this.edges.length;
                    const next = this.edges[index]!;
                    edgeSelected?.(next.edge.visualizationId, next.edge.from);
                    next.hit.focus();
                }
            }, { signal: this.interactions.signal });
            hit.addEventListener('keyup', e => { if (e.key === ' ') {
                e.preventDefault();
                activate();
            } }, { signal: this.interactions.signal });
            const middle = geometry.pointAt(.5);
            const outcome = svg('text', { x: middle.x, y: middle.y - 10, class: 'edge-outcome', 'text-anchor': 'middle', 'pointer-events': 'none' });
            this.node.append(path, hit, outcome);
            this.edges.push({ edge, members, path, hit, outcome });
            for (const p of [geometry.start, geometry.end])
                ports.append(svg('circle', { cx: p.x, cy: p.y, r: 4, class: 'connection-port' }));
        }
        const components = [...model.components].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
        components.forEach((component, index) => {
            const p = positions.get(component.id)!;
            const projection = nodePresentation(component, model);
            const nameLines = nodeNameLines(component.label, 14);
            const shownName = nameLines.join(' ');
            // Voice labels contain the literal visible name, including ellipsis.
            // Preserve the full model name when the bounded card cannot show it.
            const accessibleName = shownName === component.label ? shownName : `${shownName}; full name: ${component.label}`;
            const id = `${uid}-${component.id}`;
            const shell = svg('g', { transform: `translate(${p.x},${p.y})`, class: `graph-card kind-${component.kind}`, 'data-card-id': component.id });
            const group = svg('g', { class: 'graph-node', role: 'button', tabindex: index === 0 ? 0 : -1, 'aria-label': `${projection.kind}: ${accessibleName} (${kindLabels[component.kind]})`, 'aria-describedby': `${id}-description`, 'aria-pressed': 'false', 'data-component-id': component.id });
            // The full footprint remains clickable even around irregular paper shapes.
            group.append(
                svg('rect', { class: 'node-surface', width: NODE_WIDTH, height: NODE_HEIGHT, rx: 12 }),
                svg('rect', { class: 'node-readout', x: 5, y: 68, width: 206, height: 68, rx: 9 })
            );
            const icon = componentIcon(component.kind);
            icon.setAttribute('width', '94');
            icon.setAttribute('height', '66');
            group.append(icon);
            const kind = svg('text', { x: 92, y: 22, class: 'node-kind' }, projection.kind + ' ');
            const name = svg('text', { x: 92, y: 42, class: 'node-label', 'aria-hidden': 'true' });
            const setName = (lines: string[]): void => name.replaceChildren(...lines.map((line, index) => svg('tspan', { x: 92, y: 42 + index * 17 }, line + (index < lines.length - 1 ? ' ' : ''))));
            setName(nameLines);
            // Fonts differ by system. Measure after attachment, wrap a wide name at a space, then narrow a line that is still wide.
            queueMicrotask(() => {
                if (this.disposed) return;
                const space = shownName.lastIndexOf(' ');
                if (nameLines.length === 1 && space >= 0 && name.getComputedTextLength?.() > 118)
                    setName([shownName.slice(0, space), shownName.slice(space + 1)]);
                for (const line of name.querySelectorAll('tspan'))
                    if (line.getComputedTextLength?.() > 118) {
                        line.setAttribute('textLength', '118');
                        line.setAttribute('lengthAdjust', 'spacingAndGlyphs');
                    }
            });
            const clip = svg('clipPath', { id: `${id}-clip` });
            clip.append(svg('rect', { x: 92, y: 6, width: 121, height: 61 }));
            defs.append(clip);
            name.setAttribute('clip-path', `url(#${id}-clip)`);
            kind.setAttribute('clip-path', `url(#${id}-clip)`);
            const label = svg('text', { x: 16, y: 83, class: 'node-metric-label' }, projection.label);
            const value = svg('text', { x: 200, y: 83, 'text-anchor': 'end', class: 'node-metric-value' }, projection.value);
            const bar = svg('rect', { x: 16, y: 93, width: 0, height: 6, rx: 3, class: 'node-fill' });
            const state = svg('text', { x: 16, y: 115, class: 'node-state' });
            const secondary = svg('text', { x: 16, y: 131, class: 'node-secondary' });
            const bodyClip = svg('clipPath', { id: `${id}-body` });
            bodyClip.append(svg('rect', { x: 15, y: 70, width: 186, height: 64 }));
            defs.append(bodyClip);
            const body = svg('g', { class: 'node-body', 'pointer-events': 'none', 'clip-path': `url(#${id}-body)` });
            body.append(label, value, svg('rect', { x: 16, y: 93, width: 184, height: 6, rx: 3, class: 'node-track' }), bar, state, secondary);
            const description = svg('desc', { id: `${id}-description` });
            group.append(kind, name, svg('path', { d: 'M194 11l3 3 5-6', class: 'node-selection', 'aria-hidden': 'true' }));
            defs.append(description);
            shell.append(svg('title', {}, component.label));
            this.cards.set(component.id, { group, label, value, bar, state, secondary, description });
            const activate = (): void => { if (!this.disposed)
                select(component.id); };
            group.addEventListener('click', activate, { signal: this.interactions.signal });
            group.addEventListener('keydown', event => {
                if (event.key === 'Enter')
                    activate();
                if (event.key === ' ')
                    event.preventDefault();
                if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
                    event.preventDefault();
                    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
                    const target = components[(index + direction + components.length) % components.length]!;
                    select(target.id);
                    this.reveal(this.selected);
                    this.cards.get(this.selected)?.group.focus({ preventScroll: true });
                }
            }, { signal: this.interactions.signal });
            group.addEventListener('keyup', event => { if (event.key === ' ') {
                event.preventDefault();
                activate();
            } }, { signal: this.interactions.signal });
            shell.append(group, body);
            this.node.append(shell);
        });
        this.node.append(...this.client ? [this.client.node] : [], ...this.schedules.map(view => view.node), ports);
        const layer = svg('g', { class: 'flow-particles', 'aria-hidden': 'true', 'pointer-events': 'none' });
        this.node.append(layer);
        this.particles = new SvgParticleRenderer(layer, id => this.geometry.get(id), status => {
            const moving = status.state === 'playing' && !status.hidden && !status.motionOff && !status.reducedMotion;
            this.node.toggleAttribute('data-moving', moving);
            this.node.toggleAttribute('data-paused', status.state === 'paused' && !status.motionOff && !status.reducedMotion);
            flowChanged?.(status);
        });
        this.paintCards();
    }
    private paintCards(state?: ReplayState): void {
        for (const component of this.model.components) {
            const card = this.cards.get(component.id)!;
            const p = nodePresentation(component, this.model, state);
            text(card.label, p.label);
            text(card.value, p.value);
            text(card.state, p.state);
            text(card.secondary, clipped(p.secondary, 30));
            text(card.description, p.description);
            attribute(card.bar, 'width', String(p.ratio === undefined ? 0 : 184 * p.ratio));
            attribute(card.group, 'data-state', p.tone);
            attribute(card.group, 'data-as-of-us', state?.aggregate ? String(state.aggregate.timeUs) : 'unavailable');
            const counters = state?.aggregate?.counters.components.find(c => c.componentId === component.id);
            for (const [name, value] of Object.entries({ processing: counters?.processing, blocked: counters ? counters.active - counters.processing : undefined, waiting: counters?.queued }))
                attribute(card.group, `data-${name}`, value === undefined ? 'unavailable' : String(value));
            const observed = state?.observed.get(component.id);
            attribute(card.group, 'data-observed', observed ? eventLabel(observed) : '');
            card.group.classList.toggle('capacity-unavailable', p.ratio === undefined);
        }
    }
    highlightSignal(id?: string): void {
        for (const [key, card] of this.cards) card.group.toggleAttribute('data-signal', key === id);
    }
    select(id: string): void {
        if (this.disposed)
            return;
        this.selected = id;
        for (const [key, card] of this.cards) {
            attribute(card.group, 'aria-pressed', String(key === id));
            attribute(card.group, 'tabindex', key === id ? '0' : '-1');
        }
        this.selectEdge('');
    }
    selectEdge(id: string): void { if (this.disposed)
        return; this.selectedEdge = id; for (const item of this.edges) {
        const selected = item.members.some(member => member.visualizationId === id);
        item.path.classList.toggle('edge-selected', selected);
        attribute(item.hit, 'aria-pressed', String(selected));
        attribute(item.hit, 'tabindex', selected || !id && item === this.edges[0] ? '0' : '-1');
    } }
    private updateApplications(model: Architecture): void {
        const badges = this.node.querySelectorAll('.app-replicas');
        deploymentFolders(model).forEach((app, i) => {
            if (app.componentIds[0] === CLIENT_ID) return;
            const counts = new Set(app.componentIds.map(id => {
                const config = model.components.find(c => c.id === id)!.config;
                return 'replicas' in config ? config.replicas : undefined;
            }));
            const [replicas] = counts;
            text(badges[i]!, counts.size === 1 && replicas ? `× ${replicas}` : '');
        });
    }
    updatePresentationModel(model: Architecture): void {
        if (this.disposed) return;
        this.model = model; this.updateApplications(model); this.clearReplay();
    }
    snapshot(snapshot: SimulationSnapshot): void {
        if (this.disposed || this.particles.status.timeline)
            return;
        // Live snapshots have exact held slots/waiting, but no local-processing or
        // per-broker copy table. Do not manufacture those missing fields.
        for (const c of snapshot.components) {
            const card = this.cards.get(c.componentId)!;
            const component = this.model.components.find(item => item.id === c.componentId)!;
            if (['queue', 'event-stream', 'pubsub'].includes(component.kind))
                continue;
            const capacity = componentCapacity(component, this.model), ratio = occupancyRatio(c.active, capacity);
            text(card.value, `${c.active}${capacity && capacity > 0 ? ' / ' + capacity : ''}`);
            text(card.state, c.active ? '◉ Occupied' : '○ Idle');
            text(card.secondary, `Waiting ${c.queued} · Blocked —`);
            attribute(card.bar, 'width', String(ratio === undefined ? 0 : 184 * ratio));
            card.group.classList.toggle('capacity-unavailable', ratio === undefined);
            attribute(card.group, 'data-state', ratio === 1 || c.queued ? 'warning' : c.active ? 'occupied' : 'neutral');
            attribute(card.group, 'data-as-of-us', String(snapshot.atUs));
            text(card.description, `Live snapshot ${(snapshot.atUs / 1000).toFixed(3)} ms. In progress ${c.active}; waiting ${c.queued}. Local processing and child-blocked split unavailable. Not CPU utilization.`);
        }
    }
    replay(state: ReplayState): void {
        if (this.disposed)
            return;
        this.client?.update(this.model, state);
        for (const view of this.schedules) view.update(this.model, state);
        this.paintCards(state);
        const counts = new Map(state.aggregate?.counters.edges.map(c => [c.edgeId, c]));
        for (const item of this.edges) {
            const saved = item.members.flatMap(member => counts.get(member.visualizationId) ?? []);
            const c = saved.length ? saved.reduce((sum, next) => ({ ...sum, entered: sum.entered + next.entered, completed: sum.completed + next.completed, failed: sum.failed + next.failed, rejected: sum.rejected + next.rejected })) : undefined;
            text(item.path.querySelector('title')!, `${bundleLabel(item.members)}. ${c ? `Saved counts${state.edgeCountersComplete ? '' : ' (partial updates)'}: entered ${c.entered}, success ${c.completed}, failure ${c.failed} (including ${c.rejected} rejections).` : 'No saved per-edge counts.'}`);
            attribute(item.path, 'data-cumulative-failed', c ? String(c.failed) : 'unavailable');
            text(item.outcome, c?.failed ? `× ${c.failed} total` : '');
        }
    }
    setResult(model: Architecture, result?: SimulationResult): void { this.client?.setResult(model, result); for (const view of this.schedules) view.setResult(model, result); }
    clearReplay(): void { this.client?.update(this.model); for (const view of this.schedules) view.update(this.model); this.paintCards(); for (const card of this.cards.values())
        for (const name of ['data-observed', 'data-processing', 'data-blocked', 'data-waiting'])
            card.group.removeAttribute(name); for (const item of this.edges) {
        item.path.removeAttribute('data-cumulative-failed');
        text(item.outcome, '');
    } }
    mount(viewport: HTMLElement, cameraChanged?: (scale: number) => void): void {
        if (this.disposed || this.viewport)
            return;
        this.viewport = viewport;
        this.cameraChanged = cameraChanged;
        viewport.addEventListener('pointerdown', event => {
            if (this.disposed || this.drag || event.button !== 0 || !event.isPrimary || event.target instanceof Element && event.target.closest('.graph-node,.edge-hit,.app-toggle'))
                return;
            this.drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
            try {
                viewport.setPointerCapture(event.pointerId);
                viewport.dataset['panning'] = 'true';
                event.preventDefault();
            }
            catch {
                this.endPan();
            }
        }, { signal: this.interactions.signal });
        viewport.addEventListener('pointermove', event => { if (this.drag?.pointer === event.pointerId) {
            viewport.scrollLeft = this.drag.left + this.drag.x - event.clientX;
            viewport.scrollTop = this.drag.top + this.drag.y - event.clientY;
        } }, { signal: this.interactions.signal });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
            viewport.addEventListener(type, event => { if (event instanceof PointerEvent && this.drag?.pointer === event.pointerId)
                this.endPan(); }, { signal: this.interactions.signal });
        viewport.addEventListener('wheel', event => { if (!event.altKey || event.ctrlKey || event.metaKey)
            return; event.preventDefault(); this.zoom(Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * .005), { x: event.clientX, y: event.clientY }); }, { passive: false, signal: this.interactions.signal });
        viewport.addEventListener('keydown', event => { if (event.key === 'Escape') {
            this.endPan();
            this.edgeSelected?.('', '');
        } }, { signal: this.interactions.signal });
        this.actualSize();
    }
    private endPan(): void { const drag = this.drag; this.drag = undefined; if (this.viewport) {
        delete this.viewport.dataset['panning'];
        if (drag && this.viewport.hasPointerCapture(drag.pointer))
            this.viewport.releasePointerCapture(drag.pointer);
    } }
    private setScale(scale: number, anchor?: FlowPoint): void {
        if (this.disposed)
            return;
        const viewport = this.viewport;
        const old = this.node.getBoundingClientRect();
        const previous = this.scale;
        const center = anchor ?? (viewport ? { x: viewport.getBoundingClientRect().left + viewport.clientWidth / 2, y: viewport.getBoundingClientRect().top + viewport.clientHeight / 2 } : { x: old.left, y: old.top });
        this.scale = scale;
        this.node.setAttribute('width', String(this.bounds.width * scale));
        this.node.setAttribute('height', String(this.bounds.height * scale));
        if (viewport) {
            const next = this.node.getBoundingClientRect();
            viewport.scrollLeft += (center.x - old.left) * scale / previous - (center.x - next.left);
            viewport.scrollTop += (center.y - old.top) * scale / previous - (center.y - next.top);
        }
        this.cameraChanged?.(scale);
    }
    zoom(factor: number, anchor?: FlowPoint): void { this.setScale(Math.max(.25, Math.min(2, this.scale * factor)), anchor); }
    actualSize(): void { this.setScale(1); }
    fit(): void { if (this.disposed)
        return; this.setScale(this.viewport ? fitScale(this.bounds, this.viewport.clientWidth, this.viewport.clientHeight) : 1); this.viewport?.scrollTo(0, 0); }
    reveal(id: string): void {
        const viewport = this.viewport;
        const group = this.cards.get(id)?.group;
        if (!viewport || !group || this.disposed)
            return;
        const rect = group.getBoundingClientRect(), area = viewport.getBoundingClientRect();
        if (this.scale >= .5 && rect.left >= area.left && rect.right <= area.right && rect.top >= area.top && rect.bottom <= area.bottom)
            return;
        if (this.scale < .5)
            this.actualSize();
        const next = group.getBoundingClientRect();
        viewport.scrollLeft += next.left - area.left - (viewport.clientWidth - next.width) / 2;
        viewport.scrollTop += next.top - area.top - (viewport.clientHeight - next.height) / 2;
    }
    get selectedId(): string { return this.selected; }
    get selectedEdgeId(): string { return this.selectedEdge; }
    get zoomScale(): number { return this.scale; }
    connectedEdges(id: string): string[] { return this.disposed ? [] : this.edges.filter(item => item.edge.from === id || item.edge.to === id).flatMap(item => item.members.map(member => member.visualizationId)); }
    dispose(): void { if (this.disposed)
        return; this.endPan(); this.disposed = true; this.interactions.abort(); this.particles.dispose(); this.clearReplay(); this.geometry.clear(); this.cameraChanged = undefined; for (const card of this.cards.values()) {
        card.group.setAttribute('tabindex', '-1');
        card.group.setAttribute('aria-disabled', 'true');
    } for (const edge of this.edges) {
        edge.hit.setAttribute('tabindex', '-1');
        edge.hit.setAttribute('aria-disabled', 'true');
    } }
}
