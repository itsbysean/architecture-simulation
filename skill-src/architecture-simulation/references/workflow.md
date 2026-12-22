# Scope, evidence, review, and versions

For prompt-only input, record secret-free user statements and draft the stated flow. Repository access is optional. Do not discover roots by searching parent or sibling directories.

For selected repositories, keep an in-memory map from explicit absolute roots to aliases such as `repo_api` and `repo_worker`. Distributed artifacts contain aliases and relative `/` paths only. Read ordinary source needed to resolve the flow: manifests, routes, handlers, message bindings, storage calls, and relevant README sections. Do not follow symlinks or submodules automatically. Record unread or unsupported paths as coverage gaps.

Record each read source's SHA-256, relative path, line range or null pair, and revision or null. Git is optional. Read revisions without hooks, external diff drivers, or configuration loaders. For dirty files, use the bytes actually read and their hashes. Link repositories only through source evidence or an explicit user statement. Matching names alone do not prove a connection.

Classify claims as observed, user-provided, estimated, or assumed. Source code can show a call or queue binding. It does not establish processing time, deployment replicas, arrival rate, or cache hit ratio. Surface conflicts between code and descriptions and resolve them with the user. Do not silently prefer either source.

Before approval show:

- Explicit repository aliases, files covered, and coverage gaps; or prompt-only scope.
- Every HTTP path, ordered handler steps, async subscriptions, and the HTTP completion boundary.
- Each scheduled job: target, steps, trigger, execution across instances, and overlap.
- All processing distributions with units, replicas, concurrency, queue capacities, rejection policy, and traffic.
- Assumptions and their effects, unsupported system behavior, and changes from the last version.
- Calculation hash from `validate --json`, candidate modelVersion, and the exact selected output root and version path.

Keep `review` draft while preparing this review. `validate`, `run`, and `build` do not approve a model. Record actual user acceptance in the host transcript. After acceptance set each accepted assumption's flag, set `review.status` to approved, `approvedModelHash` to the validated calculation hash, and `approvedAt` to the actual UTC approval time. Validate again before publish. These fields record approval; they are not a signature or authorization source.

The user selects a dedicated output root. Do not write into analyzed roots unless they explicitly select a generated-artifact subdirectory. Never use the installed Skill as output. A new root starts at v0001; later publication uses max existing version + 1. Show this number before review. The CLI does not silently renumber candidates.

If the number changes because another publisher wins, reread output state and show the new target. A number-only change keeps calculation approval, since modelVersion is outside modelHash. Changed parameters, topology, or traffic need new approval. Each new publication preserves existing pairs.
