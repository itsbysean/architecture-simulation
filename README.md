# Architecture Simulation

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

Architecture Simulation turns reviewed architecture descriptions into offline architecture simulations. Its AI Skill can use natural language and explicitly selected repositories. Results describe model assumptions, not measurements or performance guarantees.

The deterministic twelve-kind engine, CLI, embedded Worker, standalone HTML, versioned publication and installable Skill are implemented. M8 technical verification and M9-Task01–06 are complete. The user accepted M10 Studio verification as **PASS WITH LIMITATIONS**. **M9-Task07 final MVP acceptance is complete: READY WITH LIMITATIONS, with final independent review PASS. No public Release is authorized.** See the [current acceptance report](docs/verification/M9-TASK07.md), [release checklist](docs/release/MVP-RELEASE-CHECKLIST.md), [progress](docs/PROGRESS.md) and [HANDOVER](HANDOVER.md).

## Sample prompts

On the homepage, choose **Sample prompts** and select **Copy prompt**. Paste into a new chat with the skill installed. Try this example.

```text
Use architecture-simulation. A client calls GET /orders/{id} 80 times per second for one second. Order API spends 5 ms processing each request and waits 5 ms for PostgreSQL. The API handles one request at a time and the database runs one query at a time. Each can queue 100 more. How long does the client wait? Show the model and results before publishing.
```

Open **Advanced settings** under Configuration to change the random seed, chart recording interval or simulation limits.

## Interface languages

The website and new standalone HTML files support English, Korean, Japanese and Simplified Chinese. Use the language menu at the top. A link such as `simulation.html?lang=ko` takes priority over the saved choice and browser language. Links to examples carry your selection. Storage may be unavailable for local files. Translation runs offline and leaves model names, assumptions, source evidence and JSON unchanged. Regenerate older HTML files to get the menu.

## One app, two roles

Every deployment has a folder, even a single queue or client. Select its header to hide or show the counters. Connections stay active during replay. Steps between the same two components share one line.

In the [order app](website/models/order-app.json), the API and consumer share one paper panel. Click its title or press Enter or Space to fold it during replay. The count appears when both roles have the same replica count. Each role has its own concurrency limit. Group only confirmed roles in the model view.

```json
{"view":{"positions":[],"applications":[{"label":"Order App","componentIds":["api","worker"]}]}}
```

## Studio Viewer design (M10)

The Studio uses a Canvas-first viewport, Component Explorer, resizable/collapsible panels, SVG paper components, curved edges, Inspector and Results. It supports pan/zoom/Fit, component/edge selection, configuration edits, import/export, playback speed, Show results and reduced motion. Request particles come from sampled authoritative events; saved aggregate counters and final Metrics remain exact. Display duration is not request latency. See the [design system](docs/m10/DESIGN.md), [official reference](docs/m10/reference/psim-studio-viewer.jpg), [visualization](docs/contracts/visualization-v1.md), [renderer](docs/contracts/particle-renderer.md) and [playback](docs/contracts/playback.md) contracts.

Open the freshly approved [Task07 repository-v2 standalone HTML](artifacts/m9-task07/published/repository/v0002/simulation.html) or inspect its [actual Queue-saturation screenshot](artifacts/m9-task07/browser/repository-v2-accepted/chromium.queue-saturation.png). The [historical M10 review](artifacts/m10-task05/review/repository-v2.html) is retained separately. The [M10 verification report](docs/verification/M10-TASK05.md) records 351 passing performance combinations and 174 browser cases, earlier loaded-host failures, partial Firefox accessibility coverage, and unperformed screen-reader/native checks. These limits remain relevant to final acceptance.

## Use the Skill

After installation, ask the AI host to use `architecture-simulation`. For example:

> Use architecture-simulation. A client calls GET /orders/{id} 80 times per second for one second. Order API spends 5 ms processing each request and waits 5 ms for PostgreSQL. The API handles one request at a time and the database runs one query at a time. Each can queue 100 more. How long does the client wait? Show the model and results before publishing.

For repository or combined input, name each permitted root and supply any known scenario values:

> Analyze only `/selected/api` and `/selected/consumer`, read-only. Do not run their scripts, install dependencies or inspect sibling directories or secrets. Combine source evidence with my scenario: 100 requests/s and one consumer replica. Ask about missing capacity, timing and shared infrastructure. Distinguish source facts, my configuration and assumptions. Wait for my model/output approval before publication.

Paths and numbers above are examples, not permission to inspect a directory or approval of a model. The host reads only selected roots, records file/line provenance, asks about important gaps or conflicts, and presents a draft. CPU/RAM metadata does not establish processing time or throughput. Source publish/subscribe names alone do not prove a deployed shared broker.

After explicit model approval, the installed CLI validates and publishes an immutable pair such as `output/v0001/architecture.json` and `output/v0001/simulation.html`. Open the HTML through `file://`; moving that file alone does not require Node, a server or network access. The embedded Worker runs the simulation locally.

### Read the paper components in Studio

The diagram, component list and Inspector share twelve paper designs. NoSQL uses stacked documents, Cache uses a memory module and Message Consumer checks off the bottom message in a vertical stack. Queue, Topic (Pub/Sub) and Event Stream share a tray. Their labels and metrics distinguish them. During playback, the diagram uses saved counts of work in progress and broker backlog. A red flag marks full capacity or local waiting. It does not indicate a failed request. Read the numbers below each shape for exact counts. Pause freezes the motion. Reduced motion keeps the shapes static.

Run `node scripts/build-website.mjs` and open `dist/website/components.html` for a guide with illustrative loads.

### Follow a client request

The Client on the left represents all external HTTP workloads. Each entry service or load balancer has a connection from the Client. The diagram adds no service, processing time or network delay to the model.

Follow the filled arrow to the API and the hollow arrow back to the Client. A cross marks a failed response. The rate is the configured total at the saved time. **Awaiting**, **Succeeded** and **Failed** count HTTP requests at that time. **Final HTTP p95** uses successful responses from the whole run. The notification example returns an HTTP response after the queue acknowledges the publish. The consumer can still be working.

### Navigate the diagram

Use **+** and **−** above the diagram to zoom. **100%** restores actual size. **Fit** brings the diagram back into view. When the diagram extends beyond the viewport, drag empty space or scroll to move around. Select a connection to inspect it. Open **Playback details → How to read playback** for the line and arrow legend.

### Try a run

1. Set **Traffic** in requests per second or keep the model value. For ramp and spike workloads the slider adjusts **End rate** and **Peak rate** respectively. Use **Traffic & Workload** to switch workloads or enter precise values.
2. Select **Run** once. Calculation and playback start in sequence at the default 1× speed. Pause or resume the flow, or use **Show results** to skip to the final state. Reduced motion shows the final state directly.
3. Select a card to open **Inspector**. A dashed card border marks a signal to inspect. Select the message above the diagram to see that component. Studio shows one signal at a time, prioritizing rejected publishes, other capacity rejections, remaining backlog, then occupancy of at least 85%. High occupancy alone does not prove a bottleneck.
4. Read the root end-to-end totals below the diagram. Expand **Results** for separate HTTP, root E2E and message metrics. **Replay** reuses the same run.
5. Select **Reset** to unlock changes while keeping the current settings. Change traffic and run again. **More → Restore Original Model** discards your experiment.

In the [synchronous order example](website/models/synchronous-api.json), Order API is one application. PostgreSQL is a separate database. At the 108 ms snapshot the app cannot start another request while the database processes the query. All 79 requests finish in 10 ms each. This draft uses illustrative values.

In the increased-traffic notification sample, start at 200 requests/s. The queue rejects 19 publishes. Select the warning to inspect the queue. Reset and lower traffic to compare runs.

Open **Playback details** to compare **Virtual time** with **Saved state**. Virtual time follows the replay. The counters change only at saved frames. Labels stay on the left and values stay on the right as the numbers grow. **Playback duration** shows the time at 1×. Expand **Sampling and limits** or **How to read playback** for more information.

To follow one connection in the Clay paper diagram, set **Speed** to **0.5×** before you select **Run**. Filled arrows show requests and publishes. Hollow arrows show responses and acknowledgements. Purple diamonds show asynchronous delivery. A red cross marks a failed return. Playback uses sampled events. Travel time on screen does not measure latency.

The HTML supports scenario and component edits, local architecture import/export and results export. Edits become unreviewed experiments and do not create a new approved disk version. To publish a revision, ask the Skill to change named values in an existing model. It shows the exact changes and obtains separate approval before creating `v0002`; it preserves `v0001`. Replay and layout controls do not alter calculation results or grant approval.

## Supported model and limits

Supported kinds are HTTP Service, Message Consumer, Processor, DB, NoSQL, Cache, Queue, Event Stream (simplified Kafka), Pub/Sub, Object Storage, External Service and Load Balancer. Generic services use the applicable Processor, HTTP Service or External Service semantics. Processing supports Fixed, Uniform and capped Lognormal distributions; traffic supports Constant, linear Ramp and one rectangular Spike.

HTTP completion includes synchronous children and publish acknowledgement. Root E2E also waits for accepted asynchronous descendants; message-copy outcomes are separate. A drain cutoff can leave unfinished work, which is not automatically failure. Queue capacity counts waiting work; broker in-flight work is separate. Requests waiting for a response still count as active. Kafka models one group, static partition ownership and per-partition FIFO; it does not promise commits, retries, redelivery, replication or rebalance.

There is no real traffic generation, production benchmark, continuous simulation, arbitrary timeline seeking, manual graph editing, CPU/RAM contention model or timeout/retry policy. Scheduled Job simulation is in the development version. The CLI and Studio can run fixed-interval and fixed-delay jobs from a 1.1.0 model. The Skill asks about the trigger, instances and overlap. Scheduled Job simulation is not released yet. See the [scheduled job verification record](docs/verification/M11-SCHEDULED-JOBS.md). Display data is bounded to 2MiB encoded UTF-8; particles and SVG pool are each bounded to 128. Encoded size is not a JavaScript heap limit. The standalone HTML budget is 5MiB. See [modeling rules](skills/architecture-simulation/references/modeling.md) and [known verification limits](docs/verification/M10-TASK05.md).

## Development

Use Node.js 24+ and pnpm **12.18.0**. CI is configured for Node24/26. Task07 ran both versions locally; no remote CI run is claimed in this local-only work. TypeScript is pinned to 6.0.3 to match the ESLint TypeScript adapter's supported range.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm dev
```

The development viewer supports validated parameter edits, import/export, original restore, and Worker run controls. The Vite build in `dist/viewer/` is a development artifact. Use CLI `build` for single-file HTML that runs through file:// without network access.

`pnpm test:determinism` compares Node and three browsers. `pnpm test:performance` measures the reference run and long backlog in separate processes and writes conditions/results to `artifacts/performance.json`.

`pnpm build:skill` creates validated staging output. `pnpm publish:skill` updates the generated distribution in this checkout only. `pnpm verify:skill` compares two clean builds and the committed distribution. `pnpm test:install` checks official skills CLI discovery, copied/linked installation, and isolated offline execution. None of these commands publishes remotely.

After building, use `node dist/cli/architecture-simulation.mjs --help`, `schema`, `validate`, `run`, `build`, or `publish`. Add `--json` for a structured response. See the [CLI contract](docs/contracts/cli.md).

## Local Skill installation

The generated [Skill](skills/architecture-simulation/SKILL.md) requires only Node.js 24+. Install from your local clone with `npx skills@1.8.1 add '/physical/path/to/architecture-simulation' --skill architecture-simulation --agent codex`. Resolve its installed directory before invoking `scripts/architecture-simulation.mjs`. Current Codex project installation uses `.agents/skills/architecture-simulation/`. Official CLI discovery and explicit use of that installed path are verified; native automatic host selection and other-host sessions are not claimed.

The source entry is `SKILL.template.md` so recursive discovery finds only the distribution entry. The copied distribution works without this checkout or node_modules. Browser use needs only the generated HTML. GitHub/skills.sh publication has not been requested or performed. See [packaging and recovery](docs/contracts/distribution.md).

## Model contract

The [Draft 2020-12 schema](packages/contract/schema/architecture.schema.json) is the source for [generated TypeScript types](packages/contract/src/generated/architecture.ts) and precompiled validators. After schema edits run `pnpm generate:types`, `pnpm generate:validators`, and `node scripts/generate-assets.mjs`. Lint checks generated freshness. Runtime validation does not use eval or compile schemas.

```ts
import { parseArchitecture, modelHash } from '@architecture-simulation/contract';

const result = parseArchitecture(jsonText); // string or UTF-8 Uint8Array
if (result.ok) {
  console.log(modelHash(result.model), result.estimate);
} else {
  console.error(result.diagnostics); // codes and JSON Pointers
}
```

Validation does not modify inputs, infer values, or grant approval. Drafts can contain unaccepted assumptions. Publication validation requires approved review metadata, a matching model hash, and accepted assumptions. The AI host must obtain actual user approval; a JSON field cannot prove it.

See the [contract rules](docs/contracts/model-v1.md), [module boundaries](docs/decisions/001-module-boundaries.md), [benchmark conditions](docs/benchmark-conditions.md), and [fixture inventory](fixtures/manifest.json).
