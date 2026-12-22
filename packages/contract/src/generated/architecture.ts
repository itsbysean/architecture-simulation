/* Generated from architecture.schema.json. Run pnpm generate:types. */

export type Id = string;
export type Source =
  | {
      id: Id;
      kind: 'repository';
      repoAlias: Id;
      path: string;
      startLine: number | null;
      endLine: number | null;
      revision: string | null;
      contentHash: Sha256;
    }
  | {
      id: Id;
      kind: 'prompt' | 'user-statement';
      statement: string;
    };
export type Sha256 = string;
export type Review =
  | {
      status: 'draft';
      approvedModelHash: null;
      approvedAt: null;
    }
  | {
      status: 'approved';
      approvedModelHash: Sha256;
      approvedAt: string;
    };
export type Component =
  | HttpServiceComponent
  | MessageConsumerComponent
  | ProcessorComponent
  | DbComponent
  | NosqlComponent
  | CacheComponent
  | QueueComponent
  | EventStreamComponent
  | PubsubComponent
  | ObjectStorageComponent
  | ExternalServiceComponent
  | LoadBalancerComponent;
export type Distribution =
  | {
      kind: 'fixed';
      valueMs: number;
    }
  | {
      kind: 'uniform';
      minMs: number;
      maxMs: number;
    }
  | {
      kind: 'lognormal';
      meanMs: number;
      stddevMs: number;
      maxMs: number;
    };
export type RoutingDistribution =
  | {
      kind: 'fixed';
      valueMs: number;
    }
  | Distribution;
export type Step =
  | {
      id: Id;
      kind: 'call' | 'invoke' | 'access' | 'publish';
      targetId: Id;
    }
  | {
      id: Id;
      kind: 'cache';
      targetId: Id;
      /**
       * @minItems 0
       * @maxItems 256
       */
      missSteps: Step[];
    };
export type Traffic =
  | {
      kind: 'constant';
      rps: number;
    }
  | {
      kind: 'ramp';
      startRps: number;
      endRps: number;
    }
  | {
      kind: 'spike';
      baseRps: number;
      peakRps: number;
      startMs: number;
      endMs: number;
    };
export type ScheduleTrigger =
  | {
      kind: 'fixed-interval';
      initialDelayMs: number;
      intervalMs: number;
    }
  | {
      kind: 'fixed-delay';
      initialDelayMs: number;
      delayMs: number;
    };
export type ScheduleOverlap =
  | {
      policy: 'skip';
    }
  | {
      policy: 'wait';
      maxPending: number;
    }
  | {
      policy: 'concurrent';
      maxPending: number;
    };

export interface Architecture {
  schemaVersion: '1.0.0' | '1.1.0';
  modelId: Id;
  modelVersion: number;
  title: string;
  engine: {
    version: '1.0.0' | '1.1.0';
    mathVersion: '1.0.0';
  };
  /**
   * @minItems 0
   * @maxItems 2000
   */
  sources: Source[];
  /**
   * @minItems 0
   * @maxItems 4000
   */
  claims: Claim[];
  /**
   * @minItems 0
   * @maxItems 2000
   */
  assumptions: Assumption[];
  /**
   * @minItems 0
   * @maxItems 2000
   */
  limitations: string[];
  review: Review;
  simulation: Simulation;
  /**
   * @minItems 1
   * @maxItems 200
   */
  components: [Component, ...Component[]];
  /**
   * @minItems 1
   * @maxItems 200
   */
  flows: [Flow, ...Flow[]];
  /**
   * @minItems 0
   * @maxItems 200
   */
  subscriptions: Subscription[];
  /**
   * @minItems 0
   * @maxItems 20
   */
  workloads:
    | []
    | [Workload]
    | [Workload, Workload]
    | [Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload]
    | [Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload, Workload]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ]
    | [
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload,
        Workload
      ];
  /**
   * @minItems 1
   * @maxItems 20
   */
  schedules?:
    | [Schedule]
    | [Schedule, Schedule]
    | [Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule]
    | [Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule, Schedule]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ]
    | [
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule,
        Schedule
      ];
  view?: View;
}
export interface Claim {
  id: Id;
  path: string;
  classification: 'observed' | 'user-provided' | 'estimated' | 'assumed';
  /**
   * @minItems 0
   * @maxItems 200
   */
  sourceIds: Id[];
  note: string;
}
export interface Assumption {
  id: Id;
  text: string;
  impact: string;
  accepted: boolean;
}
export interface Simulation {
  seed: number;
  durationMs: number;
  drainMs: number;
  sampleIntervalMs: number;
  budgets: {
    maxEvents: number;
    maxActiveRoots: number;
    maxMessages: number;
  };
}
export interface HttpServiceComponent {
  id: Id;
  kind: 'http-service';
  label: string;
  config: {
    replicas: number;
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
  };
}
export interface MessageConsumerComponent {
  id: Id;
  kind: 'message-consumer';
  label: string;
  config: {
    replicas: number;
    concurrency: number;
    queueCapacity: 0;
    processing: Distribution;
  };
}
export interface ProcessorComponent {
  id: Id;
  kind: 'processor';
  label: string;
  config: {
    replicas: number;
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
  };
}
export interface DbComponent {
  id: Id;
  kind: 'db';
  label: string;
  config: {
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
  };
}
export interface NosqlComponent {
  id: Id;
  kind: 'nosql';
  label: string;
  config: {
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
  };
}
export interface CacheComponent {
  id: Id;
  kind: 'cache';
  label: string;
  config: {
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
    hitRatio: number;
  };
}
export interface QueueComponent {
  id: Id;
  kind: 'queue';
  label: string;
  config: {
    capacity: number;
    publishLatency: Distribution;
  };
}
export interface EventStreamComponent {
  id: Id;
  kind: 'event-stream';
  label: string;
  config: {
    preset?: 'kafka-simplified';
    partitions: number;
    capacityPerPartition: number;
    partitioning: 'round-robin' | 'key-hash';
    publishLatency: Distribution;
  };
}
export interface PubsubComponent {
  id: Id;
  kind: 'pubsub';
  label: string;
  config: {
    capacityPerSubscription: number;
    publishLatency: Distribution;
  };
}
export interface ObjectStorageComponent {
  id: Id;
  kind: 'object-storage';
  label: string;
  config: {
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
  };
}
export interface ExternalServiceComponent {
  id: Id;
  kind: 'external-service';
  label: string;
  config: {
    concurrency: number;
    queueCapacity: number;
    processing: Distribution;
    failureProbability: number;
  };
}
export interface LoadBalancerComponent {
  id: Id;
  kind: 'load-balancer';
  label: string;
  config: {
    /**
     * @minItems 1
     * @maxItems 200
     */
    targetFlowIds: [Id, ...Id[]];
    routingLatency: RoutingDistribution;
  };
}
export interface Flow {
  id: Id;
  entryComponentId: Id;
  /**
   * @minItems 0
   * @maxItems 256
   */
  steps: Step[];
}
export interface Subscription {
  id: Id;
  brokerId: Id;
  consumerId: Id;
  flowId: Id;
  groupId: Id | null;
}
export interface Workload {
  id: Id;
  entryId: Id;
  traffic: Traffic;
}
export interface Schedule {
  id: Id;
  targetId: Id;
  execution: 'single' | 'per-instance';
  trigger: ScheduleTrigger;
  overlap?: ScheduleOverlap;
}
export interface View {
  /**
   * @maxItems 100
   */
  applications?: {
    label: string;
    /**
     * @minItems 2
     * @maxItems 200
     */
    componentIds: [Id, Id, ...Id[]];
  }[];
  /**
   * @minItems 0
   * @maxItems 200
   */
  positions: {
    componentId: Id;
    x: number;
    y: number;
  }[];
}
