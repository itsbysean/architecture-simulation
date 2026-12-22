# JSON contract 1.0.0 and 1.1.0

Use `node '<skill-dir>/scripts/architecture-simulation.mjs' schema` for the complete embedded Draft 2020-12 schema. No external schema file is needed. Objects reject unknown fields. Validate drafts before review and after every revision. No coercion, automatic defaults, or auto-repair occurs.

Top level: `schemaVersion`, stable `modelId`, positive `modelVersion`, plain-text `title`, `engine:{version,mathVersion}`, `sources`, `claims`, `assumptions`, `limitations`, `review`, `simulation`, `components`, `flows`, `subscriptions`, `workloads`, optional `view:{positions,applications?}`, and `schedules` for 1.1.0. Use schema and engine 1.0.0 for a model without scheduled jobs. Use schema and engine 1.1.0, both, only for a model with `schedules`. The math version is 1.0.0. IDs match `^[a-z][a-z0-9_-]{0,63}$` and are globally unique. Labels/title have at most 120 characters; descriptions at most 4000.

`view.positions` is required when `view` is present. It holds at most 200 `{componentId,x,y}` entries, one per component; use `[]` for automatic placement. `view.applications` holds at most 100 `{label,componentIds}` groups for the roles of one deployed application. A label needs a non-space character. Each group has 2–200 HTTP Service, Message Consumer, or Processor IDs, and a component can occur only once across all groups. See [modeling](modeling.md) for when to group.

Draft review is `{status:"draft",approvedModelHash:null,approvedAt:null}`. Approved review uses status approved, a lowercase SHA-256 calculation hash, and an actual UTC approval timestamp. Title, review, sources, claims, assumptions, limitations, view, and model identity/version are outside the calculation hash. Complete components (including labels), engine, simulation, flows, subscriptions, and workloads are inside it. Ordered steps and LB target lists affect it; ID-keyed sets are normalized by ID. Full JSON bytes have a separate fileHash.

Sources are prompt or user-statement `{id,kind,statement}`, or repository `{id,kind,repoAlias,path,startLine,endLine,revision,contentHash}`. Repository paths are relative with `/`; line bounds are both positive ordered integers or both null, revision is a string or null, contentHash is lowercase SHA-256. Claims are `{id,path,classification,sourceIds,note}` with classification observed, user-provided, estimated, or assumed. Assumptions are `{id,text,impact,accepted}`.

Simulation fields are seed uint32, durationMs (1–3600000), drainMs (0–3600000), sampleIntervalMs (100–10000), and budgets `{maxEvents,maxActiveRoots,maxMessages}` no larger than 5000000/200000/500000. All modeled performance numbers require explicit provenance or assumptions.

Components are `{id,kind,label,config}`. Compute kinds use replicas (1–128), concurrency (positive; at most 4096 total slots), queueCapacity, and processing. Consumer queueCapacity is zero. Resource kinds use concurrency, queueCapacity, processing; Cache also hitRatio, External also failureProbability. Queue uses capacity and publishLatency. Pub/Sub uses capacityPerSubscription and publishLatency. Event Stream uses partitions, capacityPerPartition, partitioning (`round-robin` or `key-hash`), publishLatency, and optional preset `kafka-simplified`. Load Balancer uses targetFlowIds and routingLatency. Use the schema for exact broker field names and limits rather than guessing.

Distributions: `{kind:"fixed",valueMs}`, `{kind:"uniform",minMs,maxMs}`, `{kind:"lognormal",meanMs,stddevMs,maxMs}`. Times are at least 0.001ms; only LB Fixed routingLatency permits zero. Mean/stddev are arithmetic parameters. Traffic: `{kind:"constant",rps}`, `{kind:"ramp",startRps,endRps}`, `{kind:"spike",baseRps,peakRps,startMs,endMs}`. Rates are 0–100000 rps; spike interval fits duration.

Flows are `{id,entryComponentId,steps}`; every compute kind has one. Steps are `{id,kind,targetId}`, plus missSteps for cache. Kinds: call, invoke, access, cache, publish. Subscriptions are `{id,brokerId,consumerId,flowId,groupId}`. Queue groupId null; Event Stream has one group; Pub/Sub groupId names the subscription. Workloads are `{id,entryId,traffic}`; entry is HTTP/LB only.

## Scheduled jobs (1.1.0)

`schedules` has 1–20 entries `{id,targetId,execution,trigger}`, plus `overlap` for a fixed interval. `workloads` stays required and can be `[]` in 1.1.0.

- `execution` is `single` or `per-instance`.
- `trigger` is `{kind:"fixed-interval",initialDelayMs,intervalMs}` or `{kind:"fixed-delay",initialDelayMs,delayMs}`. `initialDelayMs` is at least 0 and less than durationMs. `intervalMs` and `delayMs` are 1–3600000.
- `overlap` is required for fixed-interval and forbidden for fixed-delay. It is `{policy:"skip"}`, `{policy:"wait",maxPending}` (1–100000), or `{policy:"concurrent",maxPending}` (0–100000). No default exists.
- The target is a dedicated Processor with `queueCapacity` 0 and exactly one flow. No `invoke` step and no other schedule targets it.

The hash includes `schedules`. Configured capacity adds maxPending for each scope. A scope is the whole schedule for `single` and each replica for `per-instance`. Expected roots include the maximum runs.

Only a 1.1.0 result has `schedules`, one entry for each schedule: scheduleId, triggered, skipped, rejected, started, succeeded, failed, unfinished, startDelay, successLatency, failedLatency, and e2e `{succeeded,failed,unfinished,successLatency,failedLatency}`. `triggered = skipped + rejected + succeeded + failed + unfinished`. Job runs do not count in `http` or `e2e`.

## Limits and results

Limits: 5MiB input, depth64, 200 components/flows/subscriptions, 20 workloads, 2000 total steps, 256 steps per flow, cache nesting8, expected roots200000, root expansion256. Total configured capacities ≤1000000, counting Event Stream partitions and Pub/Sub copies; individual capacity ≤100000. Time series has ≤10000 total aggregate/component points. The validator diagnoses path and state budgets before execution and the engine enforces live limits.

Result schema is embedded with the engine. Results contain versions/hash/seed, status and cutoffReason, actual end time, HTTP/rootE2E counters, separate successful/failed latency samples, throughput intervals, resource/broker metrics, clamps, and bounded snapshots. Empty percentiles are null. Offered = succeeded + failed + unfinished. Runtime dates, progress counts, RSS, and wall time are excluded from canonical results.
