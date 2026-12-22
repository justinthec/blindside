// Everything you can train, build and research. The keys follow StarCraft 2's Terran ones: Tender = SCV, Shrine = Barracks, Archive = Engineering Bay.
// Times in seconds, distances in map cells.
export const N = 112; // the map is N x N cells
export const ELEM = { fire: { beats: 'leaf', c: '#ff6a3d', name: 'Fire' }, leaf: { beats: 'water', c: '#5fdc6a', name: 'Leaf' }, water: { beats: 'fire', c: '#4aa8ff', name: 'Water' } };
export const STRONG = 1.5, WEAK = 0.75;
export const factor = (a, b) => (!a || !b || a === b ? 1 : ELEM[a].beats === b ? STRONG : WEAK);
export const UNITS = {
  tender: { name: 'Tender', key: 'S', does: 'Gathers crystal and essence, and raises buildings', ore: 50, flux: 0, supply: 1, time: 12, hp: 45, armor: 0, r: 0.38, speed: 3.9, sight: 8, worker: true, w: { dmg: 5, range: 0.6, cd: 1.4, kind: 'spark' } },
  ember: { name: 'Ember', key: 'A', elem: 'fire', does: 'Hound of molten rock. Fast, with a short burst of flame. Burns Thorns', ore: 75, flux: 0, supply: 1, time: 17, hp: 85, armor: 0, r: 0.52, speed: 3.6, sight: 8, w: { dmg: 9, range: 2.2, cd: 0.85, kind: 'flame' }, skill: 'surge' },
  thorn: { name: 'Thorn', key: 'R', elem: 'leaf', does: 'Walking tree with a long range bow. Also hits flyers. Drinks up Tides', ore: 75, flux: 25, supply: 2, time: 21, hp: 80, armor: 0, r: 0.55, speed: 3.0, sight: 10, w: { dmg: 13, range: 6, cd: 1.15, kind: 'dart', air: true } },
  tide: { name: 'Tide', key: 'D', elem: 'water', does: 'Living wave in stone armour. Tough front line. Puts out Embers', ore: 100, flux: 25, supply: 2, time: 23, hp: 165, armor: 1, r: 0.72, speed: 2.8, sight: 8, w: { dmg: 12, range: 3, cd: 1.2, kind: 'pulse' }, skill: 'bulwark' },
  quake: { name: 'Quake', key: 'S', does: 'A volcano on legs. Hurls rocks a very long way. They land where they were aimed, so watch the ground and step aside', ore: 150, flux: 125, supply: 4, time: 34, hp: 140, armor: 1, r: 0.98, speed: 2.1, sight: 9, w: { dmg: 42, range: 11, min: 3, cd: 2.6, kind: 'shell', splash: 1.7, fly: 1.15 } },
  kite: { name: 'Kite', key: 'V', does: 'Flies over cliffs. Good for scouting and picking off Tenders. Only Thorns, Kites and Sentinels can hit it', ore: 125, flux: 75, supply: 2, time: 28, hp: 110, armor: 0, r: 0.75, speed: 4.8, sight: 10, fly: true, w: { dmg: 11, range: 4.5, cd: 1.0, kind: 'bolt', air: true } },
};
export const BUILD = {
  core: { name: 'Heart', key: 'C', menu: 'B', does: 'The heart of a base. Calls Tenders, takes in crystal and essence, 14 supply', ore: 400, flux: 0, time: 70, hp: 1500, armor: 1, s: 5, sight: 10, supply: 14, trains: ['tender'], drop: true },
  relay: { name: 'Runestone', key: 'S', menu: 'B', does: '8 more supply, so you can keep calling guardians', ore: 100, flux: 0, time: 20, hp: 400, armor: 0, s: 2, sight: 7, supply: 8 },
  refinery: { name: 'Well', key: 'R', menu: 'B', does: 'Goes on a spring of essence. Three Tenders keep it busy', ore: 75, flux: 0, time: 21, hp: 500, armor: 1, s: 3, sight: 7, vent: true },
  foundry: { name: 'Shrine', key: 'B', menu: 'B', does: 'Calls Embers, Thorns and Tides', ore: 150, flux: 0, time: 40, hp: 1000, armor: 1, s: 3, sight: 8, needs: 'relay', trains: ['ember', 'thorn', 'tide'] },
  tower: { name: 'Sentinel', key: 'T', menu: 'B', does: 'Stone guard that shoots ground and air', ore: 125, flux: 0, time: 25, hp: 350, armor: 1, s: 2, sight: 10, needs: 'foundry', w: { dmg: 16, range: 7, cd: 0.9, kind: 'bolt', air: true } },
  lab: { name: 'Archive', key: 'E', menu: 'B', does: 'Stronger attacks, tougher hides and new abilities', ore: 125, flux: 75, time: 32, hp: 700, armor: 1, s: 3, sight: 7, needs: 'foundry', studies: ['weapons', 'plating', 'surge', 'bulwark'] },
  works: { name: 'Colossus Gate', key: 'F', menu: 'V', does: 'Calls Quakes and Kites', ore: 150, flux: 100, time: 42, hp: 1000, armor: 1, s: 3, sight: 8, needs: 'lab', trains: ['quake', 'kite'] },
};
export const TECH = {
  weapons: { name: 'Sharper elements', key: 'W', does: '+12% damage for the whole army', ore: 100, flux: 100, time: 70, max: 3 },
  plating: { name: 'Stoneskin', key: 'A', does: '+1 armour for the whole army', ore: 100, flux: 100, time: 70, max: 3 },
  surge: { name: 'Surge', key: 'T', does: 'Embers can Surge: 70% faster for 3 seconds', ore: 75, flux: 75, time: 50, max: 1 },
  bulwark: { name: 'Bulwark', key: 'G', does: 'Tides can raise a Bulwark: 65% less damage for 3 seconds', ore: 100, flux: 100, time: 60, max: 1 },
};
export const SKILL = { surge: { name: 'Surge', key: 'T', cd: 12, len: 3 }, bulwark: { name: 'Bulwark', key: 'G', cd: 18, len: 3 } };
export const START = { ore: 50, flux: 0, tenders: 12 }, MAXSUP = 140, ORE = 1500, FLUX = 2000, TRIP = { ore: 5, flux: 4 }, DIG = { ore: 2.6, flux: 1.7 }, AGGRO = 7.5;
export const DEF = (t) => UNITS[t] || BUILD[t];
