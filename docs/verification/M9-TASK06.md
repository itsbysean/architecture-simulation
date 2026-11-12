# M9-Task06 verification

Date: 2026-11-13 (Pacific/Auckland). Baseline: `0b5797a5b0f9a5617dca756c473db3db1d8e46ee`. Branch: `feat/m9-task06-performance-verification`. Scope: Task06 only, including local-main delivery. Task07, remote push, deployment and public Release are excluded.

## Result

**PASS for the declared Task06 measurements and functional checks.** Native Chromium visibility is now verified without injected visibility. No measured budget failure remains open. Firefox/WebKit heap APIs and native OS transitions on those engines remain **NOT RUN**, as detailed below. This report supplies evidence to Task07; it does not perform final MVP acceptance or make its Release decision.

[Fixed research/plan and budgets](../m9/TASK06.md), [commands and reproduction](../m9/TASK06-REPRODUCE.md), [machine checks](m9-task06-checks.json), [raw evidence](../../artifacts/m9-task06/), and [delivery record](../../artifacts/m9-task06/delivery.json).

## Environment and method

Apple M4, 24GiB RAM, arm64, Darwin 27.2.0; Node 24.22.1/26.13.0, pnpm 12.18.0, Playwright 1.65.0. Browser versions are in the table below and [environment.json](../../artifacts/m9-task06/environment.json). All fixtures are synthetic assumptions, not production predictions.

Engine timing uses serial fresh processes: one discarded process and three measured cold processes per off/no-op/on mode. Validation, construction, DES, collector finalization and encoding are included; module loading and separately reported timeline construction are excluded. Kernel/observation digests run separately without retaining traces. Browser frame measurements run serially, separately from forced-GC/debugger profiling. Three repeats/model at 1×/4×/8× use a 1.6-second active sample. The supplemental aggregate-only wire test is one transfer per engine at 4×; it has no moving frames to quantify.

Workloads: three approved models; 20 nodes/100,000 roots; 100,000/s with queued/pending messages; 200 nodes/500 edges; Kafka P<C, P=C, P>C and a single hot partition; 30-second late spike; count/byte budget pressure; 200 nodes/2,100 edges with long IDs for near-limit wire data. A seeded twelve-kind lognormal/cache/external-failure case adds PRNG regression coverage. The hand-authored 128-particle burst is labelled renderer-only and is never a calculation oracle.

## Changes and review

| Files | Change and reason |
| --- | --- |
| `visualization-collector.ts` | Spread selected windows across long arrival ranges; reserve per-window record/byte capacity; declare whole-root eviction/gaps. Remove repeated unchanged JSON fit checks and an unused digest. Preserve fallback order and exact full-package UTF-8 checks. |
| `app.ts` | Set Viewer default speed to 4×; retain all five speeds and Renderer API initial 1×. Add “No sampled movement does not mean idle.” |
| Collector unit/integration and browser tests | Update the long-window expectation; verify late rejection coverage, deterministic bytes, exact metrics and aggregate-only offline fallback. Lifecycle-cue smoke explicitly selects 1× when it must observe each cue. |
| `scripts/m9-*.mjs` | Fixtures, separate Engine/frame/heap/transport/native/lifecycle/duration probes and aggregate evidence. Probe APIs exist only in test HTML. |
| Generated assets and local Skill mjs | Refresh the offline runtime without dependencies or format changes. |
| `eslint.config.mjs` | Exclude generated benchmark artifacts; product sources and tests remain linted. |
| Current documents and new Task06 evidence | Record current status, selection policy, measurement scope and next acceptance gate; keep old verification records unchanged. |

Engine, contract types/schema, Worker/protocol/controller, FlowTimeline, Renderer clock/pool, GraphView, approval and versioning implementations are unchanged. No DES scheduling, processing latency, workload or PRNG behavior changes. `window-spread-v1` is a display selection algorithm revision within visualization schema 1.0.0. Finalization optimization leaves every measured display digest identical to the preceding window-spread implementation.

Resolved findings:

- **Temporal bias:** the old sample stopped retaining root arrivals around 1.413s of a 30s run and retained no late rejection. Time-spread selection now retains arrivals through 29.963s. Unselected windows and gapped roots remain aggregate-only.
- **Collector overhead:** the first window-spread implementation added 109.339ms in the late-spike median, above the predeclared 100ms small-case allowance. Repeated serialization and an unused hash caused this. Added cost is now **65.801ms**; finalization fell from 61.310ms to 15.231ms. Budgets were not relaxed.
- **Visibility measurement:** Playwright's original session forces active-page focus emulation. A second CDP session did not clear it. A fresh native Chrome process plus `connectOverCDP(noDefaults:true)` restores real visibility events. Same-window tab switch, actual minimized window bounds, frozen positions, explicit Resume and user-pause reason all pass.
- **Test helpers:** WebKit's screenshot stylesheet was blocked by the correct CSP; screenshots are omitted from its performance run. Normal offline app tests pass without application CSP errors. A test RAF poll initially counted as a second RAF; timer polling removed the probe loop. The application still has one RAF. An initial fallback fixture had real unfinished work because its drain was too short; extending that test fixture's drain established the intended fully gapped case without changing approved models.

## Engine and collector

Units: milliseconds, median of three measured processes. RSS is actual peak increase over the post-import/post-GC baseline; wire size is not memory. All rows meet the declared overhead rule (≤3× off **or** ≤100ms extra), plus the reference's ≤2s extra allowance. Ratios can exceed 3× on small models because fixed JSON costs remain below 100ms.

| Workload | Off ms | No-op ms | On + finish/encode ms | Added ms | Max on RSS increase MiB | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| prompt-v1 | 6.224 | 6.345 | 25.240 | 19.016 | 16.297 | PASS |
| repository-v1 | 7.810 | 8.247 | 35.543 | 27.734 | 18.719 | PASS |
| repository-v2 | 8.922 | 9.803 | 36.469 | 27.548 | 18.250 | PASS |
| reference | 159.066 | 200.944 | 280.147 | 121.081 | 34.094 | PASS |
| backlog | 213.273 | 352.484 | 431.769 | 218.497 | 219.438 | PASS |
| dense | 28.154 | 30.986 | 46.482 | 18.328 | 18.078 | PASS |
| budget-pressure | 351.674 | 432.188 | 658.408 | 306.734 | 58.219 | PASS |
| late-spike | 32.728 | 46.717 | 98.529 | 65.801 | 31.828 | PASS |
| kafka-p-less | 16.520 | 20.795 | 47.528 | 31.009 | 17.172 | PASS |
| kafka-p-equal | 18.210 | 23.485 | 52.989 | 34.779 | 18.391 | PASS |
| kafka-p-more | 18.203 | 23.542 | 53.161 | 34.958 | 18.078 | PASS |
| kafka-hot | 16.392 | 20.522 | 44.542 | 28.150 | 16.781 | PASS |
| wire-pressure | 28.738 | 29.365 | 102.368 | 73.631 | 39.500 | PASS |

The reference has 100,000 successful roots and ≤1,000,000 processed events; its worst measured off/on time and RSS remain below 10s/256MiB. Backlog/pending cases remain intentionally unfinished; the count-pressure fixture reaches its existing 1,000,000-event budget with 20 unfinished HTTP roots. Those results are preserved, not converted to success by fallback.

## Worker, Main and frames

Units: ms. READY below is instrumented file-navigation→Worker-ready; normal standalone startup/actual input checks also pass in the 93-case suite. Handoff is canonical completion received→validated package/timeline prepared. Validation and load are CPU intervals, not transfer wall time.

| Browser | Runs | Max READY | Max handoff | Max validation CPU | Max timeline/load CPU | Worst callback p95 | Worst RAF interval p95 | Max input + 2 RAF |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chromium 158.0.8127.18 | 82 | 144.341 | 2,967.400 | 44.900 | 5.100 | 4.200 | 16.800 | 48.800 |
| firefox 159.0 | 28 | 346.224 | 2,761.000 | 56.000 | 9.000 | 1.000 | 18.400 | 34.000 |
| webkit 27.2 | 28 | 239.880 | 2,895.000 | 33.000 | 8.000 | 2.000 | 19.000 | 35.000 |

All values meet READY 2s, handoff 4.5s (hard timeout remains 5s), validation/load/input 250ms, callback p95 8ms and nominal-60Hz interval p95 33.4ms. Component/edge projection and Inspector costs are separately recorded in machine evidence. Callback timing excludes the probe's later DOM-count read; intervals include scheduling/paint/probe effects. Two RAF observations are not a GPU paint guarantee.

Chromium reports no >50ms steady long tasks. Observer deliveries can include a frame that began during preparation. Long Animation Frame entries include rendering work and can exceed 50ms even when steady callback CPU/interval p95 pass; raw counts/maxima are retained, not reported as zero. Firefox/WebKit do not support those observer entries here (**NOT RUN**), while their manual RAF distributions and input timings are measured. Headed native-frame samples are diagnostic; the serial headless matrix is the primary budget evidence.

The 128-root × 64-move SVG burst reaches **128 active and 128 pooled paths**, one application RAF, and full cleanup. Its worst callback p95 is 1.200ms and interval p95 16.800ms. It has 8,192 test records; actual DES datasets may hit bytes or per-root limits earlier. No simulation failure is inferred from omitted display.

## Actual heap and lifecycle

Chromium CDP measures Main/Worker V8 isolates separately after two GC requests; paused samples run exposed in-isolate GC before the debugger checkpoint. Running samples use `HeapProfiler.collectGarbage`. Raw phases cover HTML/ready, DES terminal, encoded package, received data, timeline-ready, playing, natural completion, Show results, playback/full reset and disposal. Six workloads include the near-limit packet. Controls hold the same canonical result without visualization. For display-only phases, the result-held off phase is the control; the exact pairing is recorded.

Maximum additional V8 used heap + backing storage: **Main 1.601MiB; Worker 1.837MiB**, both below 16MiB. Used/allocated heap, embedder heap and backing storage are separate raw fields. These are neither full browser RSS limits nor deductions from the 2MiB wire cap. Firefox/WebKit heap numbers are **NOT RUN**, not estimated from Chromium or serialized bytes.

Two warmups then 20 measured cycles per scenario include Pause/Resume and Show results. Limits fixed in advance: last-five minus first-five median ≤1MiB and fitted growth ≤64KiB/cycle. Small positive V8 growth is reported; it is not called zero growth. Last disposed Viewer WeakRefs are collected; native DOM/listener counts are stable.

| Scenario | Measured cycles | Median delta bytes | Slope KiB/cycle | DOM nodes min–max | Listeners min–max | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| replay-reset | 20 | 62,888 | 4.27 | 2061–2061 | 90–90 | PASS |
| simulation-reset | 20 | 136,956 | 10.85 | 720–720 | 93–93 | PASS |
| model-replace | 20 | 445,884 | 26.34 | 707–707 | 93–93 | PASS |
| motion-toggle | 20 | 137,148 | 10.84 | 720–720 | 93–93 | PASS |
| viewer-dispose | 20 | 445,804 | 26.27 | 707–707 | 93–93 | PASS |

A separate native target/URL audit performs 20 replacements: **21 Workers created, 21 closed; final Worker targets 0, Blob URLs 0, particles/layers 0**. Cleanup does not infer a zero-byte heap from a destroyed isolate. This finite test does not prove all long-duration combinations are leak-free.

## Sampling, caps and hashes

The long-run algorithm uses evenly spaced fixed windows including the first/last, then the first eight roots within each selected window. Equal per-window byte/record reservations prevent early exhaustion. Whole-lifecycle eviction declares omitted records and clears terminal-retained status. Existing per-root truncation and exact sparse/final counters remain. One-second accepted models retain their original package/timeline bytes. No engine PRNG, wall time, batch size or speed enters selection.

The late fixture offers 7,967 roots and has 4,962 actual rejected publishes. Before: selected 128 roots, 17 gapped, retained activity only in the first decile. After: selected 127 roots, 28 gapped, with activity through the last decile. Root/window and lifecycle gaps are visible metadata, not actual idle or invented outcomes.

| Virtual seconds | Retained arrivals | Events | Rejection cues | Failure cues | E2E terminal cues |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0–3 | 13 | 260 | 0 | 0 | 13 |
| 3–6 | 12 | 240 | 0 | 0 | 12 |
| 6–9 | 6 | 120 | 0 | 0 | 6 |
| 9–12 | 12 | 240 | 0 | 0 | 12 |
| 12–15 | 6 | 120 | 0 | 0 | 6 |
| 15–18 | 12 | 240 | 0 | 0 | 12 |
| 18–21 | 6 | 120 | 0 | 0 | 6 |
| 21–24 | 12 | 240 | 0 | 0 | 12 |
| 24–27 | 6 | 120 | 0 | 0 | 6 |
| 27–30+drain | 14 | 192 | 8 | 24 | 14 |

Late display SHA-256 changes `dcfac11c48fe3e81b9ef45af792ad34a739de4b4c3c8b87f85911d0995ddf627` → `6888dfc5f68147a1ed786438db367d855a12a5bf88c9fb14b015bd689b412ea1`. Timeline changes `419b196d8efeeb14e0cf3effb578530b3bf6d24fa5c111f88bee292f82ed353f` → `5d436536b93734d953ad3be3fb074de48e002a508cdf7783d9f59f2454a5f2c2`. This is intentional temporal coverage change. Full before/after digests for reference/Kafka/other fixtures, all unchanged approved model/result/display/timeline digests, and deciles are in machine evidence. All 14 invariance cases preserve model/result/kernel digests across old/new and off/on/32KiB-capped modes, including seeded stochastic streams.

Caps remain 128 sampled roots, 64 events/root, 8,192 events, 256 saved frames, 128 active/pool paths and **2,097,152 canonical UTF-8 bytes including newline**. The near-limit fixture transfers **1,742,952 bytes (83.1%)**, reaches the 2,048-edge table cap and declares omitted edge updates; exact global edge totals remain. Reserved record/frame byte budgets trigger deterministic fallback before the full wire limit. An oversized 2MiB+1 manifest is rejected before allocation. The exact full 2MiB payload is not claimed as a measured runtime packet.

## Playback duration and UX

These are full wall-clock playbacks, one run/model/speed, not actual request latency. All 16 exports match canonical results; reduced motion completes statically with zero particles. The logical timeline and virtual event order do not change with speed.

| Model | Actual virtual end ms (with drain work) | 1× wall s | 2× wall s | 4× wall s | 8× wall s |
| --- | ---: | ---: | ---: | ---: | ---: |
| prompt-v1 | 997.500 | 143.190 | 71.604 | 35.805 | 17.909 |
| repository-v1 | 2488.000 | 182.251 | 91.122 | 45.572 | 22.795 |
| repository-v2 | 2263.000 | 169.192 | 84.597 | 42.307 | 21.166 |
| late-spike | 30004.500 | 255.962 | 127.982 | 64.002 | 32.002 |

Task05's historical 1×/8× baselines are 143.200/17.910s, 182.242/22.783s and 169.192/21.159s. Fresh values above agree with the unchanged approved timelines. The longer spike preview now covers later traffic. Default **4×** reduces the 143–182s approved previews to about 36–46s; 0.5/1/2/4/8× remain selectable. Show results does not wait for that animation: maximum handler 1.500ms, handler + two RAF 29.400ms. Reduced-motion Play max handler 0.400ms; final Metrics/Inspector remain exact. Final Metrics can already be read at calculation completion before the bounded replay handoff finishes.

## Offline, packaging and sizes

Node24/26 each pass **406 unit/integration tests**. Final Chromium/Firefox/WebKit E2E passes **93, zero failed/skipped/flaky**; normal standalone HTML runs with no server, external HTTP/WS/file assets or application console/CSP errors. Keyboard/axe, motion off/reduced motion, replay/reset/speed, state/Inspector/Metrics, native policy, lifecycle and approval/version regressions are covered by their stated suites. Supplemental packet and renderer runs are separate evidence, not added to that unique test count.

Lint, typechecks, final clean copied-tree offline frozen-lockfile install/typecheck/406 tests/build, two byte-identical Skill rebuilds, and official copied/linked install→isolated Node-only offline CLI validate/run/build pass. A populated development cache is needed for offline development installation; the initial cache-miss bootstrap is recorded. The installed Skill needs no source tree, installation paths, node_modules or network. One SKILL entry, references and one mjs remain the distribution shape. Existing Vite >500KB development chunk warnings do not change the fixed standalone 5MiB budget.

Same archived repository-v1 draft input for HTML comparison:

| Item | Task05 bytes | Task06 bytes | Delta |
| --- | ---: | ---: | ---: |
| Comparison HTML | 1,129,010 | 1,130,442 | +1,432 |
| Skill mjs | 1,681,075 | 1,682,507 | +1,432 |
| Viewer including encoded Worker | 1,097,223 | 1,098,655 | +1,432 |
| Decoded Worker source | 522,413 | 523,805 | +1,392 |
| CSS | 8,135 | 8,135 | +0 |

Model base64 stays 8,500 bytes. HTML delta 0.127%; mjs delta 0.085%. Both remain below 5,242,880 bytes. HTML SHA `5c2548700a06916d64521d906b1bfa3aa0edd3e358efc04542c137dceee1178c`; mjs SHA `31e25f016a5909ad1f2347d6ca314f832018e90bc7596a56196046b868bac0d0`.

New normal review HTML: [prompt v1](../../artifacts/m9-task06/after/prompt-v1.html), [repository v1](../../artifacts/m9-task06/after/repository-v1.html), [repository v2](../../artifacts/m9-task06/after/repository-v2.html), [late spike](../../artifacts/m9-task06/after/late-spike.html), [near-limit wire](../../artifacts/m9-task06/after/wire-pressure.html). [Native browser capture](../../artifacts/m9-task06/after/headed-final.png). `.probe.html` and renderer-only HTML are explicitly test instrumentation, not published models.

## Preservation and final gate

All **210 pre-change protected files** match SHA-256, including every existing M8/M9 verification record and the six accepted outputs. Original published HTML remains its accepted historical snapshot; new Viewer runtime is supplied only in separate review artifacts. Repository v2 remains HTTP/E2E 180 success, 19 failure/rejection, final queued/in-flight/unfinished 0. M8 acceptance, independent model approval/reapproval and immutable version guards are unchanged.

| Accepted output | SHA-256 | Result |
| --- | --- | --- |
| prompt/v0001/architecture.json | `d2677d6597b66639a7501711f742db93ec3fff2ca9018e0a1df7402511192db1` | PASS |
| prompt/v0001/simulation.html | `0c768741fe31f2a93f5e0db6a04a7cd56f4303dddf6139865bf44fd45527645d` | PASS |
| repository/v0001/architecture.json | `d67e4939c4129d38bae6b46d49cb51fee77f07d9ad1903d33670073643ae152b` | PASS |
| repository/v0001/simulation.html | `b1ee5a33ce9acf07124fa9283fb2d39fa880152327aa0dbebb7566f82977e3b1` | PASS |
| repository/v0002/architecture.json | `934b771172124888e19641f0a94cd46c16d15c12a6c14ce2c0a5586b0f540336` | PASS |
| repository/v0002/simulation.html | `c7625dd89b4c7f5bf2c0065db6b8fb5280be82d836d276906db73d3d93705121` | PASS |

| Classification | Outcome |
| --- | --- |
| PASS | Declared Engine/collector/transport/frame/input/heap/size budgets; deterministic sampling/fallback; canonical/hash/order/seed invariance; caps; offline three-engine E2E; packaging; protected files; actual native Chromium tab/minimize/user-pause behavior |
| FAIL | No unresolved measured-budget or application verification failure; intermediate findings above were corrected and reverified |
| NOT RUN | Native Firefox/WebKit/other-OS window transitions; their unsupported per-isolate heap and long-task/frame APIs; exact 2MiB runtime packet; unbounded/extended soak scenarios |
| Limited scope | One M4/macOS host; timing noise and browser-specific API precision; primary frames are headless, native frames diagnostic; finite 20-cycle retention tests; deterministic samples remain sparse and not statistically representative |

No new architecture/component/physics, framework or approval workflow was added. No remote push, deployment or public Release was performed. No open Task06 measured-budget blocker remains. Task07 must use this evidence, acknowledge the stated platform/coverage limits and perform final product acceptance/Release readiness under separate approval. Stop after local-main delivery and pause the goal. The final commit and clean-tree proof are in the delivery record and completion message.
