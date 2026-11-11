# Module boundaries

Status: accepted for M1. Date: 2026-11-12.

| Module | Allowed project dependencies | Runtime environment |
| --- | --- | --- |
| contract | none | ES2023, no DOM or Node APIs |
| engine | contract | ES2023, no DOM or Node APIs |
| viewer | contract, engine | Browser; no Node APIs |
| builder | contract, engine, viewer assets | Node adapter |
| cli | contract, engine, builder | Node adapter |

Contract runtime dependencies are AJV for local schema validation and `@noble/hashes` for portable SHA-256 and UTF-8 encoding. They use MIT licenses. Builder packaging must retain their notices when M7 bundles them. Development dependencies are not distributed as the Skill runtime.

Source files must use public package imports for cross-module access. Relative imports cannot leave their package. Architecture tests parse TypeScript import declarations, re-exports, type imports, and dynamic imports. They also reject Node imports, clocks, DOM/network globals, and `Math.random` in contract and engine. Mutation cases test that enforcement rejects forbidden code.

Contract and engine each compile with `lib: ES2023` and `types: []`. This prevents accidental dependence on Node or DOM ambient types, even though adapters and tests can use them. The build also bundles the contract with esbuild's neutral platform.

M1 creates the engine, builder, and CLI module boundaries without execution APIs. Do not treat these module shells as completed engines or adapters. Later work must keep one shared deterministic engine for Node and the Worker.
