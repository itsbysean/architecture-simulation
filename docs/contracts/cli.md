# Headless CLI

Build with `pnpm build`, then run `node dist/cli/architecture-simulation.mjs --help`. The installable Skill has the same CLI in its single `scripts/architecture-simulation.mjs`.

```sh
node dist/cli/architecture-simulation.mjs --version
node dist/cli/architecture-simulation.mjs schema
node dist/cli/architecture-simulation.mjs validate --input fixtures/valid/async-fixed.json --json
node dist/cli/architecture-simulation.mjs run --input fixtures/valid/async-fixed.json
node dist/cli/architecture-simulation.mjs run --input fixtures/valid/async-fixed.json --output /selected/physical-directory/results.json
node dist/cli/architecture-simulation.mjs build --input fixtures/valid/async-fixed.json --output /selected/physical-directory/preview.html
node dist/cli/architecture-simulation.mjs publish --input /selected/approved.json --output-root /selected/dedicated-output
```

`--version --json` returns `schemaVersion` and `engineVersion` for models without schedules, and `supportedSchemaVersions` and `supportedEngineVersions` (`1.0.0`, `1.1.0`). See the [scheduled jobs contract](scheduled-jobs-v1.md).

Run without `--output` writes canonical results to stdout. With `--output`, it also creates that file exclusively. Parent directories must exist and contain no symlinks. On macOS, resolve OS aliases such as `/tmp` to their physical path if using them as output parents. No command overwrites an existing file; identical input/output paths are rejected. A final input symlink is rejected too.

Drafts run without changing approval. Warnings identify unaccepted assumptions and UNREVIEWED models. These diagnostics are separate from canonical calculation results so view, provenance, and approval metadata do not change numerical replay bytes. CLI results match direct engine results exactly.

`--json` writes `{ok,command,data,diagnostics}` to stdout. Plain mode writes results to stdout and diagnostics to stderr. Errors do not include file contents or internal stacks. SIGINT during execution cancels between batches and returns explicit partial results.

| Exit code | Meaning |
| --- | --- |
| 0 | Command completed, including a normal drain cutoff with explicitly unfinished work |
| 2 | Argument, JSON, schema, or semantic input error |
| 3 | IO error, symlink, or output conflict |
| 4 | Event/live-state limit or cancellation; result status is partial |
| 1 | Unexpected internal error; details are not printed |

Build preserves the exact UTF-8 input in base64 and embeds separate file/calculation hashes, precompiled validators, viewer, engine, Blob Worker, CSS, and licenses. A fixed-script/style hash CSP blocks connections, objects, bases, forms, external assets, and unsafe eval. Three-browser tests move HTML alone and verify file:// execution/import/export with networking disabled.

Publish requires accepted assumptions and approved matching hash. It selects max existing version + 1 and requires candidate modelVersion to match. It creates a locked private staging pair, verifies complete HTML and JSON, syncs files, and renames the directory. Existing versions are immutable. Unknown entries, unsafe permissions, symlinks, and crash staging block publication. See [distribution and recovery](distribution.md) for the ownership boundary and manual recovery.

Validate/schema never write model files. The CLI does not infer architecture, obtain approval, run target repository code, or send network requests.
