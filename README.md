# Architecture Simulation — pSim

pSim will turn architecture descriptions and explicitly selected repositories into offline architecture simulations. Results will describe model assumptions, not measurements or performance guarantees.

M1–M4 are implemented: the workspace, model contract, deterministic engine, all twelve component kinds, and separate HTTP/asynchronous root completion. The interactive simulator, CLI, and installable Skill are not implemented yet. See [progress](docs/PROGRESS.md) and [HANDOVER.md](HANDOVER.md).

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

The development viewer displays contract readiness. The Vite build in `dist/viewer/` is a development artifact. Single-file offline HTML will be implemented in M7.

`test:determinism`, `test:performance`, `build:skill`, `publish:skill`, `verify:skill`, and `test:install` currently exit with code 1 and identify the required milestone. They do not report unfinished features as passing checks.

## Model contract

The [Draft 2020-12 schema](packages/contract/schema/architecture.schema.json) is the source for [generated TypeScript types](packages/contract/src/generated/architecture.ts). Run `pnpm generate:types` after schema edits. Lint fails if generated types are stale.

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
