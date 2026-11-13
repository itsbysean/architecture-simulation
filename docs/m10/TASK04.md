# M10-Task04 — Inspector, playback and results plan

Baseline: `810c1253ba387999036b7f9916be43c5887e675e`, clean local main. Only Task04 is authorized. Task05, M9-Task07, remote push/deployment and Release remain excluded.

## Research and data ownership

Viewer owns one draft, WorkerController, GraphView, ReplayView and ResultsView. FlowTimeline and SvgParticleRenderer own the existing virtual/presentation mapping and single clock. Reuse these owners. Node presentation already defines exact saved-state capacity and occupancy; Inspector must reuse it. Canonical results arrive before display-package preparation completes and remain final even while replay is paused or unavailable. Exact frames are sparse, selected by time AND ordinal. Sampled/staged events are observations, not counts. Configuration/provenance are model data, never replay results.

Read-only Results research confirmed: failure rate divides by offered; throughput uses supplied interval rates; success/failed distributions are distinct. Canonical snapshots have global completion/copy counts and component held/waiting slots. Broker history comes only from retained visualization frames. There is no exact per-replica time series; final partition ownership and integrated replica occupancy remain separately labelled. Current occupancy is not CPU; final time-weighted occupancy is not current fill. No new simulation calculations are needed.

## Implementation

1. Shared lightweight metric/table helpers and a bounded SVG step/point chart over existing actual timestamps. Charts disclose held/gapped samples and full-run data beyond cursor, include units/legend/table, update only cursor attributes during replay. No animation/seek/RAF. Keep 200-row table pagination.
2. Component/edge Inspector overview: shared kind icon/name and node projection; exact as-of/current state; structured kind-specific counters/capacity; actual history when present; final replica/partition details explicitly final. Reparent the same configuration form into a disclosure, keep exact counters/sample inspection and evidence/assumptions reachable. Selection/dirty guards stay in Viewer.
3. One contextual native toolbar button projects existing calculation/preparation/renderer states onto the existing Play/Pause/Resume handlers. Run remains primary and distinct. Stop label follows actual cancellation domain. Keep resets/import/export/motion in native disclosures with Escape, outside-click and focus restoration. No duplicate state machine or clock.
4. Results: compact header with final run/model identity and HTTP/E2E choice; primary KPI hierarchy; native section buttons for Overview, Time series, Components, Brokers/partitions, Replicas, Message copies and Signals. Render only the active detail section. Preserve every prior metric and existing heuristic semantics. No ARIA tab/menu roles on ordinary section buttons or form disclosures.
5. Current docs, focused unit/browser tests, independent review, three-model standalone review files and actual screenshots. Compare budgets and Worker bytes to Task03; preserve all old outputs/reports.

## Acceptance and verification

- Twelve actual component kinds; Queue saturation→drain with rejected-so-far retained; missing/zero capacity; sparse/gapped frames; exact current vs final/observation labels. Final replica/partition values do not masquerade as current history.
- All existing edit/validation/UNREVIEWED/hash/invalidation, selection and export actions remain. No form rebuild per frame; section/motion/boundary changes cannot run DES.
- All lifecycle actions, pending replay intent,4× default and0.5–8× speeds, OS motion/hidden-tab manual resume unchanged. One contextual button keeps focus and reports its action accurately.
- Actual unequal sample timestamps and step/gap geometry, accessible values, null/empty handling and no network/latency guarantees. Success percentiles are labelled successful samples only.
- Node24/26 unit/integration, three-browser E2E including three approved models/Kafka/HTTP-vs-E2E failure/unfinished work, native keyboard/responsive cases, independent review closure. Preserve Task03 geometry/renderer/Worker and six approved SHA-256 values.
- New normal HTML ≤5MiB, package≤2MiB,128 active/pool, one RAF, offline/CSP, reproducible local Skill. Serial frame/input/structural cleanup smoke; full heap/soak/final Viewer accessibility stays Task05. Record Firefox full all-kinds axe limitation honestly if it persists.
