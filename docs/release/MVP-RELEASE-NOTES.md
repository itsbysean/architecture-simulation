# Architecture Simulation MVP — release notes candidate

Date:2026-11-16. No public release version is selected. This document does not
authorize a tag, remote push, deployment, GitHub Release or public Skill upload.
Existing package0.1.0/private metadata and schema/engine1.0.0 are separate identities.

Architecture Simulation provides the `architecture-simulation` AI Skill and pSim
Studio Viewer. The host analyzes natural language and explicitly selected source
roots, records facts/assumptions/provenance, asks about material gaps and obtains
actual model/output approval. The Node24+ single-file executable validates, runs
deterministic DES and publishes immutable architecture.json/simulation.html pairs.
The generated HTML runs alone through file:// with an embedded Worker and strict
CSP, without external fonts/icons/CDN or network runtime services.

The current MVP supports twelve generic kinds; Fixed/Uniform/capped Lognormal
processing; Constant/Ramp/Spike arrivals; finite concurrency/FIFO/reject-new;
simplified Queue/PubSub/Event Stream semantics; separate HTTP, Root E2E and
message-copy outcomes. pSim Studio provides component/edge selection, Inspector,
configuration experiments, import/export, charts, panels, pan/zoom/Fit and one
bounded request-particle replay lifecycle with reduced motion and exact saved
aggregate state. Presentation duration is not simulated latency. Replay does not
recalculate. Browser edits are unreviewed experiments, not approved new versions.

Task07 verifies actual installed-Skill Main-host use for natural input and two
explicit synthetic repositories combined with current user configuration, three
fresh actual approvals, v1→v2 non-destructive publication, full canonical equality,
independent fixed-model arithmetic and final shipping-HTML three-browser journeys.
See [final acceptance](../verification/M9-TASK07.md) and
[release checklist](MVP-RELEASE-CHECKLIST.md). Existing M8 artifacts are retained;
new approved Task07 examples use separate paths.

## Limits to disclose with any later release

- Source and user scenario values do not prove real deployment, Kafka guarantees,
  processing latency, CPU utilization, production throughput or an SLA.
- Official local Skill discovery and explicit installed-file use are verified.
  Native automatic host selection/other-host sessions are not verified.
- Firefox's exact post-interaction full axe audit has an unresolved native crash.
  Some SVG contrast/overlap/clipping coverage is partial; real screen-reader
  testing is not performed. No complete accessibility certification is claimed.
- The351 performance passes apply to their measured M4/macOS/browser conditions.
  Earlier20 loaded-host failures and Chromium96 LoAF observations remain. No
  universal response/frame guarantee is made.
- Retained-heap measurements are Chromium post-GC only. Firefox/WebKit isolate
  heap,20-cycle native Import retention and some native file zoom/visibility paths
  are not verified. No infinite-soak or all-platform memory guarantee is made.
- WebKit functional/offline checks pass; screenshots retain the strict-CSP helper
  limitation. Do not relax CSP to obtain an image.
- Display data is sampled/bounded to2MiB encoded UTF-8, not a heap limit. Particle
  and pool limits are128 each. Missing individual cues do not change exact Metrics.
- CLI approval fields are not a cryptographic consent signature. Actual host
  approval records are the authority. Filesystem locks assume cooperative writers;
  a malicious process under the same OS user is outside that ownership boundary.

Continuous/Hybrid simulation, Time Travel/seeking, comparison UI, manual node
editing, autoscaling, failure injection, retry/timeout/circuit breakers, CPU/RAM
contention, advanced workloads and scheduled jobs are not implemented MVP features.
Scheduled-job research belongs to separately unstarted M11. No later milestone is
executed by final acceptance.

Existing Apache-2.0 and bundled third-party notices remain unchanged. Before any
public action, the user must select/approve release version, target and publication
steps and review these scope limits. No new licensing decision is made here.
