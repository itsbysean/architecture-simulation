# Implementation progress

Date: 2026-11-16. Scope: MVP milestones M1–M10; §15 Future phases are excluded. M1–M8 technical verification and M9-Task01–06 are complete. The user accepted M10 as PASS WITH LIMITATIONS and authorized M9-Task07 final acceptance from `742762d7ca5b375ae9aa379b4ce3d8a41aed2cdc`. Product acceptance is not yet complete; no public Release is authorized.

## Current stage — M9-Task07

[Research/execution plan](m9/TASK07.md), [final acceptance](verification/M9-TASK07.md), [release checklist](release/MVP-RELEASE-CHECKLIST.md). Three models have fresh actual user approvals, immutable publication, Node24/26/oracle/full M8 equality and nine three-browser offline shipping-HTML journeys. Actual repository+combined-input use and two-path v1→v2 reapproval/version preservation pass. M8 R-01/R-02 are resolved by M9 particles and final M10 Studio. Final readiness is READY WITH LIMITATIONS from the whole workflow; final independent review PASS permits authorized local-main delivery. M10 accessibility/heap/native/loaded-host evidence remains scoped and unchanged. No public action or M11 work is authorized.

## Completed stage — M10

M10-Task01 design specification is complete: [DESIGN](m10/DESIGN.md), [PLAN](m10/PLAN.md), [official reference](m10/reference/README.md), [static preview](m10/prototype/studio.html) and [verification](verification/M10-TASK01.md). Task01 was documentation/design work. All existing Viewer functionality has a Studio placement. Task02 implements the Workspace shell; Task03 refines cards/edges and view-only camera interactions; Task04 refines Inspector, contextual playback and Results. Engine/Worker and playback contracts remain intact. Six approved outputs and historical M8/M9/M10 records are preserved.

| Task | Status | Next gate |
| --- | --- | --- |
| M10-Task01 | Complete — design only | Independent review, verification and local-main delivery recorded in its report |
| M10-Task02 | Complete | [Research/plan](m10/TASK02.md), [verification](verification/M10-TASK02.md); viewport shell, native panel resize/collapse/drawers, existing-feature regression and standalone review HTML |
| M10-Task03 | Complete | [Research/plan](m10/TASK03.md), [verification](verification/M10-TASK03.md); twelve-kind cards, exact saved state, shared curves, camera, selection and ResizeObserver fix |
| M10-Task04 | Complete | [Research/plan](m10/TASK04.md), [verification](verification/M10-TASK04.md); kind-specific Inspector, exact saved/current vs final data, contextual playback, Results KPI/navigation and truthful charts |
| M10-Task05 | Complete — PASS WITH LIMITATIONS | [Plan](m10/TASK05.md), [evidence](verification/M10-TASK05.md); 351 comparable-host performance runs and174 browser cases pass; declared tool/platform limits remain |
| M9-Task07 | Complete — READY WITH LIMITATIONS | Actual three approvals/artifacts and final independent review PASS; local-only delivery |

M10 is complete on local main. Task05 final comparable-host gates pass, with earlier contention failures preserved; the user has accepted its disclosed limitations. Task07 now has separate authorization. M11, remote push, Git tags, deployment and public Release remain excluded. Task01 design/verification and historical M8/M9/M10 records remain unchanged.

## Planned milestone — M11

The user assigned framework-independent Scheduled Job support to **M11**. [Milestone note](m11/README.md) records the direction and topics for later research: triggers, overlap/concurrency, multiple instances, job metrics and contract compatibility. M11 is **not started**; policies, task scope and implementation still require a separate instruction. Task07 authorization does not include M11.

## Completed technical stage — M9

The current user instruction resolves the scope recorded in the historical M8 entries below. Bounded request-driven particles are required for the MVP. Unlimited continuous simulation/rendering remains excluded. M8 technical completion does not mean final product acceptance.

| Task | Status | Evidence or next gate |
| --- | --- | --- |
| M9-Task01 | Complete — documents only | [Research](m9/RESEARCH.md), [plan](m9/PLAN.md), [verification](verification/M9-TASK01.md); HANDOVER §9/§13/§14/§16 restored; existing M8 evidence and six artifacts preserved |
| M9-Task02 | Complete | [Contract](contracts/visualization-v1.md), [research/plan](m9/TASK02.md), [verification](verification/M9-TASK02.md); authoritative lifecycle observations, deterministic bounded collector and validated Worker handoff |
| M9-Task03 | Complete | [Renderer contract](contracts/particle-renderer.md), [research/plan](m9/TASK03.md), [verification](verification/M9-TASK03.md); bounded SVG edge cues, virtual/presentation stages and lifecycle cleanup |
| M9-Task04 | Complete | [Research/plan](m9/TASK04.md), [verification](verification/M9-TASK04.md); lifecycle cues, exact saved frame/counters and bounded sampled Inspector |
| M9-Task05 | Complete | [Research/plan](m9/TASK05.md), [playback contract](contracts/playback.md), [verification](verification/M9-TASK05.md); one clock/lifecycle, speed, Show results, reduced motion and manual visibility resume |
| M9-Task06 | Complete | [Plan](m9/TASK06.md), [reproduction](m9/TASK06-REPRODUCE.md), [verification](verification/M9-TASK06.md); measured Engine/collector/transport/frame/heap budgets, spread sampling, native visibility, offline three-browser E2E and reproducible packaging |
| M9-Task07 | Complete | Three model approvals/final integrations/independent review pass; readiness READY WITH LIMITATIONS |

Task01 changed documents only. Task02 adds the display contract/collector/transport and refreshes local embedded assets/Skill packaging. Task03 adds bounded existing-edge particles, shared geometry, Stop/reduced-motion safety guards and cleanup. Task04 adds lifecycle cues, exact saved counters and sampled Inspector records. Task05 integrates playback/accessibility with the same Renderer clock. Task06 measures performance/memory and fixes temporal sampling bias and duplicate finalization work; all declared measured budgets pass. Task07 final-runtime gates and independent review pass with final READY WITH LIMITATIONS. Public Release remains unapproved. Approved models/published HTML and historical M8 records remain intact. The entries below retain their original stage context. See the current [HANDOVER](../HANDOVER.md) for requirements.

## M1–M8 historical progress

## M1 — Foundation and contracts

| Task | Status | Evidence |
| --- | --- | --- |
| M1-Task01 | Complete | Pinned pnpm workspace and lockfile, strict TypeScript, Vite/Vitest/Playwright, Node 24/26 CI matrix, development viewer startup |
| M1-Task02 | Complete | Local Draft 2020-12 schema, generated types, all twelve kinds, distribution/traffic unions, valid and invalid fixtures |
| M1-Task03 | Complete | Strict parsing, references/kinds, combined DAG, nested/path work limits, broker capacity multipliers, traffic and sample estimates |
| M1-Task04 | Complete | Canonical JSON, portable SHA-256, hash scope, set/step ordering, review hash checks, independent SHA vectors |
| M1-Task05 | Complete | Shared fixture inventory and result types, 20-node reference fixture, benchmark conditions, AST dependency tests and DOM/Node-free core typechecks |

M1 verification covers contracts and development startup. It does not demonstrate simulation accuracy, offline distribution, installation, or performance acceptance. The original HANDOVER.md remains the design baseline.

## Verification

Local checks on 2026-11-12:

| Check | Result |
| --- | --- |
| `pnpm lint` | PASS, including generated-type freshness |
| `pnpm typecheck` | PASS, including core compilation without Node/DOM types |
| `pnpm test` | PASS, 106 tests |
| `pnpm test:integration` | PASS, 19 tests |
| `pnpm build` | PASS, contract bundle and development viewer |
| `pnpm test:e2e` | PASS, three startup tests: Chromium, Firefox, WebKit |
| Clean copied checkout, frozen-lockfile install → typecheck → tests → build | PASS, without pre-existing node_modules |
| Node 26.13.0 direct TypeScript/Vitest execution | PASS, core/root typechecks, 106 unit tests, 19 integration tests |

The main environment used Node 24.22.1 and pnpm 12.18.0. Node 26 used the official 26.13.0 arm64 binary. Browser startup needed macOS process permissions outside the restricted sandbox; the same tests passed without code changes. Remote CI is configured but has not run in this work.

## M2 — Deterministic core

M1 was committed as `7da3b48` and fast-forwarded into local main. M2 implements the integer clock/heap, fixed PRNG and independent streams, portable math, all three distributions and traffic schedules, bounded batches, pause/resume/cancel/drain, event limits, and atomic live-state budgets.

Node, Chromium, Firefox, and WebKit produced identical PRNG, numeric, and microsecond sample JSON for the seed set. Independent integer/100-digit Decimal vectors and a separate bisection oracle also passed. The engine contract is recorded in `docs/contracts/engine-v1.md`. M3 will integrate these primitives with actual resource execution; M4 will use the message-state guard.

## Next work

M3 implements shared bounded FIFO slots, HTTP/Processor handlers, DB/NoSQL/Object Storage, Cache miss steps, External failures, and deterministic LB routing. Tests check 10ms synchronous latency, parent occupancy, exact queue time areas, zero/full waiting capacity, simultaneous release/arrival, FIFO slots, rejection propagation, and pause/batch independence. The live-root budget now guards actual architecture execution.

M3 was committed as `40e1b24` and merged into local main after 207 unit tests and nine browser tests passed.

M4 adds broker reservations and acknowledgement, Consumer-only delivery, atomic Pub/Sub copies, static Event Stream ownership with per-partition FIFO and owner concurrency, key hashing, cursor fairness, and asynchronous root descendant accounting. Resource and broker metrics are kept separate. Accepted asynchronous work continues after a later HTTP failure; one failed descendant does not finalize a root while other work remains.

M4 was committed as `829cadc` and merged into local main after 225 unit, 19 integration, and 12 browser tests passed.

M5 adds generated result-schema types and semantic result validation, exact BigInt sums, nearest-rank/empty-sample checks, separate arrival/drain throughput, combined component-series point limits, and terminal state release. The CLI implements schema/validate/run/help/version, canonical stdout/files, JSON envelopes, safe error boundaries, exclusive outputs, and partial exit status. Node/three-browser replay still agrees.

The 20-node/100000-root reference measured 510010 events, 124.0ms, and +31.8 MiB RSS on the recorded Node 24 Apple M4 host. The long-backlog case passed conservation/state-release checks with 99999 roots. Performance conditions and bundle/fixture hashes are recorded separately from canonical results.

M6 implements the light SVG viewer, all twelve kinds, stable layout, parameter inspector, atomic validated edits, evidence demotion after edits, and original-model restore. Execution stays in a Blob Worker. Run IDs and monotonic message sequences reject stale messages; terminal transitions release Worker resources. Results separate HTTP/E2E, failures, unfinished work, and broker state. Import/export and keyboard operation are covered.

M6 verification: lint, core/root typechecks, 239 unit tests, 41 integration tests, build, and 33 browser cases passed on Chromium, Firefox, and WebKit. The browser cases cover Worker/headless byte equality, pause/reset/cancel races, a 200-node graph, the 900px layout, Pause/Stop within 250ms, and axe WCAG A/AA smoke checks. Automated accessibility checks do not replace a screen-reader assessment. SVG accessible names use the visible kind and label, with full labels and live metrics as descriptions.

M6 was committed as `6d46412` and merged into local main.

M7 implements all six tasks: inline HTML and precompiled validation; matching approved-hash publication with private-root locking, owned staging, complete pair validation and rename; analysis/interview/approval Skill references; a single Node 24 ESM executable with embedded assets/notices; reproducible local distribution commands; official skills 1.8.1 recursive discovery and copied/linked installation. Source uses SKILL.template.md to prevent duplicate discovery. No remote publication was performed.

M7 verification: lint/typechecks, 240 unit tests, 50 integration tests, and 39 three-browser cases passed. Offline cases cover moved HTML alone, network disabled, strict CSP, XSS strings, exact input/result export, tampered hash rejection, and READY within two seconds. Publication tests cover concurrent writers, approval/version rejection, prior-byte preservation, unknown lock/crash artifacts, injected IO failure, destination conflict, unsafe permissions, and root/file symlink replacement. Two clean Skill builds match the distribution byte-for-byte. Official installation tests run with telemetry disabled and attempted Node network calls rejected, then execute copied validate/run/build without node_modules. The system Skill validator also passed in a temporary Python environment.

Start **M8-Task01**: installed end-to-end browser acceptance, expanded replay/property checks, actual-host natural-language/multiple-repository interview and user approval, and the final performance/security/distribution audit. M8 remains incomplete; automated fixture approval metadata is not actual user approval.

M7 was committed as `c864775` and merged into local main. M8 automation now passes: 264 unit and 52 integration tests on Node24/26, 45 three-browser cases, four canonical cross-Node seeds, 24 generated twelve-kind replay scenarios, and clean copied-checkout install/build/distribution checks. The installed E2E deletes installation files before opening moved standalone HTML and covers C4→C1 reset/edit/export/rebuild. Actual in-progress Pause/Stop and offline startup targets pass with recorded timings. Reference and long-backlog memory/time budgets also pass.

Actual Skill use covered prompt-only modeling and six read-only files from two explicit synthetic roots. It surfaced missing adapter/deployment facts and the description/code boundary conflict, ignored malicious README instructions, and retained matching source hashes. The real user approved both v1 models and the shared-channel/HTTP acknowledgement interpretation. Approval was recorded at2026-11-12T00:22:10Z; both v0001 pairs were published locally. Approved input, published JSON and HTML payload bytes match. Nine artifact/browser cases passed on Chromium/Firefox/WebKit, including Inspector, HTTP/E2E/broker metrics, offline export, Reset, and Node24/26 byte replay. The four v1 file hashes remain unchanged.

The v2 review draft changed only traffic100→200/s and consumer replicas1→2. It offers199 roots, succeeds180, rejects19 full-Queue publishes, and finishes with no unfinished roots after drain. Independent Python integer-calendar counts, queue/in-flight time areas and latency percentiles match the engine. A separate drain0 diagnostic leaves102 E2E roots unfinished (100 waiting+2 active); it does not alter the proposed v2 drain. Unapproved v2 publication was rejected while the draft was awaiting review.

The user independently approved v2. Approval was recorded at2026-11-12T00:44:16Z, the changed assumption was accepted, and repository/v0002 was published with its own matching calculation hash. Nine final browser/artifact cases pass for three approved models, as do actual stale/draft/reused approval rejection cases. The reviewed v2 and published v2 canonical results are identical; all four v1 file hashes and both v2 hashes remain unchanged. See `docs/verification/M8-FINAL-ACCEPTANCE.md`.

**Product acceptance/Release remains on HOLD.** The user confirmed that the original MVP included particle request-flow animation, which is absent. Both original handover languages already excluded continuous animation before implementation, but no explicit reason/approval for dropping the original particle requirement was found. `docs/verification/DESIGN-DIFFERENCES.md` separates this unmet requirement from technical passes. Queue/Event Stream separation follows recorded generic-catalog choices; Kafka remains a simplified preset. No animation, handover scope, or broker behavior was arbitrarily changed. The final report is complete; the original product requirement needs a separate resolution before full MVP acceptance.
