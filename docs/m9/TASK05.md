# M9-Task05 — Playback and accessibility

Baseline: `49d25c472feb1007916428e09d6003cfe92f716a`. The user explicitly authorized Task05 research, implementation, review, validation and local-main merge. Stop after Task05; Task06/07 and remote actions are not authorized.

## Research

- `WorkerController` delivers canonical results before the bounded completed-run visualization package, then releases its Worker. Its run/sequence guards already reject stale transport updates. Keep this contract unchanged. Final Metrics can therefore be read before replay finishes.
- `FlowTimeline` already defines the authoritative order, a pure `frameAt(P)` mapping and lifecycle waves. Task04's 143,185 / 182,238 / 169,178ms previews result from 120ms per retained lifecycle wave plus real virtual gaps. This is staging, not simulated latency. Preserve all waves, virtual timestamps, omissions, aggregate frames and package/timeline digests.
- `SvgParticleRenderer` already owns the single RAF loop, elapsed clock, pool, generation guard and play/pause/stop/reset/dispose API. Extend this owner rather than add another controller/loop. Add speed, rewind-with-data, show-final and policy entry points.
- Viewer owns calculation controls, graph replacement and Inspector/Metrics. Existing Reset Simulation discards calculation/results, unlocks draft editing and creates a new run identity. Keep that behavior; add Reset playback, which retains the completed package/results and never starts a DES run.
- Exact component/edge counts come from retained aggregate frames at their actual time+ordinal. Sampled/staged observations are separately labelled. Frame lookup and final state projection must use the same Renderer cursor at every speed and pause.

## Plan and ownership

1. Keep canonical results/Worker transport independent. `Run` recalculates; prepared `Play/Replay`, `Resume`, `Reset playback` and `Show results` never call DES. Existing Pause/Resume controls coordinate a live calculation and any prepared replay. A small pending intent in Viewer prevents autoplay when paused during calculation/handoff.
2. Extend the existing Renderer clock: integrate `deltaWallMs * speed`, using the old speed up to a speed-change instant. Support 0.5/1/2/4/8×. The unchanged 120ms logical stage takes 120/speed wall ms; virtual time still holds during staging. High speed can pass cues between frames; select the current frame directly and keep exact aggregate state, without inventing or queuing missed particles.
3. Renderer states remain empty/ready/playing/paused/stopped/completed/disposed. Add explicit pause/completion reasons. Repeated Play is idempotent. Rewind cancels callbacks, clears pool/markers/clock and retains timeline/data. Show results requires a validated package, cancels motion, clears particles, selects its exact final frame and marks replay completed. Final Metrics remain available immediately after calculation even while data is being prepared.
4. Register one visibility listener and one media-query listener per Viewer, remove them on dispose. Abort owned DOM/Canvas handlers and disable disposed graph input. Hidden pauses only playback with reason visibility; visible never auto-resumes. User Pause remains distinguishable. Resume rebases the wall clock. Initial Play/load checks current visibility too.
5. OS reduced-motion OR user Motion=Off disables spatial autoplay. Load/Play/preference change selects exact final state with no RAF/pool. Restoring motion never auto-restarts; explicit Replay is available. Reset playback can still expose a static initial cursor; Show results/Play returns to exact final state. No authoritative data changes.
6. Keep native labelled controls, visible focus, existing Minimal Light layout and current simulation progress. Add a separately labelled playback progress/time/speed display. Announce meaningful lifecycle transitions only, not every frame. Inspector whole-run tables and final Metrics remain readable without motion.
7. Unit-test injected clocks/policies, every lifecycle and stale/reentrant callback. Integrate all three approved models across speeds, pause/rewind/show-final/reduced/gaps. Three-browser offline/CSP/keyboard/axe/visibility smoke and real wall-time duration measurements. Preserve all prior reports/approved/review artifacts; generate separate Task05 review HTML. Recheck packaging and size budgets. Profile no final heap/frame targets here.

## Control and transition rules

| Control/event | Guard and effect |
| --- | --- |
| Run | Existing calculation-ready/terminal states; clear old replay, calculate with a new run identity and request autoplay |
| Play / Replay | Prepared ready/stopped/completed package; start at initial cursor when replaying, no recalculation; disabled while already playing or paused |
| Pause | Playing replay or running calculation/handoff intent; freeze clock/particles/state; pause engine only if running |
| Resume | Paused replay/calculation or pending paused handoff; manual action, visible tab; resume from same cursor |
| Reset playback | Prepared package; clear pool/presentation state and move to ready, retain final results/data |
| Reset Simulation | Existing full calculation reset; discard replay/package/results and unlock parameters |
| Show results | Prepared package and canonical result; jump only presentation to exact final frame, complete replay, clear pool |
| Stop | Cancel live calculation/handoff if any, stop prepared replay; completed canonical results remain completed |
| Speed | Display-only validated choice; continuous position, unchanged logical timeline |
| Hidden / visible | Playing → paused(visibility); visible stays paused until Resume |
| Motion reduced/off | Prepared replay → completed static final state; no auto-restart when restored |
| Replace/dispose | Invalidate old callbacks, clear owned DOM/data and remove Viewer listeners on terminal disposal |

## Acceptance and platform basis

Pass the user's Task05 criteria: controls share one lifecycle/cursor; speed/show-final/reduced/visibility preserve results and package meanings; exact final state is immediately accessible once data is ready; keyboard/native names/focus work; no stale loop/listener/DOM survives teardown. Keep 128 active/pool, 2MiB wire data, offline/CSP and single-mjs packaging.

Use timestamp deltas, not frame counts: [RAF](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame). Check current hidden state and listen for [visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event). The retrieved modern-web-guidance `motion` guide requires a keyboard-operable visible pause mechanism and final state when motion is disabled. The initial-visibility analytics guide was checked; initial performance-history classification is outside this task. Current playback safety uses visibility state plus its event, including Firefox/WebKit.

## Implementation and review

Implemented with the existing Renderer clock and Viewer controls; no new playback controller, animation loop or engine/transport changes. The [contract](../contracts/playback.md) records the implemented states/policies. [Verification](../verification/M9-TASK05.md) records 404 tests per Node runtime, 87 functional browser cases, 12 actual duration cases, preserved hashes, review fixes, the native headless visibility limit and remaining Task06 profiling. Stop after local-main delivery.
