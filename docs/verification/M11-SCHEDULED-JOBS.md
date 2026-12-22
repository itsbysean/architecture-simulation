# M11 Scheduled Jobs — integrated verification (SJ08)

Date: 2026-12-23. Code: `87f91db` plus the three review fixes on `feat/scheduled-jobs`. Baseline: `main` at `6d23c97`. Machine: macOS (Darwin 27.3.0), Apple silicon.

**Verdict: PARTIAL.** One browser test fails in Firefox, so the E2E acceptance is not met. The first integration run failed with one timeout, and later runs passed. The review was not independent. This is a local result. It does not authorize a merge, deployment, or Release.

## Results

| Check | Node 24.22.1 | Node 26.15.1 |
| --- | --- | --- |
| `pnpm lint` (ESLint and generated-file checks) | PASS | PASS |
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` (637 tests) | PASS | PASS |
| `pnpm test:integration` (87 tests) | First run FAIL (1 timeout), reruns PASS, see note 1 | PASS |
| `pnpm build` | PASS | PASS |
| `pnpm verify:skill` | PASS | PASS |
| `pnpm test:install` | PASS | PASS |
| `1.0.0` result baseline (17 cases) | PASS | PASS |
| `pnpm test:performance` | PASS | NOT RUN |

On Node 26, the commands of the same scripts ran directly with the Node 26 executable.

| Browser journeys (`pnpm test:e2e` on Node 24, 74 per browser) | Result |
| --- | --- |
| Chromium | PASS, 74 of 74 |
| WebKit | PASS, 74 of 74 |
| Firefox | FAIL, 73 of 74, see note 2 |

## Determinism and unchanged artifacts

- `1.0.0` results: the baseline SHA-256 is `350d4d2cc60d17dc040c91e47530120c4ff6ed3b880bd6277295571a57bc9413`.
- Scheduled jobs: results and visualization data of 200 seeded models give the same SHA-256 on Node 24 and Node 26 (`ac89197a1704b741498a9f0ae0950e8b3edca37c4687f5113d4f43ce7e625ec1`).
- In the E2E journey with traffic and one job, the browser result has the same bytes as the Node result.
- `git diff main` shows no change in `docs/verification/` host artifacts or `fixtures/` before this report.

## Performance smoke

| Scenario | Roots or job runs | Time | Memory |
| --- | --- | --- | --- |
| Reference (`1.0.0`) | 100,000 | 194 ms | RSS +32 MiB |
| Backlog (`1.0.0`) | 99,999 | 266 ms | RSS +194 MiB |
| 20 interval schedules, CLI `run` | 200,000 | 0.61 s wall | 225 MiB maximum RSS |

The scheduled scenario is one measurement, not a gate. Its standalone HTML is 1.57 MB. The replay starts in Chromium, Firefox, and WebKit in 2.4 to 3.6 seconds with no page error. The system load average was above 20 during these measurements.

## Notes

1. The first Node 24 integration run had one timeout: `long-coverage.test.ts` took 5163 ms with a 5000 ms limit. The cause is not confirmed. A later measurement showed a load average of about 50 and high CPU use by a virtual machine. The test alone takes less than 0.7 s on this branch and on `main`. Two later full integration runs passed.
2. `studio-integration.spec.ts` "untrusted strings remain text…" fails in Firefox: the page crashes during the full axe scan. The code before SJ06 fails in the same way. The scheduled job accessibility test skips the axe scan in Firefox.
3. `artifacts/m11/installation.json` was regenerated for the current distribution.

## Review

An automated code review (high effort) read the source and schema changes against `main`. The same AI session that wrote the code ran it. It is not an independent review and not a human review. It did not read the generated files, and it did not read the new tests or the documents line by line.

It found no defect that changes a result. It found three minor defects. All three are fixed, and each fix has a test that failed before the fix. After the fixes, the checks in the tables ran again. The determinism hash and the large scheduled model measurement are from before the fixes. The fixes do not change the engine or the visualization data.

1. A job-only model showed the playback legend for the Client, but the diagram has no Client.
2. After a `max-active-roots` stop, the job card in replay state did not count the denied run in Unfinished.
3. The `arrival-budget` and `sample-budget` diagnostics pointed to `/workloads` when schedules caused them.

## Not run

- Independent review.
- CI on Linux, and Windows.
- A conversation in an AI host that shows that the Skill asks the scheduled job questions.
- A screen reader.
- Public deployment or installation from a remote source.

## CI follow-up (2026-12-23)

The first GitHub Actions run on `main` (51053853981, Ubuntu 26.04) passed the `contract` and `performance` jobs. The `browsers` job failed 7 tests. The fixes for these failures give these local results on macOS:

- Layout, 3 failures: with wider fonts, the Canvas heading used two lines, and the Studio scrolled at 1280×720. The traffic control can now shrink. A local run with a wide font reproduced the failure before the fix and passed after it.
- Particles, 3 failures in WebKit: the runner painted less often than the 120 ms particle movement. The test now controls the page clock.
- Accessibility scan, 1 failure in Firefox: the test now skips the scan in Firefox. Note 2 describes the crash. Chromium and WebKit run the scan.

All 222 browser tests passed locally.

The second run (51143388764) passed the 7 tests above and 221 of 222 browser tests. One WebKit test failed: the replay handoff finished before the test clicked Pause. The page now clicks Pause when the handoff starts. The test passed 45 local repetitions in three browsers. A Linux run of this change is not available yet. The verdict does not change until that run.
