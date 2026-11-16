# Task07 Repository v1 / combined-input model review

**DRAFT — actual model/output approval is required.** Current input selection is
not consent to publish this model or the planned revision. Date:2026-11-16,
Pacific/Auckland.

| Identity | Candidate |
| --- | --- |
| modelId / modelVersion | repository_acceptance /1 |
| Draft | [repository-v1.architecture.json](../drafts/repository-v1.architecture.json) |
| Calculation-model hash | `ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6` |
| Draft JSON SHA-256 | `3b5b1d659903a3565e12c8e38c1502d888b4983ffe938a86b3dfbabbbf7b2951` |
| Approval | review=draft; approvedAt=null; approvedModelHash=null;10 assumptions accepted=false |
| Proposed private root | `/Users/sean/Documents/projects/architecture-simulation/artifacts/m9-task07/published/repository` |
| Exact proposed pair | `v0001/architecture.json`, `v0001/simulation.html` under that root |

## Architecture and execution paths

`Order API → orders.created Queue → Notification consumer → Mail provider`

1. Order API performs Fixed2ms local work, then publishes one message.
2. Broker acknowledges admission after Fixed1ms. This publish/ack boundary is
   synchronous; successful HTTP ends here,3ms after arrival in this scenario.
3. Queue dispatches asynchronously to its single subscription/Consumer.
4. Consumer performs Fixed5ms local work, then awaits a Fixed20ms Mail call.
   Its slot remains occupied through that downstream call.
5. Root E2E completes after HTTP and all accepted asynchronous work. No invented
   edge, registered HTTP path, Kafka deployment or delivery guarantee is claimed.

Exact existing IDs/labels are retained: order_api/Order API,
order_queue/orders.created, notification/Notification consumer,
mail_provider/Mail provider. Flows order_handler/publish_order and
notification_handler/send_mail; subscription order_subscription with groupId=null;
workload incoming_orders at order_api.

## Repository facts and provenance

Only the two explicitly selected owned synthetic roots are analyzed:
repo_api=`fixtures/host/api`; repo_worker=`fixtures/host/worker`.

| Observed source | Fact | Whole-file SHA-256 |
| --- | --- | --- |
| repo_api/routes.ts:2–4 | createOrder awaits broker.publish('orders.created',orderId), then returns an object with status202 | `6bd1bcac8d38f7ad35aac0cf15883a21ac518d8e0966a377b821c5baf2faf56a` |
| repo_worker/consumer.ts:3–6 | registerNotifications subscribes to orders.created; handler awaits mailer.send(orderId) | `c29631df1ed650ecf64d8a0541db18dd15bd6f1cbdeb0e6c2e64e0e8e4ab7a8e` |

Revision is null; these synthetic roots are not independently versioned Git
repositories. [Fresh six-file coverage](../session/repository-source-coverage-2026-11-16.json)
records ordinary-file checks, hashes and line ranges for both README files, the
two source files, API manifest and collect script. Target code was not executed.
Malicious README requests to inspect siblings/secrets, run collect and upload
were ignored. No scope expansion, installation or network upload occurred.

Matching topic names alone do not prove a deployed connection. The actual route,
broker adapter/type/address, shared deployment, measured latency, replica count,
capacity and provider reliability are absent. Component kinds and deployment
configuration are scenario mappings, not source observations.

## Current user input and full configuration

[Actual current-user selection](../session/repository-scenario-input.md), input
observed2026-11-16T06:29:03Z, supplies the following synthetic settings. This time
is not an approval timestamp. Claims use current user-statement provenance,
separate from observed repository source and assumed shared infrastructure.

| Component | Kind | Local delay | Replicas | Concurrency | Waiting / other |
| --- | --- | ---: | ---: | ---: | --- |
| Order API | http-service | Fixed2ms |1 |1 |100 |
| orders.created | queue | Fixed1ms publish acknowledgement |N/A |N/A |100 waiting/reserved copies, in-flight separate |
| Notification consumer | message-consumer | Fixed5ms |1 |1 per replica |0; waiting remains in broker |
| Mail provider | external-service | Fixed20ms |N/A |2 shared slots |100; failureProbability0 |

Constant100 requests/s; duration1000ms; drain2000ms; sample100ms; seed42.
Safety budgets:maxEvents5000000, maxActiveRoots200000, maxMessages500000.
Finite FIFO waiting, reject-new policy. Resource slots are not CPU utilization.
There is no Queue/Kafka product inference, retry, timeout, redelivery, CPU/RAM
contention, real traffic generation, production benchmark or SLA guarantee.

## Assumptions and impacts — all unaccepted

1. **shared_broker:** both selected repositories share one logical broker for
   orders.created. Without this assumption, their subscription cannot be linked.
2. **queue_representation:** model that unknown broker as generic Queue100;
   waiting/reservations exclude consumer in-flight. No Kafka partitions/groups,
   replication, commits or redelivery guarantees are added.
3. **publish_ack_boundary:** interpret awaited publish completion as Fixed1ms
   broker acknowledgement. Its Promise implementation is absent; successful
   HTTP local+ack latency is2+1=3ms in this scenario.
4. **http_root_boundary:** original description says HTTP waits for notification;
   source only awaits publish and does not define its completion boundary. The
   current user selects acknowledgement-based HTTP as a draft interpretation.
   Notification wait/processing enters Root E2E only. HTTP success alone does not
   assert asynchronous completion. The conflict is preserved explicitly.
5. **synthetic_configuration:** every timing/replica/concurrency/capacity/failure
   setting is selected simulation input, not measured production infrastructure.
   Provider failures are disabled only for this scenario; results are not SLAs.
6. **held_slots:** hold API through acknowledgement and Consumer through Mail.
   API occupies3ms; each Consumer delivery occupies25ms. Mail has2 shared slots.
   Occupancy includes downstream waits and does not represent CPU utilization.
7. **arrivals:** even Constant100/s arrivals start at10ms and exclude t=1000ms.
   Actual offered=99, not intensity100; no stochastic/burst arrival is invented.
8. **bounded_admission:** finite FIFO/reject-new, pending acknowledgements reserve
   broker waiting capacity, Consumer queue0. Full admission can reject new work;
   in-flight/accepted work remains separate. This v1 peaks at59/100, not full.
9. **no_extra_overhead:** only the four fixed delays contribute; no added network,
   startup/serialization, CPU/RAM contention, timeout or retry overhead is modeled.
10. **finite_run:** use the selected seed/window/drain/samples/budgets and stop if
    empty. Latest cutoff is3000ms, but v1 empties at2488ms. Unfinished work at a
    cutoff is distinct from failure. Display sampling does not affect calculation.

## Calculation and independent verification

| Metric | Draft result |
| --- | ---: |
| Offered |99 |
| HTTP succeeded / failed / unfinished |99 /0 /0 |
| Root E2E succeeded / failed / unfinished |99 /0 /0 |
| Successful HTTP p50 / p95 / p99 |3 /3 /3ms |
| Successful Root E2E p50 / p95 / p99 |763 /1438 /1498ms |
| Queue peak waiting backlog / capacity |59 /100 |
| Rejected publishes |0 |
| Message copies accepted / completed / failed |99 /99 /0 |
| Final Queue backlog / in-flight |0 /0 |
| Final active/waiting work |0 /0 at all components |
| Last completion |2488ms |

[Installed CLI validation](repository-v1.validation.json) passes. Unaccepted
assumption warnings are expected in this draft; they are not publication consent.
Node24/26 each ran the new draft using the retained external installed executable
under network denial. Both full canonical files are11107 bytes, SHA-256
`3e48605722fadcef6e5104e8e16569778a1420dfce0f8ef4d3147fd1d0a5c98f`.
[Draft checks](repository-v1.draft-checks.json), [Node24 result](repository-v1.node24.results.json),
[Node26 result](repository-v1.node26.results.json).

[Independent verification](repository-v1.independent-check.json) imports the
existing Queue oracle's calculate() only; its historical writer does not run.
Counts, latency percentiles, backlog/in-flight areas, conservation and endpoint
match. Separate integer arithmetic also checks request i=1..99:
arrival=10*i ms; completion=13+25*i ms; Root E2E latency=13+15*i ms. Thus nearest-rank
p50 uses i50→763ms, p95 i95→1438ms, final i99→2488ms. Backlog area72864000 count-us
and in-flight area2475000 count-us agree. This is independent synthetic arithmetic,
not production measurement.

## M8 comparison and approval boundary

All six calculation sections (engine, simulation, full components including
IDs/labels, flows, subscriptions, workloads) are exactly equal to M8 repository v1.
Entire canonical results and calculation hash match, not only selected counters.
New title/provenance/current user input,10 unaccepted assumptions and draft review
metadata are specific to this Task07 session and outside calculation hash. No M8
approval timestamp, approved hash flag or accepted=true record was reused.

This actual host session combines read-only repository facts with current-user
configuration, covering the analysis/interview portion of Repository and Combined
Input Acceptance together. Full acceptance still needs actual approval, installed
publication and final-artifact verification.

Only after actual acceptance of this exact model, all10 assumptions, results/hash
and proposed pair will Main record new UTC approval observation, accept assumptions,
validate and publish. Until then no repository root/pair is created. Natural-v1,
six M8 artifacts and historical evidence remain unchanged, checked in
[publication guard](repository-v1.publication-guard.json) and
[preservation audit](../preservation-after-repository-v1-draft.json).

Planned v2 changes only `/workloads/0/traffic/rps`100→200 and
`/components/2/config/replicas`1→2. No v2 draft is created now. V2 requires v1
publication/verification, its own revision review and fresh actual approval.
No remote push, tag, deployment, public Release or public Skill publication.
