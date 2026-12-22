// The maps, drawn as text. Only the top half is written down: the bottom half is the same turned half round, so both sides play the same map.
//   #  wall          h  high ground (r = ramp, the only way up): shoots further, hard to see up onto, and shots from below do less
//   w  swamp: slow   s  spring: heals anyone standing in it, even mid-map     A B  gates: when A is open B is shut, then they swap
//   E eye  M mine  G gun tower (lower case: on high ground)                   1 2  portal to its mirror image    x-X y-Y  portal pairs in one half
// Bigger maps are finer grids of the same shape, with more units on them.
const SIZE = {
  S: { cap: 6, start: 3, build: 9 },
  M: { cap: 16, start: 6, build: 4.2, speed: 1.3, range: 1.75, sight: 3.5, chase: 3.3, baseSight: 4.8, towerSight: 4.6, healR: 4.8, heart: 95, refill: 3, drain: 2.4, takeR: 1.15, gunR: 3.2, threat: 3.9 },
  L: { cap: 32, start: 10, build: 2.4, speed: 1.6, range: 2, sight: 4.2, chase: 4, baseSight: 6, towerSight: 5.6, healR: 6, heart: 180, refill: 5, drain: 4.5, takeR: 1.4, gunR: 4, threat: 4.7 },
  XL: { cap: 100, start: 24, build: 0.85, speed: 2.2, range: 2.5, sight: 5.6, chase: 5.2, baseSight: 8.5, towerSight: 8, healR: 8.5, heart: 520, refill: 14, drain: 13, takeR: 2, gunR: 6, threat: 6.2 },
};
const none = (w, n) => Array(n).fill('.'.repeat(w));
export const MAPS = [
  { name: 'Crossroads', size: 'S', tip: 'Take the eyes to see. Walls make chokes: fight in them when you are outnumbered', top: [...none(9, 3), '..#...#..', '..#...#..', '......#..', 'E..##....'] },
  { name: 'The Hill', size: 'S', mid: 'e', tip: 'One hill, four ramps, one eye. From the top you shoot further and take less from below, so climb it first or starve them off it', top: [...none(9, 3), '.#.....#.', '.#..r..#.', '...hhh...', '..rhhh...'] },
  { name: 'Back Door', size: 'S', tip: 'The portal by your base opens behind theirs, and theirs behind yours. Drop units on a portal to send them through', top: [...none(9, 3), '1..###...', '..#......', '.....#..E', '..######.'] },
  { name: 'Drawbridge', size: 'S', tip: 'Gates swap every 14 seconds: first the middle is open, then the sides. Be in the right place when they turn', top: [...none(9, 3), '...#.#...', 'E........', '.........', '#A##B##.#'] },
  { name: 'Hot Springs', size: 'S', tip: 'Units standing in a spring heal, even out here. Hold one and you never have to go home', top: [...none(9, 3), '..#...#..', '..#.#.#..', '....#....', 'ss..#..E.'] },
  { name: 'Gold Rush', size: 'M', tip: 'Each mine you hold builds your army 35% faster. One is near you, one is near them', top: [...none(14, 4), '..##......##..', '..#........#..', '..#..####..#..', 'M....####....E', '......##......', '.##........##.', '.##...##...##.'] },
  { name: 'Overlook', size: 'M', tip: 'Each side has a cliff over the road. Units up there outrange anything below. Go up by the ramps', top: [...none(14, 4), '....######....', 'hhhh......#...', 'hhehr.....#...', 'hhhh..##......', '.rr...##..##..', '..........##..', '###...........'] },
  { name: 'Crossfire', size: 'M', tip: 'Gun towers shoot whoever does not own them. Take one and push under its cover', top: [...none(14, 4), '...##....##...', '...##....##...', '..............', '.####....####.', '.....G........', '..............', '..#..####..#..'] },
  { name: 'The Bog', size: 'L', tip: 'Straight through the swamp is short but slow, and easy to shoot. The dry way round is longer', top: [...none(18, 5), '...####....####...', '..................', '..wwwwwwwwwwwwww..', '..wwwwwwwwwwwwww..', 'E.wwww##ww##wwww..', '..wwww##ww##wwww.M', '#.wwwwwwwwwwwwww.#', '..wwwwssww..wwww..', '..wwwwssww..wwww..'] },
  { name: 'Warp Gates', size: 'L', tip: 'Two mines sit in a walled vault that only portals reach. The other portals drop you by their base', top: [...none(18, 4), '....x........1....', '..................', '######......######', '..................', 'E.................', '......######......', '......#....#......', '......#.X..#......', '......#..M.#......', '......#....#......'] },
  { name: 'Open War', size: 'XL', tip: 'A hundred units a side. Send whole armies: cliffs, guns, mines and a spring in the middle', top: [...none(27, 6), '......###.........###......', '......###.........###......', '...........................', 'hhhhh......#####......M....', 'hhehhr.....#####...........', 'hhhhhr..............####...', 'hhhhh...wwwwww......####...', '..rr....wwwwww.............', '........wwwwww...####......', '#####............####......', '.................####......', '......G....................', '............sss.......#####', '...####.....sss............', '...####.....sss............'] },
].map((m) => build(m));
function build(m) {
  const w = m.top[0].length, full = [...m.top, ...[...m.top].reverse().map((r) => [...r].reverse().join(''))], h = full.length, towers = [], at = {}, portals = [];
  for (const r of m.top) if (r.length !== w) throw new Error(`${m.name}: row "${r}" is ${r.length} wide, not ${w}`);
  const KIND = { e: 'eye', m: 'mine', g: 'gun' }, rows = full.map((r, y) => [...r].map((c, x) => {
    const l = c.toLowerCase(); if (KIND[l]) { towers.push([x + 0.5, y + 0.5, KIND[l]]); return c === l ? 'h' : '.'; }
    if (/[12xXyY]/.test(c)) { (at[c] = at[c] || []).push([x, y]); return '.'; } return c; }).join(''));
  if (m.mid) towers.push([w / 2, h / 2, KIND[m.mid.toLowerCase()]]);
  for (const k of ['1', '2']) if (at[k]) portals.push(at[k]); for (const k of ['x', 'y']) if (at[k]) at[k].forEach((p, i) => portals.push([p, at[k.toUpperCase()][i]]));
  return { name: m.name, tip: m.tip, size: m.size, w, h, rows, towers, portals, rules: SIZE[m.size], doors: rows.some((r) => /[AB]/.test(r)) };
}
