import { describe, expect, it } from 'vitest';
import { fixture, visualize } from '../../../tests/helpers/visualization';
import { connections, layout } from '../src/graph';
import { connectionGeometry, fitScale, NODE_HEIGHT, NODE_WIDTH } from '../src/graph-geometry';
import { componentCapacity, displayKind, nodePresentation, occupancyRatio, nodeNameLines } from '../src/node-presentation';
import { replayState } from '../src/replay-state';
describe('exact architecture card state', () => {
    it('covers every kind using actual configuration; Kafka is a preset only', () => {
        const m = fixture('all-kinds');
        expect(new Set(m.components.map(c => c.kind)).size).toBe(12);
        for (const c of m.components) {
            expect(displayKind(c)).toBeTruthy();
            const config = c.config;
            if ('concurrency' in config)
                expect(componentCapacity(c, m)).toBe(config.concurrency * ('replicas' in config ? config.replicas : 1));
            if (c.kind === 'load-balancer')
                expect(componentCapacity(c, m)).toBeUndefined();
            if (c.kind === 'event-stream') {
                expect(componentCapacity(c, m)).toBe(c.config.partitions * c.config.capacityPerPartition);
                delete c.config.preset;
                expect(displayKind(c)).toBe('Event Stream');
                c.config.preset = 'kafka-simplified';
                expect(displayKind(c)).toBe('Kafka · simplified');
            }
            if (c.kind === 'pubsub')
                expect(componentCapacity(c, m)).toBe(m.subscriptions.filter(s => s.brokerId === c.id).length * c.config.capacityPerSubscription);
        }
    });
    it('does not invent zero state or utilization with missing data/capacity', () => {
        const m = fixture();
        const c = m.components[0]!;
        expect(nodePresentation(c, m)).toMatchObject({ value: '—', ratio: undefined, tone: 'unavailable' });
        expect(occupancyRatio(1, 0)).toBeUndefined();
        expect(occupancyRatio(1)).toBeUndefined();
        expect(occupancyRatio(1, Infinity)).toBeUndefined();
        expect(occupancyRatio(2, 1)).toBe(1);
    });
    it('separates held slots, local work, blocked and waiting without deriving CPU usage', () => {
        const m = fixture();
        const { data } = visualize(m);
        const state = replayState(data);
        const c = m.components[0]!;
        const counter = state.aggregate!.counters.components.find(x => x.componentId === c.id)!;
        Object.assign(counter, { active: 1, processing: 0, queued: 3 });
        const p = nodePresentation(c, m, state);
        expect(p.description).toContain('Local 0 · Blocked 1 · Waiting 3');
        expect(p.state).toContain('Fully occupied');
        expect(p.description).toContain('not CPU usage');
    });
    it('shows exact Queue saturation then clears current saturation after drain while preserving rejects', () => {
        const m = fixture('async-fixed');
        const { data } = visualize(m);
        const c = m.components.find(c => c.kind === 'queue')!;
        const state = replayState(data);
        const b = state.aggregate!.counters.brokers.find(x => x.componentId === c.id)!;
        b.queuedCopies = componentCapacity(c, m)!;
        b.inFlightCopies = 2;
        b.rejectedPublishes = 19;
        const full = nodePresentation(c, m, state);
        expect(full.ratio).toBe(1);
        expect(full.state).toContain('Capacity reached');
        expect(full.description).toContain('In flight 2');
        b.queuedCopies = 0;
        b.inFlightCopies = 0;
        const empty = nodePresentation(c, m, state);
        expect(empty.state).toBe('○ Idle');
        expect(empty.ratio).toBe(0);
        expect(empty.secondary).toContain('Rejected so far 19');
        expect(empty.tone).toBe('neutral');
        state.aggregate!.counters.brokers = [];
        expect(nodePresentation(c, m, state).value).toBe('—');
    });
    it('keeps sparse frame timestamp and total-lane capacity limitation in the description', () => {
        const m = fixture('all-kinds');
        const { data } = visualize(m);
        const state = replayState(data);
        state.basis = 'saved';
        const stream = m.components.find(c => c.kind === 'event-stream')!;
        const p = nodePresentation(stream, m, state);
        expect(p.description).toContain(`Saved ${(state.aggregate!.timeUs / 1000).toFixed(3)} ms`);
        expect(p.description).toContain('individual partitions may be full');
    });
});
describe('shared card and curve geometry', () => {
    it('uses fixed 216×136 bounds with stable layout and honors supplied positions', () => {
        const m = fixture();
        const a = layout(m);
        m.components.reverse();
        expect(layout(m)).toEqual(a);
        expect([NODE_WIDTH, NODE_HEIGHT]).toEqual([216, 136]);
        m.view = { positions: [{ componentId: m.components[0]!.id, x: -60, y: 150 }] };
        expect(layout(m).get(m.components[0]!.id)).toEqual({ x: -60, y: 150 });
    });
    it('preserves directed endpoint ports, clamping and deterministic distinct parallel routes', () => {
        const edge = connections(fixture())[0]!;
        const a = connectionGeometry(edge, { x: 0, y: 0 }, { x: 304, y: 184 }, { index: 0, count: 2 });
        const b = connectionGeometry(edge, { x: 0, y: 0 }, { x: 304, y: 184 }, { index: 1, count: 2 });
        expect(a.start).toEqual({ x: 216, y: 62 });
        expect(a.end).toEqual({ x: 304, y: 246 });
        expect(a.pointAt(-1)).toEqual(a.start);
        expect(a.pointAt(2)).toEqual(a.end);
        expect(a.d).not.toBe(b.d);
        expect(connectionGeometry(edge, { x: 0, y: 0 }, { x: 304, y: 184 }, { index: 0, count: 2 }).d).toBe(a.d);
    });
    it('keeps more than six parallel curves distinct without unbounded port positions', () => {
        const edge = connections(fixture())[0]!;
        const shapes = Array.from({ length: 12 }, (_, index) => connectionGeometry(edge, { x: 0, y: 0 }, { x: 304, y: 0 }, { index, count: 12 }));
        expect(new Set(shapes.map(g => g.d)).size).toBe(12);
        for (const g of shapes) {
            expect(g.start.y).toBeGreaterThanOrEqual(40);
            expect(g.start.y).toBeLessThanOrEqual(96);
        }
    });
    it('routes backward/obstructed connections through a bounded rounded detour and contains all sampled positions', () => {
        const edge = connections(fixture())[0]!;
        for (const [from, to] of [[{ x: 304, y: 0 }, { x: 0, y: 0 }], [{ x: 0, y: 0 }, { x: 608, y: 0 }]]) {
            const g = connectionGeometry(edge, from!, to!, { positions: new Map([['obstacle', { x: 304, y: 0 }]]) });
            expect(g.d.split('C').length).toBeGreaterThan(2);
            for (let i = 0; i <= 100; i++) {
                const p = g.pointAt(i / 100);
                expect(p.x).toBeGreaterThanOrEqual(g.bounds.x);
                expect(p.x).toBeLessThanOrEqual(g.bounds.x + g.bounds.width);
                expect(p.y).toBeGreaterThanOrEqual(g.bounds.y);
                expect(p.y).toBeLessThanOrEqual(g.bounds.y + g.bounds.height);
            }
            expect(g.pointAt(0)).toEqual(g.start);
            expect(g.pointAt(1).x).toBeCloseTo(g.end.x);
            expect(g.pointAt(1).y).toBeCloseTo(g.end.y);
        }
    });
    it('fits dense/negative bounds without changing model data; explicit zoom keeps separate limits', () => {
        expect(fitScale({ x: -100, y: 0, width: 1000, height: 2000 }, 600, 400)).toBeCloseTo(352 / 2000);
        expect(fitScale({ x: 0, y: 0, width: 100, height: 100 }, 600, 400)).toBe(1);
    });
});

describe('bounded readable names', () => {
  it('wraps at a word boundary and keeps long tokens within two bounded lines', () => {
    expect(nodeNameLines('Notification consumer')).toEqual(['Notification', 'consumer']);
    expect(nodeNameLines('a'.repeat(100))).toEqual(['a'.repeat(17), 'a'.repeat(16) + '…']);
  });
});

it('keeps non-BMP names within the same code-point line limit', () => {
  const lines = nodeNameLines('😀'.repeat(10) + ' Component notification service');
  expect(lines[0]).toBe('😀'.repeat(10));
  expect(lines.every(line => [...line].length <= 17)).toBe(true);
});

it('starts an application at its highest row and keeps a supplied anchor', () => {
  const model = fixture('http-fixed');
  // 'batch' sorts after 'api', so it takes the second row of the same column.
  model.components.push({ ...model.components.find(c => c.id === 'api')!, id: 'batch', label: 'Batch' });
  model.view = { positions: [], applications: [{ label: 'App', componentIds: ['batch', 'api'] }] };
  const automatic = layout(model);
  expect(automatic.get('batch')!.y).toBe(automatic.get('db')!.y);
  model.view.positions = [{ componentId: 'batch', x: 40, y: 500 }];
  expect(layout(model).get('batch')).toEqual({ x: 40, y: 500 });
});
