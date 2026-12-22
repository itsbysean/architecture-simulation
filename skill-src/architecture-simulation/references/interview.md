# Adaptive interview

Ask only for missing decisions that affect this model. Each question includes the JSON path and its effect. Ask one to three questions together, then use the answer before continuing dependent work. Do not ask about every catalog field by rote.

| Missing or conflicting fact | Question and effect |
| --- | --- |
| Goal or entry | Which HTTP flow or scheduled job, and which bottleneck, should be compared? This sets `/workloads`, `/schedules`, and handler paths. A job-only model uses `workloads: []`; do not ask it for an HTTP entry. |
| Unknown timings | What are the mean and variation in milliseconds, or may explicit assumed values be used? This sets `/components/<index>/config/processing` and latency/occupancy. |
| HTTP boundary | Does HTTP finish after broker acceptance or after consumption? This changes `/flows/<index>/steps` and the HTTP/E2E boundary. Consumption after response uses a subscription. |
| Deployment | What replicas, shared concurrency, and finite waiting capacity should be modeled? This sets the component config and overload behavior. |
| Messaging | Is the delivery Queue, Pub/Sub, or partitioned Event Stream? This sets component kind, subscriptions, ownership, and capacity multipliers. |
| Unproven repository link | Does this call/topic connect the two selected repositories? This changes steps/subscriptions; remove the link if not confirmed. |
| Source/user conflict | Show both claims and source lines. Which model behavior should be used? Record the resolution and affected path. |
| Scheduled job trigger | Does the job start every fixed interval, or a fixed delay after the last run ends? What are the interval or delay and the first start? This sets `/schedules/<index>/trigger`. |
| Scheduled job instances | When several instances run, does one instance run each trigger, or does each instance run it? This sets `/schedules/<index>/execution` and the load. |
| Scheduled job overlap | When a fixed-interval run is still active at the next trigger, is the new run skipped, kept waiting, or started in parallel? How many runs can wait? This sets `/schedules/<index>/overlap`. |
| Full queue | May new work be rejected when full? The MVP supports reject-new; retries, timeouts, and redelivery are unsupported. |

When the user authorizes recommended defaults, choose bounded values, mark them assumed, explain their effects in review, and continue. If essential semantics remain unresolved, keep a draft and ask. Do not mark incomplete interviews approved. A preview is useful for review but cannot substitute for acceptance.

## Scheduled jobs

Frameworks have different defaults for overlap and for multiple instances. A scheduler annotation or a cron entry in code does not prove the deployed behavior. Show what the source states, then ask for each missing value. A cron expression or a calendar rule is unsupported; ask whether a fixed interval is an acceptable approximation and record it as an assumption. An interval longer than durationMs runs at most once.

## Developer-facing terms

Ask how many requests each server handles at once, how many messages each consumer processes in parallel and how many queries the database can run concurrently. State whether a limit applies to each instance or to the whole resource. Avoid asking for slots. Database query concurrency does not establish connection pool size. Describe traffic as requests per second and give durations in clear units. Keep the random seed and recording interval in advanced settings. Include their values in model review, using only authorized defaults.
