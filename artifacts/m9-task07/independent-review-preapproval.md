# Task07 independent pre-approval review

Reviewer: separate read-only agent `/root/m9_task07_final_review`.
Date:2026-11-14. This is a pre-approval review, not final acceptance.

Scope: Task07 plan/interim report/checklist, install/clean/regression helpers,
installation/clean-build records, actual-host checkpoints/source provenance,
prompt-v1 draft and its concrete review. The reviewer did not edit files, run
builds/tests/browsers, approve a model, publish or execute target scripts.

The reviewer found no consent/publication bypass or product blocker in that
inspected scope. All six prompt assumptions remain unaccepted; review fields
remain null. Reused fixture origins, source/deployment gaps and malicious-content
boundaries are explicit. Failed initial developer-cache installation is retained.
Final clean-build evidence records427 passing tests on each Node version.

Minor evidence finding: `scripts/m9-task07-install.mjs` invokes `checkSkill()`
twice. That helper runs an inventory `--version` child without the network-denial
preload. The original installation metadata's blanket wording is therefore too
broad. Explicit guarded CLI version/schema and all12 canonical regressions did
use the preload. Main added this clarification to the Task07 report; the original
measurement was not overwritten and no full rerun is required.

The reviewer explicitly left these gates pending: actual scenario response,
fresh prompt/repository approvals and independent revision approval, new immutable
pairs/integrity checks, final-Skill three-browser journeys, complete traceability,
final preservation audit, final independent review and readiness decision.

Subsequent Main tooling note: the first new preservation helper incorrectly used
the tracked-file index to look up ignored historical artifacts; it did not measure
their bytes and returned failure. Raw failed checkpoint is preserved. The corrected
helper reads each path directly. `preservation-verified.json` measures matching
hashes for658 protected records,210 prior records and6 approved files. This note
does not imply that the reviewer reran that helper.

## Read-only follow-up

The same independent reviewer then checked the updated README, HANDOVER,
PROGRESS, expanded interim acceptance matrix/checklist, oracle wrapper and
preservation helper. It found no actionable false evidence/approval claim or
current-status contradiction. It confirmed that actual interview answers,
separate approvals, new pairs, final three-browser integration and final
independent acceptance review must remain pending. This follow-up also ran no
tests and changed no files.
