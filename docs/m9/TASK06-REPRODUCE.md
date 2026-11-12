# Reproduce Task06 verification

Run in a disposable checkout. The scripts write only new `artifacts/m9-task06` evidence, temporary installations and generated local distribution files. Never point review output at an accepted version. Keep the committed measurements before making a new run; wall-time measurements will vary by host. [Fixed budgets and conditions](TASK06.md) predate the measurements.

## Environment

Recorded host: Apple M4, 24GiB RAM, arm64, Darwin 27.2.0. Node 24.22.1 and 26.13.0; pnpm 12.18.0; Playwright 1.65.0. Browser builds and revisions are in `artifacts/m9-task06/environment.json`; actual runtime versions are also in each browser JSON. Recorded browsers use `/tmp/psim-browsers`. Set `PLAYWRIGHT_BROWSERS_PATH` to your own installation. On macOS, launching browser processes requires the host process permission that the restricted shell lacks.

Use the lockfile. A clean development install needs registry access or a populated pnpm metadata/content cache. The first offline bootstrap attempt had missing Android optional-package metadata; a clean frozen-lockfile install with a fresh cache then passed. This is distinct from the installed Skill runtime: its isolated Node-only validate/run/build tests deny network access and need no development dependencies.

## Rebuild the historical baseline

Task05 commit `0b5797a5b0f9a5617dca756c473db3db1d8e46ee` has no Task06 scripts. Overlay only the measurement scripts onto an archive of that commit. Do not overlay product sources. All Engine/contract dependencies are unchanged; the linked development dependencies are pinned by the same lockfile.

```sh
task06_source="$PWD"
task06_baseline=$(mktemp -d /tmp/psim-task06-baseline.XXXXXX)
git archive 0b5797a5b0f9a5617dca756c473db3db1d8e46ee | tar -x -C "$task06_baseline"
cp scripts/m9-*.mjs "$task06_baseline/scripts/"
ln -s "$task06_source/node_modules" "$task06_baseline/node_modules"
cd "$task06_baseline"
node scripts/m9-engine-benchmark.mjs before
node scripts/m9-browser-harness.mjs before
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_CASES=prompt-v1,repository-v1,repository-v2,reference,dense,backlog,late-spike,kafka-hot node scripts/m9-browser-benchmark.mjs before
cd "$task06_source"
```

Copy that disposable baseline's `artifacts/m9-task06/before` into the disposable final checkout's corresponding directory before running `m9-invariants.mjs`. A normal `m9-engine-benchmark.mjs before` invocation on final product sources measures final sources; it cannot reconstruct history. `PSIM_REUSE_BUNDLE=1` explicitly reuses an existing archived bundle; never rebuild the historical bundle from current sources.

## Final measurements, serial

```sh
node scripts/generate-assets.mjs
node scripts/m9-engine-benchmark.mjs after
node scripts/m9-browser-harness.mjs after
node scripts/m9-invariants.mjs
node scripts/m9-wire-review.mjs
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m9-memory.mjs after
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_MEMORY_CASES=wire-pressure PSIM_MEMORY_NO_CYCLES=1 PSIM_MEMORY_OUTPUT=memory-wire.json node scripts/m9-memory.mjs after
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m9-browser-benchmark.mjs after
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_CASES=prompt-v1,repository-v1,repository-v2 node scripts/m9-browser-benchmark.mjs after firefox
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_CASES=prompt-v1,repository-v1,repository-v2 node scripts/m9-browser-benchmark.mjs after webkit
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_CASES=wire-pressure PSIM_SPEEDS=4 PSIM_REPEATS=1 PSIM_APPEND=1 node scripts/m9-browser-benchmark.mjs after
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_CASES=wire-pressure PSIM_SPEEDS=4 PSIM_REPEATS=1 PSIM_APPEND=1 node scripts/m9-browser-benchmark.mjs after firefox
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_CASES=wire-pressure PSIM_SPEEDS=4 PSIM_REPEATS=1 PSIM_APPEND=1 node scripts/m9-browser-benchmark.mjs after webkit
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m9-headed.mjs
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m9-renderer-stress.mjs
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m9-lifecycle.mjs
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers node scripts/m9-durations.mjs
node scripts/m9-audit.mjs
```

Engine: one discarded fresh-process run and three measured cold processes per off/no-op/on mode. Trace hashes are separate runs. Module loading is excluded. Timings include validation, construction, DES, finalization and encoding; timeline construction is reported separately. Existing archived before/after engine bundles identify the measured source.

Frame runs: three repetitions/model/speed at 1×/4×/8×, 1920×1200, offline `file://`, 1.6-second active sample. Chromium covers nine workloads, Firefox/WebKit the three accepted models. The test-only `.probe.html` exposes existing Viewer instances and measures Receiver/load/graph/Inspector CPU. It does not enter packaged HTML. Normal `.html` files exercise the shipping builder and strict CSP. RAF callback timing excludes the probe's later DOM-count read. RAF intervals include scheduling/paint and probe overhead. Neither equals GPU paint time. Unsupported long-task/frame APIs are recorded as NOT RUN. WebKit screenshots are excluded from performance runs: Playwright's stylesheet injection produces its own blocked-style CSP warning. The application CSP stays unchanged.

Memory runs are separate from frame/startup measurements. Chromium CDP `Runtime.getHeapUsage` reports isolate-wide V8 used/allocated heap, embedder heap and backing storage. Two GC requests precede each sample. At debugger checkpoints, exposed in-isolate `gc()` runs immediately before pausing because CDP `collectGarbage` waits while the Worker is paused. Main and Worker are measured separately. A terminal off-mode control holds the same canonical result without display data. For display-only phases, compare against that result-held control; do not call wire bytes heap. Firefox/WebKit heap values are not invented. Two warmups plus 20 measured cycles cover pause/resume, replay/reset/show-final, new calculations, model replacement, motion changes and Viewer recreation. WeakRefs and native DOM/listener counters supplement heap values. The separate lifecycle run verifies actual Worker target destruction, close events and Blob URL release.

`renderer-only-stress.html` is a labelled 128-root × 64-move hand-authored presentation test, not a DES workload or a calculation oracle. Completion polling uses a 100ms timer so the test does not add a second RAF. Real DES fixtures remain the source of correctness evidence.

Duration runs play all four models completely at 1×/2×/4×/8×, one case at a time. A primitive 30-second heartbeat does not drive playback. Show results/reduced motion and exported canonical hashes are checked after each run. `PSIM_RESUME=1` skips already passed cases after an interrupted measurement. Expect about 24 minutes for the full matrix; this is presentation time, not simulated latency. Do not edit the HTML during a run.

## Functional, build and installation checks

```sh
pnpm lint
pnpm typecheck
pnpm exec vitest run --project unit --project integration
/path/to/node26 node_modules/vitest/vitest.mjs run --project unit --project integration
pnpm build
node scripts/skill-package.mjs publish
node scripts/skill-package.mjs verify
node scripts/test-install.mjs
PLAYWRIGHT_BROWSERS_PATH=/tmp/psim-browsers PSIM_REVIEW_STAGE=m9-task06 pnpm exec playwright test --workers=3 --output=artifacts/m9-task06/e2e-output --reporter=json > artifacts/m9-task06/e2e-final.json
```

`skill-package.mjs publish` refreshes **only the local Skill directory**. It does not push or deploy. `verify` compares two clean builds and the local distribution. `test-install` uses official copied/linked installs, removes installed paths and runs the isolated bundle with the network-denial helper. A separate copied source tree is installed with a fresh store/cache and frozen lockfile, then typechecked, tested and built. Historical M8/M9 reports and the six accepted output hashes must match `artifacts/m9-task06/baseline.json` afterward.

## Native visibility method and other-platform manual procedure

Normal Playwright launch enables focus/active-page emulation. A second CDP session sending `false` did not clear the original session's override. The final test launches a fresh native Chrome process/profile and attaches to its default context with `connectOverCDP({noDefaults:true})`. This avoids that override rather than injecting hidden state. Native same-window tab switching and OS window minimization then produce real hidden/visible events and pass the frozen-position/manual-resume checks. Window IDs/bounds and events are recorded. Initial LIMITED attempts remain in intermediate evidence; historical Task05 reports stay unchanged.

1. Open a normal review HTML in an interactive desktop browser. Select 1×, Run, and record its visible presentation/virtual position.
2. Switch to another tab in the same native window, then return. Separately minimize the actual window with the OS control and restore it. Inspect real visibility events if needed.
3. Confirm playback is Paused with the visibility reason, stays at its last visible position, has no active RAF or catch-up jump, and needs explicit Resume. A user-paused run must keep its user reason.
4. Resume, Show results, Reset/Replay, then close the Viewer. Confirm exact Metrics/Inspector, no stale state and cleanup. Record OS/browser/version, observed hidden/visible events and evidence.

The recorded native Chromium/macOS checks pass. Native Firefox/WebKit and other operating systems are not measured; their policy branches and controls are covered by automated functional tests. These steps remain available for platform coverage. Task06 does not claim a final MVP Release decision or execute Task07.
