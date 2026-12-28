// Draws the animated Tech Stack "Inventory" panel. Logos are downloaded once and embedded in the image.
// Usage: node scripts/tech-stack.mjs <output dir>
// To add a technology: add it to GROUPS and run this again.
import { mkdirSync, writeFileSync } from 'node:fs';
import { BODY, LEGS_A, LEGS_B, MONO, SWORD, sprite } from './shared.mjs';

const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: node scripts/tech-stack.mjs <output dir>');
  process.exit(1);
}

// [name, icon]. Icons are skillicons.dev ids, or simple-icons ids with a color when skillicons has no such logo.
const GROUPS = {
  LANGUAGES: [['TypeScript', 'ts'], ['JavaScript', 'js'], ['Go', 'go'], ['PHP', 'php'], ['Dart', 'dart'], ['Rust', 'rust'], ['HTML5', 'html'], ['CSS3', 'css']],
  DATA: [['PostgreSQL', 'postgres'], ['MySQL', 'mysql'], ['SQLite', 'sqlite'], ['Firebase', 'firebase'], ['Supabase', 'supabase']],
  FRAMEWORKS: [['Next.js', 'nextjs'], ['React', 'react'], ['Laravel', 'laravel'], ['Flutter', 'flutter'], ['Node.js', 'nodejs'], ['Express', 'express'], ['Vite', 'vite']],
  STYLING: [['Tailwind', 'tailwind'], ['Bootstrap', 'bootstrap'], ['Figma', 'figma'], ['Canva', 'canva', '#00C4CC']],
  TOOLS: [['Git', 'git'], ['GitHub', 'github'], ['VS Code', 'vscode'], ['Postman', 'postman'], ['npm', 'npm'], ['PowerShell', 'powershell'], ['Laragon', 'laragon', '#2E9BDF'], ['Prettier', 'prettier', '#F7B93E'], ['FFmpeg', 'ffmpeg', '#5CB85C']],
  DEPLOY: [['Vercel', 'vercel'], ['Railway', 'railway', '#FFFFFF'], ['Docker', 'docker'], ['Netlify', 'netlify'], ['Cloudflare', 'cloudflare'], ['Nginx', 'nginx'], ['Caddy', 'caddy', '#3FA9E0'], ['GH Actions', 'githubactions']],
};
const WIDE = [['LANGUAGES', 'DATA'], ['FRAMEWORKS', 'STYLING'], ['TOOLS'], ['DEPLOY']];
const NARROW = [['LANGUAGES'], ['FRAMEWORKS'], ['DATA'], ['STYLING'], ['TOOLS'], ['DEPLOY']];

const LOOP = 18; // seconds
const OPEN = 1.7; // chest opens
const TOUR = [5.4, 16.2]; // cursor visits every item
const SANS = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"`;
const CHEST = {
  closed: ['................', '................', '................', '..gggggggggggg..', '.gddddddddddddg.', 'gddddddddddddddg', 'gddddddwwddddddg', 'wwwwwwwwwwwwwwww', 'gddddddwwddddddg', 'gddddddddddddddg', 'gddddddddddddddg', 'gggggggggggggggg'],
  open: ['..gggggggggggg..', '.gddddddddddddg.', 'gddddddddddddddg', 'gkkkkkkkkkkkkkkg', 'gkwkwwkwwkwwkwkg', 'gwwwwwwwwwwwwwwg', 'wwwwwwwwwwwwwwww', 'gddddddwwddddddg', 'gddddddwwddddddg', 'gddddddddddddddg', 'gddddddddddddddg', 'gggggggggggggggg'],
};

async function download(url) {
  const res = await fetch(url);
  const svg = await res.text();
  if (!res.ok || !svg.includes('<path')) throw new Error(`No logo at ${url} (${res.status})`);
  return svg;
}

async function logo(id, color) {
  let svg;
  if (color) {
    const source = await download(`https://cdn.jsdelivr.net/npm/simple-icons@13.21.0/icons/${id}.svg`);
    const path = source.match(/ d="([^"]+)"/)[1];
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="#242938"/><path transform="translate(10 10) scale(1.1667)" fill="${color}" d="${path}"/></svg>`;
  } else {
    svg = await download(`https://skillicons.dev/icons?i=${id}`);
  }
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function draw(logos, narrow) {
  const width = narrow ? 400 : 840, pad = narrow ? 20 : 24, inner = width - pad * 2;
  const px = 3, ground = 140, boxPad = 8, boxGap = 12, icon = 40, cellH = 68;
  let css = '', boxes = '', items = '', names = '';

  const pct = (t) => `${((t / LOOP) * 100).toFixed(2)}%`;
  const animate = (name, frames, ease = 'linear') => {
    css += `@keyframes ${name}{${frames.map(([t, p]) => `${pct(t)}{${p}}`).join('')}}.${name}{animation:${name} ${LOOP}s ${ease} infinite}`;
  };

  // Lay out the group boxes
  const slots = [];
  let y = ground + 24;
  for (const row of narrow ? NARROW : WIDE) {
    const count = row.reduce((n, g) => n + GROUPS[g].length, 0);
    const pitch = narrow ? (inner - boxPad * 2) / 6 : (inner - boxGap * (row.length - 1) - boxPad * 2 * row.length) / count;
    let x = pad, rowH = 0;
    for (const group of row) {
      const list = GROUPS[group], columns = narrow ? 6 : list.length;
      const boxW = narrow ? inner : list.length * pitch + boxPad * 2;
      const boxH = 30 + Math.ceil(list.length / columns) * cellH + 4;
      boxes += `<rect x="${x.toFixed(1)}" y="${y}" width="${boxW.toFixed(1)}" height="${boxH}" rx="10" fill="#121214" stroke="#303036"/><text x="${(x + 14).toFixed(1)}" y="${y + 20}" ${MONO} font-size="11" font-weight="700" letter-spacing=".5" fill="#a1a1aa">${group}</text>`;
      list.forEach(([name, id], i) => slots.push({
        name, id,
        x: x + boxPad + pitch * ((i % columns) + 0.5),
        y: y + 30 + Math.floor(i / columns) * cellH + icon / 2,
      }));
      x += boxW + boxGap;
      rowH = Math.max(rowH, boxH);
    }
    y += rowH + boxGap;
  }
  const height = Math.round(y - boxGap + 24);

  // Loot flies from the chest into its slot, then rests there
  const chest = { x: width / 2, y: ground - 30 };
  const step = (TOUR[1] - TOUR[0]) / slots.length;
  const cursor = [];
  slots.forEach((slot, i) => {
    const t = OPEN + 0.1 + i * 0.06, dx = chest.x - slot.x, dy = chest.y - slot.y;
    const at = (x, yy, s, o) => `transform:translate(${x.toFixed(1)}px,${yy.toFixed(1)}px) scale(${s});opacity:${o}`;
    animate(`i${i}`, [
      [0, at(dx, dy, 0.2, 0)], [t, at(dx, dy, 0.2, 0)], [t + 0.05, at(dx, dy, 0.3, 1)],
      [t + 0.35, at(dx * 0.6, dy - 34, 0.8, 1)], [t + 0.8, at(0, 0, 1.15, 1)], [t + 0.95, at(0, 0, 1, 1)],
      [LOOP - 0.8, at(0, 0, 1, 1)], [LOOP - 0.4, at(0, 0, 0.6, 0)], [LOOP, at(dx, dy, 0.2, 0)],
    ]);
    const image = `<image href="${logos[slot.id]}" x="${-icon / 2}" y="${-icon / 2}" width="${icon}" height="${icon}"/>`;
    items += `<g transform="translate(${slot.x.toFixed(1)} ${slot.y})"><rect x="-20" y="-20" width="40" height="40" rx="9" fill="#1a1a1d"/><g class="i${i}">${image}</g></g>`;
    boxes += `<text x="${slot.x.toFixed(1)}" y="${slot.y + 35}" ${SANS} font-size="11" fill="#d4d4d8" text-anchor="middle">${slot.name}</text>`;

    const from = TOUR[0] + i * step, spot = `transform:translate(${slot.x.toFixed(1)}px,${slot.y}px)`;
    cursor.push([from, `${spot};opacity:1`], [from + step - 0.06, `${spot};opacity:1`]);
    animate(`n${i}`, [[0, 'opacity:0'], [from - 0.01, 'opacity:0'], [from, 'opacity:1'], [from + step - 0.02, 'opacity:1'], [from + step - 0.01, 'opacity:0'], [LOOP, 'opacity:0']]);
    names += `<text class="n${i}" x="${width - pad}" y="38">EQUIP: ${slot.name}</text>`;
  });
  const off = (p) => p.replace('opacity:1', 'opacity:0');
  animate('cursor', [[0, off(cursor[0][1])], [TOUR[0] - 0.01, off(cursor[0][1])], ...cursor, [TOUR[1], off(cursor.at(-1)[1])], [LOOP, off(cursor.at(-1)[1])]]);
  animate('total', [[0, 'opacity:1'], [TOUR[0] - 0.02, 'opacity:1'], [TOUR[0] - 0.01, 'opacity:0'], [TOUR[1], 'opacity:0'], [TOUR[1] + 0.01, 'opacity:1'], [LOOP, 'opacity:1']]);

  // Knight walks in, opens the chest, celebrates, walks off
  const stop = chest.x - 96, x = (v) => `transform:translateX(${v}px)`;
  animate('knight', [[0, x(-70)], [1.4, x(stop)], [16.4, x(stop)], [17.7, x(-70)], [LOOP, x(-70)]]);
  animate('flip', [[0, 'transform:scaleX(1)'], [16.39, 'transform:scaleX(1)'], [16.4, 'transform:scaleX(-1)'], [17.8, 'transform:scaleX(-1)'], [17.81, 'transform:scaleX(1)'], [LOOP, 'transform:scaleX(1)']]);
  const hops = [[0, 'transform:translateY(0)'], [OPEN + 0.3, 'transform:translateY(0)']];
  for (let k = 0; k < 5; k++) hops.push([OPEN + 0.5 + k * 0.5, 'transform:translateY(-16px)'], [OPEN + 0.75 + k * 0.5, 'transform:translateY(0)']);
  animate('hop', [...hops, [LOOP, 'transform:translateY(0)']]);
  const turn = (a) => `transform:rotate(${a}deg)`;
  animate('sword', [[0, turn(-50)], [1.4, turn(-50)], [1.55, turn(-95)], [OPEN, turn(15)], [OPEN + 0.3, turn(-88)], [4.8, turn(-88)], [5.1, turn(-50)], [LOOP, turn(-50)]]);
  animate('shut', [[0, 'opacity:1'], [OPEN, 'opacity:1'], [OPEN + 0.01, 'opacity:0'], [LOOP - 0.4, 'opacity:0'], [LOOP - 0.39, 'opacity:1'], [LOOP, 'opacity:1']]);
  animate('ajar', [[0, 'opacity:0'], [OPEN, 'opacity:0'], [OPEN + 0.01, 'opacity:1'], [LOOP - 0.4, 'opacity:1'], [LOOP - 0.39, 'opacity:0'], [LOOP, 'opacity:0']]);
  css += '@keyframes la{0%,49.9%{opacity:1}50%,100%{opacity:0}}@keyframes lb{0%,49.9%{opacity:0}50%,100%{opacity:1}}.la{animation:la .4s infinite}.lb{animation:lb .4s infinite}';
  // Legs only move while walking
  animate('walk', [[0, 'opacity:1'], [1.4, 'opacity:1'], [1.41, 'opacity:0'], [16.39, 'opacity:0'], [16.4, 'opacity:1'], [LOOP, 'opacity:1']]);
  animate('stand', [[0, 'opacity:0'], [1.4, 'opacity:0'], [1.41, 'opacity:1'], [16.39, 'opacity:1'], [16.4, 'opacity:0'], [LOOP, 'opacity:0']]);
  // Sparkles over the open chest
  let sparks = '';
  for (let i = 0; i < 8; i++) {
    const dx = (i - 3.5) * 13, life = 1.6 + (i % 3) * 0.4;
    css += `@keyframes k${i}{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(${(dx * 0.6).toFixed(1)}px,-${44 + (i % 4) * 9}px);opacity:0}}.k${i}{animation:k${i} ${life}s linear infinite}`;
    sparks += `<rect class="k${i}" x="${(chest.x + dx * 0.6).toFixed(1)}" y="${ground - 34}" width="${3 + (i % 2)}" height="${3 + (i % 2)}" fill="#fff"/>`;
  }
  const chestAt = (rows) => `<g transform="translate(${chest.x - 32} ${ground - 48})">${sprite(rows, 4)}</g>`;
  const legs = (rows) => `<g transform="translate(0 ${15 * px})">${sprite(rows, px)}</g>`;

  const every = Object.entries(GROUPS).map(([g, list]) => `${g.toLowerCase()}: ${list.map(([n]) => n).join(', ')}`).join('; ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Tech stack. ${every}.">
<style>${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.cursor,.shut,.walk,[class^="n"],[class^="k"]:not(.knight){opacity:0}.knight{transform:translateX(${stop}px)}.sword{transform:rotate(-88deg)}}</style>
<defs><clipPath id="card"><rect width="${width}" height="${height}" rx="16"/></clipPath></defs>
<g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="#0a0a0b"/>
<g ${MONO} font-size="13" font-weight="700" fill="#fff"><text x="${pad}" y="38">INVENTORY</text><g text-anchor="end">${names}<text class="total" x="${width - pad}" y="38">${slots.length} ITEMS</text></g></g>
<rect y="${ground}" width="${width}" height="2" fill="#52525b"/>
<g class="shut">${chestAt(CHEST.closed)}</g><g class="ajar">${chestAt(CHEST.open)}${sparks}</g>
<g transform="translate(0 ${ground - 18 * px})"><g class="knight"><g class="hop"><g class="flip" style="transform-origin:${7 * px}px 0"><g class="walk"><g class="la">${legs(LEGS_A)}</g><g class="lb">${legs(LEGS_B)}</g></g><g class="stand">${legs(LEGS_A)}</g>${sprite(BODY, px)}<g transform="translate(${10 * px} ${11 * px})"><g class="sword"><g transform="translate(-3 -7.5)">${sprite(SWORD, px)}</g></g></g></g></g></g></g>
${boxes}
${items}
<g class="cursor"><rect x="-24" y="-24" width="48" height="48" rx="12" fill="none" stroke="#fff" stroke-width="2.5"/></g>
</g><rect x=".75" y=".75" width="${width - 1.5}" height="${height - 1.5}" rx="15.25" fill="none" stroke="#303036" stroke-width="1.5"/>
</svg>
`;
}

const all = Object.values(GROUPS).flat();
const logos = Object.fromEntries(await Promise.all(all.map(async ([, id, color]) => [id, await logo(id, color)])));
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/tech-stack.svg`, draw(logos, false));
writeFileSync(`${outDir}/tech-stack-mobile.svg`, draw(logos, true));
console.log(`${all.length} technologies drawn`);
