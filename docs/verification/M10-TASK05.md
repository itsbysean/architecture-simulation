# M10-Task05 — UX Integration & Regression

**Final M10 verdict: PASS WITH LIMITATIONS.** Baseline: `e6c069adac3cbd8edb4da401d300f60a0d4b4a05`, initially clean local main. Branch: `verify/m10-task05-ux-regression`. Task05 only is authorized. M9-Task07, M11, remote push, Git tags, deployment and public Release are excluded.

## Acceptance boundary

The final comparable-host matrix passes every unchanged fixed gate. The earlier loaded-host failures remain FAIL and are preserved separately. No threshold, event, model, timeout or UI runtime was changed for the retry. M10-Task05 technical verification is complete within the stated coverage. The limitations below remain visible to the separately deferred M9-Task07; this is not final product acceptance or public Release.

Evidence: [research and fixed plan](../m10/TASK05.md), [findings](../../artifacts/m10-task05/DEFECTS.md), [independent review](../../artifacts/m10-task05/independent-review.md), [machine checks](m10-task05-checks.json), [environment](../../artifacts/m10-task05/environment.json). Historical M8/M9/M10 reports keep their original stage context and hashes.

## Scope and implementation

The final Studio retains its existing Viewer, WorkerController, GraphView, FlowTimeline, SvgParticleRenderer, exact state projection, forms, Inspector and Results owners. No new clock, component, framework, model/result/visualization schema, approval or publication behavior was added.

| Change | Reason / behavior |
| --- | --- |
| `packages/viewer/src/app.ts` zoom span → native `output` | A roleless span had an unsupported accessible name. Native Canvas zoom output exposes the existing value/name without changing camera or playback. |
| `packages/viewer/src/graph.ts` bounded name/ARIA text and tspan spaces | Truncated visible names, ellipsis and concatenated lines could fail WCAG Label in Name. Accessible names now contain the literal visible label and retain the full model name where the card cannot show it. Bounds, layout, paths, ports, state and particles are unchanged. |
| Browser integration tests and keyboard helper | Real sequential Tab/Shift+Tab, native typeahead, Mac WebKit Option+Tab, portable ControlOrMeta+A; no mouse or focus() replacement for the keyboard journey. |
| Short finite playback test | Observe transient Pause/Resume at0.5×; verify4× while paused; no product/default speed or numerical-budget change. The original≈604ms default4× replay could finish naturally before a loaded-host assertion. |
| New `scripts/m10-task05-*`, docs and separate review files | Reuse fixed M9 Engine/frame/heap/native methods and Task04 scenes; route all writers to Task05. Source-free Skill assets refresh only for the two accessibility fixes. |

The malicious-label test exercises title, component labels, assumption text/impact, source statement and limitations through Canvas, new Inspector/evidence/chart paths, offline export and full axe. Strings remain text; no inserted image/script/frame or HTTP/WS request is allowed. No unsupported description/configuration field is invented.

## Complete journeys and existing features

| Journey / function | Final placement / evidence |
| --- | --- |
| First open, title/version/review, initial Canvas/Inspector/Results | Normal standalone HTML; primary Run, explicit unavailable saved state and no result before calculation; final screenshots and UX scans |
| Explorer, Node, Edge and Inspector synchronization | Existing guarded selection; roving nodes/edges, full names, kind icons, selected state; graph-design, studio-details and keyboard integration suites |
| Pan, zoom, Fit and panel resizing/collapse | Existing view-only geometry/camera/Workspace; keyboard separators and native controls; graph-design/workspace suites and recorded region bounds |
| Traffic/workload/displayed flow, duration/drain/seed/budgets | Left navigation; original validated form and all-workloads semantics; viewer/workspace suites |
| Processing, concurrency, Queue capacity and other actual kind settings | Inspector Configuration; Apply/Discard, validation focus, draft approval demotion and result invalidation retained |
| Run, progress, Stop, new Run and reset | Existing Worker/run/sequence guards; cancellation, partial/limit result and stale callback tests; failed timing rows remain explicit |
| Play/Pause/Resume/Replay, Reset playback, Show results,0.5–8×, default4× | Contextual toolbar, speed and More; same Renderer clock/package/order; no extra RUN on replay or Results changes |
| Reduced motion/Motion Off and visibility | OS preference takes priority; exact static final state; real Chromium native visibility probe and disclosed headless/native platform limits |
| HTTP / Root E2E / failed / unfinished / throughput / latency | Final Results scope/Overview/details; canonical values and denominators retained; no results recomputation |
| Time series, occupancy, Queue/Kafka, replica outcomes, copies and signals | Native Results sections, chart/table disclosures; exact final integrated vs saved current vs sampled observations stay separate |
| Sources, limitations, assumptions, provenance and hashes/versions | Existing left Model/Assumptions plus Inspector evidence and Run details; metadata remains reachable |
| Import/export architecture, export results, Restore Original | Existing Export/More and Results shortcut; exact original/canonical bytes, invalid import, reset/replacement and dirty guard tests |
| Repeated use / disposal | No stale Node/edge/chart/particle/result; actual GC, native Worker/Blob inventory and structural lifecycle tests |

Every production form/control remains in its existing owner. UI state does not enter the model, calculation hash or approval. Current saved time+ordinal is distinct from the virtual cursor. Full-run charts can contain future-to-cursor points and say so. Sparse states hold their actual timestamp; absent samples are not idle/zero. HTTP completion includes publish acknowledgement; Root E2E waits for asynchronous descendants. Failed edge counts include rejection; rejected is a subset, not another failure to add.

## Firefox accessibility investigation

The historical full all-kinds post-interaction crash was first not reproduced by abbreviated scripts:12 standalone and4 dev audits returned zero violations. The full assertion sequence was later reproduced in both Playwright Test and a direct library script. Default, full-rule legacy/direct, trace on/off, one worker, next RAF, layout flush and100ms delay did not establish a safe workaround. Firefox159 reports native content-process signal11. The exact cause is unresolved.

Keep [consolidated diagnostic](../../artifacts/m10-task05/axe-investigation/runner/REPORT.md) and all original negative evidence. Earlier raw audits have15 nodes; “12 nodes” prose was corrected to twelve kinds. No card was omitted. No SVG/rule/DOM exclusion or CSP relaxation is used to manufacture a pass.

The exact post-interaction full Firefox subcheck remains **PARTIAL**. Its native selection/keyboard and rendered contrast checks run. Other full Firefox all-kinds/Inspector/Results audits run in stable states. Automated zero violations are not complete coverage: SVG contrast, clipping and symbol/name checks can remain incomplete/manual. No screen-reader user session is claimed.

## Responsive, visual and accessibility evidence

[UX browser evidence](../../artifacts/m10-task05/ux-browser.json) has27 passing rows across Chromium158, Firefox159 and WebKit27.2. It covers normal first open, Queue Inspector/Results chart, modal Inspector at1024/768/390/320px,200% text and forced colors.21 viewport measurements cover1920×1200,1440×900,1280×720,1024×768,768×1024,390×844 and320×720. At1280×720 each engine measures toolbar60px, central Canvas744×448 and Results744×176 with no document overflow. Small/reflow layouts preserve access with the approved flow/drawer fallback.

Native headless browser zoom shortcuts did not change width or DPR: **NOT RUN**, not a browser-zoom pass.200% text/reflow and narrow layout are tested separately. A supplementary native Chrome157 HTTP development-Viewer check reached200% with width1296→648 and DPR2→4, no horizontal document overflow, and working Run/Show results/Inspector/Escape. It restored100%, preserved999 final roots and closed the drawer. See [native zoom record](../../artifacts/m10-task05/native-zoom.json). CUA policy blocks file URLs; no policy workaround was used. Pinned Firefox/WebKit native zoom, native zoom combined with offline file execution, and a screen-reader session remain NOT RUN.

The [26 normal/frozen scene cases](../../artifacts/m10-task05/visual-browser.json) use actual model results and produce64 saved images. Chromium/Firefox captures include ready/default, three approved models, Queue saturation/drain, Consumer/Kafka/edge Inspector, playing/paused/completed, HTTP/E2E, charts,200-node graph, collapsed panels and narrow view. WebKit functional/offline cases run; its screenshot helper remains excluded under strict CSP. Frozen scenes use only an explicitly test-only probe and unchanged authoritative time/ordinal/data hashes; no production seek exists.

[Raw no-mask visual comparison](../../artifacts/m10-task05/visual-diff.json): the identical1440×900 Queue scene differs by0 pixels from Task04 in both Chromium and Firefox. This confirms no unintended visible redesign from the semantic fixes; it is not an automatic UX acceptance. Manual comparison to the [official reference](../m10/reference/psim-studio-viewer.jpg) confirms the same five Studio regions, light grid, kind icons/cards, directed curves, clear Run/contextual toolbar, count-first Inspector and Results hierarchy. The actual linear topology, values and guarantees are not replaced by the photograph's examples. Readable100%/Explorer and explicit Fit remain available; dense Fit is an overview.

## Environment and performance method

[Environment](../../artifacts/m10-task05/environment.json): Apple M4,10 logical CPUs,24GiB, Darwin27.2, Node24.22.1/26.13.0, pnpm12.18.0, Playwright1.65.0, Chromium158.0.8127.18/Firefox159/WebKit27.2. User-facing report date uses Pacific/Auckland. User-facing date: 2026-11-14, Pacific/Auckland. Raw evidence records UTC; the usage-limit interruption created a multi-hour gap before the comparable-host retry.

Retain the original fixed budgets: HTML/mjs5MiB, visualization2MiB canonical UTF-8 including newline (not heap),128 active/pool, one application RAF, READY2s, handoff4.5s, validation/load/input250ms, callback p95≤8ms and nominal60Hz interval p95≤33.4ms. No numerical limit is relaxed.

Frame plan:13 fixtures ×1×/4×/8× ×3 repeats ×3 engines =351 runs, serial1920×1200,1.6s steady sample with Inspector/Results charts. Callbacks, intervals, p50/p95/p99/count/max, delayed intervals and sample spans are separate from interaction phases and from GC/profiling. Zero-wave aggregate-only data has frame **NOT RUN**, not fabricated movement; all other limits remain checked. Missing callbacks on moving timelines fail. Instrumented READY bypasses the normal bootstrap integrity parser, matching the historical probe method; normal-file READY/parser checks are separate E2E evidence.

The first matrix attempt was interrupted after45 Chromium rows:11 failed fixed timing gates. [Raw negative evidence](../../artifacts/m10-task05/loaded-host-attempt/browser-chromium.json). Some steady records have short observed spans; they are not described as a complete stable1.6s trace. The second attempt records elapsed/observed spans and reruns the full matrix. Its final status belongs below.

Host load averages between120 and250 were observed on10 CPUs. Alternating normal Task04/current HTML under the same conditions gave baseline maxima35/215.8/1048.8ms and current342.4/37/34.3ms. This is a substantial confounder, not proof of a sole host cause or of performance equivalence. [Paired runs](../../artifacts/m10-task05/loaded-host-attempt/paired.json).

A separate20-cycle diagnostic profile measured baseline max34.3ms/current101.6ms and retained bounded interaction Long Task/Long Animation Frame entries plus CDP cumulative metrics: [profile](../../artifacts/m10-task05/loaded-host-attempt/interaction-profile.json). It did not reproduce the largest tail and does not certify the unprofiled acceptance matrix. The steady-only observers cannot rule out deferred rendering/observer work during earlier slow interactions. Handler CPU and two-RAF scheduling/render-opportunity wait are different; two RAF is not a GPU paint guarantee. No unrelated host process was stopped.

## Engine, sampling, heap and lifecycle

Fresh serial Engine runs reuse the same13 Task06 fixtures, off/no-op/on, one discarded warmup plus three measured processes; trace digests are separate. [Raw Engine data](../../artifacts/m10-task05/review/engine.json). All 13 model/result/display/timeline digests match historical M9 data. The reference median is280.37ms with34.08MiB peak RSS increase, within10s/256MiB. Collector overhead meets the retained≤3× or≤100ms rule and reference allowance. These measure simulator runtime, not modeled real-system latency.

| Approved model | Unchanged calculation-model hash |
| --- | --- |
| prompt-v1 | `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee` |
| repository-v1 | `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6` |
| repository-v2 | `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1` |

The complete canonical results, display-package hashes and timeline hashes are checked in [machine evidence](m10-task05-checks.json). Repository v2 retains 199 offered, 180 succeeded, 19 rejected/failed and zero final unfinished/backlog/in-flight. HTTP and Root E2E latency and message-copy outcomes remain separate.

[Actual late-spike coverage](../../artifacts/m10-task05/sampling-coverage.json) retains early/middle/late requests and late rejection cues within the same bounded deterministic collector. Exact totals remain authoritative even when samples/gaps omit individual paths. The 30-second case retains 1,892 of 104,758 observations, selects 127 roots, and declares omitted events/roots and byte pressure. All ten bins contain sampled arrivals and E2E cues (nine3-second bins plus the final interval including4.5ms drain); the final bin retains eight rejection cues. These are observation counts, not scaled request totals. Exact results are 7,967 offered, 3,005 succeeded and 4,962 failed, with zero final unfinished roots. `details=complete` refers to final counter tables, not complete event history. Whole Root event history is never unbounded.

[Final Chromium heap](../../artifacts/m10-task05/review/memory.json) has133 actual Main/Worker phase records and154 lifecycle rows: two warmups+20 measured for seven scenarios. CDP obtains used/allocated heap, embedder heap and backing storage separately after two GC requests; paused Worker/Main checkpoints use exposed GC before debugger. No forced GC/debugger participates in frame measurements. On/off controls keep the same default selection/canonical result; result-held control phases pair with display phases explicitly. Maxima are observed post-GC used+backing increments, not total browser RSS or true continuous peak heap. The wire cap is not a heap bound.

Scenarios: replay/reset, simulation reset, model replacement, motion toggle, Viewer disposal, Studio section/selection/panel cycles and run/stop. Fixed acceptance: last-five minus first-five median≤1MiB, fitted growth≤64KiB/cycle; stable native DOM/listener counts and collected disposed Viewer WeakRefs. [Native lifecycle](../../artifacts/m10-task05/review/lifecycle.json) independently counts Worker creation/close, CDP targets, Blob URLs, particle/chart DOM and owned observers. Destroyed Worker is not a zero-byte heap measurement.

Firefox/WebKit per-isolate heap: **NOT RUN**, with capability evidence in UX results. Their missing heap/long-task/frame APIs are not estimated from Chromium or serialized bytes. Finite20-cycle evidence is not an unbounded soak guarantee.

<!-- FINAL_MEASUREMENTS -->
| Chromium actual heap / lifecycle | Result |
| --- | ---: |
| Max additional Main used+backing | 1,742,296 bytes (1.662 MiB) |
| Max additional Worker used+backing | 1,925,784 bytes (1.837 MiB) |

| Scenario | Measured cycles | Last5−first5 median bytes | Fitted bytes/cycle | Native DOM min–max | Listener min–max | Result |
| --- | ---: | ---: | ---: | --- | --- | --- |
| replay-reset | 20 | 83,040 | 6027.0 | 2116–2116 | 170–170 | PASS |
| simulation-reset | 20 | 164,068 | 12545.7 | 1144–1144 | 173–173 | PASS |
| model-replace | 20 | 497,232 | 31144.7 | 1121–1121 | 173–173 | PASS |
| motion-toggle | 20 | 163,908 | 12500.7 | 1144–1144 | 173–173 | PASS |
| viewer-dispose | 20 | 498,432 | 31290.3 | 1121–1121 | 173–173 | PASS |
| studio-details | 20 | 170,896 | 13481.9 | 1134–1134 | 172–172 | PASS |
| run-stop | 20 | 182,664 | 12559.1 | 1144–1144 | 173–173 | PASS |

| Same-input artifact | Task04 bytes | Task05 bytes | Delta |
| --- | ---: | ---: | ---: |
| Comparison HTML | 1,196,243 | 1,196,323 | +80 |
| Local Skill mjs | 1,748,622 | 1,748,706 | +84 |
| Viewer incl Worker | 1,147,991 | 1,148,071 | +80 |
| CSS | 24,600 | 24,600 | +0 |
| Decoded Worker | 523,805 | 523,805 | +0 |

Worker SHA-256 remains `940eadc6738714f3e9457e5311d68c87e2a371a2ff2ef905189e5c627151a94a`. All 19 normal HTML files are below5MiB and contain current shipping assets, exact fixture text and no probe.

<!-- TIMING_STATUS -->
<!-- FRAME_ROWS -->
The loaded-host attempt recorded all 351 planned combinations, with20 observed failures. The complete quiet-host retry below passes351 combinations; it does not delete these failures. The WebKit row that could not prepare visualization is FAIL, with its frame measurement NOT RUN. Aggregate-only packages have no invented motion; their frame subchecks are NOT RUN while startup/input/resource limits remain tested.

| Engine | Recorded | Budget PASS / FAIL | Measured frame rows | Worst callback p95 (ms) | Worst interval p95 (ms) | Max input + two RAF (ms) |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Chromium | 117 | 106 / 11 | 99 | 3.2 | 33.5 | 2,485.3 |
| Firefox | 117 | 110 / 7 | 99 | 5.0 | 33.34 | 396.0 |
| WebKit | 117 | 115 / 2 | 98 | 4.0 | 25.0 | 134.0 |

Loaded-host records: [Chromium](../../artifacts/m10-task05/loaded-host-attempt/full-final/browser-chromium.json), [Firefox](../../artifacts/m10-task05/loaded-host-attempt/full-final/browser-firefox.json), [WebKit](../../artifacts/m10-task05/loaded-host-attempt/full-final/browser-webkit.json). The Chromium 33.5 ms interval exceeds 33.4 ms and is not rounded into a pass. The fixed 250 ms response target is unchanged.

The first WebKit attempt stopped after 64 rows; its original timeout log and partial JSON are retained. The final runner catches case errors, writes failed rows, cleans up and continues independent combinations. The final WebKit repository-v1/8×/repeat2 run completed the correct canonical result but received only three visualization chunks before an unavailable receipt. It could not start playback. This is a separate unresolved animation-preparation failure, not a failed simulation or fabricated final result.

Per-row probe-HTML SHA attestation was added after the loaded-host Chromium/Firefox runs. Their 234 missing attestations are left missing, not backfilled; exact result/data digests are checked separately. Those older records cannot satisfy a complete current-runtime gate. All351 retry rows now carry matching current probe hashes; the25 pre-run runtime snapshots also remain unchanged. This does not erase their actual observed timing failures. The new exact fixture/speed/repeat and current-file hash checks prevent stale or substituted combinations from satisfying a later rerun.
<!-- /FRAME_ROWS -->

### Comparable-host retry — PASS

After the interruption, measured load was4.3 on10 logical CPUs, versus the earlier120–250 observation. No product, fixture, clock, collector, Worker or numerical budget changed. Runs remained serial with no competing test browser/profiler. [Pre-run hashes](../../artifacts/m10-task05/quiet-host-attempt/runtime-before.json), [stage/load receipts](../../artifacts/m10-task05/quiet-checks.json), and [machine checks](m10-task05-checks.json) record the conditions and exact keys.

| Browser | Budget PASS / total | Measured frame rows | Worst frame p50 / p95 (ms) | Worst callback p95 (ms) | Max input +2RAF (ms) | READY max (ms) | Handoff max (ms) |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: |
| chromium | 117 / 117 | 99 | 16.70 / 16.80 | 2.80 | 50.6 | 610.5 | 2975.6 |
| firefox | 117 / 117 | 99 | 16.66 / 18.66 | 4.00 | 80.0 | 673.9 | 2791.0 |
| webkit | 117 / 117 | 99 | 17.00 / 26.00 | 4.00 | 170.0 | 600.8 | 2935.0 |

Values are maxima of per-run quantiles, not pooled quantiles. All351 full canonical results and display-package hashes match the unchanged13 Engine cases; all current runtime attestations match. There are297 measured moving-frame rows and54 aggregate-only frame subchecks marked NOT RUN; their other budgets pass. Unsupported Firefox/WebKit long-task/LoAF APIs remain unavailable, not zero measurements. Max validation/load across engines is64/16ms, within250ms. No error, network dependency, duplicate RAF or particle-cap breach is observed.

Raw retry records: [Chromium](../../artifacts/m10-task05/review/browser-chromium.json), [Firefox](../../artifacts/m10-task05/review/browser-firefox.json), [WebKit](../../artifacts/m10-task05/review/browser-webkit.json).

[Matched normal-file controls](../../artifacts/m10-task05/quiet-host-attempt/paired.json): six alternating Task04/current runs,30 panel actions each, both versions pass250ms. Baseline maxima 35.4/35.3/35.4ms; current maxima 33.8/35.1/34.3ms. The new code does not reproduce a timing regression under these conditions. This is conditional measured evidence, not proof that host load was the sole cause or a guarantee under arbitrary contention.

The earlier WebKit unavailable receipt did not recur in117 retry cases or18 equally instrumented diagnostic controls. Its exact historical reason was not captured and is not claimed as fixed. The existing unavailable/final-Metrics fallback remains intentional; severe host contention remains an operational limitation.


[Actual wall playback](../../artifacts/m10-task05/review/durations.json): nine natural completions, including the late-spike 1× run. Full exported results match the unchanged Engine digest; current HTML hashes match the manifest. All Show results checks are below 250 ms. Reduced motion completes statically with zero particles (handler below 1 ms in this run).

| Model | Virtual calculated end (ms) | Logical presentation (ms) | Speed | Actual wall (ms) | Show results + two RAF (ms) | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| prompt-v1 | 997.5 | 143,185 | 4× | 35,799.0 | 26.8 | PASS |
| prompt-v1 | 997.5 | 143,185 | 8× | 17,913.1 | 22.5 | PASS |
| repository-v1 | 2488 | 182,238 | 4× | 45,569.2 | 24.5 | PASS |
| repository-v1 | 2488 | 182,238 | 8× | 22,788.9 | 25.1 | PASS |
| repository-v2 | 2263 | 169,178 | 4× | 42,310.0 | 24.2 | PASS |
| repository-v2 | 2263 | 169,178 | 8× | 21,160.2 | 25.3 | PASS |
| late-spike | 30004.5 | 255,952 | 4× | 63,995.9 | 25.0 | PASS |
| late-spike | 30004.5 | 255,952 | 8× | 32,004.9 | 27.8 | PASS |
| late-spike | 30004.5 | 255,952 | 1× | 255,970.6 | 22.7 | PASS |

Virtual end includes modeled drain. Logical presentation includes the existing 120 ms causal stages and held virtual time. Wall duration is the browser's actual playback interval. These are not HTTP or Root E2E latency. The three approved logical durations remain 143–182 seconds at 1×; the existing default 4× and Show results avoid waiting for a full 1× preview. No authoritative event was removed to shorten playback.

[Renderer-only stress](../../artifacts/m10-task05/review/renderer-stress.json) passes nine runs: 128 active / 128 pool / one pending RAF, callback p95 at most 0.9 ms and interval p95 at most 16.8 ms; disposal leaves zero particle paths, pool entries or pending callback. This hand-authored 8,192-record stress package is a Renderer exercise, not a DES workload or accuracy oracle.

[Native Chromium visibility](../../artifacts/m10-task05/review/headed.json) passes all three actual tab/window actions: hidden playback freezes, visible return stays paused, user pause remains user-owned. No visibility/focus injection is used. Completed position remains frozen. Firefox/WebKit native OS transitions remain NOT RUN; their synthetic visibility lifecycle tests are separate functional evidence. Headed frame diagnostics do not replace the primary headless matrix.
<!-- /TIMING_STATUS -->
<!-- /FINAL_MEASUREMENTS -->

## Build, offline and integrity

Fresh copied source without node_modules/build artifacts passed cached offline frozen installation, typechecks,427 tests, build and reproducible Skill checks: [clean result](../../artifacts/m10-task05/clean-install.json). Initial optional-platform metadata cache miss is retained separately; pinned developer-cache preparation used network only in that temporary development setup. Official skills1.8.1 discovered one candidate and passed linked/copied isolated Node-only validate/run/build with network denied: [installation](../../artifacts/m10-task05/installation.json). Runtime distribution shape is unchanged: Markdown references plus one mjs, no source/node_modules/CDN requirement.

Normal standalone files retain exact current inline JS/CSS, exact fixture payload bytes, strict hash CSP, Blob Worker and zero external HTTP/WS dependency. Model escaping/import/tamper and approval/version negative tests remain. Official reference/screenshots/probes are absent from production bundles.

All 594 tracked baseline hashes are recorded. Only the two product fixes, their generated assets/distribution, affected tests and current status docs may change. Every historical verification/artifact path and six approved publication SHA-256 values must remain byte-identical. [Machine checks](m10-task05-checks.json) distinguish expected source changes from immutable files. No approved pair is regenerated or republished.

## M10 traceability

| ID | Requirement | Source | Implementation reference | Fresh verification evidence | Result | Limitation / follow-up |
| --- | --- | --- | --- | --- | --- | --- |
| UX01 | Studio shell | DESIGN §3 | [workspace.ts](../../packages/viewer/src/workspace.ts) | Workspace suite, measured bounds, final captures | PASS | Same five regions and Canvas-first desktop; retain dense Fit overview limit. |
| UX02 | Panel resize/collapse/scroll | DESIGN §3/4 | [workspace.ts](../../packages/viewer/src/workspace.ts) | Keyboard/pointer/cancel/dispose tests; 20 UI cycles | PASS | View-only sizes; no result/model invalidation. |
| UX03 | Component Explorer | DESIGN §3/9 | [app.ts](../../packages/viewer/src/app.ts) | Graph/Viewer/keyboard journeys and large graph | PASS | Actual model list and full labels; selected state retained. |
| UX04 | Kind-specific cards/state | DESIGN §6/7 | [node-presentation.ts](../../packages/viewer/src/node-presentation.ts) | All-kinds/zero/sparse tests and captures | PASS | Slots are not CPU; saturation and cumulative rejection remain separate. |
| UX05 | Curves/ports/edge selection | DESIGN §7 | [graph-geometry.ts](../../packages/viewer/src/graph-geometry.ts) | Geometry unit/browser tests and Edge Inspector | PASS | Best-effort dense routing; no manual node layout. |
| UX06 | Authoritative particles | Renderer contract | [particle-renderer.ts](../../packages/viewer/src/particle-renderer.ts) | Renderer tests, measured 128-particle burst and lifecycle | PASS | No invented paths, latency or reconstruction of omitted requests. |
| UX07 | Pan/zoom/Fit | DESIGN §7 | [graph.ts](../../packages/viewer/src/graph.ts) | Keyboard/pointer/resize tests; expanded Canvas captures | PASS | 100% is readable; large-graph Fit is an overview. |
| UX08 | Component/edge Inspector | DESIGN §5/9 | [inspector-view.ts](../../packages/viewer/src/inspector-view.ts) | Kind/configuration/edge suites and actual screenshots | PASS | Saved/current/final/sampled bases stay labelled; no unsupported Kafka guarantee. |
| UX09 | Playback lifecycle | Playback contract | [playback-presentation.ts](../../packages/viewer/src/playback-presentation.ts) | Pause/speed/reset/replay/motion tests and nine full-wall runs | PASS | Default 4×; 120 ms stages unchanged. Explicit short test slowdown only. |
| UX10 | Boundary Results/KPI/details | DESIGN §5/9 | [results-view.ts](../../packages/viewer/src/results-view.ts) | Approved/failure-vs-E2E/unfinished cases and canonical export | PASS | HTTP, E2E and message-copy outcomes stay distinct. |
| UX11 | Truthful charts/tables | DESIGN §5 | [chart-view.ts](../../packages/viewer/src/chart-view.ts) | Chart unit tests, full scans, Inspector/Results captures | PASS | Sparse, held, null and future-to-cursor notes remain visible. |
| UX12 | Configuration and approval | DESIGN §9 | [forms.ts](../../packages/viewer/src/forms.ts) | Valid/invalid edits; draft/hash/export/restore tests | PASS | Same draft demotion and result invalidation; no implicit approval. |
| UX13 | Import/export/evidence | DESIGN §9 | [app.ts](../../packages/viewer/src/app.ts) | Moved-file/isolated/negative import and malicious-string tests | PASS | Safe text and existing schema; no new unsupported input field. |
| UX14 | Responsive/reflow/zoom | DESIGN §3/10 | [workspace.ts](../../packages/viewer/src/workspace.ts) | 21 viewport bounds, 200% text, modal scans | PARTIAL | Native Chrome HTTP200% PASS; native offline file+zoom and Firefox/WebKit remain NOT RUN. |
| UX15 | Keyboard/focus/names | DESIGN §10 | [graph.ts](../../packages/viewer/src/graph.ts) | Sequential native-key journeys and accessible-name regressions | PASS | Mac WebKit Option+Tab; Firefox reverse traversal documented. |
| UX16 | Automated/visual accessibility | DESIGN §10 | [app.ts](../../packages/viewer/src/app.ts) | Stable full scans, 27 UX rows, computed SVG contrast | PARTIAL | Exact Firefox post-interaction full axe crashes; no screen-reader session. |
| UX17 | Motion/visibility | Playback contract | [particle-renderer.ts](../../packages/viewer/src/particle-renderer.ts) | Reduced-motion tests and three real Chromium OS actions | PARTIAL | Native Firefox/WebKit OS actions NOT RUN; injected tests separate. |
| UX18 | Performance budgets | PLAN performance protocol | [app.ts](../../packages/viewer/src/app.ts) | Engine, frame/input, baseline/current diagnostic evidence | PASS WITH LIMITATIONS | Final comparable-host gates pass; loaded-host failures retained and contention limit disclosed. |
| UX19 | Heap and resource lifecycle | PLAN memory protocol | [controller.ts](../../packages/viewer/src/controller.ts) | 133 phases, 154 cycle rows, 20 native replacements | PARTIAL (measured paths PASS) | Chromium isolate heap passes; Firefox/WebKit heap and repeated native file-import retention are NOT RUN. |
| UX20 | Offline/CSP/escaping | HANDOVER §10/11 | [offline.ts](../../packages/viewer/src/offline.ts) | File-only/offline/tamper/import/XSS tests | PASS | No CSP weakening; WebKit screenshot-helper limit is separate. |
| UX21 | Packaging/reproducibility | HANDOVER §12 | [offline.ts](../../packages/viewer/src/offline.ts) | Fresh offline cached build and official isolated installations | PASS | Developer cache preparation is not a runtime dependency. |
| UX22 | Canonical/version/history integrity | HANDOVER §8/10 | [controller.ts](../../packages/viewer/src/controller.ts) | 13 exact digest cases, baseline and six publication SHA audit | PASS | Protected history unchanged; M9-Task07 remains DEFERRED. |

## Review files and handoff

Normal final Viewer review copies: [prompt-v1](../../artifacts/m10-task05/review/prompt-v1.html), [repository-v1](../../artifacts/m10-task05/review/repository-v1.html), [repository-v2](../../artifacts/m10-task05/review/repository-v2.html); [manifest](../../artifacts/m10-task05/review/manifest.json). They are not new approved publications.

Actual screenshots: [default ready](../../artifacts/m10-task05/screenshots/chromium-default-ready.png), [Queue saturation](../../artifacts/m10-task05/screenshots/chromium-queue-saturation-inspector.png), [drained Queue](../../artifacts/m10-task05/screenshots/chromium-queue-drained-inspector.png), [Consumer](../../artifacts/m10-task05/screenshots/chromium-consumer-inspector.png), [Kafka](../../artifacts/m10-task05/screenshots/chromium-kafka-inspector.png), [edge](../../artifacts/m10-task05/screenshots/chromium-edge-inspector.png), [playing](../../artifacts/m10-task05/screenshots/chromium-playing-toolbar.png), [paused](../../artifacts/m10-task05/screenshots/chromium-paused.png), [HTTP](../../artifacts/m10-task05/screenshots/chromium-http-results.png), [E2E](../../artifacts/m10-task05/screenshots/chromium-root-e2e-results.png), [chart](../../artifacts/m10-task05/screenshots/chromium-time-series.png), [large graph](../../artifacts/m10-task05/screenshots/chromium-long-dense-http.png), [collapsed panels](../../artifacts/m10-task05/screenshots/chromium-collapsed-inspector.png), [narrow](../../artifacts/m10-task05/screenshots/chromium-narrow-inspector.png). Firefox counterparts are preserved.

M9-Task07 may use this report only with its final verdict, unresolved gates and exact coverage limits. This task does not execute the host's final MVP workflow, approve a public Release or alter historical acceptance.

## Commands and final verification ledger

Use the pinned dependencies and `PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers` on this recorded host. These commands write only Task05 evidence. Frame/heap/native runs are serial; do not run profilers or competing browser suites beside the primary timing matrix.

```sh
node scripts/m10-task05-harness.mjs
node scripts/m10-task05-engine.mjs
node scripts/m10-task05-memory.mjs
node scripts/m10-task05-lifecycle.mjs
node scripts/m10-task05-coverage.mjs
node scripts/m10-task05-frames.mjs chromium
node scripts/m10-task05-frames.mjs firefox
node scripts/m10-task05-frames.mjs webkit
node scripts/m10-task05-durations.mjs
PSIM_RESUME=1 PSIM_CASES=late-spike PSIM_SPEEDS=1 node scripts/m10-task05-durations.mjs
node scripts/m10-task05-stress.mjs
node scripts/m10-task05-native.mjs
node scripts/m10-task05-resize.mjs final
node scripts/m10-task05-transport-diagnostic.mjs
pnpm exec playwright test --workers=2
pnpm lint
pnpm typecheck
node scripts/m10-task05-audit.mjs
```

The loaded-host audit exits nonzero for the failed performance gate. A current audit can pass only after all unchanged fixed gates and current runtime attestations are verified. Do not treat that exit as a reason to remove failed rows or raise a limit. `m10-task05-matrix.mjs` and its `final` mode record sequential stage receipts, including nonzero exits. A normal command completion is not a blanket row-level PASS.

<!-- FINAL_LEDGER -->
| Verification | Result | Evidence / boundary |
| --- | --- | --- |
| Unit + integration, Node 24 / 26 | PASS — 427 each | Final source fixes; root and independent core typechecks |
| Complete browser regression | PASS — 174 | Chromium/Firefox/WebKit, two workers, final 5.5-minute run |
| Earlier full-suite attempt | FAIL — 172 passed / 2 failed | Preserved short-playback assertion race and 251 ms Stop negative evidence; test observation window corrected, fixed 250 ms limit unchanged |
| Actual normal standalone scenes | PASS — 26 cases | Separate Task05 HTML/captures, no publication overwrite |
| Visible-page WCAG/reflow/capability inventory | PASS in measured scopes — 27 rows | Exact Firefox post-interaction full audit remains PARTIAL |
| Native Chromium visibility | PASS — 3 actions | Real tab switch/minimize/user pause, manual resume |
| Development ResizeObserver | PASS — 3 engines | Final logged server, 41/48/42 callbacks, zero style changes/errors in observer callback |
| Engine + canonical/display/timeline regression | PASS — 13 cases | Off/no-op/on, separate trace; full result digests unchanged |
| Real wall replay | PASS — 9 runs | Three approved models4×/8× plus late-spike1×/4×/8× |
| Heap/lifecycle | PASS in Chromium measured scope | 133 phases, 154 cycle rows, 20 native model replacements |
| Renderer cap/cleanup stress | PASS — 9 runs | Renderer-only labelled package;128 active/pool and one RAF |
| Additional WebKit transport comparison | PASS — 18 diagnostic runs | Six alternating rounds of Task04 normal/current normal/current probe; same canonical result, prepared display, no Worker/page errors or network; no reproduction of unavailable in these runs |
| Fixed performance matrix | PASS — 351 comparable-host runs | Exact required keys, matching current hashes, baseline controls; loaded-host20 failures remain negative evidence |
| Lint/typecheck/final integrity audit | PASS | Freshness, canonical/hash/size gates,584 unchanged baseline files,10 authorized changes,210 historical records and 6 approved publications |
| Native browser zoom / screen reader | PARTIAL | Native Chrome157 development HTTP200% PASS; pinned Firefox/WebKit and native file+zoom NOT RUN. Screen reader NOT RUN |
| Firefox/WebKit actual isolate heap / native OS visibility | NOT RUN | Missing reliable isolate API / OS-action method; Chromium evidence does not substitute |
| M9-Task07 / M11 / public Release | DEFERRED | Not executed or approved here |
<!-- /FINAL_LEDGER -->

## Final decision and delivery boundary

**PASS WITH LIMITATIONS.** Functional, canonical, integrity, packaging, measured memory and fixed comparable-host performance gates pass. No reproducible important product defect remains in the declared final test conditions. Native/platform/tool limitations and the earlier contention failures remain explicit; no unconditional production SLA is established. Independent read-only review found no remaining actionable defect or acceptance blocker in this declared scope and supports local-main delivery with these limits. M9-Task07 final host/MVP acceptance remains deferred.
The accessibility corrections and all review evidence are delivered from `verify/m10-task05-ux-regression` to local `main` after the final audit. Implementation and verification commit: `72b6de5dc0d0ccc1b858960d54a98775442ef337`, fast-forwarded from the approved baseline. A final metadata-only commit corrects the image count and this delivery reference; it changes no runtime or raw measurements. The final main HEAD is recorded in the post-commit receipt and completion reply. The final response records the containing commit and the post-commit worktree check; the local `artifacts/m10-task05/delivery.json` post-commit receipt records the exact final commit, branch, tree and protected-file check. That receipt is generated after the Git write and is not part of the commit. Historical reports and approved publications retain their original bytes.

Handoff and remaining work:

1. Preserve both loaded-host and comparable-host evidence. Reproduce any future contention failure with the bounded Worker transcript before changing a contract or budget. The old unavailable reason remains unknown; safe canonical-result fallback is verified.
2. Keep exact Firefox post-interaction axe coverage PARTIAL. Native pinned Firefox/WebKit zoom, native offline-file zoom, per-isolate heap/OS visibility where unsupported, and a screen-reader session remain NOT RUN. These gaps must remain visible in M9-Task07; they do not establish a normal-runtime failure or justify a production workaround.
3. Use the actual three-model review HTML, exact hash checks, screenshots and traceability in the next acceptance review. M9-Task07 requires a separate instruction. No later task is automatically executed.

No remote push, Git tag, deployment, public distribution or Release is performed. No M11 work is started. Execution stops after this report and preserves the existing paused goal state.

Independent review closure: [final read-only assessment](../../artifacts/m10-task05/independent-review.md). Both source and final evidence were reviewed; four early verification defects and later evidence-gate findings were corrected without changing production semantics. The reviewer launched no competing browser, test or profiler during the serial measurements.

## Final verification status review — 2026-11-14

Reviewed delivery: `22e3a1e22a5ffe3b9cb6b1017f51b2f7bd0f4b2e` on local `main`, initially clean. This follow-up reads existing reports, raw records, scripts and file hashes only. It adds no product code and runs no simulation, browser suite, profiler, build or performance measurement. The existing paused goal and deferred M9-Task07 remain unchanged.

### Accessibility status

| Check | Status | Actual coverage / remaining gap |
| --- | --- | --- |
| Chromium automated accessibility | PASS in tested scope | Existing full scans of tested Studio, kinds, Inspector/Results, drawers and malicious-label states. Zero reported violations is not a complete WCAG or assistive-technology certification. |
| Firefox stable-state full all-kinds/Inspector/Results scans | PASS in tested scope | Full-rule stable-state audits completed. All 15 fixture nodes across 12 kinds remain present. |
| Firefox exact post-interaction full all-kinds scan | PARTIAL | The complete interaction/assertion sequence ends in a native Firefox159 page-process signal11 crash. No completed full result exists for that state. |
| Firefox tool-crash resolution | FAIL — unresolved tool execution | Default, full-rule legacy/direct, trace on/off, single-worker and frame/layout/delay variants did not fix it. The precise native root cause remains unknown; no evidence proves a color-contrast, Engine or concurrency cause. No rule/DOM/CSP workaround is used. |
| WebKit automated accessibility | PASS in tested scope | Existing full tested-state scans pass. The separate screenshot-helper/CSP limit does not establish a runtime accessibility failure. |
| Keyboard-only journey | PASS | Actual native-key navigation/editing/selection/playback/Results/export paths in all 3 browsers. macOS WebKit Option+Tab and Firefox reverse traversal are recorded. File contents are supplied by the test file chooser after keyboard activation. |
| Color contrast, whole Viewer assessment | PARTIAL | Computed card text/icon ratios and tested UI states pass their 4.5:1/3:1 checks. Some axe SVG, overlap, clipping and symbol-name results remain incomplete/manual; no complete manual contrast assessment of every possible state is claimed. |
| Reduced motion / Motion Off | PASS in tested scope | Browser media-preference emulation and Viewer controls retain exact final state/Metrics and zero particles. This is not a claim that native OS settings were manually changed on every platform. |
| Real screen reader | NOT RUN | No VoiceOver, NVDA or equivalent user session was performed. |

The Firefox tool failure is an accessibility coverage gap, not proof of a production page crash. It prevents an unqualified full-accessibility PASS. M9-Task07 must keep that gap and the untested screen-reader behavior visible when deciding final MVP acceptance and Release readiness.

### Performance status and measurement limits

- Final comparable-condition grid: **PASS**, 351 exact combinations,297 moving-frame measurements and54 aggregate-only frame subchecks marked NOT RUN. All other declared gates apply to the aggregate-only cases. Earlier full loaded-host grid: **FAIL**, 20 combinations (Chromium 11, Firefox 7, WebKit 2), retained below. The earlier partial45-row attempt is separate evidence and is not added to that20-case total.
- Observed early host load was120–250 on10 logical CPUs; the saved initial environment sample is172.19/148.97/115.46 (1/5/15-minute averages). Actual later stage receipts differ: Firefox1-minute76.56→56.59, interrupted WebKit56.59→122.55, final loaded WebKit81.90→88.50. Load was not constant and individual old Chromium/Firefox rows lack complete per-run load/probe attestations.
- Comparable retry stage1-minute load: Chromium4.31→5.50, Firefox5.50→5.13, WebKit5.13→4.68. Across per-row before/after samples, the range is approximately3.43–6.54. These are load averages, not CPU-utilization percentages.
- Product code, Engine/Worker, model/HTML and numerical thresholds were not changed for the retry. The final25-file runtime snapshot still matches. Verification code did change: case-error retention, load/probe-hash recording and exact-matrix audit gates were strengthened. The234 older missing probe attestations remain missing; they were not backfilled. Thus “no code change” means no production/semantic change, not that every verification-script byte was identical.
- All fixed preset budgets pass under the final comparable conditions. The evidence does not prove host load was the sole cause of any old failure. The old WebKit unavailable receipt has an unknown exact reason; its canonical result is correct. It did not recur in117 final WebKit rows or18 additional diagnostic controls.

Frame values in the earlier table are maxima of per-run p50/p95 values. The nominal frame-interval p95 limit remains33.4ms, callback p95 remains8ms and input+two-RAF remains250ms. No zero-long-animation-frame threshold was introduced.

| Observer / derived raw statistic | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| Frame interval max per-run p50 / p95 | 16.70 /16.80ms | 16.66 /18.66ms | 17.00 /26.00ms |
| Collected long-task entries | 0 in enabled collection windows | NOT RUN — unsupported API | NOT RUN — unsupported API |
| Collected Long Animation Frame entries | 96, maximum131.9ms | NOT RUN — unsupported API | NOT RUN — unsupported API |
| Recorded RAF intervals >33.4ms | 0 | 1 | 0 |

Long Animation Frames are distinct from individual JS long tasks and from the sampled RAF intervals. The probe checks whether collection is enabled when observer delivery occurs; it does not filter every entry by its start timestamp. It also disables the steady observer during input phases. These96 entries therefore do not establish96 steady-state stalls or complete interaction coverage, and the0 long-task count does not prove that no long task occurred during the whole run. GPU dropped-frame counts were not measured. The saved LoAF entries remain real observations, not zeros or discarded failures.

Raw performance evidence: [final Chromium](../../artifacts/m10-task05/review/browser-chromium.json), [final Firefox](../../artifacts/m10-task05/review/browser-firefox.json), [final WebKit](../../artifacts/m10-task05/review/browser-webkit.json), [loaded full grid directory](../../artifacts/m10-task05/loaded-host-attempt/full-final), [initial environment](../../artifacts/m10-task05/loaded-host-attempt/environment.json), [loaded stage receipts](../../artifacts/m10-task05/remaining-matrix.json), [final loaded stage receipts](../../artifacts/m10-task05/final-checks.json), [retry receipts](../../artifacts/m10-task05/quiet-checks.json), [six matched controls](../../artifacts/m10-task05/quiet-host-attempt/paired.json).

Failed loaded-host combinations below use zero-based repeat indexes. Multiple failure reasons can apply to one combination.

| Browser | Model | Speed | Repeat | Observed failed gate |
| --- | --- | --- | ---: | --- |
| chromium | repository-v2 | 4× | 1 | input+2RAF >250ms |
| chromium | reference | 4× | 0 | input+2RAF >250ms |
| chromium | dense | 1× | 0 | input+2RAF >250ms |
| chromium | dense | 8× | 1 | interval p95 >33.4ms |
| chromium | backlog | 4× | 2 | input+2RAF >250ms |
| chromium | late-spike | 4× | 0 | input+2RAF >250ms |
| chromium | kafka-hot | 4× | 0 | input+2RAF >250ms |
| chromium | kafka-p-less | 4× | 1 | input+2RAF >250ms |
| chromium | kafka-p-less | 8× | 1 | input+2RAF >250ms |
| chromium | kafka-p-more | 8× | 2 | input+2RAF >250ms |
| chromium | wire-pressure | 1× | 0 | input+2RAF >250ms |
| firefox | budget-pressure | 1× | 0 | input+2RAF >250ms |
| firefox | budget-pressure | 4× | 2 | input+2RAF >250ms |
| firefox | budget-pressure | 8× | 1 | READY >2s |
| firefox | wire-pressure | 1× | 2 | READY >2s |
| firefox | wire-pressure | 4× | 2 | READY >2s; input+2RAF >250ms |
| firefox | wire-pressure | 8× | 1 | input+2RAF >250ms |
| firefox | wire-pressure | 8× | 2 | READY >2s; input+2RAF >250ms |
| webkit | repository-v1 | 8× | 2 | visualization preparation did not complete |
| webkit | wire-pressure | 4× | 1 | READY >2s |

### Memory and lifecycle status

| Check | Status | Evidence / limit |
| --- | --- | --- |
| Chromium Main/Worker heap | PASS in measured phases |133 phase records and79 off/on pairings; maximum additional post-GC used+backing1.662/1.837MiB, below16MiB/thread. Allocated/embedder/backing fields remain separate. No continuous peak browser heap/RSS claim. |
| Firefox/WebKit per-isolate heap | NOT RUN | No equivalent reliable isolate API in this setup; encoded bytes or Chromium values do not substitute. |
| Long finite playback | PASS | Nine recorded natural completions. The30s virtual late-spike case ends at30,004.5ms virtual time and255,970.6ms actual1× wall playback; full results remain exact. No continuous simulation was tested or added. |
| Repeated Run/Replay/Reset/replacement/disposal paths | PASS in measured paths |7 labelled scenarios, each2 warmups+20 measured rows:154 total. The model-replace and viewer-dispose labels both call the same replace helper, which disposes the old Viewer and constructs a new one; they are not two independent native import paths. Final disposal/unmount also has separate native ownership evidence. |
| Repeated native file Import/Restore retained-heap soak | NOT RUN | Functional valid/invalid import/restore is tested in the browser suite; the20-cycle replacement helper is not a20-file-import/restore test. |
| Run→Stop semantics | PASS in functional tests; cycle evidence limited | Cancellation tests exist separately. The profiling run-stop cycle allows naturally completed or cancelled calculation, so154 cycle rows do not imply20 confirmed cancellations. |
| Worker / Blob ownership | PASS in measured scope |20 instrumented model replacements with native Worker/Blob inventory;21 Workers created and closed; final Worker targets and owned Blob URLs0. |
| RAF / particle pool / DOM | PASS in measured scope | One application RAF,128 active/pool limit; nine labelled Renderer stress runs. Final particle paths/pool/pending callback0; disposed Viewer WeakRefs collected and native DOM counts stable. |
| Event listeners / ResizeObserver | PASS in measured scope | Constant native listener counts across measured cycles; policy-listener disposal tests and observer/pointer cancellation checks pass; final owned observers0. Development warnings0 across3 engines. |
| Memory leak / retained resources | PARTIAL — no demonstrated leak in measured scope | Largest measured median heap increase498,432B and fitted slope31,290.3B/cycle are positive but below1MiB/64KiB limits. No accumulating owned Viewer/Worker/DOM/listener resource was observed. This finite sample cannot exclude all browser or long-soak leaks. |

### Completion, limitations and next gate

The 22-row M10 traceability matrix above covers Tasks01–05 and keeps partial/native/tool gaps explicit. **Final status remains PASS WITH LIMITATIONS.** No reproducible product blocker is demonstrated in the declared comparable-condition scope. Known coverage limits are not upgraded to PASS and historical failed executions remain failed.

For final MVP/Release readiness: the unresolved Firefox audit crash, untested screen-reader session, pinned native/offline zoom gaps, Firefox/WebKit heap/native OS limits and native file-import retention gap require an explicit coverage/acceptance decision in M9-Task07. Existing budgets do not promise no jank: the96 observed LoAF entries remain relevant UX evidence. Severe-contention timing and the unknown old WebKit unavailable reason also remain limitations, not fixed-cause claims. This review does not grant final MVP acceptance, accessibility certification or public Release.

If further verification is required, proposed scopes are: (1) exact-sequence Firefox/browser/axe compatibility diagnosis with unchanged DOM/rules/CSP; (2) a real screen-reader keyboard/Inspector/chart journey; (3) native supported-browser/offline zoom and repeated native Import/Restore retention; (4) reliable Firefox/WebKit heap-method research or timestamp-qualified LoAF profiling if the acceptance policy requires it. No such check or correction was executed in this status review. Each requires a separate approved work scope.

Existing calculation-model/result/display/timeline matches, all 6 approved SHA-256 values,210 historical entries,25 runtime snapshots and19 normal review HTML hashes were rechecked from files without executing the simulator or tests. Node24/26 records each show427 passed; the full browser record shows174 passed. Offline/CSP, isolated Skill installation and reproducible build retain their existing PASS evidence. Comparison HTML remains1,196,323B; the largest normal review HTML is1,905,627B, below5MiB.

The implementation/verification commit 72b6de5 and metadata commit 22e3a1e were already delivered to local main before this review. This follow-up changes this report only; its final current HEAD and clean-tree receipt are recorded after the documentation commit. The goal stays paused. M9-Task07, remote push, deployment, tags and public Release remain unapproved and unperformed.
