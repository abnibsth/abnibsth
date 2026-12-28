// Draws the "Contribution Run" animation from real GitHub contribution data.
// Usage: GITHUB_TOKEN=... node scripts/contribution-game.mjs <github user> <output dir>
import { mkdirSync, writeFileSync } from 'node:fs';

const [user, outDir] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
if (!user || !outDir || !token) {
  console.error('Usage: GITHUB_TOKEN=... node scripts/contribution-game.mjs <github user> <output dir>');
  process.exit(1);
}

const LOOP = 16; // seconds
const RUN = [0.6, 10.6]; // knight crosses the graph
const WIN = [10.9, 14.2]; // total is shown
const REFILL = [14.3, 15.4]; // contributions come back
const LEVELS = { FIRST_QUARTILE: '#4b4b53', SECOND_QUARTILE: '#7c7c86', THIRD_QUARTILE: '#b9b9c0', FOURTH_QUARTILE: '#ffffff' };
const MONO = `font-family="ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace"`;

// Sprites: w white, g grey, d dark grey, k black
const COLORS = { w: '#ffffff', g: '#a1a1aa', d: '#52525b', k: '#0a0a0b' };
const BODY = ['..www.........', '.wwwww........', '.ww.ggggg.....', '...ggggggg....', '...gwwwwwww...', '...gkkkkkkk...', '...gwwkwkww...', '...ggwwwwww...', '....ggggggg...', '..ddwwwwwgg...', '.dddwwkwwwg...', '.dddwkkkwwg...', 'dddwwwkwwwg...', 'ddd.wwkwww....', 'dd..ggggggg...'];
const LEGS_A = ['....ggg.ggg...', '...gg.....gg..', '..ww.......ww.'];
const LEGS_B = ['.....ggggg....', '......ggg.....', '......wwww....'];
const SWORD = ['..d............', '..dwwwwwwwwwww.', 'ggdwwwwwwwwwwww', '..dggggggggggg.', '..d............'];
const BUG = ['..w......w..', '...w....w...', '...wwwwww...', '..wwkwwkww..', 'w.wwwwwwww.w', '.wggwwwwggw.', '..wwwwwwww..', '.w.gwwwwg.w.', 'w..w....w..w'];

function sprite(rows, size) {
  let out = '';
  rows.forEach((row, y) => {
    for (const { 0: run, index } of row.matchAll(/w+|g+|d+|k+/g)) {
      out += `<rect x="${index * size}" y="${y * size}" width="${run.length * size}" height="${size}" fill="${COLORS[run[0]]}"/>`;
    }
  });
  return out;
}

async function fetchWeeks() {
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date weekday contributionCount contributionLevel}}}}}}`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: user } }),
  });
  const json = await res.json();
  const calendar = json.data?.user?.contributionsCollection.contributionCalendar;
  if (!calendar) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(json.errors ?? json)}`);
  return calendar.weeks.map((w) => w.contributionDays);
}

function draw(weeks, { width, pitch, cell, period }) {
  const total = weeks.flat().reduce((n, d) => n + d.contributionCount, 0);
  const left = (width - (weeks.length * pitch - (pitch - cell))) / 2;
  const top = 62;
  const gridBottom = top + 7 * pitch;
  const ground = gridBottom + 112;
  const height = ground + 34;
  const px = 3;

  let css = '';
  const pct = (t) => `${((t / LOOP) * 100).toFixed(2)}%`;
  const animate = (name, frames) => {
    css += `@keyframes ${name}{${frames.map(([t, p]) => `${pct(t)}{${p}}`).join('')}}.${name}{animation:${name} ${LOOP}s linear infinite}`;
  };
  const between = (name, from, to) => {
    const on = 'opacity:1', off = 'opacity:0';
    animate(name, [[0, from ? off : on], ...(from ? [[from, off], [from + 0.01, on]] : []), [to, on], [to + 0.01, off], [LOOP, off]]);
  };
  const colX = (i) => left + i * pitch;
  const timeAt = (i) => RUN[0] + ((i + 0.5) / weeks.length) * (RUN[1] - RUN[0]);

  let empty = '', filled = '', scores = '', popups = '', months = '';
  let score = 0, scoreFrom = 0, scoreId = 0, lastLabel = -99;
  const addScore = (value, from, to) => {
    between(`s${scoreId}`, from, to);
    scores += `<text class="s${scoreId}${value === total ? ' final' : ''}" x="${width - 24}" y="38">SCORE ${String(value).padStart(4, '0')}</text>`;
    scoreId++;
  };

  weeks.forEach((days, i) => {
    const count = days.reduce((n, d) => n + d.contributionCount, 0);
    let cells = '';
    for (const d of days) {
      const box = `x="${colX(i).toFixed(1)}" y="${top + d.weekday * pitch}" width="${cell}" height="${cell}" rx="2"`;
      empty += `<rect ${box}/>`;
      if (LEVELS[d.contributionLevel]) cells += `<rect ${box} fill="${LEVELS[d.contributionLevel]}"/>`;
    }
    const first = days.find((d) => d.date.endsWith('-01'));
    if (first && i - lastLabel > 2 && i < weeks.length - 1) {
      const label = new Date(first.date).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
      months += `<text x="${colX(i).toFixed(1)}" y="${gridBottom + 14}">${label}</text>`;
      lastLabel = i;
    }
    if (!count) return;

    const t = timeAt(i);
    const back = REFILL[0] + (i / weeks.length) * (REFILL[1] - REFILL[0]);
    const at = (y, o) => `transform:translateY(${y}px);opacity:${o}`;
    animate(`w${i}`, [[0, at(0, 1)], [t, at(0, 1)], [t + 0.12, at(-9, 1)], [t + 0.4, at(26, 0)], [back, at(-14, 0)], [back + 0.35, at(0, 1)], [LOOP, at(0, 1)]]);
    filled += `<g class="w${i}">${cells}</g>`;

    animate(`p${i}`, [[0, at(0, 0)], [t + 0.1, at(0, 0)], [t + 0.15, at(0, 1)], [t + 0.42, at(-28, 1)], [t + 0.5, at(-32, 0)], [LOOP, at(-32, 0)]]);
    const popX = Math.min(Math.max(colX(i) + cell / 2, 24), width - 24);
    popups += `<text class="p${i}" x="${popX.toFixed(1)}" y="${ground - 62}">+${count}</text>`;

    addScore(score, scoreFrom, t + 0.1);
    score += count;
    scoreFrom = t + 0.1;
  });
  addScore(score, scoreFrom, REFILL[0]);
  between('s0b', REFILL[0], LOOP - 0.02);
  scores += `<text class="s0b" x="${width - 24}" y="38">SCORE 0000</text>`;

  const x = (v) => `transform:translateX(${v.toFixed(1)}px)`;
  const startX = colX(0) - 18, endX = colX(weeks.length - 1) - 30;
  animate('knight', [[0, x(-70)], [RUN[0], x(startX)], [RUN[1], x(endX)], [WIN[1], x(endX)], [WIN[1] + 0.7, x(width + 20)], [WIN[1] + 0.71, x(-70)], [LOOP, x(-70)]]);
  const gap = width > 600 ? 120 : 84;
  animate('bug', [[0, x(-70 + gap)], [RUN[0], x(startX + gap)], [RUN[1], x(endX + gap)], [RUN[1] + 0.01, x(width + 60)], [LOOP, x(width + 60)]]);
  const hop = (y) => `transform:translateY(${y}px)`;
  animate('cheer', [[0, hop(0)], [WIN[0], hop(0)], [WIN[0] + 0.2, hop(-20)], [WIN[0] + 0.4, hop(0)], [WIN[0] + 0.6, hop(-20)], [WIN[0] + 0.8, hop(0)], [LOOP, hop(0)]]);
  const turn = (a) => `transform:rotate(${a}deg)`;
  animate('raise', [[0, turn(-35)], [WIN[0] - 0.1, turn(-35)], [WIN[0] + 0.2, turn(-88)], [WIN[1], turn(-88)], [WIN[1] + 0.2, turn(-35)], [LOOP, turn(-35)]]);
  animate('win', [[0, 'opacity:0'], [WIN[0], 'opacity:0'], [WIN[0] + 0.25, 'opacity:1'], [WIN[1] - 0.2, 'opacity:1'], [WIN[1], 'opacity:0'], [LOOP, 'opacity:0']]);
  css += '@keyframes la{0%,49.9%{opacity:1}50%,100%{opacity:0}}@keyframes lb{0%,49.9%{opacity:0}50%,100%{opacity:1}}.la{animation:la .32s infinite}.lb{animation:lb .32s infinite}';
  css += `@keyframes hop{0%,49.9%{transform:translateY(0)}50%,100%{transform:translateY(-${px}px)}}.hop{animation:hop .32s infinite}`;

  let ticks = '';
  for (let i = 0; i * 40 < width; i++) ticks += `<rect x="${i * 40 + ((i * 17) % 23)}" y="${ground + 11 + (i % 3) * 6}" width="${8 + (i % 3) * 7}" height="3"/>`;

  const cx = width / 2, cy = top + 3.5 * pitch;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${total} contributions in the last ${period}. A pixel knight chases a bug and collects them.">
<style>${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}[class^="s"]:not(.final),[class^="p"],.win,.lb{opacity:0}.knight{transform:translateX(${startX}px)}.bug{transform:translateX(${startX + gap}px)}.raise{transform:rotate(-35deg)}}</style>
<defs><clipPath id="card"><rect width="${width}" height="${height}" rx="16"/></clipPath></defs>
<g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="#0a0a0b"/>
<g ${MONO} font-size="13" font-weight="700" fill="#fff"><text x="24" y="38">CONTRIBUTION RUN</text><g text-anchor="end">${scores}</g></g>
<g fill="#19191c">${empty}</g>
<g ${MONO} font-size="11" fill="#8b8b93">${months}</g>
${filled}
<g class="win" ${MONO} text-anchor="middle"><rect x="${cx - 165}" y="${cy - 46}" width="330" height="88" rx="10" fill="#0a0a0b" stroke="#52525b"/><text x="${cx}" y="${cy + 2}" font-size="38" font-weight="800" fill="#fff">${total}</text><text x="${cx}" y="${cy + 26}" font-size="13" fill="#d4d4d8">contributions in the last ${period}</text></g>
<rect y="${ground}" width="${width}" height="3" fill="#a1a1aa"/><g fill="#3f3f46">${ticks}</g>
<g ${MONO} font-size="14" font-weight="700" fill="#fff" text-anchor="middle">${popups}</g>
<g transform="translate(0 ${ground - BUG.length * px})"><g class="bug"><g class="hop">${sprite(BUG, px)}</g></g></g>
<g transform="translate(0 ${ground - 18 * px})"><g class="knight"><g class="cheer"><g transform="translate(0 ${15 * px})"><g class="la">${sprite(LEGS_A, px)}</g><g class="lb">${sprite(LEGS_B, px)}</g></g><g class="hop">${sprite(BODY, px)}<g transform="translate(${10 * px} ${11 * px})"><g class="raise"><g transform="translate(-3 -7.5)">${sprite(SWORD, px)}</g></g></g></g></g></g></g>
</g><rect x=".75" y=".75" width="${width - 1.5}" height="${height - 1.5}" rx="15.25" fill="none" stroke="#303036" stroke-width="1.5"/>
</svg>
`;
}

const weeks = await fetchWeeks();
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/contribution-run.svg`, draw(weeks, { width: 840, pitch: 15, cell: 11, period: 'year' }));
writeFileSync(`${outDir}/contribution-run-mobile.svg`, draw(weeks.slice(-26), { width: 400, pitch: 14, cell: 11, period: '6 months' }));
