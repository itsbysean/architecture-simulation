# M10-Task03 — Architecture Canvas research and plan

Baseline: `d1ef61a0f8c95dff7938e1aff66ef29185d7c4fe`, clean main. Only Task03 and the Task02 resize warning are authorized. Task04+, M9-Task07, remote delivery and Release remain excluded.

## Preflight

The unchanged development Viewer reproduces the ResizeObserver warning in Chromium, Firefox and WebKit during desktop → compact → narrow → desktop changes. The observer reads root/header/drawing sizes and synchronously changes pane widths and Canvas minimum height. Width changes wrap the observed header/bar, changing their height during the same delivery. This is a finite feedback sequence, not a DES or particle loop. Test-only callback instrumentation records the before/after styles and target sizes in `artifacts/m10-task03/resize-before.json`.

Minimal correction: coalesce observer notifications into one cancellable zero-delay task outside observer delivery. Direct user actions remain synchronous. Write layout custom properties only when changed. Dispose cancels the task. No persistent timer, new RAF or global error filter. The identical preflight after this correction has zero window/page errors in all three engines (`resize-fixed.json`), before graph implementation.

## Research

GraphView owns stable ID-sorted levels, SVG nodes/edges, qualified connection IDs and one particle renderer. FlowTimeline retains resolved geometry objects. Viewer owns selection and dirty-form guards; ReplayView owns the connected-edge selector and exact saved counters. Workspace owns sizes/drawers only. Current geometry is a single cubic over 190×78 rectangles; card typography is 10–13px. Explorer already uses twelve local icons. The default graph grows right by levels and down by rows; supplied positions remain authoritative presentation inputs.

The visualization package separates exact saved counters from retained observations. Component active includes local processing and child-blocked slots; waiting is separate. Broker backlog includes pre-ack reservations and excludes in-flight copies. Queue capacity is configured; Event Stream and Pub/Sub bars use total configured lane capacity and disclose that individual lanes can be full. Kafka is only the simplified preset. No capacity is invented for Load Balancer. Current per-partition/replica history is unavailable. Final Metrics and calculation hashes do not include view state.

## Implementation sequence

1. Pure card projection: configured capacities, saved counts/status, unavailable and cumulative outcome labels. Keep geometry and state separate.
2. Shared geometry: 216×136 cards, 304×184 level/row pitch, ports, cubic paths and deterministic parallel/detour routing. One geometry object supplies SVG path and particle positions. Honor supplied positions and disclose overlap.
3. GraphView: create bounded card DOM once, reuse local icons; update only changed text/attributes. Separate selected component/edge and displayed-flow emphasis. Reuse Inspector's edge list with one selection callback and existing dirty guard.
4. Camera: reuse SVG dimensions and its scroll viewport; blank-space pointer pan/capture, native wheel scrolling, Alt+wheel zoom (Ctrl/Meta browser zoom untouched), native zoom/100%/Fit/pan controls. Fit uses all curve control/node bounds. Explorer reveals only offscreen nodes. All SVG layers share the same scale; no timeline or geometry rebuild on camera/resize.
5. New unit/browser cases, normal three-model review HTML plus labelled probe files and additional fixtures. Measure frame/input/DOM cleanup against Task06 budgets; preserve historical bytes and decode Worker hash. Independent review before final checks/local-main merge.

## Acceptance and tests

- All twelve kinds, exact denominators, 0/unknown capacity, occupancy/blocked/waiting, broker saturation then drain, cumulative rejection, unavailable/sparse states, accessible long names.
- Curve endpoints/ports, deterministic parallel/branch routing and bounds, reverse particles; unchanged qualified IDs, timeline, display and canonical/model hashes.
- Three real browsers: selection/Explorer/Inspector, keyboard, pan/cancel/zoom/Fit, paused/moving replay while resizing/collapsing, reduced motion, cleanup, offline strict CSP. Capture actual data, not reference example values.
- Three approved models, Kafka/all-kind fixture, branch and dense long-name fixtures. Single RAF and 128 active/pool, 2MiB package, 5MiB HTML/mjs, no new dependency. Old six outputs and all baseline evidence remain byte-identical.
- Task04 retains Inspector/Results/contextual-toolbar final refinement; no such redesign in this task.
