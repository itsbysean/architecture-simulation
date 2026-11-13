# Firefox axe post-interaction investigation

Baseline: e6c069adac3cbd8edb4da401d300f60a0d4b4a05. Repository source, tests, docs, and artifacts were read only. Diagnostic files are only in this directory.

## Standalone method

Normal Task04 artifact: `/Users/sean/Documents/projects/architecture-simulation/artifacts/m10-task04/review/all-kinds.html`.
SHA-256: `b3e02daa1195751a2e9ed9f214ef74099912de445e658f4c8ed79140c7c850c4` (matches its committed manifest).

Each run uses a new explicit browser context, viewport 1440x900, reducedMotion no-preference. Exact current graph-design first-test interaction order: open More -> import fixtures/valid/all-kinds.json -> close More -> Run -> Show results -> Event Stream Explorer selection -> focus that node -> ArrowRight -> first edge dispatched click -> open Detailed counters and sampled events -> select its second edge -> Fit to view -> audit. Final selected component `broadcasts`, edge `subscription:mail_worker_subscription`, only inspector-technical disclosure open. DOM count 1357; 15 nodes and15 edges across12 supported kinds; zero child frames. The original12-node prose was a reporting error; every raw row records15 nodes and asserts equality with the15-component input fixture.

No includes, excludes, tags, runOnly, disabled rules, DOM modifications, CSP changes, or browser preferences. Methods:

- default: `new AxeBuilder({ page }).analyze()`
- legacy: `new AxeBuilder({ page }).setLegacyMode(true).analyze()`
- direct: inject the same installed axe-core source with page.evaluate, then `window.axe.run(document,{})`

Installed: Node24.22.1, Playwright1.65.0, @axe-core/playwright4.14.0, axe-core4.14.0.

## Results

| Browser | Default | Legacy | Direct full run |
| --- | --- | --- | --- |
| Firefox159.0 | 2/2 completed | 2/2 completed | 2/2 completed |
| Chromium158.0.8127.18 | 1/1 completed | 1/1 completed | 1/1 completed |
| WebKit27.2 | 1/1 completed | 1/1 completed | 1/1 completed |

All 12 runs: zero violations, zero crashes, zero page errors or console errors, zero HTTP(S) requests. All return the same 90 default rule IDs and the same incomplete rule/node counts. Body markup SHA-256 is unchanged before/after the audit in every run. All browsers were closed at completion.

Incomplete coverage (each run):

- aria-prohibited-attr: 1 node (`.zoom-level` span with aria-label and no supported role; axe reports noRoleSingular).
- color-contrast: 109 nodes: imgNode90 (SVG), elmPartiallyObscured15 (panel clipping), nonBmp2, bgOverlap1, shortTextContent1. Full automated SVG contrast coverage is not established by zero violations.
- label-content-name-mismatch: 5 symbol controls (sidebar/results/Inspector collapse and zoom +/-); needs native/manual name checks.

No crash is reproduced on the current Task04 normal standalone runtime. This does not prove that the historical Task03 Vite crash is fixed; its source/build/origin differ. The historical log records `frame.evaluate: Page crashed` in `AxeBuilder.runPartialRecursive`, not a proved rule-specific cause. The experiment does not justify saying color-contrast caused that crash.

## Installed implementation evidence and recommendation

`node_modules/@axe-core/playwright/dist/index.mjs` lines181-190 documents setLegacyMode(true) as a supported switch from runPartial/finishRun to full axe.run. Lines205-214 select the implementation, lines257-265 run the legacy full document analysis. Legacy restricts cross-origin frames. This artifact has no child frames, so this restriction loses no frame coverage in these measured runs. All default rules and the DOM remain unchanged.

Current evidence supports restoring a default full Firefox audit for this standalone case and retaining explicit incomplete/manual coverage notes. No compatibility switch is required for this measured artifact. If the exact current Vite scenario still crashes, a narrowly scoped test-only Firefox setLegacyMode(true) is defensible after it passes the same Vite sequence; do not exclude SVG/contrast rules or change production DOM/CSP for a tool workaround. Keep default full audits in Chromium/WebKit. Do not silently catch an audit crash and report a pass.

## Evidence

- `investigate.cjs`: reproducible diagnostic script.
- `summary.json`: input hashes, versions, checkpoints, per-run outcomes and exact incomplete targets/messages.
- `run.log`: all12 run outcomes.
- `<browser>-<method>-<repetition>.json`: run context and metadata.
- `<browser>-<method>-<repetition>.axe.json`: complete raw axe output, including incomplete checks.

## Development-origin reproduction

Parent supplied unchanged Task04 runtime at `http://127.0.0.1:4173/`. The exact same import and post-interaction sequence ran there with Firefox159.0: default AxeBuilder twice, legacy once, direct full axe.run once. All four completed, zero violations/crashes/page or console errors. Each returned90 default rule IDs with the same incomplete counts (1/109/5), and unchanged body markup. Both default audits took about0.80s. Raw evidence is under `development/`; the script is `investigate-dev.cjs`. Vite HTTP requests are local dev tooling, not standalone network regressions.

**Historical crash NOT REPRODUCED on the current normal standalone artifact or current development runtime.** This justifies removing the Firefox conditional exclusion and adding a dedicated default full-audit regression, rather than adding a legacy fallback. It does not establish a root cause or prove every future browser/runtime combination. Preserve the historical negative log unchanged. Incomplete axe checks remain separate manual/native coverage obligations.

Browser investigation ended with all launched browsers closed at2026-11-13T08:25:29.057Z. Parent was notified so serial heap/frame work can proceed without browser competition.

## Superseding exact-sequence investigation

See `runner/REPORT.md`. The later complete original assertion sequence reproduces the Firefox native page crash, both under Playwright Test and outside it; supported legacy/direct audits and trace/layout timing variants do not fix it. The initial abbreviated positive sequence is valid evidence for that narrower state only. It does **not** justify removing the historical exact-postinteraction limitation. Raw rows confirm15 nodes, not the12-node prose error. Native keyboard reachability is clarified with WebKit Option+Tab and Firefox reverse Shift+Tab.
