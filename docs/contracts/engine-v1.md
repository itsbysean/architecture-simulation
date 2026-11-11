# Deterministic engine and math 1.0.0

## Events and controls

Time, counters, and event sequence are nonnegative safe integers. Convert simulation duration/drain and spike boundaries to microseconds once. Events sort by `(timeUs, priority, sequence)`, with completions/releases/acks at 0, dispatch/continuation at 1, external arrivals at 2, and snapshots at 3. Newly inserted events participate in the next pop. Never defer a priority-0 event behind a pending arrival at the same time.

The kernel executes at most 10000 events in a batch. It has ready, running, paused, completed, limit-exceeded, and cancelled states. Adapters call pause/resume/cancel between batches. No wall clock is read by the kernel. Cancel and budget stops release pending callbacks and retain explicit partial status. Completion exactly at the duration+drain cutoff is included; later work is not processed.

An arrival scheduler holds one next arrival per workload. It calculates cumulative-intensity inverse times and returns equal-time groups in ASCII workload-ID order. Adapters enqueue a group's individual priority-2 events in that order. They may not preload the entire arrival horizon or use lazy insertion order to break workload ties.

## PRNG and streams

The generator is [xoshiro128** 1.1](https://prng.di.unimi.it/xoshiro128starstar.c), with unsigned 32-bit transitions and the `s[1]` scrambler. The reference algorithm is dedicated to the public domain by David Blackman and Sebastiano Vigna. The four state words come from successive calls to this fixed SplitMix32 variant:

```text
state = (state + 0x9e3779b9) mod 2^32
z = imul(state xor (state >>> 16), 0x21f0aaad)
z = imul(z xor (z >>> 15), 0x735a2d97)
return (z xor (z >>> 15)) >>> 0
```

If all four words are zero, set word 3 to one. `imul` keeps the low 32 product bits. Uniform U is `(nextUint32 + 0.5) / 4294967296`; neither endpoint can occur.

For each `componentId/flowId/stepId/purpose`, hash UTF-8 bytes with FNV-1a-32 (offset `0x811c9dc5`, prime `0x01000193`). XOR that hash with the simulation seed before state expansion. Streams are cached by the complete tuple. Unpaired UTF-16 surrogates encode as U+FFFD. The [FNV draft](https://www.ietf.org/archive/id/draft-eastlake-fnv-25.html) is an algorithm reference, not a claim that the draft is a current standard.

## Portable numeric implementation

`packages/engine/src/math.ts` is the selected math module for mathVersion 1.0.0. Its operations use fixed-order IEEE-754 binary64 arithmetic, integer/bit operations, and fixed iteration counts. It calls no host log, log1p, exp, sqrt, sin, cos, tan, or pow implementation.

- Log decomposes the binary exponent/mantissa and uses an atanh series through odd degree 41 after reducing the mantissa to [1/√2, √2]. It combines split ln(2) constants.
- Small log1p uses its own atanh series through degree 61 to retain arguments below machine epsilon.
- Sqrt normalizes to a mantissa in [1,4), performs eight Newton steps, and scales by an exactly represented power of two.
- Exp reduces by split ln(2), uses 24 Taylor terms, and scales with exponent bits. Underflow/overflow are explicit.
- Cos reduces the required Box–Muller angle domain [-2π,2π] with split π/2 and uses fixed sine/cosine series through degrees 21/20. It rejects larger angles because the simulator does not require them.

This is a bounded simulator math implementation, not a general correctly-rounded libm. Approximation checks use independent 100-digit Python Decimal calculations. Cross-runtime tests require exact JSON bytes, not tolerance, for the selected module's output and sampled microseconds. Changing constants, loop bounds, or operation order requires a mathVersion decision and renewed vectors.

## Duration and traffic rules

Scale milliseconds to floating-point microsecond parameters once; quantize each final duration once. Fixed and Uniform have a one-microsecond minimum. Only Fixed zero LB routing is zero. Lognormal inputs retain arithmetic mean/stddev semantics. Compute the variance transform in log space to avoid overflow for extreme finite ratios. Use U1 then U2 in Box–Muller, with cosine; do not retain a spare sample. Zero stddev is Fixed and consumes no randomness. Record clamping before final quantization.

Ramp inversion uses `2k / (startRate + sqrt(startRate² + 2*slope*k))`, including decreasing ramps. Spike integration carries phase through each segment and through zero-rate intervals. No request is forced at t=0. Round solved arrival times once and reject rounded times at/beyond the horizon.

Independent PRNG, UTF-8, and high-precision math vectors are in `tests/oracles/core-v1.json`. Unit tests also use hand-derived traces and a bisection traffic oracle. Playwright compares Node and Chromium/Firefox/WebKit on a seed set, including 4096 Lognormal samples.

## Resources and messaging

Compute handlers keep their slot through local processing, sequential child calls, and broker acknowledgement. Resource admission and queue draining occur at priority 1; normal completion and rejection callbacks occur at priority 0. FIFO queues hold waiting tasks only. Lowest free slot index defines replica/slot assignment. Resource time areas change on transitions, not snapshots.

Broker acceptance reserves waiting capacity immediately, including time before acknowledgement. Queue and Pub/Sub dispatch only ready FIFO heads when a Consumer slot is free. No Consumer input queue is populated. Message IDs are `rootId/stepId/publishOrdinal/subscriptionId`; ordinals count publish attempts within each root, including rejected attempts. Pub/Sub checks every lane before admitting any copies. A live-message budget failure stops the run with partial status and admits no copies from that publication.

Event Stream selects a partition on each publish attempt. Round-robin advances even if that attempt is rejected. Key hashing uses UTF-8 FNV-1a of the synthetic root ID. Partition `i` belongs to replica `i mod C`; each partition permits one in-flight message and owner concurrency still applies. Each owner scans its own partitions from a rotating cursor. Rejected publishes do not spill into another partition.

Acknowledgement marks all admitted copies ready, then schedules broker dispatch before the publisher continuation. Both use priority 1 and the global sequence preserves that order. Later acknowledgements cannot overtake an unready FIFO head. Resource release schedules Consumer broker dispatch at priority 1.

A root stays live through HTTP completion and all outstanding descendants. Register child copies at reservation time, before their publishing ancestor can complete. Async failures never change already-recorded HTTP metrics. E2E failure becomes terminal only after every descendant finishes. There is no rollback or cancellation of earlier accepted work after a later step fails.

Results list slot/LB statistics in `components`, and broker statistics in `brokers`. Broker conservation counts copies rather than pretending that publishes are ordinary resource arrivals. `queuedCopies` includes pre-ack reservations; in-flight copies are separate. Event Stream partition and Consumer replica statistics expose owner/idle behavior. All stored time areas use BigInt and serialize as decimal strings.
