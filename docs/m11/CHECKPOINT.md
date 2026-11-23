# M11 — Local checkpoint

Date: 2026-11-23. Status: **incomplete; checkpoint delivery only**.

The user paused M11, then explicitly requested a commit and local-main merge of the preserved work. This checkpoint does not claim that the full M11 acceptance criteria are met. No remote push, tag, deployment, public Release or Skill publication is authorized.

## Included work

- Current Viewer, CLI and Skill naming changes to Architecture Simulation and Architecture Simulation Studio.
- Executable renamed to `scripts/architecture-simulation.mjs`, including the installed-Skill output guard, package inventory, documentation and current tests.
- Private workspace imports, build virtual modules and presentation identifiers renamed together. Schema URNs and publication lock/recovery identifiers remain compatible.
- Updated generated Viewer assets and self-contained Skill distribution.
- A dependency-free five-page website source, sample descriptions, stylesheet, favicon and build script.
- Sample-only generation from the three approved Task07 models, preserving their exact JSON bytes and calculation-model hashes.
- Research and implementation plan in [PLAN.md](PLAN.md).

The older [scheduled-jobs note](README.md) is retained unchanged as a historical future-work decision. It does not describe this branding/website execution and no scheduled-job feature was implemented.

## Remaining work

- Capture the three real Studio screenshots required by the full website build. `website/assets/*.webp` are not present, so the full website build is not ready.
- Finish website build/preview integration, installation and usage documentation consistency, the branding inventory report and manual GitHub Pages workflow.
- Complete website and renamed-Viewer browser, accessibility, responsive, offline/CSP, resource and full canonical-result verification.
- Complete clean-source installation/build verification and final independent review.
- Produce the final M11 verification report and acceptance decision.

Initial Node24/26 logs each show427 unit/integration tests passing; generated assets and Skill reproducibility checks also passed. The checkpoint validation record lists the checks actually performed at delivery. These checks do not replace the remaining full M11 verification.

At checkpoint delivery, the default Node26.13.1 runtime passes427 tests, all three TypeScript checks, lint, generated-file checks, Skill reproducibility and official copied/linked isolated installation. A separate attempt at the earlier temporary Node26.13.0 path could not start because that path is absent; the default Node26.13.1 run did pass. Node24 was not rerun for this checkpoint; its prior initial log remains separate historical evidence.

The pre-change SHA-256 baseline and checkpoint validation evidence are under `artifacts/m11/`. All927 protected files selected from that baseline match, including prior approved artifacts and verification records. Exact delivery commit and working-tree state are reported after the local merge to avoid a self-referential commit identifier.
