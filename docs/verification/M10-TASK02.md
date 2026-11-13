# M10-Task02 — Studio Workspace verification

Date: 2026-11-13 (Pacific/Auckland). Baseline: `05ba05c490f644260eaa55afdda4e406b71e2872`, clean local main. Feature branch: `feat/m10-task02-studio-workspace`. Scope: Task02 Research → Planning → Implementation → Independent Review → Verification → local-main delivery only. Task03+, M9-Task07, M11 implementation, remote push, deployment and public Release are excluded.

## Result and prerequisite gate

**PASS — the production Viewer uses a viewport Studio Workspace with resizable/collapsible panels and responsive access.** Task01 required documents, tokens, icons, reference SHA-256, machine PASS and browser evidence were verified before implementation. Its historical verifier/report were not rewritten. [Research/implementation plan](../m10/TASK02.md), [design contract](../m10/DESIGN.md), [machine checks](m10-task02-checks.json), [baseline](../../artifacts/m10-task02/baseline.json).

This completes the Workspace stage, not final M10 design or MVP acceptance. Existing Node/Edge cards, geometry/layout algorithm, particle/clock, Inspector content and Results data remain. Final graph/camera work is Task03; Inspector/KPI/chart/navigation refinement is Task04; full integrated regression is Task05. M9-Task07 remains deferred.

## Files and ownership

| Files | Responsibility and changes |
| --- | --- |
| `packages/viewer/src/workspace.ts` | View-only shell, preferred/effective panel sizes, collapse, keyboard/pointer resize, responsive modes and one native modal wrapper. No model, calculation, Worker or renderer reference. |
| `app.ts` | Place existing controls, forms, GraphView, ReplayView and ResultsView into the shell. Add navigation, one delegated dynamic Explorer, compact visible virtual/state labels, Export/More and Canvas disclosures. Keep original state guards, callbacks and calculation/playback operations. |
| `style.css` | Replace the page/workbench layout with the approved token-based Studio; independent scroll, grid, control/focus/forced-color rules, rem HTML typography and responsive reflow. Keep existing graph/particle shapes and geometry. |
| `icons.ts` | Trusted local twelve-kind SVG paths from Task01; Explorer icons only. No image/font/library network dependency. |
| Workspace unit/browser tests; existing browser navigation helpers | Size/mode/key rules, real pointer cancellation, focus/dirty forms, moving/paused replay, fallback, 200 nodes/200% text and actual Studio routes for old functionality. Assertions remain; obsolete below-diagram Inspector expectation becomes the approved drawer behavior. |
| Generated builder assets and local Skill mjs | Package the current Viewer with the same standalone template/CSP and reproducible local single-mjs distribution. `skill-package publish` updates the local directory only; no remote publication. |
| `scripts/m10-task02-{review,browser,audit}.mjs` | New review files, separately labelled probe measurement, screenshots and preservation audit. No test probe is shipped in normal HTML/Skill. |
| Current HANDOVER/README/PROGRESS and new stage documents | Accurate current stage and next gate. Historical M8/M9/M10-Task01 evidence remains unchanged. |

## Workspace and panel behavior

Toolbar: brand, model title/version and read-only approved/draft badge; primary Run; existing Play/Pause/Resume/Replay, speed and Show results; Export and More. Contextual consolidation is deferred to Task04. More retains Stop, both resets, Restore Original, Import, Motion and notices/licenses. Calculating Stop and replay Pause use their existing methods. Outside clicks close toolbar disclosures; native controls keep their names and focus.

Left: Overview, Traffic & Workload, Configuration, Assumptions; dynamic twelve-kind Component Explorer before compact model information. Full name/disclaimer/hashes are expandable, with seed/duration visible. Traffic and simulation groups share the **same ParameterForm**; navigation hides groups without dropping values or Apply/Discard changes. All workloads still execute. Source/limitation/assumption bounds and full JSON export remain. Explorer uses one delegated listener and the existing selected component ID/guard.

Center: existing SVG/GraphView inside a flexing dotted-grid scroll surface. Compact calculation/replay status and current virtual/computed end stay visible. Canvas tools contains existing pan/zoom/displayed-flow controls and legend. Playback details retains precise virtual/presentation timing, coverage, help and exact saved aggregates. A visible state-only live region announces meaningful transitions and unavailable replay; equal text is not rewritten every frame. Final Metrics remain independent of replay.

Right: existing component selector, connected-edge selector, exact saved state, sampled roots/events, configuration and provenance. Bottom: existing complete ResultsView below Canvas only, including HTTP/Root E2E scope, all counts/latencies/throughput, copy outcomes, time series/pagination, components, broker/partition/replica tables and inspection signals. Both panes scroll internally. No data/table/chart is replaced with reference example values.

| Panel | Default | Expanded range / collapse |
| --- | ---: | --- |
| Left | 208px | 192–304px; collapsed48px |
| Inspector | 280px | 264–384px; collapsed48px |
| Results | 176px | 144–360px; collapsed48px |

Actual maxima also protect the available Canvas: horizontal shell overhead48px plus Canvas borders, drawing width target560px; vertical available space reserves the measured Canvas header plus drawing target360px. Preferred sizes survive viewport constraints. Results cannot be expanded so far that the desktop drawing disappears. The 60px minimum toolbar may grow with enlarged text; constrained layouts reflow rather than clip controls.

Pointer handles capture one pointer; end on matching pointerup/cancel/lostcapture, mode change or disposal. An unrelated pointer cancellation does not end the drag. No document-wide move listener or second RAF. Keyboard separator: arrows8px, Shift32px, Home/End actual bounds, Enter collapse; double-click default. Native expand buttons restore panes. Focus moves to the visible rail before hiding content. Hidden pane controls leave the tab order. No persistence is added.

Responsive modes: full Studio at≥1200px/≥680px high; compact left rail/Inspector drawer at900–1199px or constrained height; both side panes through toolbar launchers/native modal below900px. Only one modal wrapper opens at once; the same pane/form instances move into it. Native modal semantics own Escape and focus containment. Breakpoint changes restore pane membership and move focus to the corresponding visible control if its old pane/invoker becomes hidden. At320px/short/high-text layouts, document scrolling is allowed to keep controls readable. Results stays below Canvas.

## Existing features and state preservation

DESIGN §9's35 feature rows remain available. Run/Stop, prepared playback, speed, Show results, motion policies and both resets preserve the existing controller/renderer semantics. Import/export, exact architecture bytes, UNREVIEWED edits, validation, post-Run locks and Restore Original retain their guards. Component/connected-edge/sample inspection and all final/copy/time-series Metrics remain. No approval/publication action is added.

Panel resize/collapse/navigation does not call DES, rebuild GraphView or clear selection/form data. The same SVG coordinate system and edge registry remain; moving particles stay on their unchanged edge geometry. Tests compare paused particle transforms/cursor/state across panel actions and preserve exactly one Worker RUN for the prepared replay. New Run/reset/import/restore/dispose retain existing generation/run guards.

## Independent review and resolved findings

[Independent review and closure](../../artifacts/m10-task02/review.md) found three P2 issues, fixed and independently checked as closed:

1. Width calculation undercounted shell spacing36px vs48px. Fixed actual padding/gaps plus two border pixels; browser test at1200px/max panes checks actual drawing width≥560px.
2. Reduced-motion wording claimed final before data existed. Final label now requires prepared data and completed state; initial/reset remain neutral.
3. Unavailable replay and live state were hidden in closed details. The visible badge now reports fallback and owns state-only announcements, guarded against equal-text updates.

A final boundary review also found that a short viewport with maximum Results height could shrink the drawing. Flow layout now reserves measured Canvas minimum plus Results height; native1440×500 and390×844/max360px Results tests pass. The same reviewer confirmed this fix introduces no extra loop or simulation state.

The reviewer found no core source change or Task03+ scope expansion and reviewed breakpoint focus handling. Main verifies browser/measurement/generated evidence. Intermediate test issues were corrected: More's nested notices required a direct-child summary selector; installation tests initially used the old local Skill because build creates staging only, so the local distribution was refreshed; the long-title fixture exceeded the existing120-character limit and was corrected. None required a contract change. A probe initially waited for a hidden diagnostic to become visible; it now waits for its attached state. These failed intermediate runs are not presented as final passes.

## Tests and regression

| Check | Result |
| --- | --- |
| Task01 mandatory gate | PASS before code changes; reference SHA `1539ab8db5f6365cca19a90954c743055714f31f8cf9af7232d2a1945c19635b` unchanged |
| Full lint + generated freshness, core/root typechecks, build | PASS; existing Vite large-development-chunk warning remains, standalone budget is separate |
| Node24.22.1 and Node26.13.0 unit/integration | PASS —412 each, including6 new layout/key tests and the approved three-model canonical/model/display/timeline regressions |
| Chromium158.0.8127.18 / Firefox159.0 / WebKit27.2 | PASS —123 E2E, zero failed/skipped; native Worker, offline moved HTML, copied Skill after installation removal, all12 kinds/seed variants, editing/approvals, Metrics/Inspector, playback/motion/visibility policy and cleanup |
| Workspace native cases | PASS — pointer and keyboard all three panels, max/min/collapse, unrelated/correct pointer cancellation, hidden focus, dirty values, modal/breakpoint focus, dynamic Explorer/graph sync, moving/paused replay, fallback final export |
| Viewports/text | PASS —1280×720,1440×900,1920×1080,1024×768,768×1024,390×844,320×720; valid long-name200-component model and200% HTML text; no horizontal document overflow |
| Keyboard/axe | PASS — desktop, paused replay and modal audits; native names/focus/resize paths. No screen-reader user session is claimed |
| Canonical results and calculation hashes | PASS — approved prompt v1/repository v1/v2 preserve historical result, model, display and timeline digests. Panel interactions do not change them |
| Repository v2 | PASS —HTTP/Root E2E180 succeeded,19 failed/rejected, final backlog/in-flight/unfinished0 |
| Immutable records/artifacts | PASS —360 protected tracked files plus210 inherited historical rows, including six approved outputs; historical reports not rewritten |
| Skill reproducibility | PASS —two clean builds and updated local distribution byte-identical; copied source-free offline CLI/browser checks pass |
| New review HTML integrity | PASS — normal files match their recorded SHA/bytes, current trusted JS/CSS and exact embedded input model bytes |
| Core ownership | PASS —Engine/contract/CLI, Worker/controller/protocol/collector/transport, Graph/FlowTimeline/Renderer/projection, forms/model and ResultsView sources unchanged; decoded Worker SHA identical |

Commands and exit evidence: [Node24](../../artifacts/m10-task02/unit-node24.log), [Node26](../../artifacts/m10-task02/unit-node26.log), [E2E](../../artifacts/m10-task02/browser-e2e.log), [lint](../../artifacts/m10-task02/lint.log), [typechecks](../../artifacts/m10-task02/typecheck.log), [build](../../artifacts/m10-task02/build.log), [Skill](../../artifacts/m10-task02/skill.log).

## Performance, offline and size

[Raw measurements](../../artifacts/m10-task02/browser-metrics.json) use serial offline file:// runs on the recorded M4/macOS host: three approved models plus the200-node dense fixture in each browser, one2-second sample at default4× per case. Timing/probe code exists only in `.probe.html`; normal review HTML uses the shipping template. Application RAF count excludes finite test-only two-frame observations. Report callback CPU, RAF intervals and input+two-frame timing separately; no GPU paint or heap inference is made.

<!-- METRICS -->
| Browser | Max READY ms | Worst callback p95 ms | Worst interval p95 ms | Max input +2RAF ms | Cleanup |
| --- | ---: | ---: | ---: | ---: | --- |
| chromium | 105 | 2.8 | 16.8 | 35.2 | 0 RAF/observer/particle/drawer |
| firefox | 222 | 4 | 18.5 | 35 | 0 RAF/observer/particle/drawer |
| webkit | 173 | 5 | 18 | 34 | 0 RAF/observer/particle/drawer |
<!-- /METRICS -->

Each of12 runs repeats20 panel cycles. DOM counts remain stable, paused cursors stay frozen; after disposal pending application RAF, owned ResizeObserver, particle DOM and modal wrapper counts are0. Existing renderer-only E2E reaches128 active/pool; source limits remain128 and data≤2MiB. Authoritative global counters remain exact; omitted detailed frames/tables retain declared fallback. These structural checks do not claim a fresh per-isolate heap profile.

Same-input comparison: Task06 archived repository-v1 draft. HTML1,130,442→1,154,595 bytes (+24,153;2.14%). Skill mjs1,682,507→1,706,744 (+24,237;1.44%). CSS8,135→16,295 (+8,160). Exact sizes/hashes and Viewer/decoded-Worker breakdown are in machine checks. All normal review HTML and mjs remain below5,242,880 bytes. No official image/screenshot, external font/icon/CSS framework or new dependency is embedded. Strict hash CSP, no connect, Blob Worker and offline file-only execution remain.

Task06 reference budgets remain≤2s READY,≤250ms interaction,≤8ms callback p95 and≤33.4ms interval p95; the stated sample passes them. This is a Task02 regression smoke at1280×720, not a controlled rerun of the full Task06 matrix at1920×1200. Actual Main/Worker heap, long-duration soak and full M10 performance validation remain Task05. Existing Firefox/WebKit native OS visibility and unsupported heap-API limits remain disclosed; synthetic visibility policy tests are not new native OS evidence.

## Review HTML and actual screens

Normal offline files: [prompt v1](../../artifacts/m10-task02/review/prompt-v1.html), [repository v1](../../artifacts/m10-task02/review/repository-v1.html), [repository v2](../../artifacts/m10-task02/review/repository-v2.html), [dense stress](../../artifacts/m10-task02/review/dense.html). Original six published outputs are preserved snapshots and were never overwritten.

[Default Studio](../../artifacts/m10-task02/screenshots/chromium-default.png), [left collapsed](../../artifacts/m10-task02/screenshots/chromium-sidebar-collapsed.png), [Inspector collapsed](../../artifacts/m10-task02/screenshots/chromium-inspector-collapsed.png), [Results collapsed](../../artifacts/m10-task02/screenshots/chromium-results-collapsed.png), [resized](../../artifacts/m10-task02/screenshots/chromium-resized.png), [playing](../../artifacts/m10-task02/screenshots/chromium-playing.png), [final results](../../artifacts/m10-task02/screenshots/chromium-final.png), [small laptop](../../artifacts/m10-task02/screenshots/chromium-laptop.png), [narrow](../../artifacts/m10-task02/screenshots/chromium-narrow.png), [narrow Inspector](../../artifacts/m10-task02/screenshots/chromium-narrow-inspector.png). Firefox equivalents are included. WebKit functional/layout/CSP checks pass; its screenshot-helper stylesheet conflicts with strict CSP, so no new WebKit capture is claimed.

Compared with the [official image](../m10/reference/psim-studio-viewer.jpg), the full-width compact toolbar, left navigation/Explorer, largest central dotted Canvas, right Inspector, central bottom Results, panel proportions, light surfaces, spacing and system typography are implemented. No example metric/chart/delivery guarantee is copied. Actual nodes still use the original190×78 cards/linear level positions and may require existing pan controls; full fit/camera/card/edge refinement is explicitly Task03. Existing detailed Metrics/form presentation is intentionally retained for Task04.

## Reproduction and next gate

From repository root (browser host permission may be needed on macOS):

```sh
node scripts/generate-assets.mjs
node scripts/skill-package.mjs publish  # local distribution only
node scripts/skill-package.mjs verify
node scripts/m10-task02-review.mjs
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers pnpm exec playwright test --workers 3
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m10-task02-browser.mjs
node scripts/m10-task02-audit.mjs
```

The audit consumes the archived logs listed above. Do not rerun old M8/M9/M10-Task01 evidence writers or point output at accepted versions. Workspace logic uses named Grid areas/minimum intrinsic sizes, dvh with vh fallback, native unanimated modal semantics, bounded pointer capture and no extra RAF. It uses no experimental swipe/animation dependency. Source guidance: [WAI splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/), [MDN native modal](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal), [MDN pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture).

After local-main delivery, pause and await Task03 approval. M9-Task07 stays deferred. No remote push, deployment or public Release was performed. Final commit/worktree proof is reported in the completion message and the [local delivery record](../../artifacts/m10-task02/delivery.json); this report does not grant final product acceptance.
