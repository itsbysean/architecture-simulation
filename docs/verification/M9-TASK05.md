# M9-Task05 verification

Date: 2026-11-12. Baseline: `49d25c472feb1007916428e09d6003cfe92f716a`. Branch: `feat/m9-task05-playback-accessibility`. [Research/plan](../m9/TASK05.md), [playback contract](../contracts/playback.md), [machine evidence](m9-task05-checks.json).

## Result and scope

**PASS — Task05 playback/accessibility lifecycle implemented and verified.** Task04 was already in main and was not reimplemented or remerged. This stage stops before Task06/07. Final MVP acceptance/Release is still pending those stages. No DES, Worker/transport/collector, FlowTimeline, canonical result, model hash, approval or publication contract changed.

## Files and decisions

| Files | Change |
| --- | --- |
| `particle-renderer.ts` | Extend the existing single clock/RAF with speed, reasons, rewind, show-final and motion/visibility policies; retain the 128 active/pool cap |
| `app.ts` | Reuse Pause/Resume; add native Play/Replay, Reset playback, Show results, labelled speed/motion controls and distinct playback progress/status; own two policy listeners and pending handoff intent |
| `graph.ts`, `dom.ts`, `replay-view.ts`, `style.css` | Abort owned DOM/Canvas handlers and clear old presentation markers on disposal; preserve light layout/focus and static reduced-motion CSS |
| New unit/integration/browser/duration tests and updated fake-frame helper | Inject now/hidden, verify lifecycle/order/cleanup and three-model canonical equality; measure real wall playback |
| Generated assets and local Skill mjs | Rebuild trusted offline assets without dependencies or packaging changes |
| HANDOVER, README, PROGRESS, M9 plan/contracts and new stage evidence | Current status, clock/controls and next-stage integration points |

Prepared Play/Replay and Reset playback reuse the exact same package/timeline. Reset Simulation retains its prior full-calculation reset/edit-unlock behavior. Final Metrics/export become ready as soon as computation ends. Show results is enabled after the validated replay package arrives; it clears RAF/particles, selects exact final component/edge counters and completes playback, without a DES cancel/recalculation.

Pause freezes clock, particles and the same component/edge projection. A pending Pause during package transfer is honoured before autoplay. Speed settles the old-speed interval first, then applies 0.5/1/2/4/8× to the presentation clock only. Logical waves, virtual timestamps, event order, aggregate frames and coverage are unchanged. High speed can pass cues between frames; no event is removed or delayed into an unbounded animation queue.

OS reduced motion OR Motion=Off selects static final state with no RAF/pool. Restoring motion requires explicit Replay. Hidden pauses the last visible frame with a distinct visibility reason; foreground never auto-resumes. Resume rebases the wall clock. Native controls have labels/focus and keyboard behavior; only lifecycle text is live. Inspector and final Metrics remain readable without movement.

Review fixed disposal leaving old presentation labels, strengthened reentrant/stale-callback guards, made pending handoff pause intent visible immediately, and aborted owned DOM/Canvas handlers so disposed input cannot change state. The related regression cases pass. No unresolved Task05 correctness defect or DES/approval redesign was found.

## Validation

| Check | Result |
| --- | --- |
| Node 24.22.1 / 26.13.0 full unit+integration | PASS — 339 unit + 65 integration = 404 on each runtime |
| New playback unit/integration | PASS — 17 unit, 4 integration; all speeds, frozen positions/state, ordering, deterministic rewind, show-final equality, policies, fallback, stale/reentrant callbacks and one RAF |
| Chromium/Firefox/WebKit functional E2E | PASS — 87 cases; zero failure/skip/flaky cases, including 18 new playback cases |
| Actual wall playback | PASS — 12 Chromium cases, all three models at 1/2/4/8×; same final exported canonical results |
| Keyboard/axe, pending handoff, repeated disposal | PASS — accessible names/focus, user/visibility pause reasons, two policy listeners removed, DOM/Canvas handlers aborted, Worker URLs released, disposed input/old callbacks inert |
| Offline/CSP, Metrics/Inspector, pool cap | PASS — all relevant original checks retained; zero external requests/application console errors in offline model cases |
| Typecheck, lint/generated freshness, build | PASS |
| Local Skill packaging/reproducibility/official install | PASS — two byte-identical clean builds; copied/linked isolated offline CLI |
| Canonical and display invariants | PASS — all three calculation/result/package/timeline hashes equal Task04/M8 and Node24/26; repository v2 remains 180 success / 19 rejection / zero final unfinished and broker queued/in-flight |
| Historical evidence and approved outputs | PASS — all 132 pre-change protected files unchanged, including six approved JSON/HTML SHA-256 values and previous M8/M9 review/acceptance records |

## Duration measurements

All three models configure 1,000ms arrivals. Computed virtual range below includes actual work completed during drain; it is distinct from configured allowances and from latency. The logical presentation duration matches Task04 exactly: 1,185 / 1,498 / 1,391 waves × 120ms plus 985 / 2,478 / 2,258ms virtual gaps.

| Model | Computed virtual range end (ms) | Logical presentation (s) | Actual wall 1× (s) | 2× (s) | 4× (s) | 8× (s) |
| --- | --- | --- | --- | --- | --- | --- |
| prompt-v1 | 997.500 | 143.185 | 143.200 | 71.609 | 35.811 | 17.910 |
| repository-v1 | 2488.000 | 182.238 | 182.242 | 91.136 | 45.569 | 22.783 |
| repository-v2 | 2263.000 | 169.178 | 169.192 | 84.602 | 42.312 | 21.159 |

Show-results handler: **0.200–0.800ms**; handler plus two RAF observation frames: **18.600–34.200ms**. This measures synchronous state application and a two-frame observation delay, not a GPU paint guarantee or request latency. All 12 reduced-motion checks completed with no spatial particles and the same final counters/results. Logical 120ms stages take 120/speed wall ms; virtual time still holds during each stage.

Method: one real wall run per model/speed, Chromium headless, 12 concurrent duration workers, real RAF/performance timestamps, fresh file:// offline HTML and no fake clock/warmup. Final measured HTML hashes match the review HTML. Host/browser details and raw rows are in [environment](../../artifacts/m9-task05/environment.json), [duration records](../../artifacts/m9-task05/durations/) and machine evidence. This is functional timing verification, not Task06 performance acceptance.

Reproduce the long measurement with `PSIM_MEASURE_PLAYBACK=1 pnpm exec playwright test tests/e2e/playback-duration.spec.ts --project=chromium --workers=12`. Normal `pnpm exec playwright test` runs the functional suite without skipped measurement cases.

## Visibility limits

Actual headless tab switching was attempted in Chromium, Firefox and WebKit; all reported visible. Those three policy tests therefore explicitly overrode visibilityState and dispatched visibilitychange. They verify the real Viewer listener, paused clock/DOM/state, reason and manual resume behavior. Fake-clock tests additionally inject long hidden gaps and delayed events. **OS-level minimize/background scheduling was not verified** and remains a manual validation limit for Task06; no native-tab result is claimed.

Sparse aggregate frames retain their saved as-of timestamp/ordinal. Gapped roots remain aggregate-only for continuous movement. Last sampled/staged node symbols can describe earlier observations; they are labelled history, while final aggregate occupancy/metrics are exact. No omitted terminal is invented. Actual Main/Worker heap, frame p95 and long-run coverage are still unverified and are Task06 work.

## Size and review artifacts

Same archived repository-v1 draft: HTML **1,118,189 → 1,129,010 bytes** (+10,821; about 0.97%). Local mjs **1,670,232 → 1,681,075 bytes** (+10,843; about 0.65%). Both stay below 5MiB; before-build SHA-256 was reproduced from baseline assets. Exact candidate hashes are in machine evidence. Published HTML was not overwritten.

Separate standalone candidates: [natural-language v1](../../artifacts/m9-task05/review/prompt-v1/simulation.html), [repository v1](../../artifacts/m9-task05/review/repository-v1/simulation.html), [repository v2](../../artifacts/m9-task05/review/repository-v2/simulation.html). Actual Chromium captures: [playback controls and immediate Metrics](../../artifacts/m9-task05/review/playback-controls.png), [repository v2 Canvas](../../artifacts/m9-task05/review/repository-v2/chromium.png).

## Task06 integration and delivery boundary

Use existing `ParticleEnvironment.request/cancel/create/now/hidden/motionAllowed` to measure renderer work and pending callbacks; `ParticleStatus` exposes frame/timeline, speed, reasons, pendingFrame and active/pool counts. `GraphView.particles` and the exact ReplayState projection are unchanged integration points. Profile actual Main/Worker heap, retained buffers across 20 reset/replay cycles, p95 frame work, input/READY budgets, high-load coverage and all package size breakdowns in Task06. No final tuning or Task06/07 execution occurred here.

Merge Task05 into local main only, then pause pending the next approval. No remote push, deployment, new model publication or public Release was performed.
