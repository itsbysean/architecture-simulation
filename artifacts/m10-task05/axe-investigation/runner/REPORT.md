# Exact-sequence Firefox axe and native keyboard investigation

This report supersedes the broad no-reproduction recommendation in the parent-directory REPORT. The earlier abbreviated library sequence passed, but the complete assertion sequence reproduces the crash even outside Playwright Test. Preserve both positive and negative records.

Scope: read-only repository investigation. Only diagnostic files in `/tmp/psim-m10-task05-axe/runner` were written. Browser work is closed. No product DOM, CSP, audit rule, or rule scope was changed.

## Fixture and runtime boundary

Input `fixtures/valid/all-kinds.json` SHA-256 is `42113dcefd739802aeebfa46a5893e8ded83607a4779c762001626f2a022432b`. It has15 components across12 supported kinds and15 edges. Every prior raw diagnostic row records `nodeCount=15` and `before.svgNodes=15`; the diagnostic asserts nodeCount equals the input count. The earlier prose saying12 nodes was a reporting error, now corrected. No three cards were missing.

App source changed during investigation only through the parent's authorized fixes (native zoom output; visible/truncated graph accessible names and spaces between tspan lines). `variant-source-hashes.json` captures the source around the next-frame/layout/direct variants, and `final-source-hashes.json` records the later exact-library investigation source. No root-cause inference is made from these product fixes. The complete source copied into each diagnostic test is preserved.

## Exact full audit results

Playwright1.65.0, Firefox159.0, axe/@axe-core/playwright4.14.0, macOS host.

The exact first `tests/e2e/graph-design.spec.ts` test imports the15-component fixture and includes every original card assertion and selection assertion before the full audit. No include/exclude, tags, runOnly, disabled rules, or alternative DOM were used.

| Context or test-only variant | Result | Evidence |
| --- | --- | --- |
| Exact repository test, workers1, retain-on-failure trace | Page crashed | default-trace.log and default-trace/**/trace.zip |
| Exact repository test, workers1, trace off | Page crashed | default-no-trace.log |
| Exact copied test, supported setLegacyMode(true), full rules | Page crashed in runLegacy | legacy.log |
| Exact copied test, direct full axe.run(document,{}) | Page crashed | variants.log, direct.spec.ts |
| Exact copied test, one requestAnimationFrame before default audit | Page crashed | variants.log, default-raf.spec.ts |
| Exact copied test, SVG boundingBox before default audit | Page crashed | variants.log, default-layout.spec.ts |
| Exact copied test,100ms wait before default audit | Page crashed | variants.log, default-delay.spec.ts |
| Exact complete assertions outside Playwright Test, direct library | Page crashed, two runs | exact-library.log; exact-library-browser-debug.log |
| Abbreviated library sequence with identical Desktop Firefox device settings | Default/legacy/direct completed | device-script/summary.json and raw *.axe.json |

The exact-library native debug log records Firefox content process exit on signal11. This is a native page-process crash, not an ordinary failed axe rule or application JavaScript exception. The debug log also has browser startup/macOS diagnostic messages; the investigation does not isolate which native browser/axe/SVG operation caused the crash.

Trace, parallel workers, Windows-spoofed Desktop Firefox user agent, legacy-vs-partial result transport, waiting one frame, layout measurement, and a100ms delay do not sufficiently explain or fix this exact-sequence failure. It is not proved to be color-contrast-only, a collector issue, an Engine issue, or a runner-only issue. No reliable full-DOM/full-rule compatibility workaround is established.

Recommendation: retain explicit PARTIAL coverage for this full Firefox post-interaction audit and preserve the historical negative record. Keep full default audits on stable Firefox states, Chromium and WebKit; keep native graph/keyboard and explicit computed SVG contrast checks. Do not represent the abbreviated passing audit as the exact full assertion sequence, silently swallow a crash, or change production DOM/CSP/rules merely to pass the tool.

## Native keyboard results

Normal unchanged Task04 repository-v2 standalone artifact; no artificial focus() or mouse. Device settings match the desktop projects, viewport1440x900. `keyboard.json` has the100-key sequence and targets for each case.

| Browser/key | Run reached | Export/More reached |
| --- | --- | --- |
| Chromium Tab | yes | yes |
| Chromium Alt+Tab | yes | yes |
| Firefox Tab | yes | yes |
| Firefox Alt+Tab | no | no |
| Firefox Tab with accessibility.tabfocus7 | yes | yes |
| WebKit Tab | no | yes |
| WebKit Alt+Tab (macOS Option+Tab) | yes | yes |

Exact keyboard form journey: Configuration -> Duration0 -> Apply -> native invalid focus -> Duration1200 -> Apply.

- Firefox forward-only Tab120 times fails to reach Export. The observed cycle includes form tail -> Canvas -> Inspector -> BODY -> form tail, skipping earlier header controls.
- Firefox **Shift+Tab from valid Apply reaches Export in16 keys**. Export/More summaries remain visible, tabindex0 and non-inert. This does not establish an application keyboard trap; forward-only helper behavior at the browser/content boundary is not a complete keyboard reachability test.
- WebKit Option+Tab completes the same edit journey and reaches Export in32 keys.

Evidence: keyboard-edit.{cjs,json,log}, keyboard-edit-backward.{cjs,json,log}. A legitimate test-only helper can use macOS Option+Tab for WebKit, and both forward Tab and reverse Shift+Tab for reachability. Do not use Firefox Alt+Tab as a blanket fix. No OS keyboard setting or production tabindex rewrite is justified by these measurements.

All browsers were closed by2026-11-13T18:14:02.126Z. Parent was notified that serial frame/heap checks can begin. Later report writing launched no browser.
