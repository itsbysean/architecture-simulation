# Visualization contract 1.0.0

This contract is separate from architecture/result schemaVersion 1.0.0. It adds optional observations and display transport; it does not change DES order, simulation budgets, engine/math semantics, model hash scope, approval, or canonical results.json. Source: [shared types/validation](../../packages/contract/src/visualization.ts).

## Authoritative observations

`SimulationOptions.observation` receives a frozen, flat `SimulationObservation` at an existing execution point. `timeUs` is integer **virtual simulation time**. `ordinal` starts at one and orders observations, including equal-time observations. It is not a DES sequence number. Observing does not schedule events or consume PRNG streams. A callback exception disables observation and sets `Simulation.observationFailed`; calculation continues. Existing trace/transition/started/message hooks remain compatible.

| Type / phase | Execution point and meaning |
| --- | --- |
| `arrival` | Workload arrival, after the existing live-root reservation attempt. `admitted` means live-root budget admission, not HTTP resource acceptance. Budget denial remains unfinished work in canonical Metrics. |
| `request / entered` | Actual resource request, including only the chosen LB/cache branch. |
| `request / queued` | Task enters component FIFO. |
| `request / started` | Slot/local processing starts; `wasQueued=true` also means component dequeue. LB uses the same phase for routing. |
| `request / processing-completed` | Local work/routing ends. An occupied parent can still be waiting on a child. |
| `request / completed` | Task releases its slot and returns success/failure to its caller. Same call/edge identity provides the reverse response. |
| `request / rejected` | Component capacity rejection, with failure outcome and `reason=capacity`. Processing did not start. |
| `publish / attempt` | Existing publish attempt, after partition selection. |
| `publish / rejected` | Capacity rejection at Queue, a Pub/Sub lane, or the selected Event Stream partition. No accepted copy is fabricated. |
| `publish / acknowledged` | All accepted copies become ready; acknowledgement returns to the publisher. This is distinct from consumption. |
| `message / enqueued` | Copy reservation in broker FIFO, including time before ack. |
| `message / dequeued` | Existing eligible dispatch removes backlog and starts an in-flight copy. |
| `message / completed, failed` | Consumer handler and its synchronous children terminate. Nested accepted async descendants can remain. |
| `http-completed` | Synchronous entry handler returns, including publish acknowledgement. Outcome is success/failure. |
| `e2e-completed` | HTTP is terminal and all accepted async descendants have terminated. Outcome includes descendant failures. |
| `checkpoint` | Existing initial, virtual-time snapshot, or final-result capture. Collector takes an exact aggregate frame; this observation is not retained as a particle event. |

Request outcomes are null before a terminal phase. Completed failures identify `external` or `downstream`; the actual rejecting resource has its separate rejection event. Unfinished work has no invented terminal event. Cancel, drain and engine budget status are copied from the final canonical result into the display package.

## Identity and causality

- `rootId` reuses `<workloadId>:<arrivalIndex>`.
- `callId` is `<rootId>/call/<observation-only-call-index>`. `parentCallId` links synchronous children and async handler ancestry. It does not alter DES sequence or root hop accounting.
- Request `componentId` is the destination; `sourceComponentId` is the caller or null for external entry. `flowId` is the destination's own flow, or the calling flow for a resource. It is null at a Load Balancer with no flow context. This does not change internal RNG flow keys.
- Step edges use `step:<callingFlowId>:<stepId>`; LB edges use `route:<balancerId>:<selectedFlowId>`; delivery edges use `subscription:<subscriptionId>`. Task03 maps these to existing SVG connections. No geometry or presentation time enters these IDs.
- Message IDs reuse `<rootId>/<stepId>/<publishOrdinal>/<subscriptionId>`. `publishId=<rootId>/publish/<publishOrdinal>` links the attempt/ack and all copies. Message `sourceCallId`, publisher, consumer, subscription and flow identify the actual branch. Descendant request records carry `messageId`.
- Message `partition` and `replica` are null when not assigned. Event Stream reservation carries its static owner; dequeue carries the actual replica. Queue/PubSub replica is unassigned until dispatch. Fixed partition FIFO/ownership and atomic Pub/Sub admission are unchanged. No Kafka replication, offset, rebalance or retry event is invented.

## Scheduled jobs: visualization 1.1.0

A model with schedules uses visualization `1.1.0`. A `1.0.0` model keeps `1.0.0` data without any change. The manifest version equals the data version.

| Type | Meaning |
| --- | --- |
| `schedule-trigger` | One trigger. The decision is `start`, `wait`, `skip`, `reject`, or `denied` (live-root budget). |
| `job-started` | A run takes its slot. The display starts its particle here. |
| `job-completed` | The run releases its slot. |
| `job-e2e-completed` | The run and its asynchronous work have terminated. |

Each frame has one `schedules` entry for each schedule. `triggered = skipped + rejected + denied + waiting + active + succeeded + failed`. These counts stay exact in each fallback and must match the canonical result.

`coverage.jobs` lists sampled job runs. `selectedRuns + omittedRuns` equals the number of admitted runs. Job runs are not roots in `selectedRoots` or `omittedRoots`. With both a workload and a schedule, each kind gets one half of the root, window, and event byte limits. A job-only model gets all of them. Job runs sample in each time band of `durationMs / ceil(maxRoots / rootsPerWindow)`.

## Display package and counters

`VisualizationCollector` is a pure Worker-adapter collector. It consumes all observations for exact counters and converts non-checkpoint observations into retained `VisualizationEvent` records. It neither runs nor changes the engine. [Implementation](../../packages/viewer/src/visualization-collector.ts).

`VisualizationData` contains version, model hash, seed, policy, sampled events, exact retained frames, an exact final frame, canonical status/cutoff reason, and coverage metadata. It excludes runId, wall time, presentation duration, geometry and frame rate. The SHA-256 of canonical UTF-8 package bytes is the logical display digest; transport scheduling does not enter it.

Counters include root offered/live-root admission, separate HTTP/E2E success/failure/unfinished, component arrivals/active/queued/local-processing/success/failure/rejection, broker copy/publish counters, and edge entered/completed/failed/rejected. Child-blocked occupancy is `active-processing`. Edge failed includes rejected; rejected is a subset, not another failure to add. Messages obey accepted = queued + in-flight + completed + failed. Component arrivals = active + queued + succeeded + failed. No counter is scaled from particles.

Frames use existing canonical snapshot boundaries and exact values at their `timeUs`/ordinal. Intermediate states are not interpolated. Final Metrics remain independently available in the canonical result. Final roots/messages and retained component/broker tables are cross-checked against that result on Main. Per-partition/replica identities are in sampled message records; full final partition/replica Metrics stay in canonical results. No unlimited per-partition history is retained.

`coverage` reports observed/retained/omitted event counts, selected/omitted root counts, per-selected-root retained/omitted counts and whether an E2E terminal was retained, omitted aggregate frames, omitted edge counter updates, byte pressure and detailed-table availability. `details=complete` means final component/broker tables are present; edge coverage is separately bounded and declared by `edgeUpdatesOmitted`. `global-only` means final detailed tables were removed to fit. Global root/message/edge totals remain exact. Omitted edge updates count field increments, including both failed and rejected increments for a rejection.

**An omitted terminal is not proof of simulation failure, success, or unfinished work.** Any root with omitted records has a display gap, even if its terminal was retained. A renderer must stop claiming continuous per-request history at that gap and use explicit aggregate/sample coverage. Actual unfinished work is reported by canonical Metrics, not inferred from missing sampled events.

## Bounds and deterministic fallback

| Resource | Implemented default / hard maximum |
| --- | --- |
| Particle policy | 128 (renderer enforcement belongs to Task03) |
| Selected roots | First 8 arrivals in each selected 100,000µs window; at most 128 per run. Short runs keep every window; long runs spread selected windows across the arrival range (Task06). |
| Lifecycle records | 64 per selected root; 8,192 total |
| Aggregate frames | At most 256; deterministic stride doubling/coarsening by checkpoint index |
| Detailed edge keys | At most 2,048 in first-observed order; other updates still enter exact global totals |
| Encoded package | At most 2,097,152 bytes; lower test budgets supported down to 32,768 bytes |

Sampling uses only model duration, virtual time and observation order; not batch size, wall time, progress messages, pause duration, visibility or renderer speed. This is a deterministic stratified/prefix sample, not a statistically representative sample.

Task06 collector algorithm: `window-spread-v1`. Let W be ceil(arrival duration/windowUs), at least one, and B=ceil(maxRoots/rootsPerWindow). If W≤B, keep the previous selection and byte behavior exactly. Otherwise select windows floor(i×(W−1)/(B−1)), i=0…B−1; B=1 selects only window zero. These include the first and last arrival window when B>1. Within each, retain the first roots under the existing per-window/global caps. No traffic is fabricated in an empty window or beyond a DES cutoff. Gaps between selected windows are aggregate-only and do not mean idle.

Long-run windows reserve equal floor(maxBytes/3/B) event bytes and floor(maxEvents/B) records. At pressure, evict whole selected lifecycles in reverse selection order within that window, remove their saved records, mark the retained/omitted counts and suppress their later individual records. Other windows retain their reservation. This prevents early records from consuming late coverage. The existing 64-record per-root cap can still declare a gapped trace. Omitted terminal outcomes are never inferred. Counters and frames remain exact independently. This algorithm changes long-run display/timeline digests, not the wire schema or calculation identity; the three accepted one-second models remain byte-identical. Before/after digests are recorded in Task06 evidence.

During collection, event and frame serialized storage each use at most one third of the byte budget. Counters have fixed model/key bounds. Record count/byte limits omit records and update coverage. Frame count/byte pressure coarsens or omits frames. Finalization measures the complete package, including policy, final counters and coverage. If necessary, it removes retained frames, then final detailed tables, then sampled records in that fixed order. It measures again and rejects only the display package if even the minimal metadata cannot fit. The canonical calculation is never stopped by a display limit.

The byte measure is **UTF-8 bytes of canonical JSON, including its trailing newline**. It is not JavaScript heap usage. Collector objects, strings, UTF-8 buffers, parsing and structured clones consume additional bounded memory; Task06 profiles actual Worker/Main heap and repeated-run retention; see [measurement scope and results](../verification/M9-TASK06.md). No heap claim follows from a 2MiB payload check.

## Worker transport and lifecycle

The existing protocolVersion 1.0.0 envelope remains: runId and monotonic per-direction sequence. Additive messages carry visualization version 1.0.0 separately:

```text
INIT(model, visualization?: boolean)     # default enabled; false disables collection
COMPLETED/CANCELLED(result, visualizationPending?: boolean)
VISUALIZATION_START(manifest: {version, bytes, sha256, chunks})
VISUALIZATION_CHUNK(chunk: {index, data: Uint8Array})
VISUALIZATION_ACK(index)                # Main → Worker
VISUALIZATION_UNAVAILABLE(reason)        # collector-error / transport-error / timeout
```

Send the canonical result first. Then send the package in at most 64KiB UTF-8 chunks, at most two unacknowledged chunks and at least 100ms between data chunks. Transfer each chunk's exact-sized, non-shared ArrayBuffer; never transfer callbacks or engine state. Manifest/envelope/control/result messages are outside the 2MiB display-byte measure and have fixed small shapes; their sizes are not claimed as zero. The receiver validates the manifest before allocating ≤2MiB, then exact index/visible length/backing-buffer size, digest, UTF-8, payload types/order/counts/conservation/budget and agreement with canonical final Metrics. No partial package reaches consumers.

Structured-clone and transfer behavior follows [Worker postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage) and the [structured clone algorithm](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm). Functions and DOM nodes are excluded.

Both sides use a 5s cleanup deadline. Browser scheduling can delay a timer, especially in hidden tabs; count/byte caps remain in force independently. Timeout or corruption gives `unavailable`, releases Worker/Blob resources, and preserves the completed/partial canonical result. Reset, new run, import and disposal clear receiver state and reject stale run IDs. Disabled/legacy terminal messages release immediately. Display-consumer callback failure cannot prevent canonical delivery.

## Task03 integration

`WorkerController.visualization` and its optional fourth constructor callback expose `VisualizationReceipt`: `none`, `receiving`, `ready(data)`, or `unavailable(reason)`. A complete bounded package remains on Main after Worker release. Dispose/Reset clears it. Task03 can consume the events, qualified edges, causal IDs, virtual stamps, exact frames and coverage directly; it does not need new DES semantics. This task delivers completed-run replay data, not a live per-event stream during calculation. Progressive playback is not implemented.

Presentation staging, SVG motion, visual state, Speed controls and reduced-motion UI remain Task03–05 work. They must keep final Metrics usable when motion is off and may not write back to the calculation model. No particle, playback UI, continuous simulation or Time Travel is implemented in Task02.
