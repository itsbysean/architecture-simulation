# Installed CLI and recovery

Resolve `<skill-dir>` from this Skill's actual installed location. Pass paths as separate arguments. No development checkout, pnpm, node_modules, API key, or browser installation is required for the CLI.

```sh
node '<skill-dir>/scripts/architecture-simulation.mjs' --help
node '<skill-dir>/scripts/architecture-simulation.mjs' schema
node '<skill-dir>/scripts/architecture-simulation.mjs' validate --input '/selected/candidate.json' --json
node '<skill-dir>/scripts/architecture-simulation.mjs' run --input '/selected/candidate.json' --output '/selected/new-results.json'
node '<skill-dir>/scripts/architecture-simulation.mjs' build --input '/selected/candidate.json' --output '/selected/new-preview.html'
node '<skill-dir>/scripts/architecture-simulation.mjs' publish --input '/selected/approved.json' --output-root '/selected/dedicated-output'
```

`version --json` lists the supported model versions. A 1.1.0 model uses the same commands. Its results add one `schedules` entry for each job; read skipped, rejected, and unfinished there.

Validate/schema do not write. Run prints canonical results and can also create a result file. Build creates one self-contained draft or reviewed HTML. Publish requires approved hash and accepted assumptions, then creates `v0001/architecture.json` and `v0001/simulation.html` (or the next number). It retains the exact input UTF-8 bytes and verifies the embedded raw-file and calculation hashes.

Outputs are exclusive. Parent directories must already exist and contain no symlinks; publish can create the final output root. Use physical paths, including physical equivalents of OS aliases such as `/tmp`. The publication root must belong to the current user and must not be writable by other users. No force or overwrite option exists. Do not publish inside the installed Skill.

`--json` produces `{ok,command,data,diagnostics}`. Plain mode sends diagnostics to stderr and data to stdout. Codes: 0 success, 2 input/approval/version error, 3 IO/conflict, 4 partial execution, 1 unexpected internal failure. A normal drain can finish with unfinished work; read the counters, not only the exit code. SIGINT cancels between batches.

For HTTP workloads, validation's expectedRoots is integrated traffic intensity, and arrivalUpperBound is conservative. Neither is the executed offered count. The engine adds no HTTP request at time zero and excludes arrivals at or beyond the duration horizon after microsecond rounding. For constant80/s over1000ms, validation estimates80 and execution offers79. Use run result counters when reporting actual modeled work.

For a 1.1.0 model, expectedRoots also adds the maximum runs of each schedule. The fixed-delay maximum ignores processing time, so it can exceed the executed count. A schedule with `initialDelayMs` 0 does trigger at time zero. Read actual counts from `triggered` and `started` in the result.

Publication uses an exclusive `.psim.lock`, private `.psim-stage-*` directory, verified pair, and directory rename. Concurrent publishers fail safely; reread state before retrying. Unknown entries, symlinks, and incomplete versions block publication. Do not delete locks automatically. Verify that no publisher is alive and inspect the lock before manual recovery. A crashed staging directory must be inspected and moved aside by the owner; preserve all published versions. A crash after rename may leave a valid published pair plus a lock. Inspect output before retrying. Node path APIs plus private ownership and cooperative locking do not protect against a malicious process running as the same OS user.

Open HTML through file://. It works after moving it alone and disabling the network. Run/Pause/Resume/Reset/Stop use an embedded Blob Worker. Import/export use local files. Parameter edits create unreviewed experiments; Restore Original Model restores the embedded model, not the last imported file. Export results and architecture separately. A Worker failure blocks simulation rather than running the engine on the main thread.
