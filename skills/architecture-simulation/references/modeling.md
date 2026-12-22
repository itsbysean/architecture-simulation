# Execution model

| Kind | Meaning |
| --- | --- |
| HTTP Service | One handler, replicas × concurrency slots, bounded FIFO waiting; slot held through synchronous children and publish acknowledgement |
| Message Consumer | Subscription delivery only; replicas × concurrency, queueCapacity 0; waiting stays in the broker |
| Processor | Synchronous handler with held compute slot |
| DB / NoSQL / Object Storage | Shared concurrency and bounded waiting; generic access processing |
| Cache | Independent seeded hit/miss per access; missSteps run only on a miss, after lookup |
| External Service | Generic latency and independent failure probability, with concurrency and waiting |
| Load Balancer | Deterministic round-robin over ordered targetFlowIds and routing latency |
| Queue | FIFO waiting plus consumer in-flight; acknowledgement is synchronous, consumption is asynchronous |
| Pub/Sub | One copy per subscription; admission is atomic across subscription lanes |
| Event Stream | One group, P partition FIFOs, one in-flight per partition; partition i belongs to replica i % C; owner concurrency limits active partitions |

Compute and resource FIFO queues reject new work when full. Release/completion precedes same-time arrivals. Queue capacity counts waiting, not active slots. Broker metrics separate reservations, waiting, ready, and in-flight. Message Consumer queueCapacity is always zero.

Create exactly one flow for each HTTP Service, Processor, and Consumer. Execute local processing once, then sequential steps: call HTTP/LB/External, invoke Processor, access storage, cache with nested missSteps, or publish broker. Do not invent parallel execution or draw independent editable edges. The combined graph, including cache branches, subscriptions, and LB targets, must be acyclic.

HTTP completes after synchronous work and broker acknowledgements. Root E2E waits for HTTP plus all accepted async descendants. Async failure does not retroactively turn HTTP success into failure. Accepted async work continues even if HTTP later fails. Report unfinished roots separately at drain cutoff; Stop/limits are explicit partial results.

Kafka is the simplified Event Stream preset. It models one group, static ownership, per-partition FIFO, reject-new, and round-robin or root-ID key hashing. Replication, rebalance, commits, redelivery, offsets, and retries are excluded. A replica count above P leaves some replicas idle.

Distributions are Fixed, Uniform, or Lognormal (arithmetic mean/stddev with mandatory maximum). Traffic is Constant, linear Ramp, or one rectangular Spike. All processing/traffic times are explicit milliseconds in JSON; the engine uses integer microseconds. Capacity and latency are modeled assumptions; occupied slots are not CPU utilization.

## Scheduled jobs

Use a schedule for work that starts by time and not by a request or a message. Model each job as a dedicated Processor with its own flow. The flow can call, invoke, access, use a cache, or publish. Share the DB, broker, and external components with the HTTP paths to show contention.

- Fixed interval: triggers at `initialDelayMs`, then every `intervalMs`, also while a run is active.
- Fixed delay: the next trigger is `delayMs` after the previous run completes, also after a failed run.
- `single`: one run for each trigger across all replicas. `per-instance`: each replica triggers and overlaps on its own.
- `skip` drops a trigger while a run is active or pending. `wait` keeps up to `maxPending` runs and keeps one active run. `concurrent` also runs in free slots of the scope, then keeps pending runs.
- A trigger exists only before durationMs. Active and pending runs can finish during drain.

A run completes with its synchronous work and publish acknowledgements. Async consumers belong to the job E2E result. There are no retries, cron expressions, calendar rules, lock timing, lock failures, instance crashes, or missed-run recovery. State these limits when the real system depends on them.

## One application with several roles

When the user or source confirms one deployed application hosts HTTP and consumer handlers, keep separate components and flows. Set `view.applications` to e.g. `[{"label":"Order App","componentIds":["api","worker"]}]` and provide `view.positions` (use `[]` for automatic placement). List each HTTP service, consumer or processor at most once. Do not infer co-location from a shared repository or topic. Omit explicit groups for single roles. Studio automatically draws a folder for the client and each ungrouped component, including queues and databases. This view does not share slots, change replicas or simulate coupled failures.
