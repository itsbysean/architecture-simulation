import assert from 'node:assert/strict';
import { readFile, writeFile, lstat, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const root = resolve('.'), base = join(root, 'artifacts/m9-task07');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const scope = { repo_api: 'fixtures/host/api', repo_worker: 'fixtures/host/worker' };
const coverageBefore = JSON.parse(await readFile(join(base, 'session/source-coverage.json'), 'utf8'));
const files = [];
for (const prior of coverageBefore.files) {
  const directory = join(root, scope[prior.repoAlias]), path = join(directory, prior.path);
  assert.ok((await lstat(directory)).isDirectory() && !(await lstat(directory)).isSymbolicLink());
  const type = await lstat(path); assert.ok(type.isFile() && !type.isSymbolicLink());
  const bytes = await readFile(path), contentHash = sha(bytes); assert.equal(contentHash, prior.contentHash);
  files.push({ ...prior, contentHash, lineCount: bytes.toString('utf8').trimEnd().split('\n').length });
}
const coverage = { observedAtUtc: new Date().toISOString(), host: 'Current Codex Main using retained external installed Skill', scope: ['repo_api', 'repo_worker'], files, gaps: coverageBefore.gaps, security: coverageBefore.security, method: 'Read-only regular-file content/hash confirmation on the two explicitly selected roots; revision=null because these synthetic roots are not independently versioned repositories. No script/dependency execution, sibling/secret read or upload.' };
await writeFile(join(base, 'session/repository-source-coverage-2026-11-16.json'), JSON.stringify(coverage, null, 2) + '\n', { flag: 'wx' });
const userRecord = await readFile(join(base, 'session/repository-scenario-input.md'));
const hashFor = (alias, path) => files.find(file => file.repoAlias === alias && file.path === path).contentHash;

// Reconstruct from this session's source facts and current user configuration.
// Read the old M8 model only afterwards, to compare the six calculation sections.
const model = {
  schemaVersion: '1.0.0', modelId: 'repository_acceptance', modelVersion: 1,
  title: 'Task07 Order notification: HTTP acknowledgement and asynchronous completion',
  engine: { version: '1.0.0', mathVersion: '1.0.0' },
  sources: [
    { id: 'api_publish_source', kind: 'repository', repoAlias: 'repo_api', path: 'routes.ts', startLine: 2, endLine: 4, revision: null, contentHash: hashFor('repo_api', 'routes.ts') },
    { id: 'notification_source', kind: 'repository', repoAlias: 'repo_worker', path: 'consumer.ts', startLine: 3, endLine: 6, revision: null, contentHash: hashFor('repo_worker', 'consumer.ts') },
    { id: 'original_http_description', kind: 'prompt', statement: 'Original M8 two-repository scenario reused with Task07 permission: HTTP was described as waiting until notification finishes. Source only awaits broker.publish before returning an object with status202; the implementation of that Promise and an actual HTTP route are absent. This conflict is retained rather than treated as proof of either deployment boundary.' },
    { id: 'task07_scenario_selection', kind: 'user-statement', statement: 'Actual current-user Task07 scenario selection, observed2026-11-16T06:29:03Z. Baseline Constant100 requests/s, Consumer replicas1. Draft configuration: API Fixed2ms/replicas1/concurrency1/waiting100; Queue capacity100/Fixed acknowledgement1ms; Consumer Fixed5ms/concurrency1/waiting0; Mail Fixed20ms/concurrency2/waiting100/failureProbability0. Duration1000ms, drain2000ms, sample100ms, seed42, maxEvents5000000/maxActiveRoots200000/maxMessages500000; finite FIFO/reject-new; Consumer waiting in broker. Select shared broker, generic Queue, publish completion at acknowledgement, HTTP after acknowledgement and notification only in Root E2E as explicit draft assumptions. Preserve M8 calculation IDs/labels for comparison. Planned future revision changes only traffic100→200 and Consumer replicas1→2 after v1 publication/verification and separate revision review. This statement supplies scenario values only; it grants no model/publication approval and no v2 approval.' },
  ],
  claims: [
    { id: 'claim_api_publish', path: '/flows/0/steps/0/kind', classification: 'observed', sourceIds: ['api_publish_source'], note: 'createOrder awaits broker.publish with orders.created and then returns status202. HTTP route registration, broker adapter and Promise completion semantics are not shown.' },
    { id: 'claim_consumer_mail', path: '/flows/1/steps/0/kind', classification: 'observed', sourceIds: ['notification_source'], note: 'The registered orders.created handler awaits mailer.send. The injected mailer protocol, deployment and performance are not shown.' },
    { id: 'claim_shared_subscription', path: '/subscriptions/0', classification: 'assumed', sourceIds: ['api_publish_source', 'notification_source', 'task07_scenario_selection'], note: 'Matching channel names are observed. One shared deployed broker and their cross-repository delivery are selected assumptions, not observed deployment facts.' },
    { id: 'claim_queue_kind', path: '/components/1/kind', classification: 'assumed', sourceIds: ['task07_scenario_selection'], note: 'Represent the unknown broker as generic Queue for this synthetic scenario. No Kafka product or deployment guarantee is inferred.' },
    ...['/components/0/config', '/components/1/config', '/components/2/config', '/components/3/config', '/workloads/0/traffic', '/simulation'].map((path, i) => ({ id: `claim_current_configuration_${i}`, path, classification: 'user-provided', sourceIds: ['task07_scenario_selection'], note: 'Explicit current Task07 user-selected simulation configuration. These values are not measurements or confirmed production deployment settings; selection is not final model approval.' })),
    { id: 'claim_http_boundary', path: '/flows/0', classification: 'assumed', sourceIds: ['api_publish_source', 'original_http_description', 'task07_scenario_selection'], note: 'Original description waits for notification, whereas source only awaits publish with unspecified Promise semantics. Current user selects the acknowledgement interpretation for this draft; notification completion belongs to Root E2E. No automatic source-conflict resolution or previous approval reuse.' },
  ],
  assumptions: [
    { id: 'shared_broker', text: 'Assume the two selected repositories use the same logical deployed broker for orders.created; matching names alone do not prove this.', impact: 'This enables the cross-repository subscription. If false, the API and notification consumer cannot be connected by this model.', accepted: false },
    { id: 'queue_representation', text: 'Represent the unknown broker as a generic Queue with capacity100 for waiting/reserved copies, separate from consumer in-flight copies.', impact: 'No Kafka/partition/group/replication/commit/redelivery guarantee is claimed. In-flight work does not consume this waiting capacity.', accepted: false },
    { id: 'publish_ack_boundary', text: 'Interpret the awaited publish Promise as completing after broker acknowledgement, with Fixed1ms acknowledgement latency.', impact: 'Source does not implement that Promise boundary. Successful API requests finish after Fixed2ms local work plus1ms acknowledgement.', accepted: false },
    { id: 'http_root_boundary', text: 'Resolve the original notification-wait description using the current user-selected draft boundary: HTTP ends after acknowledgement; Root E2E also waits for accepted asynchronous notification and mail work.', impact: 'HTTP excludes broker wait and consumer/mail processing. A successful HTTP outcome is not a promise of completed asynchronous work. The original description/code interpretation difference stays visible.', accepted: false },
    { id: 'synthetic_configuration', text: 'Treat all selected processing times, replicas, concurrency, waiting capacities and failureProbability0 as synthetic simulation configuration, not measured runtime or verified deployment facts.', impact: 'The results are not production benchmarks, throughput guarantees or SLAs. Provider failures are disabled only in this scenario.', accepted: false },
    { id: 'held_slots', text: 'Hold the API slot through publish acknowledgement and the consumer slot through its synchronous mail call. Mail provider is one shared resource with2 slots.', impact: 'API occupancy includes2+1ms; each Consumer delivery occupies5+20ms. Downstream-held slots are not CPU utilization.', accepted: false },
    { id: 'arrivals', text: 'Use evenly spaced Constant100/s arrivals with no t=0 arrival and exclude arrivals at or beyond the1000ms horizon.', impact: 'Actual offered count is99, not the integrated intensity100. No unprovided burst or stochastic arrival shape is added.', accepted: false },
    { id: 'bounded_admission', text: 'Use finite FIFO waiting and reject-new admission; broker reservations count while awaiting acknowledgement. Consumer waiting capacity is0 because waiting remains in the broker.', impact: 'Full waiting capacity rejects new admission; accepted message work and in-flight accounting stay separate. No retry or recovery is invented. This v1 never reaches its100-copy Queue limit.', accepted: false },
    { id: 'no_extra_overhead', text: 'Use only Fixed2ms API,1ms broker acknowledgement,5ms Consumer and20ms Mail delays, with no additional network/startup/serialization or CPU/RAM contention overhead, timeout or retry.', impact: 'Illustrative latency excludes unmeasured overhead; failureProbability0 does not establish real provider reliability.', accepted: false },
    { id: 'finite_run', text: 'Use seed42, arrival duration1000ms, drain2000ms, samples100ms and safety budgets5000000 events/200000 active roots/500000 messages; finish early if work becomes empty.', impact: 'Maximum cutoff is3000ms but this v1 empties at2488ms. A cutoff may leave unfinished work, distinct from failure. Display sampling does not change authoritative counters.', accepted: false },
  ],
  limitations: [
    'Only the explicitly selected owned synthetic repo_api and repo_worker roots were read; sibling paths, secrets and target execution are excluded. No real HTTP route, deployed broker adapter or cross-repository connection is proven.',
    'Original natural-language HTTP completion waits for notification. Current Task07 user selects acknowledgement-based HTTP and asynchronous Root E2E as a draft interpretation; the code does not define publish Promise completion semantics.',
    'Kafka usage, real broker deployment, measured performance, CPU scheduling, retries, timeouts, redelivery and provider internals are not established or modeled.',
    'Scenario input is not model approval. Every assumption is unaccepted, approvedAt and approvedModelHash are null, and no final Task07 repository publication is authorized.',
    'The future200/s and Consumer2 comparison is a plan only. It is not applied to this v1 and grants no revision approval.',
  ],
  review: { status: 'draft', approvedModelHash: null, approvedAt: null },
  simulation: { seed: 42, durationMs: 1000, drainMs: 2000, sampleIntervalMs: 100, budgets: { maxEvents: 5000000, maxActiveRoots: 200000, maxMessages: 500000 } },
  components: [
    { id: 'order_api', kind: 'http-service', label: 'Order API', config: { replicas: 1, concurrency: 1, queueCapacity: 100, processing: { kind: 'fixed', valueMs: 2 } } },
    { id: 'order_queue', kind: 'queue', label: 'orders.created', config: { capacity: 100, publishLatency: { kind: 'fixed', valueMs: 1 } } },
    { id: 'notification', kind: 'message-consumer', label: 'Notification consumer', config: { replicas: 1, concurrency: 1, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 5 } } },
    { id: 'mail_provider', kind: 'external-service', label: 'Mail provider', config: { concurrency: 2, queueCapacity: 100, processing: { kind: 'fixed', valueMs: 20 }, failureProbability: 0 } },
  ],
  flows: [
    { id: 'order_handler', entryComponentId: 'order_api', steps: [{ id: 'publish_order', kind: 'publish', targetId: 'order_queue' }] },
    { id: 'notification_handler', entryComponentId: 'notification', steps: [{ id: 'send_mail', kind: 'call', targetId: 'mail_provider' }] },
  ],
  subscriptions: [{ id: 'order_subscription', brokerId: 'order_queue', consumerId: 'notification', flowId: 'notification_handler', groupId: null }],
  workloads: [{ id: 'incoming_orders', entryId: 'order_api', traffic: { kind: 'constant', rps: 100 } }],
};
const previous = JSON.parse(await readFile(join(root, 'docs/verification/host-approved/repository-v1.architecture.json'), 'utf8'));
const sections = ['engine', 'simulation', 'components', 'flows', 'subscriptions', 'workloads'];
for (const section of sections) assert.deepEqual(model[section], previous[section]);
assert.ok(model.assumptions.every(item => item.accepted === false));
assert.deepEqual(await readdir(join(base, 'published')), ['prompt']);
const input = join(base, 'drafts/repository-v1.architecture.json');
const inputBytes = JSON.stringify(model, null, 2) + '\n';
await writeFile(input, inputBytes, { flag: 'wx' });
const install = JSON.parse(await readFile(join(base, 'packaging/installation.json'), 'utf8'));
assert.equal(sha(await readFile(install.executable)), 'f5bf4a667fe25e82ac33619e9c5d43b2fbebbf8690914f8ee8c7d395b2ee8066');
const guard = join(install.externalRoot, 'network-denied.mjs');
const calls = [], run = (node, args) => {
  assert.ok(['validate', 'run'].includes(args[0]), 'Preparation cannot publish or build final HTML.');
  const argv = ['--import', guard, install.executable, ...args];
  const result = spawnSync(node, argv, { cwd: install.externalRoot, env: { ...process.env, NODE_PATH: '' }, encoding: 'utf8', timeout: 30000 });
  calls.push({ node, argv, exitCode: result.status, stdout: result.stdout, stderr: result.stderr });
  assert.equal(result.status, 0, result.stderr || result.stdout); return result;
};
const validation = JSON.parse(run(process.execPath, ['validate', '--input', input, '--json']).stdout);
assert.equal(validation.data.modelHash, 'ee86740b1f4887499e95d1279299b90ad86bbd18a88f45bdeaa9e5d78c5d09d6');
await writeFile(join(base, 'reviews/repository-v1.validation.json'), JSON.stringify(validation, null, 2) + '\n', { flag: 'wx' });
const priorCanonical = await readFile(join(base, 'regression/repository-v1.node24.0.results.json'));
const canonical = [];
for (const [label, node] of [['node24', process.execPath], ['node26', '/tmp/node-v26.13.0-darwin-arm64/bin/node']]) {
  const output = join(base, `reviews/repository-v1.${label}.results.json`);
  run(node, ['run', '--input', input, '--output', output]);
  const bytes = await readFile(output); assert.ok(bytes.equals(priorCanonical));
  canonical.push({ node: label, sha256: sha(bytes), bytes: bytes.length, entireCanonicalEqualsM8: true });
}
const evidence = { observedInputUtc: '2026-11-16T06:29:03Z', currentUserInput: 'session/repository-scenario-input.md', currentUserInputSha256: sha(userRecord), scope: 'Actual single current-host repository+combined-input draft, not publication approval.', draft: 'drafts/repository-v1.architecture.json', draftJsonSha256: sha(inputBytes), modelHash: validation.data.modelHash, calculationSectionsEqualM8: sections, allAssumptionsUnaccepted: true, approvalMetadata: model.review, plannedPublicationRoot: join(base, 'published/repository'), exactProposedPair: ['v0001/architecture.json', 'v0001/simulation.html'], canonical, calls, v2Status: 'Plan recorded only; no v2 draft, approval or publication.', repositoryPublicationAbsent: true, pass: true };
await writeFile(join(base, 'reviews/repository-v1.draft-checks.json'), JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ pass: true, draftJsonSha256: evidence.draftJsonSha256, modelHash: evidence.modelHash, canonical, assumptions: model.assumptions.length, published: false }));
