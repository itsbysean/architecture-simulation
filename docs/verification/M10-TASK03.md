# M10-Task03 — Architecture Node & Edge Design

Date: 2026-11-13 (Pacific/Auckland). Baseline: `d1ef61a0f8c95dff7938e1aff66ef29185d7c4fe`. Branch: `feat/m10-task03-architecture-canvas`. Scope: Task03 and the authorized Task02 ResizeObserver correction only. Task04+, M9-Task07, remote push, deployment and Release are excluded.

## Result

Architecture cards, shared curves, direct/keyboard edge selection and view-only camera controls are implemented. Simulation, Worker, authoritative package and playback contracts are preserved. The reproduced ResizeObserver delivery warning is corrected. Final product acceptance remains deferred. Firefox's full automated all-kinds post-interaction axe audit remains a tool limitation, described below; do not read the passing functional suite as full accessibility certification.

Evidence: [research/plan](../m10/TASK03.md), [independent review](../../artifacts/m10-task03/review.md), [machine checks](m10-task03-checks.json), [browser measurements](../../artifacts/m10-task03/browser-metrics.json), [additional model/screenshots verification](../../artifacts/m10-task03/visual-browser.json). Final merged commit ID and worktree status are in the [post-merge delivery receipt](../../artifacts/m10-task03/delivery.json), written after the report is committed.

## ResizeObserver investigation

The unchanged development Viewer reproduced `ResizeObserver loop completed with undelivered notifications` in all three engines. Three desktop→compact→narrow→desktop cycles generated six window warnings per engine. Callback instrumentation showed pane width changes wrapping observed Canvas/header content, followed by minimum-height and Results-size changes inside the same delivery. This was a finite resize feedback sequence, not an Engine or renderer loop. [Before](../../artifacts/m10-task03/resize-before.json).

`StudioWorkspace` now schedules one coalesced, cancellable zero-delay task outside observer delivery and skips equal custom-property writes. Direct user actions remain synchronous. Dispose cancels the pending task. No new RAF, polling timer, observer architecture or error suppression. The same pre-graph correction run and final runtime run have zero page/window warnings in Chromium, Firefox and WebKit: [initial correction](../../artifacts/m10-task03/resize-fixed.json), [final](../../artifacts/m10-task03/resize-final.json). Tests wait for actual settled geometry across same-mode viewport changes; size requirements are unchanged. Final development-server shutdown log contains only the18 pre-fix warnings at16:02, with no later resize warning: [server log](../../artifacts/m10-task03/development-server.log).

## Implementation and responsibilities

| Files | Responsibility |
| --- | --- |
| `packages/viewer/src/node-presentation.ts` | Pure kind labels, real configured capacity, exact saved state, held-slot/backlog fill, unavailable state, bounded word-based name wrapping |
| `graph-geometry.ts` | Fixed card bounds, shared cubic/rounded-detour path and particle `pointAt`, parallel fan, curve bounds and Fit scale |
| `graph.ts` | One SVG card/edge tree, shared icon reuse, changed-value updates, selection, scroll camera/capture/zoom/Fit and existing particle renderer ownership |
| `app.ts`, `replay-view.ts` | Existing Viewer dirty guard, Explorer/Inspector synchronization, explicit edge selection across data preparation, shared Inspector icon and visible saved-frame time |
| `workspace.ts`, `style.css` | Minimal observer correction, approved card/token/camera styling and compact Canvas controls; existing Studio shell retained |
| Unit/browser tests and `scripts/m10-task03-*` | Geometry/state/selection/resize regressions, separate review HTML/probes, browser screenshots, performance and preservation audit |
| Generated builder assets and local Skill mjs | Same offline template/CSP, current Viewer, reproducible source-free local distribution |

The SVG card shell contains the interactive header/surface and its static metric body. This keeps the button name stable while its description exposes exact state. Only the interactive node uses `data-component-id`; its shell uses `data-card-id`. Cards/ports/edges are built once per model, not per frame. No framework, font/icon CDN or runtime asset request was added. Existing ResultsView, forms, WorkerController, FlowTimeline and SvgParticleRenderer remain their owners.

## Icons, card state and capacity

All twelve actual component kinds reuse the same trusted inline SVG paths in Explorer, card and Inspector. REST API is HTTP Service; Generic Service is Processor; Mail provider remains External Service. Only `event-stream` with `config.preset=kafka-simplified` is labelled Kafka simplified. No delivery guarantee, replica/offset history or new kind is inferred.

Cards use 216×136 logical units, 12px radius, 32px icon tile, 24px glyph, 15px name, 12px kind/status and 13px metric. Names wrap to two bounded lines; long tokens clip/ellipsize while full names remain in accessible labels, tooltips and Inspector. Default camera is readable100%; Fit is an explicit overview, which can be below25% for dense graphs.

| Kind | Primary count / denominator |
| --- | --- |
| HTTP, Processor, Consumer | Held slots / replicas×concurrency; local processing, child-blocked and waiting remain separate; Consumer replica count shown |
| DB, NoSQL, Cache, Object Storage, External Service | Held slots / actual concurrency; component waiting; cumulative failures labelled separately |
| Queue | Saved queued/reserved copies / capacity; in-flight separate; rejected publishes labelled “so far” |
| Event Stream / Kafka | Backlog / partitions×capacityPerPartition; partition count; total capacity can mask a full individual partition |
| Pub/Sub | Copy backlog / configured subscription lanes×capacityPerSubscription; individual-lane limitation retained |
| Load Balancer | Active routing / no invented slot-capacity percentage; actual target-flow count |

Fill is occupancy/backlog, never CPU utilization. Unknown/zero capacity has no ratio bar. Missing detailed frames show unavailable, not fabricated zero. Full held slots are not failure. Current Queue saturation clears after drain while cumulative rejection remains. Last sampled observations stay separate from exact counters; a past failure no longer permanently paints a component as currently failed. Saved-frame time/ordinal remains in the description and Inspector, and the Canvas displays saved/final state time separately from the current virtual cursor. Live canonical snapshots expose only their actual held/waiting counts; local/blocked and per-broker details are not invented.

## Geometry, particles and camera

Stable ID-sorted levels are retained with 304px column pitch and184px row pitch. Supplied positions remain bounded and honored; overlap is disclosed, not silently repaired. Curves use actual216×136 card ports. Forward connections use cubics; backward/obstructed connections use rounded detours. Parallel ports stay within the card; control-point fans keep more than six parallel paths distinct. Routing is deterministic and best effort, not an optimal obstacle router for arbitrary supplied overlaps.

One geometry object supplies the visible `d` and particle `pointAt`; the transparent14px hit stroke has the same path. Solid edges remain synchronous calls/publish acknowledgements; subscription delivery remains dashed async. Forward request/publish/delivery and reverse response/ack retain the existing events, IDs, ordering, direction and virtual timestamps. A compact edge `× N total` is saved cumulative failure, not current health. Inspector retains exact counts and partial-counter qualifications.

FlowTimeline's120ms presentation stages and virtual-time holds are unchanged. Movement duration is display time, not network or processing latency. Speed/Pause/Resume/Reset/Show results, sampling/gaps, exact aggregate fallback and128 active/pool caps remain. Camera actions change SVG dimensions and its scroll position; all layers scale together without rebuilding geometry, timeline or DES.

Blank-space primary-pointer drag pans, with capture/cancel/lostcapture/dispose cleanup. Nodes do not move. Ordinary wheel scrolls; Alt+wheel zooms around the pointer; Ctrl/Meta browser zoom is untouched. Native zoom in/out, readable100%, Fit and existing directional pan buttons give keyboard alternatives. Manual zoom stays25–200%; Fit may produce a smaller accurately labelled overview. Fit includes node and curve-control bounds and current available viewport. Explorer reveals an offscreen selection once, without animation or a replay reset. Roving node and edge navigation, Enter/Space and edge arrows/Home/End remain usable. No new animation clock or resize observer is added by GraphView.

## Selection and independent review

Five independently reported issues were fixed and checked closed: async response wording, duplicate >6-parallel routes, stale selection text after Escape/import, no pre-Run keyboard edge entry, and lost pre-Run edge selection during data preparation. Canvas, Explorer and Inspector now use the existing Viewer guard; pending component edits cannot change selection. Model replacement clears old selection, particles and captured handlers. The reviewer confirmed the final minimal card-ID/camera/resize changes stay in Task03 scope. [Review and closure](../../artifacts/m10-task03/review.md).

## Verification

| Check | Result / evidence |
| --- | --- |
| Unit and integration, Node24.22.1 /26.13.0 | 424 each; exact capacity/state, sparse/unavailable/zero cases, names, ports, parallel/detour bounds, existing canonical/model/display/timeline and playback regressions — [24](../../artifacts/m10-task03/unit-node24.log), [26](../../artifacts/m10-task03/unit-node26.log) |
| Lint/generated freshness, typechecks, build | PASS — [lint](../../artifacts/m10-task03/lint.log), [types](../../artifacts/m10-task03/typecheck.log), [build](../../artifacts/m10-task03/build.log) |
| Chromium / Firefox / WebKit full suite | 141 functional/integration browser cases; no test skipped — [log](../../artifacts/m10-task03/browser-e2e.log); full all-kinds Firefox axe audit excluded as a recorded tool limit, not counted as verified |
| Three approved models | Exact canonical result/model/display/timeline regressions preserved; browser result/display hashes match historical M9 records |
| Repository v2 | HTTP and Root E2E180 succeeded,19 failed/rejected; final queued/in-flight/unfinished0; saturation frame and later drain use actual data |
| Additional offline models | Three browsers × prompt-v1/repository-v1/v2/all-kinds Kafka/branch/long-name200-node fixture; selection, Fit, keyboard, reduced motion and no external request — [24 cases including frozen scenes](../../artifacts/m10-task03/visual-browser.json) |
| Particle/geometry/lifecycle | Actual curves/forward and reverse semantics, pause pose, pan/zoom and resize;128 active/pool; one RAF; reset/replacement/dispose; existing Worker and playback tests preserved |
| Immutable files | Six approved JSON/HTML SHA-256, baseline protected files and inherited historical rows match; no M8/M9/M10-Task01/02 evidence overwritten — [manifest](m10-task03-checks.json) |
| Skill | Two clean builds byte-identical; copied source-free offline install/CLI/browser cases retained — [verify](../../artifacts/m10-task03/skill.log) |

## Performance and size

Serial file-only measurements use the same1280×720, default4×, two-second sample method as Task02: approved three models plus the200-node/500-edge fixture in each engine. They add20 camera cycles and20 panel cycles, then check paused cursor/DOM stability and complete disposal. No other browser verification runs concurrently with the final measurement. Application RAF excludes finite test-only observation frames. This is a rendering/input regression smoke, not a fresh full Task06 heap/soak matrix.

<!-- PERFORMANCE -->
| Browser | Max READY ms | Worst callback p95 ms | Worst interval p95 ms | Max panel input +2RAF ms | Dense DOM before/after |
| --- | ---: | ---: | ---: | ---: | --- |
| chromium | 213 | 3.00 | 16.80 | 34.3 | 7614 → 12730; 12730 after20 cycles |
| firefox | 307 | 5.00 | 18.66 | 38.0 | 7614 → 12730; 12730 after20 cycles |
| webkit | 264 | 4.00 | 19.00 | 49.0 | 7614 → 12730; 12730 after20 cycles |
<!-- /PERFORMANCE -->

Dense fixture comparison with Task02 (same smoke method):

| Browser | READY ms, Task02 → Task03 | Callback p95 ms, Task02 → Task03 |
| --- | ---: | ---: |
| chromium | 98 → 213 | 2.80 → 3.00 |
| firefox | 222 → 307 | 4.00 → 5.00 |
| webkit | 173 → 264 | 5.00 → 4.00 |

All12 runs pass READY≤2s, callback p95≤8ms, interval p95≤33.4ms, panel input+2RAF≤250ms, ≤128 active/pool, package≤2MiB, one pending application RAF. Camera cycles retain the same graph/result/display hashes. After disposal:0 pending RAF,0 owned observers,0 particle DOM,0 drawer. Dense card DOM grows versus Task02 because cards now include glyphs, metrics and accessible descriptions; repeated cycles must remain stable. Separate Main/Worker retained heap, long soak and final integrated performance remain M10-Task05, using the unchanged Task06 budgets.

<!-- SIZES -->
| Same input / artifact | Task02 bytes | Task03 bytes | Delta |
| --- | ---: | ---: | ---: |
| Archived repo-v1 comparison HTML | 1,154,595 | 1,171,646 | +17,051 (1.48%) |
| Local Skill mjs | 1,706,744 | 1,723,886 | +17,142 (1.00%) |
| Viewer including embedded Worker | 1,114,648 | 1,129,044 | +14,396 |
| CSS | 16,295 | 18,950 | +2,655 |
| Decoded Worker | 523,805 | 523,805 | 0 |

Worker SHA-256: `940eadc6738714f3e9457e5311d68c87e2a371a2ff2ef905189e5c627151a94a`. Protected baseline251 files plus210 inherited historical rows pass; approved outputs6/6 unchanged.
<!-- /SIZES -->

Decoded Worker bytes/hash must be identical to Task02. All new normal review HTML and local mjs stay below5,242,880 bytes; package remains below2,097,152 canonical UTF-8 bytes (not heap). Official reference and screenshots are not embedded. Strict hash CSP, no connect, Blob Worker and offline execution remain.

## Review HTML and actual screenshots

Normal shipping runtime: [natural-language v1](../../artifacts/m10-task03/review/prompt-v1.html), [repository v1](../../artifacts/m10-task03/review/repository-v1.html), [repository v2](../../artifacts/m10-task03/review/repository-v2.html), [all kinds/Kafka](../../artifacts/m10-task03/review/all-kinds.html), [branching](../../artifacts/m10-task03/review/branching.html), [long names/200 nodes](../../artifacts/m10-task03/review/long-dense.html). [Manifest](../../artifacts/m10-task03/review/manifest.json) verifies current JS/CSS and exact embedded model bytes. Files are review copies, not newly approved publications.

Actual screenshots: [1280×720 reference viewport](../../artifacts/m10-task03/screenshots/chromium-default-1280.png), [three-model repository Canvas](../../artifacts/m10-task03/screenshots/chromium-repository-v2.png), [Queue saturation](../../artifacts/m10-task03/screenshots/chromium-queue-saturation.png), [selected edge](../../artifacts/m10-task03/screenshots/chromium-selected-edge.png), [curved particle and branch](../../artifacts/m10-task03/screenshots/chromium-curved-particle-branching.png), [all kinds](../../artifacts/m10-task03/screenshots/chromium-all-kinds.png), [dense](../../artifacts/m10-task03/screenshots/chromium-long-dense.png), [expanded Canvas](../../artifacts/m10-task03/screenshots/chromium-expanded-canvas.png). Firefox equivalents are in the same directory. Frozen scenes use a separately labelled probe to stop at an actual authoritative timeline cursor; they do not synthesize requests or add a production seek feature. Their result/display hashes remain unchanged. WebKit functional/offline cases run; its screenshot helper is excluded under strict CSP rather than weakening policy.

Compared with the [official reference](../m10/reference/psim-studio-viewer.jpg): same Studio regions, neutral surface/grid, blue selection, kind glyph/tile accents, rounded cards, explicit occupancy/state and directed curves. Normal linear models retain their existing level ordering, so four nodes may require pan or a Fit overview; the photograph's specific positions are not hardcoded. Branching shows a curved branch and long-name bounded card. Default100% and explicit Fit preserve readable inspection. Toolbar contextual consolidation and final Inspector/Results visual hierarchy remain Task04, so this is not a full reference-design acceptance.

## Known limits and next gate

- Firefox159 full post-interaction axe scan on the all-kinds SVG crashes the page. Exact cause is not established; it was not reliably isolated to contrast or shadow. No runtime error handler hides it. Keep [negative diagnostic](../../artifacts/m10-task03/firefox-axe-fit.log). Full Chromium/WebKit all-kinds axe and standard Firefox accessibility smoke pass; native keyboard/selection and computed text≥4.5:1/icon≥3:1 checks run in all engines. Complete Firefox all-kinds automated audit remains unverified and should be isolated in Task05. No screen-reader user session is claimed.
- Dense Fit is an overview; use100% and Explorer for readable local inspection. Supplied overlapping positions and dense crossings remain best-effort, with list/Inspector access.
- Sparse state is held at its actual as-of frame. Sampled observations do not provide complete current per-partition/replica history. Final Metrics stay independent.
- New measurements cover functional frame/input and structural cleanup. Full retained-heap/soak and integrated visual/accessibility/performance acceptance remain Task05.
- **Task04 next, not executed:** component-specific Inspector hierarchy/charts, contextual playback control and Results KPI/navigation refinement. Task05 and M9-Task07 require later approval. Stop after local-main delivery and pause; no remote operation or Release.
