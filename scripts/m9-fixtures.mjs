import { readFile, mkdir, writeFile } from 'node:fs/promises';
export async function fixtures(directory) {
  const read = async name => JSON.parse(await readFile(`fixtures/valid/${name}.json`, 'utf8'));
  const cases = {};
  for (const name of ['prompt-v1', 'repository-v1', 'repository-v2']) cases[name] = JSON.parse(await readFile(`docs/verification/host-approved/${name}.architecture.json`, 'utf8'));
  cases.reference = await read('reference-20-nodes');
  const backlog = await read('async-fixed');
  backlog.simulation.durationMs = 1000; backlog.simulation.drainMs = 0;
  backlog.workloads[0].traffic = { kind: 'constant', rps: 100000 };
  Object.assign(backlog.components.find(c => c.id === 'api').config, { replicas: 128, concurrency: 32, queueCapacity: 0, processing: { kind: 'fixed', valueMs: 0.001 } });
  Object.assign(backlog.components.find(c => c.id === 'worker').config, { replicas: 1, concurrency: 1, processing: { kind: 'fixed', valueMs: 3600000 } });
  backlog.flows.find(f => f.entryComponentId === 'worker').steps = [];
  backlog.components.find(c => c.kind === 'queue').config.capacity = 100000;
  cases.backlog = backlog;
  const dense = globalThis.structuredClone(cases.reference); dense.title = '200 nodes and 500 sequential access edges';
  dense.components = []; dense.flows = []; dense.workloads = []; dense.simulation.durationMs = 100;
  for (let i = 0; i < 100; i++) {
    dense.components.push({ ...globalThis.structuredClone(cases.reference.components[0]), id: `api_${i}` }, { ...globalThis.structuredClone(cases.reference.components[1]), id: `db_${i}` });
    dense.flows.push({ id: `flow_${i}`, entryComponentId: `api_${i}`, steps: Array.from({ length: 5 }, (_, j) => ({ id: `access_${i}_${j}`, kind: 'access', targetId: `db_${(i + j) % 100}` })) });
    if (i < 20) dense.workloads.push({ id: `load_${i}`, entryId: `api_${i}`, traffic: { kind: 'constant', rps: 1000.05 } });
  }
  cases.dense = dense;
  const pressure = globalThis.structuredClone(dense); pressure.title = 'Byte, root and per-root event budget pressure';
  pressure.simulation.durationMs = 30000; pressure.simulation.sampleIntervalMs = 100;
  for (const flow of pressure.flows) flow.steps = Array.from({ length: 16 }, (_, j) => ({ id: `access_${flow.id}_${j}`, kind: 'access', targetId: `db_${j}` }));
  for (const workload of pressure.workloads) workload.traffic.rps = 50;
  cases['budget-pressure'] = pressure;
  const wire = globalThis.structuredClone(cases.reference); wire.title = 'Long identifiers, 200 nodes and 2100 edges for wire-budget pressure';
  wire.simulation.durationMs = 1000; wire.simulation.sampleIntervalMs = 100; wire.components = []; wire.flows = [];
  const id = (prefix, index) => `${prefix}_${index}_`.padEnd(64, 'x');
  for (let i = 0; i < 99; i++) wire.components.push({ ...globalThis.structuredClone(cases.reference.components[1]), id: id('db', i) });
  for (let i = 0; i < 100; i++) {
    wire.components.push({ ...globalThis.structuredClone(cases.reference.components[0]), id: id('api', i) });
    wire.flows.push({ id: id('flow', i), entryComponentId: id('api', i), steps: Array.from({ length: 20 }, (_, j) => ({ id: id(`access_${i}`, j), kind: 'access', targetId: id('db', (i + j) % 99) })) });
  }
  wire.components.push({ id: id('balancer', 0), kind: 'load-balancer', label: 'Entry balancer', config: { targetFlowIds: wire.flows.map(f => f.id), routingLatency: { kind: 'fixed', valueMs: 0 } } });
  wire.workloads = [{ id: id('load', 0), entryId: id('balancer', 0), traffic: { kind: 'constant', rps: 100 } }];
  cases['wire-pressure'] = wire;
  const late = await read('async-fixed'); late.title = '30 seconds with late overflow spike'; late.simulation.durationMs = 30000; late.simulation.drainMs = 2000; late.simulation.sampleIntervalMs = 100;
  late.workloads[0].traffic = { kind: 'spike', baseRps: 80, peakRps: 2000, startMs: 27000, endMs: 29900 };
  late.components.find(c => c.kind === 'queue').config.capacity = 8;
  cases['late-spike'] = late;
  for (const [name, partitions, consumers, hot] of [['kafka-p-less', 2, 4, false], ['kafka-p-equal', 4, 4, false], ['kafka-p-more', 8, 2, false], ['kafka-hot', 4, 4, true]]) {
    const model = await read('async-fixed'); model.simulation.durationMs = 3000; model.simulation.drainMs = 2000; model.simulation.sampleIntervalMs = 100;
    const broker = model.components.find(c => c.kind === 'queue'); broker.kind = 'event-stream'; broker.config = { preset: 'kafka-simplified', partitions: hot ? 1 : partitions, capacityPerPartition: 8, partitioning: hot ? 'key-hash' : 'round-robin', publishLatency: { kind: 'fixed', valueMs: 1 } };
    model.components.find(c => c.id === 'worker').config.replicas = consumers;
    model.subscriptions[0].groupId = 'group'; model.workloads[0].traffic = { kind: 'constant', rps: 1000 };
    cases[name] = model;
  }
  await mkdir(directory, { recursive: true });
  for (const [name, model] of Object.entries(cases)) await writeFile(`${directory}/${name}.json`, JSON.stringify(model, null, 2) + '\n');
  return cases;
}
