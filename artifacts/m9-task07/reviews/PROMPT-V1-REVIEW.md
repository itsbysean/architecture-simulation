# Task07 natural-language v1 model review

**DRAFT — actual model/output approval pending.** This is a new Task07 acceptance candidate. Prior M8 approval is not copied or reused.

- Input: complete natural-language fixture scenario, reused under the current Task07 instruction; original numeric values are scenario-supplied, not a fresh user answer. No repositories are selected for this case.
- Model: `prompt_acceptance`, version1.
- Calculation-model hash: `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee`.
- Draft JSON SHA-256: `8594de96f02831c0abb4e88693f91a26fd0724b1bfe0597a26a19188b5c9c578` (separate from calculation hash).
- Proposed dedicated publication root: `/Users/sean/Documents/projects/architecture-simulation/artifacts/m9-task07/published/prompt`.
- Exact planned pair: `v0001/architecture.json` and `v0001/simulation.html` under that root.
- [Draft JSON](../drafts/prompt-v1.architecture.json), [draft preview](prompt-v1.preview.html), [validation](prompt-v1.validation.json), [full canonical result](prompt-v1.results.json), [independent check](prompt-v1.independent-check.json).

## Complete architecture and scenario

HTTP → Processor → DB, ordered synchronous invoke/access. Each compute component runs local work once. HTTP returns after DB and Processor complete. No broker, subscription or async descendant exists; HTTP and Root E2E boundaries coincide.

| Component | Kind | Local work | Replicas | Concurrency | Waiting capacity |
| --- | --- | ---: | ---: | ---: | ---: |
| HTTP | http-service | Fixed2ms |1 |1 |100 |
| Processor | processor | Fixed3ms |1 |1 |100 |
| DB | db shared resource | Fixed5ms |N/A |1 |100 |

Constant80 req/s; duration1000ms; drain1000ms; sample100ms; seed42. Budgets:maxEvents5000000, maxActiveRoots200000, maxMessages500000. No t=0 arrival; arrivals at or beyond the duration horizon are excluded after microsecond rounding.

## Facts, assumptions and impact

The scenario explicitly supplies flow, processing times, one replica/slot, waiting capacity, rate, duration/drain, sample and seed. These are hypothetical input facts, not observed infrastructure or measured performance. “Standard budgets”, arrival shape, parent-slot holding and simplifications are assumptions below.

All assumptions currently have `accepted=false`:

- **arrivals**: Use evenly spaced constant arrivals; no t=0 arrival and the horizon arrival is excluded. Impact: 79 executed offers, not validation intensity80; no random/burst traffic.
- **held_slots**: Hold HTTP/Processor slots while synchronous child work runs. Impact: Occupancy includes downstream time and is not CPU utilization.
- **bounded_queues**: Use finite FIFO waiting queues, excluding active slots, and reject new arrivals when full. Impact: No retry, redelivery or timeout recovery.
- **overhead**: Only fixed2/3/5ms processing contributes latency; no separate network/serialization/startup/failure delay. Impact: Illustrative10ms total model latency, not production timing.
- **db_resource**: Represent the single DB as one shared resource with concurrency1. Impact: No DB replica routing or internal replication semantics.
- **budgets**: Interpret standard budgets as maxEvents5000000/maxActiveRoots200000/maxMessages500000. Impact: Declared safety limits may terminate larger workloads; these are explicit draft assumptions.

## Calculated result

Offered79; HTTP succeeded79/failed0/unfinished0; Root E2E succeeded79/failed0/unfinished0. Successful p50/p95 latency10/10ms for both boundaries; last calculated completion997.5ms. Counts and fixed latency agree with independent arithmetic. These are modeled values, not a live benchmark.

## Approval boundary

Approval must explicitly accept this architecture, all6 assumptions, calculated result and proposed root/version paths. Only then will Main record actual receipt-time UTC, set this candidate approved with the matching hash, accept its assumptions and publish the pair using the external installed executable. No published pair exists yet. Metadata flags are not consent. Any numerical or topology change requires a fresh review. Browser edits remain unreviewed experiments.

No database internals/replica routing, network overhead, failures, CPU scheduling, parallel requests within a root, timeouts or retries are included. Existing M10 accessibility/native profiling limits still apply to the Viewer and will be carried into final readiness.
