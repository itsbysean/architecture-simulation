# M11 — Website and branding

Baseline: `1045fcfaecc5261afb37486947abda325ca5edb1`, local main clean. Scope: one integrated M11 execution. No public action is authorized.

## Research and decisions

The pFlow live website uses plain HTML/CSS, a small site script, usage examples and full-page standalone demos. Its public source at revision `678947f72e3ecf536cb48d740c20519ee772dcf8` uses `website/` and a manually dispatched Pages workflow. Architecture Simulation will reuse that simple structure, with its own Minimal Light design and real Studio screenshots. No pFlow file is changed. References: https://itsbysean.github.io/pFlow/ and https://github.com/itsbysean/pFlow/blob/main/.github/workflows/deploy-website.yml.

Use a dependency-free static generator at `scripts/build-website.mjs`, source in `website/`, output in `dist/website/`. Use relative links, real HTML pages and no client routing. Test hosting at `/architecture-simulation/`. The initial page loads screenshots, never the three simulation runtimes. Samples open full Studio documents. No external fonts, analytics, CDN, backend or new runtime dependencies.

## Branding inventory and migration

Classify matches before editing. Rename current visible product text to Architecture Simulation; Viewer to Architecture Simulation Studio; executable to `architecture-simulation.mjs`; private workspace imports, build virtual modules, CSS tokens and current test harness identifiers to `architecture-simulation` variants. Update the installed-executable output safety guard with the filename. No old executable alias is needed before public release.

Preserve schema URNs, engine/schema versions, model/component/flow identifiers, calculation inputs, Worker/visualization messages, canonical formats and publication `.psim.lock`/`.psim-stage-` recovery names. These are compatibility identifiers, not current product labels. Keep original approved files, historical reports/screenshots/design references and old audit scripts unchanged. Record exceptions and verify hashes against `artifacts/m11/baseline.json`. Current docs link to historical records without rewriting them.

## Website information architecture

1. Home: product purpose, real Studio preview, Getting Started/Samples/GitHub actions and workflow responsibility.
2. Getting Started: Node24+, local checked-out Skill installation, explicit installed-path discovery, actual renamed CLI examples, interview/review/approval/output/revision. No invented public package or release download.
3. Usage: natural language, explicit multiple roots and combined input; distinguish facts, user values, assumptions and approval.
4. Samples: synchronous API, asynchronous baseline and increased traffic. Each has real screenshot, input/config/result/interpretation, full simulation HTML and exact approved JSON.
5. Reference: twelve supported kinds, distributions/workloads, simplified Queue/Kafka semantics, boundaries and known limits. Link repository/license/current contracts.

## Sample integrity

Use the three Task07 approved JSON files byte-for-byte. Regenerate presentation with the current builder into a website-specific directory. Never call publish or mutate metadata. Compare embedded bytes, calculation hash and full canonical result with Task07/M8. Audit public outputs for local paths/secrets before inclusion. Generate actual screenshots from these new HTML files. Keep screenshots as source assets so a clean website build needs only Node and the built Skill, not browser screenshot capture. Record origin and SHA-256.

## Implementation order

Inventory/preservation baseline → naming migration/build → sample generation → website content/layout/screenshots → clean installation/reproducibility → Node24/26 and three-browser regression → independent review/fixes → final report → commit/local-main merge → pause.

## Verification and acceptance

- Current source/distribution naming scan with explicit compatibility/history exceptions; CLI help/version/header/title and installed safety guard pass.
- Node24/26 full unit/integration suites, typechecks, lint/generated checks, full existing browser E2E and focused website/sample journeys.
- Fresh copied-source frozen install/build and two byte-identical Skill/site builds. Official isolated copy/link installation, references/discovery, renamed CLI without runtime node_modules.
- Three full canonical results and model hashes unchanged; independent Queue oracle; real Worker results equal Node. JSON embedding exact; old model import still works.
- Chromium/Firefox/WebKit: website desktop/mobile navigation, links, keyboard, focus, axe/contrast, no console/CSP/network issues. Samples: standalone file and project-subpath HTTP, actual particles/playback/Inspector/Results/export/import, narrow brand header.
- Keep 5MiB HTML,2MiB visualization,128 active/pool and one application RAF. Capture relevant frame/resource smoke; reuse accepted full M10 performance baseline without claiming a new351-case benchmark.
- Pages workflow is manual only, main-only, build and upload `dist/website`; actual deployment/settings/workflow execution deferred.
- Preservation audit covers approved M8 and Task07 files plus all historical evidence. Reports distinguish PASS, FAIL, PARTIAL and NOT RUN. Carry screen-reader, Firefox tooling, isolate heap/native Import/zoom and loaded-host/LoAF limitations.
- Independent review must find no important blocker. Deliver `docs/verification/M11.md`, naming report, raw evidence and desktop/mobile screenshots under `artifacts/m11/`. Report final SHA/main/clean status after merge. No push/tag/deploy/public release.
