# Scheduled jobs contract 1.1.0

Status: **approved on 2026-12-22 (D1–D8 and the detailed rules); validation implemented; engine execution implemented; result contract implemented; Studio, CLI, and Skill support implemented; not released**. The CLI and the Studio run a `1.1.0` model. The Skill instructions cover scheduled jobs. `version --json` lists both supported versions. Plan and decisions: [M11 Scheduled Jobs plan](../m11/SCHEDULED-JOBS-PLAN.md). This document adds to [model 1.0.0](model-v1.md) and [engine 1.0.0](engine-v1.md). Rules there stay in force unless this document changes them.

## 1. Versions

- A model uses `schemaVersion` and `engine.version` both `1.0.0`, or both `1.1.0`. A mix is an error. `mathVersion` is `1.0.0`.
- A `1.0.0` model has no `schedules` key.
- A `1.1.0` model has 1 to 20 `schedules`. The `workloads` key is required and can be `[]`.
- A result reports the versions of its model. Only a `1.1.0` result has a `schedules` key.
- A `1.0.0` model keeps the same model hash and the same canonical result bytes.

## 2. Input

Each schedule has `id`, `targetId`, `execution`, and `trigger`. A fixed-interval schedule also has `overlap`.

| Field | Rule |
| --- | --- |
| `id` | Same pattern as other IDs. Globally unique. |
| `targetId` | A Processor. See §3. |
| `execution` | `single` or `per-instance`. |
| `trigger.kind` | `fixed-interval` or `fixed-delay`. |
| `trigger.initialDelayMs` | Required. At least 0 and less than `simulation.durationMs`. |
| `trigger.intervalMs` | `fixed-interval` only. 1 to 3600000. |
| `trigger.delayMs` | `fixed-delay` only. 1 to 3600000. |
| `overlap` | Required for `fixed-interval`. Forbidden for `fixed-delay`. |
| `overlap.policy` | `skip`, `wait`, or `concurrent`. No default. |
| `overlap.maxPending` | Forbidden for `skip`. Required for `wait` (1 to 100000) and `concurrent` (0 to 100000). |

## 3. Target

- The target has `queueCapacity: 0`.
- No `invoke` step targets it. No other schedule targets it.
- It has exactly one flow, as each compute component does. The flow can use each step kind.
- A schedule target is an entry point for the hop limit and for reachability warnings.

## 4. Time

- Convert `initialDelayMs`, `intervalMs`, and `delayMs` to integer microseconds one time each.
- The rounded `initialDelayMs` must be less than the rounded duration.
- Interval trigger `n` (from 1) is at `initial + (n − 1) × interval`.
- The first delay trigger is at `initial`. The next one is at run completion plus `delay`.
- A trigger exists only if its time is less than the rounded duration. A trigger at time 0 is valid.
- Active and pending runs can finish during drain.

## 5. Scope, runs, and identity

A **scope** holds one trigger sequence, its pending FIFO, and its overlap state. `single` has one scope. `per-instance` has one scope for each target replica.

- One trigger in one scope gives one **run**.
- The ordinal starts at 1 in each scope. It counts each trigger, also skipped and rejected ones.
- The run ID is `<scheduleId>:<ordinal>` for `single`. It is `<scheduleId>:<replica>:<ordinal>` for `per-instance`. `replica` starts at 0.
- The run ID is the root ID. Event Stream `key-hash` uses it.
- A `single` run takes the lowest free slot of the target. A `per-instance` run takes the lowest free slot of its replica.

## 6. Order at equal time

Event priorities do not change: completion 0, dispatch 1, external source 2, snapshot 3.

1. Completions release slots.
2. Pending runs start.
3. Workload arrivals run, by ASCII workload ID.
4. Schedule triggers run, by ASCII schedule ID, then replica. This applies to interval and delay triggers.

A run that completes at a trigger time does not overlap with that trigger. A pending run that starts at that time does.

## 7. Overlap

The engine decides at trigger time and changes the scope state immediately. A scope is busy if it has an active or pending run.

| Policy | Scope is not busy | Scope is busy |
| --- | --- | --- |
| `skip` | Start | Skipped |
| `wait` | Start | Pending if fewer than `maxPending` wait. Otherwise rejected. |
| `concurrent` | Start | Start if a slot of the scope is free and nothing is pending. Otherwise use pending as `wait`. |

`wait` has at most one active run in a scope. Pending runs start in FIFO order. A `fixed-delay` scope is never busy at a trigger.

The engine makes this decision before it reserves `maxActiveRoots`. A skipped or rejected trigger reserves nothing. An active or pending run reserves one root.

## 8. Run boundary

A run is complete when its handler is complete. This includes synchronous calls and publish acknowledgements. It does not include async consumers.

A failed run also registers the next delay trigger. There are no retries. An async failure does not change a successful run. It fails the job E2E result.

Pending runs belong to the schedule. They do not count in Processor `arrivals` or `queued`. A run counts as a Processor arrival when it starts, as for a Message Consumer.

## 9. Finish condition

The run finishes when no root is live, no workload arrival remains, and no schedule trigger remains. The engine registers the next delay trigger before it checks this condition. A skipped or rejected trigger always has a live run in its scope. The completion of the last live root performs this check.

## 10. Metrics

A `1.1.0` result has one `schedules` entry for each schedule, sorted by ID.

| Field | Meaning |
| --- | --- |
| `triggered` | Runs from all scopes |
| `skipped` | Skipped by `skip` |
| `rejected` | Pending was full |
| `started` | Runs that got a slot |
| `succeeded`, `failed` | Completed runs |
| `unfinished` | Active, pending, or denied by `maxActiveRoots` |

`triggered = skipped + rejected + succeeded + failed + unfinished`.

- Start delay: trigger to start, for each started run.
- Completion latency: trigger to handler completion. Successful and failed samples are separate. It includes the start delay.
- Job E2E: trigger to the last async descendant, for admitted runs. It has succeeded, failed, and unfinished counts, with separate latency samples. It fails if the run or a descendant fails.

Result fields of each entry: `scheduleId`, the counters above, `startDelay`, `successLatency`, `failedLatency`, and `e2e` with `succeeded`, `failed`, `unfinished`, `successLatency`, `failedLatency`. Each latency value is a latency summary as in `http`. The result validator rejects an accepted trigger without an admitted run, except one trigger of a `max-active-roots` stop.

Job runs do not count in `http` or `e2e`. Without workloads, the HTTP and E2E counts are 0 and their ratios are `null`. Component, broker, and message metrics include all load. Snapshots do not include pending runs.

## 11. Limits and hash

- A scope count is 1 for `single` and `replicas` for `per-instance`.
- The configured capacity total adds `maxPending × scopes`.
- The maximum runs of an interval schedule is `scopes × (floor((duration − 1 − initial) / interval) + 1)`, in microseconds.
- The maximum runs of a delay schedule is `scopes × (floor((duration − initial) / delay) + 1)`. It ignores processing time.
- `expectedRoots` adds the maximum runs. The latency sample bound adds three samples for each run.
- `calculationModel` adds `schedules`, sorted by ID, only when the key exists.

## 12. Review assumptions

The AI host records these as assumptions. The validator does not check their text.

- `single`: coordination is perfect, with no lock time and no lock failure.
- `per-instance`: all replicas trigger at the same simulated time. This can overstate contention.

## 13. Reference traces

All traces use one replica, concurrency 1, fixed processing, no flow steps, `intervalMs` 10, `initialDelayMs` 0, `execution: single`, and no workload.

| Case | Settings | Events | Counters |
| --- | --- | --- | --- |
| Completion at trigger time | processing 10 ms, duration 25 ms, drain 20 ms, `skip` | Triggers at 0, 10, 20. Each run completes before the next trigger. The last completes at 30. | triggered 3, skipped 0, succeeded 3 |
| Skipped last trigger | processing 25 ms, duration 25 ms, drain 20 ms, `skip` | Run 1 is active 0 to 25. Triggers at 10 and 20 are skipped. The run finishes at 25. | triggered 3, skipped 2, succeeded 1 |
| Pending full | processing 25 ms, duration 35 ms, drain 100 ms, `wait`, `maxPending` 1 | Triggers at 0, 10, 20, 30. See the steps below. | triggered 4, rejected 1, succeeded 3 |

Pending full, step by step: run 1 starts at 0. Trigger 10 is pending. Trigger 20 is rejected. Run 1 ends at 25 and run 2 starts. Trigger 30 is pending. Run 2 ends at 50 and run 4 starts. Run 4 ends at 75. Start delays: 0, 15, 20 ms. Completion latencies: 25, 40, 45 ms.
