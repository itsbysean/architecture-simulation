# Benchmark conditions

M1 recorded conditions and reference inputs. M5 measured engine execution and memory. M8 repeats those measurements and records actual Worker response, offline startup, graph interaction, and artifact sizes.

Run `pnpm record:environment` before each benchmark. It records Node, OS kernel, architecture, CPU, logical CPU count, RAM, Playwright version, and bundled browser versions. CI records one environment artifact for each Node job; its actual CPU and RAM are known only after that job runs.

Local verification on 2026-11-12 used Node 24.22.1, pnpm 12.18.0, macOS/Darwin 27.2.0 arm64, Apple M4 (10 logical CPUs), and 24 GiB RAM. Playwright 1.65.0 used Chromium 158.0.8127.18, Firefox 159.0, and WebKit 27.2. These identify the test environment; they are not performance measurements.

Typechecks and contract tests also passed on the official Node 26.13.0 arm64 binary on the same host. CI is configured for Node 24 and 26 on `ubuntu-latest`; its hardware and results have not been observed yet. Node 26's LTS status was checked against the [official Node release history](https://github.com/nodejs/node/releases) when implementation started.

The reference fixture is `fixtures/valid/reference-20-nodes.json`. It has ten independent HTTP→DB paths, 20 nodes, seed 42, and a 10-second arrival interval. Each workload is Constant 1000.05/s. Its cumulative intensity is 10000.5; the arrival rule produces 10000 requests per workload before the horizon, or 100000 roots total. Uncontended HTTP latency is 2ms. The event budget is 1000000. M5 must confirm the engine event count fits that budget.

For M5-Task04, record the exact commit, runtime, fixture hash, CPU/RAM/OS, warm-up policy, repetition count, elapsed time, event count, and baseline/peak RSS. Disable event logs. Use the fixed seed and the same fixture for comparisons. Report results separately from canonical simulation output.

The handover targets are at most 10 seconds and at most 256 MiB additional RSS. Performance checks run in a separate CI job. Do not fail normal CI on a 5% change. Browser controls, 200-node rendering, READY time, and HTML/mjs sizes have separate M8 checks.

M5 local results are in `docs/verification/m5-performance.json`. The 20-node fixture completed 100000 roots and 510010 events in 124.0ms with 31.8 MiB RSS increase. The separate backlog case offered 99999 roots, retained 99998 queued copies and one in-flight copy at cutoff, and released all task references after result aggregation; it used 173.3 MiB additional RSS. These are implementation measurements on the recorded Apple M4 environment, not predicted architecture performance.

Each case used a fresh Node 24.22.1 process, no warm-up, one measurement, and no event logs. Timing includes model validation, construction, execution, and result aggregation; it excludes module loading. The report records fixture and engine-bundle hashes. `pnpm test:performance` regenerates a current report and runs in a separate CI job. A single local measurement does not establish a performance distribution.

M8 results are in `docs/verification/m8-performance.json`: reference125.4ms/+31.4MiB and backlog183.2ms/+162.2MiB, with retained work0 after aggregation. Conditions match the M5 measurement policy; the engine bundle hash identifies the updated precompiled validator.

`m8-ui-performance.json` records one run per browser under five parallel Playwright workers on the same host. Pause after first progress took1.2/15/2ms, Stop11/31/9ms, moved file:// READY133/456/220ms, and 200-node selection0.5/1/1ms in Chromium/Firefox/WebKit. All250ms/2s targets passed. Axe smoke checks found zero A/AA violations. These checks do not replace screen-reader testing or define a response-time distribution. `m8-bundle-sizes.json` records the single mjs and a complete host-draft HTML, including embedded-code/CSS/model byte breakdown; both are below5MiB.
