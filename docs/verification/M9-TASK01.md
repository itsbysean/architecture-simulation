# M9-Task01 verification

Date: 2026-11-12. Baseline commit: `b7e2d0edbe192a2860779d3899d86f807bbad445`. Feature branch: `docs/m9-task01-particle-plan`.

## Completed scope

Research and Planning are complete. Task01 restores request-driven particle animation as a mandatory MVP requirement in HANDOVER §2/§9, adds the seven-task dependency/acceptance plan in §13 and [PLAN.md](../m9/PLAN.md), and adds planned visualization checks in §14/§16. [RESEARCH.md](../m9/RESEARCH.md) records the history and current engine/Worker/Viewer findings. README and PROGRESS link the current status.

The earlier §9.1 continuous-animation exclusion did not carry the original particle requirement into the MVP task/test lists. No reason or user approval for dropping it was found. The current user instruction resolves the scope. Unbounded continuous simulation, unlimited rendering, and decorative traffic remain excluded. Aggregate-only state changes do not fulfill the restored requirement.

M8 technical verification is accepted. Its report remains historical and unchanged. Product acceptance/Release remains on hold until M9-Task02–07 are implemented and verified. Task01 does not implement the display contract, observer changes, SVG renderer, playback, or Speed.

## Decisions for later tasks

- Keep the engine and renderer separate; add authoritative observations and a bounded Worker-side display collector. Canonical results, hash inputs, PRNG streams, engine/math semantics and approval guards stay unchanged.
- Recommend at most 128 live particles, 128 sampled roots, 8,192 lifecycle records, 256 aggregate frames and 2MiB encoded display data per run. Use explicit gaps/aggregate fallback; counters remain exact.
- Separate virtual time from staged display time and label stretched movement. Retain bounded short-run replay data after calculation completion. Add Speed as view-only control; it does not exist in the current runtime.
- Define pause/reset/stop, reduced motion, hidden-tab behavior, transport limits, memory/size comparisons and browser acceptance before runtime implementation.

These limits and display policies are recommended reversible choices. Their performance is not measured in Task01. Details, dependencies, implementation scope, tests and acceptance criteria for each remaining task are in [the plan](../m9/PLAN.md).

## Verification

Verification results and all six artifact hashes are recorded in [m9-task01-checks.json](m9-task01-checks.json). Checks used filesystem byte/SHA-256 comparisons against the pre-change baseline and Git diff inspection; no browser result was inferred from document checks.

The additional all-files Git-object comparison first stopped because an artifacts file is not tracked. The final method compares all 86 files with captured pre-change hashes, plus 39 tracked files with baseline Git objects. The other 47 files use the filesystem baseline; the six published files also match the accepted hash manifests. No preserved file differed. The evidence JSON retains that baseline inventory and the verification-method correction.

| Check | Result |
| --- | --- |
| Task01-only documentation diff | PASS — seven documentation/evidence files; no runtime or generated distribution changes |
| Local Markdown links and M9 task/E2E definitions | PASS — 58 local links; seven complete task definitions and nine planned M9 E2E cases; original 39 M1–M8 task rows unchanged |
| Six approved M8 JSON/HTML SHA-256 and byte counts | PASS — all match the accepted v1/v2 manifests |
| All 86 existing files under docs/verification and artifacts/host-acceptance match pre-change baseline | PASS — byte counts and SHA-256 unchanged, including M8 reports, approvals, results and published pairs |
| `NPM_CONFIG_CACHE=/tmp/psim-npm-cache npx --offline -y pnpm@12.18.0 lint` | PASS — ESLint and generated types/validators/assets freshness |
| `git diff --check` | PASS |
| Runtime/browser/performance tests | Not run: no runtime changes; scheduled in Task02–06 |

Do not interpret document validation or preserved M8 results as proof that particle runtime passes. No remote push, deployment or public Release is part of this work. The next task is M9-Task02 in a later execution.
