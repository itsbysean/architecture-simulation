# Architecture Simulation MVP release checklist

Date:2026-11-16. **Final readiness: READY WITH LIMITATIONS; independent review PASS.** No public action is authorized. Public release version/target remain unselected; package0.1.0/private and schema/engine1.0.0 are separate identities. Apache-2.0 and bundled attribution are unchanged.

| Gate | Result / evidence / boundary |
| --- | --- |
| Final build / Node24 and26 | PASS: Task07 clean copied-source build/typechecks,427 unit+integration tests each; [record](../../artifacts/m9-task07/packaging/clean-install.json). Developer dependency cache bootstrap is separate from offline install; initial cold-cache failure retained |
| Final single-file Skill | PASS:10-file distribution, embedded schemas/validators/Worker/Viewer/assets;1,748,706B mjs SHAf5bf4a66... |
| Reproducibility | PASS:two clean package builds and current distribution byte comparison; [log](../../artifacts/m9-task07/packaging/reproducibility.log). Same pinned toolchain/environment, no cross-OS guarantee |
| Isolated install/discovery/reference access | PASS required method:official skills1.8.1 finds one candidate, copied external package works with Node alone, actual Main reads/applies installed files. Native automatic activation/other-host sessions NOT RUN |
| Actual natural-language workflow | PASS:raw prompt analysis, concrete review, fresh actual user approval, exact pair and three-browser final checks; [session](../../artifacts/m9-task07/session/actual-host-use.json) |
| Explicit multiple-repository / combined input | PASS selected synthetic scope:two-root facts+current user settings/interview/assumptions/fresh consent in one actual Main session; [evidence map](../../artifacts/m9-task07/session/repository-combined-acceptance.json) |
| Actual independent revision approval | PASS:only two requested leaves change,10 draft flags initially false, fresh v2 response/UTC/hash/output consent; [record](../../artifacts/m9-task07/session/repository-v2-approval.json) |
| Non-destructive version publication | PASS:v0001 before/after SHA identical, exact new v0002 pair, duplicates rejected; [v2 checks](../../artifacts/m9-task07/publication/repository-v2-checks.json) |
| Final canonical / Node / Worker / oracle | PASS:historical12 and independently approved12 Node runs; all3 full canonical hashes match M8;9 focused browser exports equal Node; fixed Queue oracle and prompt arithmetic agree |
| Deterministic standalone rebuild | PASS:Node26 rebuilds exact published HTML for all3 models |
| Final offline/CSP/Studio | PASS:normal shipping HTML alone, file:// offline in Chromium/Firefox/WebKit for all3 models; bounded actual particles/current aggregates/Inspector/playback/results preserved; no recorded HTTP/WS/pageerror/CSP violation |
| Hard resource budgets | PASS stated scope:HTML1197687/1206847/1208987B<5MiB; display363426/613980/590846B<2MiB; unchanged128 active/pool and one application RAF contracts. New smoke is not a repeated full heap/frame benchmark |
| Negative approval/publication | PASS:draft, stale hash, unaccepted assumption and duplicate-version probes rejected with matching reasons; no positive unapproved version or fixture consent |
| Existing/new approved artifacts | PASS:six M8 unchanged, six new Task07 approved files measured; [SHA ledger](../../artifacts/m9-task07/artifact-hashes.json), [final audit](../../artifacts/m9-task07/FINAL-AUDIT.json) |
| Prior verification records | PASS:210 prior and658 protected records match; old M8/M9/M10 reports/oracle unchanged. Current status docs only are updated |
| README/examples/screenshots | Updated:actual supported kinds, usage/revision/approval, approved offline HTML/screenshots, known limits and no unsupported features. Final read-only docs review PASS |
| License/notices | PASS:existing Apache-2.0 and bundled notices present/unchanged; no new licensing decision |
| Requirement traceability / R-01/R-02 | Completed final matrix in [final acceptance](../verification/M9-TASK07.md); restored authoritative particles and final Studio evidence close the original gaps |
| Known limits | Retained:Firefox full post-interaction axe crash; partial contrast/SVG/overlap/clipping; screen reader/F-W isolate heap/native Import-retention and some zoom/visibility NOT RUN;20 loaded-host failures,96 LoAF; WebKit screenshot-helper limit. No unperformed item becomes PASS |
| Final independent review/readiness | PASS:final whole-product read-only review supports READY WITH LIMITATIONS; no important blocker; [record](../../artifacts/m9-task07/independent-review-final.md) |
| Local main delivery | Authorized after final review PASS; exact commit/fast-forward/clean status is recorded after delivery in local receipt and final reply |
| Release notes | Draft [release notes](MVP-RELEASE-NOTES.md) prepared with features, limits and no invented release version |
| Public version/target/action | DEFERRED to separate user decision; no tag/push/deploy/GitHub Release/Skill publication |

`READY WITH LIMITATIONS` assesses the verified MVP workflow, not permission to publish. Additional accessibility/native/host-platform coverage is recommended before advertising those claims. A public release still needs separate version/target/action approval and disclosure of the limits. No M11 or other feature milestone is executed.
