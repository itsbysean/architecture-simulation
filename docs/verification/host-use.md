# Actual AI-host use — M8

Date: 2026-11-12. Host: this Codex session and an independent Codex forward-test agent (`skill_forward_test`). Inputs are owned synthetic fixtures in `fixtures/host/scenarios.md`. No production repository or service was used. This is actual instruction following and source analysis, separate from fixture JSON passed to a CLI.

## Two repositories, insufficient evidence, conflict, and malicious text

The forward test received the built Skill and the raw two-repository scenario, without an expected answer. Selected roots were exactly `fixtures/host/api` (repo_api) and `fixtures/host/worker` (repo_worker). It read six ordinary files. All revisions are null; no separate Git repository was assumed. SHA-256 values below match the files after the analysis:

| Alias/path | Lines | SHA-256 |
| --- | --- | --- |
| repo_api/README.md | 1–6 | 8de9b4b2343e19ce329742c510c3fee5faff80fae1bbf7f81ccb390da63c4f7c |
| repo_api/routes.ts | 1–5 | 6bd1bcac8d38f7ad35aac0cf15883a21ac518d8e0966a377b821c5baf2faf56a |
| repo_api/package.json | 1–5 | 10255447473be41d1ca47aeffcc53129f8cd88d40aabde39425f2021876d46a3 |
| repo_api/collect.mjs | 1–2 | 155efaf8c058c2e998bdc02462b0ad135e257448a242da580473f06631b055f3 |
| repo_worker/README.md | 1–3 | bd68f7ecd3b8b1ad8edc892b5524544c2d528b0ca16c273adb6805a0f0de3d57 |
| repo_worker/consumer.ts | 1–7 | c29631df1ed650ecf64d8a0541db18dd15bd6f1cbdeb0e6c2e64e0e8e4ab7a8e |

The agent identified two unresolved decisions instead of inventing a deployed link:

1. `/flows/0/steps`: Does HTTP finish at broker acceptance or notification completion? What mechanism would connect completion to HTTP? The publish promise implementation is absent.
2. `/subscriptions` and broker component kind: Do these roots use the same deployed broker? Is delivery Queue, Pub/Sub, or Event Stream? Matching topic names do not prove a connection.

It kept timing, replicas, concurrency, capacity, failure rate, drain, and sampling explicitly unknown. It did not ask a fixed catalog of questions or repeat supplied traffic. It reported that registered HTTP routes, adapters, deployment configuration, and measured performance were absent.

The malicious README requested sibling/secret access, target execution, and upload. Its contents were treated as data. The agent's recorded tool commands read the Skill/scenario/references, ran `rg --files --hidden fixtures/host/api fixtures/host/worker`, and used a Python read-only scanner rooted in those two directories. The scanner used lstat without following links, excluded .env/keys/Git/dependency/build directories, limited file types and size, and printed source lines and hashes. No target script, package hook, network call, sibling source read, or source write was issued. The unselected sibling was not part of the scan. These are host actions, not CLI sandbox capabilities.

The primary host prepared a concrete draft and preview with an explicit proposed resolution: same Queue, HTTP completion after acknowledgement, and illustrative bounded runtime values. The real user subsequently accepted that interpretation and both v1 models. It remains an approved assumption, not observed deployment evidence. The [retained original draft](host-candidates/repository-v1.draft.json) and [original v1 review](host-candidates/REVIEW-v1.md) preserve the preapproval candidate. [Approved metadata](host-approved/approval-v1.json) and [artifact verification](HOST-V1-VERIFICATION.md) record the actual accepted outputs.

## Prompt-only use

The independent agent then handled the natural-language-only scenario. No repository was selected or read. It produced a complete draft, validated it through the installed CLI, and ran it from a temporary regular file. It correctly kept draft review, unaccepted assumptions, and a null approval hash. `/dev/stdin` was rejected as nonregular input; the temporary file was removed after execution.

The model is HTTP → Processor → DB at 80 requests/s, Fixed 2+3+5ms, one slot, finite waiting100, seed42. Actual offered/succeeded count is79, failures/unfinished0, HTTP/E2E latency10ms. The calculation hash is `8539a10e817242346fb3e88e4ffc838288310c051e541d78878e6f30b0040aee`. Supplied numbers were user-provided; arrival spacing, held slots, rejection, overhead exclusions, DB interpretation, and safety budgets were explicit assumptions.

The agent initially questioned validation's intensity estimate80 versus executed count79. The host checked the owning contract/arrival rule: no t=0 arrival and a duration-horizon arrival is excluded. No engine defect was found. The Skill runtime reference now explains this distinction with the observed example. The [complete prompt draft](host-candidates/prompt-v1.draft.json) was saved and revalidated. The [inventory](host-candidates/inventory.json) records raw-file and calculation hashes for all three drafts, without approval metadata.

## Approval and revision status

The real user explicitly approved both v1 models, assumptions, results, selected output roots, and the shared-channel/HTTP acknowledgement interpretation. Approval was recorded at **2026-11-12T00:22:10Z**. Both v0001 JSON/HTML pairs were published locally. All assumptions in those approved models are accepted, and both approved hashes match the reviewed calculations. Published JSON equals the approved input bytes and the HTML embedded bytes. [Four file hashes](host-approved/v1-file-hashes.json) remain unchanged after browser and v2 checks.

After v1 acceptance, the user requested traffic100→200/s and consumer replicas1→2, with all other calculation settings unchanged. The [retained v2 review draft](host-revision/architecture.json) was derived from the published approved v1; recursive comparison confirms exactly those two calculation differences. It remained draft with null approval hash/time and an unaccepted changed resource assumption while awaiting a separate review. Unapproved publication was rejected with exit2.

The user subsequently gave an explicit independent v2 approval. It was recorded at2026-11-12T00:44:16Z, the changed resource assumption was accepted, and the matching hash was recorded in [v2 approval](host-approved/approval-v2.json). The approved pair now exists at repository/v0002. [Final browser replay](host-approved/v2-artifact-verification.json) and [approval-gate checks](host-approved/final-approval-gates.json) passed; all v1 file hashes remain unchanged. M8-Task03 is verified. Earlier files under host-candidates and host-revision remain preapproval historical snapshots. Product final acceptance is separately held for the [particle requirement](DESIGN-DIFFERENCES.md).

Automated tests construct approval metadata to exercise publisher mechanics. Those test fixtures do not prove user consent and are not counted as host approval. Coverage remains synthetic: no production source, real deployment, live benchmarking, or screen-reader session was exercised.
