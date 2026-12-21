import type { Architecture } from '@architecture-simulation/contract';
import type { ReplayState } from './replay-state';
export type Component = Architecture['components'][number];
export interface NodePresentation {
    kind: string;
    label: string;
    value: string;
    ratio: number | undefined;
    state: string;
    tone: 'neutral' | 'occupied' | 'warning' | 'unavailable';
    secondary: string;
    description: string;
}
export function displayKind(component: Component): string {
    if (component.kind === 'event-stream' && component.config.preset === 'kafka-simplified')
        return 'Kafka · simplified';
    return ({ 'http-service': 'REST API', processor: 'Generic Service', 'message-consumer': 'Consumer', db: 'Database', nosql: 'NoSQL', cache: 'Cache', queue: 'Queue', 'event-stream': 'Event Stream', pubsub: 'Pub/Sub', 'object-storage': 'Object Storage', 'external-service': 'External Service', 'load-balancer': 'Load Balancer' })[component.kind];
}
export function componentCapacity(component: Component, model: Architecture): number | undefined {
    const c = component.config;
    if ('concurrency' in c)
        return c.concurrency * ('replicas' in c ? c.replicas : 1);
    if (component.kind === 'queue')
        return component.config.capacity;
    if (component.kind === 'event-stream')
        return component.config.partitions * component.config.capacityPerPartition;
    if (component.kind === 'pubsub')
        return model.subscriptions.filter(s => s.brokerId === component.id).length * component.config.capacityPerSubscription;
    return undefined;
}
export function occupancyRatio(count: number, capacity?: number): number | undefined {
    return capacity !== undefined && capacity > 0 && Number.isFinite(capacity) ? Math.min(1, Math.max(0, count / capacity)) : undefined;
}
const countText = (n: number): string => String(n);
/** Exact saved-frame projection only. Observations and particles do not set counts. */
export function nodePresentation(component: Component, model: Architecture, state?: ReplayState): NodePresentation {
    const kind = displayKind(component);
    const capacity = componentCapacity(component, model);
    const c = state?.aggregate?.counters.components.find(c => c.componentId === component.id);
    const b = state?.aggregate?.counters.brokers.find(b => b.componentId === component.id);
    const broker = ['queue', 'event-stream', 'pubsub'].includes(component.kind);
    const label = broker ? 'Queued messages' : ({
        'http-service': 'Requests in flight', 'external-service': 'Requests in flight',
        'message-consumer': 'Active messages', processor: 'Active tasks', db: 'Active queries',
        'load-balancer': 'Active routing', cache: 'Active operations', nosql: 'Active operations',
        'object-storage': 'Active operations', queue: 'Queued messages', pubsub: 'Queued messages',
        'event-stream': 'Queued messages'
    } as const)[component.kind];
    const unavailable: NodePresentation = { kind, label, value: '—', ratio: undefined, state: '— Unavailable', tone: 'unavailable', secondary: 'Saved state unavailable', description: 'No saved component state at this cursor. Final Metrics remain separate.' };
    if (broker ? !b : !c)
        return unavailable;
    const active = broker ? b!.queuedCopies : c!.active;
    const ratio = occupancyRatio(active, capacity);
    const full = ratio === 1;
    const waiting = broker ? 0 : c!.queued;
    const processing = broker ? 0 : c!.processing;
    const blocked = broker ? 0 : Math.max(0, c!.active - c!.processing);
    const rejected = broker ? b!.rejectedPublishes : c!.rejected;
    const failed = broker ? b!.failedCopies : c!.failed;
    const value = `${countText(active)}${capacity !== undefined && capacity > 0 ? ` / ${countText(capacity)}` : ''}`;
    const status = full ? broker ? '△ Capacity reached' : '◉ Fully occupied' : waiting ? '◷ Waiting' : active ? broker ? '◷ Messages waiting' : processing ? '◉ Processing' : '◉ Downstream blocked' : '○ Idle';
    const outcome = rejected ? ` · Rejected so far ${countText(rejected)}` : failed ? ` · Failed so far ${countText(failed)}` : '';
    const summary = broker ? `In flight ${b!.inFlightCopies}` : `Blocked ${blocked} · Waiting ${waiting}`;
    let detail = broker ? `In flight ${countText(b!.inFlightCopies)}` : `Local ${countText(processing)} · Blocked ${countText(blocked)} · Waiting ${countText(waiting)}`;
    let scope = '';
    if (component.kind === 'event-stream') {
        detail = `${component.config.partitions} partitions · ${detail}`;
        scope = ' Total backlog capacity; individual partitions may be full. No current partition history.';
    }
    if (component.kind === 'pubsub')
        scope = ' Total backlog capacity across configured subscriptions; individual lanes may be full.';
    if (component.kind === 'message-consumer')
        detail = `${component.config.replicas} replicas · ${detail}`;
    if (component.kind === 'load-balancer')
        detail = `${component.config.targetFlowIds.length} target flows · ${detail}`;
    const frame = state!.aggregate!;
    const asOf = `${state!.basis === 'final' ? 'Final' : 'Saved'} ${(frame.timeUs / 1000).toFixed(3)} ms / ordinal ${frame.ordinal}`;
    return { kind, label, value, ratio, state: status, tone: full || waiting ? 'warning' : active ? 'occupied' : 'neutral', secondary: outcome ? outcome.slice(3) : summary,
        description: `${asOf}. ${label} ${value}. ${status}. ${detail}${outcome}.${scope} ${broker ? 'Backlog includes pre-ack reservations; in-flight is separate.' : 'Includes requests waiting for a response. This is not CPU usage.'} Counts are exact at the saved frame; sampled observations do not update them.` };
}

/** Two bounded lines, with word breaks where possible. Full names stay in ARIA/Inspector. */
export function nodeNameLines(value: string, limit = 17): string[] {
    const chars = [...value];
    if (chars.length <= limit) return [value];
    const prefix = chars.slice(0, limit + 1);
    const space = prefix.lastIndexOf(' ');
    const split = space >= Math.floor(limit / 2) ? space : limit;
    const first = chars.slice(0, split).join('');
    const rest = chars.slice(split).join('').trimStart();
    return [first, [...rest].length > limit ? [...rest].slice(0, limit - 1).join('') + '…' : rest];
}
