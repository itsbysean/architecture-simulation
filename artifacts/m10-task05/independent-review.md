# M10-Task05 independent source/evidence review

Scope: baseline e6c069adac3cbd8edb4da401d300f60a0d4b4a05 to current worktree. Read only. No browser launches during the Main agent's final heap/frame pipeline. Final measurement/report closure is pending a later request.

## Verified preservation and product fixes

- Native output replaces a roleless aria-labelled zoom span. The zoom value changes only through the existing camera callback; this adds no frame loop or playback state.
- Node accessible names now contain the bounded visible name (including the literal ellipsis) and retain the full source label. Separate tspan lines have a space in their text boundary. Text and attributes still use safe DOM APIs; no imported label becomes markup.
- No changes to Engine, Worker/Controller, geometry, FlowTimeline, particle lifecycle, visualization contract, approval semantics, schemas or canonical calculations were found in the diff.
- Hash audit of594 baseline files found exactly6 expected changed files: app.ts, graph.ts, two affected E2E tests, generated builder assets and generated Skill executable.588 baseline files remain byte-identical; none are missing. This includes historical reports and approved outputs. Final report must retain the explicit exception list rather than claim all594 unchanged.
- All19 normal review HTMLs inspected had no globalThis.bench/window.probe/__memoryPhase/probe.memory hooks. Their manifest hashes matched. Maximum size at review was1,905,627B, below5MiB. Probe HTML is a separately named test artifact with a separate script CSP hash.

## Findings sent to Main and closure

1. Resumed duration runs could reuse prior successful rows after runtime HTML changed. Corrected: the resume guard now requires the current HTML SHA-256 to match the recorded row, and removes stale rows before rerun.
2. Frame runner returned success even for false budget rows, and initially allowed missing frame samples to count as a measured pass. Corrected: the runner sets nonzero exit status for failed budget rows, labels absent samples separately, and only permits the no-frame-sample exception for a zero-wave aggregate-only timeline.
3. Native visibility checks classified every failed invariant as LIMITED. Corrected: observed native hidden/visible state plus a failed playback invariant is FAIL; unavailable native state remains LIMITED.
4. New keyboard tests unconditionally used macOS Option+Tab for every WebKit environment and Meta+A on Linux CI. Corrected: Option+Tab is macOS/WebKit-only; text selection uses ControlOrMeta+A. Forward/reverse native traversal preserves actual keyboard access and does not use mouse or focus().

Frame predicate closure verified: `hasSamples ? cpuAndIntervalThresholdsPass : waves===0`. Numerical thresholds always apply when samples exist. The zero-wave/no-sample case is explicitly NOT RUN for frame coverage and still checks startup/handoff/input/resource bounds. Line25 obtains waves directly from the final timeline (outside harness stats), and the script tail sets process.exitCode1 if any row fails. All four actionable review findings are closed in source. Final measured-result closure remains pending.

## Measurement method assessment

Initial memory evidence contains133 phases and154 cycles. The implementation changes INIT visualization only for the off control; both cases use the same model/default selection. Separate Main/Worker CDP measurements use actual post-GC used/allocated/embedder/backing fields, with encoded-data, timeline and result-held controls. Held Worker termination is explicit and followed by native release; destroyed isolates are not described as zero-byte measurements.

The initial20-cycle samples per scenario have collected prior Viewer WeakRefs and constant native listener counts. Their retained used+backing trends were below the declared1MiB median-difference and64KiB/cycle limits. This is initial evidence only: the Main agent is rerunning final-runtime heap measurements, so it is not the final pass decision.

Report phase maxima as **observed post-GC** used+backing maxima, not a continuous transient allocation peak. Keep allocated/embedder fields distinct and Firefox/WebKit heap NOT RUN. Instrumented probe startup bypasses normal offline integrity bootstrap; label READY as instrumented probe navigation→Worker-ready and retain separate normal-file bootstrap checks.

Firefox full exact post-interaction axe remains PARTIAL. Full-rule legacy/direct, trace-off, single-worker, layout/next-frame/wait variants and the exact sequence outside the runner still crashed. Stable-state full audits and native journeys are separate positive coverage. Neither zero axe violations nor an incomplete check establishes complete accessibility; no screen-reader-session claim is supported.

## Limits and next review

Final heap/frame/duration/native/visual results, final acceptance matrix, final artifact hashes and local commit/tree receipt were not yet available for this source review. Review them after the Main agent completes the serial pipeline. No Task07/M11/public Release decision is made here.

## Loaded-host performance boundary review

Read-only evidence: `artifacts/m10-task05/loaded-host-attempt/browser-chromium.json` and `paired.json`; scripts `m10-task05-frames.mjs` and `m10-task05-paired.mjs`. No browser was launched for this review.

The saved partial Chromium matrix has45 rows and11 budget failures. An example is repository-v2/4x/repeat2 Collapse Simulation:3770ms handler+twoRAF, synchronous handler1.3ms. The paired normal-file runs alternate Task04/current three times on the same model, viewport, charts and operations. Baseline maxima are35/215.8/1048.8ms; current maxima342.4/37/34.3ms. The slow paired rows remain document-visible. Baseline and current both have observed fixed250ms failures.

No timestamp arithmetic or forced wait in the method explains away the large values: start/end use monotonic performance.now inside one page evaluation, surrounding the synchronous click and two native RAF callbacks. This includes scheduling and browser rendering-opportunity wait, not merely handler CPU and not a GPU paint guarantee. Callback p95 can pass while a rare input tail fails.

Diagnostic limit: callback/long-task probes are disabled before input phases. Low callback CPU or zero steady long tasks cannot exclude deferred layout/ResizeObserver/render work during slow panel transitions. Some old saved steady samples contain only a few delivered callbacks (one row6), so sparse in-sample intervals must not be called a continuous1.6s no-stall trace. New sampleStart/End/observed-span fields aid the future rerun.

The reported host load is a serious confounder, but load average alone is not CPU utilization or proof of a sole cause. Three paired repeats with these variable tails neither prove a new source regression nor establish timing equivalence. Do not round down251ms Stop or relax the250ms target. The short finite-timeline transient assertion can be a test race: final canonical readiness and naturally Completed must be accepted when testing final results; Pause tests should establish an adequate playback window through existing playback speed/fixture setup, not production animation changes.

Acceptance recommendation: preserve measured failure rows as FAIL; mark the controlled comparative performance conclusion ENVIRONMENT-LIMITED/UNVERIFIED; mark the unexecuted remainder NOT RUN. Keep functional and heap/packaging/integrity passes separate. No unconditional Task05 completion or local-main merge is supported while the required budget gate remains unverified. Retain all adverse diagnostics and rerun the unchanged fixed-budget matrix on an available quiet host. This does not perform final MVP acceptance.

## Verification robustness addendum

Read-only source/report review during active serial measurements; no browser/test/benchmark launched. Product source hashes for app.ts, graph.ts, generated assets.ts and the all-kinds input still match the prior final-source snapshot. All19 normal review manifest hashes match, maximum1,905,627B; Engine/Worker/geometry/FlowTimeline/Renderer source is unchanged.

Verified corrections: frame probe/context/page setup now runs inside the per-case guard; errors create explicit failed rows; cleanup errors mark the case failed before durable saving; later independent cases continue. Numerical failures still return nonzero. Audit now requires all133 memory phase keys and79 off/on pairings,154 lifecycle samples with stable native counters,20 native ownership rows/21 Worker closes, actual early/middle/late coverage bins and canonical/display digests, and the three named native visibility actions plus completion freeze. These close the reported vacuous-pass paths. Actual collector coverage has10 nonempty arrival/E2E bins,8 late rejection cues and805,880B encoded data; no collector/runtime change was made.

Remaining audit-only completeness finding sent to Main: unique key cardinalities alone do not establish the declared grid when PSIM_CASES/PSIM_SPEEDS overrides are supported. Require the exact13-case×{1,4,8}×{0,1,2} frame set and exact nine model/speed duration keys, not merely117/nine distinct keys. Compare each frame row's recorded probeSha256 with its current probe file, as duration rows already compare current normal HTML. This prevents stale/misconfigured resumed data from satisfying a final-runtime gate. No numerical limit change is proposed.

The current report truthfully says verification in progress, preserves the adverse loaded-host attempt, separates measured FAIL from unresolved comparable-host validation/NOT RUN, and withholds completion/main merge. Final measurement/report closure remains pending.

## Exact-matrix/transport source follow-up

Verified source closure: audit requires the exact117 frame fixture/speed/repeat keys, exact nine duration and stress keys, and each frame row's current probe HTML SHA-256. Older missing attestations are reported as missing and remain gate failures; none are reconstructed. Numerical gates are unchanged. This closes the latest two audit findings. Final evidence/report acceptance remains pending.

The new WebKit transport diagnostic is separate from primary timing acceptance, uses the same instrumentation for archived Task04 normal/current normal/current probe, and records only command metadata/byte lengths rather than full packet histories. It does not change product payloads, CSP or timeout policy. One source boundedness finding remains: mark() caps ordinary messages at200, but Worker error and terminate handlers append directly and bypass that bound; pageerror collection is uncapped as well. Main was asked to use one capped recorder and retain an omission count. The diagnostic was not executed during this review.

## Quiet-run gate source closure

Read-only review; no browser/test/profiler started. The shared transport append now bounds command/message/error/termination records to200 and records omissions; page errors/network records have the same bound and omission counts prevent diagnostic success. The boundedness finding is closed. Existing18 diagnostic rows report canonical/display success, no Worker errors and no omissions; this is diagnostic evidence, not a timing waiver.

Quiet acceptance gates now require unchanged25-file pre-run runtime snapshots, all four named completed stages, exact351 frame keys with current probe attestations, and six identified paired normal-HTML controls with unchanged artifact hashes and fixed250ms checks. Earlier loaded-host matrices remain separate. No new actionable defect was found in these additions. This is source closure only: final quiet measurements and final report verdict remain pending.

## Final evidence/report assessment

Final read-only review completed against `docs/verification/M10-TASK05.md` and `m10-task05-checks.json`, current source/worktree and the raw final/negative evidence. No tests, browsers or profilers were launched. The final gates supersede the earlier conditional no-merge recommendation: that recommendation applied while performance evidence was missing or failing.

No remaining actionable defect or acceptance blocker was found within the declared Task05 technical scope. **PASS WITH LIMITATIONS is supported**, and local commit/main delivery is supported by the explicit Task05 authorization. This is not M9-Task07 final MVP acceptance, a public Release decision or an unconditional contention/SLA guarantee.

Verified final evidence:

- Exact117 fixture/speed/repeat rows per browser,351 total, all fixed row gates passing; exact current per-row probe hashes and25 unchanged pre-run runtime snapshots. All canonical results and display packages match the13 Engine cases.297 moving-frame rows are measured;54 aggregate-only frame subchecks remain explicit NOT RUN. Current Chromium moving samples have at least96 callbacks and at least1583ms observed interval span in the requested≈1.6s window.
- Six identified alternating normal Task04/current controls pass the fixed250ms target without source/budget changes. Earlier20 loaded-host failures,234 missing old attestations, initial partial attempts and negative logs remain separate evidence. Their cause is not asserted to be fixed or solely host load.
- The loaded WebKit repository-v1/8x/repeat2 unavailable display row remains FAIL: canonical result hash matches, run state completed, only three chunks are recorded, and the exact unavailability reason is absent. The report accurately preserves that uncertainty. The same failure did not recur in117 quiet WebKit cases or18 bounded transport comparisons. The safe canonical-result fallback remains tested separately.
- Final full suite records174 passed; Node24/26 unit/integration records427 each. Actual133 Main/Worker heap phases,79 off/on pairings and154 lifecycle samples meet the fixed measured-scope limits. Nine natural-wall playback runs, nine128-particle Renderer-only stress runs and three real Chromium native visibility actions pass.
- Direct file-hash checks confirm all210 historical entries (including all six approved publications) unchanged. All19 normal review HTML manifest hashes and25 quiet runtime snapshots remain exact. Engine/Worker/geometry/FlowTimeline/Renderer/contracts have no diff. Product edits remain the native zoom output and bounded-visible/full SVG accessible-name/tspan-space corrections plus generated assets.
- Report/README/HANDOVER/PROGRESS correctly separate technical completion from local delivery still pending. Firefox exact post-interaction full axe remains PARTIAL; Firefox/WebKit heap/native OS visibility, pinned native zoom/offline-file zoom and screen-reader sessions remain NOT RUN. Supplementary Chrome157 HTTP200% zoom is clearly labelled as development HTTP evidence, with file-policy denial and no bypass.

The report does not erase failures, round thresholds, equate encoded bytes with heap, claim full accessibility from zero axe violations, or confuse virtual/presentation/wall time. It provides the required review artifacts, screenshot/traceability links, source scope, known limits and handoff. No important product blocker remains reproducible in the declared comparable-host conditions.

Before the final user delivery, copy this final assessment into the durable Task05 independent-review artifact (its earlier copy is stale), record the containing local commit and post-merge worktree check, and preserve the explicit pause/no-later-task/no-remote-action boundary. These are delivery steps, not new development or a request for separate approval.
