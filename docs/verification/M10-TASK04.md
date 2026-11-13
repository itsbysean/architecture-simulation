# M10-Task04 — Inspector, Playback & Results Design

Date: 2026-11-13 (Pacific/Auckland). Baseline: `810c1253ba387999036b7f9916be43c5887e675e`, clean local main. Branch: `feat/m10-task04-inspector-results`. Scope: Task04 only. Task05, M9-Task07, M11, remote push, deployment and public Release are excluded.

## Result

Kind-specific Inspector summaries and history, one contextual playback button, Results KPI hierarchy and detailed navigation are implemented. Current saved state, sampled observations and final calculation data remain distinct. Engine, Worker, canonical results, visualization/timeline semantics and approved publications are preserved. Final integrated product acceptance remains on hold.

Evidence: [research and plan](../m10/TASK04.md), [independent review and closure](../../artifacts/m10-task04/review.md), [machine audit](m10-task04-checks.json), [browser performance](../../artifacts/m10-task04/browser-metrics.json), [actual offline scenes](../../artifacts/m10-task04/visual-browser.json). The exact merged commit ID, UTC delivery time and worktree state are in the [post-merge receipt](../../artifacts/m10-task04/delivery.json). That local receipt is written after commit to avoid a self-referencing commit hash.

## Research and implementation

Research inspected the existing Viewer, GraphView, ResultsView, ReplayView, forms, WorkerController, FlowTimeline, SvgParticleRenderer, state projection, contracts and Task01–03 design/evidence. A separate read-only research pass inventoried every Results field, denominator and available history. Existing ownership is retained: the Viewer owns one draft/controller/graph/Inspector/Results instance; the existing Renderer owns the single presentation clock. There is no new playback controller, event system, simulation calculation or runtime dependency.

| File | Responsibility |
| --- | --- |
| `packages/viewer/src/inspector-view.ts` | Selected component/edge overview; existing node state projection, actual capacity, exact as-of counters, static history and explicitly final replica/partition details |
| `chart-view.ts` | Lightweight SVG steps/real sample markers, actual virtual-time x positions, gaps, labelled series/units, table and one cursor line |
| `metric-ui.ts` | Null-aware formatting, metric groups, disclosures and lazy 200-row table pagination |
| `playback-presentation.ts` | Pure contextual action/label projection onto existing calculation/preparation/renderer states |
| `results-view.ts` | Canonical final/partial KPI, HTTP/E2E boundary and active detail section; existing fields and heuristic limits retained |
| `app.ts`, `workspace.ts` | Reparent existing controls/forms; compact toolbar, selected edge owner, dirty-form guards, disclosure focus and Results header access |
| `graph.ts` | Minimal stale-configuration fix: replace the immutable presentation model reference after valid edits; no node bounds, curve, camera or particle path change |
| `style.css`, generated assets and local Skill mjs | Existing Studio tokens, compact hierarchy, current offline shipping runtime and reproducible source-free distribution |
| Focused unit/browser tests, helpers and `scripts/m10-task04-*` | Functional, offline, visual, performance, resource and preservation checks |

The Graph fix was necessary because applying a valid draft replaces the model object, while GraphView retained the old capacity reference. Both Inspector and Node now display the edited actual denominator. The old source hash is kept in the baseline and the precise exception/diff is included in the audit. This is a presentation reference refresh, not a contract or Engine change.

## Inspector data and hierarchy

The shared kind icon/name stays above a compact overview. Primary current count/meter and saved state time+ordinal appear first. Configuration, detailed exact counters/sampled events, and evidence/assumptions are native disclosures. The same configuration form and existing validation/Apply/Discard workflow remain; replay updates do not replace form DOM.

| Selection | Overview and supported details |
| --- | --- |
| REST API / Processor / database and other slot resources | Held slots/configured capacity; local processing, downstream-blocked occupancy and waiting separately; cumulative success/failure/rejection labelled “so far” |
| Queue / Event Stream / Pub/Sub | Current queued/reserved copies/configured capacity; separate in-flight, cumulative rejects/accepted/completed/failed and reject-new policy; actual retained broker history |
| Consumer | Actual replicas×concurrency; held/local/blocked; final integrated per-replica table in its own disclosure; no invented exact current replica history |
| Kafka simplified | Configured partitions and actual total capacity; final static ownership/table; no replication, commit, rebalance or delivery guarantee claim |
| Load Balancer | Actual routing state and target count; no invented processing capacity or percentage |
| Edge | Actual source/destination, flow/delivery semantics and ID; saved entered/completed/failed/rejected counters; explicit partial-edge qualification; last retained transition separately labelled sampled/staged |

Queue full is current saturation, not permanent failure. In the actual repository-v2 scene, saved backlog100/100 at900ms has seven rejected publishes so far; the virtual cursor is902ms. After Show results: backlog0/100, in-flight0 and cumulative rejected19. Final Results remain180 succeeded/19 failed throughout replay. Failed edge counts include rejection; rejected is a subset and is not added twice. Unknown/zero capacity has no misleading ratio. Missing detailed frames show unavailable. Slot occupancy is not CPU utilization.

Canvas, Explorer, component selector, connected-edge selector and Inspector use the existing selection owner and dirty guard. Incoming edge configuration resolves to its actual source. Escape changes header/selection without discarding pending input. Discard/Reset keeps the selected edge projection. Component/edge boundaries never run DES.

## Toolbar and playback

Run stays primary. One persistent native button displays Play, Pause calculation, Resume calculation, Pause/Resume pending replay, Pause/Resume playback or Replay from the existing state. It invokes the existing guarded handlers and preserves focus when its label changes. Calculation Stop remains distinct from playback Pause. The default4×,0.5–8× speeds,120ms display stages, virtual-time holds, Show results, hidden-tab pause/manual resume and motion precedence are unchanged.

Replay reuses the ready package; Results changes do not send RUN. Show results ends presentation safely and shows the already computed final state. Final Metrics can be inspected while particles are paused or preparing. Presentation duration is never labelled request latency. Virtual current time, calculated range, saved-frame time and speed remain visible in the existing Canvas/status/details UI.

Export and More are native disclosures, not composite ARIA menus. Tab/Shift+Tab, Enter/Space, Escape and outside click are supported. Escape restores the invoker. Outside close restores it only when focus would otherwise remain hidden; a clicked external target keeps focus. The Results section disclosure selects a native button, restores summary focus and opens above/below with viewport clamps, including the narrow layout.

## Results, charts and feature preservation

Six primary cards show Offered, Succeeded, Failed, Unfinished, Failure rate and successful p95. Secondary p50/arrival throughput and detailed latency/drain metrics remain reachable by internal scroll/disclosure. Final/partial calculation and unfinished/cutoff text remain visible. HTTP/Root E2E switching reads the same canonical result without recalculation. Model title/version come from Viewer context; seed/hash/computed range come from the result.

| Existing feature/data | Current location and preserved meaning |
| --- | --- |
| Run, Stop, Play/Pause/Resume/Replay, speed, Show results | Compact top toolbar/contextual action; Stop/reset/motion in More |
| Reset playback/simulation, Restore Original | More; existing invalidation, validation and confirmation boundaries |
| Import/export model and export result | Export disclosure plus Results export shortcut; exact existing JSON contracts |
| Workloads, displayed flow, simulation parameters | Existing left navigation/controls; unchanged computation and approval demotion |
| Component configuration, validation, Apply/Discard | Inspector Configuration (source configuration for an edge); original form owner |
| Model versions/hashes, sources/limitations, assumptions/provenance | Existing left Model/Assumptions and Inspector Sources and assumptions |
| Exact aggregate counters, sampled events, sampling gaps | Inspector overview plus Detailed counters and sampled events; no sample-derived totals |
| HTTP/E2E outcome, failed latency, unfinished ratio and interval throughput | Results completion radios → Overview and latency/throughput/failed-sample disclosures |
| Time series, component final occupancy, Queue/Kafka backlog, partitions | Results section selector → Time series, Components, Brokers & partitions |
| Consumer replica occupancy / message-copy outcomes / signals | Their Results sections; final integrated occupancy and copy/root boundaries retained |
| Canvas selection, pan/zoom/Fit, panel collapse/resize, responsive drawers | Existing Workspace/Graph lifecycle and geometry retained |

Failure rate divides by all offered, including unfinished roots. Null latency is “No samples”; zero is valid. Throughput uses supplied per-second rates and recorded arrival/drain intervals; drain is not a steady-state rate. Final component/replica occupancy is time-integrated held-slot occupancy, including child waits. Existing signals are only occupancy≥85%, capacity rejection and terminal backlog; they do not establish a cause or prescribe replicas.

Charts use actual unequal saved timestamps. Horizontal holds and null gaps are explicit; real sample markers are capped256 per series and all saved samples remain in the path/table. Canonical component snapshots provide active/queued history; per-broker history uses retained exact visualization frames plus final. There is no fabricated per-partition/replica history or interpolation. Solid/dashed/dotted labels, units, grid, SVG accessible title/caption and paged values remain available without color or motion. Whole calculated-run curves can contain points later than the current replay cursor, which is stated visibly. Only the cursor line changes during replay; chart paths/tables rebuild only when selection/result/detail changes. No chart RAF, seek or animation is added.

## Verification

| Check | Result / evidence |
| --- | --- |
| Unit and integration, Node24.22.1 /26.13.0 |427 passed on each; contextual action mapping, unequal timestamps/gaps/history sources plus existing canonical/timeline/capacity/playback suites — [24](../../artifacts/m10-task04/unit-node24.log), [26](../../artifacts/m10-task04/unit-node26.log) |
| Lint/generated freshness, typechecks, build |PASS — [lint](../../artifacts/m10-task04/lint.log), [types](../../artifacts/m10-task04/typecheck.log), [build](../../artifacts/m10-task04/build.log) |
| Chromium 158 / Firefox 159 / WebKit27.2 |165 browser cases pass, no test skipped — [full log](../../artifacts/m10-task04/browser-e2e.log). Includes24 new Task04 cases; the Firefox all-kinds full axe subcheck remains explicitly excluded below. |
| Three approved models |Exact canonical result and visualization hashes match historical M9 records in all 3 engines; calculation hash/core contracts remain unchanged |
| Repository v2 |199 offered; HTTP/E2E180 success,19 failure,0 unfinished; successful HTTP p50/p95=3/3ms and E2E=688/1273ms; final backlog/in-flight0 |
| Outcome diagnostic fixtures |HTTP1 success vs E2E1 failure; separate overflow/remainder fixture3 offered,2 failed,1 unfinished, no successful latency samples; all 3 browsers — [scenes](../../artifacts/m10-task04/visual-browser.json) |
| Offline/rendering/accessibility regression |18 normal standalone model/browser cases +2 frozen actual replay scenes; actual model data, all detailed sections, reduced motion, no external requests; Canvas/Inspector selection, form edits, menus, keyboard, focus and narrow drawers |
| Existing presentation budgets |One application RAF,128 active/pool,2MiB package and5MiB shipping HTML/mjs; paused Inspector/cursor stable;20 camera/panel/section cycles then complete structural cleanup |
| ResizeObserver |Fresh development-mode viewport/panel cycles:0 page/window warnings in all 3 engines; observer callback makes0 direct Workspace style changes — [final probe](../../artifacts/m10-task04/resize-final.json), [complete final server log](../../artifacts/m10-task04/development-server.log) |
| Skill distribution |Two clean local builds are byte-identical; installed/source-free offline CLI/browser cases pass — [verification](../../artifacts/m10-task04/skill.log). No remote publication. |
| Integrity |Six approved SHA-256 values, historical files, reference, core/Worker/flow/particle/geometry contracts unchanged; one disclosed presentation-reference fix in Graph — [audit](m10-task04-checks.json) |

Independent review reported seven actionable UI/reference/focus/selection issues. All were corrected and checked closed in source and Chromium. Final three-browser tests include the fixes. [Review](../../artifacts/m10-task04/review.md).

## Performance and size

Serial file-only measurements:1280×720,4×, three approved models plus 200-node/500-edge fixture per engine, two-second active Time series plus Inspector history. 20 camera cycles, 20 panel cycles and 20 section cycles follow. This extends the Task03 rendering/input smoke with charts; it is not the full Task06 heap/soak matrix.

<!-- PERFORMANCE -->
| Browser | Max READY ms | Worst callback p95 ms | Worst interval p95 ms | Max panel input +2RAF ms | Dense DOM before/after 20 cycles |
| --- | ---: | ---: | ---: | ---: | --- |
| chromium | 210 | 3.10 | 16.80 | 34.1 | 10109 → 10109 |
| firefox | 313 | 5.00 | 17.54 | 35.0 | 10109 → 10109 |
| webkit | 265 | 4.00 | 18.00 | 44.0 | 10109 → 10109 |

| Dense fixture | READY ms, Task03 → Task04 | Callback p95 ms, Task03 → Task04 |
| --- | ---: | ---: |
| chromium | 213 → 210 | 3.00 → 3.10 |
| firefox | 307 → 313 | 5.00 → 5.00 |
| webkit | 264 → 265 | 4.00 → 4.00 |
<!-- /PERFORMANCE -->

All 12 runs pass READY≤2s, callback p95≤8ms, interval p95≤33.4ms and panel input+2RAF≤250ms. Repeated cycles return to the same DOM count with frozen paused cursor and same Inspector node. Final disposal leaves 0 RAF, 0 owned observers, 0 particles, 0 drawer and 0 chart SVG. Dense DOM is lower than Task03 because only the active Results section is built. The different detail content makes DOM counts a structural comparison, not a retained-heap measurement.

<!-- SIZES -->
| Same input / artifact | Task03 bytes | Task04 bytes | Delta |
| --- | ---: | ---: | ---: |
| Archived repo-v1 comparison HTML | 1,171,646 | 1,196,243 | +24,597 |
| Local Skill mjs | 1,723,886 | 1,748,622 | +24,736 |
| Viewer including embedded Worker | 1,129,044 | 1,147,991 | +18,947 |
| CSS | 18,950 | 24,600 | +5,650 |
| Decoded Worker | 523,805 | 523,805 | +0 |

HTML +2.10%; local Skill +1.43%. Decoded Worker SHA-256: `940eadc6738714f3e9457e5311d68c87e2a371a2ff2ef905189e5c627151a94a` (identical). Of 312 baseline files, 311 remain byte-identical and Graph has the single audited configuration-reference exception; 210 inherited historical rows and 6/6 approved outputs are unchanged.
<!-- /SIZES -->

Normal review files embed exact current shipping JS/CSS and unchanged source model bytes. Official design photograph/screenshots/probes are not embedded in production HTML. Strict hash CSP, no connect, inline trusted assets and Blob Worker remain. No dependency or lockfile change.

## Review files and visual comparison

Shipping-runtime standalone copies: [prompt-v1](../../artifacts/m10-task04/review/prompt-v1.html), [repository-v1](../../artifacts/m10-task04/review/repository-v1.html), [repository-v2](../../artifacts/m10-task04/review/repository-v2.html), [all kinds/Kafka](../../artifacts/m10-task04/review/all-kinds.html), [HTTP/E2E failure](../../artifacts/m10-task04/review/http-e2e-failure.html), [overflow and unfinished work](../../artifacts/m10-task04/review/overflow-unfinished.html). [Manifest](../../artifacts/m10-task04/review/manifest.json). These are review copies, not newly approved publications.

Actual browser captures: [Queue saturation/Studio](../../artifacts/m10-task04/screenshots/chromium-queue-saturation-inspector.png), [drained Queue](../../artifacts/m10-task04/screenshots/chromium-queue-drained-inspector.png), [Consumer](../../artifacts/m10-task04/screenshots/chromium-consumer-inspector.png), [Kafka](../../artifacts/m10-task04/screenshots/chromium-kafka-inspector.png), [edge](../../artifacts/m10-task04/screenshots/chromium-edge-inspector.png), [playing toolbar](../../artifacts/m10-task04/screenshots/chromium-playing-toolbar.png), [paused](../../artifacts/m10-task04/screenshots/chromium-paused.png), [HTTP](../../artifacts/m10-task04/screenshots/chromium-http-results.png), [E2E](../../artifacts/m10-task04/screenshots/chromium-root-e2e-results.png), [component chart](../../artifacts/m10-task04/screenshots/chromium-component-chart.png), [broker chart](../../artifacts/m10-task04/screenshots/chromium-broker-chart.png), [reference viewport](../../artifacts/m10-task04/screenshots/chromium-studio-1280.png), [narrow Inspector](../../artifacts/m10-task04/screenshots/chromium-narrow-inspector.png). Firefox equivalents are in the same folder. WebKit functional/offline checks run; its screenshot helper remains excluded under strict CSP rather than weakening policy.

Compared with the [official reference](../m10/reference/psim-studio-viewer.jpg): same canvas-first Studio regions and neutral/blue token system, retained Task03 icon/card/curve system, compact primary Run/contextual toolbar, kind-specific count-first Inspector, actual Queue history and prominent Results counts. Full names/technical counters/forms/evidence use progressive disclosure and independent scroll. The reference's layout/data/guarantees are not hardcoded. Actual four-node level layout is preserved; Fit after a viewport change remains explicit. The new chart's stepped saved history is intentional and does not claim continuous measurement.

## Known limits and next gate

- Firefox 159 full post-interaction all-kinds axe audit remains **unverified**, as recorded in unchanged Task03 evidence. Task04 does not rerun the known crashing subcheck or call it passed. Full Chromium/WebKit all-kinds checks and standard Firefox functional/keyboard/accessibility smoke pass. Final whole-Viewer accessibility, screen-reader assessment and isolation of the Firefox tool crash remain Task05; no screen-reader user session is claimed.
- Saved history is sparse and held at its actual frame time/ordinal. Per-replica current history, local/blocked history split and Kafka delivery guarantees are unavailable. Future-to-cursor full-run chart points are labelled. Final canonical Metrics remain usable without animation or detailed visualization.
- Primary counts fit the default desktop Results viewport; other KPI/details remain internally scrollable as panel width/height shrinks. Long names keep bounded Canvas cards and full Inspector labels. Native section controls are buttons/disclosures, not ARIA tab/menu composites.
- The development build retains Vite's generic >500kB chunk advisory for the embedded runtime. The measured shipping HTML/mjs budgets pass; no external chunk or network dependency is added.
- New checks cover frame/input and structural DOM/observer/RAF cleanup. Separate retained Main/Worker heap, long soak, final responsive/visual/accessibility/performance acceptance and full reference comparison are **M10-Task05**, not executed here.
- **Stop and pause after local-main Task04 delivery.** Task05, M9-Task07 and M11 require later authorization. No remote push, deployment or public Release.
