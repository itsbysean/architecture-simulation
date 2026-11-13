# M10-Task05 — UX integration and regression plan

Baseline: `e6c069adac3cbd8edb4da401d300f60a0d4b4a05`, clean local main. Branch: `verify/m10-task05-ux-regression`. Only Task05 verification, necessary scoped corrections, independent review and local-main delivery are authorized. No M9-Task07, M11, push, tag, deployment or public Release. Pause after delivery.

## Research

Use HANDOVER §9/11/14/16, M10 DESIGN/PLAN and Task01–04 reports, M9-Task06 fixed budgets/reproduction/evidence, MVP-ACCEPTANCE and DESIGN-DIFFERENCES, and visualization/renderer/playback contracts. Historical acceptance reports keep their original stage context. Current runtime has one Viewer/controller/Graph/Renderer, native panel/disclosure/form controls and final Results. Keep their owners. Do not add a clock, framework or simulation feature.

Important gaps: Firefox159 full post-interaction all-kinds axe crashed inside `runPartialRecursive`; the subcheck was explicitly excluded, not passed. Chromium CDP supplies actual isolate heap; Firefox/WebKit supplied no equivalent API. Task04 measured two-second frame/input/structural cleanup only. Saved histories are sparse; final replica occupancy is integrated, not current history. Task03 resolved a finite ResizeObserver delivery feedback sequence; Task04 final dev/standalone probes had zero warnings. Final acceptance remains deferred.

## Fixed verification matrix

Results use PASS / FAIL / PARTIAL / NOT RUN / DEFERRED. Preserve negative diagnostics. Test-only probes never enter normal HTML or approved outputs.

| Requirement | Existing evidence | New verification / method | Environment | Acceptance / limit |
| --- | --- | --- | --- | --- |
| Full first-open→explore→edit→run→play→results→export/import journey | Task02–04 full suite and feature map | Re-run final full suite; add only missing keyboard, security, reflow and lifecycle regressions | Node24/26; Chromium/Firefox/WebKit | Every existing feature reachable; no extra RUN from view controls; exact exports |
| Design integration | DESIGN tokens, reference, Task02–04 captures | Region/typography/contrast checklist; actual final screenshots, same fixed scene comparison to Task04 | 1280×720,1440×900,1920×1200,1024×768,768×1024,390×844,320px;200% text/zoom | Canvas-first regions, internal desktop scroll, accessible narrow drawers; review any >0.5% static screenshot difference |
| Automated accessibility | Standard smoke; full Chromium/WebKit all-kinds | Reproduce default Firefox failure; compare supported direct/legacy axe execution with identical full DOM/rules; final scans of kinds, sections, drawers, menus/charts | All three pinned engines | No actual WCAG A/AA violations; tool crash/incomplete audit separately recorded; no production workaround to hide a scan failure |
| Keyboard-only and visual accessibility | Existing roving graph, separators, forms/menu tests | Sequential Tab/Shift+Tab/Enter/Space/Escape flow, focus return/hidden exclusion, forced colors, actual rendered contrast and reflow | All three | Reachable controls and no trap; text≥4.5:1/UI≥3:1; no screen-reader session claim |
| Final runtime frame/input/handoff | Task06 fixed matrix; Task04 smoke | Serial three repeats at1×/4×/8× using same fixtures; charts shown, interaction phases separate; retain raw distributions/p50/p95/p99, long task/frame availability | Offline1920×1200, pinned browsers, same M4 host | READY≤2s; handoff≤4.5s; validation/load/input≤250ms; callback p95≤8ms; interval p95≤33.4ms |
| Workload/coverage/resource bounds | Task06 fixture/digest evidence | Approved3 + reference/backlog/dense/late-spike/Kafka/wire/count pressure; renderer-only128 burst separately labelled | All three, serialized bytes measured | 2MiB canonical UTF-8 incl newline;128 active/pool; one RAF; exact final counters and declared gaps |
| Long finite playback | Task06 actual full-wall baseline | Final approved3 and late-spike at4×/8×; late-spike also1×; actual natural completion, Replay/Show results/motion-off; primitive heartbeat only | Serial Chromium normal file HTML; supplemental cross-engine final/control checks | Actual wall≈logical duration/speed within prior max(2.5s,5%); identical exports; early/mid/late samples visible |
| Actual heap | Task06 separate Main/Worker off/on CDP phases | Reuse CDP debugger/GC method with final Viewer; default selection matched off/on; representative6 workloads incl near-limit wire; no profiling during frame timing | Chromium; Firefox/WebKit capability inventory | Additional used+backing ≤16MiB/thread; separate used/allocated/backing/peak/retained; unavailable API is NOT RUN |
| Repeated retention | Task06 two warmups+20 cycles | Same5 scenarios plus UI chart/panel/selection/cancellation use; final disposable WeakRef, native DOM/listener, observer/pointer/RAF/Worker/Blob ownership | Chromium actual GC/native counters; structural checks all engines | Last5−first5 median≤1MiB, slope≤64KiB/cycle; no accumulating owned resources; no inferred zero-byte destroyed isolate |
| ResizeObserver | Task03 fix, Task04 zero | Fresh fully logged dev server + normal/probe standalone viewport/panel/camera/Inspector/Results changes during replay | All three | Zero unhandled page/window/console/observer warnings; no suppression |
| Offline/CSP/escaping | Existing moved-HTML/tamper/import suite | Final file-only network denied HTTP/WS; malicious strings through new Inspector/chart/evidence paths; CSP unchanged | All three | No external dependency or execution/injection; valid/invalid import and integrity gates retained |
| Canonical and historical integrity | M8/M9/Task04 digests | Hash594 baseline files; immutable records/artifacts and approved6; explicit runtime correction exceptions only; full result/model/display/timeline comparisons | Node24/26 + all browsers | Exact canonical/hash/Worker/core contracts; no overwrite/republication |
| Build/distribution | Existing local Skill reproducibility/install tests | Fresh copied source cached offline frozen install, typechecks/tests/build; two clean Skill builds; official isolated discovery/copy/link/Node-only runtime | Node24/26; pinned pnpm/skills | No runtime source/node_modules/network dependency; same distribution shape; HTML/mjs≤5MiB |

## Execution and decisions

1. Preserve baseline before edits. Write all evidence under `artifacts/m10-task05`; adapt older scripts to new output paths rather than execute writers against historical evidence.
2. Begin with Firefox diagnostic and final-runtime heap/retention, since earlier smoke did not cover those risks. Use final shipping HTML and explicitly named probe HTML. Instrumentation is bounded and separately described; no artificial timing/GC in frame runs.
3. Resolve reproduced defects only. Add meaningful behavior regression tests for corrections. Keep contracts/budgets immutable. Record severity, cause, impact and closure.
4. Run serial frame matrix separately from other browser work, long finite wall replay, native visibility, final full suite/build/clean install, final screenshots and independent review. Re-run affected checks after any correction.
5. Deliver traceability, PASS/PARTIAL/NOT RUN distinctions, exact evidence paths and M9-Task07 input without performing that gate. Merge only when no important product blocker remains; otherwise report the blocker. Record final commit/clean tree in local post-merge receipt and pause.

Firefox/WebKit heap and native OS visibility may remain explicit platform limits. A full automated audit never establishes a screen-reader user assessment or production SLA. Reuse unchanged Engine baseline as historical evidence, and report any fresh Engine measurement separately from Viewer timings.

## Verification findings during execution

The exact Firefox post-interaction full audit still crashes with native signal11; abbreviated scripts were not fully equivalent. Full stable-state audits remain enabled and negative evidence is retained. Native zoom output and visible/full SVG name semantics were corrected. Fixed timing failures on a heavily loaded10-CPU host are not waived; baseline/current paired controls and separate interaction profiling do not establish a sole cause. Final acceptance/local-main merge stays gated on the completed report and unchanged budgets.
