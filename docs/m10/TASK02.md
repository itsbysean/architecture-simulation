# M10-Task02 — Workspace research and implementation plan

Baseline: `05ba05c490f644260eaa55afdda4e406b71e2872`, clean local main. Task01 required documents, tokens, twelve icons, unchanged official image (SHA-256 `1539ab8db5f6365cca19a90954c743055714f31f8cf9af7232d2a1945c19635b`), machine PASS and browser evidence are present. Task01 is complete. Its historical verifier is not rerun because it writes old evidence. M11 is a roadmap note only.

## Research and boundaries

Viewer owns a single DraftModel, WorkerController, GraphView, ReplayView and ResultsView. It already aborts static DOM listeners and removes visibility/media listeners on disposal. GraphView owns the SVG/geometry/renderer; panel movement must never reconstruct it. FlowTimeline, renderer clock, saved-state projection, canonical result path and Worker transport need no change. Existing numeric/traffic edits use one ParameterForm and Apply/Discard guards. Split its visible groups without creating a second draft/form store. Existing ResultsView remains intact and scrolls inside its new panel.

The current app creates a wrapping header, a 28rem diagram and a full-page results section. Replace that shell/CSS rather than keep two competing layouts. Existing tests assume all controls/forms are visible and the Inspector moves below the diagram at 900px; update their navigation steps to the approved Studio paths, retaining their behavior assertions.

## Implementation sequence and ownership

1. **Workspace:** add a small `StudioWorkspace` presentation owner for shell, panel dimensions, collapse, pointer/keyboard resize, responsive measurement and one native modal drawer wrapper. Reparent the same left/Inspector pane into the drawer on small screens. The wrapper always remains a dialog; the panes remain ordinary sections. No swipe animation, persistence or extra RAF.
2. **Viewer integration:** reuse current control instances/listeners, forms, IDs and state callbacks. Toolbar has primary Run, existing playback/speed/Show results and Export/More disclosures. Simulation navigation selects Overview/Traffic & Workload/Configuration/Assumptions. One delegated Explorer handler selects actual model IDs. Canvas tools and precise timing/help/coverage use disclosures. Keep compact current virtual/playback status visible. Maintain exact results and Inspector content.
3. **Tokens/icons:** apply approved fixed CSS tokens; use locally authored twelve-kind SVG paths in Explorer only. Keep existing graph cards, geometry, edges, particles and projection unchanged for Task03.
4. **Lifecycle:** panel state is view-only. Keep form instances on navigation/collapse/drawer transitions. One ResizeObserver measures shell and toolbar (window resize fallback); pointer capture listeners live on three separators and are aborted/disconnected on disposal. Native dialog owns focus containment/Escape. Closing a drawer preserves edits. No Engine/Worker calls from layout.
5. **Verification:** pure size/mode/keyboard unit checks; three approved-model calculation/display/timeline regressions; all affected existing browser suites plus Workspace interactions, responsive/keyboard/axe checks and moving-particle resize/cleanup. Generate three new standalone review HTML files under `artifacts/m10-task02`. Compare current layout screenshots to the official reference. Sample frame/input/lifecycle behavior without rerunning the full Task06 benchmark matrix.

## Geometry and responsive decisions

Use approved 208px left (192–304), 280px right (264–384), 176px Results (144–360), 48px collapsed rails and 12px gaps. Keep preferred expanded sizes in session state; derive effective clamped sizes from available space so viewport changes do not erase preferences. Protect a 560px central width and 360px drawing-height target in normal desktop layouts. Below 1200px or 680px high use compact rail/drawer behavior; below 900px both side panes use one native modal wrapper and toolbar launchers. Short/high-zoom layouts may vertically scroll to keep controls readable. Results remains below Canvas only.

Separators expose orientation, controlled pane, current/min/max pixels and a text value. Arrows follow separator movement (right Inspector and lower Results invert size direction), step 8px/Shift32px, Home/End bounds, Enter collapse, double-click default. Capture ends on pointerup/cancel/lostcapture, viewport mode change and disposal. No document-wide drag listener or rendering loop.

## Acceptance and exit

Task01 DESIGN/PLAN remain the contract. Preserve all feature mappings, canonical/model/display/timeline hashes, approval/version semantics, six outputs and historical M8/M9/M10 records. Maintain strict offline CSP, 5MiB HTML/mjs, 2MiB display bytes, 128 active/pool and one RAF. Record tests, sizes, evidence, independent review and limitations in `M10-TASK02.md`. Complete local-main delivery, then pause. Task03+, M9-Task07, remote push/deployment/Release are excluded.

Platform guidance checked: [WAI splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/), [native modal](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal), [pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture). Actual local Chromium/Firefox/WebKit tests determine compatibility. We use an unanimated native modal wrapper, not the optional swipe/scroll-driven drawer design.
