# M9-Task03 verification

Date: 2026-11-12. Baseline: `4a42de85cd2ea1920242ef4739a219fc22b1650d`. Branch: `feat/m9-task03-svg-particles`. Scope: Task03 only. [Research/plan/review](../m9/TASK03.md), [renderer contract](../contracts/particle-renderer.md), [machine evidence](m9-task03-checks.json).

## Result

**PASS — bounded SVG edge particles and minimal Viewer integration implemented.** The three approved models show actual retained request/publish, return/ack and async delivery cues on the existing Canvas. Engine, Worker/visualization-v1, collector, canonical results and approval are unchanged. Full state visualization and playback/accessibility UI remain Task04/05. Product acceptance/Release remains pending Task04–07.

## Files and decisions

| Files | Responsibility |
| --- | --- |
| `packages/viewer/src/flow-timeline.ts` | Pure authoritative-event projection, identity/geometry matching, coverage fallback, ordered presentation waves and virtual cursor |
| `packages/viewer/src/particle-renderer.ts` | One RAF loop, capped reusable path pool, transform updates, pause/stop/reset/disposal API and basic reduced-motion guard |
| `packages/viewer/src/graph.ts` | Existing SVG Canvas and shared cubic geometry; qualified edge registry and renderer ownership |
| `packages/viewer/src/app.ts`, `style.css` | Existing WorkerController callback integration, lifecycle cleanup, Stop preview control, static timing/coverage legend and light particle shapes |
| Unit/integration/browser tests and `tests/helpers/particles.ts` | Fake-clock positions/order/caps, three-model regressions, native SVG/Viewer cleanup and offline review artifacts |
| Generated builder assets and local Skill mjs | Refreshed trusted inline code/CSS; same classic Blob Worker, CSP and offline packaging structure |
| HANDOVER, README, PROGRESS, M9 plan and new stage/contract/evidence documents | Current status and Task04/05 integration points |

Research initially assumed step IDs could repeat between flows. The owning validator requires globally unique model IDs. That assumption/test fixture was corrected. The renderer still uses the existing visualization-v1 qualified edge keys; no schema, DES or approval change was needed.

## Timeline, lifecycle and bounds

Only retained edge observations generate cues. Selected roots with source omissions are aggregate-only because the contract does not locate their first gap. Missing/wrong geometry also falls back per root. There is no inferred path, fabricated completion or decorative traffic.

The first moving event anchors presentation time zero. Actual virtual timestamps/ordinals remain unchanged. Equal-time cues keep ordinal order; moves for the same root use successive 120ms presentation waves, while other roots can share a wave. Actual virtual intervals between groups use 1× display time. The virtual cursor holds during staging. This is not simulated network latency. For the fixed 10ms HTTP fixture, the edge preview lasts 488 display milliseconds.

The active/pool maximum is independently capped at **128**, even if a configuration requests more. A full wave omits excess display cues and later cues of the affected root; it does not queue unlimited work or alter failures/Metrics. Source packages and authoritative counters remain intact. Hidden sprites are reused; Reset/dispose removes them. Generation tokens block old callbacks, and detached overlays stop/clear themselves. Stop also ends a preview after calculation completion.

Filled circles identify request/publish, hollow circles identify return/ack, diamonds identify async delivery and X identifies observed failed return. Node occupancy and Metrics remain final calculation values in Task03 and are labelled as such. Full queue/processing/rejection/root-terminal states are pending Task04.

## Verification

Commands use pnpm 12.18.0, Node 24.22.1 / 26.13.0 and the existing Playwright browsers.

| Check | Result |
| --- | --- |
| `pnpm exec vitest run --project unit --project integration`, equivalent Node26 entry | PASS — 309 unit + 61 integration tests on each runtime |
| `pnpm typecheck` | PASS — root and DOM/Node-free core compilation |
| `pnpm lint` | PASS — ESLint and generated type/validator/asset freshness |
| `pnpm exec playwright test --reporter=json` | PASS — 63 cases across Chromium/Firefox/WebKit; no failures, skips or flaky cases |
| New particle browser smoke | PASS — 15 cases: three models offline, repeated run/restore/reduced motion, native 128-path cap and detached/disposed cleanup |
| Exact fixed-path positions, reverse/async order and source gaps | PASS — start/middle/end, virtual-time holds, qualified IDs and no source mutation |
| Many transitions for 128 roots | PASS — exactly 128 reusable sprites at peak, never more; at most one pending renderer RAF |
| Repeated Reset/load/Stop/dispose and forced old callbacks | PASS — no revived DOM/loop; frozen API pause position and safe resume |
| Worker package → timeline/renderer → exported results | PASS — real three-model flows; canonical results and visualization digests match accepted Task02/M8 records |
| `pnpm build`, `pnpm publish:skill`, `pnpm verify:skill`, `pnpm test:install` | PASS — build, local bundle refresh, two reproducible builds, copied/linked official offline installation |
| Protected historical files and approved outputs | PASS — all 90 pre-change verification/host files unchanged; all six approved JSON/HTML byte counts and SHA-256 values match |

The browser tests verify multiple distinct transform positions on each required real edge, Metrics export, Inspector selection and zero external requests/application console errors under offline file:// CSP. Native stress reaches 128 actual SVG paths. Separate hand-authored burst input tests rendering bounds; it is not a simulation calculation oracle.

| Model | Retained movement cues | Default preview duration | Largest wave |
| --- | --- | --- | --- |
| Natural-language v1 | 316 | 38,903ms | 1 |
| Repository v1 | 400 | 39,196ms | 3 |
| Repository v2 | 385 | 34,416ms | 4 |

Timeline digests agree on Node24/26. These are presentation durations/counts, not throughput or latency. Repository v2 still has 180 successes, 19 Queue rejections and no final unfinished roots. Source sampling omits some roots, while final Metrics include all work.

## Review artifacts

These files are separate review candidates built from unchanged approved input. No published version was overwritten or newly published.

| Model | Standalone HTML | Actual Chromium capture |
| --- | --- | --- |
| Natural-language v1 | [simulation.html](../../artifacts/m9-task03/review/prompt-v1/simulation.html) | [Canvas](../../artifacts/m9-task03/review/prompt-v1/chromium.png) |
| Repository v1 | [simulation.html](../../artifacts/m9-task03/review/repository-v1/simulation.html) | [Canvas](../../artifacts/m9-task03/review/repository-v1/chromium.png) |
| Repository v2 | [simulation.html](../../artifacts/m9-task03/review/repository-v2/simulation.html) | [Canvas](../../artifacts/m9-task03/review/repository-v2/chromium.png) |

The exact same archived repository-v1 draft rebuilt with baseline assets reproduces the Task02 HTML SHA-256 before comparison. HTML: 1,093,668 → 1,106,167 bytes (+12,499; about 1.14%). Local mjs: 1,645,493 → 1,658,024 bytes (+12,531; about 0.76%). Both are below 5MiB. Per-candidate HTML/image hashes and browser versions are in machine evidence.

## Remaining work and integration points

- **Task04:** use `GraphView.particles.status.frame` (presentation time, virtual time, ordinal/staging) and `status.timeline.data` (events/exact frames/final counters) for component/edge states. Match exact aggregate frame as-of boundaries; do not derive Metrics from dots.
- **Task05:** connect the renderer's `play/pause/stop/reset/dispose` API and single frame-clock adapter to full playback controls. Current Pause/Resume remain calculation controls; only Stop/reset cleanup and reduced-motion safety are integrated. Full Speed, visibility and accessibility policy remain pending.
- Gapped roots are conservatively hidden; large traces can therefore be aggregate-only. Geometry faults/caps also omit display cues and are not simulation failures. This limit is disclosed, not replaced with invented movement.
- Preview can be much longer than calculation because of 120ms stages. Hidden-tab RAF gaps may advance the cursor on return. Task05 must implement the complete background policy.
- **Task06:** actual Worker/Main heap, frame time and long-run/repeated-run profiling remain unverified. The 2MiB data cap is not a heap limit; no final tuning claim is made here.

Review found no unresolved Task03 correctness issue or change requiring DES/approval redesign. Task04–07 were not implemented. No remote push, deployment or public Release was performed.
