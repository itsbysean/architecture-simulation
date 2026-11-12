# M9-Task06 — Performance, memory and offline verification

Baseline: local main `0b5797a5b0f9a5617dca756c473db3db1d8e46ee`. Task06 only; Task07, remote push, deployment and public Release are excluded. The user authorized local-main delivery and an end-of-task pause.

## Research and measurement plan (fixed before measurements)

The Engine emits ordered observations independently of its scheduler and PRNG. The bounded collector currently takes eight roots per 100ms window until 128 roots are selected. This can exhaust coverage early in a long run. Check this with a late spike before changing the algorithm. Final counters include every observation. Worker sends the canonical result first, then capped 64KiB display chunks (two outstanding), with a five-second handoff deadline. Main validates the complete package before constructing FlowTimeline. Renderer alone owns the RAF clock. Component/edge projection shares its cursor and notifies at most every 100ms wall time. A 120ms presentation wave holds virtual time; 1× duration includes every retained causal stage, not just virtual gaps. No product change is justified by file size alone.

Use three accepted models, the 20-node/100,000-root reference, saturation with unfinished work, a 200-node/500-edge graph, Kafka P<C/P=C/P>C and a hot partition, and a 30-second late-spike fixture. Save exact fixture bytes/hashes. A renderer-only burst may test the 128-node cap but cannot serve as a calculation oracle.

A supplemental wire-pressure fixture uses 200 nodes, 2,100 connections and 64-character identifiers. Its low arrival rate spreads discovery of edge counters across saved frames and approaches the 2MiB wire limit. This is a size/transport stress fixture, not a production workload. The same fixed overhead, handoff and heap criteria apply; no budgets change for this case.

| Check | Predeclared criterion |
| --- | --- |
| Reference, visualization off/on | ≤10s; ≤1,000,000 DES events; 100,000 successful roots; RSS increase ≤256MiB |
| Collector overhead | Median on ≤3× off, or added time ≤100ms for small fixtures; reference added ≤2s; record no-op observer separately |
| Canonical invariance | Exact canonical result/hash, model hash and streamed observation order digest match; no collector PRNG use |
| Handoff | Completed→validated/prepared ≤4.5s; hard cleanup deadline remains 5s |
| Main preparation | Validation and timeline/load each ≤250ms; report individual CPU time separately from transfer wall time |
| Frame callback CPU | p95 ≤8ms; single pending application RAF |
| Visible RAF interval | p95 ≤33.4ms on this nominal 60Hz host; max and >50ms counts reported separately |
| Interaction | Pause/Stop/selection/Show-results handler plus two RAF observations ≤250ms; not a GPU paint measurement |
| Startup | File navigation→Worker READY ≤2s; profiling excluded from startup measurements |
| Retained memory | Actual post-GC V8 used heap and backing storage, separately per Main/Worker; visualization increment ≤16MiB per thread versus off at matched phases |
| Repetition | Two warmup cycles, then 20 measured cycles; last-five minus first-five median ≤1MiB and fitted growth ≤64KiB/cycle; particle/Worker/listener cleanup must also hold |
| Long-run coverage | Retain activity in first and last quarter and an observed late rejection/failure when its lifecycle fits; exact aggregate fallback must always remain |
| Bounds | 128 active/pool particles, 128 selected roots, 8,192 events, 256 frames, 2MiB encoded UTF-8 canonical JSON including newline; wire size is not heap |
| Distribution | HTML and single mjs each ≤5MiB; reproducible source-free offline installation and strict CSP |

Fresh Node processes: one discarded warmup plus three measured runs per workload/mode (off, no-op observation, collector). Hash traces in separate runs to avoid distorting timing. Browser performance runs are serial on an otherwise idle host, three runs per model/speed (1×/4×/8×), fixed viewport, no forced GC or debugger. Keep RAF interval, callback CPU and long-task observations distinct. Unsupported APIs are NOT RUN, never zero. Full wall-duration measurements can reuse Task05 evidence only as history; Task06 records its own controlled samples.

Use a test-only source-built harness to expose existing class instances for phase timing, heap profiling, lifecycle tests and deterministic data inspection. Do not ship probe APIs. Use normal standalone review HTML separately for offline/CSP and browser E2E. CDP memory profiling pauses Workers only in dedicated profiling runs. Record real collected heap plus backing storage; isolate destruction is not a zero-byte heap reading. Attempt headed native tab switching/minimization; report synthetic visibility policy separately if native visibility cannot be induced.

Record measurements before optimization. Permit only reversible display-side fixes justified by those results. Keep caps, Engine, approval contract and canonical hashes unchanged. Display data/timeline hashes may change only with explicit before/after evidence. Evaluate a 4× Viewer default after frame/input/state checks; preserve all five choices. Re-run identical workloads after fixes. Historical reports and six approved files are protected by the pre-edit manifest in `artifacts/m9-task06/baseline.json`.

## Review and exit

Produce raw JSON, environment/commands, new review HTML, preservation checks and a Task06 verification report. Separate PASS, FAIL, NOT RUN and limited evidence. An unmet required memory/native-browser check remains open; do not declare it passed. Record release blockers for Task07 without performing Task07 or making a final MVP acceptance decision. Commit on the feature branch, merge into local main, verify a clean tree, report and pause.
