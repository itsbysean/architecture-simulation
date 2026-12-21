import { paperModel } from '../packages/viewer/src/paper-models.mjs';

const pieces = [
  ['HTTP Service', 'http-service', 'Slots', '0 / 3', '2 / 3', '3 / 3'],
  ['Processor', 'processor', 'Workers', '0 / 4', '2 / 4', '4 / 4'],
  ['Message Consumer', 'message-consumer', 'In flight', 0, 2, 6],
  ['Load Balancer', 'load-balancer', 'Requests/s', 0, 80, 200],
  ['Database', 'db', 'Connections', '0 / 3', '2 / 3', '3 / 3'],
  ['NoSQL', 'nosql', 'Reads/s', 0, 64, 180],
  ['Cache', 'cache', 'Lookups/s', 0, 120, 300],
  ['Object Storage', 'object-storage', 'Uploads', 0, 3, 12],
  ['Queue', 'queue', 'Waiting', '0 / 5', '3 / 5', '5 / 5'],
  ['Event Stream', 'event-stream', 'Backlog', 0, 18, 240],
  ['Topic (Pub/Sub)', 'pubsub', 'Pending copies', 0, 5, 120],
  ['External Service', 'external-service', 'Calls/s', 0, 16, 96]
];

function piece([name, kind, metric, idle, active, busy]) {
  return `<figure>
    ${paperModel(kind)}
    <figcaption><strong>${name}</strong>
      <span>${metric} <b class="idle">${idle}</b><b class="active">${active}</b><b class="busy">${busy}</b></span>
    </figcaption>
  </figure>`;
}

export const componentStudy = {
  file: 'components.html', label: 'Components', title: 'Paper components — Architecture Simulation',
  description: 'Compare twelve paper component designs in three example states.',
  body: `<section class="paper-study">
    <header>
      <div><h1 id="main-title" tabindex="-1">Paper components</h1>
      <p>Studio shape guide · Example values. Red flags mark full capacity or waiting work.</p></div>
      <fieldset><legend>Example load</legend>
        <label><input type="radio" name="load" value="idle">Idle</label>
        <label><input type="radio" name="load" value="active" checked>Active</label>
        <label><input type="radio" name="load" value="busy">Congested</label>
      </fieldset>
      <label class="pause"><input type="checkbox"> Pause motion</label>
    </header>
    <div class="paper-sheet">${pieces.map(piece).join('')}</div>
  </section>`
};
