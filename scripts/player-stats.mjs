// Draws the "Player Stats" animation from the generated summary cards and the contribution calendar.
// Usage: GITHUB_TOKEN=... node scripts/player-stats.mjs <github user> <cards dir> <output dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { BODY, LEGS_A, MONO, SWORD, fetchWeeks, sprite } from './shared.mjs';

const [user, cardsDir, outDir] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
if (!user || !cardsDir || !outDir || !token) {
  console.error('Usage: GITHUB_TOKEN=... node scripts/player-stats.mjs <github user> <cards dir> <output dir>');
  process.exit(1);
}

const LOOP = 16; // seconds
const CLIMB = 2; // knight starts climbing
const HOP = 0.66; // seconds per month
const END = 15.3; // everything folds away before the loop restarts
const SANS = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"`;

// --- Data. The cards come from a pinned action version, so a missing value is an error, not a zero.
const card = (name) => readFileSync(`${cardsDir}/${name}.svg`, 'utf8');
function find(text, pattern, what) {
  const match = text.match(pattern);
  if (!match) throw new Error(`Could not read ${what} from the summary cards`);
  return match[1];
}

function readTiles() {
  const details = card('0-profile-details');
  const stats = card('3-stats');
  const texts = [...stats.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  const labels = texts.filter((t) => t.endsWith(':'));
  const values = texts.slice(texts.indexOf(labels.at(-1)) + 1);
  const stat = (label) => find(values[labels.indexOf(label)] ?? '', /^([\d.,]+k?)$/, label);
  return [
    ['Contributions', find(details, />([\d.,]+k?) Contributions/, 'contributions')],
    ['Commits', stat('Total Commits:')],
    ['Public repos', find(details, />([\d.,]+k?) Public Repos/, 'public repos')],
    ['Stars', stat('Total Stars:')],
    ['Pull requests', stat('Total PRs:')],
    ['Issues', stat('Total Issues:')],
    ['Contributed to', stat('Contributed to:')],
  ];
}

// Donut slices back to shares of the listed languages.
function readLanguages(name) {
  const svg = card(name);
  const names = [...svg.matchAll(/<text x="16\.8"[^>]*>([^<]*)</g)].map((m) => m[1]);
  const angle = (x, y) => Math.atan2(Number(x), -Number(y));
  const arcs = [...svg.matchAll(/<path d="M([-\d.e]+),([-\d.e]+)A60,60,0,[01],1,([-\d.e]+),([-\d.e]+)[^"]*" style="fill: (#\w+)/g)];
  if (!names.length || arcs.length !== names.length) throw new Error(`Could not read languages from ${name}`);
  const full = 2 * Math.PI;
  return arcs.map(([, x1, y1, x2, y2, color], i) => {
    const turn = (angle(x2, y2) - angle(x1, y1) + full) % full;
    return { name: names[i], color, share: arcs.length === 1 ? 1 : turn / full };
  });
}

function readHours() {
  const svg = card('4-productive-time');
  const bars = [...svg.matchAll(/class="bar"[^>]* height="([\d.e-]+)"/g)].map((m) => Number(m[1]));
  const tick = [...svg.matchAll(/translate\(0,([\d.]+)\)"><line[^>]*x2="-6"><\/line><text[^>]*>([\d.]+)</g)].find((m) => Number(m[2]) > 0);
  if (bars.length !== 24 || !tick) throw new Error('Could not read commit hours');
  const perCommit = (100.5 - Number(tick[1])) / Number(tick[2]);
  return bars.map((height) => Math.round(height / perCommit));
}

// The last 12 calendar months, the current one included.
function byMonth(weeks) {
  const months = new Map();
  for (const day of weeks.flat()) {
    const key = day.date.slice(0, 7);
    months.set(key, (months.get(key) ?? 0) + day.contributionCount);
  }
  return [...months].slice(-12).map(([key, count]) => ({
    label: new Date(`${key}-01`).toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
    count,
  }));
}

// --- Drawing
function draw({ tiles, months, byRepo, byCommit, hours, joined }, narrow) {
  const width = narrow ? 400 : 840;
  const pad = 24;
  const inner = width - pad * 2;
  let css = '', body = '', still = [];

  const pct = (t) => `${((t / LOOP) * 100).toFixed(2)}%`;
  const animate = (name, frames, ease = 'linear') => {
    css += `@keyframes ${name}{${frames.map(([t, p]) => `${pct(t)}{${p}}`).join('')}}.${name}{animation:${name} ${LOOP}s ${ease} infinite}`;
  };
  const between = (name, from, to) => {
    animate(name, [[0, `opacity:${from ? 0 : 1}`], ...(from ? [[from, 'opacity:0'], [from + 0.01, 'opacity:1']] : []), [to, 'opacity:1'], [to + 0.01, 'opacity:0'], [LOOP, 'opacity:0']]);
  };
  const grow = (name, axis, from) => {
    const s = (v) => `transform:scale${axis}(${v})`;
    animate(name, [[0, s(0)], [from, s(0)], [from + 0.8, s(1)], [END, s(1)], [END + 0.5, s(0)], [LOOP, s(0)]], 'cubic-bezier(.2,.7,.3,1)');
  };
  const title = (x, y, text) => `<text x="${x}" y="${y}" ${MONO} font-size="12" font-weight="700" letter-spacing=".5" fill="#fff">${text}</text>`;

  body += title(pad, 38, 'PLAYER STATS').replace('font-size="12"', 'font-size="13"');
  body += `<text x="${width - pad}" y="38" ${MONO} font-size="12" fill="#a1a1aa" text-anchor="end">${joined.toUpperCase()}</text>`;

  // Stat tiles that count up
  const columns = narrow ? 4 : 7, gap = 8, tileH = 62;
  const STEPS = 9;
  tiles.forEach(([label, value], i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, tiles.length - row * columns);
    const w = (inner - gap * (inRow - 1)) / inRow;
    const x = pad + (i % columns) * (w + gap), y = 58 + row * (tileH + gap), cx = (x + w / 2).toFixed(1);
    body += `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${tileH}" rx="8" fill="#131315" stroke="#303036"/><text x="${cx}" y="${y + 51}" ${SANS} font-size="${narrow ? 11 : 12}" fill="#a1a1aa" text-anchor="middle">${label}</text>`;
    const number = Number(value);
    const start = 0.2 + i * 0.12;
    const frames = Number.isInteger(number) ? [...new Set(Array.from({ length: STEPS }, (_, k) => Math.round((number * k) / STEPS)))].filter((n) => n !== number) : [0];
    frames.push(value);
    frames.forEach((n, k) => {
      const last = k === frames.length - 1;
      between(`n${i}_${k}`, k ? start + k * 0.12 : 0, last ? LOOP - 0.02 : start + (k + 1) * 0.12);
      if (!last) still.push(`.n${i}_${k}`);
      body += `<text class="n${i}_${k}" x="${cx}" y="${y + 31}" ${SANS} font-size="24" font-weight="700" fill="#fff" text-anchor="middle">${n}</text>`;
    });
  });

  // Monthly contributions as steps for the knight
  const tileRows = Math.ceil(tiles.length / columns);
  const chartTop = 58 + tileRows * (tileH + gap) + 24;
  const px = narrow ? 2 : 3;
  const maxBar = 104, base = chartTop + 34 + 18 * px + maxBar;
  const pitch = inner / months.length, barW = Math.min(24, pitch - 6);
  const peak = Math.max(...months.map((m) => m.count), 1);
  body += title(pad, chartTop, 'CONTRIBUTIONS PER MONTH');
  const spots = months.map((m, i) => {
    const h = Math.max((m.count / peak) * maxBar, 2), cx = pad + pitch * (i + 0.5);
    grow(`m${i}`, 'Y', 0.6 + i * 0.07);
    const r = Math.min(4, h);
    body += `<path class="m${i}" style="transform-origin:0 ${base}px" d="M${(cx - barW / 2).toFixed(1)} ${base}v${(r - h).toFixed(1)}q0 -${r} ${r} -${r}h${(barW - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}v${(h - r).toFixed(1)}z" fill="#8b8b93"/>`;
    body += `<g text-anchor="middle"><text x="${cx.toFixed(1)}" y="${base + 18}" ${SANS} font-size="${narrow ? 11 : 12}" fill="#a1a1aa">${m.label}</text><text x="${cx.toFixed(1)}" y="${base + 34}" ${SANS} font-size="${narrow ? 11 : 12}" font-weight="600" fill="#e4e4e7">${m.count}</text></g>`;
    return { x: cx - 6.5 * px, y: base - h - 18 * px };
  });
  body += `<rect x="${pad}" y="${base}" width="${inner}" height="2" fill="#52525b"/>`;

  const at = (x, y, o = 1) => `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px);opacity:${o}`;
  const path = [[0, at(spots[0].x, chartTop - 40, 0)], [CLIMB - 0.5, at(spots[0].x, chartTop - 40, 0)], [CLIMB - 0.4, at(spots[0].x, chartTop, 1)], [CLIMB, at(spots[0].x, spots[0].y)]];
  spots.slice(1).forEach((to, i) => {
    const from = spots[i], t = CLIMB + i * HOP;
    const top = Math.min(from.y, to.y) - 16;
    path.push([t + 0.22, at(from.x, from.y)], [t + 0.36, at(from.x + (to.x - from.x) * 0.3, top + 4)], [t + 0.46, at(from.x + (to.x - from.x) * 0.6, top)], [t + HOP, at(to.x, to.y)]);
  });
  const last = spots.at(-1), done = CLIMB + (spots.length - 1) * HOP;
  path.push([END - 0.3, at(last.x, last.y)], [END, at(last.x, last.y - 14, 0)], [LOOP, at(last.x, last.y, 0)]);
  animate('knight', path);
  const turn = (a) => `transform:rotate(${a}deg)`;
  animate('raise', [[0, turn(-50)], [done + 0.1, turn(-50)], [done + 0.4, turn(-88)], [LOOP, turn(-88)]]);
  body += `<g class="knight"><g transform="translate(0 ${15 * px})">${sprite(LEGS_A, px)}</g>${sprite(BODY, px)}<g transform="translate(${10 * px} ${11 * px})"><g class="raise"><g transform="translate(${-px} ${-2.5 * px})">${sprite(SWORD, px)}</g></g></g></g>`;

  // Language XP bars
  const lower = base + 74;
  const colGap = 28, colW = narrow ? inner : (inner - colGap * 2) / 3;
  const languages = (list, x, y, heading, id) => {
    body += title(x, y, heading);
    list.forEach((lang, i) => {
      const ly = y + 26 + i * 27, w = Math.max(colW * lang.share, 4);
      grow(`${id}${i}`, 'X', 1 + i * 0.18);
      body += `<rect x="${x}" y="${ly - 9}" width="9" height="9" rx="2" fill="${lang.color}"/><text x="${x + 15}" y="${ly}" ${SANS} font-size="13" fill="#d4d4d8">${lang.name}</text><text x="${(x + colW).toFixed(1)}" y="${ly}" ${SANS} font-size="13" fill="#e4e4e7" text-anchor="end">${Math.round(lang.share * 100)}%</text>`;
      body += `<rect x="${x}" y="${ly + 6}" width="${colW.toFixed(1)}" height="5" rx="2.5" fill="#242428"/><rect class="${id}${i}" style="transform-origin:${x}px 0" x="${x}" y="${ly + 6}" width="${w.toFixed(1)}" height="5" rx="2.5" fill="#fff"/>`;
    });
  };
  const block = 26 + 5 * 27 + 24;
  languages(byRepo, pad, lower, 'TOP 5 LANGUAGES BY REPO', 'r');
  languages(byCommit, narrow ? pad : pad + colW + colGap, narrow ? lower + block : lower, 'TOP 5 LANGUAGES BY COMMIT', 'c');

  // Commit hours, swept like a clock
  const hx = narrow ? pad : pad + 2 * (colW + colGap), hy = narrow ? lower + block * 2 : lower;
  const hBase = hy + 142, hMax = 88, hPitch = colW / 24, best = hours.indexOf(Math.max(...hours));
  const clock = (h) => `${String(h).padStart(2, '0')}:00`;
  const readout = (cls, h, note) => `<text class="${cls}" x="${hx}" y="${hy + 24}" ${SANS} font-size="13" fill="#d4d4d8">${note}${clock(h)} · ${hours[h]} ${hours[h] === 1 ? 'commit' : 'commits'}</text>`;
  body += title(hx, hy, 'COMMITS BY HOUR (UTC+7)');
  const sweep = 3, tickTime = 0.28;
  hours.forEach((count, h) => {
    const h0 = Math.max((count / Math.max(hours[best], 1)) * hMax, 1.5), t = sweep + h * tickTime;
    const x = hx + h * hPitch;
    body += `<rect x="${(x + 1).toFixed(1)}" y="${(hBase - h0).toFixed(1)}" width="${(hPitch - 2).toFixed(1)}" height="${h0.toFixed(1)}" rx="1.5" fill="${h === best ? '#fff' : '#6b6b73'}"/>`;
    between(`h${h}`, t, t + tickTime);
    still.push(`.h${h}`);
    body += `<g class="h${h}"><rect x="${x.toFixed(1)}" y="${hBase - hMax - 6}" width="${hPitch.toFixed(1)}" height="${hMax + 6}" fill="#fff" opacity=".14"/><rect x="${(x + 1).toFixed(1)}" y="${(hBase - h0).toFixed(1)}" width="${(hPitch - 2).toFixed(1)}" height="${h0.toFixed(1)}" rx="1.5" fill="#fff"/>${readout('', h, '')}</g>`;
  });
  animate('peak', [[0, 'opacity:1'], [sweep, 'opacity:1'], [sweep + 0.01, 'opacity:0'], [sweep + 24 * tickTime, 'opacity:0'], [sweep + 24 * tickTime + 0.01, 'opacity:1'], [LOOP, 'opacity:1']]);
  body += readout('peak', best, 'Most active at ');
  body += `<rect x="${hx.toFixed(1)}" y="${hBase}" width="${colW.toFixed(1)}" height="2" fill="#52525b"/>`;
  for (const h of [0, 6, 12, 18, 23]) body += `<text x="${(hx + (h + 0.5) * hPitch).toFixed(1)}" y="${hBase + 18}" ${SANS} font-size="11" fill="#a1a1aa" text-anchor="middle">${h}</text>`;

  const height = Math.round(hBase + 40);
  const summary = tiles.map(([label, value]) => `${label} ${value}`).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="GitHub stats. ${summary}. Most active at ${clock(best)}.">
<style>${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}${still.join()}{opacity:0}.knight{transform:translate(${last.x.toFixed(1)}px,${last.y.toFixed(1)}px)}.raise{transform:rotate(-88deg)}}</style>
<rect x=".75" y=".75" width="${width - 1.5}" height="${height - 1.5}" rx="15.25" fill="#0a0a0b" stroke="#303036" stroke-width="1.5"/>
${body}
</svg>
`;
}

const data = {
  tiles: readTiles(),
  months: byMonth(await fetchWeeks(user, token)),
  byRepo: readLanguages('1-repos-per-language'),
  byCommit: readLanguages('2-most-commit-language'),
  hours: readHours(),
  joined: find(card('0-profile-details'), />(Joined GitHub [^<]*)</, 'join date'),
};
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/stats.svg`, draw(data, false));
writeFileSync(`${outDir}/stats-mobile.svg`, draw(data, true));
console.log(JSON.stringify(data));
