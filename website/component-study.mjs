// SVG pieces are drawn on a shared 200 × 140 sheet. No runtime scripts or model data.
const repeat = (count, draw) => Array.from({length: count}, (_, i) => draw(i)).join('');
const paper = '#fffae9', ink = '#214842', violet = '#b8a4ed', mint = '#a4d4c5';
const path = (d, fill, cls = '') => `<path d="${d}" fill="${fill}" class="${cls}"/>`;
const line = (d, stroke = ink, width = 4) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
const disc = (x, y, r, fill, cls = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" class="${cls}"/>`;
const rect = (x,y,w,h,r,fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const layer = (transform, body, cls = '') => `<g transform="${transform}" class="${cls}">${body}</g>`;
const letter = (x,y,angle=0) => layer(`translate(${x} ${y}) rotate(${angle})`,
  rect(-25,-16,50,33,3,'#ce7b53') + rect(-25,-18,50,32,3,'#ffb789') +
  path('M-24 13L0-5L24 13Z','#ffd4a9') + path('M-24-17L0 3L24-17Z',paper,'lift'));
const flag = layer('translate(146 7)', line('M0 46V0','#7c402e',3) +
  path('M0 0H35L28 12L35 24H0Z','#ce3e46') + line('M14 6v7',paper,3) + disc(14,18,1.7,paper),'warning lift');

const server = path('M40 40L62 16H145L162 40Z','#ded2ff') +
  repeat(3,i => layer(`translate(0 ${i*31})`,
    rect(39,36,122,30,6,'#746093') + rect(39,33,122,29,6,violet) +
    line('M44 34H156','#eee8ff',2) + rect(49,39,102,17,5,'#393655') +
    disc(60,47.5,4,'#736781') + disc(60,47.5,4,'#ffe387',i===2?'extra':'working blink') +
    disc(73,47.5,3,'#ef91ac') + line('M103 47h38','#ebe6f8',4)));
const gear = layer('translate(100 70)', `<g class="turn">${repeat(8,i =>
  layer(`rotate(${i*45})`,rect(-6,-35,12,18,2,paper)))}${disc(0,0,28,paper)}${disc(0,0,15,'#654c8c')}${disc(0,0,8,'#dfcff8')}</g>`,'lift');
const processor = path('M70 19H130L162 73L130 128H70L38 73Z','#6b588e') +
  path('M70 13H130L162 67L130 122H70L38 67Z','#cabaf4') +
  path('M75 23H125L151 67L125 112H75L49 67Z','#937bc1') +
  line('M40 65L71 14H129','#f2eaff',2) + gear;
const consumer = path('M42 57L100 20L158 57L139 126H61Z','#a7486f') +
  path('M42 51L100 14L158 51L139 120H61Z','#ff9bbf') +
  path('M56 56L100 28L144 56L132 107H68Z','#793b5d') +
  layer('translate(100 55)',`<g class="receive">${letter(0,0, -6)}</g>`) +
  path('M48 71L100 88L152 71L139 120H61Z','#ee79a4','lift') +
  line('M49 72L100 89L151 72','#ffd6e3',2) + line('M90 97l10 9 10-9',paper);
const database = repeat(3,i => layer(`translate(0 ${-i*29})`,
  path('M46 89V110C46 136 154 136 154 110V89Z','#417971') +
  path('M46 84V106C46 132 154 132 154 106V84Z',mint) +
  path('M124 98V123Q154 119 154 106V84Z','#73ac9e') +
  '<ellipse cx="100" cy="84" rx="54" ry="17" fill="#d5f0e0" stroke="#edf9e7" stroke-width="2"/>' +
  disc(65,105,3.6,ink) + disc(65,105,3.6,'#ffdf76',i===2?'extra':'working blink') +
  line('M76 109l7 1','#51877d',3)));
const cube = path('M42 40L100 13L158 40V101L100 130L42 101Z','#52816b') +
  path('M42 40L100 13L158 40L100 69Z','#d3f1cb') +
  path('M42 40L100 69V124L42 96Z','#a6d9b1') + path('M158 40L100 69V124L158 96Z','#73ab93') +
  line('M43 40L100 69L157 40M100 69V123','#f1ffe6',2) +
  repeat(3,i => layer(`translate(${56+i*11} ${40-i*5})`,line('M0 0l43 21','#517e65',4))) +
  layer('translate(57 61) skewY(26)',rect(0,0,28,29,3,paper)+line('M6 8h16M6 15h12M6 22h15','#5d957e',2),'lift') +
  repeat(3,i => line(`M114 ${79+i*10}l29-14`,'#35675c',4)) +
  path('M114 79l29-14v5l-29 14Z','#fff2aa','working blink');
const cache = path('M100 22L158 18L123 61L151 58L70 132L86 86L49 90Z','#376a6e') +
  path('M99 15L156 11L121 54L149 51L68 125L84 79L47 83Z','#96d6d2') +
  path('M99 15L116 41L47 83Z','#d2f2e6') + path('M116 41L121 54L156 11Z','#63acae') +
  path('M84 79L149 51L68 125Z','#58a7a4') + path('M84 79L109 81L68 125Z','#b1e3d7') +
  line('M100 17L153 13M51 81L83 77','#fffce9',2) +
  layer('translate(0 0)',line('M49 32l12 9M36 52l13 3M151 92l12 6M137 105l6 11','#e69a24',5),'working blink');

const queue = path('M30 52H170L183 110H17Z','#af7134') +
  path('M30 52H170L154 84H46Z','#8f592f') + path('M30 52L46 84L17 110Z','#ffe4a1') +
  path('M170 52L154 84L183 110Z','#edac4a') +
  repeat(5,i=>layer(`translate(${54+i*23} ${74-i*6})`,letter(0,0,-13+i*6),i>2?'extra':i?'working':'first-letter')) +
  path('M17 88H183L174 125H26Z','#ac7035') +
  path('M17 83H74L81 94H119L126 83H183L174 120H26Z','#ffcf64','lift') +
  line('M20 84H73L80 95H120L127 84H180','#fff1c1',2) + rect(79,103,42,7,3,'#8c5528');
const film = repeat(3,i => layer(`translate(0 ${i*36}) rotate(-5 100 35)`,
  rect(24,23,152,31,4,'#a15939') + rect(24,20,152,31,3,'#ffb084') +
  repeat(10,j=>rect(30+j*15,23,6,4,1,paper)+rect(30+j*15,44,6,4,1,paper)) +
  repeat(5,j=>rect(31+j*28,30,25,11,2,'#9d5537')) +
  layer('translate(31 30)',rect(0,0,25,11,2,'#fff4cd'),`working slide lane-${i}`)));
const fan = repeat(5,i => layer(`rotate(${(i-2)*32} 100 119)`,
  path('M100 119L72 38Q100 21 128 38Z',['#b4669a','#f598b6','#cd7198','#ffabc9','#ed85ab'][i],'lift') +
  path('M100 119V32L126 39Z','#ffffff42') +
  line('M100 110V45','#fff1dd',2) + disc(100,44,8,paper) + disc(100,44,4,'#91476a','working blink'))) +
  disc(100,115,14,'#713c59','lift') + disc(100,115,7,'#ffe09b');
const box = path('M44 50L100 28L156 50V109L100 130L44 109Z','#3e746e') +
  path('M44 50L27 28L80 10L100 28L120 10L173 28L156 50L100 71Z','#b2dcd6') +
  path('M44 50L100 28L156 50L100 71Z','#305954') +
  layer('translate(0 0)',path('M61 33H81L90 42H134V85H61Z','#ffc168','lift') +
    layer('rotate(9 113 59)',rect(85,22,50,60,3,paper)+line('M95 34H124M95 43H120M95 52H125','#729e99',3),'lift'),'bob') +
  path('M44 50L100 71V126L44 105Z','#95cfc6') + path('M100 71L156 50V105L100 126Z','#619e98') +
  path('M44 50L100 71L84 94L23 72Z','#c6eae1','lift') + path('M100 71L156 50L177 72L116 94Z','#a0d7ce','lift') +
  line('M44 51L100 72L156 51','#fbffeb',2);
const cloudShape = 'M53 106C6 106 7 49 50 48C58 2 124 4 132 45C180 33 201 106 146 106Z';
const cloud = layer('translate(0 9)',path(cloudShape,'#ad6956')) + layer('translate(0 5)',path(cloudShape,'#ec9b78')) +
  path(cloudShape,'#ffbf9c') + layer('translate(15 11) scale(.84)',path(cloudShape,'#ffdeb8'),'lift') +
  line('M77 81L119 44M88 44H119V74',ink,7) +
  layer('translate(0 0)',disc(78,81,6,'#f56486'),'working outbound');
const balance = path('M99 14L172 74L100 135L28 74Z','#9e752c') +
  path('M100 8L172 68L100 129L28 68Z','#edd59d') +
  path('M100 8L172 68H100Z','#ffe6a7') + path('M100 129V68H28Z','#dfb864') +
  line('M30 68L100 10L170 68','#fff6cd',2) +
  line('M100 105V75L76 52M100 75L124 52M76 66V52H90M110 52H124V66',ink,6) +
  disc(100,76,9,paper,'lift') + layer('translate(0 0)',disc(100,76,5,'#e05f44'),'working route');

const pieces = [
  ['HTTP Service', server, 'Slots', '0 / 3', '2 / 3', '3 / 3'],
  ['Processor', processor, 'Workers', '0 / 4', '2 / 4', '4 / 4'],
  ['Message Consumer', consumer, 'In flight', 0, 2, 6],
  ['Load Balancer', balance, 'Requests/s', 0, 80, 200],
  ['Database', database, 'Connections', '0 / 3', '2 / 3', '3 / 3'],
  ['NoSQL', cube, 'Reads/s', 0, 64, 180],
  ['Cache', cache, 'Lookups/s', 0, 120, 300],
  ['Object Storage', box, 'Uploads', 0, 3, 12],
  ['Queue', queue, 'Waiting', '0 / 5', '3 / 5', '5 / 5'],
  ['Event Stream', film, 'Backlog', 0, 18, 240],
  ['Pub/Sub', fan, 'Pending copies', 0, 5, 120],
  ['External Service', cloud, 'Calls/s', 0, 16, 96]
];

function piece([name, art, metric, idle, active, busy]) {
  return `<figure>
    <svg viewBox="0 0 200 140" width="200" height="140" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cx="103" cy="124" rx="60" ry="5" fill="#a97843" opacity=".15"/>
      <g class="model">${art}</g>${flag}
    </svg>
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
      <p>Design preview · Illustrative values only. Red flags mark congestion.</p></div>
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
