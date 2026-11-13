# M11 — Framework-independent Scheduled Jobs

Status: planned; not started. User decision: 2026-11-13. This milestone records future work only. It does not authorize implementation or change the current simulation contracts.

## Confirmed direction

Support scheduled/background jobs without depending on a programming language or application framework. Model the job trigger and execution rules explicitly, and reuse existing processing/resource flows where compatible. This is not a Spring- or Quartz-specific integration.

## Topics for M11 research and design

- Trigger rules: fixed interval, delay after completion, and cron. Define time origin, time zone and missed-run behavior before implementation.
- Execution: target flow, processing time, concurrency and behavior when a previous job remains active.
- Overlap policies: concurrent execution, waiting or skipping; define these as explicit model choices, not inferred framework defaults.
- Multiple scheduler instances: define per-instance versus single-execution behavior. Do not assume distributed coordination or locking guarantees.
- Job metrics: scheduled, started, succeeded, failed, unfinished and execution delay; keep HTTP, message-copy and Root E2E semantics explicit.
- Compatibility: deterministic execution, schema/engine changes, approval/reapproval, immutable versions, offline HTML and bounded visualization.

These are design topics, not approved defaults or implemented features. M11 must first define its small tasks, dependencies, tests and acceptance criteria. No scheduler input, component kind, cron parser, overlap behavior or job metric is added by this note.

## Existing milestone boundaries

[M10](../m10/PLAN.md) remains Viewer Design & UX Refinement. Its Task02–05 are not started and require separate approval. M9-Task07 final acceptance remains deferred; this note does not make M11 a new prerequisite for that gate or authorize a Release. Existing approved artifacts and M8/M9/M10 verification records remain unchanged.

No M11 implementation, remote push, deployment or public Release is authorized by the scheduling decision.
