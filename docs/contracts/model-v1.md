# Model contract 1.0.0

The schema at `packages/contract/schema/architecture.schema.json` defines the structural contract. Semantic validation is in `packages/contract/src/semantics.ts`. Types are generated from the schema, not maintained separately.

## Input and diagnostics

`parseArchitecture(string | Uint8Array, purpose?)` checks input size, strict UTF-8 bytes, JSON syntax, duplicate keys, prototype-related keys, nesting, structure, and semantics. JSON has a 5 MiB limit and a 64-level nesting limit. UTF-8 BOMs are rejected. Strings are already decoded by the caller; use bytes to check the file encoding.

`validateArchitecture(unknown, purpose?)` checks in-memory JSON before applying the same schema and semantic rules. It rejects cycles, nonfinite numbers, non-JSON values, accessors, hidden properties, sparse arrays, and symbol keys. It does not call serialization hooks.

Both functions return `{ok, diagnostics}`. A successful result also contains `model` and `estimate`. Diagnostic paths are RFC 6901 JSON Pointers into the original input. Messages do not include input values. Neither function coerces values, applies defaults, changes order, reads files, or loads remote schemas.

The purpose is `draft` by default. `execute` has the same model checks. `publish` also requires approval and accepted assumptions. The CLI publisher owns publication paths, version directories, locks, and file-pair checks; the pure validator does not access files.

## Execution structure

All twelve component kinds have distinct discriminants. Each HTTP Service, Processor, and Message Consumer requires exactly one flow. Step targets are components. LB targets and subscriptions reference flows as specified in HANDOVER.md.

IDs are unique across the model ID, sources, claims, assumptions, components, flows, subscriptions, workloads, and all nested steps. References such as `groupId`, `repoAlias`, and `view.positions.componentId` do not declare new object IDs.

The combined graph includes all step targets, nested cache miss targets, broker deliveries, and LB targets. It must be acyclic. Components unreachable from workloads produce warnings. Queue and Event Stream each require one subscription. Pub/Sub requires at least one, with distinct group names within that broker. A Consumer can appear in at most one subscription.

Each flow has at most 256 steps, including nested miss steps. Total steps cannot exceed 2000. Cache miss nesting cannot exceed eight. Worst-case root expansion cannot exceed 256 component visits: add sequential calls, all cache miss steps, and all Pub/Sub copies; use the longest LB target. This conservative bound also stops small DAGs with repeated handler calls from expanding without limit. It does not depend on hit or failure probability.

Resource queues count waiting work. Compute slots are replicas × concurrency. Each node has at most 4096 slots. Broker capacity sums include Event Stream partitions and Pub/Sub subscriptions. Consumer queue capacity is always zero.

Distribution ordering is checked separately from structure. Only Fixed LB routing permits zero. Positive processing values below one microsecond remain valid inputs; the engine applies the specified one-microsecond minimum when sampling and quantizing. Spike boundaries must remain ordered after microsecond quantization.

## Evidence and review

Repository evidence uses `kind: repository`, an alias, a normalized relative path, nullable line pairs and revision, and a SHA-256 content hash. Prompt and user-statement sources contain only their ID, kind, and statement. Absolute paths, backslashes, empty/dot segments, NUL, and URL schemes are rejected.

Claims resolve against the original document. Array indices must use canonical decimal syntax. Observed claims require valid source IDs. Estimates, assumptions, and unaccepted draft assumptions produce warnings. These checks do not establish that a source supports a claim; the AI host must review its evidence.

Approved models require a valid UTC timestamp, accepted assumptions, and the current model hash. The contract never changes a draft to approved. Tests that construct approval metadata simulate the host's completed approval workflow.

## Canonical bytes and hashes

`canonicalJson` sorts object keys in code-unit order, uses ECMAScript JSON finite-number and string representation, preserves Unicode as supplied, and appends one LF. It rejects non-JSON values. It returns text; encode that text as UTF-8.

`calculationModel` selects exactly `engine`, `simulation`, `components`, `flows`, `subscriptions`, and `workloads`. The four ID-set arrays are copied and sorted by ASCII ID. Flow steps, nested miss steps, and LB target order are preserved. Original arrays and claim pointers are not changed.

`modelHash` is lowercase SHA-256 of the canonical calculation bytes. It excludes model identity/version, title, provenance, claims, assumptions, limitations, review, and view. Component labels remain included because the specified hash scope covers complete components. `fileHash` hashes exact bytes, including whitespace and LF, to track the full JSON file separately.

The hashing code uses a bundled pure JavaScript SHA-256 implementation. It does not require Node, DOM, Web Crypto, network access, or a wall clock. Engine/math versions 1.0.0 are implemented and verified across Node and three browsers. Unknown schema, engine, and math versions are rejected.

AJV compiles trusted local schemas during development generation. Committed standalone validators perform runtime checks without eval or a Function constructor. The public standard schema remains unchanged by the internal discriminator optimization. Lint checks generated bytes; tests compare accepted structures with the original schema compiler.

## Static estimates and runtime budgets

Estimates include cumulative traffic intensity, an upper bound on arrivals and latency samples, configured waiting capacity, total slots, and snapshot aggregation stride. Counts do not force a request at time zero. The arrival upper bound includes a possible horizon request; the engine must exclude arrivals at or beyond the rounded horizon.

At most 200000 expected roots are allowed across workloads. HTTP and E2E each need at most one terminal latency sample per root. Snapshot estimates include endpoints and increase the stride to stay within 10000 points. The engine must use simulation time for this aggregation.

`maxEvents`, `maxActiveRoots`, and `maxMessages` are validated positive budgets with fixed upper limits. They are runtime guards, not throughput settings. Static validation does not promise that a run will fit them. The engine stops explicitly when a runtime budget is reached.

`result.schema.json` now defines strict result structure and generates shared result types. `validateSimulationResult` checks the schema, success/failure/unfinished conservation, copy conservation, nearest-rank summary shape, throughput denominators, integrated queue/occupancy fields, and snapshot coverage/point limits. Time sums use decimal strings so BigInt accumulation can be serialized without loss. Generic canonical serialization does not impose the architecture-input byte limit on results.

The 10000-point series budget counts one aggregate point plus one point per component at each timestamp. Static stride calculation reserves both initial and final snapshots. More frequent requested sampling cannot change final counters, areas, or percentiles.

### Application groups

Optional `view.applications` lists display groups with a nonblank label and at least two component IDs. Each HTTP service, processor or message consumer may appear once across all groups. The first positioned member anchors the stack, in declared order. The viewer can shift other cards down to prevent overlaps. Grouping does not change calculation hashes, resources or flows. Fold state is local to the diagram.
