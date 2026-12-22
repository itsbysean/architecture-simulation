# Assumptions and uncertainty

Use `{id,text,impact,accepted}` for each important unknown or deliberate simplification. Keep accepted false until the user accepts it, including assumptions based on authorized recommended defaults when they are still awaiting model review.

Record timing units and whether a value is supplied, measured, estimated, or assumed. Do not infer replicas from deployment templates, performance from method names, or cache hit ratio from cache presence. Explain how the assumption affects latency, throughput, backlog, or rejection.

Claims point to exact RFC 6901 JSON Pointers and source IDs. Observed claims need a source. Explain important runtime numbers through claims or assumptions. Never label assumed performance observed just because code contains a timeout or a pool limit.

For each scheduled job, record the trigger values and the overlap behavior, with their source or as assumptions. Also record the matching simplification: `single` assumes perfect coordination with no lock time and no lock failure; `per-instance` assumes that all replicas trigger at the same simulated time, which can overstate contention.

Use plausible bounded values only when the user authorizes them. They are illustrative parameters, not predictions. Publication requires all assumptions accepted and a matching approved calculation hash. Any numerical or topology experiment clears approval before a new publication.
