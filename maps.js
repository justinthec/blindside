// The maps, drawn as text. Only the top half is written down: the bottom half is the same turned half round, so both sides play the same map.
//   #  wall          h  high ground (r = ramp, the only way up): shoots further, hard to see up onto, and shots from below do less
//   w  swamp: slow   s  spring: heals anyone standing in it, even mid-map     A B  gates: when A is open B is shut, then they swap
//   E eye  M mine  G gun tower (lower case: on high ground)                   1 2  portal to its mirror image    x-X y-Y  portal pairs in one half
// What makes a map worth playing here, measured from Crossroads (node mapstat.mjs, node mapsplit.mjs):
//   1. no straight road: a wall ahead makes you choose a side        2. several ways that keep joining up, so you can change your mind
//   3. prizes far apart, on the ways to attack: one group can't hold them all, so splitting your army must beat keeping it together
//   4. room for most of your army to fight side by side at the tightest point, and short walls    5. at most one special thing
const SIZE = {
  S: { cap: 6, start: 3, build: 9 },
  M: { cap: 12, start: 5, build: 5, speed: 1.35, range: 1.7, sight: 3.4, chase: 3.2, baseSight: 4.6, towerSight: 4.6, healR: 4.6, heart: 72, refill: 4, work: 0.13, workCost: 12.5, techCost: 1.35, drain: 1.8, takeR: 1.1, gunR: 3, threat: 3.8 },
  L: { cap: 30, start: 10, build: 2.4, speed: 1.75, range: 2, sight: 4.6, chase: 4, baseSight: 6, towerSight: 6.2, healR: 6, heart: 170, refill: 7, work: 0.13, workCost: 12.5, techCost: 1.35, drain: 4.5, takeR: 1.5, gunR: 4, threat: 4.7 },
  XL: { cap: 100, start: 24, build: 0.85, speed: 2.3, range: 2.5, sight: 6, chase: 5.2, baseSight: 8.5, towerSight: 8.5, healR: 8.5, heart: 520, refill: 20, work: 0.13, workCost: 12.5, techCost: 1.35, drain: 13, takeR: 2, gunR: 6, threat: 6.2 },
};
const none = (w, n) => Array(n).fill('.'.repeat(w));
export const MAPS = [
  { name: 'Crossroads', size: 'S', tip: 'Take the eyes to see. Walls make chokes: fight in them when you are outnumbered', top: [...none(9, 3), '..#...#..', '..#...#..', '......#..', 'E..##....'] },
  { name: 'Three Eyes', size: 'S', mid: 'E', tip: 'Three eyes, six units. You can not hold them all, so choose. Two beat one', top: [...none(9, 3), '..#...#..', '..#...#..', '......#..', '..###....', 'E........'] },
  { name: 'Outposts', size: 'S', tip: 'An eye by each home, and two at the edges. Every unit on guard is one less in the attack', top: [...none(9, 3), '.##...#..', '....E.#..', '......#..', 'E..##....'] },
  { name: 'Twin Peaks', size: 'S', tip: 'An eye on a hill at each edge. From the top you shoot further and take less from below', top: [...none(9, 3), '.##...#..', '......#..', 'rr....#..', 'eh.##..rr'] },
  { name: 'Hot Springs', size: 'S', tip: 'The gaps by the middle wall heal whoever stands in them. The eyes are out at the edges', top: [...none(9, 3), '..#...#..', '..#...#..', '......#..', 'E.s##s...'] },
  { name: 'Side Doors', size: 'S', tip: 'Drop units on a door to send them to the far side of the map. Show up on one flank, strike on the other', top: [...none(9, 3), '..#...#..', '..#...#..', '1.....#..', 'E..##....'] },
  { name: 'Gold Rush', size: 'M', tip: 'Each mine builds your army 35% faster. Yours is on your side, theirs on theirs: guard or raid?', top: [...none(16, 5), '...##......##...', '...##......##...', '...##......##...', '...##..M...##...', '...........##...', '.....####.......', 'E....####.......'] },
  { name: 'Crossfire', size: 'M', tip: 'Gun towers shoot whoever does not own them. Take theirs and that side of the map is yours', top: [...none(16, 5), '...##......##...', '...##......##...', '...##......##...', '...##......##.G.', '...........##...', '.....####.......', 'E....####.......'] },
  { name: 'Overlook', size: 'M', tip: 'A wide cliff at each edge with an eye on top. Climb it, or go round while they do', top: [...none(16, 5), '....#......##...', '....#......##...', '....#......##...', 'rrr........##...', 'hhh..####.......', 'ehh..####....rrr'] },
  { name: 'The Bog', size: 'L', tip: 'Swamp on one side is slow and easy to shoot, but it leads to the eye. The other side is dry, with a mine', top: [...none(22, 7), '.....##........##.....', 'wwwww##........##.....', 'wwwww##........##.....', 'wwwww##........##.....', 'wwwww##........##..M..', 'wwwww..........##.....', '...............##.....', '...............##.....', '.......#####..........', '.E.....#####..........'] },
  { name: 'Open War', size: 'XL', tip: 'A hundred units a side. A gun, a mine and an eye each, all far apart. Send whole armies', top: [...none(30, 9), '......###...........###.......', '......###...........###.......', 'wwwwww###...........###.......', 'wwwwww###...........###.......', 'wwwwww###.....G.....###.......', 'wwwwww###...........###.......', 'wwwwww###...........###.......', 'wwwwww..............###...M...', '....................###.......', '....................###.......', '....................###.......', '.........########.............', '.........########.............', '.E.......########.............'] },
].map((m) => build(m));
export function build(m) {
  const w = m.top[0].length, full = [...m.top, ...[...m.top].reverse().map((r) => [...r].reverse().join(''))], h = full.length, towers = [], at = {}, portals = [];
  for (const r of m.top) if (r.length !== w) throw new Error(`${m.name}: row "${r}" is ${r.length} wide, not ${w}`);
  const KIND = { e: 'eye', m: 'mine', g: 'gun' }, rows = full.map((r, y) => [...r].map((c, x) => {
    const l = c.toLowerCase(); if (KIND[l]) { towers.push([x + 0.5, y + 0.5, KIND[l]]); return c === l ? 'h' : '.'; }
    if (/[12xXyY]/.test(c)) { (at[c] = at[c] || []).push([x, y]); return '.'; } return c; }).join(''));
  if (m.mid) towers.push([w / 2, h / 2, KIND[m.mid.toLowerCase()]]);
  for (const k of ['1', '2']) if (at[k]) portals.push(at[k]); for (const k of ['x', 'y']) if (at[k]) at[k].forEach((p, i) => portals.push([p, at[k.toUpperCase()][i]]));
  return { name: m.name, tip: m.tip, size: m.size, w, h, rows, towers, portals, rules: SIZE[m.size], doors: rows.some((r) => /[AB]/.test(r)) };
}
