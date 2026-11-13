# M10-Task01 — Studio Viewer design verification

Date: 2026-11-13 (Pacific/Auckland). Baseline local main: `18bdc68c32ee061ce0780e135fd9a9b300a0a32d`. Feature branch: `feat/m10-task01-studio-design-spec`. Scope: Research → Design Specification → Planning → Independent Review → Verification → local-main merge, **Task01 only**.

## Result and boundaries

**PASS — Studio design system, feature mapping and implementation plan are specified.** This is design/document acceptance, not a production Studio implementation or final MVP decision. M1–M8 and M9-Task01–06 technical results remain accepted. M9-Task07 is deferred; M10-Task02–05 are not started. No remote push, deployment or public Release.

Deliverables:

- [DESIGN.md](../m10/DESIGN.md): workspace, interaction/state rules, exact design tokens, twelve-kind icons, cards/edges, data-backed Inspector/Results, responsive/accessibility and complete existing-feature mapping.
- [PLAN.md](../m10/PLAN.md): Task02–05 dependencies, scope, exclusions, acceptance/tests, visual comparison and retained performance gates.
- [Official reference](../m10/reference/psim-studio-viewer.jpg) and [provenance](../m10/reference/README.md): exact user attachment, 1280×720 JPEG, 164,300 bytes; SHA-256 `1539ab8db5f6365cca19a90954c743055714f31f8cf9af7232d2a1945c19635b`.
- [tokens.json](../m10/tokens.json), [icons.svg](../m10/icons.svg), [static offline prototype](../m10/prototype/studio.html) and [scope/readme](../m10/prototype/README.md).
- Current HANDOVER/README/PROGRESS point to this design gate. Historical M8/M9 verification reports and all product source/generated assets remain unchanged.

## Research: actual baseline and design implications

| Inspected source/evidence | Verified behavior / implication for Studio |
| --- | --- |
| HANDOVER §9/§13/§16, README, PROGRESS; M9 plan and Task01–06 reports | Request-based particles and playback are implemented; Task06 technical measurement is complete. Some HANDOVER current-status text still said Task05/Task04 or final performance pending. Only current status/target sections were corrected; historical reports remain intact. Final product acceptance is a separate deferred gate. |
| `packages/viewer/src/app.ts` | Viewer owns draft, Worker, Graph, Results and Replay; controls currently share a long header. Forms, metadata and results occupy a vertically scrolling page. Reuse these owners/views rather than rebuild state management. |
| `style.css`, `graph.ts` | Current workbench columns 255px / flexible / 310px, central diagram 28rem high, Results below full workbench; side panes scroll. Cards are 190×78 with dense 10–13px text. Hierarchical ID-sorted layout uses 235px columns/112px rows and honors supplied positions. Curves already share geometry with particles. Existing zoom 25–200%, pan buttons and keyboard node selection exist; drag pan/Fit/direct edge selection do not. |
| `controller.ts`, `protocol.ts`, `visualization-transport.ts`; visualization-v1 | Canonical result arrives before bounded completed-run replay data. WorkerController owns run/sequence guards and receipt; ready data survives Worker release. No live particle stream or new transport is needed for Studio. |
| `flow-timeline.ts`, `particle-renderer.ts`; renderer/playback contracts | Existing single RAF/clock, deterministic 120ms staging waves, 128 active/pool cap, generation guards, reduced motion and visibility policies remain. 1× 143–182s approved-model previews reflect staging, not latency; default remains 4×. Panel design does not alter timing/order. |
| `replay-state.ts`, `replay-view.ts`, GraphView replay projection | Cursor selects an exact saved frame by time+ordinal; values are held without interpolation. Last sampled/staged event can describe an older observation, not current occupancy. Final Metrics are independent. Labels must retain those distinctions. |
| `results-view.ts`, result types | HTTP/E2E final scopes; success/failed latency, arrival/drain throughput, message copies, component/broker/partition/replica tables, time series with 200-row pagination, heuristic signals and partial/cutoff banners all exist. Every function has a new destination. |
| `forms.ts` and draft/app editing path | Numeric/distribution edits use shared validation, pending Apply/Discard guards and post-Run locks. Apply clears stale results and marks UNREVIEWED. Import/export exact bytes, Restore Original and resets stay distinct. Do not create UI approval or silently widen editing to routes/kinds. |
| `packages/contract/src/generated/architecture.ts`, `visualization.ts`; Engine broker/resource code | Twelve actual kinds; Processor and External Service differ. Queue backlog includes pre-ack reservations; dispatch removes backlog into in-flight. Kafka is the simplified Event Stream preset, with static partition owners and per-partition capacity. Pub/Sub has subscription lanes. No retries, offset commits/rebalance or delivery guarantee is available. |
| `SimulationResult.snapshots` vs `VisualizationData.frames` | Canonical snapshots have component active/queued and global copy counts. Selected-broker charts require retained visualization broker tables; sparse/missing history must be disclosed or omitted. Full final partition/replica metrics do not provide arbitrary current per-partition/replica history. |
| Builder `index.ts`, generated assets and Skill package | One embedded standalone HTML, trusted CSS/JS hashes, classic Blob Worker, no network; no external fonts/icons. New design assets are docs only and do not enter the bundle in Task01. |
| Task06 report, fixed plan, machine checks and artifacts | Retain 5MiB HTML/mjs, 2MiB wire, 128 particles/pool, one RAF, frame/input/heap/retention budgets and exact platform limits. Baselines are recorded in M10 PLAN; no fresh production performance claim is made. |

The official image is a visual authority only. Its numbers/curve/configuration are not an oracle. Unsupported at-least-once delivery is excluded. The reference's Queue fullness and final outcomes must not be presented as one simultaneous authoritative state.

## Design decisions and feature preservation

The fixed workspace is Toolbar / left Simulation+Explorer / central Canvas / right Inspector / Results under Canvas. Defaults: 60px toolbar, 208px left, 280px right, 176px Results, 12px gaps; 216×136 logical node cards. Panels have bounded resize/collapse, independent scroll and keyboard equivalents. Canvas is the largest desktop pane; narrow/high-zoom layouts reflow instead of clipping controls.

System typography, concrete sRGB CSS tokens and twelve locally authored inline SVG symbols define the visual foundation. Kind accents are separate from operational badge text/shapes. “Generic Service” is a presentation label for actual Processor; Kafka label requires its preset. No new kind or resource capacity is invented.

DESIGN §9 maps all existing actions and data: Run/Stop, prepared Play/Pause/Resume/Replay, both resets, Show results, five speeds, motion policy, Restore Original, imports/exports, forms, hashes, provenance, assumptions, node/edge inspection, samples, exact counters and every result table/chart/signal. Dirty forms retain Apply/Discard and locks. New direct edge selection, camera drag/Fit and resizable panes are explicitly later presentation work.

Run remains primary. One contextual playback control reuses current lifecycle states; calculation Pause/Resume remains available with accurate labels. Stop retains its live-DES vs prepared-preview behavior. No approval button or browser publication/HTML export is added. Saved state has its as-of stamp; final canonical Results and whole-run sampled records remain clearly labelled. Optional charts require real retained values and accessible tables.

## Independent review and corrected findings

A separate read-only reviewer checked the design/plan/tokens/icons/reference/prototype against the request and current runtime ([review/closure record](../../artifacts/m10-task01/review.md)). It confirmed ownership separation, complete feature mapping, twelve-kind feasibility, shared geometry, explicit semantics and preserved 349 baseline files. The reviewer used the working-tree snapshot; there was no immutable external review packet. It did not claim browser or production E2E coverage.

| Finding | Cause / impact | Resolution |
| --- | --- | --- |
| M10-R01, P2 | Muted `#64748b` was only 4.233:1 on surface-alt and 4.445:1 on workspace background, below the design's 4.5:1 text requirement | Darkened to `#5b6b80` in tokens, DESIGN and embedded prototype CSS. All declared text/kind/control color pairs are checked from actual values by the verifier. |
| Static preview narrow-screen scan | Overflowing left/drawing regions lacked a keyboard scroll path | Let the stacked left region grow; make the actual two-dimensional drawing region labelled/focusable. Re-ran all 12 browser/viewport checks. |
| WebKit screenshot helper | Playwright capture injects helper CSS that strict CSP rejects; it was not a product stylesheet failure | Kept CSP unchanged. WebKit offline/layout/keyboard/axe checks pass without screenshot helper; provide Chromium/Firefox captures. Initial diagnostic is disclosed, not counted as a clean WebKit capture. |

The correction and final evidence delta were verified by main/automation; the reviewer role does not perform iterative re-review. The final source/byte checks include the corrected documents. Review applies only to Task01 specification; production feasibility and performance must still pass Task02–05 tests.

## Verification results

[Machine checks](m10-task01-checks.json), [pre-edit manifest](../../artifacts/m10-task01/baseline.json), [browser rows](../../artifacts/m10-task01/browser-checks.json), [browser reproduction](../../artifacts/m10-task01/browser-check.mjs), [integration log](../../artifacts/m10-task01/regression.log), [lint log](../../artifacts/m10-task01/lint.log). Run from repository root:

```sh
node docs/m10/verify.mjs
NPM_CONFIG_CACHE=/tmp/psim-npm-cache npx --offline -y pnpm@12.18.0 lint
NPM_CONFIG_CACHE=/tmp/psim-npm-cache npx --offline -y pnpm@12.18.0 exec vitest run --project integration tests/integration/playback.test.ts tests/integration/particles.test.ts tests/integration/visualization.test.ts
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node artifacts/m10-task01/browser-check.mjs
git diff --check
```

| Check | Result / scope |
| --- | --- |
| Reference preservation | PASS — exact attachment bytes/SHA above; no crop, re-encode or redraw |
| Existing tracked files outside current-status docs | PASS — all 349 pre-edit protected files match SHA-256, including production packages, generated assets, Skill and tracked historical records. An additional 210 historical protection rows are verified against accepted Task06 digests, including the six published outputs |
| Six approved JSON/HTML | PASS — six hashes match pre-edit manifest and Task06 evidence; published outputs never rebuilt/overwritten |
| Canonical/model/display/timeline regressions | PASS — 13 existing integration tests in three files; three approved models retain historical calculation/result/display/timeline hashes through speed, pause/resume, reset/replay, Show results, reduced motion and fallback; Engine unchanged |
| Repository v2 outcomes | PASS in existing integration regression — HTTP/E2E 180 success, 19 failure/rejection; final backlog/in-flight/unfinished 0 |
| Tokens/icons/mapping/links | PASS — 12 kind symbols, embedded token/symbol agreement, 49 contrast pairs, 118 local links and 35 feature-mapping rows |
| Static preview, file:// offline | PASS — Chromium 158.0.8127.18, Firefox 159.0, WebKit 27.2; four viewports each (1280×720, 1440×900, 390×844, 320×720); zero external requests/application errors or axe violations |
| Static preview keyboard | PASS — keyboard activation of skip link focuses Architecture; native details toggles with Space; labelled drawing scroll region. Simulation controls intentionally disabled; no runtime interaction claim |
| Static preview CSS/CSP | PASS — one hash-authorized embedded style, zero scripts/style attributes/external assets/active particles. Native SVG shapes/icons render; CSP is not weakened |
| Desktop composition | PASS — all three browsers: Canvas 756×448 at 1280×720; 916×628 at 1440×900; 208px left, 280px Inspector, 176px Results, 60px toolbar; no desktop document overflow |
| Static preview size | 20,519 bytes; production HTML/mjs/CSS/Worker are unchanged (zero-byte delta) |
| Lint / generated freshness / whitespace | PASS — full `pnpm lint` (ESLint, generated types/validators/assets freshness) and `git diff --check` |

No fresh full runtime browser suite, performance profile, installation or source-free Skill rebuild is needed for unchanged production bytes. Task06 results are retained as historical evidence, not represented as new Task01 runs. This stage's 12 browser cases test only the optional static preview. Screen-reader user testing, production panel resize/camera, interactive charts and final visual/performance acceptance are not performed here.

## Visual comparison and artifacts

[1280×720 Chromium capture](../../artifacts/m10-task01/screenshots/chromium-reference.png), [1440×900 desktop](../../artifacts/m10-task01/screenshots/chromium-desktop.png), [Firefox reference-size capture](../../artifacts/m10-task01/screenshots/firefox-reference.png), [narrow preview](../../artifacts/m10-task01/screenshots/chromium-narrow.png).

Compared with the official image: the same five-region composition, compact Run-first toolbar, dotted white Canvas, larger icon cards, blue/orange/purple/green kind accents, curved directed/dashed edges and central KPI hierarchy are present. Placeholder values, empty chart and static/no-running labels deliberately replace the image's example results. Node positions illustrate the repository shape; they do not replace the deterministic production layout. The preview uses stacked small-screen sections, not the future production drawers/resizers. No photograph-level pixel match or implemented animation claim is made.

## Remaining work and delivery

Task02 implements the viewport shell and panel behavior; Task03 implements production cards/shared edge geometry/camera/selection; Task04 completes Inspector/contextual controls/Results; Task05 verifies integrated UX, visual comparison, existing performance gates, offline/CSP and reproducible distribution. Each requires later approval. See PLAN for the full test matrix and limits, including unmeasured native Firefox/WebKit OS visibility and unavailable heap APIs from Task06.

Final product acceptance/Release remains on hold; **M9-Task07 is deferred**. Task01 does not move this work to Future phases. No production redesign or new approval contract was implemented. Local-main delivery and final worktree proof are recorded in [delivery.json](../../artifacts/m10-task01/delivery.json) and the completion message. Pause after Task01 and wait for the next instruction.
