# Bounded SVG particle rendering

M9-Task03–05 consume [visualization-v1](visualization-v1.md). It does not change that contract, DES scheduling, canonical Metrics, model hashing or approval. The source package remains separate from presentation state.

## Responsibilities and integration

| Owner | Responsibility |
| --- | --- |
| Viewer | Consume the existing `WorkerController` fourth callback. Check `ready.data.modelHash` against the current draft; clear replay before a new run, Reset Simulation, model replacement or disposal; Reset playback retains the same data. |
| `FlowTimeline` | Select retained edge/lifecycle cues, resolve identities, plan bounded presentation waves and expose a deterministic virtual cursor at a presentation time. No DOM or engine execution. |
| `GraphView` | Own the existing SVG and its geometry registry. Keep legacy connection IDs; add the contract's qualified visualization key. One cubic definition supplies both SVG `d` and `pointAt(t)`. |
| `SvgParticleRenderer` | Own the overlay, reusable SVG paths and one requestAnimationFrame loop. Update transforms, hide/reuse completed sprites, cancel callbacks and remove owned DOM on teardown. |

Files: [timeline](../../packages/viewer/src/flow-timeline.ts), [renderer](../../packages/viewer/src/particle-renderer.ts), [Canvas](../../packages/viewer/src/graph.ts), [Viewer](../../packages/viewer/src/app.ts).

## Event projection

| Source observation | Edge cue |
| --- | --- |
| Request `entered` with an edge | Forward sync request attempt |
| Request `completed` / `rejected` with an edge | Reverse sync response / failed return |
| Publish `attempt` | Forward publisher → broker attempt |
| Publish `acknowledged` / `rejected` | Reverse acknowledgement / failed return |
| Message `dequeued` | Forward broker → consumer async delivery |

Keys are `step:<callingFlow>:<step>`, `route:<balancer>:<targetFlow>`, and `subscription:<subscription>`. Check source/destination and sync/async kind against the Canvas edge. The request's destination flow can differ from the edge's calling flow. No branch is selected from graph topology alone.

Other events do not generate edge particles. Task04 stages retained ingress, processing, waiting, publish/message and HTTP/E2E terminal observations as static component text/symbols. The same timeline owns their ordering. X also appears in explicit rejection/failure text. These node cues are labelled sampled observations, not aggregate occupancy.

A selected root with `omittedEvents > 0` is aggregate-only in Task03. The package does not locate its first gap, so the renderer conservatively omits its whole per-request path. Missing/mismatched geometry similarly omits that root while other roots remain usable. No missing route or completion is invented. Runtime geometry faults mute the affected root and leave calculation results usable.

`sourceOmittedEvents` counts all omitted source event kinds. `gappedCues`, `invalidCues` and `capOmissions` count omitted retained movement cues. `missingEdges` is a diagnostic subset of `invalidCues`; do not add it twice. None of these is a request failure, cancellation or unfinished-work counter.

## Virtual and presentation time

Virtual `timeUs` and authoritative `ordinal` are unchanged. The edge-only plan keeps the Task03 first-moving-event origin. The Viewer renderer uses lifecycle mode (`FlowTimeline` fourth argument `true`): every retained observation for a gap-free, valid root is staged, including non-moving events. Its first lifecycle observation is P=0; its real virtual time is shown, not reset to zero.

For each virtual timestamp T, process observations/cues in their existing ordinal order. Assign a wave number `max(previous wave, previous wave for this root + 1)`. Thus moves for one root are sequential; different roots can share a wave with stable ordinal order. Each wave lasts **120 presentation milliseconds**. Between timestamp groups, presentation advances by the actual virtual-time difference divided by 1,000 (1×). Virtual time is held during a wave. After the last wave, finish the remaining interval to the package final virtual time.

In symbols, a group's first presentation time is the previous group's end plus `(T-current − T-previous)/1000`; consecutive waves add 120ms. This is visual staging of instantaneous edge observations. It does not estimate transport time or add a network delay to the model. For the single 2+3+5ms fixed fixture, canonical HTTP latency is 10ms while the edge-only plan takes 488 presentation milliseconds. The Viewer lifecycle plan is longer because it stages the intervening observations too. Neither duration is a calculation latency.

`frameAt(P)` returns the active wave/progress, staged `observations`, and virtual cursor. During a wave, the cursor ordinal stays before that wave's first observation. After staging, it can advance through known source/frame stamps. Task04 uses the last retained aggregate frame whose time AND ordinal are at or before the cursor. It holds those exact values with their saved time; it never interpolates or computes counts from dots. `ReplayView` labels final Metrics separately, discloses missing frames/details/edge updates, and provides a bounded whole-run retained-event Inspector. `GraphView.replay` uses those saved counts and sampled/staged event symbols; processing, component FIFO, child-blocked slots, broker reservations and in-flight copies stay distinct.

Cubic parameter t is linear over each 120ms cue, reversed for returns. It lies on the exact visible SVG curve, but does not promise constant arc-length speed. Screen distance/speed is not latency, throughput or bandwidth.

## Bounds and lifecycle

- Effective active limit is the minimum of renderer configuration, package particle policy and the hard maximum **128**. The sampled-root limit is separate.
- Admit a wave in authoritative order. When full, omit the excess cue and the affected root's later cues; do not create an unbounded delayed queue or show a reverse path whose earlier display was capped.
- The renderer lazily creates at most 128 SVG path sprites. Hidden pool entries are reused; Reset/dispose removes them. One loop schedules at most one pending RAF callback. There are no particle timers.
- The timeline has at most 8,192 source-derived movement records; its stamp lookup has at most 8,192 events + 256 frames + one final stamp. Extra presentation objects and DOM are not part of the 2MiB wire-byte measure; actual heap/frame work remains Task06 verification.
- Reset/load/dispose invalidate a generation token, so a queued old callback cannot revive old DOM. Detached overlays stop and clear themselves on the next frame.

`GraphView.particles` exposes the renderer for later tasks:

| API | Meaning |
| --- | --- |
| `load(data, autoplay)` | Clear old replay, prepare the validated package, optionally start |
| `play()` | Start/resume presentation; restart at zero after completion/Stop |
| `pause()` | Cancel RAF and freeze the current display position |
| `stop()` | Cancel RAF, hide particles and rewind display time; retain the plan for an explicit restart |
| `reset()` | Clear the plan, clock, faults and particle DOM (full simulation reset/new data) |
| `rewind()` | Clear presentation/pool/markers, retain the same timeline/data and return to ready |
| `showResults()` | Clear RAF/pool and select the exact final frame; complete replay without DES work |
| `setSpeed / setMotionOff / policyChanged / visibilityChanged` | Apply view-only clock/policies; see the playback contract |
| `dispose()` | Terminal cleanup and overlay removal; later load/play are no-ops |
| `status` | State, current presentation/virtual frame, active/pooled counts, coverage through the timeline, geometry faults and reduced-motion guard |

The existing Stop button stops the preview even after calculation completion. Task05 integrates Play/Replay, Pause/Resume, Reset playback, Show results and Speed with this same renderer. OS reduced motion or the Motion=Off option selects the exact static final state with no RAF/pool; CSS still defaults to static and opts into visibility only for `no-preference`. Final Metrics and Inspector remain present. Restoring motion never auto-restarts. See the [playback contract](playback.md).

Task05 implements playback/accessibility and visibility policy: hidden freezes the last visible cursor; returning stays paused until manual Resume, with no catch-up burst. Exact frame-driven component/broker/edge counters and static lifecycle cues are implemented in Task04. Final heap/frame profiling remains Task06. No continuous simulation, seek/Time Travel or comparison UI is implemented.

## Task04 state integration

`replayState(data, cursor)` is pure. Its `aggregate` references an existing frame, its `basis` is saved/final/unavailable, and its `observed` map contains the last retained or staged event per component. Missing samples never create terminal events. A staged event is shown with its own time/ordinal while the aggregate cursor remains before that wave. `edgeCountersComplete` prevents partial per-edge updates being labelled exact. Final Metrics and global counts include all work.

`ReplayView.setData/update/clear` owns text and native Inspector controls/tables, with no per-event live region. The root table has at most 64 retained rows; gap and absent-terminal warnings do not infer outcomes. `GraphView.connectedEdges` supplies existing edge IDs for Inspector selection. `GraphView.clearReplay` removes observation/edge state on reset/replacement. Task05 connects these same APIs to playback and static motion-off policy. An unstarted/rewound Renderer has a zero cursor with no staged observation, then Play uses the unchanged FlowTimeline origin. Missing initial aggregate frames are labelled unavailable, not fabricated.
