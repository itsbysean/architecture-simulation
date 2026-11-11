# Headless CLI

Build with `pnpm build`, then run `node dist/cli/psim.mjs --help`. This is a development bundle; the installable Skill will use its own single `scripts/psim.mjs` in M7.

```sh
node dist/cli/psim.mjs --version
node dist/cli/psim.mjs schema
node dist/cli/psim.mjs validate --input fixtures/valid/async-fixed.json --json
node dist/cli/psim.mjs run --input fixtures/valid/async-fixed.json
node dist/cli/psim.mjs run --input fixtures/valid/async-fixed.json --output /selected/physical-directory/results.json
```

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

Build/publish commands and output-root version management remain M7 work. Validate/schema never write model files. The CLI does not infer architecture, obtain approval, run target repository code, or send network requests.
