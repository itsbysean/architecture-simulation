/* Generated from result.schema.json. Run pnpm generate:types. */

export type RunStatus = 'completed' | 'limit-exceeded' | 'cancelled';
export type CutoffReason =
  'empty' | 'drain' | 'max-events' | 'max-active-roots' | 'max-messages' | 'max-latency-samples' | 'cancelled';

export interface SimulationResult {
  status: RunStatus;
  schemaVersion: '1.0.0';
  engineVersion: '1.0.0';
  mathVersion: '1.0.0';
  modelHash: string;
  seed: number;
  simulatedUntilUs: number;
  cutoffReason: CutoffReason;
  http: CompletionMetrics;
  e2e: CompletionMetrics;
  messages: MessageMetrics;
  /**
   * @maxItems 200
   */
  brokers: BrokerMetrics[];
  /**
   * @maxItems 200
   */
  components: ComponentMetrics[];
  /**
   * @maxItems 51200
   */
  partitions: PartitionMetrics[];
  /**
   * @maxItems 25600
   */
  consumerReplicas: ConsumerReplicaMetrics[];
  /**
   * @minItems 1
   * @maxItems 10000
   */
  snapshots: [SimulationSnapshot, ...SimulationSnapshot[]];
}
export interface CompletionMetrics {
  offered: number;
  succeeded: number;
  failed: number;
  unfinished: number;
  failureRate: number | null;
  unfinishedRatio: number | null;
  successLatency: LatencySummary;
  failedLatency: LatencySummary;
  arrivalInterval: IntervalThroughput;
  drainInterval: IntervalThroughput;
}
export interface LatencySummary {
  count: number;
  sumUs: string;
  p50Us: number | null;
  p95Us: number | null;
  p99Us: number | null;
  maxUs: number | null;
}
export interface IntervalThroughput {
  startUs: number;
  endUs: number;
  succeeded: number;
  perSecond: number | null;
}
export interface MessageMetrics {
  publishAttempts: number;
  acceptedCopies: number;
  rejectedPublishes: number;
  completedCopies: number;
  failedCopies: number;
  queuedCopies: number;
  inFlightCopies: number;
}
export interface BrokerMetrics {
  componentId: string;
  publishAttempts: number;
  acceptedCopies: number;
  rejectedPublishes: number;
  completedCopies: number;
  failedCopies: number;
  queuedCopies: number;
  inFlightCopies: number;
  maxBacklog: number;
  backlogAreaUs: string;
  inFlightAreaUs: string;
  meanBacklog: number | null;
  lag: number;
}
export interface ComponentMetrics {
  componentId: string;
  kind:
    | 'http-service'
    | 'message-consumer'
    | 'processor'
    | 'db'
    | 'nosql'
    | 'cache'
    | 'object-storage'
    | 'external-service'
    | 'load-balancer';
  slots: number;
  arrivals: number;
  started: number;
  succeeded: number;
  failed: number;
  capacityRejected: number;
  active: number;
  queued: number;
  maxQueue: number;
  queueAreaUs: string;
  activeAreaUs: string;
  waitSumUs: string;
  waitCount: number;
  meanQueue: number | null;
  meanWaitUs: number | null;
  occupancy: number | null;
  cacheHits: number;
  cacheMisses: number;
  externalFailures: number;
  distributionClamps: number;
}
export interface PartitionMetrics {
  brokerId: string;
  partition: number;
  ownerReplica: number;
  accepted: number;
  backlog: number;
  inFlight: number;
  completed: number;
  failed: number;
}
export interface ConsumerReplicaMetrics {
  componentId: string;
  replica: number;
  activeAreaUs: string;
  occupancy: number | null;
  idle: boolean;
}
export interface SimulationSnapshot {
  atUs: number;
  httpSucceeded: number;
  e2eSucceeded: number;
  queuedCopies: number;
  inFlightCopies: number;
  /**
   * @maxItems 200
   */
  components: {
    componentId: string;
    active: number;
    queued: number;
  }[];
}
