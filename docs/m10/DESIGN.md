# pSim Studio Viewer — design specification

Date: 2026-11-13. M10-Task01 design contract; **production implementation starts only after separate Task02 approval**. Baseline: `18bdc68c32ee061ce0780e135fd9a9b300a0a32d`. M1–M8 and M9-Task01–06 technical evidence remains accepted. M9-Task07 final product acceptance is deferred; this specification is not a Release decision.

## 1. Official reference and interpretation

The [user-provided 1280×720 reference](reference/psim-studio-viewer.jpg) is the visual authority for M10. [Provenance and SHA-256](reference/README.md) identify its exact bytes. Keep this same image for Task02–05 comparisons. The [static review prototype](prototype/studio.html) applies the layout and tokens; it is not the Viewer, does not calculate, and contains no simulated results.

Retain the reference's full-screen Studio, spacious central Canvas, compact toolbar, left navigation/explorer, right Inspector, lower central Results, restrained borders, kind icons, node cards and curved directed edges. Use system fonts and inline SVG. The photograph is not a source of metrics, topology rules, configuration defaults or supported guarantees. Its “At least once” label must not enter the product. Do not infer a delivery guarantee from an acknowledgement. Queue and Kafka remain distinct existing models. Charts require actual saved data, not traced reference artwork.

Decision order: existing calculation/approval contracts → user-approved workspace structure → this specification → static prototype. Tokens and dimensions below are implementation defaults. The prototype is a visual example, not a new source of simulation semantics.

## 2. Principles and ownership

1. Architecture and actual sampled request flow have the greatest visual weight.
2. Calculation, replay, saved current state and final outcomes have separate labels.
3. Show essential state first; expand configuration, sampled records, hashes and provenance on demand. Expansion must preserve access to every existing function.
4. Kind color identifies a resource. State uses separate text and symbols. Neither color nor movement is the only source of meaning.
5. Reuse the existing TypeScript/SVG/CSS runtime. No React, React Flow, D3, new animation framework, remote fonts, CDN or runtime network access.

| Existing owner | Retained responsibility / M10 integration |
| --- | --- |
| Engine / canonical result | All DES work, virtual timestamps, workload, latency and outcome authority; no design changes |
| WorkerController | Existing model/result validation, run/sequence guards, bounded completed-run visualization receipt and cleanup; no new transport |
| Viewer + DraftModel + forms | Single selection/draft/control owner; move existing views and bind contextual actions to existing methods |
| FlowTimeline | Same ordered events, 120ms presentation waves, coverage and cursor; no resampling for screen width |
| SvgParticleRenderer | Same presentation clock, speed, maximum/pool 128, one RAF, visibility/motion policies and generation guards |
| GraphView | Layout, one geometry registry, node/edge/particle coordinate space, view-only camera and selection affordances |
| ReplayView / replayState | Exact saved frame lookup and separate sampled observations; no interpolated counters |
| ResultsView | Independent final canonical Metrics, tables, pagination and chart data |
| Builder / Skill | Same embedded assets, classic Blob Worker, CSP, reproducible single-mjs distribution |

Do not add a second playback controller, clock, selection store or animation loop. Session view state (panel sizes, open sections, camera and selected item) is in memory and outside architecture/result JSON. Reuse settings across graph replacement as the Viewer already does. No new persistence requirement.

## 3. Workspace layout and dimensions

```text
┌────────────────────── Top Toolbar ─────────────────────────┐
│ Left Sidebar │           Architecture Canvas    │ Inspector│
│              │                                  │          │
│              ├────────── Results Panel ──────────┤          │
└──────────────┴───────────────────────────────────┴──────────┘
```

Use a viewport application shell with CSS Grid named areas. `min-block-size:0` and `min-inline-size:0` allow each pane to shrink. Use `100dvh` with a `100vh` fallback, `inline-size:100%`, not `100vw`. Panel bodies use `overflow:auto`, stable scroll gutters and contained overscroll. Do not hide content overflow to conceal sizing defects. The desktop document does not grow into a dashboard; small/zoomed layouts may scroll as specified below.

| Geometry token | Default | Allowed values / behavior |
| --- | ---: | --- |
| Toolbar | 60px minimum | Grows with text; excess secondary controls enter labelled overflow |
| Left pane | 208px | 192–304px expanded; 48px collapsed rail |
| Inspector | 280px | 264–384px expanded; 48px collapsed rail |
| Results | 176px | 144–360px expanded; 48px collapsed header |
| Workspace gap / outer inset | 12px / 12px | Left rail may meet viewport edge; maintain central pane separation |
| Usable desktop Canvas | ≥560×360px target | Excludes Canvas header; clamp panel expansion first; use responsive modes when it cannot fit |
| Panel radius / border | 12px / 1px | Soft border is decorative; meaningful control boundaries use stronger token |
| Node at logical 100% | 216×136px | Fixed card bounds; name has two lines; no state-dependent resizing |
| Node padding / icon tile | 16px / 32px | Icon itself 24px |
| Node column / row pitch | 304px / 184px | 88px horizontal and 48px vertical gap; reserve edge labels |
| Normal control / coarse pointer | ≥36px / ≥44px | Toolbar may be compact; never smaller than 24×24px target |
| Focus ring | 3px + 3px offset | Never removed without equivalent; forced-color outline retained |
| Shadow | `0 2px 8px #17253b0a` | Panels restrained; nodes `0 4px 12px #17253b0d`; not a state signal |
| Spacing scale | 4, 8, 12, 16, 20, 24, 32px | Use rem equivalents for HTML text/control spacing |

At 1280×720, default columns leave about 740px for the central panes. Canvas is taller than Results and occupies the largest single content region. At 1440×900 it gains the extra space. Exact card positions follow the model, not the photograph. At a constrained height, reduce Results to its header before taking Canvas below the target; never make controls unreachable.

### 3.1 Panel resize and collapse

Task02 introduces collapse buttons and focusable resize separators, retaining the mounted form/view instances. Each separator has its pane's accessible name, `role=separator`, correct orientation, `aria-controls`, min/max/current values and a pixel `aria-valuetext`. Left/right arrows move vertical separators; up/down move the Results separator. Step 8px; Shift step 32px; Home/End reach current allowed bounds; Enter collapses/restores. A separate native button offers the same collapse operation. Pointer drag uses capture and releases on pointerup/cancel/dispose. Double-click restores default size.

An 8px visible gutter has at least a 24px non-overlapping hit region; provide 44px collapse-button targets on touch. Clamp sizes to preserve central space; expose adjusted bounds to assistive technology. Keep focus on the separator during resize. Move focus to the collapse button before hiding its pane; restore prior pane focus only on explicit expansion. Width changes do not recreate GraphView, reset playback or run DES. No continuous resize RAF is added. Pointer updates change layout variables; the existing renderer retains its sole RAF ownership.

## 4. Panels and interactions

### 4.1 Top Toolbar

Order: pSim brand → model name/version → read-only approval badge → primary **Run** → contextual playback → speed → **Show results** → Export → More. Model names can ellipsize visually; full name remains available in model details. Do not turn the approval badge into an approval action.

Keep calculation and playback states visible separately. Contextual control bindings preserve [playback.md](../contracts/playback.md):

| Condition | Contextual action | Behavior |
| --- | --- | --- |
| Loading / initial no data | Play disabled with visible reason | No fabricated replay |
| Calculation running / pausing / paused | Pause calculation / Pausing… / Resume calculation | Existing controller pause/resume; preserve pending replay intent |
| Preparing display package | Pause pending replay / Resume pending replay | Existing intent prevents unwanted autoplay; final Metrics may already be available |
| Ready or stopped replay | Play / Replay | Existing renderer; no DES RUN |
| Playing / paused replay | Pause playback / Resume playback | Same clock and saved-state projection; visibility reason remains distinct |
| Completed replay | Replay | Rewind and reuse the package |

Use native buttons. Contextual replacement must preserve focus, accessible name and disabled guards from `Viewer.updateControls`. Run remains a new calculation, distinct from Replay. Stop is in More with label **Stop calculation**, **Stop replay preparation**, or **Stop playback** matching the existing operation. Stop cancels live DES/handoff where applicable; stopping completed replay does not cancel its result. Keep live-calculation Stop one menu activation away, keyboard reachable, with calculation status beside Run.

Export offers **Architecture JSON** and **Results JSON**, preserving exact-byte architecture export and result validation. Results export is disabled before a canonical result. More holds Import architecture JSON, Reset playback, Reset simulation, Restore Original Model, Motion, displayed flow and model details/notices. Import/edit remain locked after Run until Reset simulation. Explain disabled causes next to the affected section, not only in hover text. No browser HTML export or publication action is added.

Default speed stays 4×; retain 0.5×/1×/2×/4×/8×. Motion choices System/Off remain; OS reduced motion always wins. Show results selects exact final state only when result and package exist; final results remain independently readable if visualization fails. Readiness and data-unavailable errors must be visible even with More closed.

### 4.2 Left Sidebar

Use a navigation landmark with Overview, Traffic & Workload, Configuration and Assumptions. These open secondary pane content in the same left region; do not replace the Canvas with a page. Overview shows the Component Explorer and compact model information. Keep an obvious Components return action in other sections. Model name/version, seed, arrival duration and approval are summarized at the bottom; full details are expandable.

Explorer lists **every actual component**, sorted with the current stable ID order. Show kind icon, component label, selected indicator and a concise saved-state label when available. Selection and Canvas selection use the Viewer's single component ID. On explicit Explorer activation, reveal that node in the camera without changing replay time. Do not pan on every state update. Long names wrap to two lines and remain fully readable in Inspector. Use a normal list of native buttons, not a tree without hierarchy.

Traffic & Workload retains the workload selector and full existing traffic/distribution forms. Selection chooses the form to edit; **all workloads still run together**. Configuration holds seed, duration, drain, sample interval and simulation budgets; component settings remain in Inspector. Assumptions holds accepted flags, impact and provenance read-only, with sources/limitations disclosure. No UI approval bypass.

Pending edits must survive pane collapse/navigation. Retain the existing Apply/Discard guards: do not change workload/component/edge selection or run/export with unresolved edits. Show the current form and focus its Apply/Discard controls when blocked. Applied model edits keep existing validation, UNREVIEWED status, hash recalculation and stale result cleanup. No automatic “accept assumptions” or model publication.

### 4.3 Architecture Canvas

Header: Architecture title, calculation badge and replay badge; second line current virtual time/computed end, saved-frame as-of time when held, display coverage and speed. Keep the precise presentation position/duration and arrival/drain allowances in an expandable timing section. Playback progress is presentation progress; calculation progress remains separately labelled. Neither is latency. Clock text is not an aria-live stream.

Use `#d7deea` dots at a 20px grid pitch on white. Grid is decorative and omitted in forced colors. Camera controls: Select, Pan, Fit, Zoom out, percentage, Zoom in; retain keyboard pan buttons in an accessible Canvas tools disclosure. Range stays **25–200%**, matching existing zoom limits. Zoom uses a single view transform for nodes, edges and particles. Fit may use a smaller overview scale for a large graph; its percentage must be accurate and one action restores readable 100%. A Fit overview is not an editable zoom-limit change.

Blank-space drag in Pan mode or Space+drag pans; selection mode click selects. Never move a model node by dragging. Restrict pointer gesture capture to the Canvas; retain normal touch scrolling elsewhere. Keyboard controls provide equivalent pan/zoom/fit. Do not intercept arrows used by forms or the existing node roving navigation. Escape exits temporary Pan or clears an edge selection without deleting model content.

Node activation and Explorer stay synchronized. Edge activation selects an edge Inspector using its qualified visualization ID; preserve the connected-edge selector as a keyboard alternative. Use a ≥12px transparent stroke hit area plus a visible 2px edge; maintain ≥24px usable access through the edge list where edges are close. Direct edge selection, drag pan and Fit are **new presentation affordances in Task03**, not existing features claimed as complete.

### 4.4 Right Inspector

Default: selected icon/name/kind → current saved state and as-of stamp → kind-specific primary metrics → optional saved-data chart → Configuration → folded technical details. If nothing is selected, show selection guidance and model overview. Component/edge selections share the same Inspector; no second selection store.

**Queue example:** saved backlog / `config.capacity`, instantaneous fill, in-flight copies separately, cumulative rejected publishes as of that frame, actual overflow behavior “Reject new publish”, publish latency configuration. Queue backlog includes pre-ack reservations and excludes in-flight copies. Do not label cumulative rejects as current backlog. The reference's delivery guarantee is omitted.

Charts are optional and bounded. Queue/Kafka/PubSub broker history can use only retained `VisualizationData.frames[].counters.brokers` entries plus a correctly labelled final point. Use a step/point plot at their actual virtual times; do not smooth or invent missing values. Show “Saved samples; gaps possible” and a table of the same values. If tables/frames are omitted, show unavailable text instead of a curve. Canonical snapshots provide global queued/in-flight copies and component active/queued values, not per-broker copy history. Never repurpose the global chart as a selected Queue chart. Distinguish whole-run history from the cursor's saved state; later points must not appear to have happened at the current cursor.

Technical details retain connected edge counters, sampled root/event inspection, IDs/time/ordinal/reasons, handler step order including cache miss steps, claims/sources, model limitations, assumptions/impact and hashes. Existing first-50 source/claim display bounds and full JSON export remain; disclose truncation. Whole-run sampled records can include future-to-cursor events and must retain that label. Edge Inspector shows source/target, flow/step/subscription/route, request/publish-ack/delivery semantics, saved counters, completeness, observations and coverage. A partial edge table is never labelled exact.

### 4.5 Bottom Results

Header: Results · **Final calculation** (or Partial/cutoff status) · HTTP / Root E2E scope · Details · collapse. KPI row: Offered, Succeeded, Failed, Unfinished, Failure rate, success p50/p95/p99, arrival-interval throughput. Default visible emphasis is counts then p95; horizontal/reflow layout accommodates all values without tiny text. Additional max, sample count, failed-latency distribution, unfinished ratio and drain-interval throughput are in Details. If count space is scarce, keep Offered/Succeeded/Failed/Unfinished visible and put remaining KPIs in the next row inside the scrollable Results body. Use **Unfinished**, not a vague Pending alias.

Results sections: Summary; Time series; Components; Brokers & partitions; Consumer replicas; Message copies; Signals. Use labelled native scope radio controls for HTTP/Root E2E. Use buttons/sections or a fully keyboard-operated tab pattern for detail navigation. Preserve the time-series table's 200-row pagination. Only render the active detailed table/chart; do not duplicate all result data into hidden DOM.

HTTP success can precede asynchronous completion. Message-copy counts have their own section and units, never added to root success/failure. Global copies obey accepted = queued + in-flight + completed + failed. Failure includes rejection where the existing counter contract says so; do not add rejection again. Null denominators/latency samples display “No arrivals”/“No samples”, not zero. Signals remain the existing heuristic inspection hints (occupancy ≥85%, capacity rejection, terminal backlog), not a new bottleneck analyzer.

## 5. Design tokens and typography

[tokens.json](tokens.json) is the machine-readable token source for M10 implementation. CSS names use `--psim-<name>` (e.g. `--psim-surface`). No external color/font runtime is needed. Fixed sRGB hex values avoid dynamic tint variability. Minimal Light remains the supported theme; do not add dark mode in M10.

| Token | Hex | Purpose |
| --- | --- | --- |
| background / surface / surface-alt | #f6f7fb / #ffffff / #eef2f7 | Workspace, panels, secondary areas |
| border / control-border | #d7deea / #718096 | Decorative divisions / identifiable control boundaries |
| text / secondary / muted | #17253b / #53657b / #5b6b80 | Primary, secondary, metadata |
| primary / primary-soft / focus | #3155e7 / #eef2ff / #1d4ed8 | Run, selected background, focus |
| success / warning / failure | #15803d / #b45309 / #b91c1c | Text+symbol outcomes, saturation, rejection |
| edge / grid | #53657b / #d7deea | Meaningful lines / decorative dots |

Kind accents and matching tile surfaces are in the icon table below. Kind accents can color icons, a small card border and kind label. Main names stay neutral. Operational badges have an explicit word and shape: idle ○, occupied ◉, waiting ◷, blocked ⏳ (use inline SVG glyph rather than platform emoji), capacity reached △, observed rejection ×, completed ✓. No permanent green “healthy” dot when the model has no health signal.

Normal text must reach 4.5:1 against its surface; meaningful icons, focus and state/control boundaries 3:1. Decorative soft borders and grid do not carry required meaning. Token checks cover accent on its tile and white, text on all three surfaces, primary white label and selection/focus contrast. Do not reuse a pale fill as text. Forced-colors uses Canvas/CanvasText/ButtonText/Highlight borders and outlines; retain labels/shapes.

Font stack: `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. Numeric values use tabular figures; hashes/IDs use `ui-monospace, SFMono-Regular, Consolas, monospace` in details only.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Brand | 24 / 28px | 700 |
| Workspace title | 18 / 24px | 650 |
| Panel title | 16 / 24px | 650 |
| Node name | 15 / 20px | 650 |
| Node kind / metadata | 12 / 16px | 600 / 400 |
| KPI value | 26 / 32px | 650 |
| Metric label / body / secondary | 13 / 18px, 14 / 20px, 12 / 18px | 500, 400, 400 |

Use rem equivalents in HTML. SVG cards use logical units and a readable 100% reset; do not shrink type to cram more nodes. Names wrap to two measured lines within 152px; ellipsis plus full Inspector/accessibility text handles overflow. Do not rely on hover/title alone for the full name. Text enlargement triggers responsive layout rather than clipping controls.

## 6. Icon and node system

Use the local [inline SVG symbol sheet](icons.svg): 24×24 viewBox, 1.8px rounded strokes, no external references or library. Reuse glyph ID in Explorer (18px), card (24px) and Inspector (24px). Beside an existing kind/name label icons are decorative (`aria-hidden`); standalone meaningful graphics need an accessible description. No product logos.

| Actual kind | Display label / symbol ID | Accent / tile | Card primary data |
| --- | --- | --- | --- |
| http-service | REST API · `api` | #2563eb / #eff6ff | Held slots active / (replicas×concurrency), local processing, component waiting |
| processor | Generic Service · `service` | #475569 / #f1f5f9 | Same slot accounting; expose actual kind “Processor” |
| message-consumer | Consumer · `consumer` | #7c3aed / #f5f3ff | Replicas×concurrency, active/processing/child-blocked; broker waiting is separate |
| db | Database · `database` | #0f766e / #f0fdfa | Held slots / concurrency, component waiting |
| nosql | NoSQL · `nosql` | #0f766e / #f0fdfa | Same actual concurrency/waiting; distinct label/glyph |
| cache | Cache · `cache` | #0e7490 / #ecfeff | Held slots/concurrency, waiting; hit/miss totals in details |
| queue | Queue · `queue` | #b45309 / #fff7ed | Backlog/capacity, in-flight separately; cumulative rejections |
| event-stream | Event Stream · `stream` | #4338ca / #eef2ff | Backlog, partition count; final partition/owner details |
| pubsub | Pub/Sub · `pubsub` | #be185d / #fdf2f8 | Copy backlog, subscription count, cumulative publish rejection |
| object-storage | Object Storage · `storage` | #0369a1 / #f0f9ff | Held slots/concurrency and waiting |
| external-service | External Service · `external` | #047857 / #ecfdf5 | Held slots/concurrency, waiting; cumulative external failures |
| load-balancer | Load Balancer · `balancer` | #334155 / #f1f5f9 | Active routing and actual target-flow count; no invented capacity |

For `preset=kafka-simplified`, display “Kafka · simplified Event Stream” with `stream` icon; otherwise never relabel every Event Stream Kafka. “Generic Service” is a presentation label for Processor, **not** a new kind or synonym for External Service. A Mail provider remains External Service, without inferred email protocol behavior.

Card hierarchy: icon/kind → name → state + primary number → occupancy/backlog bar where valid → one secondary line. Occupancy bars show **instantaneous held slots**, not CPU load or the final time-averaged `occupancy` metric. `active` includes local processing and child-blocked slots; `processing` and `active-processing` stay separate. Fully occupied does not imply failure. Zero/unknown denominators produce no bar.

Queue fill = saved broker queued copies / capacity. Pub/Sub aggregate capacity = actual subscription lanes × capacityPerSubscription; Event Stream aggregate capacity = partitions × capacityPerPartition. These aggregate bars cannot establish that every lane has room: label “total backlog capacity; individual lanes may be full”. Do not infer hottest-partition fill from aggregate counters; final partition data can show it in Inspector. Per-partition current history is unavailable. Consumer queueCapacity remains 0; never show a consumer FIFO that the model does not have. Load Balancer has no configured slot capacity; no utilization percentage is invented.

Selected card: 2px primary outline plus selected text/pressed state, independent of accent. Occupied: static local/blocked labels; no decorative pulse. Full capacity: triangle + “At capacity” based on saved occupancy; rejection badge requires actual cumulative rejected count and says “Rejected so far N”. Failure: × sampled failure cue labelled with event timestamp, or a separately labelled cumulative failure count. A last historical failure must not permanently label the component currently failed. Unknown saved state: dash + “Saved state unavailable”. No counts are derived from particle density.

## 7. Edges, particles and layout

Keep existing `connections(model)` flow/step/subscription/route enumeration and qualified visualization IDs. Existing publisher→broker edge is **synchronous publish/ack**, solid; broker→consumer delivery is asynchronous, dashed. Do not dash every edge touching Kafka/Queue. Call and return traverse the same curve in opposite directions. Legend explains solid sync request/response, solid publish/ack, dashed async delivery and the existing request/response/delivery/failure glyphs.

Default path is the existing cubic curve adapted to new card port offsets (right midpoint→left midpoint). Use the **same geometry object** for SVG `d` and `pointAt(t)`. For backward or overlapping connections use deterministic side/bottom ports and a rounded detour outside card bounds. Sort parallel edges by qualified ID and offset control points by 12px; no new logical connections. End arrow stays visible outside the card. Selected edge uses primary stroke + thicker/outlined treatment, without changing its sync/async dash meaning. Use an observed × cue for failure and separate cumulative counts, not permanent “currently failing” styling from an old failure.

Particles remain the authoritative sampled transitions, including reverse responses/acks and forward deliveries. Preserve current shapes, 120ms logical presentation movement, causality, gapped-root omission, fallback text, 128 active/pool cap and single RAF. Camera pan/zoom transforms all SVG layers together; changing size/camera does not reconstruct FlowTimeline or change its digest. Never animate a static prototype or idle edges to look active.

Reuse stable ID-sorted topological levels, existing model.view.positions overrides, and DAG validation. Only presentation card dimensions, gaps, extents and port routing change. Linear paths advance by level; branches use stable rows; multiple consumers/databases retain distinct IDs; mixed sync/async connections retain semantics. Pre-supplied positions remain honored and bounded; do not write new positions from pan. Detect overlaps when larger cards meet old positions: show view guidance and route safely rather than silently changing supplied coordinates. Manual layout editing stays excluded.

For dense graphs (up to existing 200 nodes), permit wide/tall scroll/pan extents and Fit overview; select/reveal gives a readable local view. Do not force all nodes into miniature cards. Long labels do not resize cards during replay. Edge labels are compact, full semantics in Inspector. Existing sorting/layout is deterministic; positions from the reference are not hardcoded.

## 8. Responsive and accessible behavior

| Available CSS viewport | Behavior |
| --- | --- |
| ≥1200px wide and ≥680px high | Full Studio; default panels; clamp resize to Canvas minimum |
| 900–1199px or constrained height | Left rail 48px by default; Inspector opens in a labelled drawer; Results compact/collapsible; Canvas retains priority |
| <900px | Canvas plus compact toolbar/Results; left navigation and Inspector open on explicit actions as native modal dialogs; only one at a time |
| 320px / high zoom / enlarged text | Reflow toolbar and KPI text; permit document vertical scrolling; panels become full-width sections/dialogs; Canvas remains a labelled two-dimensional scroll area with list alternative |

A drawer never deletes its underlying form state. Native modal dialog restores focus to its trigger on close; Escape dismisses without discarding edits. Desktop nonmodal panes do not trap focus. Keep DOM/focus order Toolbar → left navigation → Canvas → Results → Inspector; no CSS visual reorder of focusable controls. A skip link targets the Canvas heading; other labelled regions can be reached by landmarks/headings. Keep Inspector discoverable when Explorer opens it.

Native buttons/selects/radios/details, labels, one main landmark, logical headings, roving node keyboard navigation and a connected-edge list remain. New tab widgets require arrow/Home/End keyboard behavior and explicit active state; plain navigation buttons are the simpler default. Hide collapsed content from focus/accessibility, not only visually. Text, symbols and accessible names identify selection, calculation/replay states and cutoff. Meaningful lifecycle changes use the existing polite status; no frame-by-frame announcements.

Respect OS reduced motion OR Motion Off: exact final state, Metrics and Inspector remain, zero moving particles, no new panel transitions. Native hidden-tab pause and explicit visible Resume remain unchanged. Forced colors keeps borders, selection, focus, arrow direction and textual status; discard decorative grid/shadows. Test keyboard, 200% text, browser zoom/reflow and 320px reachability; screenshots alone do not prove accessibility.

## 9. Existing feature mapping (no deletion)

“Existing” below means present at baseline; placements are future M10 implementation work. New presentation affordances are listed separately in §4/§7, not substituted for these functions.

| Existing function / data | Studio destination | Contract / guard retained |
| --- | --- | --- |
| Run simulation | Primary toolbar Run | New DES; pending edit/state guards |
| Stop simulation / Stop playback | More → contextual Stop | Cancel live work vs stop prepared preview; partial result retained |
| Play/Pause/Resume/Replay | One contextual toolbar button | Calculation and replay labels/intent remain distinct |
| Reset playback | More → Reset playback | Rewind same package, no DES |
| Show results | Toolbar | Exact final state; no fake result during calculation |
| Playback speed | Labelled toolbar select | All five speeds, default 4×, view-only |
| Motion Off / reduced motion | More → Motion, visible reduced badge | System/Off; OS reduction cannot be overridden |
| Reset simulation | More → Reset simulation | Discard results/package, unlock current draft |
| Restore Original Model | More → Restore Original Model | Initial embedded bytes/model restored, results cleared |
| Import architecture JSON | More → Import | Existing 5MiB, UTF-8/schema validation and post-Run lock |
| Export architecture JSON | Export → Architecture JSON | Exact current bytes; integrity and dirty-form guard |
| Export results JSON | Export → Results JSON | Canonical complete/partial result, disabled without it |
| Workload selection and traffic/distribution edits | Left Traffic & Workload | Form target only; all workloads execute |
| Displayed flow selection | Canvas tools; More shortcut | Highlights existing flow, does not filter workload |
| Seed/duration/drain/sample interval/budgets | Left Configuration | Existing validated form, lock, Apply/Discard |
| Component configuration/distributions | Inspector Configuration | Existing editable numeric/distribution fields; other fields read-only; no new editor |
| Model hashes/versions/approval | Compact toolbar + left model details | Full file/model SHA, schema/engine/math versions and UNREVIEWED badge; no approval button |
| Sources/model limitations | Left Assumptions → Sources; Inspector linked claims | Existing bounded display/full export |
| Assumptions/provenance/accepted flags | Left Assumptions; Inspector relevant claims | Read-only accepted metadata; edits require existing external approval workflow |
| Component selection / keyboard navigation | Explorer + Canvas | Single Viewer selected ID and existing dirty guard |
| Connected edge selection | Inspector edge list; direct Canvas edge in Task03 | Qualified ID, same flow semantics; guard unsaved component edits |
| Sampled event inspection | Inspector Details → Sampled events | Root selector, ≤64 rows/root, timestamps/IDs/coverage, whole-run label |
| Exact aggregate counters | Canvas saved-state disclosure; Inspector; Results Details | As-of frame time+ordinal; global totals exact, incomplete edge tables labelled |
| HTTP metrics | Results → HTTP | Separate final/partial scope, all counts/latencies/throughput |
| Root E2E metrics | Results → Root E2E | Includes all accepted descendants, separate from HTTP |
| Message-copy metrics | Results → Message copies; Inspector broker summary | Attempts/copies/ack/rejection/terminal/in-flight remain distinct |
| Time-series metrics/chart | Results → Time series | Existing canonical global chart/table, actual times and 200-row pagination |
| Component occupancy, queue wait, cache/external/clamp totals | Results → Components | All original columns, time-average vs current distinction |
| Queue/Kafka backlog, partitions and owners | Results → Brokers & partitions | Final exact tables, lag=backlog+in-flight, no Kafka offset semantics |
| Consumer replica occupancy/idle | Results → Consumer replicas | Existing final per-replica metrics; no invented replica history |
| Existing signals to inspect | Results → Signals | Heuristic labels, no automatic diagnosis |
| Handler steps/cache miss branch order | Inspector Details → Handler | Actual ordered model steps preserved |
| Run/cutoff/error/progress states | Toolbar status + Canvas status + Results banner | Cancel/limit/drain unfinished/no arrivals visible; no silent success |
| Replay coverage/geometry/data-unavailable notices | Canvas status disclosure + Inspector | Safe aggregate fallback; absence of movement does not mean idle |
| Zoom/pan buttons and notices/licenses | Canvas tools; More → Notices | Existing keyboard controls and local notices remain reachable |

## 10. Verification contract and immutable boundaries

Task01 changes documents/design assets only. Task02–05 must use [PLAN.md](PLAN.md) and the same baseline inputs/reference. Preserve six published JSON/HTML files and all old M8/M9 reports/evidence byte-for-byte. New review HTML/screenshots use separate `artifacts/m10-taskNN/` paths. Never overwrite published outputs to apply the new design.

Hard caps: HTML **5,242,880 bytes**, mjs **5,242,880 bytes**, visualization **2,097,152 canonical UTF-8 bytes including newline** (not heap), 128 active particles, 128 SVG pool, 128 sampled roots, 64 events/root, 8,192 records, 256 frames, 2,048 detailed edge keys, 64KiB chunks/two outstanding, one RAF, ≤10Hz frame projection. Existing simulation budgets, deterministic canonical results/hashes and approval/reapproval/version immutability remain. Do not change Engine or Worker for panel styling.

Builder CSP stays hash-authorized scripts/styles, Blob Worker, no connect, data/blob images, no object/base/form actions; no unsafe-inline/eval, remote assets or network. Inline icons/chart markup must use trusted constants and existing safe DOM text creation for model labels. Use reproducible build scripts and retain Skill shape/offline installation.

Task06's measured [baseline and limits](../verification/M9-TASK06.md) carry forward with their platform/API limitations, not a blanket performance guarantee for the new UI. Final screenshot comparison measures region proportions, typography/spacing, card/icon/edge hierarchy and visible semantics; changing numbers between frames is expected and not a pixel defect. Production must actually animate retained requests; this static prototype does not fulfill that runtime acceptance item.

Primary platform references checked for this specification: [WAI window splitter pattern](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/) (pattern notes its example/review limitation; test actual keyboard behavior), [MDN viewport length units](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length), and [WAI non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Use local three-browser verification as the compatibility authority.
