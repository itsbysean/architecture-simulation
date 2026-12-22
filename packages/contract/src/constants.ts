export const SCHEMA_VERSION = '1.0.0' as const;
export const ENGINE_VERSION = '1.0.0' as const;
export const MATH_VERSION = '1.0.0' as const;
/** SCHEMA_VERSION and ENGINE_VERSION apply to models without schedules. */
export const SCHEDULE_VERSION = '1.1.0' as const;

export const LIMITS = Object.freeze({
  inputBytes: 5 * 1024 * 1024,
  jsonDepth: 64,
  components: 200,
  flows: 200,
  steps: 2_000,
  stepsPerFlow: 256,
  subscriptions: 200,
  workloads: 20,
  missDepth: 8,
  hops: 256,
  slotsPerNode: 4_096,
  configuredCapacity: 1_000_000,
  expectedRoots: 200_000,
  latencySamples: 1_000_000,
  seriesPoints: 10_000
});

export const COMPONENT_KINDS = [
  'http-service', 'message-consumer', 'processor', 'db', 'nosql', 'cache',
  'queue', 'event-stream', 'pubsub', 'object-storage', 'external-service', 'load-balancer'
] as const;
