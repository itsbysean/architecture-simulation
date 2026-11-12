# M9-Task04 — Component and edge states

Baseline: `aecdf000cf119fb8c703540255a141a933af9510`. The user resumed the full local-main MVP goal after Task03 delivery. This stage implements Task04 before playback UI/accessibility policy (Task05).

## Research

The existing visualization-v1 package includes authoritative lifecycle records, exact saved aggregate frames and exact final totals. Component `active` includes local processing and waiting for descendants; blocked occupancy is `active-processing`. Broker `queuedCopies` includes reservation before acknowledgement. Dequeued copies are in flight until handler termination. HTTP, message-copy and Root E2E terminals are independent. These meanings apply to all twelve existing component kinds without another event system.

Task03 only stages edge movement; short entry, local work and terminal observations can pass between moving cues. Extend the same timeline with optional lifecycle stages. Do not infer live aggregate counts by replaying a sampled trace. Geometry/cap/source gaps still suppress a root's continuous path. Retained records remain inspectable with an explicit coverage warning.

## Implementation plan

1. Add lifecycle observations to the existing timeline and renderer frame contract. One event per sampled root per 120ms wave preserves causal/ordinal order. Non-moving observations use static component text/symbols, not extra particles. Preserve the existing edge-only timeline mode for callers; the Viewer renderer selects lifecycle mode. Virtual time holds during staging; origin becomes the first retained lifecycle observation.
2. Add a pure state projection from the bounded package/cursor. Select the last exact frame at or before the virtual time **and ordinal**; hold its values and disclose its saved time. If unavailable, show no historical aggregate and keep final Metrics separately. Never interpolate counters or sum failure/rejection twice.
3. Extend existing Canvas captions/edge titles and add a compact exact-counter panel. Display local processing, component waiting, child-blocked occupancy, broker backlog/in-flight, success/failure/rejection and HTTP/E2E separately. Static event symbols/text cover REST entry, publish, dequeue, processing, message/HTTP/E2E terminals and rejection. They are observed-event cues, not instantaneous exact occupancy.
4. Extend Inspector with exact saved component/broker/edge values, root coverage and a bounded whole-run retained-event table (at most 64 rows for the selected root). Include call/message/partition/replica IDs, virtual timestamp, ordinal and outcome/reason. Keep this content readable without motion and avoid per-event live announcements.
5. Verify hand-written sync/async/capacity/drain state expectations, all twelve kinds, Queue/Kafka/PubSub identities and conservation, frame gaps and aggregate-only fallback. Run approved-model canonical regressions and real three-browser offline/CSP/state/Inspector smoke. Keep prior reports and approved outputs byte-identical; write new review artifacts to a separate stage path.

## Acceptance

Authoritative states are understandable from text and symbols; sampled cues and exact frame values are labelled separately. HTTP/copy/E2E boundaries and actual unfinished work stay distinct. No sampled counter replaces canonical Metrics. The 128-particle cap and bounded package remain intact. Engine, collector, transport, approval and published artifacts are unchanged. Tests pass before local-main merge. Task05–07 remain separate stages.
