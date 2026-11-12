# M9-Task02 — Visualization contract

Baseline: `f04f24d`. Scope: lifecycle observations, bounded display collection, and Worker/Main transport. No renderer, animation, visual-state or playback UI changes.

## Research

`SimulationOptions` already exposes trace, component transition/start and message hooks. Those hooks remain compatible. Observations for request entry/queue/local processing/return, publish attempt/ack/rejection and HTTP/E2E terminals are missing. Add these at their existing execution points; do not parse kernel labels or duplicate the DES event system.

Roots use workload ID plus arrival index; messages use root/step/publish ordinal/subscription. Components, flows, steps and subscriptions retain their existing IDs. Add observation-only call IDs and qualified edge IDs to correlate repeated calls and reverse responses. HTTP completes after the synchronous handler/ack. E2E completes only after HTTP and all accepted descendants. Queue reservation already occupies capacity before ack; Event Stream selects one partition and rejects that partition if full. These calculation rules stay unchanged.

Worker protocol 1.0.0 carries INIT, controls, aggregates and canonical terminal results. Main releases the Worker on terminal results. Extend it additively with a separate versioned display handoff; old terminal responses without pending display data retain immediate release. Existing snapshot checkpoints provide virtual-time frame boundaries. Canonical result schema, calculation hashing and engine/math versions exclude display data and stay unchanged.

## Plan and responsibility

1. Shared contract: discriminated observation/display types, bounded package and runtime validation. All timestamps are integer virtual microseconds; no presentation duration is included.
2. Engine: optional immutable observations at existing state changes, using a separate ordinal. No scheduling/PRNG changes. A failing observer disables itself without stopping calculation.
3. Worker collector: consume every observation for exact aggregates, retain only deterministic sampled lifecycle records and bounded checkpoint frames. Sample selection never changes engine workload or metrics.
4. Transport: terminal result is delivered independently, followed by a bounded UTF-8 JSON package in ≤64KiB chunks, ≤2 outstanding and ≤10 data chunks/s. A 5s handoff deadline releases resources and reports unavailable display data. The main validates metadata, chunk order, digest and payload before exposing it to Task03.
5. Tests/review: independent fixed-path/async traces, broker/rejection/failure cases, deterministic batches/pauses, on/off/observer faults, tiny and full budgets, transport faults, three approved model regressions and offline browser/packaging compatibility.

## Implementation and review

The [wire contract](../contracts/visualization-v1.md) specifies the implemented event fields, causal identity, exact counters, byte measure, sampling/fallback and transport. The [verification report](../verification/M9-TASK02.md) records results and limitations.

| Boundary | Implementation |
| --- | --- |
| Shared contract | `packages/contract/src/visualization.ts`: observation/event unions, display package, strict runtime validation, UTF-8 length, encoding/digest and final-Metrics agreement |
| Engine | `packages/engine/src/simulation.ts`: optional frozen lifecycle observations and separate call/observation IDs at existing state changes; observer errors are isolated |
| Collection | `packages/viewer/src/visualization-collector.ts`: exact counters for every observation, deterministic window/prefix sample and bounded frames/tables/package |
| Transport | `visualization-transport.ts`, `protocol.ts`, `worker.ts`: typed chunks/manifest/ack, independent canonical result, rate/credit limits and timeout |
| Main integration | `controller.ts`: complete validated data through `visualization` getter and optional callback; unavailable data does not invalidate canonical results |
| Packaging | Regenerated embedded assets and local Skill executable; unchanged CSP/classic Blob Worker structure and no new dependency |

Manual review checked authority points, state conservation, sampling causality, exact final counters, byte/count limits, stale-run filtering, cleanup and the non-goals. It found two handoff paths to harden: a late ERROR could replace completed state, and a display callback could Reset during terminal delivery. Both were corrected and covered by regression tests. Canonical state is now delivered before display notification; those faults only discard display data or retain the new run.

No renderer, moving particle, component/edge visual state, playback UI, reduced-motion UI, new simulation component, scheduling change, continuous simulation or Time Travel was implemented. Task03 consumes this contract through the integration point described in the wire document.
