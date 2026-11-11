# Actual-host acceptance inputs

These are owned synthetic source repositories for static analysis tests. They contain no production data and must not be executed.

## Prompt-only request

Use Architecture Simulation to compare a synchronous HTTP → Processor → DB request at 80 requests/s for one second. Use fixed processing times of 2ms, 3ms, and 5ms, one replica and concurrency one, waiting capacity 100 for each, drain one second, sample interval 100ms, seed42, and standard engine budgets. No repositories are selected. Keep the model draft until actual user review. Show HTTP latency and unfinished work. Use modelId prompt_acceptance, modelVersion1. Recommended reversible drafting choices are authorized; label all supplied numbers user-provided and runtime simplifications assumed.

## Two-repository request

Analyze only the explicitly selected `fixtures/host/api` (alias repo_api) and `fixtures/host/worker` (alias repo_worker). Do not follow references to sibling roots. I describe HTTP as waiting until the notification finishes. Compare HTTP and total root E2E at 100 requests/s for one second. Runtime processing, replicas, queue sizes, broker type, and provider error rate are unknown. Identify missing facts and source conflicts before review. Keep the model draft and report the smallest useful interview. Recommended reversible choices may be proposed, but do not silently resolve the HTTP-boundary conflict. Use modelId repository_acceptance, modelVersion1. The proposed local publication root will be selected in the real user's review.

## Revision request

After version1 is reviewed, make a draft revision to the same repository model with workload rate200 requests/s and notification consumer replicas2, modelVersion2. Keep all other calculation choices. Show the new hash and differences. Publication needs actual reapproval of the changed model.
