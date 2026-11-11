# Implementation progress

Date: 2026-11-12. Scope: all MVP milestones M1–M8; Future phases are excluded. Completed work is merged into local `main` before starting the next feature branch.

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

Start **M5-Task01**: finalize the result schema and metric contract, test interval/sample aggregation, implement the headless CLI, and measure the reference engine fixture. Verify that the point budget includes component series and that terminal state release preserves exported snapshots.

M5–M8 remain incomplete. The result JSON Schema, complete metric acceptance, CLI commands, Worker controls, simulator editing, standalone HTML, Skill packaging, installation, actual-host interviews/approval, and performance checks are not implemented. Reserved scripts for those features fail explicitly with their task IDs.
