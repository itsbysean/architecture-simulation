# Task07 Repository v2 — independent revision review candidate

**DRAFT — no v2 model, assumption or publication approval has been received.**
Prepared2026-11-16 after [v1 publication/verification completed](../publication/repository-v1-final-audit.json).
The actual v1 approval authorizes preparing this draft only. It does not approve v2.

| Identity | Candidate |
| --- | --- |
| modelId / modelVersion | repository_acceptance /2 |
| Draft | [repository-v2.architecture.json](../drafts/repository-v2.architecture.json) |
| Calculation-model hash | `12bc56404b8506757ed58692dc8355a21135b41b98c8eef316ec76040e46c5e1` |
| Draft JSON SHA-256 | `62ef23d30abcbd8286e194cad6c1ab618dc825e94c4589288e0bb51820be2325` |
| Approval state | review=draft, approvedAt=null, approvedModelHash=null; all10 assumptions accepted=false |
| Proposed private root | `/Users/sean/Documents/projects/architecture-simulation/artifacts/m9-task07/published/repository` |
| Exact proposed pair | `v0002/architecture.json`, `v0002/simulation.html` under that root |

## Exact revision and retained architecture

`Order API → orders.created Queue → Notification consumer → Mail provider`

| Calculation path | Approved v1 | Proposed v2 |
| --- | ---: | ---: |
| /workloads/0/traffic/rps |100 |200 |
| /components/2/config/replicas |1 |2 |

[Draft checks](repository-v2.draft-checks.json) recursively compare all6 calculation
sections and find exactly those2 changed leaves. All other calculation values,
IDs/labels, ordered steps, subscriptions, engine/math/schema and component kinds
remain intact. Mail provider remains the existing `external-service` kind, with
no new component kind or Engine/schema semantics.

| Component ID / label | Kind | Delay | Replicas / concurrency | Waiting / other |
| --- | --- | --- | --- | --- |
| order_api / Order API | http-service | Fixed2ms |1 /1 |100 |
| order_queue / orders.created | queue | Fixed1ms acknowledgement |N/A |100 waiting/reserved, in-flight separate |
| notification / Notification consumer | message-consumer | Fixed5ms local |2 /1 per replica |0, waiting in broker |
| mail_provider / Mail provider | external-service | Fixed20ms |2 shared slots |100, failureProbability0 |

Constant200/s; duration1000ms; drain2000ms; sample100ms; seed42.
Budgets5000000 events/200000 active roots/500000 messages. Finite FIFO/reject-new.
HTTP ends after synchronous API local work and accepted publish acknowledgement;
Root E2E also waits for accepted asynchronous notification/Mail descendants.
Publish rejection fails HTTP/Root E2E without an accepted message copy.

## Provenance and all assumptions

Selected source roots remain only repo_api=`fixtures/host/api` and
repo_worker=`fixtures/host/worker`. Observations remain API await-publish/status202
object (`routes.ts:2–4`) and subscription/await-mail (`consumer.ts:3–6`), with their
whole-file hashes and revision=null preserved. Matching names alone do not prove
shared deployment or actual publish acknowledgement semantics. Original natural
description waited for notification; acknowledgement-based HTTP is the explicit
selected model interpretation, not a code-proven deployment fact.

The actual current-user v2 draft request is added as separate user-statement
provenance with exact-path claims. Baseline source facts, selected configuration,
infrastructure assumptions and v1 approval stay distinct. Real broker type/Kafka
usage, deployment, measured performance and SLA guarantees are not inferred.

All10 assumptions require fresh v2 approval:

1. **shared_broker:** same logical broker links the two repositories; without it
   the cross-repository subscription is invalid. Not observed deployment proof.
2. **queue_representation:** unknown broker is generic Queue100; waiting/reserved
   and in-flight are separate. No Kafka/partition/commit/redelivery guarantee.
3. **publish_ack_boundary:** awaited publish is modeled as Fixed1ms acknowledgement;
   actual Promise semantics are absent. Successful HTTP stays3ms.
4. **http_root_boundary:** retain acknowledgement-based HTTP and asynchronous Root
   E2E with the original description conflict visible. HTTP success alone does not
   mean notification completed.
5. **synthetic_configuration:** all times/replicas/concurrency/capacities/failure
   values are scenario inputs, not measured infrastructure. Failures are disabled
   at the Mail provider only in this model; no production prediction/SLA.
6. **held_slots:** API holds through acknowledgement; each Consumer holds through
   Mail (25ms per delivery); Mail has2 shared slots. Held slots are not CPU usage.
7. **arrivals:** Constant200/s starts at5ms and excludes1000ms, so199 offers.
8. **bounded_admission:** finite FIFO/reject-new, pre-ack reservations count in
   waiting capacity, Consumer waiting0. Revised load fills Queue100; rejected
   publish is not a failed accepted copy and no retry/recovery is invented.
9. **no_extra_overhead:** only Fixed2/1/5/20ms delays; no unmeasured network/startup,
   CPU/RAM contention, timeout or retry behavior.
10. **finite_run:** same3000ms maximum cutoff and safety limits; empty work finishes
    earlier. Unfinished is distinct from failure; display sampling does not alter
    authoritative calculation.

Outside calculation fields, modelVersion/title/provenance change; all accepted
flags/review fields are reset. Arrival/bounded-admission/run impact text is updated
for this changed scenario. No v1 or M8 approval is reused.

## Calculation and independent checks

| Metric | Approved Task07 v1 | Draft v2 |
| --- | ---: | ---: |
| Offered |99 |199 |
| HTTP succeeded / failed / unfinished |99 /0 /0 |180 /19 /0 |
| Root E2E succeeded / failed / unfinished |99 /0 /0 |180 /19 /0 |
| Successful HTTP p50 / p95 |3 /3ms |3 /3ms |
| Failed HTTP p50 / p95 |N/A |2 /2ms |
| Successful Root E2E p50 / p95 |763 /1438ms |688 /1273ms |
| Queue maximum backlog / capacity |59 /100 |100 /100 |
| Rejected publishes |0 |19 |
| Accepted / completed / failed copies |99 /99 /0 |180 /180 /0 |
| At1000ms backlog / in-flight |59 /1 |100 /2 |
| Final backlog / in-flight |0 /0 |0 /0 |
| Final active / waiting at compute components |0 /0 |0 /0 |
| Last completion |2488ms |2263ms |

19 rejected publishes are the same19 HTTP and Root E2E failures, not additional
copies or three disjoint sets of failures. All180 accepted copies finish. At the
1000ms arrival horizon only78 E2E successes are complete; remaining accepted work
drains. Final unfinished0 is a final result, not a statement about every moment.

Installed-Skill schema validation passes with expected draft/unaccepted warnings.
Node24/26 new-draft execution each produces10706 canonical bytes, SHA-256
`4b5e42ab628366d81bdc10d4383763382f76601f6d520af1718efa40a2743ba3`.
All6 calculation sections/full results/calculation hash exactly equal historical
M8 repository v2. The source/provenance and new draft-review bytes are different.

[Independent Queue oracle](repository-v2.independent-check.json), imported without
its historical main writer, agrees on counts, latency percentiles, endpoint,
119700000 count-us backlog area and4500000 count-us in-flight area. Separate
conservation and held-time checks confirm180 completed accepted copies,19 rejected
roots and zero final work; API held area578000us, Consumer4500000us, Mail3600000us.

## Preservation and next approval

V1 pair SHA before/after drafting is identical in the draft-check record. Natural
pair,6 M8 files and old210/658 records are unchanged in the separate preservation
audit. No v0002 directory or final v2 HTML exists.

Only actual user acceptance of this exact v2 model, all10 assumptions, results,
hash and proposed output pair permits setting fresh approved metadata and
publication. V1 approval and the request to compare200/s·2 replicas are not that
consent. Publication/browser verification of v2 remains NOT RUN.

No remote push, Git tag, deployment, public Release or public Skill publication.
