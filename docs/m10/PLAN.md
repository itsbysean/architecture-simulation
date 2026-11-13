# M10 — Viewer Design & UX Refinement

Date: 2026-11-13. Baseline: `18bdc68c32ee061ce0780e135fd9a9b300a0a32d`. Design contract: [DESIGN.md](DESIGN.md). Official reference: [original image](reference/psim-studio-viewer.jpg), [provenance](reference/README.md). M1–M8 and M9-Task01–06 technical work is complete. **M9-Task07 is deferred.** Product acceptance and Release are on hold.

## Authorization and execution

This execution authorizes **Task01 only**, including Research, Design Specification, Planning, Independent Review, Verification and local-main merge. Task02–05 require later approval. No remote push, deployment, public Release, Engine feature, approval workflow or publication change is authorized. After Task01 report, pause the goal. Do not treat this plan as permission to execute its later tasks.

Dependency chain: Task01 → Task02 → Task03 → Task04 → Task05 → separately authorized final product acceptance (M9-Task07 scheduling to be decided by the user). M10 does not erase or rerun historical M9 acceptance records. Each implementation stage uses a feature branch, targeted review/tests and local-main delivery within its explicit approval.

## Task01 — Studio design system and UX specification

- **Scope:** inspect current runtime/contracts/M9 evidence; preserve exact reference; define implementable workspace, tokens/icons, state/data semantics, complete feature mapping and later tasks; optional static design preview.
- **Implementation:** documents/design assets only. Current HANDOVER/README/PROGRESS link the M10 gate; historical reports remain immutable. The static preview has no DES, fake results, active particles or working simulation controls.
- **Acceptance:** all 14 user deliverable/acceptance groups trace to design/plan/evidence; every existing feature has a placement; sample values/unsupported delivery guarantees are excluded; runtime and six outputs unchanged; independent review findings resolved; links/assets/prototype verified.
- **Tests:** byte/hash manifest against baseline, six output hashes, local links, all twelve icons/tokens, contrast, static preview offline/CSP/layout screenshots and accessibility checks. Report prototype checks separately from runtime E2E. Do not claim production Studio or final MVP acceptance.

## Task02 — Studio Workspace Layout

**Depends on:** approved Task01 specification and baseline/current-main reconciliation.

**Scope / implementation**

1. Move the existing Viewer-owned sections into a viewport Grid shell: toolbar, left pane, central Canvas, right Inspector, central Results. Keep ResultsView, GraphView, forms, controller and renderer instances/data flow.
2. Apply the token foundation, panel surfaces, system typography and layout geometry. Add collapse/resize, keyboard separators and independent pane scroll. Keep responsive fallback functional from this stage.
3. Place every existing control in a reachable temporary/final destination using DESIGN §9. A More disclosure may retain current controls before contextual consolidation in Task04. Do not remove actions while work is split between stages.
4. Preserve listeners, dirty forms, focus on collapse and current draft/run lock semantics. Panel changes do not reconstruct graphs or restart calculation/playback.

**Excluded:** production card/edge routing redesign and new camera gestures (Task03); component charts/contextual action consolidation/final Results styling (Task04). No Engine/Worker or contract change.

**Acceptance criteria**

- At 1280×720 and 1440×900, Canvas is the largest single pane, Inspector is right, Results is below Canvas only, and the document does not become a long dashboard.
- Default sizes and clamped resize ranges match DESIGN §3. Every pane can collapse/reopen; content remains reachable with 200% text and 320px reflow.
- All existing functionality remains discoverable; no form draft/result/selection is lost on resize/collapse/navigation. Current approval and import/export guards remain.
- Focus/keyboard resize/collapse work; no hidden focusable content, duplicate IDs/listeners or additional RAF. Clean dispose/replacement.

**Test strategy**

- Unit: clamp math, view-state defaults, separator arrows/Shift/Home/End/Enter, collapsed focus restoration and dirty-form guard.
- Integration: existing forms and Worker actions after pane moves; schema errors, edit→UNREVIEWED, Reset/Restore/Import/export exact bytes; repeated collapse during playback.
- Browser Chromium/Firefox/WebKit: pane bounds/scroll, keyboard sequence, small/short viewports, selected-node Inspector access, file-only offline/CSP; screenshots at the fixed viewports below.
- Regression: existing canonical/model hashes, six outputs and historical records unchanged; build/size delta; targeted existing Viewer/playback tests.

## Task03 — Architecture Node & Edge Design

**Depends on:** Task02 shell and approved Task01 icon/card/camera contract.

**Scope / implementation**

1. Add local reusable inline SVG icons for all twelve actual kinds. Use the same icon map in Explorer, card and Inspector.
2. Replace presentation card dimensions with 216×136 logical bounds and kind-specific primary state/occupancy. Adapt stable existing levels/gaps; honor supplied positions. Keep active/processing/blocked/waiting distinct.
3. Extend the existing geometry function for ports, curves, deterministic parallel/detour routing and arrow clearance. Geometry registry remains the single source for edge drawing and particle `pointAt`.
4. Add one view-only camera, drag pan, zoom and Fit; keep keyboard pan/zoom and roving node navigation. Explorer reveals selection once on activation. Add direct edge selection and keep connected-edge list alternative.
5. Keep the existing renderer/lifecycle/package/timeline and display caps. No decorative motion, new network latency or sample reconstruction.

**Acceptance criteria**

- Correct card kind/icon/metric/units for all twelve kinds and Kafka preset; no unsupported capacity/delivery/replica history.
- At start/middle/end of every retained transition, particle lies on the visible curve, including reverse ack/response and pan/zoom/resize.
- Existing approved topology/edge IDs and event ordering remain; missing geometry/gapped roots still fall back safely. No new connections.
- Node/edge selection synchronizes Inspector/Explorer; full names accessible; keyboard equivalents and dirty-form guards remain.
- Linear, branched, mixed, long-label and 200-node/500-edge cases are usable; no manual model-position editing. Fit overview and readable 100% return work.
- ≤128 active and pooled particles; one RAF; zero stale DOM/callbacks after replacement/reset/dispose.

**Test strategy**

- Unit: twelve-kind maps; primary state denominators; card bounds/ports/curve equality; deterministic geometry and parallel-edge offsets; camera inverse mapping/clamps/Fit; supplied-position overlap fallback.
- Integration: prompt v1, repository v1/v2 plus Kafka/PubSub/cache/LB fixtures; unchanged canonical results, calculation hashes and timeline/display digests; renderer enabled/off; pool/cap/gap cleanup tests.
- Three browsers: pan/select/zoom/Fit, keyboard/edge list, current saved-state labels, visible particle path at known cursor; stable screenshots with frozen replay and non-animated reference states; offline/CSP and size checks.

## Task04 — Inspector, Playback & Results

**Depends on:** Task03 geometry/selection and Task02 shell. Reuse approved M9 playback contract.

**Scope / implementation**

1. Bind one contextual playback button to existing calculation/preparation/renderer states; preserve every original Stop/Reset/Restore/Import/export action and disabled guard. Primary Run stays separate from Replay.
2. Build component/edge Inspector hierarchy over existing exact projection and canonical final data. Add compact charts only from available saved frames, with accessible tables and explicit temporal coverage/as-of stamps. Omit charts where data is absent.
3. Present final Results KPI hierarchy and HTTP/Root E2E scope; organize all existing detailed tables/columns, message copies, time series and Signals. Preserve 200-row time-series pagination and null/cutoff semantics.
4. Complete navigation/disclosures, sources/assumptions/model details, full names and form Apply/Discard routing. Avoid duplicate result DOM and per-frame screen-reader announcements.

**Acceptance criteria**

- Every row of DESIGN §9 is reachable, has an explicit test and retains its existing behavior. No implicit approvals, unsupported form editing or result aggregation change.
- Computation and replay have accurate independent states; Pause/Resume/preparation intent, Show results, Stop, Reset playback vs simulation and Replay work as before. Visibility/motion policies unchanged.
- Saved occupancy/as-of and final Metrics are clearly separate. Cumulative rejects/failures never masquerade as current backlog/health. Edge partial counts and global-only fallback disclosed.
- Chart values/times exactly match retained data; no future-to-cursor claim, interpolated missing data, fabricated history or hardcoded reference values.
- HTTP, Root E2E, message copies, failure/rejection and unfinished remain distinct. Repository v2 remains 180 successes, 19 failures/rejections, final backlog/in-flight/unfinished 0.
- Keyboard names/focus and reduced motion remain usable; no new listeners/RAF/history growth from charts.

**Test strategy**

- Unit: contextual action/state table, current/final/sampled labels, kind-specific metric selection, chart source/gap/null handling and exact row mapping.
- Integration: every feature mapping row; export equality; speed/pause/reset/replay/Show results/motion-off final state; preparing/unavailable/cancelled/limited/no-arrival states; dirty forms across all selection/navigation routes.
- Three-browser offline: full playback controls and accessibility, chart table values, Results scope/tab navigation, collapsed Inspector/Results reopening, representative screenshots. Preserve all existing M8/M9 fixtures and immutable outputs.

## Task05 — UX Integration & Regression

**Depends on:** Task04 complete; Task06 performance harness/baselines retained.

**Scope / implementation**

1. Integrate the entire workspace and resolve in-scope layout/accessibility/compatibility defects. No broad runtime redesign, contract change or Engine feature.
2. Run full functional, visual and measured performance regression. Compare real new Studio screens to the official image; do not use the static prototype as proof of working particles/results.
3. Generate new three-model review HTML, source-free Skill and screenshots in separate paths. Keep approved outputs/history immutable; do not declare final MVP acceptance under this task.

**Acceptance criteria**

- All DESIGN sections and feature-mapping rows have PASS evidence or explicit unresolved limits; no removed/inaccessible function.
- Reference comparison passes the regional/typographic checklist below; any visual deviation includes reason and impact. No long desktop dashboard.
- Chromium/Firefox/WebKit pass keyboard, reflow, reduced motion, playback lifecycle, Inspector/Results and offline/CSP cases. Native visibility and unavailable APIs retain honest platform scope.
- Canonical results, model hashes, visualization/timeline semantics, 128 active/pool limits, one RAF, 2MiB package and 5MiB HTML/mjs remain.
- Measured performance meets fixed budgets below under comparable conditions; report absolute values, baseline/delta and methodology. No relaxation to pass the design.
- Reproducible Skill build and isolated offline installation/run/build pass. Historical reports and six outputs match SHA-256.
- Record remaining work and product-acceptance gate; no remote delivery or public Release.

## Shared visual regression protocol

Use official reference at **1280×720**, plus 1440×900 desktop, 1024×768 compact, 768×1024, 390×844 and 320px narrow/reflow checks. Add 200% text and actual browser zoom/reflow. System font rendering differs by OS: use the recorded host and browser for repeatable baselines; do not promise identical photograph pixels.

Capture: empty/ready; playing frozen at a known virtual time+ordinal with exact frame as-of; paused; final; selected API/Queue/Consumer/DB/Kafka and edge; full-capacity/rejection; missing detailed frames; long name; 200-node graph; collapsed/resized panels; reduced/forced colors. Use actual fixture events/results. Keep reference-style static illustrations and actual simulation captures explicitly separate.

| Visual gate | Acceptance / evidence |
| --- | --- |
| Region hierarchy | Toolbar ≤72px at default text; expanded left 192–304px/right 264–384px; Results 144–360px; Canvas largest pane at desktop defaults; measured bounding boxes |
| Reference composition | Same five regions, central bottom Results, light dotted Canvas, kind icon/card grouping, clear curved directed edges, compact primary-action hierarchy; side-by-side screenshot plus review notes |
| Density | 12px minimum metadata and 14px body at defaults; node name 15px; readable 100% return; no clipped controls/names without accessible full form |
| State/data truth | Current saved state, final results, sampled observations and unavailable/partial data labelled; no delivery guarantee or fake chart |
| Contrast/focus | Normal text ≥4.5:1; meaningful UI/graphics/focus ≥3:1; verify rendered surfaces and actual selected/hover/disabled states |
| Functionality | Every mapping row exercised; screenshots supplement interaction tests, never substitute for them |

Initial deterministic screenshot baselines are review artifacts. Use masks only for documented host-dependent text/timing, never to hide missing panels/state/errors. Subsequent screenshot thresholds: ≤0.5% changed pixels in fixed static screenshots as a review trigger, not an automatic UX pass; manually inspect all structural differences against the official image. No production snapshot is blessed solely because the test generated it.

## Shared performance regression protocol

Source of truth: [Task06 fixed budgets](../m9/TASK06.md), [reproduction](../m9/TASK06-REPRODUCE.md), [measurements/limits](../verification/M9-TASK06.md). Reuse their exact model fixtures and environment/method. Measure frame callback and rendering intervals separately; no forced GC during frame timing. Add collapsed/expanded Inspector, active chart/table, pan/zoom and resize interaction phases without a new animation loop.

| Measure | Task06 observed baseline | Retained acceptance |
| --- | --- | --- |
| Same-input repo-v1 comparison HTML | 1,130,442 bytes | ≤5,242,880; record before/after bytes/% and component breakdown |
| Single Skill mjs | 1,682,507 bytes | ≤5,242,880; deterministic rebuild |
| Viewer / decoded Worker / CSS | 1,098,655 / 523,805 / 8,135 bytes | Record deltas; no unnecessary Worker/Engine change |
| Visualization package | Near-limit fixture 1,742,952 bytes | Hard 2,097,152 canonical UTF-8 bytes, not heap |
| Engine reference on | 280.147ms median; max RSS +34.094MiB | ≤10s and +256MiB; existing overhead rule and event budget |
| Worst callback p95 / RAF interval p95 | Chromium 4.2/16.8ms; Firefox 1.0/18.4; WebKit 2.0/19.0 | ≤8ms / ≤33.4ms nominal 60Hz |
| Input + two RAF / READY | maxima 48.8 / 346.224ms | ≤250ms / ≤2s; not GPU paint guarantee |
| Handoff / validation / load | maxima 2967.4 / 56 / 9ms | ≤4.5s / ≤250ms / ≤250ms; hard timeout 5s |
| Actual V8 used heap + backing storage | Additional Main 1.601MiB / Worker 1.837MiB | ≤16MiB per thread above matched visualization-off control |
| Retention | 2 warmups + 20 measured cycles, largest median growth 445,884 bytes / slope 26.34KiB | Last-five vs first-five median ≤1MiB; slope ≤64KiB/cycle; stable native DOM/listeners; no retained disposed Viewer/Worker/Blob URLs |
| Renderer burst | 128 active/pool, callback p95 1.2ms | 128 active/pool, one RAF, cleanup zero; renderer-only fixture is not DES oracle |

Run three repeats/model/speed (1×/4×/8×) for frames, serial fresh-process Engine comparisons, and separate actual Main/Worker heap profiling. Record startup, selection, Pause/Stop/Show results and new panel/camera interaction timings. Use long spike, high backlog, 200 nodes/500 edges, 2,100-edge wire pressure, Kafka P<C/P=C/P>C/hot partition and 128-particle burst. Preserve display sampling/coverage and exact global counters under omitted data.

Approved-model full-wall Task06 baselines (seconds, not request latency): prompt 143.190/71.604/35.805/17.909, repository-v1 182.251/91.122/45.572/22.795, repository-v2 169.192/84.597/42.307/21.166 at 1×/2×/4×/8×. No duration optimization is part of M10. Show results maximum handler+two RAF 29.4ms; motion-off/reduced mode static final state and zero particles.

Native Chromium background/minimize/manual resume is measured. Native Firefox/WebKit OS transitions, their unavailable per-isolate heap APIs and long-task/frame observers remain NOT RUN unless alternate evidence is obtained. Do not relabel them PASS from headless injected visibility or Chromium profiling. These limitations remain visible to the deferred final acceptance gate.

## Delivery evidence for every later stage

Record source/base/feature/final commit IDs, actual commands, pass/fail/not-run, browser/host versions, fixture hashes, six approved SHA-256 values, historical evidence manifest, size deltas, new review HTML/screenshots and worktree state. Tests that update old evidence must write to new M10 paths. Resolve review findings before local-main merge; report material limitations. Stop at the authorized task boundary and wait for the next approval.
