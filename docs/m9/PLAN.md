# M9 — Request Flow Visualization & MVP Completion

Date: 2026-11-12. Status: Task01–06 complete; Task07 pending. [Task01 research](RESEARCH.md) records the original source findings; [Task02 research/plan](TASK02.md), [implemented contract](../contracts/visualization-v1.md) and [verification](../verification/M9-TASK02.md) record the next stage. [Task01 evidence](../verification/M9-TASK01.md) remains unchanged.

## Scope and invariants

Restore the original MVP request-flow particles in the Minimal Light Viewer. M8 technical results are accepted. Final product acceptance and Release readiness remain on hold until Task07. Task01 restored requirements; Task02 implements observations, bounded collection and transport; Task03 implements [bounded edge particles](../contracts/particle-renderer.md). Task04 adds exact saved counters and static lifecycle cues ([verification](../verification/M9-TASK04.md)). Task05 integrates the [playback lifecycle](../contracts/playback.md) ([verification](../verification/M9-TASK05.md)). Task06 completes [measured performance/memory/offline verification](../verification/M9-TASK06.md) under [fixed budgets](TASK06.md). Task07 remains the separately approved final acceptance gate.

Keep TypeScript, SVG, CSS, the pure DES core, the classic Blob Worker, standalone offline HTML, strict CSP, and single-mjs Skill packaging. Do not add an animation framework, new simulated latency, real network traffic, retries, Kafka features, or unlimited continuous workloads. Preserve all approved M8 JSON/HTML pairs and historical verification records.

Canonical results, model hash, engine/math version semantics, DES event order, PRNG state, workload, metrics, and simulation budgets must remain identical with visualization on, off, reduced, sampled, or capped. Display-only configuration stays outside the calculation model. No full event history enters results.json. Approval and version immutability guards stay in force; M9 permission is not approval of a changed model or authorization to overwrite a published version.

## Recommended pipeline and ownership

```text
Pure engine lifecycle observations (integer virtual time + causal IDs)
  → Worker-side bounded display collector (deterministic selection + exact summaries)
  → versioned, bounded display transport (runId/sequence/coverage)
  → Viewer playback clock + bounded SVG renderer

Canonical engine result → existing validation/export/Metrics path (independent)
```

- **Engine:** emit immutable observations at existing authoritative execution points. No DOM, wall clock, rendering decisions, DES scheduling changes, or extra draws from engine PRNG streams. An observation ordinal is separate from kernel sequence. Optional instrumentation must leave default headless use unchanged.
- **Worker adapter:** derive bounded display records and aggregate frames. Catch display-collector failures locally, disable visualization, and report aggregate fallback. Do not route a display-only error into the engine cancellation/error path. Calculate all exact metrics regardless of sampling.
- **Protocol/controller:** validate display types, IDs, timestamps, counts, bytes, run/version, and chunk order. Reject stale/invalid display data without corrupting the calculation result. Own the bounded handoff and cleanup.
- **Renderer:** use graph geometry plus display records, never random routes or independent traffic generation. Manage only presentation time, SVG nodes, visual states, and coverage labels. It must not import/run the engine on the main thread.

Task02 specifies [visualization contract 1.0.0](../contracts/visualization-v1.md) and additive Worker messages without changing architecture/result schemaVersion 1.0.0. It delivers a bounded completed-run replay package; it does not yet stream particle playback while calculation runs. Contract and tests are available before Task03.

## Event-to-display meaning

Names here describe semantics; the implemented wire types are in the contract. Every record needs virtual `timeUs`, a stable observation ordinal, applicable root/call/message IDs, component/edge IDs, and outcome/reason. Its envelope supplies run/model identity. Message records also carry subscription, partition, and replica when applicable. Model IDs are globally unique under the current validator; use the existing flow-qualified visualization edge identity to match the wire contract.

| Authoritative observation | Display meaning | Required distinction |
| --- | --- | --- |
| Workload root arrival | REST entry particle/arrival marker at the actual entry | Offered work is not automatically admitted or successful. |
| Call/invoke/selected LB route/cache miss branch | Forward movement on the executed edge | No particle on unused branches; repeated calls have distinct correlation IDs. |
| Local service start/end | Processing marker over the actual local processing interval | Parent slot held while waiting for a child uses a blocked/waiting marker, not a processing pulse. |
| Resource admission/queue/start | Waiting marker or sampled queued particle, then processing | Component waiting and broker message backlog are different states. |
| Sync return/failure unwind; entry HTTP terminal | Reverse edge response/failure cue, then HTTP result | Retain correlation through nested/sequential calls. No simulated network time is added. |
| Publish reservation/ack | Publisher→broker cue and acknowledgement return | Reserved messages already occupy backlog; consumer delivery starts after ack. |
| Broker dispatch/consumer start | Dashed async movement and consumer processing | Queue FIFO/competing consumers, Pub/Sub copies, and Event Stream partition/owner must match the existing engine. |
| Message completion/failure | Message terminal cue and exact copy counters | One copy is not necessarily Root E2E completion. |
| Admission rejection/Queue overflow/partition full | Rejection shape/text at the rejecting resource/edge | Never draw successful delivery for rejected work; preserve the real reason. |
| Root E2E terminal | Separate success/failure terminal marker | All accepted descendants have finished; HTTP may have completed earlier. |
| Cancel/budget cutoff/drain remainder | Partial/unfinished marker and exact final counters | Actual unfinished work stays unfinished. A terminal omitted by display sampling is a coverage gap, not a new calculation outcome. |

Use shape, direction, text, and a legend in addition to color. Inspector exposes sampled event IDs, virtual times, status/reason, and coverage. Particles are a sample of observed activity, not a traffic-rate meter or one dot per request guarantee.

## Two clocks and exact counters

1. **Virtual time:** integer microseconds from the DES. All displayed latency values and canonical Metrics use these timestamps. Equal-time observations keep their ordinal/causal order.
2. **Presentation time:** monotonic frame timestamps drive a view-only playback cursor. Task05 Speed choices are 0.5×, 1×, 2×, 4×, and 8× (Viewer default 4× after Task06 measurement); 1× maps virtual intervals to equal wall intervals before visual staging. Speed does not alter engine batching, simulated duration, or any model field.

Recommend 120ms edge movement for an instantaneous transfer cue. This is presentation staging, not an added virtual duration. Hold the virtual cursor while showing an instantaneous causal stage; stage unrelated moves together within the particle cap. Queue/processing intervals follow their actual virtual start/end at the selected speed. Separate these intervals from transfer staging. Task03 specifies and tests the base monotonic mapping, including same-time causal chains. Task05 adds speed changes to that mapping. No renderer-specific timing may enter display records or calculation results.

Show a persistent explanation: **“Event replay; movement may be stretched. Latency uses simulation time.”** Show the virtual cursor and the last aggregate frame's `asOfUs`/ordinal. Counters at a retained frame are exact, not scaled from particle counts. Between frames hold the last exact values and label their time; do not interpolate integer counts or imply they describe a later particle stage. Final Metrics remain labelled final calculation results, separate from replay counters. When frame coverage is unavailable, show exact final Metrics or the last known frame with its time and a coverage warning.

Task02's counter catalog must include root arrivals/admission/rejection, HTTP and E2E success/failure/unfinished separately, component queue/local-processing/child-blocked occupancy, edge calls/returns/rejections, and broker accepted/queued/in-flight/completed/failed copies. Preserve partition/replica identity when available. Define counters at the same frame boundary and test conservation; do not equate active slots with local processing or accepted publishes with successful roots.

The engine may finish before a visible frame is painted. Keep a bounded replay package so a one-batch model still shows actual request movement after calculation completes. Export/final Metrics can become ready immediately; do not label visual playback finished merely because computation is complete. No minimum per-request visual duration may create an unbounded pending animation queue: when staging exceeds display limits, show explicit sampled/aggregate coverage.

## Bounded selection, storage, and transport

These are initial targets for Task02–06, not M8 measurements. Refine reversible values with evidence while keeping explicit bounds and the acceptance invariants.

| Resource | Initial bound/policy | On limit |
| --- | --- | --- |
| Live particle SVG nodes | 128 total across travel, wait, processing, and terminal cues; reusable pool | Stable priority by virtual time/ordinal/ID; omitted cues use exact counters and a coverage label. No unbounded pending pool. |
| Selected roots | First 8 arrivals per selected fixed 100,000µs window, at most 128 roots; Task06 spreads long-run windows from first to last | Remaining roots are aggregate-only. Label this deterministic stratified/prefix sample; do not call it statistically representative. |
| Lifecycle records | At most 64 per selected root and 8,192 total | Record truncation/gap in bounded coverage metadata; end that chain's particle representation without claiming completion. |
| Aggregate frames | At most 256, using deterministic virtual cutoffs, coarsened within the byte cap | Keep exact values at retained times and final totals. Do not synthesize intermediate states. |
| Encoded display package | At most 2MiB per run, including records, frames, ID tables, and coverage metadata | Deterministic coarsening/aggregate-only fallback. If even summaries do not fit, final Metrics plus coverage/error text remain available. |
| Collector and Viewer storage | Each keeps at most the bounded package, fixed counters, and the particle pool; no second full history | Release references on reset/import/dispose. Encoded bytes are not a JS-heap measurement; measure actual overhead in Task06. |
| Display transport | Chunks at most 64KiB; at most 2 unacknowledged chunks; at most 10 display data messages/s | Preserve the bounded package until acknowledged; no timing-based resampling or unbounded postMessage queue. Control/result messages are independent. |
| Terminal handoff | Send canonical result immediately; finish bounded display transfer before Worker release, with a 5s wall-time cleanup deadline | Mark incomplete display coverage, release Worker/Blob URL, retain usable canonical results. Reset/Stop/dispose can abort handoff immediately. |

Selection uses canonical arrival/observation order and fixed virtual windows. It must be independent of Worker batches, progress throttling, backpressure, frame rate, speed, pause duration, and hidden tabs. No engine PRNG is used. Retain causal IDs for selected roots until their terminal or display cap; caps apply to descendants and Pub/Sub copies too. Keep exact aggregate accounting over all work independently of the sampled lifecycles. A display gap is not a simulation failure or a sampled success.

Normal transport must reproduce the same bounded logical display package across replays. The logical digest includes model hash, seed, visualization policy/version, records, summaries and coverage; it excludes transient runId, transport sequence, chunk scheduling and wall time. Run IDs remain mandatory for stale-message isolation. A timeout, malformed chunk, or transport failure is separately declared incomplete coverage, not silently different “complete” replay data. Tests must distinguish deterministic selection from runtime delivery failures. Reserve bounded space for gap/final metadata so reaching the payload limit can always be explained.

## Playback and accessibility policy

| Action/state | Required behavior |
| --- | --- |
| Run/Play | Start calculation when ready and start available replay. Retain current Run/Resume terminology where useful; add a clear replay state. Never auto-generate decorative traffic. |
| Pause | Freeze the display cursor and every moving particle immediately; ask the running engine to pause as today. Works even if computation has already completed. |
| Resume/Play | Resume frozen replay; resume the engine only if it is actually paused. Do not recalculate a finished result just to resume particles. |
| Reset / model import / Restore Original | Cancel old frame callbacks and handoff; clear particles, buffers, coverage, replay counters, and selection. Use a new run identity; keep draft-reset and original-model restore distinct. |
| Stop | Stop motion, cancel a live calculation, preserve its partial result/status. If calculation is already complete, stop replay without changing the completed result into cancelled. Unplayed cues do not become completed work. |
| Speed | Change presentation timing continuously from the current cursor; no model/hash/metrics change or engine restart. |
| Hidden tab | Freeze display only and remember whether the user paused. Engine may continue under existing budgets; bounded collection/transport rules still apply. |
| Visible again | Remain paused and require explicit Resume, including a previously playing tab. Rebase the wall-clock origin on Resume. No hidden-time catch-up burst or replay-record resampling. This follows the explicit Task05 instruction. |
| Reduced motion / motion off | Disable spatial movement; preserve static edge/event markers, state text, exact counters, Inspector, and Metrics. Preference changes apply during replay. No dependence on animation-end events to commit state or cleanup. |
| Keyboard/assistive technology | Controls have labels and visible focus; node selection remains usable. Particle nodes do not take focus. Announce state changes sparingly, never one live-region announcement per event. No rapid flashing. |

Use a single timestamp-driven requestAnimationFrame loop; cache SVG geometry and prefer transforms/opacity over layout writes. Test SVG behavior under CSP in all target browsers. Keep text/counter updates bounded rather than rewriting the whole graph every frame. See the platform references in [research](RESEARCH.md#browser-guidance-checked).

## Small tasks and exit criteria

### M9-Task01 — Restore requirements and HANDOVER consistency

- **Depends on:** accepted M8 technical results and current user instruction.
- **Scope/implementation:** research requirement history and owning sources; update HANDOVER, README, PROGRESS; add this plan and Task01 verification. Keep M8 reports and approved artifacts unchanged.
- **Tests:** docs-only diff; resolve local links and task references; check current-versus-historical status; compare six artifact SHA-256 values and all existing protected verification files against baseline.
- **Acceptance:** particles are mandatory MVP; unbounded simulation/rendering remain excluded; seven tasks have scope, dependencies, implementation, tests, and criteria; no Task02+ code or generated bundle changes.

### M9-Task02 — Engine → Viewer visualization event contract

- **Depends on:** Task01.
- **Scope/implementation:** engine observation types/hooks, pure bounded collector, display validation/version, Worker transfer and controller handoff. Finalize event identity, exact counter definitions, virtual frames, caps, overflow metadata, and display-package digest. Add no particle renderer yet.
- **Tests:** hand-written traces for 10ms sync and 3ms HTTP/17ms E2E async; cache/LB branch selection; Queue/PubSub/Event Stream reservation/order/rejection; nested descendants; zero-time and cutoff. Compare on/off/capped/collector-fault canonical bytes. Vary engine batches and pause points; replay logical package across Node and three browsers. Test malformed/stale/duplicate chunks, slow receiver, byte/count caps, timeout and reset cleanup.
- **Acceptance:** every required semantic has an authoritative observation and independent expected trace. Display package is bounded and deterministic under normal delivery; transport faults are explicit. Canonical results/hash/order/PRNG and existing approval contracts stay identical. Short-run data survives completion. Document the contract before Task03.

### M9-Task03 — Bounded SVG Particle Renderer

- **Depends on:** Task02.
- **Scope/implementation:** isolated renderer/timeline, SVG pool/path mapping, forward/reverse/async cues, visual staging and coverage fallback. Use injected frame time for tests; no engine access.
- **Tests:** fake-clock positions and causal ordering; same-time/zero-time edges; unknown edge/gap handling; at most 128 nodes and bounded pending state; short-run buffered replay. Test actual SVG movement in a browser, not screenshots alone.
- **Acceptance:** real observed paths visibly move in low-load sync and async fixtures; no unused route or invented completion. Virtual/display time and stretched movement labels are clear. Complete deterministic data produces the same state at a given presentation cursor; frame rate changes do not alter it.

### M9-Task04 — Component and edge states

- **Depends on:** Task03.
- **Scope/implementation:** waiting, local processing, child-blocked occupancy, response, message terminal, rejection/overflow and Root E2E states. Add exact aggregate frames/counters, sample legend and Inspector details. Extend existing graph/results views without changing canonical Metrics.
- **Tests:** oracle state sequences and conservation for all twelve kinds; Queue capacity/reservation, Kafka P<C/P=C/P>C and hot partition, Pub/Sub copies, HTTP success with async failure, overflow and drain remainder. Verify counters at retained frame times, final Metrics, and missing-frame labels.
- **Acceptance:** request, HTTP, message-copy, and Root E2E boundaries remain distinct. Counts include omitted particles; sampling never scales or approximates Metrics. Shapes/text convey failure and waiting without relying on color.

### M9-Task05 — Playback lifecycle and accessibility

- **Depends on:** Task04.
- **Scope/implementation:** integrate Run/Play, Pause/Resume, Reset, Stop, view-only Speed; separate engine and playback state; reduced motion/motion off; visibility handling and disposal.
- **Tests:** pause before/after compute completion, double Run, pause/reset, stop/new Run, stale callbacks, import/restore, speed changes, hidden→visible while playing and user-paused. Test dynamic reduced-motion changes, keyboard/focus, static state readability, and accessibility smoke checks in three browsers.
- **Acceptance:** paused particle positions stay fixed; Reset leaves no old particles/counters; speed/motion/visibility changes preserve result bytes and logical data. Static use exposes all states and Metrics. No leaked listeners, timers, Workers, or Blob URLs.

### M9-Task06 — Performance, offline and browser E2E

- **Depends on:** Task05.
- **Scope/implementation:** validation fixtures, browser instrumentation and evidence; fix only M9 defects found. Rebuild new candidate HTML and local Skill distribution using existing scripts. Never rewrite published M8 pairs or replace their historical reports.
- **Tests:** all M9-E2E-01–09 plus existing relevant engine/Viewer/offline/security/approval/distribution checks. Node24/26 and Chromium/Firefox/WebKit canonical equality; real file:// offline, strict CSP, zero external requests/console errors; clean installed Skill after source/installation files are removed; reproducible builds.
- **Measurement:** run M8 reference, long backlog, a 200-node graph, and a same-time high-load/overflow fixture with visualization on/off. Record OS/CPU/RAM/runtime/browser, fixture/build hashes, conditions and run count. Measure engine wall time/RSS, Worker/Main retained buffers, payload/chunk counts/bytes, maximum DOM particles/pending work, frame work, input response, READY, and repeated reset/replay memory.
- **Acceptance:** preserve 10s engine/256MiB reference RSS, ≤250ms Pause/Stop/selection response, ≤2s READY, ≤5MiB HTML and mjs, ≤10Hz snapshots and the display caps above. Initial additional targets: renderer work p95 ≤8ms at 60Hz on the recorded host; retained visualization heap ≤16MiB per thread above visualization-off, with no upward retained-state trend after 20 replay/reset cycles. Measure comparable post-cleanup samples; report unavailable heap APIs rather than inferring heap from encoded bytes. A required memory check without usable evidence stays unverified and needs alternate profiling.
- **Size comparison:** use the same repository-v1 draft as `m8-bundle-sizes.json`, plus the reference fixture. Record before/after bytes and delta/% for HTML, mjs, viewer/Worker, CSS and model payload. Keep approved HTML sizes/hashes separate. Existing baselines do not prove post-change performance.
- **Failure policy:** report cause/impact and keep the failed acceptance item open. Do not weaken CSP, simulation budgets, exact metrics, or scope to pass a test. WebKit screenshot-helper CSP effects must be separated from application failures without bypassing actual UI checks.

### M9-Task07 — Final MVP acceptance and Release readiness

- **Depends on:** Task06.
- **Scope/implementation:** final report maps M1–M9 requirements to evidence and separates accepted M8 results from M9 additions. Update current status/packaging documentation with actual outcomes.
- **Tests:** audit all seven exit criteria and M9-E2E IDs; approved artifact hashes, independent model approvals, calculation change reapproval, immutable versions, candidate package completeness, and all recorded budgets. Identify any unperformed manual/browser/profile checks.
- **Acceptance:** report passed items, unmet requirements, known limits, remaining work and an explicit MVP Release-ready YES/NO with reasons. No missing particles can be reclassified as a future feature or aggregate-only completion. This task authorizes a readiness decision only: no remote push, deployment, public Release, or changed-model publication without instructions/required approval.

## Delivery boundary

Use a feature branch for each reviewable implementation stage and preserve local-main delivery practice. Task01 ended after documents and verification; Task02 ends after contract/collector/transport verification and local-main merge. Task03 ended after bounded SVG replay verification and local-main merge. The user explicitly authorized Task06 and its local-main merge from `0b5797a`. Task06 ends after measurements, review and local-main delivery. Pause after its report; Task07 is not authorized and requires the next approval. No new component, broker behavior, DES scheduling, approval semantics or approved artifact is changed by these tasks.
