# Adaptive interview

Ask only for missing decisions that affect this model. Each question includes the JSON path and its effect. Ask one to three questions together, then use the answer before continuing dependent work. Do not ask about every catalog field by rote.

| Missing or conflicting fact | Question and effect |
| --- | --- |
| Goal or HTTP entry | Which HTTP flow and bottleneck should be compared? This sets `/workloads` and handler paths. |
| Unknown timings | What are the mean and variation in milliseconds, or may explicit assumed values be used? This sets `/components/<index>/config/processing` and latency/occupancy. |
| HTTP boundary | Does HTTP finish after broker acceptance or after consumption? This changes `/flows/<index>/steps` and the HTTP/E2E boundary. Consumption after response uses a subscription. |
| Deployment | What replicas, shared concurrency, and finite waiting capacity should be modeled? This sets the component config and overload behavior. |
| Messaging | Is the delivery Queue, Pub/Sub, or partitioned Event Stream? This sets component kind, subscriptions, ownership, and capacity multipliers. |
| Unproven repository link | Does this call/topic connect the two selected repositories? This changes steps/subscriptions; remove the link if not confirmed. |
| Source/user conflict | Show both claims and source lines. Which model behavior should be used? Record the resolution and affected path. |
| Full queue | May new work be rejected when full? The MVP supports reject-new; retries, timeouts, and redelivery are unsupported. |

When the user authorizes recommended defaults, choose bounded values, mark them assumed, explain their effects in review, and continue. If essential semantics remain unresolved, keep a draft and ask. Do not mark incomplete interviews approved. A preview is useful for review but cannot substitute for acceptance.

## Developer-facing terms

Ask how many requests each server handles at once, how many messages each consumer processes in parallel and how many queries the database can run concurrently. State whether a limit applies to each instance or to the whole resource. Avoid asking for slots. Database query concurrency does not establish connection pool size. Describe traffic as requests per second and give durations in clear units. Keep the random seed and recording interval in advanced settings. Include their values in model review, using only authorized defaults.
