# Implementation progress

Date: 2026-11-12. Branch: `feat/m1-foundation-contracts`.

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

## Next work

Start **M2-Task01**: integer-microsecond clock and event heap ordered by `(timeUs, priority, sequence)`. Add an independent golden trace for same-time completion, release, dispatch, arrival, and snapshots. M2-Task02 must fix seed expansion constants, portable math, and cross-browser vectors before stochastic execution is complete.

M2–M8 remain incomplete. Engine execution, CLI commands, Worker controls, simulator editing, standalone HTML, Skill packaging, installation, actual-host interviews/approval, and performance checks are not implemented. Reserved scripts for those features fail explicitly with their task IDs.
