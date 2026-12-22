import { canonicalJson, fileHash } from './canonical';
import type { SimulationResult } from './results';

export const VISUALIZATION_VERSION = '1.0.0' as const;
/** Only for models with schedules. Data of 1.0.0 models does not change. */
export const SCHEDULE_VISUALIZATION_VERSION = '1.1.0' as const;
export type VisualizationVersion = typeof VISUALIZATION_VERSION | typeof SCHEDULE_VISUALIZATION_VERSION;
export const VISUALIZATION_LIMITS = Object.freeze({ maxParticles: 128, maxBytes: 2 * 1024 * 1024, maxRoots: 128, rootsPerWindow: 8, windowUs: 100_000, eventsPerRoot: 64, maxEvents: 8192, maxFrames: 256, maxEdges: 2048, chunkBytes: 64 * 1024, inFlightChunks: 2, handoffMs: 5000 });
interface Stamp { readonly timeUs: number; readonly ordinal: number }
interface RootStamp extends Stamp { readonly rootId: string; readonly componentId: string }
export interface RequestObservation extends RootStamp {
  readonly type: 'request';
  readonly phase: 'entered' | 'queued' | 'started' | 'processing-completed' | 'completed' | 'rejected';
  readonly callId: string; readonly parentCallId: string | null; readonly messageId: string | null;
  readonly sourceComponentId: string | null; readonly flowId: string | null; readonly edgeId: string | null;
  readonly wasQueued: boolean; readonly outcome: 'success' | 'failure' | null;
  readonly reason: 'capacity' | 'external' | 'downstream' | null;
}
export interface PublishObservation extends RootStamp {
  readonly type: 'publish'; readonly phase: 'attempt' | 'acknowledged' | 'rejected';
  readonly publishId: string; readonly callId: string; readonly messageId: string | null;
  readonly sourceComponentId: string; readonly flowId: string; readonly stepId: string; readonly edgeId: string;
  readonly partition: number | null;
}
export interface MessageObservation extends RootStamp {
  readonly type: 'message'; readonly phase: 'enqueued' | 'dequeued' | 'completed' | 'failed';
  readonly messageId: string; readonly publishId: string; readonly sourceCallId: string;
  readonly sourceComponentId: string; readonly consumerId: string; readonly flowId: string;
  readonly subscriptionId: string; readonly partition: number | null; readonly replica: number | null;
}
export type VisualizationEvent = RequestObservation | PublishObservation | MessageObservation
  | (RootStamp & { readonly type: 'arrival'; readonly workloadId: string; readonly flowId: string | null; readonly admitted: boolean })
  | (RootStamp & { readonly type: 'http-completed' | 'e2e-completed'; readonly outcome: 'success' | 'failure' })
  | (RootStamp & { readonly type: 'schedule-trigger'; readonly scheduleId: string; readonly decision: 'start' | 'wait' | 'skip' | 'reject' | 'denied' })
  | (RootStamp & { readonly type: 'job-started'; readonly scheduleId: string })
  | (RootStamp & { readonly type: 'job-completed' | 'job-e2e-completed'; readonly scheduleId: string; readonly outcome: 'success' | 'failure' });
/** Observations do not occupy the DES heap and contain no presentation duration. */
export type SimulationObservation = VisualizationEvent | (Stamp & { readonly type: 'checkpoint' });
export type ObservationInput = SimulationObservation extends infer T ? T extends SimulationObservation ? Omit<T, 'timeUs' | 'ordinal'> : never : never;

export interface RootCounters { offered: number; admitted: number; admissionDenied: number; httpSucceeded: number; httpFailed: number; httpUnfinished: number; e2eSucceeded: number; e2eFailed: number; e2eUnfinished: number }
export interface ComponentCounters { componentId: string; arrivals: number; active: number; queued: number; processing: number; succeeded: number; failed: number; rejected: number }
export interface CopyCounters { publishAttempts: number; acceptedCopies: number; rejectedPublishes: number; queuedCopies: number; inFlightCopies: number; completedCopies: number; failedCopies: number }
export interface EdgeCounters { edgeId: string; entered: number; completed: number; failed: number; rejected: number }
/** triggered = skipped + rejected + denied + waiting + active + succeeded + failed */
export interface ScheduleCounts { scheduleId: string; triggered: number; skipped: number; rejected: number; denied: number; waiting: number; active: number; succeeded: number; failed: number; e2eSucceeded: number; e2eFailed: number }
export interface VisualizationCounters {
  schedules?: ScheduleCounts[];
  roots: RootCounters; messages: CopyCounters; edgeTotals: Omit<EdgeCounters, 'edgeId'>;
  components: ComponentCounters[]; brokers: (CopyCounters & { componentId: string })[]; edges: EdgeCounters[];
}
export interface VisualizationFrame extends Stamp { counters: VisualizationCounters }
export interface RootCoverage { rootId: string; retainedEvents: number; omittedEvents: number; terminalRetained: boolean }
/** Admitted job runs. They are separate from HTTP roots. */
export interface JobCoverage { selectedRuns: number; omittedRuns: number; runs: RootCoverage[] }
export interface VisualizationPolicy { maxBytes: number; maxRoots: number; rootsPerWindow: number; windowUs: number; eventsPerRoot: number; maxEvents: number; maxFrames: number; maxEdges: number; maxParticles: number }
export interface VisualizationData {
  version: VisualizationVersion; modelHash: string; seed: number; policy: VisualizationPolicy;
  events: VisualizationEvent[]; frames: VisualizationFrame[]; final: VisualizationFrame;
  status: 'completed' | 'cancelled' | 'limit-exceeded'; cutoffReason: string;
  coverage: { observedEvents: number; retainedEvents: number; omittedEvents: number; selectedRoots: number; omittedRoots: number; edgeUpdatesOmitted: number; framesOmitted: number; byteLimited: boolean; details: 'complete' | 'global-only'; roots: RootCoverage[]; jobs?: JobCoverage };
}
export interface VisualizationManifest { version: VisualizationVersion; bytes: number; sha256: string; chunks: number }

/** Exact UTF-8 length, independent of DOM/Node encoders. JSON escapes lone surrogates. */
export function visualizationBytes(text: string): number {
  let bytes = 0;
  for (const point of text) { const code = point.codePointAt(0)!; bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4; }
  return bytes;
}
export function encodeVisualization(data: VisualizationData): { text: string; manifest: VisualizationManifest } {
  const text = canonicalJson(data); const bytes = visualizationBytes(text);
  if (bytes > data.policy.maxBytes || bytes > VISUALIZATION_LIMITS.maxBytes) throw new RangeError('Visualization byte limit exceeded.');
  return { text, manifest: { version: data.version, bytes, sha256: fileHash(text), chunks: Math.ceil(bytes / VISUALIZATION_LIMITS.chunkBytes) } };
}

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const id = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 512;
const nullableId = (value: unknown): boolean => value === null || id(value);
const nullableInteger = (value: unknown): boolean => value === null || integer(value);
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const keys = (value: Record<string, unknown>, names: string[]): boolean => Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));
const numbers = (value: Record<string, unknown>, names: string[]): boolean => names.every(name => integer(value[name]));
const oneOf = (value: unknown, values: unknown[]): boolean => values.includes(value);
const stamp = (value: Record<string, unknown>): boolean => integer(value['timeUs']) && integer(value['ordinal']) && Number(value['ordinal']) > 0;

export function isVisualizationEvent(value: unknown): value is VisualizationEvent {
  if (!object(value) || !stamp(value) || !id(value['rootId']) || !id(value['componentId'])) return false;
  const common = ['type', 'timeUs', 'ordinal', 'rootId', 'componentId'];
  switch (value['type']) {
    case 'arrival': return keys(value, [...common, 'workloadId', 'flowId', 'admitted']) && id(value['workloadId']) && nullableId(value['flowId']) && typeof value['admitted'] === 'boolean';
    case 'http-completed': case 'e2e-completed': return keys(value, [...common, 'outcome']) && oneOf(value['outcome'], ['success', 'failure']);
    case 'schedule-trigger': return keys(value, [...common, 'scheduleId', 'decision']) && id(value['scheduleId']) && oneOf(value['decision'], ['start', 'wait', 'skip', 'reject', 'denied']);
    case 'job-started': return keys(value, [...common, 'scheduleId']) && id(value['scheduleId']);
    case 'job-completed': case 'job-e2e-completed': return keys(value, [...common, 'scheduleId', 'outcome']) && id(value['scheduleId']) && oneOf(value['outcome'], ['success', 'failure']);
    case 'request': return keys(value, [...common, 'phase', 'callId', 'parentCallId', 'messageId', 'sourceComponentId', 'flowId', 'edgeId', 'wasQueued', 'outcome', 'reason'])
      && oneOf(value['phase'], ['entered', 'queued', 'started', 'processing-completed', 'completed', 'rejected'])
      && id(value['callId']) && nullableId(value['parentCallId']) && nullableId(value['messageId']) && nullableId(value['sourceComponentId']) && nullableId(value['flowId']) && nullableId(value['edgeId'])
      && typeof value['wasQueued'] === 'boolean' && oneOf(value['outcome'], [null, 'success', 'failure']) && oneOf(value['reason'], [null, 'capacity', 'external', 'downstream'])
      && (value['phase'] === 'completed' ? value['outcome'] !== null : value['phase'] === 'rejected' ? value['outcome'] === 'failure' && value['reason'] === 'capacity' : value['outcome'] === null && value['reason'] === null);
    case 'publish': return keys(value, [...common, 'phase', 'publishId', 'callId', 'messageId', 'sourceComponentId', 'flowId', 'stepId', 'edgeId', 'partition'])
      && oneOf(value['phase'], ['attempt', 'acknowledged', 'rejected']) && ['publishId', 'callId', 'sourceComponentId', 'flowId', 'stepId', 'edgeId'].every(name => id(value[name])) && nullableId(value['messageId']) && nullableInteger(value['partition']);
    case 'message': return keys(value, [...common, 'phase', 'messageId', 'publishId', 'sourceCallId', 'sourceComponentId', 'consumerId', 'flowId', 'subscriptionId', 'partition', 'replica'])
      && oneOf(value['phase'], ['enqueued', 'dequeued', 'completed', 'failed']) && ['messageId', 'publishId', 'sourceCallId', 'sourceComponentId', 'consumerId', 'flowId', 'subscriptionId'].every(name => id(value[name])) && nullableInteger(value['partition']) && nullableInteger(value['replica']);
    default: return false;
  }
}
const copyFields = ['publishAttempts', 'acceptedCopies', 'rejectedPublishes', 'queuedCopies', 'inFlightCopies', 'completedCopies', 'failedCopies'];
const edgeFields = ['entered', 'completed', 'failed', 'rejected'];
function copies(value: unknown, broker = false): boolean {
  return object(value) && keys(value, broker ? [...copyFields, 'componentId'] : copyFields) && numbers(value, copyFields) && (!broker || id(value['componentId']))
    && Number(value['acceptedCopies']) === Number(value['queuedCopies']) + Number(value['inFlightCopies']) + Number(value['completedCopies']) + Number(value['failedCopies']);
}
const scheduleFields = ['triggered', 'skipped', 'rejected', 'denied', 'waiting', 'active', 'succeeded', 'failed', 'e2eSucceeded', 'e2eFailed'];
function scheduleCounts(item: unknown): boolean {
  if (!object(item) || !keys(item, ['scheduleId', ...scheduleFields]) || !id(item['scheduleId']) || !numbers(item, scheduleFields)) return false;
  const count = item as unknown as ScheduleCounts;
  return count.triggered === count.skipped + count.rejected + count.denied + count.waiting + count.active + count.succeeded + count.failed
    && count.e2eSucceeded <= count.succeeded && count.e2eSucceeded + count.e2eFailed <= count.succeeded + count.failed;
}
function counters(value: unknown, scheduled: boolean): boolean {
  if (!object(value) || !keys(value, ['roots', 'messages', 'edgeTotals', 'components', 'brokers', 'edges', ...(scheduled ? ['schedules'] : [])])) return false;
  const roots = value['roots'];
  const rootFields = ['offered', 'admitted', 'admissionDenied', 'httpSucceeded', 'httpFailed', 'httpUnfinished', 'e2eSucceeded', 'e2eFailed', 'e2eUnfinished'];
  if (!object(roots) || !keys(roots, rootFields) || !numbers(roots, rootFields) || roots['offered'] !== Number(roots['admitted']) + Number(roots['admissionDenied']) || roots['offered'] !== Number(roots['httpSucceeded']) + Number(roots['httpFailed']) + Number(roots['httpUnfinished']) || roots['offered'] !== Number(roots['e2eSucceeded']) + Number(roots['e2eFailed']) + Number(roots['e2eUnfinished'])) return false;
  if (!copies(value['messages']) || !object(value['edgeTotals']) || !keys(value['edgeTotals'], edgeFields) || !numbers(value['edgeTotals'], edgeFields)) return false;
  const array = (key: string, max: number, validate: (item: unknown) => boolean, identity: string): boolean => {
    const items = value[key];
    return Array.isArray(items) && items.length <= max && items.every(validate) && new Set(items.map(item => (item as Record<string, unknown>)[identity])).size === items.length;
  };
  return array('components', 200, item => object(item) && keys(item, ['componentId', 'arrivals', 'active', 'queued', 'processing', 'succeeded', 'failed', 'rejected']) && id(item['componentId']) && numbers(item, ['arrivals', 'active', 'queued', 'processing', 'succeeded', 'failed', 'rejected']) && Number(item['processing']) <= Number(item['active']) && item['arrivals'] === Number(item['active']) + Number(item['queued']) + Number(item['succeeded']) + Number(item['failed']), 'componentId')
    && (!scheduled || array('schedules', 20, scheduleCounts, 'scheduleId'))
    && array('brokers', 200, item => copies(item, true), 'componentId')
    && array('edges', VISUALIZATION_LIMITS.maxEdges, item => object(item) && keys(item, ['edgeId', ...edgeFields]) && id(item['edgeId']) && numbers(item, edgeFields), 'edgeId');
}
export function isVisualizationManifest(value: unknown): value is VisualizationManifest {
  return object(value) && keys(value, ['version', 'bytes', 'sha256', 'chunks']) && oneOf(value['version'], [VISUALIZATION_VERSION, SCHEDULE_VISUALIZATION_VERSION]) && integer(value['bytes']) && value['bytes'] > 0 && value['bytes'] <= VISUALIZATION_LIMITS.maxBytes && hash(value['sha256']) && value['chunks'] === Math.ceil(value['bytes'] / VISUALIZATION_LIMITS.chunkBytes);
}
export function isVisualizationData(value: unknown): value is VisualizationData {
  if (!object(value) || !keys(value, ['version', 'modelHash', 'seed', 'policy', 'events', 'frames', 'final', 'status', 'cutoffReason', 'coverage']) || !oneOf(value['version'], [VISUALIZATION_VERSION, SCHEDULE_VISUALIZATION_VERSION]) || !hash(value['modelHash']) || !integer(value['seed']) || Number(value['seed']) > 0xffffffff || !oneOf(value['status'], ['completed', 'cancelled', 'limit-exceeded']) || !id(value['cutoffReason'])) return false;
  const policy = value['policy']; const coverage = value['coverage'];
  const limits = ['maxBytes', 'maxRoots', 'rootsPerWindow', 'windowUs', 'eventsPerRoot', 'maxEvents', 'maxFrames', 'maxEdges', 'maxParticles'] as const;
  if (!object(policy) || !keys(policy, [...limits]) || !limits.every(key => integer(policy[key]) && Number(policy[key]) >= 1 && Number(policy[key]) <= VISUALIZATION_LIMITS[key]) || Number(policy['maxBytes']) < 32768) return false;
  const events = value['events']; const frames = value['frames']; const final = value['final'];
  const scheduled = value['version'] === SCHEDULE_VISUALIZATION_VERSION;
  const frame = (item: unknown): item is VisualizationFrame => object(item) && keys(item, ['timeUs', 'ordinal', 'counters']) && stamp(item) && counters(item['counters'], scheduled) && (item['counters'] as VisualizationCounters).edges.length <= Number(policy['maxEdges']);
  const jobEvent = (event: VisualizationEvent): boolean => event.type === 'schedule-trigger' || event.type.startsWith('job-');
  if (!Array.isArray(events) || events.length > Number(policy['maxEvents']) || !events.every(isVisualizationEvent) || !scheduled && events.some(jobEvent) || !Array.isArray(frames) || frames.length > Number(policy['maxFrames']) || !frames.every(frame) || !frame(final)) return false;
  const ordered = (items: { timeUs: number; ordinal: number }[]): boolean => items.every((item, index) => item.timeUs <= final.timeUs && item.ordinal <= final.ordinal && (index === 0 || item.timeUs >= items[index - 1]!.timeUs && item.ordinal > items[index - 1]!.ordinal));
  if (!ordered(events) || !ordered(frames) || !object(coverage) || !keys(coverage, ['observedEvents', 'retainedEvents', 'omittedEvents', 'selectedRoots', 'omittedRoots', 'edgeUpdatesOmitted', 'framesOmitted', 'byteLimited', 'details', 'roots', ...(scheduled ? ['jobs'] : [])]) || !numbers(coverage, ['observedEvents', 'retainedEvents', 'omittedEvents', 'selectedRoots', 'omittedRoots', 'edgeUpdatesOmitted', 'framesOmitted']) || typeof coverage['byteLimited'] !== 'boolean' || !oneOf(coverage['details'], ['complete', 'global-only'])) return false;
  const roots = coverage['roots'];
  const jobs = scheduled ? coverage['jobs'] : { selectedRuns: 0, omittedRuns: 0, runs: [] };
  if (!object(jobs) || !keys(jobs, ['selectedRuns', 'omittedRuns', 'runs']) || !numbers(jobs, ['selectedRuns', 'omittedRuns'])) return false;
  const runs = jobs['runs'];
  if (!Array.isArray(roots) || !Array.isArray(runs) || roots.length + runs.length > Number(policy['maxRoots']) || coverage['selectedRoots'] !== roots.length || jobs['selectedRuns'] !== runs.length || coverage['retainedEvents'] !== events.length || coverage['observedEvents'] !== Number(coverage['retainedEvents']) + Number(coverage['omittedEvents'])) return false;
  const seen = new Set<string>();
  for (const root of [...roots, ...runs] as unknown[]) {
    if (!object(root) || !keys(root, ['rootId', 'retainedEvents', 'omittedEvents', 'terminalRetained']) || !id(root['rootId']) || seen.has(root['rootId']) || !numbers(root, ['retainedEvents', 'omittedEvents']) || Number(root['retainedEvents']) > Number(policy['eventsPerRoot']) || typeof root['terminalRetained'] !== 'boolean') return false;
    seen.add(root['rootId']);
    const retained = events.filter(event => event.rootId === root['rootId']);
    if (retained.length !== root['retainedEvents'] || retained.some(event => event.type === 'e2e-completed' || event.type === 'job-e2e-completed') !== root['terminalRetained']) return false;
  }
  const admitted = (final.counters.schedules ?? []).reduce((sum, item) => sum + item.waiting + item.active + item.succeeded + item.failed, 0);
  return events.every(event => seen.has(event.rootId)) && Number(coverage['selectedRoots']) + Number(coverage['omittedRoots']) === final.counters.roots.offered && Number(jobs['selectedRuns']) + Number(jobs['omittedRuns']) === admitted && visualizationBytes(canonicalJson(value)) <= Number(policy['maxBytes']);
}

/** Schedule counters stay exact in every fallback, so they must match the result. */
function schedulesMatch(data: VisualizationData, result: SimulationResult): boolean {
  if ((data.version === SCHEDULE_VISUALIZATION_VERSION) !== (result.schedules !== undefined)) return false;
  const counts: ScheduleCounts[] = data.final.counters.schedules ?? [];
  const metrics = result.schedules ?? [];
  return counts.length === metrics.length && counts.every(count => {
    const metric = metrics.find(item => item.scheduleId === count.scheduleId);
    if (!metric) return false;
    const e2e = metric.e2e.succeeded + metric.e2e.failed + metric.e2e.unfinished;
    return count.triggered === metric.triggered && count.skipped === metric.skipped && count.rejected === metric.rejected
      && count.denied === metric.triggered - metric.skipped - metric.rejected - e2e && count.active + count.succeeded + count.failed === metric.started
      && count.succeeded === metric.succeeded && count.failed === metric.failed && count.e2eSucceeded === metric.e2e.succeeded && count.e2eFailed === metric.e2e.failed;
  });
}

/** Canonical Metrics remain the independent final authority, including fallback mode. */
export function visualizationMatchesResult(data: VisualizationData, result: SimulationResult): boolean {
  if (data.modelHash !== result.modelHash || data.seed !== result.seed || data.status !== result.status || data.cutoffReason !== result.cutoffReason || data.final.timeUs !== result.simulatedUntilUs || !schedulesMatch(data, result)) return false;
  const final = data.final.counters;
  if (final.roots.offered !== result.http.offered || final.roots.httpSucceeded !== result.http.succeeded || final.roots.httpFailed !== result.http.failed || final.roots.httpUnfinished !== result.http.unfinished || final.roots.e2eSucceeded !== result.e2e.succeeded || final.roots.e2eFailed !== result.e2e.failed || final.roots.e2eUnfinished !== result.e2e.unfinished) return false;
  if (!copyFields.every(key => final.messages[key as keyof CopyCounters] === result.messages[key as keyof CopyCounters])) return false;
  if (data.coverage.details === 'global-only') return final.components.length === 0 && final.brokers.length === 0 && final.edges.length === 0;
  return final.components.length === result.components.length && final.components.every(component => {
    const metric = result.components.find(item => item.componentId === component.componentId);
    return !!metric && ['arrivals', 'active', 'queued', 'succeeded', 'failed'].every(key => component[key as keyof ComponentCounters] === metric[key as keyof typeof metric]) && component.rejected === metric.capacityRejected;
  }) && final.brokers.length === result.brokers.length && final.brokers.every(broker => {
    const metric = result.brokers.find(item => item.componentId === broker.componentId);
    return !!metric && copyFields.every(key => broker[key as keyof CopyCounters] === metric[key as keyof CopyCounters]);
  });
}
