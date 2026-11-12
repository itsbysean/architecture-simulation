# M9 research — request-flow restoration

Date: 2026-11-12. Baseline: `b7e2d0edbe192a2860779d3899d86f807bbad445`. Scope: research and planning, then documentation-only M9-Task01. No Task02+ runtime changes.

## Requirement and history

The user accepted M8's technical verification and requires the original request-flow particle animation to be restored as MVP work. Aggregate state updates alone do not meet that requirement. M9 completes the original scope; it is not an advanced simulation phase.

| Source | Finding | Current resolution |
| --- | --- | --- |
| Original Korean/English handovers and pre-M9 HANDOVER §9.1 | Both excluded continuous animation before implementation. The original particle requirement was absent from the task/test lists. | Restore bounded request-driven particles explicitly. Keep unbounded continuous simulation/rendering excluded. |
| [M8 design investigation](../verification/DESIGN-DIFFERENCES.md) and [source inventory](../verification/design-history-evidence.json) | No reason or user approval for dropping particles was found. The earlier conversation lookup was incomplete evidence of the full design. | Do not invent a performance, CSP, or Worker reason for the omission. The current user instruction settles the scope. |
| [M8 final report](../verification/M8-FINAL-ACCEPTANCE.md) | Technical checks passed; product acceptance was held for the missing original requirement. | Technical verification is now accepted by the user. Preserve the report; product acceptance remains pending M9. |

There is no need to ask for another scope choice. The current instruction is explicit. Historical reports keep their original wording and dates; current status is recorded in HANDOVER, README, PROGRESS, and M9 documents.

## Owning implementation

Paths below describe current behavior, not implemented M9 features.

| Owning source | Observed behavior | Planning consequence |
| --- | --- | --- |
| [simulation.ts](../../packages/engine/src/simulation.ts) `SimulationOptions`, `arrive`, `completeRoot`, `changed`, `observeMessage` | Observer hooks expose kernel trace, aggregate component transitions, resource start, and accepted/started/completed/failed message events. Root HTTP terminal and outstanding async work are tracked internally. | Reuse authoritative execution points, but extend observations for edge/call correlation, returns, queue rejection, and root terminals. Existing hooks are not a complete Viewer contract. |
| [kernel.ts](../../packages/engine/src/kernel.ts), [heap.ts](../../packages/engine/src/heap.ts) | DES order uses integer microseconds, priority, and sequence. | Display observations must not schedule DES events, allocate DES sequence values, or consume engine random streams. Use a separate observation ordinal. |
| [simulation.ts](../../packages/engine/src/simulation.ts) `snapshot`, broker reservation/dispatch | Snapshots hold aggregate component active/queued and HTTP/E2E success/message counts. Reservation counts toward broker backlog before acknowledgement. Consumer waiting stays at the broker. | Snapshots cannot reconstruct actual cache/LB routes, request edges, or response stacks. Preserve reservation versus ready-to-deliver meaning. |
| [graph.ts](../../packages/viewer/src/graph.ts) | SVG edges are derived from model steps, subscriptions, and LB targets. `snapshot()` changes active/waiting captions. No particle renderer exists. | The static graph supplies geometry only. Actual observed paths must select moving edges, including reverse sync responses. |
| [protocol.ts](../../packages/viewer/src/protocol.ts), [worker.ts](../../packages/viewer/src/worker.ts) | Version 1.0.0 carries aggregate snapshots/progress and terminal results. Worker batches up to 10,000 events; progress is wall-time throttled to 10Hz. | Add a bounded display channel. Do not select samples from wall-time snapshots or Worker batch boundaries. |
| [controller.ts](../../packages/viewer/src/controller.ts) | Run IDs and sequences filter stale messages. Terminal results immediately terminate/release the Worker. | Define a bounded terminal display-data handoff. Canonical results remain immediately usable; display completion is separate. |
| [app.ts](../../packages/viewer/src/app.ts) | Run, Pause, Resume, Reset, Stop exist. Speed does not. Final results immediately set the last graph snapshot. | Add display-only Speed in Task05. One-batch models need buffered playback after calculation completion; progress updates alone cannot provide it. |
| [builder](../../packages/builder/src/index.ts), [distribution contract](../contracts/distribution.md) | HTML embeds model, CSS, script, validation, and classic Blob Worker. CSP uses hashes, blocks connections, and requires no external files. Skill bundles the runtime. | Keep this packaging and trust boundary. Rebuild new validation candidates later; never overwrite M8 published versions. |

### Semantic limits to preserve

- HTTP completion follows synchronous processing and broker acknowledgement. Root E2E also waits for all accepted async descendants. HTTP success does not imply E2E success.
- A resource's active slot can be blocked on a child. Active occupancy is not proof that local processing is still running.
- Queue is an independent component. Kafka is the simplified Event Stream preset: fixed partitions/owners, one in-flight message per partition, and consumer concurrency. It has no offset replay, replication, rebalance, commit, or retry behavior to animate. See [the M8 investigation](../verification/DESIGN-DIFFERENCES.md).
- Failed/cancelled/limit-exceeded and unfinished work must remain distinct. The renderer cannot turn a missing terminal event into success.
- Calculation hash, engine/math versions, approval rules, and canonical result schema stay unchanged for this view-only work. A discovered calculation change requires a separate contract/version review; it cannot be hidden as animation work.

## Browser guidance checked

Use stable native browser APIs, with no animation framework:

- Use one `requestAnimationFrame` loop with timestamp-based progress. Background tabs can stop receiving frames, so frame count is not a clock. [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
- Use `visibilitychange` and `document.hidden` to freeze display playback and rebase the frame clock on return. Preserve a separate user-pause state. [MDN Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- Read `prefers-reduced-motion` and changes to that preference. Static markers, exact counters, and text must remain useful when spatial motion is disabled. [MDN reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

The `modern-web-guidance` `motion` guide was retrieved. The plan uses its transform/opacity preference, visible pause control, static reduced-motion state, and rule that disabling motion must keep the final state. These are planning decisions; no browser code changes were made in Task01. SVG compositor behavior and CSP compatibility must be measured in the target browsers rather than assumed.

## Baseline and risks

| Baseline evidence | Recorded value | M9 use |
| --- | --- | --- |
| [M8 size report](../verification/m8-bundle-sizes.json) | mjs 1,620,586 bytes; repository-v1 draft HTML 1,071,853; embedded viewer including Worker 1,041,277; CSS 6,924 | Compare the same draft fixture/build conditions before and after; the draft HTML is not an approved artifact. |
| [Approved v1 hashes](../verification/host-approved/v1-file-hashes.json), [v2 hashes](../verification/host-approved/v2-file-hashes.json) | Prompt-v1 HTML 1,073,649; repository-v1 HTML 1,071,957; repository-v2 HTML 1,072,701 bytes | Preserve all six published JSON/HTML files byte-for-byte. Use separate candidate paths for M9 validation. |
| [Engine performance](../verification/m8-performance.json), [UI performance](../verification/m8-ui-performance.json) | Recorded reference/backlog, controls, startup and 200-node measurements | Historical baselines only. Particle performance is unmeasured until Task06. |

Main risks are missing causal observations, short-run completion before playback, visual stretching mistaken for latency, timing-dependent sampling under backpressure, unbounded retained data, stale particles after Reset, and a CSP or packaging regression. [PLAN.md](PLAN.md) assigns a bounded design and acceptance checks to each risk. No major architecture change is needed for Task01.
