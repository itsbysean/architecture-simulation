import type { FlowEdge, FlowPoint } from './flow-timeline';
import type { Connection } from './graph';
export const NODE_WIDTH = 216;
export const NODE_HEIGHT = 136;
export const FOLDER_HEADER = 52;
export const COMPACT_HEIGHT = 66;
export interface Bounds {
    x: number;
    y: number;
    width: number;
    height: number;
}
interface Cubic {
    a: FlowPoint;
    b: FlowPoint;
    c: FlowPoint;
    d: FlowPoint;
}
export interface EdgeGeometry extends FlowEdge {
    d: string;
    bounds: Bounds;
    start: FlowPoint;
    end: FlowPoint;
}
const point = (s: Cubic, t: number): FlowPoint => {
    const u = 1 - t;
    return { x: u * u * u * s.a.x + 3 * u * u * t * s.b.x + 3 * u * t * t * s.c.x + t * t * t * s.d.x, y: u * u * u * s.a.y + 3 * u * u * t * s.b.y + 3 * u * t * t * s.c.y + t * t * t * s.d.y };
};
const mix = (a: FlowPoint, b: FlowPoint, t: number): FlowPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const distance = (a: FlowPoint, b: FlowPoint): number => Math.hypot(b.x - a.x, b.y - a.y);
export function boundsOf(points: FlowPoint[], padding = 0): Bounds {
    const x = Math.min(...points.map(p => p.x)) - padding;
    const y = Math.min(...points.map(p => p.y)) - padding;
    return { x, y, width: Math.max(...points.map(p => p.x)) - x + padding, height: Math.max(...points.map(p => p.y)) - y + padding };
}
/** Rounded polyline expressed as cubics, so drawing and sampling share one source. */
function rounded(points: FlowPoint[]): Cubic[] {
    const segments: Cubic[] = [];
    let previous = points[0]!;
    const line = (end: FlowPoint): void => { if (distance(previous, end) > .001)
        segments.push({ a: previous, b: mix(previous, end, 1 / 3), c: mix(previous, end, 2 / 3), d: end }); previous = end; };
    for (let i = 1; i < points.length - 1; i++) {
        const before = points[i - 1]!;
        const corner = points[i]!;
        const after = points[i + 1]!;
        const radius = Math.min(20, distance(before, corner) / 2, distance(corner, after) / 2);
        const enter = mix(corner, before, radius / Math.max(.001, distance(corner, before)));
        const exit = mix(corner, after, radius / Math.max(.001, distance(corner, after)));
        line(enter);
        segments.push({ a: enter, b: mix(enter, corner, 2 / 3), c: mix(exit, corner, 2 / 3), d: exit });
        previous = exit;
    }
    line(points.at(-1)!);
    return segments;
}
export function connectionGeometry(edge: Connection, from: FlowPoint, to: FlowPoint, options: {
    grouped?: boolean;
    compact?: ReadonlySet<string>;
    index?: number;
    count?: number;
    positions?: ReadonlyMap<string, FlowPoint>;
} = {}): EdgeGeometry {
    const index = options.index ?? 0;
    const count = options.count ?? 1;
    const laneOffset = (index - (count - 1) / 2) * 12;
    const offset = Math.max(-28, Math.min(28, laneOffset));
    const fan = laneOffset - offset;
    const reverse = options.grouped && from.x - to.x >= NODE_WIDTH + 40;
    const direction = reverse ? -1 : 1;
    const port = reverse ? 14 : 0;
    const start = { x: from.x + (reverse ? 0 : NODE_WIDTH), y: from.y + NODE_HEIGHT / 2 + offset + port };
    const end = { x: to.x + (reverse ? NODE_WIDTH : 0), y: to.y + NODE_HEIGHT / 2 + offset - port };
    const bend = direction * Math.max(32, Math.min(100, Math.abs(end.x - start.x) / 2));
    const direct: Cubic = { a: start, b: { x: start.x + bend, y: start.y + fan }, c: { x: end.x - bend, y: end.y + fan }, d: end };
    const positions = [...(options.positions?.entries() ?? [])];
    const samples = Array.from({ length: 31 }, (_, i) => point(direct, (i + 1) / 32));
    const obstructed = positions.some(([id, p]) => {
        if (id === edge.from || id === edge.to) return false;
        const half = (options.compact?.has(id) ? COMPACT_HEIGHT : NODE_HEIGHT) / 2;
        const center = p.y + NODE_HEIGHT / 2;
        return samples.some(q => q.x > p.x - 16 && q.x < p.x + NODE_WIDTH + 16 &&
            q.y > center - half - FOLDER_HEADER - 4 && q.y < center + half + 20);
    });
    let segments = [direct];
    if (direction * (end.x - start.x) < 40 || obstructed) {
        const lane = Math.max(from.y + NODE_HEIGHT, to.y + NODE_HEIGHT, ...positions.map(([, p]) => p.y + NODE_HEIGHT)) + 32 + index * 12;
        segments = rounded([start, { x: start.x + direction * (24 + index * 12), y: start.y }, { x: start.x + direction * (24 + index * 12), y: lane }, { x: end.x - direction * (24 + index * 12), y: lane }, { x: end.x - direction * (24 + index * 12), y: end.y }, end]);
    }
    const lengths = segments.map(s => { let total = 0; let previous = s.a; for (let i = 1; i <= 24; i++) {
        const next = point(s, i / 24);
        total += distance(previous, next);
        previous = next;
    } return total; });
    const total = lengths.reduce((a, b) => a + b, 0);
    const bounds = boundsOf(segments.flatMap(s => [s.a, s.b, s.c, s.d]), 8);
    return { id: edge.visualizationId, from: edge.from, to: edge.to, async: edge.async, start, end, bounds,
        d: `M${start.x},${start.y} ` + segments.map(s => `C${s.b.x},${s.b.y} ${s.c.x},${s.c.y} ${s.d.x},${s.d.y}`).join(' '),
        pointAt(progress) { const t = Math.max(0, Math.min(1, progress)); if (segments.length === 1)
            return point(segments[0]!, t); let remaining = t * total; for (let i = 0; i < segments.length; i++) {
            const length = lengths[i]!;
            if (remaining <= length || i === segments.length - 1)
                return point(segments[i]!, length ? remaining / length : 0);
            remaining -= length;
        } return end; }
    };
}
export function fitScale(bounds: Bounds, width: number, height: number, padding = 24): number {
    return Math.min(1, Math.max(.001, Math.min(Math.max(1, width - padding * 2) / bounds.width, Math.max(1, height - padding * 2) / bounds.height)));
}
