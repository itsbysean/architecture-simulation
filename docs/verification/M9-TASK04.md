# M9-Task04 verification

Date: 2026-11-12. Baseline: `aecdf000cf119fb8c703540255a141a933af9510`. Branch: `feat/m9-task04-flow-states`. [Research/plan](../m9/TASK04.md), [renderer/state contract](../contracts/particle-renderer.md), [machine evidence](m9-task04-checks.json).

## Result

PASS — authoritative lifecycle cues, exact saved aggregate counters and sampled Inspector records are implemented. HTTP, message-copy and Root E2E outcomes stay separate. Engine, collector, Worker transport, canonical results and approval are unchanged. Task05 playback/accessibility policy, Task06 final profiling and Task07 final acceptance remain open.

## Implementation and review

- `flow-timeline.ts` stages non-moving lifecycle observations as well as existing edge moves. The renderer explicitly selects lifecycle mode; edge-only callers keep their Task03 mapping. One observation per root per 120ms wave preserves same-time authoritative ordering. Virtual time is held during staging. Static component text adds no per-request particle allocation; active/pool limits remain 128.
- `replay-state.ts` selects the last exact frame at or before **both** cursor time and ordinal. It returns references to bounded source data and one last-observation entry per component. No sampled-event replay is used to calculate aggregate counts. Missing frames/details stay unavailable; per-edge update omissions are labelled partial.
- `replay-view.ts`, `graph.ts` and `app.ts` show frame as-of time, component waiting/local processing/child-blocked slots, broker queued/reserved/in-flight copies, edge failures/rejections, and separate HTTP/E2E totals. Node symbols are labelled last sampled/staged observations, not instantaneous occupancy. The whole-run Inspector exposes retained IDs, outcomes/reasons, partition/replica, virtual stamps and gaps through native controls and a semantic table (at most 64 rows per root). Per-event content is not a live region.
- Reset/replacement clears old state text/attributes/tables and renderer DOM/clock. Final Metrics remain independently available. Motion-reduced display uses final aggregate values and retains the static Inspector. Full dynamic motion/visibility/control policy belongs to Task05.
- Browser review output uses an explicit stage path; historical Task03 HTML/captures are preserved. Generated builder assets and the local single-mjs Skill are refreshed. No published model version is created or overwritten.

Review corrected test fixtures that requested 1ms snapshots: the existing minimum is 100ms. Long local/ack intervals now exercise exact frame boundaries without changing validation or DES semantics.

## Verification

| Check | Result |
| --- | --- |
| Node 24.22.1 and 26.13.0 full unit/integration | PASS — 322 unit + 61 integration = 383 on each runtime |
| New state unit tests | PASS — 13 cases: lifecycle order, time+ordinal selection, no-frame fallback, processing/blocked/FIFO, reservation/overflow, HTTP success with async failure, drain/gaps, all twelve kinds/conservation, Kafka P<C/P=C/P>C and hot partition, Pub/Sub copies |
| Chromium/Firefox/WebKit full E2E | PASS — 69 cases, zero failures/skips/flaky cases |
| New state browser tests | PASS — 6 cases: actual REST/HTTP/E2E cues, message failure, exact counters, connected-edge Inspector, bounded event table, reduced-motion overflow/drain, unchanged export |
| Existing particles/browser controls/offline/CSP | PASS — all retained real edges move; cap/cleanup, Metrics and Inspector remain usable; no external requests or application console errors |
| Typecheck, lint/generated freshness, build | PASS |
| Local Skill refresh, reproducible clean builds, official copied/linked isolated offline installation | PASS |
| Three approved canonical results/display digests | PASS — unchanged versus Task02/M8; new lifecycle-plan digests agree on Node24/26 |
| Historical verification/host files | PASS — 92 protected files, six approved output byte counts/SHA-256 and Task03 review HTML/captures unchanged |

## Review artifacts and limits

Separate standalone HTML/captures: [natural-language v1](../../artifacts/m9-task04/review/prompt-v1/simulation.html), [repository v1](../../artifacts/m9-task04/review/repository-v1/simulation.html), [repository v2](../../artifacts/m9-task04/review/repository-v2/simulation.html), [HTTP-success / async-failure example](../../artifacts/m9-task04/review/async-failure/simulation.html), [actual Chromium state capture](../../artifacts/m9-task04/review/async-failure/chromium.png).

The archived repository-v1 draft HTML is 1,106,167 → 1,118,189 bytes (+12,022, about 1.09%); local mjs is 1,658,024 → 1,670,232 (+12,208, about 0.74%). Both remain below 5MiB. Exact hashes and the same-input baseline comparison are in machine evidence.

Lifecycle staging makes the three approved previews about 143–182 seconds at the current 1× setting; these durations are presentation, not modeled latency/throughput. Speed controls are Task05. Gapped roots remain aggregate-only for continuous movement; the Inspector can show retained observations with a gap warning. Sparse frames hold their exact saved values and explicit time. Final Metrics always include all work.

Actual heap/frame budgets and background-tab behavior are not accepted by this stage; Task05/06 must verify them. No unresolved Task04 correctness defect was found. No remote push, deployment or public Release occurred.
