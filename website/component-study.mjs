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
const message = (x,y,color,state) => layer(`translate(${x} ${y})`,
  rect(0,3,102,32,7,'#ad5375') + rect(0,0,102,32,7,color) +
  line('M7 1H95','#ffe4eb',2) + disc(16,16,7,paper) +
  line('M31 12H86M31 21H65','#87435e',3),state);
const consumer = message(49,7,'#e58aab','extra lift') +
  message(45,25,'#f49dbd','working lift receive') +
  message(41,51,'#ffbed2','working lift') +
  layer('translate(37 78)',
    path('M0 7Q0 0 7 0H105Q112 0 112 7V33Q112 40 105 40H27L11 51V40H7Q0 40 0 33Z','#aa5174') +
    path('M0 5Q0 -3 7 -3H105Q112 -3 112 5V29Q112 36 105 36H27L11 47V36H7Q0 36 0 29Z','#ffdae3') +
    disc(18,16,9,'#d67296') + line('M36 11H87M36 22H70','#87435e',4),'lift') +
  layer('translate(143 105)',disc(0,3,20,'#307569') + disc(0,0,20,'#53a994') +
    line('M-10 0L-3 7L10 -8',paper,5),'working lift acknowledge');
const database = repeat(3,i => layer(`translate(0 ${-i*29})`,
  path('M46 89V110C46 136 154 136 154 110V89Z','#417971') +
  path('M46 84V106C46 132 154 132 154 106V84Z',mint) +
  path('M124 98V123Q154 119 154 106V84Z','#73ac9e') +
  '<ellipse cx="100" cy="84" rx="54" ry="17" fill="#d5f0e0" stroke="#edf9e7" stroke-width="2"/>' +
  disc(65,105,3.6,ink) + disc(65,105,3.6,'#ffdf76',i===2?'extra':'working blink') +
  line('M76 109l7 1','#51877d',3)));
const stamp = (word,y,size,fill) =>
  `<text x="100" y="${y}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="800" text-anchor="middle" fill="${fill}">${word}</text>`;
const documents = layer('rotate(-15 100 100)',rect(49,20,85,103,4,'#529589'),'lift') +
  layer('rotate(13 100 100)',rect(67,17,85,103,4,'#95cfb7'),'lift') +
  layer('rotate(-3 100 70)',path('M58 14H118L142 38V122H58Z','#b5bda4') +
    path('M58 11H118L142 35V119H58Z',paper) +
    path('M118 11V35H142Z','#9bd4bd','lift') +
    stamp('nosql',65,23,ink) + line('M73 80H127M73 91H116M73 102H103','#80bba5',4) +
    disc(126,103,5,'#e69537','working blink'),'lift');
const cache = layer('rotate(-10 100 70)',
  rect(23,37,154,74,6,'#387873') + rect(23,32,154,74,5,'#8ccfc2') +
  line('M28 33H172','#d8ffea',2) +
  repeat(16,i => i===9 ? '' : rect(29+i*9,94,7,14,1,'#ffda83')) +
  repeat(4,i => layer(`translate(${33+i*35} 60)`,
    repeat(4,j=>rect(3+j*6,-3,3,34,1,'#f2eed2')) +
    rect(0,0,28,27,3,'#284e50') + rect(0,-1,28,25,3,'#416968') +
    line('M5 5H18','#7ba09b',2),'lift')) +
  stamp('CACHE',52,16,ink) + disc(36,45,4,ink) + disc(36,45,4,'#fff3a3','working blink') +
  line('M141 43H164M149 49H164','#edffeb',2));

const messageTray = path('M30 52H170L183 110H17Z','#af7134') +
  path('M30 52H170L154 84H46Z','#8f592f') + path('M30 52L46 84L17 110Z','#ffe4a1') +
  path('M170 52L154 84L183 110Z','#edac4a') +
  repeat(5,i=>layer(`translate(${54+i*23} ${74-i*6})`,letter(0,0,-13+i*6),i>2?'extra':i?'working':'first-letter')) +
  path('M17 88H183L174 125H26Z','#ac7035') +
  path('M17 83H74L81 94H119L126 83H183L174 120H26Z','#ffcf64','lift') +
  line('M20 84H73L80 95H120L127 84H180','#fff1c1',2) + rect(79,103,42,7,3,'#8c5528');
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
  ['NoSQL', documents, 'Reads/s', 0, 64, 180],
  ['Cache', cache, 'Lookups/s', 0, 120, 300],
  ['Object Storage', box, 'Uploads', 0, 3, 12],
  ['Queue', messageTray, 'Waiting', '0 / 5', '3 / 5', '5 / 5'],
  ['Event Stream', messageTray, 'Backlog', 0, 18, 240],
  ['Topic (Pub/Sub)', messageTray, 'Pending copies', 0, 5, 120],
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
