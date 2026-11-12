# M9-Task03 — Bounded SVG Particle Renderer

Baseline: `4a42de85cd2ea1920242ef4739a219fc22b1650d`. Scope: timeline, bounded edge particles, minimal Viewer integration and cleanup. Task04 states and Task05 full playback UI remain separate.

## Research

- `WorkerController` validates the completed visualization-v1 package and exposes it through the fourth constructor callback / `visualization`. No live event stream or Viewer playback clock exists yet.
- `GraphView` owns the SVG, stable component positions and cubic edge paths. The validator requires globally unique model IDs. Visualization-v1 nevertheless uses flow-qualified edge keys; add those alongside the existing connection ID and use the same control points for path `d` and particle positions. An initial duplicate-ID assumption was corrected against the owning validator; no schema or DES change is needed.
- `Viewer` replaces graphs on import/restore, resets the controller on Reset, and starts a new run through the existing Run button. Numeric edits retain geometry but change the calculation hash. Check package hash against the current draft at the Viewer boundary, not a stale Graph constructor hash.
- Current Metrics and node occupancy show the final calculation after completion. Task03 must label the particle replay separately; it must not imply that those final values follow the moving dot.
- The contract has per-root omission counts but no first-gap position. Use a conservative fallback: do not draw a per-request path for a selected root with omitted records. Missing geometry affects that root only; other valid paths remain usable.

## Plan

1. **Pure timeline:** select actual request entry/return/rejection, publish attempt/ack/rejection and message dequeue edge cues. Ignore non-movement events. Resolve qualified IDs and verify endpoints/direction. Do not create paths for omitted roots or synthesize network latency.
2. **Presentation stages:** retain `(timeUs, ordinal)` order. At each virtual timestamp, stage at most one move per root in a wave; independent moves can share a wave in ordinal order. Each wave lasts 120ms. Between timestamps advance virtual time at 1×. The first retained move is presentation origin; staging holds virtual time. Finish the remaining virtual interval to the package final time. These are display durations, not simulated latency.
3. **Bounds:** hard cap 128 simultaneous particles independently of the 128 sampled-root cap. Admit waves in authoritative order; omit excess cues and subsequent movement of the affected root, with explicit display coverage. No deferred unbounded queue. Timeline size is limited by the existing 8,192 records.
4. **SVG renderer:** one timestamp-driven requestAnimationFrame loop; lazily allocate at most 128 reusable SVG paths in one non-interactive overlay. Update transforms only. Use filled circle for sync request/publish, hollow circle for response/ack, diamond for async delivery; retain outcome metadata. Shared cubic geometry avoids per-frame DOM geometry reads.
5. **Integration:** GraphView owns the renderer/geometry; Viewer consumes `ready.data`, clears old replay before new runs/reset/model replacement, and disposes on removal. Existing Stop also stops the preview, including after calculation completes. Full Pause/Resume/Speed UI is deferred. Respect reduced-motion before/while autoplay without adding a new motion-settings UI.
6. **Tests:** pure ordering/geometry/gap/cap tests and injected-frame lifecycle tests; three approved model regressions; actual three-browser edge motion, pool bounds, repeated-run/import/disposal, Metrics/Inspector and standalone offline/CSP smoke. Preserve all 90 baseline verification/host files and six approved output hashes. Generate review HTML/screenshots separately.

The native platform basis is [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) and [SVG path commands](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/d). The retrieved `modern-web-guidance` motion guide requires visible stop/pause capability, transforms rather than layout writes, and static final content when motion is disabled.

## Implementation and review

The [renderer contract](../contracts/particle-renderer.md) documents the implemented projection/time mapping and API. [Verification](../verification/M9-TASK03.md) records the tests, preserved artifacts and review HTML/screenshots.

Review checked ordinal/causal ordering, shared geometry, exact cap admission, no source-package mutation, single-loop scheduling and stale callbacks. Disposal is terminal, including reentrant display notifications; detached overlays clear themselves. New-run/Reset/model replacement clears old DOM before accepting another package. Invalid geometry and partial source coverage stay local display omissions.

The ID research correction above did not require a contract change. Engine, Worker, visualization-v1, collector, canonical results and approval remain unchanged. Static node occupancy/Metrics are explicitly labelled final during the edge preview. Whole-root fallback for gapped traces is a known conservative limit, not completion of Task04 state visualization.

## Exit criteria

Actual observed edges visibly move with deterministic staged order, ≤128 active/pooled particles and one loop. Old callbacks/DOM cannot survive reset, replacement or disposal. Renderer operations cannot alter the package, canonical result, aggregate counters, model hash or approval. Unit/integration/browser checks pass. Report remaining state/playback/accessibility/performance work; do not implement Task04+ or publish remotely.
