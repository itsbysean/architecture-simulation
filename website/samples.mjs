// Model bytes and approval records are immutable. These paths are build inputs only.
export const samples = [
  { slug: 'synchronous-api', source: 'prompt/v0001', title: 'Synchronous API',
    architecture: 'HTTP API → Processor → Database', traffic: 80, replicas: null,
    offered: 79, succeeded: 79, failed: 0, httpP95: 10, e2eP95: 10, backlog: 0,
    description: 'Follow one synchronous request through three processing stages.',
    input: 'Model an HTTP API, a processor and a database. Call each stage synchronously. Use fixed 2/3/5ms processing, one slot and waiting capacity100 each, constant80 requests/s,1000ms of arrivals and1000ms drain. Seed42; sample every100ms. Show assumptions and outputs for approval.',
    config: 'Fixed2/3/5ms; one processing slot and waiting capacity100 per component.1000ms arrivals +1000ms drain. Seed42.',
    observation: 'HTTP and Root E2E both finish after all three stages. Successful p95 is10ms; all79 offered requests complete. The first constant-rate arrival occurs after one interval, so80/s over this open-ended arrival window offers79 requests.' },
  { slug: 'notification-baseline', source: 'repository/v0001', title: 'Asynchronous Notification — Baseline',
    architecture: 'Order API → orders.created Queue → Notification consumer → Mail provider', traffic: 100, replicas: 1,
    offered: 99, succeeded: 99, failed: 0, httpP95: 3, e2eP95: 1438, backlog: 59,
    description: 'Separate the HTTP acknowledgement from completion of asynchronous work.',
    input: 'Read only the selected synthetic API and worker repositories. Combine their orders.created publish/consume facts with traffic100/s and one consumer replica. Propose a shared generic Queue and acknowledgement-based HTTP boundary as explicit assumptions. Review the full model before publication.',
    config: 'API2ms,1×1 slot; Queue capacity100, ack1ms; consumer5ms,1×1 slot, local waiting0; Mail20ms,2 shared slots, waiting100, failure probability0. API waiting100.1000ms arrivals +2000ms drain; sample100ms; seed42.',
    observation: 'HTTP completes after API processing and Queue acknowledgement. Root E2E also waits for notification and Mail work. All99 requests finish. The maximum waiting backlog is59; successful Root E2E p95 is1438ms.' },
  { slug: 'notification-increased', source: 'repository/v0002', title: 'Asynchronous Notification — Increased Traffic',
    architecture: 'Order API → orders.created Queue → Notification consumer → Mail provider', traffic: 200, replicas: 2,
    offered: 199, succeeded: 180, failed: 19, httpP95: 3, e2eP95: 1273, backlog: 100,
    description: 'See a bounded Queue reach capacity and reject new publishes.',
    input: 'Revise the approved baseline: change only traffic100→200 requests/s and consumer replicas1→2. Preserve all other calculation settings. Show the changed paths, assumptions, results and new version output for separate approval.',
    config: 'Same baseline settings, except traffic200/s and consumer replicas2. Queue waiting capacity100. Reject-new admission. Consumer waiting stays at the broker.1000ms arrivals +2000ms drain; seed42.',
    observation: '19 requests fail at Queue admission; they are not Mail-provider failures.180 message copies are accepted and completed; failed copies0. Final waiting/in-flight are0/0 after drain. The lower successful p95 is conditional on success and does not prove overall performance improvement; traffic and replica count both changed.' }
];
