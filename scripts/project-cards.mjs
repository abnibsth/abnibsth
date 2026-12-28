// Draws the animated Featured Projects cards.
// Usage: node scripts/project-cards.mjs <output dir>
// To add a project: add an entry to PROJECTS with a scene, run this, then link the new image in README.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { MONO, sprite } from './shared.mjs';

const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: node scripts/project-cards.mjs <output dir>');
  process.exit(1);
}

const LOOP = 8; // seconds, shared by every scene
const STILL = 6.4; // the frame shown when reduced motion is on
const GROUND = 100;
const SANS = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"`;

const PROJECTS = [
  { slug: 'lumora', name: 'Lumora', status: 'LIVE', desc: ['Business profiles for Indonesian small', 'businesses, so partners can find them.'], stack: ['Next.js', 'Go', 'PostgreSQL'], scene: shops },
  { slug: 'creatorflow', name: 'CreatorFlow', status: 'MVP', desc: ['Ideas, scripts, production and publishing', 'schedule for content creators.'], stack: ['Next.js', 'Laravel Go', 'PostgreSQL'], scene: board },
  { slug: 'plantrip', name: 'PlanTrip', status: 'IN PROGRESS', desc: ['Group trips in one place: vote on spots,', 'build the itinerary, split the costs.'], stack: ['Next.js', 'Go', 'PostgreSQL'], scene: flight },
  { slug: 'logiclab', name: 'LogicLab', desc: ['Coding practice and interview prep with', 'timed tests and spaced repetition.'], stack: ['React', 'Laravel Rust', 'PostgreSQL'], scene: tests },
  { slug: 'pantaudrop', name: 'PantauDrop', status: 'MVP', desc: ['Watches product pages and sends price and', 'restock alerts to Telegram and Discord.'], stack: ['Next.js', 'Node.js', 'Redis'], scene: priceDrop },
  { slug: 'pelita-hati', name: 'Pelita Hati', desc: ['Digital Posyandu records for tracking child', 'growth and preventing stunting.'], stack: ['Laravel', 'Blade'], scene: growth },
];

// Collects keyframes for one card. Frames are [seconds, css] pairs.
function timeline() {
  let css = '', id = 0;
  const animate = (frames, ease = 'linear') => {
    const name = `a${id++}`;
    const all = [...(frames[0][0] > 0 ? [[0, frames[0][1]]] : []), ...frames, ...(frames.at(-1)[0] < LOOP ? [[LOOP, frames.at(-1)[1]]] : [])];
    css += `@keyframes ${name}{${all.map(([t, p]) => `${((t / LOOP) * 100).toFixed(2)}%{${p}}`).join('')}}.${name}{animation:${name} ${LOOP}s ${ease} infinite}`;
    return name;
  };
  // Visible from `from` until the scene resets.
  const appear = (from, to = 7.5) => animate([[from, 'opacity:0'], [from + 0.15, 'opacity:1'], [to, 'opacity:1'], [to + 0.3, 'opacity:0']]);
  const pop = (from) => animate([[from, 'transform:scale(0)'], [from + 0.18, 'transform:scale(1.25)'], [from + 0.3, 'transform:scale(1)'], [7.5, 'transform:scale(1)'], [7.7, 'transform:scale(0)']]);
  return { animate, appear, pop, css: () => css };
}
const move = (x, y = 0) => `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
const place = (x, y, content, cls = '') => `<g transform="translate(${x} ${y})">${cls ? `<g class="${cls}">${content}</g>` : content}</g>`;
const ground = `<rect y="${GROUND}" width="420" height="2" fill="#52525b"/>`;
const CHECK = ['......ww', '.....ww.', 'ww..ww..', '.wwww...', '..ww....'];

// Lumora: a magnifier finds shops and switches their lights on.
function shops({ animate, appear }) {
  const SHOP = ['.dddddddddddd.', 'wwggwwggwwggww', 'wwggwwggwwggww', '.g..gg..gg..g.', '.dddddddddddd.', '.dwwwwddwwwdd.', '.dwwwwddwwwdd.', '.dwwwwddwwwdd.', '.ddddddddwwdd.', '.ddddddddwwdd.'];
  const GLASS = ['..wwww...', '.w....w..', 'w......w.', 'w......w.', 'w......w.', '.w....w..', '..wwwww..', '......www', '.......ww'];
  const xs = [28, 104, 180, 256, 332], reach = (i) => 0.7 + i * 1.05;
  let out = ground;
  xs.forEach((x, i) => {
    out += `<g opacity=".28">${place(x, GROUND - 40, sprite(SHOP, 4))}</g>` + place(x, GROUND - 40, sprite(SHOP, 4), appear(reach(i)));
    out += place(x + 24, GROUND - 56, `<path d="M4 9L0 3a2.2 2.2 0 0 1 4-2a2.2 2.2 0 0 1 4 2z" fill="#fff"/>`, appear(reach(i) + 0.25));
  });
  const frames = [[0, move(-50)]];
  xs.forEach((x, i) => frames.push([reach(i), move(x + 12)], [reach(i) + 0.45, move(x + 12)]));
  frames.push([6.2, move(440)]);
  return out + place(0, GROUND - 48, sprite(GLASS, 5), animate(frames, 'ease-in-out'));
}

// CreatorFlow: a content card travels from idea to published.
function board({ animate, appear }) {
  const cols = ['IDEA', 'SCRIPT', 'SHOOT', 'PUBLISH'], w = 86, x = (i) => 24 + i * 95.3;
  const note = (fill, line) => `<rect width="70" height="30" rx="4" fill="${fill}"/><rect x="8" y="8" width="40" height="4" fill="${line}"/><rect x="8" y="17" width="26" height="4" fill="${line}" opacity=".5"/>`;
  let out = '';
  cols.forEach((c, i) => {
    out += `<rect x="${x(i).toFixed(1)}" y="16" width="${w}" height="88" rx="6" fill="#161618" stroke="#303036"/><text x="${(x(i) + 8).toFixed(1)}" y="31" ${MONO} font-size="11" font-weight="700" fill="#a1a1aa">${c}</text>`;
    if (i < 3) out += place((x(i) + 8).toFixed(1), 72, note('#2b2b30', '#71717a'));
  });
  const hop = [[0, `${move(0, 10)};opacity:0`], [0.4, `${move(0)};opacity:1`]];
  for (let i = 0; i < 3; i++) {
    const t = 1.1 + i * 1.5, from = i * 95.3;
    hop.push([t, `${move(from)};opacity:1`], [t + 0.25, `${move(from + 48, -14)};opacity:1`], [t + 0.5, `${move(from + 95.3)};opacity:1`]);
  }
  hop.push([7.5, `${move(285.9)};opacity:1`], [7.8, `${move(285.9)};opacity:0`]);
  out += place(x(0) + 8, 37, note('#ffffff', '#3f3f46'), animate(hop));
  return out + place(x(3) + 27, 76, sprite(CHECK, 4), appear(4.8));
}

// PlanTrip: a plane links the spots the group voted for.
function flight({ animate, pop }) {
  const PLANE = ['..ww........', '..www.......', 'w..www......', 'ww.wwwww....', 'wwwwwwwwwwww', 'ww.wwwww....', 'w..www......', '..www.......', '..ww........'];
  const PIN = ['.wwwww.', 'wwwwwww', 'wwkkkww', 'wwkkkww', 'wwwwwww', '.wwwww.', '..www..', '...w...'];
  const x = (p) => 60 + p * 300, y = (p) => 78 - Math.sin(p * Math.PI * 2) * 22;
  const points = Array.from({ length: 25 }, (_, i) => i / 24);
  const start = 0.8, length = 4.2;
  let out = '';
  for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) out += `<rect x="${i * 38 + (j % 2) * 19}" y="${24 + j * 34}" width="3" height="3" fill="#2b2b30"/>`;
  const trail = animate([[start, 'stroke-dashoffset:1'], [start + length, 'stroke-dashoffset:0'], [7.5, 'stroke-dashoffset:0;opacity:1'], [7.8, 'stroke-dashoffset:0;opacity:0']]);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join('');
  out += `<path d="${d}" fill="none" stroke="#3f3f46" stroke-width="2" stroke-dasharray="2 6"/><path class="${trail}" d="${d}" pathLength="1" stroke-dasharray="1" fill="none" stroke="#a1a1aa" stroke-width="2"/>`;
  [0, 0.5, 1].forEach((p, i) => {
    const at = i === 0 ? 0.3 : start + length * p;
    out += place(x(p), y(p), place(-14, -34, sprite(PIN, 4)), pop(at));
    out += place(x(p) + 20, y(p) - 22, `<text ${MONO} font-size="12" font-weight="700" fill="#fff">+${[2, 3, 4][i]}</text>`, pop(at + 0.35));
  });
  const frames = points.map((p) => {
    const slope = Math.atan2(-Math.cos(p * Math.PI * 2) * 22 * Math.PI * 2, 300) * (180 / Math.PI);
    return [start + p * length, `${move(x(p), y(p))} rotate(${slope.toFixed(0)}deg);opacity:1`];
  });
  frames.push([start + length + 0.5, `${move(445, 40)} rotate(-20deg);opacity:0`]);
  return out + `<g class="${animate(frames)}">${place(-18, -13, sprite(PLANE, 3))}</g>`;
}

// LogicLab: code types itself, then the tests pass one by one.
function tests({ animate, appear }) {
  const lines = [[0, 92, '#e4e4e7'], [16, 120, '#a1a1aa'], [16, 74, '#71717a'], [32, 98, '#a1a1aa'], [0, 26, '#e4e4e7']];
  let out = `<rect x="24" y="16" width="212" height="88" rx="6" fill="#161618" stroke="#303036"/>`;
  lines.forEach(([indent, w, fill], i) => {
    const t = 0.3 + i * 0.5, steps = [];
    for (let k = 0; k <= 8; k++) steps.push([t + k * 0.055, `transform:scaleX(${k / 8})`]);
    const cls = animate([...steps, [7.5, 'transform:scaleX(1)'], [7.6, 'transform:scaleX(0)']]);
    out += `<text x="36" y="${35 + i * 15}" ${MONO} font-size="10" fill="#52525b">${i + 1}</text>` + place(54 + indent, 28 + i * 15, `<rect width="${w}" height="7" rx="1" fill="${fill}"/>`, cls);
  });
  const blink = animate([[0, 'opacity:1'], ...Array.from({ length: 15 }, (_, i) => [0.5 + i * 0.5, `opacity:${i % 2}`]).flatMap(([t, o]) => [[t, o === 'opacity:1' ? 'opacity:0' : 'opacity:1'], [t + 0.01, o]])]);
  out += `<rect class="${blink}" x="84" y="86" width="6" height="11" fill="#fff"/>`;
  for (let i = 0; i < 4; i++) {
    const y = 20 + i * 21;
    out += `<rect x="256" y="${y}" width="16" height="16" rx="3" fill="none" stroke="#52525b" stroke-width="1.5"/><text x="282" y="${y + 13}" ${MONO} font-size="12" fill="#a1a1aa">test ${i + 1}</text>`;
    const cls = appear(3.1 + i * 0.6);
    out += `<g class="${cls}"><rect x="256" y="${y}" width="16" height="16" rx="3" fill="#fff"/><path d="M260 ${y + 8}l3.5 3.5l5.5-7" fill="none" stroke="#0a0a0b" stroke-width="2.2"/><text x="350" y="${y + 13}" ${MONO} font-size="12" font-weight="700" fill="#fff">PASS</text></g>`;
  }
  return out;
}

// PantauDrop: the price falls and the bell rings.
function priceDrop({ animate, appear, pop }) {
  const BELL = ['.....ww.....', '....wwww....', '...wwwwww...', '..wwwwwwww..', '..wwwwwwww..', '..wwwwwwww..', '..wwwwwwww..', '.wwwwwwwwww.', 'wwwwwwwwwwww', '............', '.....ww.....'];
  const pts = [[24, 40], [64, 34], [104, 44], [144, 36], [184, 42], [214, 38], [240, 84], [276, 80]];
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  const lengths = pts.slice(1).map(([x, y], i) => Math.hypot(x - pts[i][0], y - pts[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0), start = 0.4, time = 3.6;
  let run = 0;
  const dot = [[start, move(...pts[0])]];
  lengths.forEach((l, i) => { run += l; dot.push([start + (run / total) * time, move(...pts[i + 1])]); });
  const line = animate([[start, 'stroke-dashoffset:1;opacity:1'], [start + time, 'stroke-dashoffset:0;opacity:1'], [7.5, 'stroke-dashoffset:0;opacity:1'], [7.8, 'stroke-dashoffset:0;opacity:0']]);
  let out = [30, 54, 78].map((y) => `<rect x="24" y="${y}" width="256" height="1" fill="#242428"/>`).join('');
  out += `<path d="M24 62H280" stroke="#52525b" stroke-width="1.5" stroke-dasharray="4 5"/><text x="24" y="100" ${MONO} font-size="11" fill="#a1a1aa">- - your target</text>`;
  out += `<path class="${line}" d="${d}" pathLength="1" stroke-dasharray="1" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><g class="${animate(dot)}"><circle r="5" fill="#fff" stroke="#0f0f11" stroke-width="2"/></g>`;
  const ring = [[4, 'transform:rotate(0deg)']];
  for (let k = 0; k < 10; k++) ring.push([4.1 + k * 0.12, `transform:rotate(${k % 2 ? -16 : 16}deg)`]);
  ring.push([5.4, 'transform:rotate(0deg)']);
  out += place(344, 22, place(-24, 0, sprite(BELL, 4)), animate(ring));
  out += place(368, 26, '<circle r="8" fill="#fff" stroke="#0f0f11" stroke-width="3"/>', pop(4));
  return out + `<text class="${appear(4.1)}" x="344" y="92" ${MONO} font-size="12" font-weight="700" fill="#fff" text-anchor="middle">PRICE DROP</text>`;
}

// Pelita Hati: a child grows along the growth curve.
function growth({ animate, appear }) {
  const CHILD = ['..gggg..', '.gggggg.', '.gwwwwg.', '.wkwwkw.', '.wwwwww.', '..wwww..', '.dddddd.', 'wddddddw', '.dddddd.', '..d..d..', '..w..w..'];
  const HEART = ['.ww..ww.', 'wwwwwwww', 'wwwwwwww', 'wwwwwwww', '.wwwwww.', '..wwww..', '...ww...'];
  const sizes = [2, 3, 4, 5, 6], xs = [36, 86, 144, 212, 290];
  let out = ground;
  for (let i = 0; i < 7; i++) out += `<rect x="24" y="${GROUND - 12 - i * 12}" width="${i % 2 ? 10 : 6}" height="2" fill="#52525b"/>`;
  const tops = xs.map((x, i) => [x + sizes[i] * 4, GROUND - sizes[i] * 11 - 8]);
  const curve = animate([[0.4, 'stroke-dashoffset:1;opacity:1'], [4.4, 'stroke-dashoffset:0;opacity:1'], [7.5, 'stroke-dashoffset:0;opacity:1'], [7.8, 'stroke-dashoffset:0;opacity:0']]);
  xs.forEach((x, i) => {
    const y = GROUND - sizes[i] * 11, picture = sprite(CHILD, sizes[i]);
    out += `<g opacity=".16">${place(x, y, picture)}</g>` + place(x, y, picture, appear(0.4 + i * 0.95));
  });
  out += `<path class="${curve}" d="${tops.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')}" pathLength="1" stroke-dasharray="1" fill="none" stroke="#a1a1aa" stroke-width="2"/>`;
  const beat = [];
  for (let t = 0; t < LOOP; t++) beat.push([t, 'transform:scale(1)'], [t + 0.15, 'transform:scale(1.2)'], [t + 0.3, 'transform:scale(1)'], [t + 0.45, 'transform:scale(1.12)'], [t + 0.6, 'transform:scale(1)']);
  return out + place(376, 48, place(-16, -14, sprite(HEART, 4)), animate(beat));
}

function draw({ name, status, desc, stack, scene }) {
  const time = timeline();
  const art = scene(time);
  let chips = '', x = 24;
  for (const item of stack) {
    const w = Math.round(item.length * 6.9 + 22);
    chips += `<rect x="${x}.5" y="237.5" width="${w}" height="24" rx="12" fill="#1c1c1f" stroke="#3a3a40"/><text x="${x + w / 2}" y="254" ${SANS} font-size="12" fill="#d4d4d8" text-anchor="middle">${item}</text>`;
    x += w + 8;
  }
  const live = status === 'LIVE';
  const badge = status ? `<circle cx="${(396 - status.length * 7.2 - 12).toFixed(1)}" cy="152" r="3.5" fill="${live ? '#fff' : '#71717a'}"/><text x="396" y="156" ${MONO} font-size="11" letter-spacing=".6" fill="${live ? '#fff' : '#a1a1aa'}" text-anchor="end">${status}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="415" height="281" viewBox="0 0 420 284" role="img" aria-label="${name}: ${desc.join(' ')}">
<style>${time.css()}
@media (prefers-reduced-motion:reduce){[class^="a"]{animation-play-state:paused;animation-delay:-${STILL}s}}</style>
<defs><clipPath id="card"><rect width="420" height="284" rx="14"/></clipPath></defs>
<g clip-path="url(#card)"><rect width="420" height="284" fill="#0a0a0b"/><rect width="420" height="118" fill="#0f0f11"/>
${art}
<rect y="118" width="420" height="1" fill="#303036"/></g>
<text x="24" y="159" ${SANS} font-size="22" font-weight="700" fill="#fff">${name}</text>${badge}
<text ${SANS} font-size="15" fill="#a1a1aa"><tspan x="24" y="189">${desc[0]}</tspan><tspan x="24" y="211">${desc[1]}</tspan></text>
${chips}<text x="396" y="254" ${SANS} font-size="13" font-weight="600" fill="#fff" text-anchor="end">View repo</text>
<rect x=".75" y=".75" width="418.5" height="282.5" rx="13.25" fill="none" stroke="#303036" stroke-width="1.5"/>
</svg>
`;
}

mkdirSync(outDir, { recursive: true });
for (const project of PROJECTS) writeFileSync(`${outDir}/${project.slug}.svg`, draw(project));
