# Architecture Simulation — pSim

pSim turns reviewed architecture descriptions into offline architecture simulations. Its AI Skill can use natural language and explicitly selected repositories. Results describe model assumptions, not measurements or performance guarantees.

The model/result contracts, deterministic twelve-kind engine, CLI, Worker viewer, standalone HTML, immutable publication, and installable Skill are implemented. The user accepted M8 technical verification. **Product MVP acceptance and Release remain on hold. M9-Task01–06 are complete; Task07 is deferred for M10 Viewer design refinement.** Task01 restored the requirement; Task02 implements authoritative observations and bounded transport; Task03 adds SVG edge particles. Task04 adds lifecycle states, exact saved counters and sampled Inspector records. Task05 integrates playback controls, view-only speed, Show results, reduced motion and manual resume after hidden tabs; Task06 verifies performance, actual retained heap, native visibility, offline browsers and packaging; Task07 final acceptance remains pending. See the [visualization contract](docs/contracts/visualization-v1.md), [renderer contract](docs/contracts/particle-renderer.md), [Task03 research/plan](docs/m9/TASK03.md), [Task03 verification](docs/verification/M9-TASK03.md), [Task04 verification](docs/verification/M9-TASK04.md), [Task05 verification/review HTML](docs/verification/M9-TASK05.md), [playback contract](docs/contracts/playback.md), [Task06 verification/review HTML](docs/verification/M9-TASK06.md), [M9 task plan](docs/m9/PLAN.md), [unchanged M8 report](docs/verification/M8-FINAL-ACCEPTANCE.md), [progress](docs/PROGRESS.md), and [HANDOVER.md](HANDOVER.md).

## Studio Viewer design (M10)

M10-Task01 defines the [Studio design system and complete feature mapping](docs/m10/DESIGN.md), [Task02–05 implementation plan](docs/m10/PLAN.md), [official reference](docs/m10/reference/psim-studio-viewer.jpg), [static offline design preview](docs/m10/prototype/studio.html) and [verification](docs/verification/M10-TASK01.md). Task01 changed design assets/documents only; the Task02 implementation is recorded below. Existing Engine, Worker, visualization/playback runtime, approved outputs and historical reports remain intact. M9-Task07 final acceptance is deferred; no remote push, deployment or Release.

M10-Task02 implements the viewport Studio Workspace, dynamic Component Explorer, resizable/collapsible panels and responsive access while retaining the existing graph, Inspector, Metrics and playback semantics. See [Task02 research/plan](docs/m10/TASK02.md), [verification and review HTML](docs/verification/M10-TASK02.md). M10-Task03 adds shared twelve-kind SVG cards, exact saved occupancy/backlog, curved paths, edge selection and pan/zoom/Fit. See [Task03 research/plan](docs/m10/TASK03.md) and [verification, review HTML and screenshots](docs/verification/M10-TASK03.md). M10-Task04 adds kind-specific Inspector summaries/history, contextual playback controls, Results KPI and detail navigation. See [Task04 research/plan](docs/m10/TASK04.md) and [verification, review HTML and screenshots](docs/verification/M10-TASK04.md). Task05 integration verification is complete with limitations: [plan](docs/m10/TASK05.md), [final evidence and limits](docs/verification/M10-TASK05.md). The351 comparable-host performance runs and174 browser cases pass; earlier contention failures and explicit tool/platform gaps remain recorded. Final MVP acceptance remains separate. M9-Task07 remains deferred.

## Development

Use Node.js 24+ and pnpm **12.18.0**. CI checks Node 24 and Node 26, the current LTS line when implementation started. TypeScript is pinned to 6.0.3 to match the ESLint TypeScript adapter's supported range.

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

After building, use `node dist/cli/psim.mjs --help`, `schema`, `validate`, `run`, `build`, or `publish`. Add `--json` for a structured response. See the [CLI contract](docs/contracts/cli.md).

## Local Skill installation

The generated [Skill](skills/architecture-simulation/SKILL.md) requires only Node.js 24+. Install from your local clone with `npx skills@1.8.1 add '/physical/path/to/architecture-simulation' --skill architecture-simulation --agent codex`. Resolve its installed directory before invoking `scripts/psim.mjs`. Current Codex project installation uses `.agents/skills/architecture-simulation/`.

The source entry is `SKILL.template.md` so recursive discovery finds only the distribution entry. The copied distribution works without this checkout or node_modules. Browser use needs only the generated HTML. GitHub/skills.sh publication has not been requested or performed. See [packaging and recovery](docs/contracts/distribution.md).

## Model contract

The [Draft 2020-12 schema](packages/contract/schema/architecture.schema.json) is the source for [generated TypeScript types](packages/contract/src/generated/architecture.ts) and precompiled validators. After schema edits run `pnpm generate:types`, `pnpm generate:validators`, and `node scripts/generate-assets.mjs`. Lint checks generated freshness. Runtime validation does not use eval or compile schemas.

```ts
import { parseArchitecture, modelHash } from '@psim/contract';

const result = parseArchitecture(jsonText); // string or UTF-8 Uint8Array
if (result.ok) {
  console.log(modelHash(result.model), result.estimate);
} else {
  console.error(result.diagnostics); // codes and JSON Pointers
}
```

Validation does not modify inputs, infer values, or grant approval. Drafts can contain unaccepted assumptions. Publication validation requires approved review metadata, a matching model hash, and accepted assumptions. The AI host must obtain actual user approval; a JSON field cannot prove it.

See the [contract rules](docs/contracts/model-v1.md), [module boundaries](docs/decisions/001-module-boundaries.md), [benchmark conditions](docs/benchmark-conditions.md), and [fixture inventory](fixtures/manifest.json).
