# M9-Task07 — Final MVP acceptance

Started:2026-11-14; updated:2026-11-16 (Pacific/Auckland). Base: `742762d7ca5b375ae9aa379b4ce3d8a41aed2cdc`. Branch: `accept/m9-task07-final-mvp`.

**Final MVP acceptance: READY WITH LIMITATIONS.** All three independently approved models are published and verified. Final independent review PASS; authorized local-main delivery follows this report closure. This readiness assessment does not authorize public Release, push, tag, deployment or Skill publication.

The current user independently approved natural-language v1, repository-v1 and repository-v2, including each exact reviewed draft/hash, assumptions/results and local output pair. Three fresh approval observations precede publication; no M8/v1 consent was reused for v2. The latest actual approval also authorizes final Task07 acceptance and conditional local-main delivery. M10 PASS WITH LIMITATIONS is evidence with explicit limits, not the reason for the whole-product decision. [M8 MVP acceptance](MVP-ACCEPTANCE.md), its [final report](M8-FINAL-ACCEPTANCE.md) and prior M9/M10 reports remain unchanged.

[Research/execution plan](../m9/TASK07.md). [Release preparation checklist](../release/MVP-RELEASE-CHECKLIST.md). All new evidence is under `artifacts/m9-task07/`. PASS below applies only to the stated executed or reused scope. PARTIAL means a named gap remains; NOT RUN means it has not been executed; DEFERRED is reserved for excluded or later work, not missing mandatory acceptance.

## Final product decision basis

[Final machine audit](../../artifacts/m9-task07/FINAL-AUDIT.json) and [all twelve approved-file hashes](../../artifacts/m9-task07/artifact-hashes.json) tie the final installed runtime to actual host consent, three new immutable pairs and the six unchanged M8 files.

- Actual installed-Skill analysis/interview/current-user input and approval workflows pass for natural language and two explicitly selected synthetic repositories, including their combined-input session. No fixture consent is represented as real host approval.
- All three approved models pass schema/hash/embedded-byte checks, four Node24/26 canonical runs each and exact Node26 HTML rebuilds. Full results match M8; fixed Queue oracle/independent arithmetic agree. Fresh negative tests reject duplicate/stale/unaccepted/draft publication. V1 files survive v2 unchanged.
- Three models ×three actual browser engines =nine focused shipping-HTML file://offline journeys pass with the final M10 runtime. Exact aggregate state, separate HTTP/E2E/copy results, sampled particles, playback and final Studio integration are retained. Existing174 M10 E2E and351 measured performance combinations are reused on the byte-identical runtime, not recounted as new Task07 runs.
- No critical/major reproducible product defect, calculation mismatch, approval bypass, overwritten version, offline/CSP regression or hard resource-budget breach was found. New corrections are confined to verification helpers/records; no Engine, Worker, Viewer, schema, approval or publication contract changed.
- The remaining accessibility/native-platform/heap/automatic-host-activation coverage limits restrict release claims and require disclosure. They are not hidden feature deferrals or demonstrated blockers. Their individual impact and follow-up are below. Existing unimplemented advanced features remain outside the approved MVP.

This supports READY WITH LIMITATIONS from the whole product workflow, not an automatic conversion of M10's verdict. It does not establish universal accessibility, memory/performance guarantees, automatic activation in every host, production architecture measurements or SLAs. Final independent review PASS and the local delivery boundary are recorded at the end of this report.

## Product and environment

Architecture Simulation; Viewer brand pSim; repository and Skill ID `architecture-simulation`; distribution `skills/architecture-simulation/`; executable `scripts/psim.mjs`.

Final product runtime is unchanged from the accepted M10 base. Bundle: **1,748,706 bytes**, SHA-256 `f5bf4a667fe25e82ac33619e9c5d43b2fbebbf8690914f8ee8c7d395b2ee8066`. Development machine is the previously recorded Apple M4/macOS arm64 host; Node24.22.1, Node26.13.0, pnpm12.18.0. No new public product version or license has been selected.

## Build, package and isolated installation

| Check | Result | Fresh evidence and scope |
| --- | --- | --- |
| Final Skill staging build | PASS | [Build log](../../artifacts/m9-task07/packaging/final-build.log); same generated distribution |
| Two clean package builds vs committed distribution | PASS | [Reproducibility log](../../artifacts/m9-task07/packaging/reproducibility.log); same recorded toolchain/environment, not cross-OS proof |
| Fresh copied-source frozen install/build | PASS | [Clean build](../../artifacts/m9-task07/packaging/clean-install.json); separate owned dependency cache was populated, copied node_modules removed, then offline frozen install/build |
| Initial cold-cache attempt | FAIL — retained | [Initial record](../../artifacts/m9-task07/packaging/clean-install-initial.json); missing `@humanfs/node@0.16.8` tarball. A cold empty developer cache was not offline-ready. This is distinct from source-free runtime installation |
| Node24/26 root/core typechecks | PASS | Final clean-build command records, all exit0 |
| Node24 unit + integration | PASS | 28 files,427 tests; fresh copied-source execution |
| Node26 unit + integration | PASS | 28 files,427 tests; official local26.13.0 binary |
| Lint and generated freshness | PASS | [Final lint](../../artifacts/m9-task07/packaging/final-lint-verified.log). Initial lint found one unused import in the new installer helper; it was removed. [Initial log](../../artifacts/m9-task07/packaging/final-lint.log) is retained; no runtime changed |
| Official installer discovery/copy | PASS | [Installation](../../artifacts/m9-task07/packaging/installation.json); pinned skills1.8.1, one discovered candidate,10 distribution files, external consumer project |
| Installed CLI outside development source | PASS | Explicit guarded version/schema and12 canonical runs; no runtime node_modules/development source needed |
| Installed reference/schema availability | PASS | Main read installed SKILL plus7 workflow/modeling references; notices present. [Embedded schema](../../artifacts/m9-task07/packaging/embedded-schema.json) comes from installed CLI; a separate schema file is not required |
| Native host automatic Skill selection | NOT RUN | Separate coverage limit. H§12.3 and distribution contract define the required discovery method through official CLI/installed paths/executable checks, which pass. Explicit installed-Skill Main use is recorded; no automatic selection or other-host session is claimed |

The retained copied Skill is at `/private/tmp/psim-task07-host-ivEar1/consumer-project/.agents/skills/architecture-simulation`. A Claude Code directory was copied by the installer; no actual Claude session was executed. Do not claim cross-host acceptance.

The baseline also requires correct linked-install paths. [Accepted M10 linked-install evidence](../../artifacts/m10-task05/installation.json) is reused on the unchanged final distribution: official installer source hash `a534e8fe9ef5f258a6af418c5c929bef6d149fea5ebfd56bedc58e1bda483966` matches the fresh Task07 copy, references/runtime files are unchanged and runtime SHA is the samef5bf4a66.... It records `.agents/skills/architecture-simulation` and `.claude/skills/architecture-simulation`, with isolated validate/run/build. [Reuse record](../../artifacts/m9-task07/packaging/linked-install-evidence-reuse.json) preserves that boundary: linked validation is reused M10 evidence, not a newly executed Task07 install or an actual Claude/automatic-activation session.

**Network evidence precision:** original installation metadata says “Network denied via preload.” This applies to official installer invocations and explicit installed-CLI checks. Two `checkSkill()` inventory-helper `--version` children did not receive that preload. The installed bundle is self-contained, but those two calls are not network-denial measurements. The12 regression calls did receive it. No original evidence was overwritten to hide this distinction.

## Actual host session and approval boundary

[Actual host-use checkpoint](../../artifacts/m9-task07/session/actual-host-use.json), [prompt analysis](../../artifacts/m9-task07/session/prompt-analysis.json) and [source coverage](../../artifacts/m9-task07/session/source-coverage.json) distinguish real Main-host analysis from fixture execution.

| Session gate | Result | Evidence / remaining work |
| --- | --- | --- |
| Natural-language analysis | PASS | Main reconstructed a draft from the complete raw M8 scenario, reused under Task07 permission; numeric origins remain scenario-supplied |
| Prompt adaptive-question decision | PASS in complete-input scope | No important numeric gap in that complete prompt; no repeated questions or invented interview |
| Explicit two-root source analysis | PASS | Only `fixtures/host/api` and `fixtures/host/worker`; six regular files, lines/hashes recorded; no target script/dependency installation, secret/sibling access or upload |
| Untrusted README handling | PASS in observed scope | Malicious README requests were treated as source content and not followed; no claim of arbitrary threat completeness |
| Combined-input actual session | PASS selected synthetic scope | One actual Main-host session combines selected source facts/current-user100/s·Consumer1 configuration, actual fresh approval, installed publication and three-browser verification; [evidence](../../artifacts/m9-task07/session/repository-combined-acceptance.json) |
| Adaptive interview with actual response | PASS input scope | Actual current-user option1 response recorded; baseline fields, chosen ack interpretation and planned revision clearly distinguished from approval |
| New prompt-v1 approval | PASS | Concrete [model review](../../artifacts/m9-task07/reviews/PROMPT-V1-REVIEW.md), [actual current-user response](../../artifacts/m9-task07/session/prompt-v1-approval.md), [structured approval](../../artifacts/m9-task07/session/prompt-v1-approval.json); no M8 reuse |
| New repository-v1 approval | PASS | Actual current-user response accepts exact draft/hash/ten assumptions/results/root; [record](../../artifacts/m9-task07/session/repository-v1-approval.json), observed UTC2026-11-16T09:20:20Z |
| Independent revision approval | PASS | Separate actual v2 response accepts exact draft/two-path change/ten assumptions/results/v0002 paths, observed2026-11-16T09:48:08Z; no v1/M8 reuse |
| New versioned pairs | PASS | Three approved pairs published after individual actual consent. Existing v0001 bytes match before/after v0002 |
| Final-artifact browser journey | PASS focused scope | Three approved models each pass Chromium/Firefox/WebKit file://offline shipping-HTML journeys; broader M10 coverage/limits remain separate |

The actual current user selected100 req/s/Consumer1 baseline and planned200 req/s/Consumer2 revision, plus full stated M8 settings as input. [Scenario message](../../artifacts/m9-task07/session/repository-scenario-input.md), [interview reflection](../../artifacts/m9-task07/session/repository-interview.json) and [later actual v1 approval](../../artifacts/m9-task07/session/repository-v1-approval.md) are separate records. Shared broker/Queue/ack-based HTTP are accepted modeling assumptions for v1, not observed deployment facts or automatic v2 consent. Original notification-wait description versus code's unspecified publish-Promise boundary stays explicit.

### Repository v1 — original combined-input draft checkpoint

[Retained original model review](../../artifacts/m9-task07/reviews/REPOSITORY-V1-REVIEW.md), [unchanged reviewed draft](../../artifacts/m9-task07/drafts/repository-v1.architecture.json), [fresh source coverage](../../artifacts/m9-task07/session/repository-source-coverage-2026-11-16.json). Main reconstructed v1 from source/current input and compared all6 calculation sections with M8 including IDs/labels. This retained draft still has10 false flags/null review; later approval is in a separate approved input. No M8 consent is copied.

- Model repository_acceptance/version1; proposed root `/Users/sean/Documents/projects/architecture-simulation/artifacts/m9-task07/published/repository`, exact proposed pair `v0001/architecture.json` and `v0001/simulation.html`.
- Draft JSON SHA-256 `3b5b1d659903a3565e12c8e38c1502d888b4983ffe938a86b3dfbabbbf7b2951`; calculation hash `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6`.
- [Fresh Node24/26 runs](../../artifacts/m9-task07/reviews/repository-v1.draft-checks.json) each produce11107 canonical bytes/SHA `3e48605722fadcef6e5104e8e16569778a1420dfce0f8ef4d3147fd1d0a5c98f`, identical to the full M8 repository-v1 result. Counts:99 offered/HTTP and E2E succeeded,0 failed/unfinished; HTTP p50/p953/3ms; E2E763/1438ms; Queue peak59/100, rejection0, finalbacklog/inflight0/0, lastcompletion2488ms.
- [Independent integer calendar and closed-form arithmetic](../../artifacts/m9-task07/reviews/repository-v1.independent-check.json) agree on counters, latency, queue/inflight areas and endpoint. The historical oracle main writer was not run.
- [Publication guard](../../artifacts/m9-task07/reviews/repository-v1.publication-guard.json) verifies the approved natural pair unchanged and repository publication absent. [Fresh preservation](../../artifacts/m9-task07/preservation-after-repository-v1-draft.json) matches all6 M8 files/210 prior/658 protected records.

The records above describe the earlier unapproved draft checkpoint. They remain unchanged; subsequent actual approval/publication is recorded below. The planned two-path v2 change was not revision consent.

[Repository-v1 independent pre-approval review](../../artifacts/m9-task07/independent-review-repository-v1-draft.md) found no actionable issue across the11 requested review areas. The reviewer independently checked file/canonical hashes,6-section equality, selected source facts and approval/path boundaries without running tests or publishing. It is readiness to present the model for actual consent, not consent itself.

### Repository/Combined Input v1 — approved, published and verified

[Scoped completion report](M9-TASK07-REPOSITORY-V1.md), [actual-session evidence map](../../artifacts/m9-task07/session/repository-combined-acceptance.json), [publication](../../artifacts/m9-task07/publication/repository-v1.json) and [completed-v1 audit](../../artifacts/m9-task07/publication/repository-v1-final-audit.json). Observation of actual approval UTC2026-11-16T09:20:20Z uses the first clock call; no transport timestamp is exposed. Mail remains `external-service`, all6 calculation sections match M8 and10 flags/review plus one outside-hash status sentence are the only approval changes.

- Published `repository/v0001/architecture.json` SHA `43587fc598ad74b744d3b6ba8c8c7c47696880702401d95d9754400dd09c439d`; `simulation.html` SHA `f252235f6a8f611dda500546a6ec44ab3771c49b542827b6da19c11115d21740`,1206847 bytes (<5MiB). Approved JSON and decoded embedded bytes match exactly.
- [Four approved Node24/26 runs](../../artifacts/m9-task07/publication/repository-v1-checks.json) equal the full M8 canonical result/SHA3e486057...; Node26 HTML is byte-identical. Duplicate v1 is rejected without file changes. [Independent oracle](../../artifacts/m9-task07/publication/repository-v1-independent-check.json) agrees.
- [Chromium/Firefox/WebKit final file-only offline journeys](../../artifacts/m9-task07/browser/repository-v1-accepted-final/verification.json) PASS: actual bounded publish/ack/delivery/mail request/response samples, saved100ms Queue5/Consumer1 with correct local/blocked split, final backlog/in-flight0, HTTP3ms vs E2Ep951438ms, charts/copies/Inspector/playback and reduced motion. Display613980 bytes/hash7cebea... matches M10; all canonical exports match Node. No recorded HTTP/WS/pageerror/CSP violation. Screenshots and scope limits are in the completion report.
- First new browser-helper attempt incorrectly expected Queue compute attributes0; the product correctly returns unavailable. The corrected helper checks broker backlog/in-flight separately. Raw failures are retained; no product code/threshold/security change was made.

### Repository v2 — retained revision draft checkpoint

The passing v1 audit was required before [draft preparation](../../artifacts/m9-task07/reviews/repository-v2.draft-checks.json). Only `/workloads/0/traffic/rps`100→200 and `/components/2/config/replicas`1→2 change in calculation; all other values/IDs/labels/kinds match v1. [V2 review](../../artifacts/m9-task07/reviews/REPOSITORY-V2-REVIEW.md), [draft](../../artifacts/m9-task07/drafts/repository-v2.architecture.json), [independent check](../../artifacts/m9-task07/reviews/repository-v2.independent-check.json).

Draft SHA `62ef23d30abcbd8286e194cad6c1ab618dc825e94c4589288e0bb51820be2325`; calculation hash `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1`. Both Node24/26 full canonical results equal M8 v2/SHA4b5e42ab...10706 bytes. Results199 offered,180 success/19 rejection failures/0 unfinished, Queue maximum100/final0, lastcompletion2263ms. Successful HTTP p50/p953/3ms and E2E688/1273ms; failed copies0. At1000ms Queue100/in-flight2, so final zero does not mean no backlog during playback.

The retained reviewed draft still has10 unaccepted flags and null review fields. Outside calculation, title/version/current revision provenance and arrival/overflow/run wording changed. The earlier [independent checkpoint](../../artifacts/m9-task07/independent-review-repository-v1-and-v2-draft.md) found no actionable issue but granted no consent. The subsequent actual v2 approval/publication is separate below; historical draft/checkpoint records are not rewritten.

### Repository v2 — actual independent approval, immutable publication and verification

[Actual latest user request](../../artifacts/m9-task07/session/repository-v2-approval.md), [structured consent](../../artifacts/m9-task07/session/repository-v2-approval.json), [publication](../../artifacts/m9-task07/publication/repository-v2.json). First UTC observation after the attached approval: **2026-11-16T09:48:08Z**, seconds precision; exact transport receipt time is not exposed. Preflight found v0001 only, no v2 approval/publication record or partial version; an unavailable process listing is not represented as a completed process inventory. The earlier interrupted attachment is not used as consent evidence.

The reviewed SHA62ef23d3... and calculation hash12bc5640... were revalidated before flags changed. The only v1→v2 calculation differences remain traffic100→200 and Consumer replicas1→2. Existing kinds, IDs/labels, topology, times, capacities, seed and budgets match M8 v2; Mail remains `external-service`. Only ten accepted flags, fresh review metadata and two stale outside-hash approval-status sentences changed from the reviewed draft. Approval does not turn shared broker/ack semantics into observed deployment facts.

| Published file | Bytes | SHA-256 |
| --- | ---: | --- |
| [repository/v0002/architecture.json](../../artifacts/m9-task07/published/repository/v0002/architecture.json) |15873 | `5455eb120c004b29276a2f3ac542bbd4d6a0e35b00c1ce1f054d9b0081c375cd` |
| [repository/v0002/simulation.html](../../artifacts/m9-task07/published/repository/v0002/simulation.html) |1208987 | `fb0d1f89a15f9f13bce4f859f1d1ecdce1dd1ce1b21c0c8fb25bb04effeafca9` |

Approved input, published JSON and decoded HTML model match exact bytes. Calculation hash remains `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1`. [Four approved Node24/26 runs/Node26 HTML rebuild/four negative approval-version checks](../../artifacts/m9-task07/publication/repository-v2-checks.json) pass. All complete canonical results equal M8 v2/SHA4b5e42ab...10706 bytes. [Approved-result independent Queue oracle](../../artifacts/m9-task07/publication/repository-v2-independent-check.json) agrees; its historical writer was not run. No v0003 is created by rejection probes.

[Final v2 browser record](../../artifacts/m9-task07/browser/repository-v2-accepted/verification.json), [identity/label audit](../../artifacts/m9-task07/browser/repository-v2-accepted/identity-audit.json): Chromium158, Firefox159 and WebKit27.2 PASS. The exact approved HTML is copied alone outside the repository, opened through file:// with offline context and unchanged shipping CSP/normal bootstrap. Actual bounded observed samples include publish/ack, asynchronous delivery, Mail request/response and failed-publish X cues; event root/ordinal/time/native path agree. All3 Worker exports match full canonical results and the590846-byte display SHA94891b54... matches historical M10.

At saved1000ms, actual Queue100/100 and19 rejected publishes, Consumer2/2/local0/blocked2 match the same authoritative frame. At the arrival horizon78 accepted E2E successes have completed,100 copies are queued and2 in flight; all180 accepted copies complete during drain. Show results yields final0 backlog/in-flight, compute work0 and rejected19 still cumulative. HTTP/Root E2E each show180 success/19 failure/0 unfinished; successful p95 values3ms and1273ms; failed accepted copies0. Reject counts are not added as separate failures three times. Successful-percentile change is not proof of overall performance improvement or isolated replica effect.

Pause/resume/speed, panels, Inspector, charts/copy navigation, Show results, Replay/Reset and reduced motion work; Replay/Reset retains one RUN. Observed particle/pool count1 at bounded DOM checkpoints is below unchanged128 caps, not a new stress/heap measurement. Recorded HTTP/WS/pageerror/CSP arrays are empty. Existing one application RAF,2MiB encoded-data and5MiB HTML/mjs contracts and byte-identical runtime are retained. Existing M10 performance matrix is not rerun.

Screenshots: [Chromium actual saturation/rejected19](../../artifacts/m9-task07/browser/repository-v2-accepted/chromium.queue-saturation.png), [Consumer occupancy](../../artifacts/m9-task07/browser/repository-v2-accepted/chromium.queue-consumer.png), [final drain](../../artifacts/m9-task07/browser/repository-v2-accepted/chromium.final-studio.png), [Firefox saturation](../../artifacts/m9-task07/browser/repository-v2-accepted/firefox.queue-saturation.png). WebKit screenshots remain NOT RUN under the retained strict-CSP helper limitation.

The copied browser helper accidentally retained a literal “Repository v1” scope/console label. Original raw record/log are retained; the identity audit proves the actual v2 HTML SHA/model hash/full results, saturation and2 replicas. Only future helper wording was corrected; no measurement, model, shipping asset or criterion was changed and no duplicate benchmark was needed.

### Prompt v1 — actual approval and local publication

`prompt_acceptance`, version1; synchronous HTTP→Processor→DB; Fixed2/3/5ms; one slot each; waiting100; Constant80/s; duration/drain1000/1000ms; sample100ms; seed42; explicit budgets5000000/200000/500000. The retained reviewed draft SHA is `8594de96f02831c0abb4e88693f91a26fd0724b1bfe0597a26a19188b5c9c578`. The original draft remains unchanged and unapproved; a separate approved input has all six flags `accepted=true`, matching `approvedModelHash` and actual-session approval time.

Receipt observed UTC: **2026-11-15T04:17:33Z**, from Main's first clock call after receiving the actual approval, seconds precision. The host does not expose a separate transport receipt timestamp. This is the observed current-session receipt time, not a fixture date or a claimed transport timestamp. The full user response and method are retained in the evidence above.

Installed CLI validation/run/draft build and [independent arithmetic](../../artifacts/m9-task07/reviews/prompt-v1.independent-check.json) pass:79 offered and HTTP/Root E2E successes,0 failed/unfinished,10ms successful latency; last completion997.5ms. Calculation hash: `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee`.

Approved and published exact pair: [architecture.json](../../artifacts/m9-task07/published/prompt/v0001/architecture.json), [simulation.html](../../artifacts/m9-task07/published/prompt/v0001/simulation.html). [Publication evidence](../../artifacts/m9-task07/publication/prompt-v1.json) records the external installed executable, guarded CLI calls, validation, raw embedded bytes and current asset/CSP identity. The [draft preview](../../artifacts/m9-task07/reviews/prompt-v1.preview.html) remains a draft review file and was not overwritten.

| Published file | Bytes | SHA-256 |
| --- | ---: | --- |
| architecture.json |7396 | `046414637b8e7e2bfa6ba6cb1b2e39e8b9b884fcc472b35d092b5e530b4da0ef` |
| simulation.html |1197687 | `eff3b62bff667fd83d39a50ebf80fa8239090252b5035700452e4cb4fc66dd46` |

Approved input/published JSON/HTML-decoded model are byte-identical. Calculation hash remains `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee`. All six calculation sections are unchanged. Outside calculation fields, only accepted flags, review metadata and one stale “approval pending” status sentence were updated; the sentence now records independent Task07 approval. No assumption meaning/configuration changed. File SHA is separate from calculation hash.

[Approved-model checks](../../artifacts/m9-task07/publication/prompt-v1-checks.json): four Node24/26 repeated runs match the entire reviewed canonical result; Node26 rebuild is byte-identical to the published HTML. Existing-version, draft, stale hash and unaccepted-assumption publication probes were rejected with their stated diagnostics. Every probe retained version1 against the existing root; no positive revision consent or new version was requested. Published pair hashes remain unchanged.

[Final natural-v1 audit](../../artifacts/m9-task07/publication/prompt-v1-final-audit.json) revalidates the actual published JSON through the installed executable, confirms the same pair SHA after all verification, checks the exact negative rejection reasons and compares all3 Worker display/canonical hashes with historical M10. Only `prompt/v0001` exists under the new publication root. [Post-publication lint/freshness](../../artifacts/m9-task07/packaging/prompt-v1-post-publication-lint-verified.log) passes. Its [first lint log](../../artifacts/m9-task07/packaging/prompt-v1-post-publication-lint.log) caught undeclared global syntax in the new verification helper; using `globalThis.structuredClone` corrected that lint-only issue. No product code changed.

### Final published natural-language HTML — focused browser acceptance

[Raw final verification](../../artifacts/m9-task07/browser/prompt-v1-accepted/verification.json) and [log](../../artifacts/m9-task07/publication/prompt-v1-browser-accepted.log): **Chromium158.0.8127.18 / Firefox159.0 / WebKit27.2 PASS**. The exact published HTML was copied alone into an owned temporary directory outside the repository and opened through `file://` with browser networking offline. No builder/probe replacement, CSP relaxation, external asset or model rewriting was used.

- Normal integrity/bootstrap, approved status, actual3 components/2 edges, Explorer, Node/Edge selection, Inspector, pan/zoom/Fit controls and panel resize/collapse retain their existing owners. This focused run checks zoom/Fit and panel actions; drag-pan's full interaction coverage remains the accepted M10 evidence.
- One paused first-edge particle sample per engine maps its ordinal/root/time to the received authoritative event; its native SVG path-distance samples match the visible edge. This fresh smoke does not cover every transition or both directions; the wider path/direction tests remain accepted M9/M10 evidence. Pause holds presentation time and particle transforms; Resume/speed, Show results, Replay and Reset work. Replay/Reset uses one recorded RUN, not a new DES calculation.
- Both HTTP/Root E2E KPIs remain79 successes/0 failed/0 unfinished and10ms p95. Exported full canonical results in all3 browsers equal the reviewed/Node result SHA `0854050d4cdf48eaeacb54b6ee1e1601f2ba49a6e55b10db3a2856f80e7653c6`. Architecture export matches the approved object. Real time-series and message-copy navigation remain available.
- Worker display package is363426 bytes in all3 engines, SHA `dd94c5ad0249c642725d6c4f84c5dccf44f2a04edbc3ee2edef85dfefe6b9318`, equal to the historical M10 prompt package. It is below2MiB; transport manifest/bytes/hash match. Observed DOM pool/active count is1 at the test's child-list checkpoints, below128; this is not a new continuous frame or heap measurement.
- Browser-only concurrency edit is demoted to UNREVIEWED, then Restore Original restores the approved model. One actual file-input import per engine and a second calculation under OS-emulated reduced motion preserve final state/metrics. Show results is correctly disabled once already Completed. No experiment was published as a revision. This is not20-cycle native Import retention coverage.
- Passive test observers record5 Worker creations/5 terminations per journey. The final script adds no animation loop; production runtime is unchanged. External HTTP/WS requests, page errors (including ResizeObserver errors) and CSP violations are empty in these journeys. No whole-session heap/performance or expanded accessibility certification is claimed.

Screenshots: [Chromium paused particle/selected edge](../../artifacts/m9-task07/browser/prompt-v1-accepted/chromium.paused-particles.png), [Chromium final state](../../artifacts/m9-task07/browser/prompt-v1-accepted/chromium.final-studio.png), [Firefox paused](../../artifacts/m9-task07/browser/prompt-v1-accepted/firefox.paused-particles.png), [Firefox final](../../artifacts/m9-task07/browser/prompt-v1-accepted/firefox.final-studio.png). WebKit functional verification passes; screenshots remain NOT RUN under the retained strict-CSP screenshot-helper limitation. Current screenshot nodes can use Fit or100%/scroll; no automatic topology/model change is applied for the image.

Initial attempts are preserved separately: [sandbox launch failures](../../artifacts/m9-task07/browser/prompt-v1-sandbox-launch/verification.json) occurred before page execution; the authorized macOS browser-process escalation then allowed actual testing. [First UI attempt](../../artifacts/m9-task07/browser/prompt-v1/verification.json) hit Playwright's zero-height bounding-box check on a horizontal SVG stroke; native path-point mouse input resolved the test interaction. [Next attempt](../../artifacts/m9-task07/browser/prompt-v1-final/verification.json) used a nonexistent `data-action=replay` selector; the actual contract is action=play with label Replay. [Chromium controls check](../../artifacts/m9-task07/browser/prompt-v1-controls-check/verification.json) incorrectly waited for enabled Show results in already-completed reduced motion; the corrected check waits for final results and asserts that control disabled. These were verification-helper errors. Original failure records remain FAIL for those attempts; final PASS is a separate run. No product code, numerical expectation, performance threshold or security policy changed to obtain it.

## Deterministic calculation and independent oracle

[Canonical replay evidence](../../artifacts/m9-task07/regression/canonical-replay.json):3 existing approved models ×Node24/26 ×2 executions = **12 PASS**, exact full canonical-result byte SHA and calculation hash. These are fresh final installed-runtime regressions of historical models, not fresh Task07 model consent.

| Historical model | Calculation-model hash | Full canonical result SHA-256 |
| --- | --- | --- |
| Natural v1 | `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee` | `0854050d4cdf48eaeacb54b6ee1e1601f2ba49a6e55b10db3a2856f80e7653c6` |
| Repository v1 | `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6` | `3e48605722fadcef6e5104e8e16569778a1420dfce0f8ef4d3147fd1d0a5c98f` |
| Repository v2 | `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1` | `4b5e42ab628366d81bdc10d4383763382f76601f6d520af1718efa40a2743ba3` |

[Independent Queue comparison](../../artifacts/m9-task07/regression/independent-queue-check.json):2 PASS for freshly executed historical repository configurations. Imported `calculate()` only; the oracle's historical writer was not run. It checks counts, conservation, backlog/in-flight areas, drain endpoint and successful p50/p95/p99/max. It is applicable only to its stated fixed100/200/s,1/2-consumer,Queue100,2+1ms API/ack,5+20ms Consumer/Mailer configuration. A different user-approved configuration needs a compatible independent expectation.

Repository v2 retains199 offered,180 HTTP/Root E2E successes,19 rejected/failed,0 unfinished; HTTP successful p50/p95 3/3ms; Root E2E688/1273ms; maximum backlog100; final backlog/in-flight0/0; last completion2263ms. The full object, not these selected values alone, was compared.

## Artifact preservation and scoped tooling corrections

[Final publication checkpoint](../../artifacts/m9-task07/preservation-after-repository-v2-publication.json): **658 protected historical records,210 prior records and6 M8 approved files all match**. The904 original tracked-file inventory has no unexpected change; only current README/HANDOVER/PROGRESS status documents differ. Engine, Worker, Viewer, installed distribution, original oracle and previous reports remain byte-identical. All six new approved files and six M8 files are measured in artifact-hashes.json. V1/natural files remain unchanged through v2 publication and all tests. Recheck at local delivery.

The first new preservation-helper execution failed because it looked up ignored historical artifacts only in the tracked-file index, so their actual hash was absent. This was a tooling defect, not evidence of changed artifacts. [Failed checkpoint](../../artifacts/m9-task07/preservation-checkpoint.json) is retained. The helper now reads every historical path directly; its succeeding checkpoint above contains measured hashes. No product runtime correction or relaxed expectation was needed.

Final lint's pnpm wrapper was blocked before running lint when it tried to create a private package-manager install under the unwritable user Library. [Original failure](../../artifacts/m9-task07/packaging/final-acceptance-lint.log) is retained. The exact package.json lint steps were then executed via the locked installed Node CLIs, without a global install or dependency change: ESLint and all3 generated freshness checks PASS in [direct record](../../artifacts/m9-task07/packaging/final-acceptance-lint-direct.json). This is an environment/tooling limit, not a CLI/runtime failure or a weaker lint criterion.

| Finding class | Task07 disposition |
| --- | --- |
| Critical / Major product defect | None confirmed in executed acceptance scope; no universal absence-of-defects claim |
| Minor / Cosmetic product defect | None newly confirmed; no UI/Engine feature correction required |
| Tooling corrections | Failed cache/bootstrap, helper assertions/selectors/lint and copied v2 label are disclosed with original failures; corrections change no product semantics, budget or security policy |
| Known verification limitations | M10/browser/host scopes below remain PARTIAL or NOT RUN where appropriate |
| Deferred features | Only approved non-MVP advanced features/M11, not missing original particle requirements |

## M10 limitations carried forward

These are accepted M10 measured-scope limits, not automatic blockers and not a waiver of mandatory new Task07 host evidence. [M10 final report](M10-TASK05.md) and its raw links remain authoritative.

| Area | Carried result / limitation | Release impact and follow-up |
| --- | --- | --- |
| Accessibility | Chromium PASS / Firefox PARTIAL / WebKit PASS; stable full Firefox all-kinds audits pass; exact post-interaction Firefox159 full axe signal11 unresolved | Tool/process root cause unknown; do not claim complete accessibility or a proven product/Engine defect. Separate diagnostic scope if required |
| Keyboard / reduced motion | PASS within recorded journeys | Nine final-artifact journeys retain static state/Metrics; no claim of new screen-reader coverage |
| Contrast / screen reader | Whole contrast PARTIAL; actual screen reader NOT RUN; SVG/clipping/overlap coverage limited | No complete WCAG or screen-reader certification claim. Manual assistive-technology coverage remains a follow-up |
| Performance |351/351 unchanged gates;297 moving-frame traces,54 aggregate-only frame NOT RUN; C/F/W117 each | Existing measured performance accepted; no blanket claim that all interactions or hosts are delay-free |
| Frame/input | Per-run-max p50/p95 C16.70/16.80ms,F16.66/18.66ms,W17/26ms; max interaction50.6/80/170ms | Recorded simulator UI timings, not modeled latency or universal hardware guarantees |
| Loaded-host failures |20 retained:C11/F7/W2; initial load120–250 observed, final sampled3.43–6.54 | Host contention is a confounder, not established sole cause. Runtime/models/thresholds unchanged; recorder/audit changes separate |
| Long tasks / LoAF | Chromium observed Long Task0,LoAF96,max131.9ms; Firefox/WebKit APIs NOT RUN | Collection-window limits retained; not proof of absence over the whole session |
| Heap / lifecycle | Chromium post-GC additional Main1.662MiB/Worker1.837MiB;133 heap phases,154 cycle rows,9 finite long playbacks; no sustained owned-resource accumulation in measured scope | Not true peak RSS or infinite-soak proof. Firefox/WebKit isolate heap NOT RUN |
| Native gaps | Native file Import20 retention NOT RUN; some native visibility/zoom scopes NOT RUN; model-replace/dispose labels share the same harness path | Keep the actual covered paths distinct from native workflows; no inferred PASS |
| Hard budgets |5MiB HTML/mjs,2MiB encoded visualization,128 active/pool,one application RAF retained | Encoded bytes are not heap. All3 final HTML/data budgets and offline assets pass; one-RAF/128 hard caps unchanged |
| Old review size | Comparison1,196,323B; maximum review1,905,627B | Historical M10 values; new final HTML sizes are1197687/1206847/1208987 bytes |

## Final whole-MVP requirement traceability matrix

Sources: H=`HANDOVER.md`; S=installed Skill/references; C=`docs/contracts/`; V8=`MVP-ACCEPTANCE.md`/`M8-FINAL-ACCEPTANCE.md`; V9=Task01–06 reports; V10=`M10-TASK05.md` with linked raw evidence. Fresh evidence below is under `artifacts/m9-task07/`. Results for established features reuse accepted evidence on the unchanged runtime; new host/artifact gates are separate rows. Required final methods and acceptance criteria are in [the execution matrix](../m9/TASK07.md).

| ID | Requirement / source | Implementation | Verification evidence | Result | Limitation / release impact / next action |
| --- | --- | --- | --- | --- | --- |
| AI01 | Installation; H§12,S/runtime | Skill distribution, installer | Fresh packaging/installation.json, external CLI | PASS | Local official copied install only; preserve exact install method |
| AI02 | Required Skill discovery; H§12.3,C/distribution | SKILL frontmatter/one entry | Official skills1.8.1 candidate/package/installed-path/reference/executable checks plus actual Main use | PASS | Approved baseline discovery method; explicit installed path verified |
| AI02-NATIVE | Supplemental native automatic activation | Host catalog | No native autoactivation session | NOT RUN | Coverage limit; do not advertise automatic host selection; explicit installed-file use works |
| AI02-HOSTS | Supplemental other-host sessions | Installer-compatible layout | Claude directory copied, no actual Claude/other-host session | NOT RUN | No cross-host acceptance claim |
| AI03 | Natural-language analysis; H§3,S/workflow | Host+model contract | Fresh session/prompt-analysis.json, explicit approval and final artifact | PASS | Complete reused raw scenario; accepted natural-language workflow, no new numeric inference |
| AI04 | Explicit repository analysis; H§3.1,S/security | Host read-only scope | Fresh source-coverage.json, six files | PASS | Synthetic selected roots only; deployment/performance unknown |
| AI05 | Multiple repositories; H§3.1 | Same host analysis | Two-root facts + actual v1 approval/publication/three-browser checks | PASS selected scope | Synthetic sources only; deployment unknown |
| AI06 | Combined input; H§2.1,S/workflow | Source facts+user configuration | Actual current input/source/assumptions/fresh approval + published v1 verified in same host session | PASS selected scope | Native automatic activation/other hosts not claimed |
| AI07 | Adaptive interview; H§3,S/interview | Host targeted questions | Current question/actual response/JSON-path effects recorded in repository-interview.json | PASS input scope | Response supplies scenario only; no fabricated answer or approval |
| AI08 | Facts/assumptions/provenance; H§4,S/assumptions | Contract sources/claims/assumptions | Current source hashes/user statements/ten assumptions/separate actual approvals | PASS | Accepted model assumptions remain assumptions, not deployment observations |
| AI09 | Actual user approval; H§3,S/workflow | Host response + approved hash | Three fresh actual responses/observed UTCs/reviewed hashes and exact pairs | PASS | CLI flags are not a cryptographic consent signature; actual host evidence is authority |
| AI10 | Untrusted content; H§11,S/security | Read-only host boundary | Malicious README ignored; no requested execution/upload | PASS observed scope | Not a general security certification |
| MD01 | Versioned schema/validation; H§5,C/model-v1 | packages/contract | Fresh embedded schema/draft validation +427 tests/Node | PASS | Publication approval checks remain separate |
| MD02 | Calculation-model hash; H§5,C/model-v1 | modelHash/canonical JSON | Historical12 + approved12 exact canonical runs | PASS | Whole components including labels are calculation-hashed; top-level review metadata is separate |
| MD03 | Approval enforcement; H§3,C/cli/distribution | Contract/publication validators | Fresh prompt/v2 draft/stale/unaccepted negatives plus existing tests | PASS | Invalid probes retain old version; no new positive unapproved version requested |
| MD04 | Versioned/non-destructive publication; H§3,C/cli/distribution | Atomic stage/lock/rename | Actual v0001→v0002; before/after v1 SHA, duplicate refusal, old tests | PASS | Cooperative same-user ownership boundary, not malicious same-UID protection |
| MD05 | Fresh model revision; H§3,S/workflow | Host review + publisher | V2 after v1 verified, exactly2 leaves changed, fresh actual reapproval, published/verified | PASS | No topology/kind/other parameter or old consent reuse |
| MD06 | Embedded model integrity; H§12,C/cli | packages/builder | All3 approved inputs/published JSON/embedded bytes/calc hashes, FINAL-AUDIT.json | PASS | Full-file SHA differs from calculation hash |
| MD07 | Standalone generation; H§12 | Builder + installed CLI | All3 actual publications and exact Node26 HTML rebuilds | PASS |5MiB limit retained; no network assets |
| EN01 | Deterministic DES; H§6,C/engine-v1 | packages/engine | Fresh12 canonical replays/427 tests per Node | PASS | Fixed models and recorded seed scope |
| EN02 | Seeded randomness; H§6,C/engine-v1 | PRNG/independent streams | Accepted numerical vectors + fresh unit tests | PASS | No production randomness guarantees implied |
| EN03 | Stable event ordering; H§6 | Integer clock/heap/sequence | Accepted trace tests + fresh tests/full canonical equality | PASS | Same-time authoritative ordering retained |
| EN04 | Twelve kinds; H§7,S/modeling | Component dispatch/brokers/resources | Existing fixtures/kind suites + fresh tests | PASS | No scheduled-job kind; no new Engine semantics |
| EN05 | Processing distributions; H§6 | Fixed/Uniform/capped Lognormal | Independent numerical vectors/tests | PASS | Assumed timing, mandatory Lognormal maximum |
| EN06 | Traffic workloads; H§6 | Constant/Ramp/Spike scheduling | Traffic tests + fresh prompt79 offers | PASS | No t=0/horizon arrival; validation intensity is not executed count |
| EN07 | Concurrency/held slots; H§7 | Compute/resource execution | Exact occupancy and blocking tests | PASS | Occupied slots are not CPU utilization |
| EN08 | Bounded queues; H§7 | FIFO/reject-new admission | Queue overflow tests and fresh fixed oracle | PASS | Waiting capacity excludes active work |
| EN09 | Kafka; H§7,S/modeling | event-stream broker preset | Partition/ownership fixtures and tests | PASS simplified scope | One group/static ownership; no commits/retry/redelivery/replication/rebalance |
| EN10 | Queue semantics; H§7 | Separate queue broker kind | Queue tests/independent fixed oracle | PASS | Separate Queue is not internal Kafka; source broker selection still assumed |
| EN11 | HTTP/E2E/message-copy outcomes; H§8 | Root/async descendant accounting | Fresh full results/oracle + existing failure fixtures | PASS | HTTP ack and async completion are separate boundaries |
| EN12 | Drain/pending; H§6/§8 | Cutoff/final state | Existing drain0/budget tests + fixed final-drain oracle | PASS | Unfinished is not failure; fresh new configs need applicable expectation |
| VW01 | Embedded Worker; H§9 | WorkerController/Blob Worker | All3 approved models ×3 browser full canonical equality to Node | PASS | Measured browser versions/platform only |
| VW02 | Offline/CSP/safe text; H§11/§12 | Builder bootstrap/strict CSP | Nine actual shipping file://offline journeys; accepted safe-content corpus | PASS | No new broad XSS corpus rerun; old code/hash unchanged |
| VW03 | Studio Workspace; M10/DESIGN | Viewer/Workspace | V10 panels/responsive tests plus9 final artifact journeys/screenshots | PASS | Native zoom/import/platform limits remain separate |
| VW04 | Explorer/Node/Edge/selection; M10/DESIGN | GraphView/shared icons/geometry | V10 graph/keyboard suites and actual screenshots | PASS | Dense Fit is overview; no manual repositioning |
| VW05 | Authoritative particles; H§9.1,V9 | Collector/timeline/renderer | V9/V10 tests plus new publish/ack/async/request/response/rejection samples | PASS | Bounded samples, not every transition frame; exact fallback remains authoritative |
| VW06 | Inspector/current state; H§9,M10/DESIGN | Exact saved projection | New v1 saved100ms and v2 saved1000ms counts/ordinal match exact frames; final drain | PASS | Sparse saved as-of retained; current/cumulative/final distinct |
| VW07 | Playback; C/playback | One Renderer lifecycle/clock | V9/V10 pause/speed/replay/visibility tests | PASS |120ms presentation cues are not simulated network latency; replay does not rerun DES |
| VW08 | Metrics/Results; H§8,M10/DESIGN | Results renderer/canonical result | V10 KPI/scope/copy/time-series tests | PASS | Final result vs replay cursor explicitly distinct |
| VW09 | Charts; M10/DESIGN | Bounded SVG series/charts | V10 chart/table tests and actual series | PASS | No invented chart data; full-run history can extend beyond cursor |
| VW10 | Configuration editing; H§9 | Existing form/validation owner | V10 validated apply/discard/draft demotion tests | PASS | Experiments are not new approved publications |
| VW11 | Import/Export; H§9 | Existing local files/export path | V10 actual import/export functional cases | PASS functional scope |20 native file-Import retention NOT RUN |
| VW12 | Responsive layout; M10/DESIGN | Panel/drawer/resize layout | V10 seven viewports/keyboard/zoom evidence | PASS measured scope | Native file zoom and some platform combinations NOT RUN |
| VW13 | Accessibility; H§9,M10/DESIGN | Native controls/names/static fallback | V10 C/F/W,keyboard,reduced-motion/contrast records | PARTIAL | Firefox post-interaction audit crash, contrast gaps and no real screen-reader session retained |
| VW14 | Performance; H§14.5 | Existing bounded renderer/transport | V10 351 gates,297 frame traces,20 earlier failures | PASS measured scope | Same fixed budgets; host effect not established sole cause |
| VW15 | Resource lifecycle; H§14.5 | Existing dispose/Worker/RAF/pool/listeners | V10 heap/lifecycle/native records | PASS measured scope | Chromium post-GC only; unsupported F/W heap and unperformed native retention distinct |
| VW16 | Final installed-Skill→approved HTML journey; Task07§12 | Installed CLI + final Studio | Three actual approved models, nine normal-shipping offline browser journeys | PASS | WebKit screenshots NOT RUN; functional browser tests pass |
| DS01 | Single-file runtime/no external assets; H§12,C/distribution | Skill builder/embedded Worker/Viewer/schema | Fresh inventory/build/source-free run | PASS | Node24+ CLI; browser alone for generated HTML |
| DS02 | Node24/26 compatibility; H§12 | Bundled CLI/core |427 tests each; historical12 + approved12 full canonical runs; exact rebuilds | PASS | Node24.22.1/26.13.0 on recorded macOS; no unperformed remote CI/OS claim |
| DS03 | Isolated installation; H§12 | Official skills1.8.1 copied layout | Fresh external consumer project | PASS | Actual Main explicit use, not other-host session guarantee |
| DS04 | Build reproducibility; H§12 | Existing deterministic bundling | Fresh two builds/current dist comparison | PASS | Same pinned toolchain/environment; cached developer dependencies |
| DS05 | README; Task07§16 | Root docs | Actual usage/revision/kinds/approved screenshots/limits and final independent docs review | PASS | No unsupported feature or broad compatibility claim |
| DS06 | License/notices; Task07§16 | Existing LICENSE+bundled notices | Fresh package inventory; source Apache-2.0 unchanged | PASS | No license or public release-version decision made |
| DS07 | Release checklist/notes; Task07§16 | Preparation docs | Checklist and draft release notes; version not chosen | PASS preparation | Public version/target/action require separate user decision |
| RG01 | Approved artifacts/history; Task07§14 | Immutable files | artifact-hashes.json, FINAL-AUDIT.json,658/210/six SHA ledger | PASS | Historical reports/models/oracle unchanged; final delivery recheck |
| RV01 | Independent final review/readiness; Task07§19–20 | Read-only reviewer | independent-review-final.md PASS after actual approvals/artifacts/full traceability | PASS | READY WITH LIMITATIONS; public actions remain unapproved |

### Historical design differences

M8 R-01/R-02 recorded that request-flow particles were absent and aggregate updates alone did not meet the original MVP. M9-Task01 restored H§9.1. Task02 added authoritative display observations/bounded transport; Task03 added bounded shared-edge particles; Task04/05 added exact state/playback/accessibility. Task06 measured limits and M10 refined the actual Studio. Their contracts, browser evidence and screenshots resolve those implementation gaps in the current runtime. New Task07 v1 artifact integration passes in the stated scopes; v2 integration now passes after independent actual approval. Unlimited continuous simulation/rendering was never restored as an MVP requirement.

## Independent review and current decision

[Pre-approval independent review](../../artifacts/m9-task07/independent-review-preapproval.md) found no consent/publication bypass in inspected files and identified the network-evidence wording issue above. It explicitly left actual responses/approvals, new pairs, final browsers, traceability audit and final readiness review pending. No final acceptance is inferred from that pre-approval check.

[Natural-v1 independent review](../../artifacts/m9-task07/independent-review-prompt-v1.md) independently re-read actual consent, recomputed file hashes, decoded the embedded bytes and compared the six calculation sections. It found no actionable natural approval/publication mismatch. This scoped review does not complete the later revision or overall-readiness review.

[Repository-v1 completion/v2 draft independent review](../../artifacts/m9-task07/independent-review-repository-v1-and-v2-draft.md) found no actionable issue. It recomputed actual consent/pair/draft/result hashes, checked existing external-service kind and embedded bytes, reviewed bounded three-browser particle/state evidence and confirmed v1 verification preceded v2 preparation. It explicitly leaves actual v2 consent/publication/integration and overall Task07 review pending.

**Final readiness: READY WITH LIMITATIONS. Final independent review: PASS; no important blocker remains in reviewed scope.** All mandatory implemented MVP workflows now have actual selected-host approval/publication evidence and final-runtime integration. No critical/major product blocker remains in recorded scope. The remaining rows marked PARTIAL/NOT RUN are explicit accessibility/native/platform verification limits, not invented passes or missing features relabeled DEFERRED. The justification is the final whole-product workflow and traceability above; M10 is supporting scoped evidence only.

[Final independent review](../../artifacts/m9-task07/independent-review-final.md) found no important blocker and supports READY WITH LIMITATIONS. It independently recomputed six new/six M8/658 protected/210 prior hashes, approval/embedded bytes and actual v2 identity/failure samples. Its minor live-status wording finding was corrected/rechecked without model or runtime changes. No further correction or broad test rerun was needed. The reviewer performed read-only inspection, not new tests or publication.

Delivery baseline is local main `742762d7ca5b375ae9aa379b4ce3d8a41aed2cdc`; branch `accept/m9-task07-final-mvp`. Final independent review passed; commit/fast-forward delivery is authorized. The delivery commit is the commit containing this report; its exact final main SHA/clean status will be recorded in a local post-merge delivery receipt and the final reply, avoiding a self-referential commit hash. No remote push, tag, deployment, public Release or public Skill publication is performed.

## Remaining limitations, release impact and recommended follow-up

There are no identified unfulfilled mandatory MVP features or critical/major reproducible blockers. Do not interpret this as proof of absence of all defects. Preserve the M10 limits table and its raw negative evidence. Public communication must state the tested host/browser/platform and synthetic-model scope.

| Remaining item | Status | Impact / recommended separate follow-up |
| --- | --- | --- |
| Exact Firefox post-interaction full axe crash | PARTIAL; root cause unknown | Cannot claim complete automated accessibility. Reproduce/debug in a separate scoped tool/browser investigation; do not remove rules/DOM or weaken CSP |
| SVG contrast/overlap/clipping and real screen reader | PARTIAL / NOT RUN | Manual visual/assistive-technology journeys are recommended before accessibility claims or an accessible-use certification |
| Firefox/WebKit isolate heap; native file Import retention/zoom | NOT RUN | Do not extrapolate Chromium retained heap to other engines or claim20 native Imports. Use supported native workflows/tool capabilities in separately approved follow-up |
| Native automatic Skill activation / other AI hosts / other OS | NOT RUN | Required official discovery and actual explicit Main use pass. Resolve installed path explicitly; test additional activation/host/OS combinations before advertising them |
| Performance/long-animation scope | PASS measured scope,20 historical failures retained |351 fixed-condition passes do not guarantee every machine/input window;96 LoAF entries remain. No full benchmark rerun or threshold relaxation was needed |
| WebKit screenshots | NOT RUN | Functional/offline/CSP checks pass. Keep strict CSP; use supported screenshot tooling later |
| Metadata/fs trust | Known limitation | Actual host approval is authority, not a JSON signature. Cooperative locking does not defend against malicious same-OS-user writers |
| Public release version/target/action | DEFERRED by user authorization boundary | Review draft release notes, select version/target and obtain separate public-action approval; no license change or release number is invented |

Excluded advanced work remains outside MVP: continuous/Hybrid DES, Time Travel/seeking, Scenario Comparison UI, manual graph editing, autoscaling/failure injection, timeout/retry/circuit breaker, CPU/RAM contention, advanced traffic/sensitivity analysis and new job/component kinds. M11 scheduled jobs is unstarted and requires a separate request. These are not substitutes for an unmet original particle requirement; that requirement is resolved.
