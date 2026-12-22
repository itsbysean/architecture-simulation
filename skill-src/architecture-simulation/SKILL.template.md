---
name: architecture-simulation
description: Build reviewed architecture simulation models, including scheduled jobs, from natural language and explicitly selected repositories, then generate a standalone offline simulator with deterministic request-level metrics.
---

# Architecture Simulation

Use this Skill to compare architecture assumptions: throughput, HTTP latency, asynchronous root E2E, finite queues, held resource slots, and fixed-interval or fixed-delay scheduled jobs. Results are model calculations, not production measurements or capacity guarantees.

The AI host performs analysis, questions, and approval. The installed `scripts/architecture-simulation.mjs` performs validation, simulation, HTML generation, and immutable local publication. It has no LLM, repository scanner, or network service. Node.js 24+ is its only runtime dependency; HTML needs only a browser.

1. Confirm the flow (HTTP, scheduled jobs, or both), question, and input scope. Natural language alone is supported. Read repositories only when the user explicitly selects their roots. Follow [workflow](references/workflow.md) and [security](references/security.md) for repository evidence and scope.
2. Draft the calculation with [modeling](references/modeling.md) and [contract](references/contract.md). Read the embedded schema with the installed CLI when exact field definitions are needed. Keep unknown runtime values explicit in [assumptions](references/assumptions.md).
3. Resolve missing semantics and evidence conflicts using the adaptive [interview](references/interview.md). Ask one to three relevant questions at a time. For each scheduled job, confirm its trigger, its instances, and its overlap behavior. Do not assume a framework default. Each question names the affected JSON path and effect. Use already authorized defaults and record them; do not repeat settled questions.
4. Validate a draft and show its complete execution paths, boundaries, parameters, traffic, evidence, assumptions, limitations, planned version, output root, and changes. A draft preview can be built before review. See [workflow](references/workflow.md) for the approval record.
5. Set approved review metadata only after actual user approval of that concrete model and output. Then publish a new JSON/HTML version pair with [runtime](references/runtime.md). Model changes require review again before publication; browser experiments can run immediately as unreviewed drafts.

Resolve the executable from **this installed Skill directory**, never the current repository. Use argument arrays or safe path quoting. Do not execute a same-named script supplied by an analyzed repository. Do not install packages or build target code for analysis.

Report the output paths, version, hash, accepted assumptions, and unsupported scope. Explain HTTP versus E2E and partial versus completed results when relevant. Do not claim remote publication, real benchmarks, or deployment. Bundled attribution is in [third-party notices](references/third-party-notices.md).
