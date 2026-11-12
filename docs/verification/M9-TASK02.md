# M9-Task02 verification

Date: 2026-11-12. Baseline: `f04f24d`. Feature branch: `feat/m9-task02-visualization-contract`. Scope: Task02 only. [Research/plan/review](../m9/TASK02.md), [wire contract](../contracts/visualization-v1.md), [machine evidence](m9-task02-checks.json).

## Result

**PASS — visualization event contract, bounded collector and Worker/Main handoff implemented.** Canonical calculation results and calculation hashes remain unchanged. M8 reports and approved artifacts remain intact. No renderer, particle movement, component/edge visual state, playback or reduced-motion UI was implemented. Product acceptance/Release remains on hold for Task03–07.

## Changed files and decisions

| Files | Change |
| --- | --- |
| `packages/contract/src/visualization.ts`, `index.ts` | Type-safe observations/events, package/policy/coverage, exact UTF-8 measurement, encoding/digest and strict validation/final-result agreement |
| `packages/engine/src/simulation.ts` | Optional frozen lifecycle observations at existing authority points; observation-only call/ordinal IDs; callback-failure isolation |
| `packages/viewer/src/visualization-collector.ts` | Exact counters over all observations; bounded deterministic records, frames and edge counters; declared omissions/fallback |
| `packages/viewer/src/visualization-transport.ts`, `protocol.ts`, `worker.ts`, `controller.ts` | Manifest/chunk/ack contract, bounded transfer/receiver, canonical-first completion, safe timeout/error/reset cleanup and Main integration API |
| Viewer unit tests, `tests/helpers/visualization.ts`, integration and browser contract tests | Hand traces, broker/HTTP/E2E semantics, determinism, caps, faults, host-model regressions and actual native Workers |
| `packages/builder/src/generated/assets.ts`, `skills/architecture-simulation/scripts/psim.mjs` | Refreshed local standalone assets and Skill bundle; packaging/CSP structure unchanged |
| HANDOVER, README, PROGRESS, M9 plan and new contract/stage/evidence documents | Current implementation status and next-task boundary |

The existing trace/transition/start/message hooks remain compatible. No extra DES event system or heap work was added. The new typed observation adapter reuses actual arrival/admission, resource processing/return, broker reservation/ack/dispatch and root completion points. Full field definitions and identity rules are in the wire contract.

## Contract, bounds and sampling

Events cover arrival; request entry/queue/start/local-processing-end/return/rejection; publish attempt/ack/rejection; message enqueue/dequeue/completion/failure; separate HTTP and E2E completion. Virtual timestamps and observation ordinals carry causal order. There is no presentation-duration field. Parent slots waiting on a child are distinct from local processing. Queue and Kafka keep their existing FIFO/capacity/partition/owner rules.

Defaults: particle policy 128; first 8 arrivals per fixed 100,000µs window; at most 128 sampled roots, 64 events/root, 8,192 lifecycle events, 256 aggregate frames and 2,048 detailed edge keys. All observations still update exact counters. Omitted failures/terminals are declared display gaps, never reclassified calculation outcomes. Final root/message counters are checked against canonical Metrics.

The **2MiB measure is the full canonical JSON package encoded as UTF-8, including its newline**. It includes policy, events, frames, final counters and coverage. It excludes fixed transport/control envelopes. It is not a JavaScript heap limit. Count/byte pressure deterministically omits records/coarsens frames, then removes frames/detailed tables/records as needed. Exact global counters and canonical Metrics remain available.

Transport uses ≤64KiB chunks, ≤2 unacknowledged chunks and ≤10 chunks/s. The receiver also checks the entire backing ArrayBuffer size, not only a subarray's visible size. Hash/sequence/shape/conservation/final-result checks must pass before data is exposed. Both sides have a 5s cleanup deadline, subject to browser timer scheduling. Corrupt, timed-out or failed display data releases resources and leaves canonical completion/partial status intact.

## Verification

Commands used cached pnpm 12.18.0; browser runs used `PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers`. Node runtimes: 24.22.1 and 26.13.0.

| Check / command | Result |
| --- | --- |
| `pnpm exec vitest run --project unit --project integration` on Node24 and equivalent Node26 Vitest entry | PASS — 297 unit + 58 integration tests on each runtime |
| `pnpm typecheck` | PASS — root/core compilation, including DOM/Node-free engine and contract |
| `pnpm lint` | PASS — ESLint and generated types/validators/assets freshness |
| `pnpm exec playwright test --reporter=json` | PASS — 48 cases, Chromium/Firefox/WebKit; no failures, skips or flaky cases |
| Native Blob Worker contract case | PASS — all three approved models in all three browsers; display digest and canonical bytes match Node |
| Moved standalone HTML / offline / CSP / import/export / installed E2E | PASS in the full browser suite; no new external asset or CSP allowance |
| `pnpm build` | PASS — contract, engine, CLI and viewer build |
| `pnpm publish:skill`, `pnpm verify:skill` | PASS — local bundle refresh; two clean builds and distribution match byte-for-byte |
| `pnpm test:install` | PASS — one Skill; official skills 1.8.1 copied/linked installation and isolated offline CLI |
| `pnpm test:performance` | PASS — existing reference/backlog engine budgets; retained terminal work 0 |
| Fixed-path/oracle, Queue/Kafka/PubSub, nested descendants, resource/broker rejection, failure, drain, cancel and root/message budget cases | PASS — exact authority times/counters; no fabricated terminal |
| On/off/observer-fault/capped collection; batches 1/7/13/17/10000 and pause variants | PASS — unchanged canonical result/hash and kernel trace; deterministic logical display package |
| 32KiB/64KiB/2MiB budgets, count caps, global-only fallback, malformed/duplicate/stale/truncated/corrupt/slow delivery | PASS — bounded data, declared coverage and safe cleanup |
| Existing verification and host-acceptance files | PASS — all 88 pre-change files unchanged |
| Approved prompt-v1 / repository-v1 / repository-v2 JSON+HTML | PASS — six byte counts and SHA-256 values match accepted manifests |

Review fixed a late error overwriting completed state and a reentrant Reset during display notification. Regression tests verify both paths. It also tightened chunk backing-buffer checks. No unresolved Task02 defect or DES/approval-contract conflict was found.

## Regressions and sizes

| Model | Display bytes / retained events | Canonical result and hash |
| --- | --- | --- |
| Natural-language v1 | 363,426 / 1,185 | Identical to accepted M8 result/hash |
| Repository v1 | 613,980 / 1,600 | Identical to accepted M8 result/hash |
| Repository v2 | 590,846 / 1,545 | Identical to accepted M8 result/hash; success 180, Queue rejection 19, final unfinished 0 |

Display bytes/digests agree across Node24/26 and the three browsers. Capped collection omits individual events while retaining the same exact aggregate/canonical results. Total omission counts and logical data digests are in machine evidence; per-root coverage is part of the validated display contract.

For the exact same archived repository-v1 draft, rebuilding with baseline embedded assets reproduced the M8 HTML size **and SHA-256** before comparison. New HTML: 1,071,853 → 1,093,668 bytes (+21,815; about 2.04%). Local mjs: 1,620,586 → 1,645,493 bytes (+24,907; about 1.54%). Both remain below 5MiB. CSS, approved model files and published HTML were not changed.

Existing engine benchmarks measured reference 475.8ms / +31.5MiB RSS and backlog 524.9ms / +185.0MiB, with no retained work after result. These were single unwarmed runs alongside other verification jobs; they are budget checks, not controlled overhead comparisons with M8. Task06 must measure visualization-on/off, actual Worker/Main heap, UI frame work and repeated-run retention under fixed conditions.

## Limits and next integration point

- Data is a bounded completed-run replay package. No live per-event display stream, renderer or playback UI exists yet.
- Window/prefix sampling can omit later roots and long chains; it is not a statistically representative sample. Coverage must be visible in Task03/04. A missing sampled terminal does not imply an unfinished simulated request.
- Exact aggregate frames are bounded checkpoint samples. Do not interpolate counts or call them current at a later replay cursor. Detailed edge coverage and global-only fallback are explicit. Full final partition/replica Metrics remain in canonical results.
- The 2MiB wire cap does not prove a 2MiB heap footprint. Particle/heap/frame budgets and reduced-motion/hidden-tab UI acceptance remain Task03–06 work. Hidden-tab timer delays can make display handoff unavailable; canonical Metrics remain usable.
- Task03 uses `WorkerController.visualization` or its optional fourth constructor callback. `ready.data` contains events, qualified edge/call/message IDs, virtual stamps, exact frames/final counters and coverage. `unavailable.reason` selects aggregate-only fallback. No Engine redesign is required to consume it.

Task02 is complete. Task03–07 remain pending. Remote push, deployment, public Release and publication of a changed simulation model were not performed.
