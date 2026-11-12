# MVP acceptance audit

Date: 2026-11-12. Scope: HANDOVER M1–M8 and Sections14/16, with the user's confirmed original particle requirement tracked separately. Future phases are excluded. Actual v1/v2 approvals and local publication are verified. Remote push, public release, deployment, and remote CI execution were not requested or observed.

**Overall: v1/v2 approval and technical verification PASS; product acceptance/Release HOLD.** Original MVP particle animation is missing and its exclusion decision is unverified. See the [final M8 report](M8-FINAL-ACCEPTANCE.md) and [design differences](DESIGN-DIFFERENCES.md). This audit must not be described as full product MVP completion.

## Task audit

| Task | Status | Owning evidence |
| --- | --- | --- |
| M1-Task01 | PASS | Pinned workspace/lockfile; Node24/26 checks; clean cached offline install and development startup |
| M1-Task02 | PASS | architecture.schema.json, generated types, fixtures.test.ts and contract tests |
| M1-Task03 | PASS | json.test.ts, validate.test.ts, semantic/reference/DAG/budget cases |
| M1-Task04 | PASS | canonical.test.ts; independent SHA vector and normalized set/ordered step cases |
| M1-Task05 | PASS | Fixture inventory, result contract, boundaries.test.ts and DOM/Node-free core typechecks |
| M2-Task01 | PASS | core.test.ts event order, inclusive cutoff, stable heap cases |
| M2-Task02 | PASS | Independent integer/100-digit Decimal vectors; core-determinism.spec.ts, Node replay report |
| M2-Task03 | PASS | Fixed/Uniform/Lognormal vectors, clamps, arithmetic mean/stddev and extremes |
| M2-Task04 | PASS | Independent traffic arithmetic/bisection, all shapes, lazy same-time arrivals |
| M2-Task05 | PASS | Batch/pause replay, explicit limit/cancel/drain and live-state guards |
| M3-Task01 | PASS | synchronous.test.ts slots/FIFO/zero capacity, time areas, same-time release |
| M3-Task02 | PASS | HTTP/Processor local-once processing, held parents, nested waits/failure |
| M3-Task03 | PASS | Storage kind equivalence, shared contention, all-kinds fixture |
| M3-Task04 | PASS | Cache0/1 and seeded decisions, nested miss failure |
| M3-Task05 | PASS | External0/1 failures, LB target order/routing and seed replay |
| M4-Task01 | PASS | Consumer role validation, subscription dispatch, broker-only waiting |
| M4-Task02 | PASS | asynchronous.test.ts reservation/ack FIFO/capacity/rejection/failure |
| M4-Task03 | PASS | Atomic two-lane Pub/Sub admission, failed copies and live-message budget |
| M4-Task04 | PASS | Partition FIFO/owner/concurrency traces; P2/C4/C1 and key hashing |
| M4-Task05 | PASS | Nested descendants, HTTP/async failure separation, accepted work after HTTP failure |
| M5-Task01 | PASS | metrics/result tests, BigInt sums, nearest rank, empty/null and conservation |
| M5-Task02 | PASS | Exact areas, drain throughput, point budgets, sampling-independent final metrics |
| M5-Task03 | PASS | cli.test.ts and commands.test.ts, all exit codes and canonical direct equality |
| M5-Task04 | PASS | m8-performance.json, reference and long backlog with retained work0 |
| M6-Task01 | PASS | Twelve-kind SVG, stable layout, safe labels and keyboard inspection |
| M6-Task02 | PASS | DraftModel/form tests and browser invalid/edit/approval/original restore cases |
| M6-Task03 | PASS | Worker protocol/controller races, no main-thread execution, CLI/Worker byte equality |
| M6-Task04 | PASS | Separate HTTP/E2E/unfinished/partial/backlog results and JSON round trips |
| M6-Task05 | PASS | Axe A/AA smoke0 violations, 900px layout, 200 nodes, measured Pause/Stop after progress |
| M7-Task01 | PASS | offline.spec.ts, moved file:// HTML, strict CSP, XSS, tamper and zero requests/errors |
| M7-Task02 | PASS | publish.test.ts and real concurrent CLI processes, IO/crash/symlink/conflict preservation |
| M7-Task03 | PASS | Skill references; actual-host prompt and scoped interview behavior in host-use.md |
| M7-Task04 | PASS | Single executable, embedded assets/notices, metafile/runtime/link/inventory checks |
| M7-Task05 | PASS | Two clean byte-identical builds; intentional stale-distribution rejection; copied runtime |
| M7-Task06 | PASS | Official skills1.8.1 one-candidate discovery, copy/link installed paths and Node-only CLI |
| M8-Task01 | PASS | 45 browser cases plus actual approved v1 publication and nine standalone artifact/browser checks |
| M8-Task02 | PASS | 24 generated twelve-kind scenarios, set reversal, batch/pause replay, four runtime seeds |
| M8-Task03 | PASS | Actual v1 and independent v2 approvals/publications observed; unapproved/stale-hash attempts rejected; immutable pairs verified |
| M8-Task04 | REPORT COMPLETE / PRODUCT HOLD | Technical evidence and final report complete; original particle requirement prevents unqualified product acceptance |

## Section14 E2E audit

| Scenario | Status | Evidence |
| --- | --- | --- |
| E2E-01 | PASS | Actual user approved the prompt model/output; JSON/HTML pair generated, embedded bytes and hash verified |
| E2E-02 | PASS | Two explicit aliases, six unchanged source hashes; user accepted the proposed connection/boundary assumption; no target execution |
| E2E-03 | PASS | Hand-calculated10ms path; CLI/Worker/source replay |
| E2E-04 | PASS | Cache bounds, three storage kinds, External/LB, all twelve-kind installed replay |
| E2E-05 | PASS | Queue ack/E2E/backlog cases and host draft HTTP3ms versus E2E waiting |
| E2E-06 | PASS | Partition ownership unit traces; installed P2/C4→Reset→C1 editing/rebuild; key-hash seed replay |
| E2E-07 | PASS | Atomic Pub/Sub full/failing lane cases and conservation |
| E2E-08 | PASS | Independent three-traffic/distribution vectors and installed all-kind seed set |
| E2E-09 | PASS | Actual Worker lifecycle races; Pause/Stop measured after first progress |
| E2E-10 | PASS | Approved browser model→edit→draft JSON→publication rejection→CLI build→same results |
| E2E-11 | PASS | Original installed files deleted; HTML alone opened offline; local run/import/export and zero external requests |
| E2E-12 | PASS | Duplicate/prototype/UTF-8/depth/size/number validation, script terminators and HTML attributes remain text |
| E2E-13 | PASS | Two actual publisher processes; IO fault, occupied destination, crash artifacts and root/staged symlink swaps |
| E2E-14 | PASS | Event/live-state limit/cancel partials, short drain, unfinished async, separate failed/empty latency |
| E2E-15 | PASS | Node24/26 canonical bytes match four seeds; Chromium/Firefox/WebKit Worker results match CLI |

## Verification and limits

Local environment is [recorded](m8-environment.json). Unit264 and integration52 tests pass on both Node24 and Node26, including two real publisher processes. Three-browser45 cases pass. Clean copied checkout passed cached offline frozen install, lint, typecheck, unit264, integration52, build, verify:skill, and test:install. The offline install cache was prepared first; an initial missing metadata attempt was a development cache issue. Timing evidence uses the main checkout on the same recorded host, with no runtime semantic change.

After actual v1 approval, [the approved-artifact verifier](HOST-V1-VERIFICATION.md) passed nine cases across Chromium/Firefox/WebKit for two published v1 models and the unapproved v2 draft. It checked every Inspector numeric field, displayed HTTP/E2E and broker metrics, exact exports, CLI/Worker/Reset replay, and v1 file hashes. An independent Python integer calendar matched the Queue counts, time areas and percentiles, including a separate zero-drain diagnostic with102 unfinished E2E roots. Continuous request animation is excluded by HANDOVER9.1; aggregate progress/captions were verified. WebKit screenshot-helper CSP injection is documented separately; app execution passes without screenshots and CSP remains enforced.

The user then independently approved v2. Its approval was recorded at2026-11-12T00:44:16Z and v0002 was published. [Nine final artifact/browser cases](host-approved/v2-artifact-verification.json) passed with all three models approved; reviewed draft and approved v2 result bytes are identical. [Six negative publication cases](host-approved/final-approval-gates.json) confirm draft, stale calculation approval, reused v1 approval, unaccepted assumptions, and occupied version protection. All six published artifact hashes remain unchanged. The particle exclusion sentence above describes the handover baseline; it is not evidence of a user-approved change to the original particle requirement.

Official skills CLI1.8.1 reports one candidate. Copied and linked paths are recorded in [the current installation report](m8-installation.json); the M7 report remains historical evidence. Its Node network APIs were denied during local installation/runtime checks and telemetry was disabled. Browser contexts were offline; tests recorded attempted HTTP/WS and external file requests. No operating-system sandbox claim is made for the AI host.

Reference engine:100000 roots,510010 events,125.4ms,31.4MiB extra RSS; long backlog:99999 roots,183.2ms,162.2MiB, all retained task references released after result. See [performance](m8-performance.json). These measure pSim's implementation, not a modeled real architecture. One fresh process per case, no warm-up, one repetition, module loading excluded.

Measured after first progress: Pause1.2/15/2ms and Stop11/31/9ms for Chromium/Firefox/WebKit. Moved file:// READY133/456/220ms; 200-node selection0.5/1/1ms. See [UI measurements](m8-ui-performance.json). All targets pass; these single smoke measurements do not establish a latency distribution or screen-reader certification. Representative HTML1067345 bytes and Skill mjs1620586 bytes are below5MiB. Vite's development chunk warning is not the final offline artifact budget.

Publication uses private owned roots and cooperative locks. Node path APIs cannot exclude every malicious same-user race. Approval metadata is not cryptographic authorization. Production repository analysis, live benchmarks, remote CI, remote hosting, and §15 future features are unperformed or out of scope.

## Section16 completion checklist

- [ ] Full product acceptance: original particle requirement and its scope decision remain unresolved; technical handover tasks/report are verified.
- [x] Twelve kinds, three traffic types, three distributions agree across schema/engine/UI/fixtures.
- [x] Actual host read-only analysis/interview/user approval: v1 approval and immutable publication verified.
- [x] Separate HTTP/E2E, failure/unfinished, backlog/in-flight.
- [x] Canonical Node/three-browser replay with pause/batch/seed variations.
- [x] Moved single HTML file:// offline run/import/export.
- [x] Immutable versions, approval hashes, safe paths, conflicts and recovery checks.
- [x] Clean Node24-only runtime and one executable.
- [x] Official skills discovery/install/run, without a remote-publication claim.
- [x] Performance targets measured with stated scope and limits.
- [x] Performed/unperformed evidence and the final report distinguish technical passes from the unresolved product requirement; local delivery preserves this HOLD status.
