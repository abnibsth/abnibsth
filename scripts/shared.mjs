// Sprites: w white, g grey, d dark grey, k black
const COLORS = { w: '#ffffff', g: '#a1a1aa', d: '#52525b', k: '#0a0a0b' };
export const BODY = ['..www.........', '.wwwww........', '.ww.ggggg.....', '...ggggggg....', '...gwwwwwww...', '...gkkkkkkk...', '...gwwkwkww...', '...ggwwwwww...', '....ggggggg...', '..ddwwwwwgg...', '.dddwwkwwwg...', '.dddwkkkwwg...', 'dddwwwkwwwg...', 'ddd.wwkwww....', 'dd..ggggggg...'];
export const LEGS_A = ['....ggg.ggg...', '...gg.....gg..', '..ww.......ww.'];
export const LEGS_B = ['.....ggggg....', '......ggg.....', '......wwww....'];
export const SWORD = ['..d............', '..dwwwwwwwwwww.', 'ggdwwwwwwwwwwww', '..dggggggggggg.', '..d............'];
export const BUG = ['..w......w..', '...w....w...', '...wwwwww...', '..wwkwwkww..', 'w.wwwwwwww.w', '.wggwwwwggw.', '..wwwwwwww..', '.w.gwwwwg.w.', 'w..w....w..w'];

export function sprite(rows, size) {
  let out = '';
  rows.forEach((row, y) => {
    for (const { 0: run, index } of row.matchAll(/w+|g+|d+|k+/g)) {
      out += `<rect x="${index * size}" y="${y * size}" width="${run.length * size}" height="${size}" fill="${COLORS[run[0]]}"/>`;
    }
  });
  return out;
}

export const MONO = `font-family="ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',monospace"`;

// Contribution days of the last year, grouped by week.
export async function fetchWeeks(user, token) {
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
