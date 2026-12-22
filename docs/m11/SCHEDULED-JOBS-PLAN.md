# M11 — Scheduled Jobs plan

Date: 2026-12-22. Baseline: local `main` at `6d23c97`. Direction: [Scheduled Jobs note](README.md). Status: **D1–D8 approved on 2026-12-22 as recommended; SJ01–SJ07 are complete; SJ08 passes with limitations ([verification record](../verification/M11-SCHEDULED-JOBS.md))**. Exact rules: [scheduled jobs contract](../contracts/scheduled-jobs-v1.md). The contract takes precedence over §4.

## 1. Authorization

The user approved D1–D8, SJ01, SJ02, SJ03, SJ04, SJ05, and SJ06 on 2026-12-22, and SJ07 and SJ08 on 2026-12-23. The user instructed the merge into `main` and the pushes on 2026-12-23. Deployment and Release are not authorized. Each commit and each push needs permission.

The label "M11" also names the website and branding work ([plan](PLAN.md), [checkpoint](CHECKPOINT.md)). That checkpoint records an incomplete state. This document does not change those files. Task IDs here use `SJ` to avoid confusion.

## 2. Goal

Model a job that a clock starts, not an HTTP request. Show these effects:

- Job runs that skip, wait, or are rejected because an earlier run is still active.
- Load that jobs add to shared resources, and the effect on HTTP latency.
- The difference between "each instance runs the job" and "one instance runs the job".

The model does not depend on a language or a framework.

## 3. Current constraints

| Constraint | Location | Effect on this work |
| --- | --- | --- |
| `calculationModel` lists the hashed fields by name | `packages/contract/src/canonical.ts` | A new field that is not listed does not invalidate approval. |
| Schema and engine versions are `const 1.0.0` | `architecture.schema.json`, `result.schema.json`, `constants.ts` | A new input needs new versions and support for both. |
| Top-level objects reject unknown fields; `workloads` needs one item | `architecture.schema.json` | A job-only model is not valid today. |
| `ArrivalSchedule` calculates times from traffic only | `packages/engine/src/traffic.ts` | It cannot calculate "delay after completion". |
| The run finishes only from the constructor and `completeRoot` | `packages/engine/src/simulation.ts` | Future triggers and pending runs must block `finish()`. A skipped last trigger must still finish the run. |
| `arrive` and `completeRoot` always count HTTP and E2E | `packages/engine/src/simulation.ts` | Job runs need separate counters. |
| `request` takes the lowest free slot | `packages/engine/src/simulation.ts` | It does not keep a run on one instance. |
| Visualization objects accept exact keys only; root totals equal `http.offered` | `packages/contract/src/visualization.ts` | Job events need a new visualization contract version. |
| The Viewer edits numbers on allowed paths only | `packages/viewer/src/model.ts` | Schedule fields need new paths. Policy names stay read-only. |

[HANDOVER.md](../../HANDOVER.md) §15 requires new engine and schema versions for scheduled input.

## 4. Proposed design

The user approved these items with §5. §4.5 changed in SJ01; the user approved the change on 2026-12-22.

### 4.1 Input

Add a top-level `schedules` array. Do not add a thirteenth component kind. A schedule is a source of work, like a workload. It starts the existing flow of a Processor.

```json
{
  "schedules": [{
    "id": "sync_orders",
    "targetId": "sync_job",
    "execution": "single",
    "trigger": { "kind": "fixed-interval", "initialDelayMs": 0, "intervalMs": 1000 },
    "overlap": { "policy": "wait", "maxPending": 1 }
  }]
}
```

Rules:

- `targetId` is a Processor with `queueCapacity: 0`. No `invoke` step and no other schedule targets it. The schedule owns the waiting runs, as a broker owns waiting messages.
- `trigger.kind` is `fixed-interval` (`intervalMs`) or `fixed-delay` (`delayMs`). Both values are at least 1 ms. `initialDelayMs` is explicit, at least 0, and less than `durationMs`.
- A trigger fires only before `durationMs`. Runs that are active or pending can finish during drain.
- `maxPending` is not allowed for `skip`. It is at least 1 for `wait` and at least 0 for `concurrent`.
- `overlap` is required for `fixed-interval`. It is not allowed for `fixed-delay`, because a delay chain cannot overlap itself. There is no default.
- At most 20 schedules.

### 4.2 Execution and instances

`execution` is `per-instance` or `single`.

| Value | Behavior | Overlap scope |
| --- | --- | --- |
| `per-instance` | Each target replica runs each trigger on its own slots. A `fixed-delay` schedule has one chain for each replica. | Each replica |
| `single` | One run for each trigger. It takes any free slot. | The schedule |

`single` assumes perfect coordination with no lock time and no lock failure.

`per-instance` triggers all replicas at the same simulated time. Real instances can start at different times. The model can therefore overstate contention for a shared database.

The review must record the applicable assumption for each `execution` value.

### 4.3 Overlap

The engine decides at trigger time and reserves the state immediately.

| Policy | If the scope has an active or pending run |
| --- | --- |
| `skip` | Count the trigger as `skipped`. |
| `wait` | Keep one active run. Put the new run in FIFO pending. If `maxPending` is reached, count it as `rejected`. |
| `concurrent` | Start the run if a slot is free. Otherwise, use pending and `maxPending` as for `wait`. |

### 4.4 Run boundary

A run is complete when its handler is complete. This includes synchronous calls and publish acknowledgements. It does not include async consumers. The same boundary controls overlap and `fixed-delay`.

A failed run also schedules the next delay. There are no retries. An async failure does not change a successful run; it fails the job E2E result.

### 4.5 Order at equal time

The current priorities stay. Completions happen first, so a run that ends at a trigger time does not overlap. At the same time, workload arrivals come first. Then all schedule triggers follow, by ASCII schedule ID and replica index.

### 4.6 Metrics

Add one entry for each schedule in the result.

- Counters: `triggered`, `skipped`, `rejected`, `started`, `succeeded`, `failed`, `unfinished`.
- Invariant: `triggered = skipped + rejected + succeeded + failed + unfinished`.
- With `per-instance`, one trigger time counts one time for each replica.
- A trigger that `maxActiveRoots` denies counts as `unfinished`, as for an HTTP arrival. Job E2E counts admitted runs only, so the two values can differ.
- Latency: start delay (trigger to start), completion latency (trigger to handler completion), job E2E (trigger to last async descendant).
- Job E2E counts succeeded, failed, and unfinished admitted runs.

Job runs do not enter `http` or `e2e`. Component, broker, and message metrics include all load, from HTTP and from jobs.

### 4.7 Versions and compatibility

- Models without schedules stay at schema and engine `1.0.0`. They omit the `schedules` key.
- Models with schedules use schema and engine `1.1.0`. They need at least one schedule.
- A `1.1.0` model can have no workloads.
- `calculationModel` adds `schedules`, sorted by ID, only when the key exists.
- `mathVersion` stays `1.0.0`. This work adds no math operation.
- The result reports the versions of its model, not one global constant.
- A `1.0.0` model keeps the same model hash and the same canonical result bytes.

### 4.8 Limits

Static validation adds the maximum number of runs to `expectedRoots`. It adds three latency samples for each run (start delay, completion latency, job E2E) to the latency sample bound. For `fixed-delay`, the bound for each chain is `floor((durationMs - initialDelayMs) / delayMs) + 1`. This bound ignores processing time, so it can reject a long model that would fit. Active and pending runs count against `maxActiveRoots`. Pending capacity counts against the configured capacity limit.

### 4.9 Not included

`durationMs` is at most 3600000 (one hour). A schedule with a longer interval runs at most one time. For this reason, cron and calendar rules add little in the first version.

Also not included: cron, time zones, calendar rules, missed-run recovery, timeouts, retries, distributed lock behavior, job dependencies, and more than one trigger for each schedule.

## 5. Decisions for the user

| ID | Decision | Recommendation | Alternative |
| --- | --- | --- | --- |
| D1 | Input shape | Top-level `schedules` on a Processor | A new component kind |
| D2 | Triggers | Fixed interval and fixed delay | Include cron now |
| D3 | Target | Dedicated Processor | Share a Processor with `invoke` steps |
| D4 | Instances | Keep each `per-instance` run on its replica | Share all slots and record a limitation |
| D5 | Run boundary | Handler completion | Last async descendant |
| D6 | Job-only model | Allow it | Require one HTTP workload |
| D7 | Versions | `1.1.0` only for models with schedules | Move all models to `1.1.0` |
| D8 | Milestone label | Keep M11 and use `SJ` task IDs | Give Scheduled Jobs a new number |

A change to D1, D3, D4, or D7 changes the task scope below.

## 6. Tasks

Dependency chain: SJ01 → SJ02 → SJ03 → SJ04 → SJ05 → SJ06 → SJ07 → SJ08. Each task has targeted tests.

SJ02–SJ08 use one integration branch. Merge it into `main` only after SJ08 passes. This prevents a distribution that accepts `1.1.0` input before the engine and Studio support it.

The user requires current README files and homepage. The acceptance of each task includes the four README files and the `website/` homepage. Do not describe behavior that does not run yet as supported. Deployment is separate.

`pnpm lint` checks generated files, and CI runs `verify:skill`. Each task that changes the bundle must regenerate the generated files and the distribution. Its acceptance includes `pnpm lint` and `pnpm verify:skill`.

SJ06 removed the temporary execution guard (`schedules-not-executable`) and the engine option `unreleasedSchedules`. The result of a scheduled model reports versions `1.1.0` and has job metrics.

### SJ01 — Contract specification and baseline

**Depends on:** approval of §5.

- **Scope:** write the approved rules in `docs/contracts/`. Record hashes and canonical results of all valid fixtures and approved models before code changes.
- **Acceptance:** each rule in §4 has one definite statement. The baseline is reproducible on Node 24.
- **Tests:** run the baseline two times and compare bytes.

### SJ02 — Schema, semantics, and hash

**Depends on:** SJ01.

- **Scope:** architecture schema, generated types and validators, `semantics.ts`, `canonical.ts`, `constants.ts`, fixtures.
- **Acceptance:** `1.0.0` hashes are unchanged. Each change to a schedule changes the `1.1.0` hash. IDs, hop limit, reachability warnings, and budget estimates include schedules. The dedicated target rules give exact diagnostic paths.
- **Tests:** valid and invalid fixtures for each rule, both versions, key omission, and schedule order.

### SJ03 — Engine: fixed interval and overlap

**Depends on:** SJ02.

- **Scope:** trigger source, run identity, `single` execution, `skip`, `wait`, `concurrent`, finish condition, job counters inside the engine.
- **Acceptance:** `1.0.0` results are byte-identical to the baseline. A run with no workload finishes. A skipped last trigger finishes the run without waiting for the cutoff.
- **Tests:** hand-derived traces for completion at trigger time, each policy, a full pending queue, a skipped last trigger, pending runs in drain, cutoff, cancel, budget stop, and an HTTP request and a job that share one database.

### SJ04 — Engine: fixed delay and instances

**Depends on:** SJ03.

- **Scope:** delay chains and `per-instance` execution with replica slot ownership.
- **Acceptance:** a `per-instance` run never uses a slot of another replica. A failed run schedules the next delay. No chain fires at or after `durationMs`. The engine registers the next delay trigger before it checks the finish condition.
- **Tests:** hand-derived traces with two replicas and different run times; batch sizes 1 and 10000 give the same bytes.

### SJ05 — Result contract

**Depends on:** SJ04.

- **Scope:** result schema, `validate-result.ts`, latency accumulators.
- **Acceptance:** the §4.6 invariant holds for completed, cancelled, and limit-exceeded runs. A `1.0.0` result has no new key. The result schema and engine versions equal the model versions.
- **Tests:** invariant property tests and negative result fixtures.

### SJ06 — Visualization and Studio

**Depends on:** SJ05.

- **Scope:** schedule events and counters, deterministic sampling of job runs, trigger card and edge, Inspector fields, result table, four languages.
- **Acceptance:** root totals still equal `http.offered`. Job runs have a separate coverage record. The 128-particle, 2 MiB visualization, and 5 MiB HTML limits hold. A `1.0.0` model looks and behaves as before.
- **Tests:** collector unit tests, Worker/Node result equality, Chromium, Firefox, and WebKit journeys, offline and CSP checks, keyboard and reduced motion.
- **State on 2026-12-22:** implemented. Chromium and WebKit journeys pass. In Firefox, all journeys pass except one earlier test: a full axe run crashes the Firefox page. The code before SJ06 fails in the same way. The scheduled job test skips the axe scan in Firefox.

### SJ07 — CLI, Skill, and documents

**Depends on:** SJ06.

- **Scope:** CLI version report; Skill references `contract`, `modeling`, `interview`, `runtime`, and `assumptions`; regenerate the distribution; README in four languages; final regeneration of the distribution.
- **Acceptance:** the Skill asks for trigger, instances, and overlap instead of assuming a framework default. `publish` works for a `1.1.0` model after actual approval.
- **Tests:** `verify:skill`, `test:install`, CLI integration tests.

### SJ08 — Integrated verification

**Depends on:** SJ07.

- **Scope:** full regression, determinism, performance smoke, independent review, report in `docs/verification/`.
- **Acceptance:** `lint`, `typecheck`, unit, integration, and E2E tests pass on the supported runtimes. Approved artifacts are unchanged. The report separates PASS, FAIL, PARTIAL, and NOT RUN.
- **Tests:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm build`, `pnpm verify:skill`, `pnpm test:install`, `pnpm test:e2e`, `pnpm test:performance`.

## 7. Risks

| Risk | Mitigation |
| --- | --- |
| An engine change alters `1.0.0` results | Byte comparison with the SJ01 baseline in each engine task |
| A schedule change keeps old approval | Hash tests in SJ02 |
| A run does not finish, or finishes early | Explicit finish-condition traces in SJ03 |
| Users read `single` as a real distributed lock guarantee | Required assumption and limitation text |
| CI fails, or the distribution runs ahead of support | One integration branch; regeneration in each bundle task (§6) |
| The Studio work grows | SJ06 adds one card type and one edge type; it does not redesign the layout |

No effort estimate is included.
