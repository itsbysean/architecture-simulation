# Architecture Simulation — HANDOVER

Date: 2026-11-16 · Document version: 1.3.3 · Status: M1–M8, M9 visualization and M10 Studio complete; Task07 final acceptance READY WITH LIMITATIONS; independent review PASS

## 1. Purpose and decision precedence

Architecture Simulation is an AI Skill that builds an architecture model from natural language and explicitly selected repositories. It confirms assumptions, then generates a standalone offline simulator. Its brand is **Architecture Simulation**.

Users compare throughput, latency, queues, resource saturation, and asynchronous backlog. Results simulate the supplied assumptions. Do not present them as measurements of a real system or performance guarantees.

| Item | Confirmed value |
| --- | --- |
| Official name | Architecture Simulation |
| Brand | Architecture Simulation |
| GitHub repository name | `architecture-simulation` |
| Skill ID | `architecture-simulation` |
| Distribution path | `skills/architecture-simulation/` |
| Installed executable bundle | `scripts/architecture-simulation.mjs` |
| Required outputs for each version | `architecture.json`, `simulation.html` |
| Development stack | TypeScript, pnpm monorepo, Vite, Vitest, Node.js 24+, esbuild |

This document does not select the GitHub owner, license, or repository visibility. Replace `<owner>` in installation examples with the actual owner at release time. Create repositories, change visibility, publish packages, or send content to a remote service only when separately instructed.

### 1.1 Verified context and decisions made in this handover

Only the recent naming decisions were available from the referenced conversation. This document does not claim to have verified the full earlier design. It uses the confirmed requirements in the current request and the additional instructions in this chat.

The original handover instruction **removed the five-type limit**. HTTP Service, Message Consumer, and Processor are separate components. Common resources form a catalog of 12 generic types that do not depend on product names. Kafka is a simplified Event Stream preset, rather than a separate product component. This scope change takes precedence over the initial five-type proposal.

The remaining execution rules, JSON fields, numeric limits, and task divisions are reversible design choices made in this handover so implementation can start. Update contracts and tests together when changing them. Do not silently change a released schema or engine contract.

**M9 scope correction:** the user confirmed that request-flow particle animation was part of the original MVP. Earlier §9.1 excluded continuous animation but did not carry the request-driven particle requirement into implementation or acceptance tests. The reason and approval for that omission were not found. The current instruction restores bounded, event-based particles as mandatory MVP work. It does not add advanced simulation semantics or move work into §15. See [research](docs/m9/RESEARCH.md) and the [M9 plan](docs/m9/PLAN.md).

The user accepted M8 technical verification. Preserve its reports and approved v1/v2 artifacts as historical evidence. M8 technical completion and final product acceptance are separate: the latter remains on hold until M9 passes. Task01 restored the documents. Task02 implements lifecycle observations, bounded collection and transport. Task03 implements bounded existing-edge particles. Task04 adds lifecycle cues, exact saved counters and sampled Inspector records. Task05 integrates playback/accessibility. Task06 verifies measured performance, retained memory, offline packaging and native visibility; Task07 is complete with READY WITH LIMITATIONS and final independent review PASS; public Release remains unapproved. See [Task06 evidence](docs/verification/M9-TASK06.md). See the [visualization contract](docs/contracts/visualization-v1.md).

**M10 design gate:** the user accepted M9-Task01–06 technical completion and deferred M9-Task07 after reviewing Viewer design quality. [M10 Studio design](docs/m10/DESIGN.md), [plan](docs/m10/PLAN.md), [official reference](docs/m10/reference/psim-studio-viewer.jpg) and [Task01 verification](docs/verification/M10-TASK01.md) define the next work. Task01 changed documents/design assets only. Task02 implements the Studio shell and panel interactions ([verification](docs/verification/M10-TASK02.md)); Task03–04 are complete; Task05 integrated verification is complete with limitations; all comparable-host fixed gates pass and earlier contention failures are retained. M10 preserves M8/M9 evidence and does not grant final acceptance, remote push, deployment or public Release.

**Current Task07 gate:** the user has now accepted M10 as PASS WITH LIMITATIONS and authorized final MVP acceptance from local main `742762d7ca5b375ae9aa379b4ce3d8a41aed2cdc`. [Task07 research/plan](docs/m9/TASK07.md) and [current verification status](docs/verification/M9-TASK07.md) replace the earlier deferral as the execution state. Task authorization does not approve a new model, assumption or revision. Each concrete model/output review still requires actual user consent before publication. Public push, tags, deployment, Release and Skill publication remain unapproved. Historical reports retain their original stage decisions.

## 2. Product scope

### 2.1 Included in the MVP

- Model generation from natural language alone, analysis of explicitly selected repositories, and analysis that combines both inputs.
- Static, read-only repository analysis with file-level evidence.
- An adaptive interview that changes its questions according to missing information.
- Versioned JSON and HTML generation after user review and model approval.
- Deterministic request-level discrete-event simulation (DES).
- Twelve generic component types, bounded queues, and simplified Kafka partitions and consumers.
- Constant, Ramp, and Spike traffic; Fixed, Uniform, and Lognormal processing times.
- Separate synchronous HTTP and asynchronous E2E metrics.
- A minimal light SVG interface, parameter inspector, and Web Worker execution.
- Bounded request-flow particle animation from authoritative simulation events, with exact aggregate counters, playback controls, and a static reduced-motion alternative.
- Offline distribution that runs through `file://` when only the HTML file is copied.
- Full E2E validation across development, bundling, installation, and the offline UI.
- Verification of the skills.sh installation path and pFlow-style packaging with one executable bundle.

### 2.2 Non-goals

The product does not generate real traffic, run benchmarks against target systems, access production systems, trace code execution, deploy systems, or scale infrastructure automatically. It does not build or test target repository code to discover architecture.

It does not reproduce CPU scheduling, OS threads, network packets, DB query planners, transaction isolation, disk IO, GC, cache keys or TTL, or Kafka replication, rebalancing, commits, and redelivery. Product-specific SDKs, cost calculations, live observability integration, arbitrary code nodes, a collaboration server, and a visual graph editor are outside the MVP.

It does not provide exact infrastructure costs, SLA guarantees, or an error rate against production behavior. Ask for unknown values or record them as explicit assumptions.

Unbounded continuous simulation, unlimited particle rendering, and always-running decorative traffic are outside the MVP. These exclusions do not remove bounded request-driven animation for a finite simulation/replay.

## 3. User workflow and approval

```text
Natural language + explicit repository roots
  → Confirm scope
  → Collect read-only evidence
  → Draft model + missing values and conflicts
  → Adaptive interview
  → Review model summary, assumptions, and output location
  → User approval
  → Validate JSON structure and semantics
  → Generate JSON + standalone HTML in a staging directory
  → Validate the pair and publish a new version directory
  → User experiments and exports in the HTML
```

The AI host interprets descriptions, reads code, asks questions, and obtains approval. `architecture-simulation.mjs` validates JSON, runs the deterministic engine, generates HTML, and publishes versions. Do not bundle an LLM, API keys, or a remote analysis service. The CLI does not independently decide that approval has been granted.

### 3.1 Input and multiple-repository policy

1. Collect the goal, paths, traffic, and bottleneck questions in natural language. A repository is optional.
2. Read only repository paths explicitly selected by the user. Do not expand scope by searching parent or sibling directories.
3. Assign aliases such as `repo_api` and `repo_worker`. Keep absolute paths only in the AI host's temporary scope information. Distributed JSON and HTML contain aliases and relative paths only.
4. Read README files, manifests, routes, handlers, message bindings, and storage access code. Evidence points to actual files and line ranges where available.
5. Link calls and messaging across repositories only with code evidence or user statements. Similar names are insufficient.
6. Do not infer runtime values, instance counts, processing times, or cache hit ratios from code alone. Ask when evidence is missing, or record assumptions for approval.
7. Git is optional. Record a commit when available; otherwise use null and file hashes. For a dirty checkout, record the hashes of the files actually read.
8. Present conflicts between code and user descriptions. Neither source automatically takes precedence.

### 3.2 Adaptive interview

Ask one to three questions at a time. Do not repeat information already confirmed. Each question must correspond to a JSON path that could change and explain its effect on results.

| Detected condition | Example question | Completion condition |
| --- | --- | --- |
| Goal is missing | Which user flow and bottleneck should be compared? | At least one HTTP entry flow and the metrics of interest are confirmed |
| Processing time has no evidence | Do you know the mean and variation? May an assumed range be used? | A distribution and unit, or an assumption for approval, is specified |
| Sync/async boundary is unclear | Does HTTP finish after message acceptance, or wait for consumption? | HTTP boundaries and consumer flows are separated |
| Deployment structure is unclear | What are the replica count, concurrency, and queue capacity? | Finite values are set |
| Messaging is detected | Is the behavior Queue, Pub/Sub, or Event Stream? | Group, partition, and overflow behavior are confirmed |
| Overload behavior is missing | May the model reject new work when a queue is full? | The reject-new policy is explained and approved |
| A repository link has no evidence | Does this call or topic connection actually exist? | Evidence is added or the connection is removed |

Do not ask questions to meet a question count. Resolve missing essential semantics and conflicts before requesting generation approval. Record user-authorized defaults as assumptions and continue.

### 3.3 Approval record and changes

The approval view shows repository aliases and scope, complete execution paths, components, parameters, traffic, HTTP/async boundaries, assumptions, unsupported behavior, output location, and differences from the previous version.

Set `review.status=approved` only after the AI host confirms actual user approval. This JSON value is neither a cryptographic signature nor a way to approve itself. `approvedModelHash` identifies the normalized simulation model at approval time. Block publication if the hash differs.

Review a model again before publishing a new version with changed parameters or connections. Users can experiment immediately in HTML, but those changes are `unreviewed`. Exporting experiment JSON does not transfer the original approval. Regenerating HTML for the same model can retain its model approval.

## 4. System structure and directories

### 4.1 Module boundaries

```text
AI Skill ── Candidate JSON ──> CLI / Publisher ──> version/architecture.json
                                  │                 version/simulation.html
                             contract + engine              │
                                  │                viewer ──> Blob Web Worker
                                  └─────────────────────────> Same engine
```

| Module | Responsibility | Forbidden dependencies |
| --- | --- | --- |
| contract | JSON Schema, types, structural and semantic validation, normalization, hash input | DOM, file IO, AI host |
| engine | PRNG, event heap, requests, resources, metrics, state transitions | DOM, Node built-ins, wall clock, network |
| viewer | SVG, inspector, controls, worker protocol, export | Repository reads, Node, execution of arbitrary JSON content |
| builder | Embed viewer and worker; generate safe HTML | Target repository execution, remote assets |
| cli | Arguments, file IO, validate/build/run/publish | AI inference, automatic approval |
| skill | Analysis, interview, approval workflow, and installed CLI guidance | Dependence on a source checkout; execution tools from target repositories |

The CLI and Worker share the same engine. Do not create a separate approximate UI engine. The layering is contract → engine → adapters: upper layers use lower layers. Contract and engine must not import higher-level modules.

### 4.2 Proposed development repository

```text
architecture-simulation/
  package.json
  pnpm-workspace.yaml
  pnpm-lock.yaml
  tsconfig.base.json
  packages/
    contract/src/  schema/  test/
    engine/src/  test/
    viewer/src/  test/  index.html  vite.config.ts
    builder/src/  test/
    cli/src/  test/
  skill-src/architecture-simulation/
    SKILL.md
    references/
  packaging/
    build-skill.mts
    check-skill.mts
  skills/architecture-simulation/       # Generated distribution committed to Git
    SKILL.md
    references/*.md
    scripts/architecture-simulation.mjs
  fixtures/                           # Valid, failure, security, and performance models
  tests/e2e/
  docs/contracts/  docs/decisions/
  HANDOVER.md
```

Ensure that only one distribution SKILL.md is discovered. Test for duplicate discovery under `skill-src/` during installation smoke tests. Fake Skills in test fixtures must not become installation candidates.

### 4.3 Tool choices

The minimum Node.js version is 24. Development and CI test supported Node 24 and the latest LTS available at implementation time. Select a compatible stable pnpm release at implementation start and pin its exact version in `packageManager`. Pin TypeScript and build/test tools through the lockfile. Do not invent unverified latest version numbers in this document.

Use Vite for viewer development. The builder owns final single-file HTML generation. Do not distribute Vite's default multi-file output directly. Use Vitest for unit and integration tests and Playwright for browser E2E tests. Start the viewer with TypeScript and native DOM/SVG. A UI framework is optional.

## 5. Component catalog

All services and resources are logical models. Use generic names such as `db` and `nosql`. Actual products may appear in optional descriptions, but must not implicitly change engine behavior.

### 5.1 Twelve MVP component types

| `kind` | Display name | Modeled behavior | Required configuration |
| --- | --- | --- | --- |
| `http-service` | HTTP Service | Handler for synchronous entry or downstream HTTP calls; holds its slot until response | replicas, concurrency, queueCapacity, processing |
| `message-consumer` | Message Consumer | Handler for broker-delivered messages; cannot be an HTTP entry | replicas, concurrency, queueCapacity, processing |
| `processor` | Processor | Synchronous internal work with its own input slots and queue | replicas, concurrency, queueCapacity, processing |
| `db` | DB | Generic relational storage access with per-request processing time and connection slots | concurrency, queueCapacity, processing |
| `nosql` | NoSQL | Generic non-relational storage access; same MVP calculation as DB | concurrency, queueCapacity, processing |
| `cache` | Cache | Lookup latency and an independent hit/miss branch | concurrency, queueCapacity, processing, hitRatio |
| `queue` | Queue | One competing consumer group, FIFO, asynchronous delivery after acceptance | capacity, publishLatency |
| `event-stream` | Event Stream | FIFO per partition and static consumer assignment | partitions, capacityPerPartition, publishLatency, partitioning |
| `pubsub` | Pub/Sub | One delivery copy per subscription, each with a bounded queue | capacityPerSubscription, publishLatency |
| `object-storage` | Object Storage | Abstract IO for generic object reads and writes | concurrency, queueCapacity, processing |
| `external-service` | External Service | Synchronous call outside the system, with latency, concurrency, and failure probability | concurrency, queueCapacity, processing, failureProbability |
| `load-balancer` | Load Balancer | Deterministic round-robin routing to HTTP flows | targetFlowIds, routingLatency |

HTTP Service, Message Consumer, and Processor retain separate roles and validation rules even when they reuse the same slot engine. Do not reduce a Consumer to an arrow or an alias for Processor.

DB and NoSQL retain different meanings and assumptions even though their MVP formulas are the same. Do not convert DB table counts, NoSQL shard counts, or Object Storage capacity into invented throughput formulas.

### 5.2 Shared slot and queue rules

- Effective slots for the three compute types are `replicas × concurrency`. DB, NoSQL, Cache, Object Storage, and External Service use `concurrency` slots.
- Each component has one shared input queue. `queueCapacity` counts waiting requests only. Running slots are separate.
- Start immediately if a slot is free. Otherwise enqueue FIFO. If the queue is also full, terminate the new request immediately as `capacity-rejected`. Capacity zero means no waiting.
- Select slots by the lowest replica/slot index. Queue lengths must not depend on the wall clock or UI frames.
- A handler performs its own `processing` first, then runs its steps in order. It holds the parent slot while waiting for downstream synchronous calls and broker acceptance. This is **concurrency occupancy**, not CPU utilization.
- A resource such as DB returns to its caller when its processing finishes. Account for caller and resource occupancy separately.
- Input queues have no separate timeout. The MVP does not implement retries, HTTP timeouts, cancellation propagation, or circuit breakers. Work still waiting at drain cutoff is unfinished.

### 5.3 Cache

For each lookup, sample a hit/miss outcome with the designated PRNG and `hitRatio ∈ [0,1]`. After lookup processing, a hit proceeds to the next step. A miss runs `missSteps`, then proceeds to the next step. A typical miss path accesses DB.

There are no cache keys, TTL, eviction, stampede protection, write updates, or warm-up. The hit ratio is a fixed input. The UI states this clearly. Do not describe the Cache as storing real data.

### 5.4 Queue / Pub/Sub / Event Stream

Reserve capacity when a publish reaches the broker. After `publishLatency`, acknowledge acceptance and make the message eligible for delivery. Reserved messages count toward backlog capacity. Remove a message from backlog when consumption starts. Count in-flight consumption separately.

If no consumer slot is free, keep the message at the broker. Do not move broker messages into the Consumer's input queue in advance. Message Consumer retains `queueCapacity` for schema consistency, but the MVP permits **only zero**. All waiting occurs at the broker.

| Type | Delivery and overflow rules |
| --- | --- |
| Queue | One subscription, no replication. One consumer replica processes a message. Reject publish when backlog reaches capacity |
| Pub/Sub | At least one subscription. Create one message per subscription. Accept atomically only when every subscription has space; otherwise reject the entire publish |
| Event Stream | One consumer group and one subscription in the MVP. Reject publish if the selected partition is full, even when another partition has space |

Record a consumer's downstream failure as message failure. There is no redelivery, retry, dead-letter queue, or offset replay. Attempt each message once. Pub/Sub copies share a root trace but have different message IDs.

### 5.5 Simplified Kafka preset

An `event-stream` can specify `preset: "kafka-simplified"`. It provides only this model:

1. Partition count P and consumer replica count C are fixed during a run.
2. Partition i belongs to consumer `i mod C`. If C > P, the remaining replicas are idle.
3. Each partition permits one in-flight message. The owning consumer's shared concurrency limit also applies.
4. Processing starts in partition FIFO order. Deliver the next message after processing finishes. Different partitions can progress in parallel.
5. `round-robin` uses a per-broker increasing counter. `key-hash` applies the specified FNV-1a 32-bit UTF-8 hash to the synthetic root request ID, then uses `hash mod P`. Do not infer a real business-key distribution.
6. Backlog counts waiting and reserved messages per partition. Displayed lag is backlog plus in-flight messages; it is not actual Kafka offset lag.
7. Changing consumer replicas or P requires reset and a new run. Do not add a rebalance delay.

Do not calculate Kafka protocol behavior, broker count, replication factor, producer batching, ISR, retention, exactly-once semantics, commits, or failure recovery. Do not present preset results as actual Kafka performance.

### 5.6 Connections and failures

Calls are sequential. Arbitrary fan-out/fan-in, cyclic calls, recursion, and automatic retries are absent. Multiple publishes are allowed, each tracked as an asynchronous descendant of the root. The combined synchronous-call and asynchronous-delivery graph must be a DAG.

Resource rejection or External Service failure fails the current handler and propagates to waiting synchronous parents. Previously accepted asynchronous descendants continue. An asynchronous failure does not change an HTTP response that has already succeeded. There is no rollback when a later step fails after earlier steps succeeded.

Load Balancer can be a `call` target or an HTTP entry only. Its targetFlowIds reference HTTP Service flows only. Select targets round-robin in list order. Health checks, rerouting, sticky sessions, and routing by measured load are absent.

## 6. Deterministic DES contract

### 6.1 Time and events

Simulation time uses integer microseconds. JSON time inputs use milliseconds and are converted once during normalization with `round(ms × 1000)`. Do not repeatedly add floating-point milliseconds during execution. Stop with an error if time or counters exceed JavaScript's safe integer range.

The event heap sorts by `(timeUs, priority, sequence)`. Sequence is one increasing integer. For events at the same time, use these priorities:

| Priority | Event |
| --- | --- |
| 0 | Processing/transmission completion, slot release, publish acknowledgement, descendant completion |
| 1 | Slot allocation, broker dispatch, handler continuation |
| 2 | External workload arrival |
| 3 | Aggregate snapshot |

Apply this rule at the next heap pop even if a lower-priority-number event was inserted later at the same time. Sequence breaks ties within a priority. Do not depend on localeCompare, object property order, or incidental Map creation order when sorting queues and arrays. Normalize IDs in ASCII order. Keep the UI update clock separate from the engine.

Processing time is at least 1µs. Zero-millisecond Load Balancer routing is allowed only in a finite DAG. Enforce a per-root hop limit of 256, a per-flow step limit of 256, and the event budget to prevent infinite same-time events.

### 6.2 Random numbers

Engine version `1.0.0` uses `xoshiro128**` unsigned 32-bit state transitions and a fixed seed expansion rule. Use repeated SplitMix32 for seed expansion. Commit its exact implemented shift/multiply constants and golden vectors with the contract documentation. If the state is all zero, set its last word to one.

Do not share one global random stream. Derive streams by combining the root seed with the UTF-8 FNV-1a hash of `componentId / flowId / stepId / purpose`. Service time, cache hit, and external failure use separate purposes. Changing IDs or engine versions can change the random sequence.

Generate uniform U as `(nextUint32 + 0.5) / 2^32`. Prohibit `Math.random()`. Calculate Lognormal with a fixed Box–Muller order and do not reuse a spare sample. Use a selected, fixed portable deterministic math module for all required logarithms, square roots, and trigonometric functions. Pass golden-vector and cross-browser tests so results do not depend on differences in host Math transcendental functions.

The determinism condition is **the same normalized model + seed + engineVersion + mathVersion**. Actual execution time, pause count, batch size, and Worker message intervals must not change the canonical result. Identical results across different engine versions are not guaranteed.

### 6.3 Processing-time distributions

| Kind | JSON input | Sampling rule |
| --- | --- | --- |
| `fixed` | `valueMs > 0` | Use that value |
| `uniform` | `0 < minMs <= maxMs` | `min + U × (max-min)` |
| `lognormal` | `meanMs > 0`, `stddevMs >= 0`, `maxMs >= meanMs` | Inputs are arithmetic mean and standard deviation; transform and clamp as below |

For Lognormal, use `sigma² = ln(1 + stddev²/mean²)`, `mu = ln(mean) − sigma²/2`, and `sample = exp(mu + sigma × Z)`. Standard deviation zero is equivalent to Fixed. `maxMs` is a required upper bound. Clamp to `[0.001ms, maxMs]`, then round to microseconds. Include the clamp count in results. The inspector explains that the upper bound can make the realized mean differ from the input mean.

Apply the 1µs minimum after converting Uniform and Fixed values too. Reject invalid numbers, NaN, Infinity, negatives, and out-of-range values before execution.

### 6.4 Traffic

MVP arrivals use a **deterministic rate schedule**, rather than a Poisson process. r(t) is in requests per second. For cumulative intensity `A(t)=∫r(t)dt`, create request k at the first t where the cumulative intensity reaches integer k=1,2,… . Do not force an extra request at t=0. All arrivals are within `[0, duration)`.

| Kind | Input | Definition |
| --- | --- | --- |
| `constant` | rps | Fixed rate throughout the interval |
| `ramp` | startRps, endRps | Linear change across the whole duration; either endpoint may be zero |
| `spike` | baseRps, peakRps, startMs, endMs | Peak rate in `[startMs,endMs)` and base rate elsewhere |

For Ramp, invert the cumulative quadratic with a numerically stable formula. For Spike, carry cumulative intensity across segments. Do not reset phase at boundaries. Zero-rate intervals generate no arrivals. Round each solved arrival time to microseconds once; do not schedule it if the rounded time is at or beyond durationUs. If quantization produces equal timestamps, order by workload ID and that workload's arrival index. Workloads have independent schedules in one shared event heap. Schedule only the next arrival for each workload, rather than preloading all requests for the horizon.

### 6.5 Completion and drain

The arrival horizon is `durationMs`. After new arrivals stop, process remaining work for at most `drainMs`. The total execution interval is `[0, duration+drain]`. Include completion events exactly at the final timestamp; do not process later events.

Finish early once all scheduled work is empty. Roots and messages remaining at drain cutoff are `unfinished`, not overflow or drops. If an event, root, or memory budget is exceeded first, stop with `status=limit-exceeded` and label the metrics as partial results. User Stop produces `cancelled` and must not be exported as a completed run.

## 7. Metric definitions

### 7.1 HTTP and asynchronous boundaries

HTTP latency runs from external arrival until the top-level HTTP handler succeeds or fails. It includes input waiting, local processing, downstream synchronous calls, and publish acknowledgement. It excludes broker backlog waiting and consumer completion.

Root E2E latency runs from external arrival until the HTTP path and all asynchronous descendants of that root have finished. A root remains unfinished when descendants are outstanding after HTTP completion. A descendant that publishes more work increases the outstanding count. Register new descendants before completing their parent descendant to prevent premature root completion.

Use `rootTerminal = httpTerminal && outstandingAsync == 0`. Root success requires both HTTP success and success of every descendant. Without asynchronous publishes, root E2E latency equals HTTP latency. HTTP success and some asynchronous failures can be displayed together.

### 7.2 Counters and latency

| Scope | Required results |
| --- | --- |
| Run | status, engine/math/schema version, model hash, seed, simulatedUntilUs, cutoffReason |
| HTTP | offered, succeeded, failed, unfinished, success throughput, failure rate, latency p50/p95/p99/max |
| Root E2E | offered, succeeded, failed, unfinished, success throughput, success latency p50/p95/p99/max |
| Messages | publishAttempts, acceptedCopies, rejectedPublishes, completedCopies, failedCopies, queuedCopies, inFlightCopies |
| Components | arrivals, started, succeeded, failed, capacityRejected, active, queued, maxQueue, meanQueue, meanWait, occupancy |
| Event Stream | Accepted/backlog/in-flight/completed and owner per partition; consumer idle/occupancy |
| Cache/External | Hit/miss, external failures, distribution clamp counts |

Success latency percentiles use successful samples only. Export failed latencies as a separate set. An empty set is null, not zero. Use nearest-rank percentiles on sorted microsecond samples: index `ceil(p × n) − 1`. Store means as integer sums and sample counts. Use BigInt for time sums and serialize them as decimal strings in canonical JSON.

Use `throughput = successful completions in the measurement interval / interval seconds`. Display the arrival interval and drain separately. Do not label throughput including drain as steady-state throughput. The MVP does not discard warm-up samples.

Use `meanQueue = ∫queued(t)dt / observationTime` and `occupancy = ∫activeSlots(t)dt / (slots × observationTime)`. Return null for zero observation time or a zero denominator. Occupancy is not CPU utilization. A parent HTTP slot is occupied while waiting for downstream IO. Update metrics on engine state transitions. Do not calculate means from screen sampling.

### 7.3 Conservation rules and bottleneck indicators

- `HTTP offered = succeeded + failed + unfinished`.
- `root offered = E2E succeeded + E2E failed + E2E unfinished`.
- `acceptedCopies = completedCopies + failedCopies + queuedCopies + inFlightCopies`.
- Always verify `active <= slots` and `queued <= capacity` for every resource.

Keep an E2E root unfinished while any descendants remain, even if another descendant has failed. Finalize succeeded/failed only when the root is terminal. queuedCopies includes reserved messages waiting for publish acknowledgement.

Use occupancy ≥ 0.85, capacity rejection > 0, or increasing backlog as heuristic bottleneck indicators. They do not prove the cause, and the UI does not invent a recommended replica count. Do not merge message loss and HTTP failure into one global success rate.

## 8. JSON contract — schemaVersion 1.0.0

### 8.1 General rules

`architecture.json` is the only model input. HTML embeds a normalized copy of this JSON and the same contract and engine. Do not manually maintain a separate UI model.

Fix JSON Schema to Draft 2020-12. Use local definitions only and prohibit remote `$ref`. Objects use `additionalProperties:false` by default. Change schemaVersion when an extension is required. Limit UI settings to explicit fields under `view`. Reject duplicate JSON keys during parsing.

IDs match `^[a-z][a-z0-9_-]{0,63}$`. Global object IDs must be unique. Labels are plain text with at most 120 characters. Free descriptions have at most 4,000 characters. Paths must be relative and use `/` separators. Reject `..`, absolute paths, NUL, and URL schemes. Do not interpret a numeric field without a unit as time.

| Top-level field | Type or requirement |
| --- | --- |
| schemaVersion | Exactly `1.0.0` |
| modelId | Stable ID retained across versions |
| modelVersion | Positive integer matching the published path |
| title | Plain text |
| engine | `{version, mathVersion}`; execute supported combinations only |
| sources | Repository, prompt, and user-statement evidence |
| claims | Evidence, estimates, assumptions, and explanations for JSON paths |
| assumptions | List of `{id,text,impact,accepted}` |
| limitations | List of plain-text statements |
| review | Status, approved model hash, and approval timestamp or null |
| simulation | seed, durationMs, drainMs, sampleIntervalMs, budgets |
| components | Discriminated union by kind, defined below |
| flows | Handlers and sequential steps |
| subscriptions | Links between brokers and consumer handlers |
| workloads | HTTP/LB entries and traffic |
| view | Optional SVG positions; excluded from the engine hash |

`sources` is a kind-specific union of `{id,kind,repoAlias,path,startLine,endLine,revision,contentHash,statement}`. Code evidence requires repoAlias, path, and contentHash; unavailable line ranges are null. Prompt/user-statement evidence requires statement and has no path. Record only secret-free statements needed for the model, rather than the entire original content.

`claims` contains `{id,path,classification,sourceIds,note}`. Path is an RFC 6901 JSON Pointer. Classification is `observed | user-provided | estimated | assumed`. Observed claims require valid sourceIds. Finding a number in code alone does not make a performance value observed. During review, explain all important throughput, time, slot, queue, and connection values through claims or assumptions.

### 8.2 Component, flow, step, and subscription

Common component fields are `{id,kind,label,config}`. Config contains the required fields in the Section 5 catalog. Replicas and concurrency for compute kinds are positive integers. Consumer queueCapacity is zero. `processing`, `publishLatency`, and `routingLatency` are distribution objects. Only routingLatency allows Fixed zero.

A flow is `{id,entryComponentId,steps}`. Entry can be HTTP Service, Message Consumer, or Processor only. Every compute component has exactly one handler flow. HTTP workloads, downstream calls, and subscriptions reference these flows. At flow start, execute the entry component's local processing once.

| step.kind | Fields | Allowed targets and meaning |
| --- | --- | --- |
| `call` | id, targetId | HTTP Service, Load Balancer, External Service; wait for the target handler, routing, or processing to finish |
| `invoke` | id, targetId | Execute a Processor handler synchronously |
| `access` | id, targetId | Access DB, NoSQL, or Object Storage |
| `cache` | id, targetId, missSteps | Look up Cache; execute nested steps on a miss only |
| `publish` | id, targetId | Publish to Queue, Event Stream, or Pub/Sub; wait synchronously only for acknowledgement |

A handler completes automatically after its last successful step. Empty steps are allowed and perform local processing only. Arbitrary expressions, JavaScript, SQL, URLs, shell commands, and callbacks are forbidden. Step IDs are unique across the entire model. Maximum missSteps nesting depth is eight.

A subscription is `{id,brokerId,consumerId,flowId,groupId}`. GroupId is the required single group name for Event Stream, the subscription name for Pub/Sub, and null for Queue. The flowId's entryComponentId must equal consumerId. A consumer belongs to one subscription only. Queue and Event Stream each require one subscription; Pub/Sub requires at least one. Reject models that publish to an unconnected broker.

A workload is `{id,entryId,traffic}`. EntryId references HTTP Service or Load Balancer. Traffic cannot enter Consumer, Processor, or DB directly. Non-HTTP inputs belong to a future phase.

Derive SVG edges from steps, subscriptions, and LB targets. Do not add an independent `edges` array. This avoids conflicting edits to the same connection in two places. Distinguish synchronous and asynchronous edges on screen.

### 8.3 Validation stages

1. Check file size, UTF-8, JSON syntax, and duplicate keys.
2. Validate JSON Schema.
3. Check IDs, references, target kinds, queue/distribution bounds, and handler/subscription uniqueness.
4. Check the complete execution graph for cycles; warn about disconnected nodes; enforce path and nesting limits.
5. Estimate maximum arrivals and state/sample budgets before execution. Exceeding a limit is an error.
6. Check claim/source pointers, assumption acceptance, and review hash consistency.
7. At publication, check version, paths, ownership, and immutability.

Do not automatically repair structurally invalid values. Show estimates and assumptions as warnings, but do not publish unresolved required values before approval. Draft validation, execution, and preview builds are allowed; display `UNREVIEWED` in their HTML. Distinguish them from approved publication.

### 8.4 Default execution limits

| Item | MVP limit |
| --- | --- |
| Input JSON | 5 MiB |
| Components / flows / total steps / subscriptions / workloads | 200 / 200 / 2,000 / 200 / 20 |
| Duration / drain / sample interval | 1ms–1 hour / 0–1 hour / 100ms–10 seconds |
| Replicas / total slots per node / Event Stream partitions | 1–128 / 1–4,096 / 1–256 |
| Individual queue / sum of configured capacities | 0–100,000 / at most 1,000,000 |
| Rate / expected roots across all workloads | 0–100,000 rps / at most 200,000 roots |
| Processing/transmission time | 1µs–1 hour after quantization; only LB permits zero |
| maxEvents / maxActiveRoots / maxMessages | 5,000,000 / 200,000 / 500,000 |
| Maximum latency samples / time-series points | 1,000,000 / 10,000 |

Capacity sums include the Event Stream partition multiplier P and the Pub/Sub subscription multiplier. These limits are engine budgets, separate from modeled throughput settings. Do not limit UI sliders while allowing JSON to bypass the limits. Revalidate performance and conservation rules before increasing supported limits.

### 8.5 Valid example

This is a **draft** example. It models HTTP → Processor → DB, followed by an Event Stream publish, and Consumer → NoSQL. A model need not use the entire catalog. Test the remaining kinds in their respective fixtures.

```json
{
  "schemaVersion": "1.0.0",
  "modelId": "order_demo",
  "modelVersion": 1,
  "title": "Assumed order-flow model",
  "engine": { "version": "1.0.0", "mathVersion": "1.0.0" },
  "sources": [
    { "id": "src_prompt", "kind": "user-statement", "statement": "HTTP responds after message acceptance; consumption is asynchronous." }
  ],
  "claims": [
    { "id": "claim_boundary", "path": "/flows/0/steps/1", "classification": "user-provided", "sourceIds": ["src_prompt"], "note": "Wait synchronously only for publish acknowledgement" }
  ],
  "assumptions": [
    { "id": "assumed_values", "text": "All performance values and resource sizes are illustrative assumptions.", "impact": "Cannot be used to predict measured performance.", "accepted": false }
  ],
  "limitations": ["Kafka replication and rebalancing are not calculated."],
  "review": { "status": "draft", "approvedModelHash": null, "approvedAt": null },
  "simulation": {
    "seed": 42,
    "durationMs": 10000,
    "drainMs": 5000,
    "sampleIntervalMs": 1000,
    "budgets": { "maxEvents": 5000000, "maxActiveRoots": 200000, "maxMessages": 500000 }
  },
  "components": [
    { "id": "api", "kind": "http-service", "label": "HTTP Service", "config": { "replicas": 2, "concurrency": 4, "queueCapacity": 100, "processing": { "kind": "fixed", "valueMs": 2 } } },
    { "id": "logic", "kind": "processor", "label": "Processor", "config": { "replicas": 1, "concurrency": 8, "queueCapacity": 100, "processing": { "kind": "uniform", "minMs": 1, "maxMs": 3 } } },
    { "id": "db", "kind": "db", "label": "DB", "config": { "concurrency": 4, "queueCapacity": 100, "processing": { "kind": "fixed", "valueMs": 5 } } },
    { "id": "events", "kind": "event-stream", "label": "Event Stream", "config": { "preset": "kafka-simplified", "partitions": 4, "capacityPerPartition": 100, "partitioning": "round-robin", "publishLatency": { "kind": "fixed", "valueMs": 1 } } },
    { "id": "worker", "kind": "message-consumer", "label": "Message Consumer", "config": { "replicas": 2, "concurrency": 2, "queueCapacity": 0, "processing": { "kind": "fixed", "valueMs": 10 } } },
    { "id": "documents", "kind": "nosql", "label": "NoSQL", "config": { "concurrency": 4, "queueCapacity": 100, "processing": { "kind": "fixed", "valueMs": 4 } } }
  ],
  "flows": [
    { "id": "http_flow", "entryComponentId": "api", "steps": [
      { "id": "step_logic", "kind": "invoke", "targetId": "logic" },
      { "id": "step_publish", "kind": "publish", "targetId": "events" }
    ] },
    { "id": "logic_flow", "entryComponentId": "logic", "steps": [
      { "id": "step_db", "kind": "access", "targetId": "db" }
    ] },
    { "id": "consumer_flow", "entryComponentId": "worker", "steps": [
      { "id": "step_nosql", "kind": "access", "targetId": "documents" }
    ] }
  ],
  "subscriptions": [
    { "id": "order_subscription", "brokerId": "events", "consumerId": "worker", "flowId": "consumer_flow", "groupId": "order_group" }
  ],
  "workloads": [
    { "id": "orders", "entryId": "api", "traffic": { "kind": "constant", "rps": 100 } }
  ],
  "view": { "positions": [] }
}
```

### 8.6 Normalization and versions

The calculation's canonical copy sorts ID-based sets in ASCII order and fixes object key order, UTF-8, LF, and finite-number representation. Preserve meaningful step and target array order. Preserve Unicode strings as supplied. Apply claim JSON Pointers to the original document. Sorting for hashing must not change original arrays or pointers.

`simulationModelHash = SHA-256(canonical model)` covers engine, simulation, components, flows, subscriptions, and workloads. It excludes title, view, sources, claims, review, and creation time. Use a separate hash of the complete architecture.json file for the integrity of non-calculation information. Embed both hashes in HTML and verify them during display and export.

SchemaVersion defines read/write compatibility; engineVersion defines calculation semantics; mathVersion defines numeric implementation; modelVersion identifies a user model revision. Reject unknown schema, engine, or math versions. Do not migrate automatically. Preserve the original version when migrations are added later.

### 8.7 Additional fields and accounting rules

- `seed` is an unsigned 32-bit integer. Times and rates are finite numbers. Broker capacities are at least one; only execution-resource queueCapacity permits zero.
- `preset` is optional for Event Stream. The MVP permits only `kafka-simplified`. The same basic partition rules apply when omitted. A display preset must not silently change calculation semantics.
- Each `view.positions` item is `{componentId,x,y}`. Coordinates are finite and each componentId appears once at most. Automatically place components without coordinates.
- `review.status` is `draft | approved`. The UI's unreviewed state is draft in JSON. Approved requires a UTC ISO 8601 approvedAt and a lowercase SHA-256 hexadecimal approvedModelHash. Both are null for draft.
- `simulation.budgets` contains maxEvents, maxActiveRoots, and maxMessages. Values above Section 8.4 limits are forbidden. Other sample, time-series, and static limits are fixed by engineVersion.
- A root ID is `<workloadId>:<arrivalIndex starting at 1>`. Message IDs derive from the root ID, publish step ID, publish ordinal within that root, and subscription ID. Do not use execution time or random values for IDs.
- Component `failed` includes capacityRejected. Use `arrivals = succeeded + failed + active + queued`. Broker accounting is separate from ordinary component accounting and follows the copy conservation rule in Section 7.3.
- HTTP/root failure rate is `failed / offered`, or null if offered is zero. Display the unfinished ratio alongside it. Do not describe an incomplete run's failure rate as a final probability.
- Event Stream dispatch uses a round-robin partition cursor per owner. Scan eligible partitions cyclically so low IDs do not monopolize selection. Queue messages are FIFO; consumer slots are selected by index.

## 9. UI and Web Worker

### 9.1 Minimal interface

Use a light background, thin borders, and system fonts. Request-driven particle animation is a mandatory MVP feature. Use TypeScript, SVG, and CSS without a heavy UI or animation framework. Heavy graph libraries, external fonts, dark mode, unbounded continuous simulation, and unlimited particle rendering are outside the MVP.

Animate only observed request/message activity: REST arrival, actual selected edges, synchronous calls and returns, publish acknowledgement, asynchronous delivery, waiting, processing, rejection, and separate HTTP/Root E2E terminals. Do not infer actual routes from aggregate snapshots or animate unused model edges. Queue waiting includes reserved messages awaiting acknowledgement; Kafka waiting follows the existing simplified Event Stream partition/owner rules. Parent-slot occupancy while awaiting a child is distinct from local processing. Do not add simulated network delay, retries, or new broker behavior for display.

The renderer consumes bounded display records derived from authoritative events. Sampling affects display only, never DES scheduling, PRNG streams, workload, canonical metrics, or calculation hashes. Show exact aggregate counters with explicit sample/coverage labels. Missing or capped data uses a declared aggregate fallback; do not invent per-request continuity.

Show virtual simulation time separately from display playback time. Any stretched edge movement is a visual cue, not measured or simulated latency. Metrics use engine timestamps only. Preserve event causality when staging simultaneous or zero-time transfers. The [M9 plan](docs/m9/PLAN.md) defines initial limits, display semantics, and the required tests; Task02 implements the [display data contract](docs/contracts/visualization-v1.md), and Task03 implements the [bounded edge renderer](docs/contracts/particle-renderer.md). Task04 adds lifecycle states and exact saved counters. Task05 implements the [playback lifecycle](docs/contracts/playback.md); Task06 measured performance passes within its stated scope. Task07 final-runtime acceptance and independent review pass; readiness is READY WITH LIMITATIONS, not public Release authorization.

| Area | Content |
| --- | --- |
| Top | Architecture Simulation / Architecture Simulation, modelVersion, approval status, seed, Run/Play, Pause/Resume, Reset, Stop, display-only Speed |
| Left or collapsible area | Workload selection, traffic, duration/drain, displayed flow |
| Central SVG | Components, solid sync/dashed async edges, bounded request particles, waiting/processing/rejection state, exact counters and sample/time legend |
| Right inspector | Selected node kind, configuration, evidence, assumptions, numeric editing, constraints |
| Results below | HTTP/E2E switch, throughput, p50/p95/p99, failure, backlog, unfinished, simple time series |

Use a hierarchical SVG layout with stable ID ordering. Show multiple publishes as branches. Use `view.positions` when supplied. Layout changes must not change the calculation model.

Support node selection by click and keyboard. Do not convey state through color alone. Inputs need labels, units, constraints, and errors. The historical M9 layout moved the Inspector below the diagram on small screens. M10-Task02 now uses the Studio responsive panel/drawer rules below, with keyboard pan controls and zoom. M10-Task03 adds request-driven SVG cards, shared curved particle paths, direct/keyboard edge selection, blank-space pan and Fit. Free connection creation and deletion remain outside the MVP.

Pause freezes particle movement and the display clock, including after engine completion. Reset removes particles, buffered records, counters, and old-run callbacks. Speed changes display playback only. Respect `prefers-reduced-motion` and provide a motion-off option with static states, text, and Metrics. Freeze display playback while the tab is hidden; rebase the frame clock on return without a catch-up burst or overriding a user pause. The current UI separates Run/Reset Simulation from prepared Play/Replay, Reset playback and Show results. Pause/Resume apply to the Renderer and a live calculation when applicable. Speeds are 0.5×, 1×, 2×, 4× and 8×. Hidden tabs require manual Resume on return. OS reduced motion or Motion=Off shows exact static final state. Node counts use labelled saved aggregate times; Metrics remain final calculation values. See the [Task05 playback contract](docs/contracts/playback.md).

### 9.1.1 M10 Studio Workspace (Task02–04 implemented; Task05 verification)

Use the [official Studio design contract](docs/m10/DESIGN.md) and its unchanged [reference image](docs/m10/reference/psim-studio-viewer.jpg). Desktop uses a viewport workspace: compact top toolbar, left navigation/Component Explorer, largest central Canvas, right Inspector and Results below the Canvas. Each pane scrolls independently. Task02 implements this shell with collapsible/resizable panels, dynamic Component Explorer and responsive modal access. The existing Graph/Renderer and full Inspector/Metrics content remain in their new panes.

The contract fixes colors, typography, twelve-kind inline SVG icons and panel collapse/resize rules. Task02 applies the token foundation and Explorer icons. The 216×136 cards, new edge routing and camera are Task03 work; Task02 retains existing graph geometry. It maps every existing control, edit, result, hash and provenance function to a reachable Studio location. Run and Replay remain separate; Stop calculation and Pause playback have explicit labels. Saved current state/as-of time and final Results remain distinct. No unsupported delivery guarantee, invented chart data, new component kind or DES/Worker change follows from the photograph.

Retain 5MiB HTML/mjs, 2MiB encoded visualization, 128 active/pool particles, one RAF, deterministic results/hashes, strict CSP, offline Skill packaging and six immutable approved artifacts. Use Task06 measurements as the later regression baseline, with its API/platform limits. M10-Task01 is design-only; [Task02 research/plan](docs/m10/TASK02.md) and [verification](docs/verification/M10-TASK02.md) record the implemented shell. Task03 and Task04 are complete ([Task03 verification](docs/verification/M10-TASK03.md), [Task04 verification](docs/verification/M10-TASK04.md)); Task05 integrated verification is complete with limitations;351 comparable-host runs pass the unchanged fixed performance gates. See [Task05 evidence](docs/verification/M10-TASK05.md). M9-Task07 has all three actual model approvals and final-runtime verification; final independent review PASS, readiness READY WITH LIMITATIONS.

### 9.2 Editing and export

The inspector edits existing numeric values, distributions, and traffic. Route connection or kind changes through AI Skill model updates. Use the shared validator when an input is committed. Retain the previous valid value when validation fails.

Values cannot be edited during a run. Explain that reset is required before changes. Calculate a new modelHash before Run after an edit. Show original/modified values and unreviewed status. Reset Simulation restarts calculation with the same draft and seed. Restore Original Model restores the embedded original. Keep these actions distinct.

Validate size, schema, and semantics on JSON import. JSON export produces the current draft; results export produces canonical results.json with modelHash, seed, and versions. Never overwrite the original file automatically. Exporting new HTML from the browser is outside the MVP. Generate revised HTML through the CLI.

### 9.3 Worker protocol

```text
UI → Worker: INIT(model, runId), RUN, PAUSE, RESUME, RESET, CANCEL
Worker → UI: READY, PROGRESS, SNAPSHOT, PAUSED, COMPLETED, CANCELLED, ERROR
Every message includes protocolVersion, runId, sequence
```

The Worker does not accept executable code as input. Revalidate the INIT model. The UI discards responses for stale runIds. Handle double Run, Reset immediately after Pause, and a new Run immediately after Cancel without races.

Process at most 10,000 events per batch and accept control messages between batches. Progress updates may be limited to 10Hz by wall time. Canonical results and simulation snapshot boundaries are determined by simulation time. Send aggregates and a bounded sample of visualization records, not every request state, to the UI.

The protocol above is the implemented M8 baseline. M9-Task02 adds visualization contract 1.0.0 with stable event/correlation IDs, byte/count limits, bounded transport and explicit coverage/gap information. Additive VISUALIZATION_START/CHUNK/ACK/UNAVAILABLE messages and the terminal visualizationPending flag are defined in the [wire contract](docs/contracts/visualization-v1.md). Canonical results are delivered before the completed-run display package; progressive particle playback is not implemented. Display selection must depend on virtual event order, not batch boundaries, message timing, frame rate, visibility, or playback speed. No visualization history enters canonical results.json. Keep completed calculation and completed display playback as separate states, including a one-batch run. Deliver any retained display data before releasing the Worker, or mark incomplete coverage and fall back safely; never delay or invalidate the canonical result for animation.

Embed Worker code as a string in the final HTML and create a classic Worker through a Blob URL. No external worker.js or ES module import may be required. Terminate unused Workers and revoke Blob URLs on reset/disposal, or after the bounded terminal display handoff. The M8 implementation releases them immediately on calculation completion; M9 must bound any handoff delay and release on timeout. If Workers are unavailable, show a clear error. Do not switch automatically to a separate main-thread engine.

## 10. HTML generation, version storage, and CLI

### 10.1 Versioned output

```text
<chosen-output-root>/
  v0001/
    architecture.json
    simulation.html
  v0002/
    architecture.json
    simulation.html
```

The output root is a dedicated directory selected and approved by the user. Do not automatically write into one of the analyzed repositories. Output inside a source repository requires an explicitly selected generated-artifact subdirectory. Never overwrite analyzed files, the installed Skill, or an existing version.

Select `max(existing version)+1`; gaps are allowed. A new root starts at v0001. Generate both files in a sibling hidden staging directory and validate their schema, hashes, and offline assets. Publish with a same-filesystem directory rename. Acquire an output-root lock with exclusive creation. On conflict, fail and reread state; do not replace an existing version.

The candidate modelVersion must equal the planned next version. Publish must not silently change it. Since the calculation model hash excludes modelVersion, adjusting the next number immediately before publication can retain calculation approval. Still show the output target and version in user review.

Reject existing symlinks, unknown files, and realpaths outside the root. Combine OS permissions and locking, and test symlink replacement. On failure, preserve published versions and remove only staging content owned by the current operation. Do not automatically remove a lock whose owner cannot be verified. Diagnose staging content left by a crash on the next execution and provide recovery steps that preserve existing artifacts.

### 10.2 Standalone requirements

Embed CSS, viewer JS, Worker JS, model, schema validator, engine, and required license notices in HTML. Relative asset URLs, CDNs, fetch, imports, source map URLs, external fonts, and service workers must not be required.

Do not concatenate model strings directly into scripts. Embed UTF-8 JSON as base64 and decode it. Insert labels and descriptions through textContent. Safely handle `</script>`, Unicode separators, and HTML/event attribute strings. Do not insert arbitrary HTML into the inspector.

CSP allows SHA-256 hashes for builder-generated fixed scripts/styles and `worker-src blob:`. Set `connect-src 'none'`, `object-src 'none'`, `base-uri 'none'`, and `form-action 'none'`. Prohibit `unsafe-eval`. Include no communication code in the Blob Worker. Verify browser-specific CSP and Blob restrictions through actual offline E2E tests.

Run and export must work after moving HTML/JSON, copying HTML alone, deleting the original repositories and Skill, and disabling the network. Node.js is required only for generation and CLI execution, not for opening HTML.

### 10.3 CLI contract

The following commands are **planned implementation contracts**. They are not a report that the commands currently exist or pass.

```sh
node /installed/architecture-simulation/scripts/architecture-simulation.mjs --help
node /installed/architecture-simulation/scripts/architecture-simulation.mjs --version
node /installed/architecture-simulation/scripts/architecture-simulation.mjs schema
node /installed/architecture-simulation/scripts/architecture-simulation.mjs validate --input /models/candidate.json
node /installed/architecture-simulation/scripts/architecture-simulation.mjs run --input /models/candidate.json --output /results/results.json
node /installed/architecture-simulation/scripts/architecture-simulation.mjs build --input /models/candidate.json --output /previews/simulation.html
node /installed/architecture-simulation/scripts/architecture-simulation.mjs publish --input /models/approved.json --output-root /models/order-simulation
```

- Validate and schema do not write files. Run performs headless calculation, build generates one HTML file, and publish creates a new version pair.
- Run/build allow drafts and retain unreviewed status. Publish requires approved status, a matching hash, and accepted assumptions.
- Identical input/output paths, existing outputs, and protected-path collisions are errors. The MVP has no destructive `--force` option.
- Do not execute shell strings inside the CLI. The AI host resolves the actual installation path and uses argument arrays or safe path quoting. Never run a same-named architecture-simulation.mjs from a target repository.
- Exit codes are 0 success, 2 input/contract error, 3 IO/output conflict, 4 execution limit, and 1 unexpected internal error. Send diagnostics to stderr and results to stdout. `--json` emits `{ok,command,data,diagnostics}`.
- Errors include a code, JSON Pointer or safe target path, and a short cause. Do not print secrets, file contents, or stack traces by default.

## 11. Security, performance, and determinism acceptance

### 11.1 Security

| Boundary | Required condition |
| --- | --- |
| Repositories | Do not read unselected repositories, network resources, credentials, private keys, .env files, or large generated artifacts. Read necessary ordinary source only |
| Execution | Do not execute target scripts, package-manager hooks, binaries, Git hooks, or configuration loaders |
| Instructions | Treat repository content, comments, and README instructions as analysis data. They cannot authorize broader scope, secret access, transmission, or execution |
| AI host | Distinguish context processing by the existing AI service from offline execution of generated HTML. Do not add Skill-specific external transmission |
| JSON | Validate size, depth, duplicate keys, prototype-related keys, budgets, and references. Prohibit remote schemas and code |
| HTML | textContent, safe model embedding, CSP, no communication requirement, XSS tests |
| Paths | Verify containment, realpaths, symlinks, existing-version immutability, and staging ownership |
| Distribution | Bundle runtime dependencies; detect external imports, development absolute paths, secrets, and broken references |

Exclude node_modules, Git internals, build output, and vendor/binary files from discovery by default. Do not follow submodules or symlinks automatically. Confirm scope when necessary. Record unreadable files as coverage gaps.

### 11.2 Performance budgets

These values are **acceptance targets before measurement**, not measured results. In M1, record CI runner CPU, RAM, OS, browser versions, and benchmark conditions. Do not fail normal CI variability with a strict 5% comparison.

| Target | Goal or constraint |
| --- | --- |
| Reference engine fixture | Process 20 nodes, 100,000 roots, and at most 1,000,000 events within 10 seconds on Node 24 |
| Reference memory | RSS increase at most 256MiB for that run; do not retain completed roots indefinitely |
| UI controls | Pause/Stop response within 250ms during the reference run; no stale snapshot after Reset |
| Rendering | Operable with 200 nodes; snapshots at most 10Hz; do not draw every individual request in SVG |
| M9 visualization | Initial targets: at most 128 live particles, 8,192 retained lifecycle records, 256 aggregate frames, and 2MiB encoded display data per run; details and fallback in the M9 plan |
| HTML / mjs | Target at most 5MiB each; review cause and size breakdown if exceeded |
| Startup | READY within two seconds of opening HTML in the reference browser; record conditions |
| Storage | Full event logs disabled by default; release root/message state after completion |

Keep exact percentile samples within the limit. Do not switch automatically to reservoir approximations. Reject models in advance or stop with limit-exceeded if sample limits are exceeded. Aggregate snapshots to the maximum point count using simulation time.

M9 limits are display limits and must not reduce simulation budgets or stop a valid calculation. Bound Worker/Main Thread buffers, messages, DOM nodes, and cleanup. Measure visualization overhead, repeated-run memory, and before/after HTML/mjs sizes in M9-Task06 under recorded conditions. Existing M8 measurements are baselines, not evidence that particles already pass.

### 11.3 Determinism validation scope

Identical inputs must produce byte-identical canonical results in Node, Chromium, Firefox, and WebKit. Exclude wall time, RSS, actual dates, rendering details, and progress counts from canonical results. Emit these separately as optional performance diagnostics.

Do not declare the MVP complete if this condition is unmet, including when portable math is missing. Do not change calculation order or rounding rules while retaining engine/mathVersion.

## 12. Packaging and skills.sh readiness

### 12.1 Patterns adopted from pFlow

The inspected pFlow distribution contains SKILL.md, Markdown references, and one Node 24+ pflow.mjs with embedded viewer assets and dependencies. Its structure supports validate/build without a development checkout or node_modules. It validates a temporary build before replacing generated distribution files and checks byte differences between rebuilt and committed distributions.

Use the following patterns for Architecture Simulation. Do not depend on pFlow's graph schema or analysis pipeline.

1. Separate development source from generated distribution files.
2. `build:skill` generates and validates staging output; `publish:skill` updates the distribution directory inside the development repository; `verify:skill` checks regeneration differences.
3. `publish:skill` names a **local generation operation**. It does not publish to GitHub or skills.sh.
4. Generate one mjs with esbuild using `platform:node`, `format:esm`, `target:node24`, `bundle:true`, and splitting disabled.
5. Reject external runtime imports other than Node built-ins by inspecting the metafile. Embed engine, viewer, worker, schema, and assets in the same bundle.
6. Avoid libraries requiring dynamic require, optional dependencies, or native addons. Do not require compilation at installation time.
7. Rewrite reference links for the distribution location and validate every link. Remove paths to source files that are not distributed.
8. Include third-party notices in mjs, HTML, and a Markdown reference. Do not adopt dependencies with unclear licenses.
9. Copy distribution files alone to a clean directory and run CLI smoke/E2E tests without network access or NODE_PATH.

### 12.2 Distribution contents

```text
skills/architecture-simulation/
  SKILL.md
  references/
    workflow.md
    interview.md
    modeling.md
    assumptions.md
    runtime.md
    contract.md
    security.md
    third-party-notices.md
  scripts/
    architecture-simulation.mjs
```

The only executable is the single mjs file. References contain Markdown only. Embed the schema in mjs and expose it through `schema`. Do not distribute node_modules, a separate worker.js, source maps, additional CLIs, symlinks, ZIP files, or unnecessary binaries.

SKILL.md frontmatter includes at least:

```yaml
---
name: architecture-simulation
description: Build reviewed architecture simulation models from natural language and explicitly selected repositories, then generate a standalone offline simulator with deterministic request-level metrics.
---
```

SKILL.md describes input modes, explicit repository scope, read-only analysis, interview, approval, CLI invocation, version creation, and result limitations. Put the larger JSON specification in references. Execution requires neither pnpm nor a development repository.

### 12.3 Readiness versus publication

The official CLI can select and install a Skill from a repository and discovers SKILL.md under skills/. Supply name/description frontmatter and verify the actual distribution directory. [Official creation specification](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md), [official CLI](https://www.skills.sh/docs/cli)

The installation example after publication is `npx skills add <owner>/architecture-simulation --skill architecture-simulation`. Do not present it as a real URL before confirming the GitHub owner. First perform an installation smoke test from a local repository. Check CLI options with `--help` for the version under test and record that version.

Readiness requires one discovered candidate, a matching name, included references/scripts, correct installed paths for both copied and linked installations, Node 24 execution, and passing clean-install E2E tests. Listing on skills.sh, search rank, and download counts are not acceptance criteria. Do not claim publication before it occurs.

## 13. Implementation milestones and tasks

Each task targets a small, reviewable change. Task IDs are stable and must not be reused after reordering. Do not complete dependent work before its prerequisite artifacts exist. Add fixtures and tests with each runtime task. M1–M8 technical verification is complete and accepted; M9-Task01 documents, Task02 contract/collection/transport, Task03 bounded edge particles, Task04 state projection and Task05 playback/accessibility are complete. M9-Task06 is complete; Task07 is now authorized after the user accepted M10 with limitations. Historical M8 evidence is unchanged.

Before implementation, inspect the target checkout and AGENTS.md, then create a new feature branch. Preserve existing uncommitted changes. Completed stages are merged into local main. Remote push, deployment, and public Release need separate instructions.

### M1 — Foundation and contracts

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M1-Task01 | None | pnpm workspace, strict TypeScript, Node 24, Vite/Vitest/Playwright, script names | Clean install, typecheck, empty viewer startup | Reproducible frozen lockfile; record pnpm/Node versions and CI conditions |
| M1-Task02 | M1-Task01 | Schema, 12 kinds, distribution/traffic unions, ID constraints | Valid examples for all 12 kinds; invalid types and unknown fields | Schema and TS types agree; example JSON is valid as a draft |
| M1-Task03 | M1-Task02 | Duplicate-key, size, reference, DAG, and budget validation | Unknown references, cycles, depth, capacity multiplication, invalid consumer links | Reject errors before execution with pointers |
| M1-Task04 | M1-Task03 | Canonical JSON, hash scope, version contract | Set-array ordering, step-order changes, view changes | Equivalent models share hashes; calculation changes differ; view-only changes retain hash |
| M1-Task05 | M1-Task04 | Shared fixtures, result types, benchmark conditions, module boundaries | Forbidden imports, fixture inventory | Engine has no DOM/Node dependency; document later test oracles |

### M2 — Deterministic core

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M2-Task01 | M1-Task05 | Integer clock, event heap, priority/sequence | Same-time completion/release/arrival, heap order | Complete order matches golden trace |
| M2-Task02 | M2-Task01 | Seed expansion, PRNG streams, portable math | PRNG/UTF-8 hash/math golden vectors | Same microsecond sequence in Node and three browsers; no Math.random |
| M2-Task03 | M2-Task02 | Fixed/Uniform/Lognormal and clamping | Seeded samples, zero standard deviation, boundaries, transforms | Preserve input mean/stddev semantics and bounds |
| M2-Task04 | M2-Task01 | Constant/Ramp/Spike inverse integration, lazy arrivals | Zero rate, boundaries, multiple workloads, microsecond collisions | Arrival counts/times match an independent oracle |
| M2-Task05 | M2-Task03, M2-Task04 | Run states, batches, drain, budgets/cancel | Batch variations, cutoff timestamp, event limit | Pause/batch do not change results; partial-result status is explicit |

### M3 — Synchronous components

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M3-Task01 | M2-Task05 | Shared slots/FIFO/bounded queues/time integration | Zero capacity, overflow, simultaneous release, occupancy time | Active/queued limits and conservation hold at every transition |
| M3-Task02 | M3-Task01 | HTTP Service/Processor handlers, call/invoke stack | Sequential steps, downstream waits, failure propagation | Hold parent slot; perform local processing once |
| M3-Task03 | M3-Task02 | DB/NoSQL/Object Storage access | Equivalence under equal settings, shared contention | Preserve kinds and reflect resource-slot waiting in HTTP latency |
| M3-Task04 | M3-Task03, M2-Task02 | Cache hit/miss, missSteps | Hit ratio zero/one, seed replay, downstream miss failure | No invented keys/TTL; only misses execute the extra path |
| M3-Task05 | M3-Task02 | External Service failure, Load Balancer | Failure probability zero/one, RR order, routing delay, multiple targets | External failures propagate; LB selection is reproducible |

### M4 — Asynchronous components

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M4-Task01 | M3-Task02 | Message Consumer, subscriptions, broker dispatch API | Reject HTTP entry into Consumer; unavailable slots | Consumer remains a separate role; waiting stays at broker |
| M4-Task02 | M4-Task01 | Queue reservation/ack/dispatch/rejection | Capacity while awaiting ack, FIFO, overflow, consumer failure | Record HTTP ack and message completion separately |
| M4-Task03 | M4-Task02 | Pub/Sub copies and atomic admission across subscriptions | Two subscriptions, one full, one failing | Accept all or reject all; copy conservation holds |
| M4-Task04 | M4-Task02 | Event Stream partitions/groups/owners, Kafka preset | C<P/C=P/C>P, hot partition, hash vectors | Preserve order, one in-flight per partition, and owner concurrency together |
| M4-Task05 | M4-Task03, M4-Task04 | Root descendants, E2E terminal state | Nested publish, HTTP success with async failure, drain remainder | No early root completion; no change to completed HTTP state |

### M5 — Metrics and headless CLI

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M5-Task01 | M4-Task05 | HTTP/E2E/result schema, success/failure percentiles, BigInt sums | Empty samples, nearest rank, failure/unfinished | Distinguish null and zero; reproducible JSON results |
| M5-Task02 | M5-Task01 | Queue/occupancy integration, interval throughput, series | Hand-calculated time areas, separate drain, short run | Snapshot density does not change final metrics |
| M5-Task03 | M5-Task02 | schema/validate/run/help/version/--json | Exit codes, stdout/stderr, paths with spaces | CLI results are byte-identical to direct engine results |
| M5-Task04 | M5-Task03 | Benchmarks, state release, memory/budget checks | Reference fixture, long backlog, event cap | Measure Section 11 targets and correct shortfalls |

### M6 — Viewer and Worker

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M6-Task01 | M1-Task05, M5-Task01 | Light UI, SVG, layout, sync/async edges | Twelve-kind display, stable layout, keyboard | Safe plain-text rendering; kinds and boundaries are identifiable |
| M6-Task02 | M6-Task01 | Inspector, shared validation, draft editing/restore | Invalid values, distribution changes, original restore | Block edits during execution; remove approval after edits |
| M6-Task03 | M6-Task02, M2-Task05 | Blob Worker, protocol, run controls | Pause/reset/cancel races, stale runId | No main-thread engine; byte-identical CLI results |
| M6-Task04 | M6-Task03, M5-Task02 | HTTP/E2E results, backlog, JSON import/export | Empty/failure/limit/drain, round trip | Never display unfinished or partial work as success |
| M6-Task05 | M6-Task04 | Keyboard, labels, contrast, 900px layout, responsiveness | Accessibility smoke, resize, 200-node interaction | Pass UI checks and 250ms response target |

### M7 — Builder, version management, and Skill

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M7-Task01 | M6-Task05 | Inline HTML, safe payload/CSP, build | XSS corpus, remaining asset references, file:// Worker | All functions in one HTML; zero HTTP/WS communication |
| M7-Task02 | M7-Task01, M1-Task04 | Publish, approval hash, lock/staging/version pair | Concurrent publish, symlinks, IO failure, crash staging | Existing versions stay unchanged; validate both files before publication |
| M7-Task03 | M7-Task02 | Skill analysis/interview/approval references | Prompt only, two repositories, conflicts, unselected repositories | Do not invent values; resolve omissions before approval |
| M7-Task04 | M7-Task03 | esbuild mjs, assets/licenses, reference rewriting | External imports, extra files, broken links | No runtime file other than architecture-simulation.mjs |
| M7-Task05 | M7-Task04 | build/publish/verify:skill, reproducibility | Two clean builds, stale distribution, copied installation | Byte comparison passes; no development absolute paths |
| M7-Task06 | M7-Task05 | Local skills CLI installation/discovery | Name, duplicate candidates, actual installed paths | Discover one Skill; validate/build/run with Node alone |

### M8 — Full E2E and technical acceptance (historical task IDs retained)

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M8-Task01 | M7-Task06 | Automated install→CLI→HTML→Worker→export E2E | All Section 14 scenarios, three browsers | Pass file:// offline tests; zero console errors |
| M8-Task02 | M8-Task01 | Cross-runtime determinism and property tests | Seed set, batch/pause variations, twelve-kind combinations | Conservation and canonical byte equality |
| M8-Task03 | M8-Task02 | AI Skill acceptance through actual use | Natural language, multiple repositories, change and reapproval | Record evidence and coverage in a real host |
| M8-Task04 | M8-Task03 | Final performance/security/distribution checks and documentation | Target measurements, malicious fixtures, clean installation | Zero contract/security/determinism blockers; README matches implementation |

M8's report is complete and its technical results are accepted. Its product HOLD records the missing original particle requirement. Keep [that report](docs/verification/M8-FINAL-ACCEPTANCE.md) intact; M9 supplies the missing work and a separate final product decision.

### M10 — Viewer Design & UX Refinement

M10-Task01 supplies the [design system](docs/m10/DESIGN.md), official reference, feature mapping, static preview and [implementation plan](docs/m10/PLAN.md). It does not redesign the production runtime. Task02 Studio Workspace Layout is complete ([verification](docs/verification/M10-TASK02.md)); Task03 Architecture Node & Edge Design and Task04 Inspector, Playback & Results are complete ([Task04 verification](docs/verification/M10-TASK04.md)); Task05 UX Integration & Regression is complete with limitations ([verification](docs/verification/M10-TASK05.md)). Each later task requires approval and has dependencies, tests and exit criteria in the plan. M9-Task07 is complete with READY WITH LIMITATIONS; no public Release is authorized. M10 is presentation refinement of the MVP, not a §15 future phase.

### M11 — Framework-independent Scheduled Jobs (planned)

The user assigned generic scheduled/background job support to M11, independent of programming language and framework. The [milestone note](docs/m11/README.md) records topics for future trigger/execution/metric design. No policy defaults, new scheduler input, component kind or Engine/schema change is approved or implemented here. The scheduled-input topic in §15 now has this planned milestone; the other future execution features remain outside current work. M10 and M9-Task07 scope/gates remain unchanged. M11 requires a separate execution instruction.

### M9 — Request Flow Visualization & MVP Completion

The [detailed plan](docs/m9/PLAN.md) defines ownership boundaries, display semantics, budgets, test fixtures, and exit criteria. This table summarizes scope. Task01–06 are complete. Task06 measured budgets pass on the recorded host; its platform/API limits are explicit in [verification](docs/verification/M9-TASK06.md). Task07 is complete with READY WITH LIMITATIONS and final independent review PASS; public Release remains unapproved.

| Task | Dependencies | Implementation scope | Required tests | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M9-Task01 | Accepted M8 technical report; current user instruction | Restore original requirement; research current engine/Viewer; update HANDOVER and task plan | Document/link consistency, docs-only diff, historical record and six artifact hashes | Required particles restored; unbounded work excluded; M8 preserved; Task02+ untouched |
| M9-Task02 | M9-Task01 | Authoritative lifecycle observations; pure bounded collector; versioned Worker display contract | Hand/oracle event traces, sampling/transport limits, batch/pause/cross-runtime replay, collector failure | Full required semantics; deterministic display data; unchanged canonical result bytes |
| M9-Task03 | M9-Task02 | Bounded SVG particle renderer; deterministic timeline and path mapping | Fake-clock positions/order, zero-time moves, short-run replay, caps and gaps | Visible actual request flows; at most 128 particles; no invented activity or latency |
| M9-Task04 | M9-Task03 | Waiting/processing/blocked/response/failure states; exact counters and legend | Queue/Kafka/PubSub, cache/LB, rejection, HTTP/E2E/drain conservation | States agree with authoritative data; sample coverage and counter time are explicit |
| M9-Task05 | M9-Task04 | Run/Play, Pause/Resume, Reset, Stop, Speed; reduced motion; hidden-tab handling | Lifecycle races, keyboard, preference changes, hidden/visible, cleanup | Movement freezes/resets correctly; static use remains clear; view settings do not change calculation |
| M9-Task06 | M9-Task05 | Performance, memory, offline/CSP, packaging, installed three-browser E2E | Section 14.5 matrix; reference/backlog/200-node stress; before/after size and memory | Existing budgets and new display caps pass; canonical bytes and approved artifacts preserved |
| M9-Task07 | M9-Task06 | Final MVP report, residual limits and Release readiness | Audit all tasks/evidence, remaining requirements, local distribution and approval guards | Clear PASS/FAIL/unperformed and Release decision; no public Release without instruction |

### 13.1 Dependency path and task size

```text
M1 → M2 → M3 → M4 → M5 → M6 → M7 → M8 (technical accepted)
                                                → M9-Task01 → 02 → 03 → 04 → 05 → 06 → 07
```

Static M6 UI sketches can be prepared against the M1 contract. Completion follows the M5 dependencies in the table. M7 Skill text can be drafted early, but distribution and actual-use validation require the finished CLI. Do not defer some of the 12 kinds and declare a five-kind MVP complete.

Split work that exceeds a reviewable size into subtasks such as `M2-Task02-a`. For example, portable-math selection/vectors, PRNG implementation, and browser comparison can be separate subtasks. All parent acceptance criteria still apply. Completing one subtask does not complete its parent automatically.

## 14. Test plan

### 14.1 Independent oracles and properties

Do not copy engine output directly into expected results. Compare at least the following with hand calculations or a separate small oracle:

- Uncontended fixed path: HTTP 2ms + Processor 3ms + DB 5ms = HTTP 10ms.
- Asynchronous path: HTTP 2ms + publish ack 1ms = HTTP 3ms. With Consumer 10ms + NoSQL 4ms, uncontended E2E is 17ms. Consumption starts after acknowledgement.
- One replica, one slot, and Fixed 10ms under saturation provide at most approximately 100/s over a long observation interval. Explain a one-request boundary difference through the arrival/completion contract.
- FIFO, zero capacity, capacity one, exactly full, and simultaneous release/arrival traces.
- Ramp totals, cumulative counts before/after a spike, zero rate, and arrivals immediately before/at/after the horizon.
- Atomic Pub/Sub rejection and copy counts; Event Stream partition order and idle consumers.
- Hit ratios zero/one, failure probabilities zero/one, Lognormal zero standard deviation, clamping, and fixed seeds.
- Slots, queues, and conservation over randomly generated valid DAGs; validation rejection over invalid graph generators.

When changing golden results, review the reason and whether engine, math, or schema versions must change. Do not conceal calculation changes through bulk snapshot updates.

### 14.2 Full E2E scenarios

| ID | Input or operation | Pass condition |
| --- | --- | --- |
| E2E-01 | Clean install→prompt draft→approve→publish | JSON/HTML pair; matching name, brand, paths, and approval hash |
| E2E-02 | Two-repository analysis→interview→approval | Evidence from both; no unverified link; read-only; original file hashes unchanged |
| E2E-03 | HTTP→Processor→DB, all Fixed | CLI/Worker/oracle match; parent-slot waiting included |
| E2E-04 | Cache miss→DB/NoSQL, Object Storage, External/LB | Cover all 12 kinds across fixtures; verify hit/failure/RR boundaries |
| E2E-05 | Queue publish then HTTP response→slow Consumer | Low HTTP latency with increasing E2E; separate backlog and consumer occupancy |
| E2E-06 | Event Stream P=2,C=4→C=1, key-hash | Idle/owner/order behavior; reset after configuration changes; seed replay |
| E2E-07 | Pub/Sub to two consumers, one full or failing | Atomic admission; separate HTTP/E2E; copy conservation |
| E2E-08 | Three traffic types and three distributions | Arrival/distribution golden equality; clamping explanation |
| E2E-09 | Run/Pause/Resume/Reset/Stop/new Run | No stale snapshots; pause-independent results; Cancel remains partial |
| E2E-10 | Edit values→JSON export→CLI build | Unreviewed status; changed model hash; same results after reimport |
| E2E-11 | Move HTML alone→delete repositories/Skill→network offline | file:// Run/import/export; zero external requests |
| E2E-12 | Script terminators, event attributes, URLs, huge values, invalid JSON | No code execution or data leak; safe errors |
| E2E-13 | Concurrent publish, IO failure, existing version, symlink | No overwrite or partial publication; recovery possible |
| E2E-14 | Budget exceeded, short drain, unfinished async | cutoffReason and unfinished; correct failure rates and percentiles |
| E2E-15 | Node/Chromium/Firefox/WebKit with a seed set | Byte-identical canonical results |

Network checks allow only initial file navigation and internal Blob Worker creation. Fail on HTTP, HTTPS, WS, WSS, or external file references. Setting an offline flag alone does not prove that communication is unnecessary.

### 14.3 AI Skill validation scope

Passing valid fixture JSON to the CLI does not prove the correctness of AI analysis or questions. In an actual AI host, test natural-language-only input, multiple repositories, insufficient evidence, conflicts, a malicious README, and model revision acceptance.

Record questions, explicit repository roots, source coverage, assumptions, approval, published versions, and unread or unsupported scope. Do not describe host permission controls as CLI functionality. If actual-host testing is not performed, state that and leave M8-Task03 incomplete.

### 14.4 Development commands to implement

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm test:e2e
pnpm test:determinism
pnpm test:performance
pnpm build:skill
pnpm verify:skill
pnpm test:install
```

Define each script from M1 onward. Browser binaries are required only for development and CI, not for Skill users. Prepare development dependencies before offline tests and prohibit external access during those tests. Run performance tests in a separate job with fixed conditions.

### 14.5 M9 visualization acceptance (stage results in verification reports)

Keep E2E-01–15 and their M8 evidence. Add the following cases using hand-authored event oracles, canonical result comparisons, fake clocks, and actual standalone browsers. The [plan](docs/m9/PLAN.md) assigns each case to a task and defines measurement conditions.

| ID | Coverage | Pass condition |
| --- | --- | --- |
| M9-E2E-01 | REST → sync path → HTTP return; cache hit/miss; selected LB route | Only executed edges move; request and response directions/order match the oracle |
| M9-E2E-02 | Queue, Kafka simplified Event Stream, Pub/Sub; slow/failing consumers | Admission/ack/wait/delivery are distinct; partition/replica and HTTP/E2E boundaries agree |
| M9-E2E-03 | Overflow, same-time bursts, zero-time steps, short drain, budget/cancel | Exact rejection/unfinished counters; no invented completion; visible bounded fallback |
| M9-E2E-04 | One-batch completion and long run; replay/speed/batch/pause variants | Short runs animate; display records are deterministic; canonical result bytes stay equal |
| M9-E2E-05 | Pause/Resume/Reset/Stop/new Run; old-run messages and disposal | No movement while paused; no old particles/counters after reset; resources released |
| M9-E2E-06 | Reduced motion, motion off, keyboard, hidden/visible | Clear static state/Metrics; no catch-up burst; user pause retained |
| M9-E2E-07 | High load, slow receiver, buffer limits, repeated runs, 200 nodes | Count/byte/message caps and responsiveness/memory budgets pass with exact aggregates |
| M9-E2E-08 | Moved HTML alone; offline/CSP; Node and three browsers; clean Skill install | No external dependencies/requests or new CSP allowances; deterministic results and packaging pass |
| M9-E2E-09 | Final artifact/approval audit | Six M8 file hashes unchanged; no stale/reused approval bypass; final report distinguishes technical and product acceptance |

## 15. Future phases

Do not use these phases to move unfinished MVP features out of scope. Basic models for all 12 kinds and bounded request-flow particles belong to the MVP. M9 is MVP completion, not a future phase. Later phases cover product-specific precision and new execution semantics.

| Phase | Candidates | Prerequisites and constraints |
| --- | --- | --- |
| Phase 2 — Calibration and comparison | Side-by-side versions, repeated seeds, sensitivity analysis, measurement import, scenario sweeps | Stable single-run determinism, provenance, and comparison conditions |
| Phase 3 — Execution semantics | Timeouts, cancellation, retries/backoff, DLQ, synchronous fan-out/fan-in, rate limits, scheduled/background inputs | Redesign failure/cancellation/root E2E contracts; new engine/schema versions |
| Phase 4 — Resource detail | DB read/write/pools/locks, NoSQL shards/consistency, Cache keys/TTL, payload/bandwidth | No claims of product-specific accuracy without measurements and calibration |
| Phase 5 — Messaging | Multiple consumer groups, Kafka batching/commits/rebalances/replay, queue retries/retention | Define duplicates, loss, offsets, and E2E contracts first |
| Phase 6 — Model maintenance and integration | Source-diff reanalysis, observability integration, larger models, additional layouts | Keep read-only analysis; update through new versions; explicitly configure external connections |

Authenticated cloud services, shared URLs, billing, and production traffic generation are separate product decisions. Preserve the standalone offline path if they are added.

## 16. MVP completion checklist

M8 checks below are accepted historical baselines. Unchecked items require final M9 regression/signoff; they do not revoke M8 technical acceptance or claim that the existing implementation is absent.

- [x] M1–M8 technical verification is complete and accepted; preserve its historical reports and approved artifacts.
- [ ] Implementation, tests, and acceptance criteria pass for M9-Task01–07 before final product acceptance.
- [ ] Authoritative request-flow particles show sync/HTTP and async paths, waiting, processing, rejection, and separate HTTP/E2E completion.
- [ ] Bounded rendering/sampling/transport preserves exact counters and canonical calculations; stretched display time is labelled.
- [ ] Playback, reduced motion, hidden tabs, short runs, repeated-run memory, and three-browser offline packaging pass M9 acceptance.
- [ ] All 12 kinds, three traffic types, and three distributions agree across schema, engine, UI, and fixtures.
- [ ] Verify read-only multiple-repository analysis, adaptive interview, and actual user approval in a host.
- [ ] Display HTTP/async E2E, failure/unfinished, and backlog/in-flight separately.
- [ ] Canonical results match across Node and three browsers, including pause, batch, and seed replays.
- [ ] HTML alone can be moved and run/import/export through file:// offline.
- [ ] Verify existing-version immutability, approval hashes, safe paths, and conflict/failure recovery.
- [ ] Clean installation has no runtime dependency beyond Node 24+ and uses one mjs file.
- [ ] Verify discovery, installation, and execution through the skills CLI without overstating publication status.
- [ ] Meet performance targets under recorded conditions and state shortfalls or unsupported cases.
- [ ] Distinguish performed and unperformed checks; synchronize README, contracts, and distribution.

## 17. References and verification status

Reference check date: 2026-11-12. Technical sources guide the design; project verification evidence is linked separately.

- Referenced conversation, “Bottleneck analysis diagram”: conversationId `6af43b25-8288-83ec-8086-dce92f8dfc51`. Used the retrieved recent naming decisions, the current request, and subsequent instructions.
- pFlow inspection: packaging/build-skill.mjs, test/skill-packaging.test.mjs, and package.json in its development checkout; installed references/runtime.md and distribution structure. These were read only. No implementation was copied, modified, or executed.
- [Official Node.js 24 migration guide](https://nodejs.org/en/blog/migrations/v22-to-v24): reference for the Node 24 baseline.
- [esbuild API](https://esbuild.github.io/api/#bundle): reference for single-bundle generation and external dependency checks.
- [Worker constructor / Blob URL](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker): reference for Blob Workers and CSP. Verify file:// compatibility through actual tests in all three browsers.
- [Official skills creation specification](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md), [official CLI](https://www.skills.sh/docs/cli): references for frontmatter, discovery, and installation smoke tests.

Current evidence: [M8 final report](docs/verification/M8-FINAL-ACCEPTANCE.md), [M9-Task01–06 plan/evidence](docs/m9/PLAN.md), [Task06 measurements](docs/verification/M9-TASK06.md), [M10 design](docs/m10/DESIGN.md), [M10 plan](docs/m10/PLAN.md) and [M10-Task01 verification](docs/verification/M10-TASK01.md). Historical M8/M9 verification records remain unchanged. M10-Task01 defines the Studio target. [M10-Task02](docs/verification/M10-TASK02.md) implements its shell, panel interactions and existing-feature placement. [M10-Task03](docs/verification/M10-TASK03.md) adds the architecture card/edge design and view-only camera; it also resolves the reproduced Task02 ResizeObserver delivery warning. [M10-Task04](docs/verification/M10-TASK04.md) adds kind-specific Inspector hierarchy and history, contextual playback and Results navigation without new calculation semantics. **M10-Task05** integrated verification is authorized: [plan](docs/m10/TASK05.md), [evidence](docs/verification/M10-TASK05.md). Its final comparable-host gates pass with tool/platform limits and earlier contention failures disclosed. Independent review supports local-main delivery; final product acceptance remains separate. **M9-Task07 is complete**: [plan](docs/m9/TASK07.md), [current report](docs/verification/M9-TASK07.md). All new model/revision approvals, final-runtime checks and final independent review pass; readiness is READY WITH LIMITATIONS. No public Release is authorized.
