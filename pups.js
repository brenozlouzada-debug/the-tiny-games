// pups.js — Snug Pups
// A packing puzzle with sleepy dogs. Every breed is its own shape: a long dachshund, a pug curled into a square,
// a beagle lying in an L with its head up. Drag the dogs into the box and tap one to turn it. Every dog has to fit,
// with no gaps left on the blanket. Each level is built from a real answer, so it can always be done. A hint puts
// one dog where it goes, but costs a star. New breeds join as the boxes get bigger (25 in all).
import { Game, TAU, FONT, clamp, lerp, roundRectPath, easeOutBack, seeded } from './kit.js';

const W = 360;
const H = 640;
const BOX_TOP = 80;
const DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // right, down, left, up
const INK = '#3a2414';

// Each breed: its cells ([row, col]), where its head is (and which way it faces), where its tail is, any legs
// stretched out, and how it looks. pals are its coat colours; a second dog of the same breed wears the second one.
// A pal can give the head its own colour (head) and a tan for markings (tan); patches are big coloured patches on
// the body ([row, col, size]). No two breeds lie in the same shape, even turned round.
export const BREEDS = [
  {
    id: 'pug', name: 'Pug', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], head: [1, 0, 2], tail: [0, 1, 0],
    ears: 'fold', tail_: 'curl', snout: 'flat', face: 'mask', headR: 0.4,
    pals: [{ fur: '#e8cfa0', dark: '#2e2622', light: '#f6e6c8', nose: '#1a1412' }, { fur: '#3a3434', dark: '#161414', light: '#6a6262', nose: '#0a0808' }],
  },
  {
    id: 'pom', name: 'Pomeranian', cells: [[0, 0], [0, 1]], head: [0, 0, 2], tail: [0, 1, 0],
    ears: 'small', tail_: 'plume', face: 'plain', fluffy: true, headR: 0.39,
    pals: [{ fur: '#f2a54a', dark: '#d8842c', light: '#ffe2b4', nose: '#2a1a10' }, { fur: '#f6f1e8', dark: '#ddd3c4', light: '#ffffff', nose: '#2a2420' }],
  },
  {
    id: 'corgi', name: 'Corgi', cells: [[0, 0], [0, 1], [0, 2]], head: [0, 0, 2], tail: [0, 2, 0],
    ears: 'prick', tail_: 'stub', face: 'blaze', coat: ['collar'],
    pals: [{ fur: '#e89a48', dark: '#c47a32', light: '#fff6ea', nose: '#2a1a10' }, { fur: '#3a2c26', dark: '#1e1612', light: '#fff6ea', nose: '#120c0a' }],
  },
  {
    id: 'dachs', name: 'Dachshund', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], head: [0, 0, 2], tail: [0, 3, 0],
    ears: 'flop', tail_: 'thin', snout: 'long', face: 'plain',
    pals: [{ fur: '#b0612c', dark: '#7c3e1a', light: '#d89464', nose: '#2a140a' }, { fur: '#2e2420', dark: '#1a1412', light: '#c47c42', nose: '#100a08' }],
  },
  {
    id: 'chi', name: 'Chihuahua', cells: [[0, 0]], head: [0, 0, 2], tail: [0, 0, 0],
    ears: 'big', tail_: 'curl', face: 'plain', headR: 0.33, headOff: 0.1,
    pals: [{ fur: '#ecc690', dark: '#c48d52', light: '#fbecd4', nose: '#3a2416' }, { fur: '#4a3a32', dark: '#2a1f1a', light: '#d8a878', nose: '#1a1210' }],
  },
  {
    id: 'beagle', name: 'Beagle', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], head: [0, 0, 3], tail: [1, 2, 0],
    ears: 'flop', tail_: 'wag', tip: true, face: 'blaze', coat: ['cape', 'collar'],
    pals: [{ fur: '#cd8c4a', dark: '#2e2420', light: '#fbf4ea', nose: '#2a1a10', ear: '#9a5a2a' }],
  },
  {
    id: 'frenchie', name: 'French bulldog', cells: [[0, 0], [1, 0], [1, 1]], head: [0, 0, 3], tail: [1, 1, 0],
    ears: 'bat', tail_: 'stub', snout: 'flat', face: 'mask', headR: 0.39,
    pals: [{ fur: '#dcbc8e', dark: '#3a302a', light: '#f0e2c6', nose: '#221a16' }, { fur: '#46403f', dark: '#1e1b1b', light: '#8a8486', nose: '#111111' }],
  },
  {
    id: 'shiba', name: 'Shiba', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], head: [0, 2, 0], tail: [1, 0, 2],
    ears: 'prick', tail_: 'plume', face: 'cheeks', coat: ['collar'],
    pals: [{ fur: '#e48a3c', dark: '#c06a22', light: '#fbeedc', nose: '#2a1a10' }, { fur: '#2e2624', dark: '#1a1412', light: '#ecceaa', nose: '#100a08' }],
  },
  {
    id: 'poodle', name: 'Poodle', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], head: [0, 0, 2], tail: [0, 2, 0], legs: [[1, 1, 1]],
    ears: 'flop', tail_: 'pom', face: 'plain', coat: ['curly'], fluffy: true,
    pals: [{ fur: '#f6f0e6', dark: '#e0d4c2', light: '#ffffff', nose: '#2a2420', ear: '#ece2d2' }, { fur: '#dc9c6a', dark: '#b87a4a', light: '#f2caa6', nose: '#3a2418', ear: '#c88654' }],
  },
  {
    id: 'husky', name: 'Husky', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]], head: [2, 0, 1], tail: [0, 1, 0],
    ears: 'prick', tail_: 'plume', face: 'cap', coat: ['cape'], eye: '#5ab4ec', fluffy: true,
    pals: [{ fur: '#f4f4f6', dark: '#5c6474', light: '#ffffff', nose: '#1e1e22' }, { fur: '#f6eee4', dark: '#9c5c34', light: '#ffffff', nose: '#3a2214' }],
  },
  {
    id: 'dalma', name: 'Dalmatian', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], head: [0, 0, 2], tail: [0, 3, 0], legs: [[1, 3, 1]],
    ears: 'flop', tail_: 'thin', face: 'spots', coat: ['spots'],
    pals: [{ fur: '#faf8f4', dark: '#24201e', light: '#ffffff', nose: '#24201e', ear: '#3a3330' }],
  },
  {
    id: 'collie', name: 'Border collie', cells: [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3]], head: [0, 0, 2], tail: [1, 3, 0],
    ears: 'semi', tail_: 'wag', tip: true, snout: 'long', face: 'blaze', coat: ['collar'],
    pals: [{ fur: '#2a2628', dark: '#141213', light: '#ffffff', nose: '#111111' }, { fur: '#8a5432', dark: '#5a3420', light: '#ffffff', nose: '#2a1810' }],
  },
  {
    id: 'grey', name: 'Greyhound', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], head: [0, 0, 2], tail: [0, 4, 0],
    ears: 'fold', tail_: 'thin', snout: 'long', face: 'plain', slim: true, headR: 0.32,
    pals: [{ fur: '#a2a2ae', dark: '#7c7c88', light: '#e8e8f0', nose: '#222222' }, { fur: '#dbb88e', dark: '#b8926a', light: '#f4e8d6', nose: '#2a1a10' }],
  },
  {
    id: 'lab', name: 'Labrador', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], head: [0, 0, 2], tail: [1, 2, 0], legs: [[1, 0, 2]],
    ears: 'flop', tail_: 'wag', face: 'plain', headR: 0.4,
    pals: [{ fur: '#ecc67e', dark: '#cfa058', light: '#f8e0ae', nose: '#3a2416', ear: '#d8aa64' }, { fur: '#3a2a22', dark: '#22180f', light: '#6a4a36', nose: '#120c08', ear: '#2a1e16' }],
  },
  {
    id: 'golden', name: 'Golden retriever', cells: [[0, 0], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3]], head: [0, 0, 3], tail: [1, 3, 0], legs: [[0, 3, 3]],
    ears: 'flop', tail_: 'plume', face: 'plain', fluffy: true, headR: 0.4,
    pals: [{ fur: '#e2a650', dark: '#c4862e', light: '#f6d494', nose: '#2a1a10', ear: '#cc8c3a' }],
  },
  {
    id: 'jack', name: 'Jack Russell terrier', cells: [[0, 2], [1, 0], [1, 1], [1, 2]], head: [0, 2, 3], tail: [1, 0, 2],
    ears: 'fold', tail_: 'wag', face: 'patches', patches: [[1, 0, 0.36]],
    pals: [{ fur: '#faf7f2', dark: '#bc7a3e', light: '#ffffff', nose: '#2a1a12', ear: '#bc7a3e' }, { fur: '#faf7f2', dark: '#2e2622', light: '#ffffff', nose: '#1a1210', ear: '#2e2622' }],
  },
  {
    id: 'shihtzu', name: 'Shih Tzu', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], head: [0, 0, 2], tail: [1, 2, 0],
    ears: 'long', tail_: 'plume', snout: 'flat', face: 'blaze', fluffy: true, bow: '#ff6f9c', headR: 0.41,
    pals: [{ fur: '#f8f1e6', head: '#d6a15c', dark: '#c08a48', light: '#fffaf2', nose: '#2a1a14', ear: '#c48e4c' }, { fur: '#f6f2ec', head: '#3a3434', dark: '#2a2626', light: '#ffffff', nose: '#111111', ear: '#2e2a2a' }],
  },
  {
    id: 'bulldog', name: 'Bulldog', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 1]], head: [2, 1, 1], tail: [0, 0, 2],
    ears: 'fold', tail_: 'stub', snout: 'flat', face: 'jowls', patches: [[0, 0, 0.42]], headR: 0.44,
    pals: [{ fur: '#f6efe4', dark: '#cc8e52', light: '#fffaf2', nose: '#2a1c16', ear: '#cc8e52' }, { fur: '#d9a467', dark: '#a8743e', light: '#f6e6cc', nose: '#1e1410', ear: '#a8743e' }],
  },
  {
    id: 'cavalier', name: 'Cavalier King Charles spaniel', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], head: [0, 0, 3], tail: [2, 2, 0],
    ears: 'long', tail_: 'plume', face: 'blaze', fluffy: true, patches: [[1, 0, 0.36], [2, 2, 0.4]],
    pals: [{ fur: '#faf5ee', head: '#b8662e', dark: '#b8662e', light: '#ffffff', nose: '#2a1610', ear: '#a45624' }, { fur: '#faf5ee', head: '#2a2422', dark: '#2a2422', light: '#ffffff', nose: '#111111', ear: '#241e1c' }],
  },
  {
    id: 'gsd', name: 'German shepherd', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1]], head: [0, 0, 2], tail: [0, 3, 0], legs: [[1, 1, 1]],
    ears: 'prick', tail_: 'wag', snout: 'long', face: 'muzzle', coat: ['cape'],
    pals: [{ fur: '#c8874a', dark: '#2a2220', light: '#e8c08a', nose: '#141010', ear: '#3a2e28' }, { fur: '#a85a2c', dark: '#1e1816', light: '#d89060', nose: '#111111', ear: '#2a2220' }],
  },
  {
    id: 'basset', name: 'Basset hound', cells: [[0, 2], [0, 3], [1, 0], [1, 1], [1, 2]], head: [1, 0, 2], tail: [0, 3, 0],
    ears: 'long', tail_: 'wag', tip: true, snout: 'long', face: 'blaze', coat: ['cape', 'collar'],
    pals: [{ fur: '#c88848', dark: '#2a2220', light: '#fbf6ee', nose: '#1e1410', ear: '#a8682e' }, { fur: '#e6c286', dark: '#d2a45c', light: '#fbf6ee', nose: '#2a1a10', ear: '#cc9a52' }],
  },
  {
    id: 'schnauzer', name: 'Schnauzer', cells: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]], head: [2, 1, 1], tail: [0, 1, 3], legs: [[0, 0, 2], [0, 2, 0]],
    ears: 'semi', tail_: 'stub', snout: 'long', face: 'beard',
    pals: [{ fur: '#8c8e94', dark: '#5e6066', light: '#eceae6', nose: '#141414', ear: '#6e7076' }, { fur: '#2c2c30', dark: '#1a1a1c', light: '#d6d6da', nose: '#0c0c0c', ear: '#26262a' }],
  },
  {
    id: 'bernese', name: 'Bernese mountain dog', cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]], head: [0, 1, 3], tail: [2, 1, 1], legs: [[1, 0, 2], [1, 2, 0]],
    ears: 'flop', tail_: 'wag', tip: true, face: 'berner', coat: ['collar'], headR: 0.42,
    pals: [{ fur: '#221d1c', dark: '#151212', light: '#fbf7f2', nose: '#0c0a0a', ear: '#1c1817', tan: '#b8642e' }],
  },
  {
    id: 'saint', name: 'Saint Bernard', cells: [[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2]], head: [1, 0, 2], tail: [0, 3, 0],
    ears: 'flop', tail_: 'wag', tip: true, face: 'blaze', coat: ['cape', 'collar'], headR: 0.44,
    pals: [{ fur: '#f8f2ea', head: '#b0602c', dark: '#b0602c', light: '#fffaf4', nose: '#1e1410', ear: '#8a4620' }, { fur: '#f8f2ea', head: '#c87a3a', dark: '#c87a3a', light: '#fffaf4', nose: '#2a1a10', ear: '#9a5a2a' }],
  },
  {
    id: 'dane', name: 'Great Dane', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 1]], head: [0, 0, 2], tail: [0, 4, 0], legs: [[1, 1, 1]],
    ears: 'fold', tail_: 'thin', snout: 'long', face: 'mask', slim: true, headR: 0.36,
    pals: [{ fur: '#d8ac72', dark: '#2a221e', light: '#f0d6ac', nose: '#141010' }, { fur: '#6c7480', dark: '#464c54', light: '#a2aab4', nose: '#22262a' }],
  },
];

// the cells of a breed turned k quarter-turns clockwise, moved so the top-left is 0, 0
const norm = (cells) => {
  let r0 = Infinity, c0 = Infinity;
  for (const [r, c] of cells) { r0 = Math.min(r0, r); c0 = Math.min(c0, c); }
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const turn = (cells, k) => {
  let out = cells;
  for (let i = 0; i < k; i++) out = out.map(([r, c]) => [c, -r]);
  return norm(out);
};
const keyOf = (cells) => cells.map((p) => p.join(',')).join(';');

// the body is drawn as rounded squares joined by bridges, so a dog of any shape is one soft blob
function bodyPieces(B, pad) {
  const p = pad ?? (B.slim ? 0.18 : 0.07), out = [];
  const has = (r, c) => B.cells.some((q) => q[0] === r && q[1] === c);
  for (const [r, c] of B.cells) {
    out.push([c + p, r + p, 1 - 2 * p, 1 - 2 * p, Math.max(0.1, 0.42 - p * 0.4)]);
    if (has(r, c + 1)) out.push([c + 0.5, r + p, 1, 1 - 2 * p, 0]);
    if (has(r + 1, c)) out.push([c + p, r + 0.5, 1 - 2 * p, 1, 0]);
    if (has(r, c + 1) && has(r + 1, c) && has(r + 1, c + 1)) out.push([c + 0.5, r + 0.5, 1, 1, 0]);
  }
  return out;
}
for (const B of BREEDS) {
  B.size = B.cells.length;
  B.w = Math.max(...B.cells.map((p) => p[1])) + 1;
  B.h = Math.max(...B.cells.map((p) => p[0])) + 1;
  B.rots = [0, 1, 2, 3].map((k) => turn(B.cells, k));
  B.orients = [];
  const seen = new Set();
  B.rots.forEach((cells, k) => {
    const key = keyOf(cells);
    if (!seen.has(key)) {
      seen.add(key);
      B.orients.push({ k, cells });
    }
  });
  B.pieces = bodyPieces(B);
  B.cape = bodyPieces({ ...B, slim: false }, 0.22);
  B.inner = bodyPieces(B, (B.slim ? 0.18 : 0.07) + 0.08);
  // the line down the middle of the back, for capes and saddles
  B.spine = [];
  for (const [r, c] of B.cells) {
    for (const [r2, c2] of B.cells) if ((r2 === r && c2 === c + 1) || (r2 === r + 1 && c2 === c)) B.spine.push([c + 0.5, r + 0.5, c2 + 0.5, r2 + 0.5]);
  }
}
const BY_ID = Object.fromEntries(BREEDS.map((b) => [b.id, b]));

// 30 boxes: rows, columns, toys already lying in the box, and a name
const LEVELS = [
  [2, 3, 0, 'First nap'], [3, 3, 0, 'Pug and pals'], [3, 4, 0, 'Long dog'], [3, 4, 1, 'Squeaky toy'], [4, 4, 0, 'Snuggle square'],
  [4, 4, 1, 'Ball in the way'], [4, 5, 0, 'Lazy Sunday'], [4, 5, 1, 'Fluffy tail'], [4, 5, 2, 'Bone zone'], [5, 5, 0, 'Spotty'],
  [5, 5, 1, 'Puppy pile'], [5, 5, 2, 'Nose to tail'], [5, 6, 0, 'Sunbeam'], [5, 6, 1, 'Zoomies'], [5, 6, 2, 'Rainy day'],
  [6, 6, 0, 'Big friends'], [6, 6, 1, 'Belly rubs'], [6, 6, 2, 'Golden hour'], [5, 7, 2, 'Long nap'], [6, 7, 1, 'Snack time'],
  [6, 7, 2, 'Couch potatoes'], [6, 7, 3, 'Toy chest'], [7, 7, 2, 'Sleepy heads'], [7, 7, 3, 'Paws in'], [6, 8, 2, 'Stretch out'],
  [7, 8, 2, 'Dog pile'], [7, 8, 3, 'Snore chorus'], [7, 8, 4, 'Wiggle room'], [8, 8, 3, 'Whole pack'], [8, 8, 4, 'Top dog'],
].map(([r, c, toys, name]) => ({ r, c, toys, name }));
// the level where each breed first shows up
const UNLOCK = {
  pug: 0, pom: 0, corgi: 1, dachs: 2, chi: 2, beagle: 3, frenchie: 4, shiba: 5, poodle: 6, husky: 7, jack: 8, dalma: 9, shihtzu: 10,
  collie: 11, bulldog: 12, grey: 13, cavalier: 14, lab: 15, gsd: 16, golden: 17, basset: 18, schnauzer: 19, bernese: 20, saint: 22, dane: 24,
};
const BLANKETS = [['#8fc4e8', '#6fa8d4'], ['#f2a7b6', '#dc8a9c'], ['#a9d9a0', '#88c27e'], ['#c9b4ee', '#ab94d8'], ['#f6d27c', '#e2b65a'], ['#9ad8d2', '#74c0b8']];

function weightOf(B, i, fresh) {
  let w = [0, 0.35, 0.7, 1, 1.15, 1.1, 1][B.size];
  if (B.size <= 2) w *= Math.max(0.2, 1 - i / 16);
  if (B.size >= 5) w *= Math.min(1.6, 0.6 + i / 14);
  return fresh ? w * 5 : w;
}

// Build a level by filling the box with dogs for real (a search that backs up when it gets stuck), so there is
// always an answer. The same level number always comes out the same.
const levelCache = new Map();
// how long one try may search before giving up and starting again with a different shuffle (short tries are faster
// than one long one when a box is hard to fill)
const NODE_CAP = 5000;
export function makeLevel(i) {
  if (levelCache.has(i)) return levelCache.get(i);
  const P = LEVELS[i], R = P.r, C = P.c;
  const pool = BREEDS.filter((b) => UNLOCK[b.id] <= i);
  const fresh = pool.filter((b) => UNLOCK[b.id] === i);
  const weight = new Map(pool.map((b) => [b, weightOf(b, i, fresh.includes(b))]));
  let out = null;
  for (let attempt = 0; attempt < 80 && !out; attempt++) {
    const rnd = seeded(9001 + i * 7919 + attempt * 31337);
    const grid = new Int16Array(R * C).fill(-1);
    const toys = [];
    for (let n = 0; toys.length < P.toys && n < 300; n++) {
      const r = (rnd() * R) | 0, c = (rnd() * C) | 0;
      if (grid[r * C + c] !== -1 || toys.some((t) => Math.abs(t.r - r) + Math.abs(t.c - c) < 3)) continue;
      grid[r * C + c] = -2;
      toys.push({ r, c, kind: (rnd() * 4) | 0, wig: 0 });
    }
    const free = R * C - toys.length;
    const maxDogs = Math.max(2, Math.ceil(free / 2.8));
    const used = new Map(), sol = [];
    let nodes = 0;
    const solve = () => {
      if (++nodes > NODE_CAP) return false;
      const k = grid.indexOf(-1);
      if (k < 0) return sol.length >= 2 && fresh.every((b) => used.get(b)) && new Set(sol.map((s) => s.b)).size >= 2;
      if (sol.length >= maxDogs) return false;
      const r0 = (k / C) | 0, c0 = k % C;
      const cand = [];
      for (const b of pool) {
        if ((used.get(b) || 0) >= (b.size <= 2 ? 1 : 2)) continue;
        for (const o of b.orients) cand.push({ b, o, key: Math.pow(rnd(), 1 / weight.get(b)) });
      }
      cand.sort((a, b) => b.key - a.key);
      for (const { b, o } of cand) {
        const dr = r0 - o.cells[0][0], dc = c0 - o.cells[0][1];
        let ok = true;
        for (const [r, c] of o.cells) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr >= R || cc < 0 || cc >= C || grid[rr * C + cc] !== -1) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        for (const [r, c] of o.cells) grid[(r + dr) * C + c + dc] = sol.length;
        sol.push({ b: BREEDS.indexOf(b), k: o.k, r: dr, c: dc });
        used.set(b, (used.get(b) || 0) + 1);
        if (solve()) return true;
        sol.pop();
        used.set(b, used.get(b) - 1);
        for (const [r, c] of o.cells) grid[(r + dr) * C + c + dc] = -1;
      }
      return false;
    };
    if (solve()) out = { R, C, toys, sol, name: P.name, fresh: fresh.map((b) => b.name), seed: 77 + i * 31 };
  }
  levelCache.set(i, out);
  return out;
}
export const LEVEL_COUNT = LEVELS.length;

// how bright a colour is, 0 to 1, so eyes on a dark coat can be drawn light
const bright = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
};
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default class PupsGame extends Game {
  constructor(env) {
    super(env, { id: 'pups', bg: '#c48c56' });
    this.prog = this.load('progress', { stars: [] });
    this.level = 0;
    this.L = null;
    this.dogs = [];
    this.toys = [];
    this.zs = [];
    this.grab = null;
    this.held = null;
    this.ghost = null;
    this.won = 0;
  }

  init() {
    this.env.hud.set([['level', 'Level', 1], ['dogs', 'Snug', '0/0'], ['stars', 'Stars', this.totalStars()]]);
  }

  totalStars() {
    return this.prog.stars.reduce((a, b) => a + (b || 0), 0);
  }

  intro() {
    const going = this.L && !this.won && this.dogs.length;
    this.held = null;
    this.grab = null;
    this.ghost = null;
    if (going) this.layoutTray();
    this.showLevels({
      kicker: 'Puzzle',
      title: 'Snug Pups',
      steps: [
        'Drag the sleepy dogs into the box. <b>Tap</b> a dog to turn it.',
        'Every dog has to fit, with <b>no gaps</b> left on the blanket.',
        'Stuck? <b>Hint</b> puts one dog in its spot, but costs a star.',
      ],
      total: LEVELS.length,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
      extra: going ? [{ label: 'Keep playing', action: () => { this.state = 'play'; } }] : [],
    });
  }

  pauseNote() {
    return this.L ? `Level ${this.level + 1} · ${this.L.name}` : '';
  }

  reset() {
    const L = makeLevel(this.level);
    this.L = L;
    this.R = L.R;
    this.C = L.C;
    this.cs = Math.floor(Math.min(64, 300 / L.C, 262 / L.R));
    this.grid = new Array(L.R * L.C).fill(-1);
    this.toys = L.toys.map((t) => ({ ...t, wig: 0 }));
    for (const t of this.toys) this.grid[t.r * L.C + t.c] = -2;
    this.blanket = BLANKETS[this.level % BLANKETS.length];
    const rnd = seeded(L.seed);
    const copies = new Map();
    this.dogs = L.sol.map((s, i) => {
      const B = BREEDS[s.b];
      const n = copies.get(B) || 0;
      copies.set(B, n + 1);
      const spots = [];
      if ((B.coat || []).includes('spots')) {
        for (const [r, c] of B.cells) {
          for (let k = 0; k < 3; k++) spots.push([c + 0.2 + rnd() * 0.6, r + 0.2 + rnd() * 0.6, 0.06 + rnd() * 0.05]);
        }
      }
      const turns = (rnd() * 4) | 0;
      return {
        i, b: B, pal: B.pals[n % B.pals.length], sol: s, turns, turns0: turns, place: null,
        x: W / 2, y: H + 120, s: this.cs * 0.6, ang: (turns * Math.PI) / 2, tx: W / 2, ty: H + 120, tsz: this.cs * 0.6,
        slotX: 0, slotY: 0, pop: 0, wig: 0, tilt: 0, blink: rnd() * 4, side: rnd() < 0.5 ? -1 : 1, spots, order: rnd(),
      };
    });
    this.dogs.sort((a, b) => a.order - b.order);
    this.dogs.forEach((d, k) => {
      d.x = W / 2 + (k - this.dogs.length / 2) * 30;
    });
    this.hints = 0;
    this.moves = 0;
    this.won = 0;
    this.zs = [];
    this.grab = null;
    this.held = null;
    this.ghost = null;
    this.layout();
    this.buttons = [
      { x: 10, y: 8, w: 84, h: 36, label: 'Levels', color: 'rgba(58,34,14,0.78)', on: () => this.intro() },
      { x: 186, y: 8, w: 84, h: 36, label: 'Restart', color: 'rgba(58,34,14,0.78)', on: () => this.restart() },
      { x: 276, y: 8, w: 74, h: 36, label: 'Hint', color: '#ffcf6a', ink: '#3a2206', on: () => this.hint() },
    ];
    this.sync();
    if (L.fresh.length) this.after(0.5, () => this.env.toast(`New pup${L.fresh.length > 1 ? 's' : ''}: ${L.fresh.join(' and ')}!`));
  }

  sync() {
    const placed = this.dogs.filter((d) => d.place).length;
    this.env.hud.update('level', this.level + 1);
    this.env.hud.update('dogs', `${placed}/${this.dogs.length}`);
    this.env.hud.update('stars', this.totalStars());
  }

  dims(d) {
    return d.turns % 2 ? [d.b.h, d.b.w] : [d.b.w, d.b.h];
  }

  cellsOf(d, turns = d.turns) {
    return d.b.rots[((turns % 4) + 4) % 4];
  }

  resized() {
    if (this.L) this.layout();
  }

  // the box sits at the top and the dogs' bed fills the rest of the screen (wider and taller screens get a bigger bed)
  layout() {
    const cs = this.cs, R = this.R, C = this.C;
    const regionH = Math.max(R * cs + 60, 240);
    this.gx = Math.round(W / 2 - (C * cs) / 2);
    this.gy = Math.round(BOX_TOP + regionH / 2 - (R * cs) / 2);
    const mx = Math.min(this.ex, 150), my = Math.min(this.ey, 70);
    const ty = BOX_TOP + regionH + 4;
    this.tray = { x: 8 - mx, y: ty, w: W - 16 + 2 * mx, h: H + my - 8 - ty };
    for (const d of this.dogs) {
      if (!d.place) continue;
      const [w, h] = this.dims(d);
      d.tx = this.gx + (d.place.c + w / 2) * cs;
      d.ty = this.gy + (d.place.r + h / 2) * cs;
    }
    this.layoutTray();
  }

  /* ---------- the bed where the dogs wait ---------- */
  // Rows of dogs, as big as fit (never bigger than in the box). A dog being carried keeps its place, so the others
  // don't jump about while you drag.
  layoutTray() {
    const list = this.dogs.filter((d) => !d.place);
    const T = this.tray, AW = T.w - 36, AH = T.h - 36;
    const pack = (arr, ts) => {
      const gap = clamp(ts * 0.45, 8, 14), rows = [];
      let row = [], rw = 0;
      for (const d of arr) {
        const iw = this.dims(d)[0] * ts;
        if (iw > AW) return null;
        if (row.length && rw + gap + iw > AW) {
          rows.push(row);
          row = [];
          rw = 0;
        }
        rw += (row.length ? gap : 0) + iw;
        row.push(d);
      }
      if (row.length) rows.push(row);
      const heights = rows.map((r) => Math.max(...r.map((d) => this.dims(d)[1])) * ts);
      const tall = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, rows.length - 1);
      return tall <= AH ? { rows, heights, tall, gap, ts } : null;
    };
    // try them in order, and tallest first (which packs tighter), and keep whichever lets the dogs be bigger
    const tallFirst = [...list].sort((a, b) => this.dims(b)[1] - this.dims(a)[1] || a.order - b.order);
    let best = null;
    for (const arr of [list, tallFirst]) {
      for (let ts = this.cs; ts >= 8; ts--) {
        const got = pack(arr, ts);
        if (got) {
          if (!best || got.ts > best.ts + 1) best = got;
          break;
        }
      }
    }
    if (!best) return;
    const { rows, heights, gap, ts } = best;
    let y = T.y + T.h / 2 - best.tall / 2;
    rows.forEach((row, k) => {
      const rw = row.reduce((a, d) => a + this.dims(d)[0] * ts, 0) + gap * (row.length - 1);
      let x = W / 2 - rw / 2;
      for (const d of row) {
        const [w] = this.dims(d);
        d.slotX = x + (w * ts) / 2;
        d.slotY = y + heights[k] / 2;
        d.slotS = ts;
        if (d !== this.held) {
          d.tx = d.slotX;
          d.ty = d.slotY;
          d.tsz = ts;
        }
        x += w * ts + gap;
      }
      y += heights[k] + gap;
    });
  }

  /* ---------- putting dogs in the box ---------- */
  canPlace(cells, r, c, d) {
    for (const [cr, cc] of cells) {
      const rr = r + cr, c2 = c + cc;
      if (rr < 0 || rr >= this.R || c2 < 0 || c2 >= this.C) return false;
      const v = this.grid[rr * this.C + c2];
      if (v !== -1 && v !== d.i) return false;
    }
    return true;
  }

  // where the dog would land if dropped with its middle at cx, cy (it slides into the nearest spot that fits)
  fitAt(d, cx, cy) {
    const cs = this.cs, [w, h] = this.dims(d);
    const pad = cs * 0.6;
    if (cx < this.gx - pad || cx > this.gx + this.C * cs + pad || cy < this.gy - pad || cy > this.gy + this.R * cs + pad) return null;
    const fc = (cx - this.gx) / cs - w / 2, fr = (cy - this.gy) / cs - h / 2;
    const cells = this.cellsOf(d);
    const r0 = Math.round(fr), c0 = Math.round(fc);
    const opts = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) opts.push({ r: r0 + dr, c: c0 + dc, dd: (r0 + dr - fr) ** 2 + (c0 + dc - fc) ** 2 });
    opts.sort((a, b) => a.dd - b.dd);
    for (const o of opts) if (o.dd < 1.2 && this.canPlace(cells, o.r, o.c, d)) return { r: o.r, c: o.c, ok: true, cells };
    return { r: r0, c: c0, ok: false, cells };
  }

  place(d, r, c, quiet = false) {
    d.place = { r, c };
    for (const [cr, cc] of this.cellsOf(d)) this.grid[(r + cr) * this.C + c + cc] = d.i;
    const [w, h] = this.dims(d);
    d.tx = this.gx + (c + w / 2) * this.cs;
    d.ty = this.gy + (r + h / 2) * this.cs;
    d.tsz = this.cs;
    d.pop = 1;
    this.moves++;
    const placed = this.dogs.filter((x) => x.place).length;
    if (!quiet) {
      this.sfx.plop(placed);
      this.env.haptic('light');
    }
    this.layoutTray();
    this.sync();
    if (this.grid.every((v) => v !== -1)) this.win();
  }

  unplace(d) {
    if (!d.place) return;
    for (let k = 0; k < this.grid.length; k++) if (this.grid[k] === d.i) this.grid[k] = -1;
    d.place = null;
  }

  rotate(d) {
    if (d.place) {
      const { r, c } = d.place, [w, h] = this.dims(d);
      const mr = r + h / 2, mc = c + w / 2;
      this.unplace(d);
      d.turns++;
      const [w2, h2] = this.dims(d), cells = this.cellsOf(d);
      const fr = mr - h2 / 2, fc = mc - w2 / 2;
      const opts = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = Math.round(fr) + dr, cc = Math.round(fc) + dc;
        opts.push({ r: rr, c: cc, dd: (rr - fr) ** 2 + (cc - fc) ** 2 });
      }
      opts.sort((a, b) => a.dd - b.dd);
      const spot = opts.find((o) => this.canPlace(cells, o.r, o.c, d));
      if (spot) {
        this.sfx.snap();
        this.place(d, spot.r, spot.c, true);
      } else {
        // no room to turn here: it stays as it was and shakes its head
        d.turns--;
        this.place(d, r, c, true);
        this.moves--;
        d.wig = 1;
        this.sfx.nope();
        this.env.haptic('error');
      }
      return;
    }
    d.turns++;
    this.sfx.snap();
    this.layoutTray();
  }

  restart() {
    if (this.won) return;
    for (const d of this.dogs) {
      this.unplace(d);
      d.turns = d.turns0 + Math.round((d.turns - d.turns0) / 4) * 4;
    }
    this.sfx.shuffle();
    this.layoutTray();
    this.sync();
  }

  atAnswer(d) {
    const S = d.sol;
    return d.place && d.place.r === S.r && d.place.c === S.c && keyOf(this.cellsOf(d)) === keyOf(this.cellsOf(d, S.k));
  }

  // put one dog where the answer has it, moving anyone who's in the way back to the bed
  hint() {
    if (this.won || this.state !== 'play') return;
    // two dogs of the same breed can swap answers, so a dog sitting in its twin's spot counts as right
    for (const d of this.dogs) {
      if (this.atAnswer(d) || !d.place) continue;
      const twin = this.dogs.find((e) => e !== d && e.b === d.b && !this.atAnswer(e));
      if (!twin) continue;
      [d.sol, twin.sol] = [twin.sol, d.sol];
      if (!this.atAnswer(d)) [d.sol, twin.sol] = [twin.sol, d.sol];
    }
    const wrong = this.dogs.filter((d) => !this.atAnswer(d));
    if (!wrong.length) return;
    const d = wrong.find((x) => !x.place) || wrong[0];
    const S = d.sol;
    this.unplace(d);
    for (const [r, c] of d.b.rots[S.k]) {
      const v = this.grid[(S.r + r) * this.C + S.c + c];
      if (v >= 0) this.unplace(this.dogs.find((x) => x.i === v));
    }
    d.turns += (((S.k - d.turns) % 4) + 4) % 4;
    this.hints++;
    this.sfx.powerup();
    const [w, h] = this.dims(d);
    this.fx.burst(this.gx + (S.c + w / 2) * this.cs, this.gy + (S.r + h / 2) * this.cs, { count: 22, colors: ['#ffe58a', '#ffffff', '#ffcf6a'], speed: 160, life: 0.7, size: 3.5, gravity: 0 });
    this.place(d, S.r, S.c, true);
    this.layoutTray();
    if (!this.won) this.env.toast(this.hints === 1 ? 'Hint used: this box can now earn 2 stars' : 'Hint used: this box can now earn 1 star');
  }

  win() {
    this.won = this.t;
    this.held = null;
    this.grab = null;
    this.ghost = null;
    const stars = this.hints === 0 ? 3 : this.hints === 1 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS.length }, () => true);
    this.sync();
    this.sfx.win();
    this.env.haptic('success');
    this.after(1, () => this.sfx.snore());
    this.fx.burst(this.gx + (this.C * this.cs) / 2, this.gy + (this.R * this.cs) / 2, { count: 40, colors: ['#ff8fb0', '#ffffff', '#ffe58a'], speed: 240, life: 1.1, size: 4, gravity: 120 });
    const n = this.dogs.length, next = this.level + 1 < LEVELS.length, last = this.level + 1 === LEVELS.length;
    this.after(2.2, () => {
      this.state = 'over';
      this.env.overlay.show({
        kicker: `Level ${this.level + 1} · ${this.L.name}`,
        title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        text: `${last ? 'Every box is full of sleepy dogs. You tucked in the whole pack!' : `All ${n} dogs are snug.`} ${this.hints ? `${this.hints} hint${this.hints === 1 ? '' : 's'} used.` : 'No hints!'}`,
        buttons: [
          ...(next ? [{ label: 'Next box', primary: true, action: () => { this.level++; this.begin(); } }] : []),
          { label: 'Play again', primary: !next, action: () => this.begin() },
          { label: 'All levels', action: () => this.intro() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    });
  }

  /* ---------- input ---------- */
  dogAt(p) {
    let best = null, bd = Infinity;
    for (const d of this.dogs) {
      if (d === this.held) continue;
      const B = d.b, a = -d.ang, dx = p.x - d.x, dy = p.y - d.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a) + (B.w * d.s) / 2;
      const ly = dx * Math.sin(a) + dy * Math.cos(a) + (B.h * d.s) / 2;
      for (const [r, c] of B.cells) {
        const ex = Math.max(0, Math.abs(lx - (c + 0.5) * d.s) - d.s / 2), ey = Math.max(0, Math.abs(ly - (r + 0.5) * d.s) - d.s / 2);
        const dd = Math.hypot(ex, ey);
        if (dd < bd) {
          bd = dd;
          best = d;
        }
      }
    }
    if (!best) return null;
    // dogs waiting in the bed are small, so a near miss still picks one up
    return bd <= (best.place ? 0 : 9) ? best : null;
  }

  down(p, e) {
    if (this.state !== 'play' || this.won) return;
    const d = this.dogAt(p);
    if (!d) {
      const t = this.toys.find((q) => p.x >= this.gx + q.c * this.cs && p.x < this.gx + (q.c + 1) * this.cs && p.y >= this.gy + q.r * this.cs && p.y < this.gy + (q.r + 1) * this.cs);
      if (t) {
        t.wig = 1;
        this.sfx.squeak();
      }
      return;
    }
    this.grab = { d, x0: p.x, y0: p.y, touch: e.pointerType !== 'mouse', dragging: false, ox: d.x - p.x, oy: d.y - p.y, px: p.x };
  }

  move(p) {
    const g = this.grab;
    if (!g || this.won) return;
    if (!g.dragging) {
      if (Math.hypot(p.x - g.x0, p.y - g.y0) < 7) return;
      const d = g.d;
      g.dragging = true;
      this.unplace(d);
      this.held = d;
      const k = this.cs / d.s;
      g.ox *= k;
      g.oy *= k;
      g.lift = Math.min((this.dims(d)[1] * this.cs) / 2, 80) + 24;
      this.sfx.arf(d.i);
      this.env.haptic('light');
      this.layoutTray();
      this.sync();
    }
    const d = g.d;
    d.tx = clamp(p.x + (g.touch ? 0 : g.ox), 0, W);
    d.ty = clamp(p.y + (g.touch ? -g.lift : g.oy), 40, H);
    d.tsz = this.cs;
    d.tilt = clamp(d.tilt + (p.x - g.px) * 0.004, -0.3, 0.3);
    g.px = p.x;
    this.ghost = this.fitAt(d, d.tx, d.ty);
  }

  up(p, drag, cancel) {
    const g = this.grab;
    this.grab = null;
    if (!g || this.won) return;
    const d = g.d;
    if (!g.dragging) {
      if (!cancel) this.rotate(d);
      return;
    }
    this.held = null;
    const f = this.ghost;
    this.ghost = null;
    if (!cancel && f && f.ok) {
      this.place(d, f.r, f.c);
      return;
    }
    if (f && !cancel) {
      this.sfx.nope();
      this.env.haptic('error');
      d.wig = 1;
    }
    this.layoutTray();
    this.sync();
  }

  key(e) {
    if (this.state !== 'play' || this.won) return;
    if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
      const d = this.held;
      if (!d) return;
      e.preventDefault();
      d.turns++;
      this.sfx.snap();
      this.ghost = this.fitAt(d, d.tx, d.ty);
    } else if (e.key === 'h' || e.key === 'H') this.hint();
  }

  /* ---------- every frame ---------- */
  update(dt) {
    if (!this.L) return;
    const k = 1 - Math.exp(-dt * 14), kh = 1 - Math.exp(-dt * 32), ks = 1 - Math.exp(-dt * 16), ka = 1 - Math.exp(-dt * 18);
    for (const d of this.dogs) {
      const kk = d === this.held ? kh : k;
      d.x = lerp(d.x, d.tx, kk);
      d.y = lerp(d.y, d.ty, kk);
      d.s = lerp(d.s, d.tsz, ks);
      d.ang = lerp(d.ang, (d.turns * Math.PI) / 2, ka);
      d.pop = Math.max(0, d.pop - dt * 2.6);
      d.wig = Math.max(0, d.wig - dt * 2.2);
      d.tilt *= Math.exp(-dt * 6);
    }
    for (const t of this.toys) t.wig = Math.max(0, t.wig - dt * 2);
    if (this.won) {
      const age = this.t - this.won;
      for (const d of this.dogs) {
        if (Math.floor((age + d.order * 1.7) / 1.1) !== Math.floor((age - dt + d.order * 1.7) / 1.1) && age > 0.6) {
          const h = this.headPos(d);
          this.zs.push({ x: h.x + 6, y: h.y - 6, t: 0, sz: 9 + this.cs * 0.12 });
        }
      }
    }
    for (const z of this.zs) {
      z.t += dt;
      z.x += Math.sin(z.t * 3) * 0.3;
      z.y -= dt * 22;
    }
    this.zs = this.zs.filter((z) => z.t < 1.8);
  }

  // where a dog's head is on screen
  headPos(d) {
    const B = d.b, [r, c] = B.head;
    const lx = (c + 0.5 - B.w / 2) * d.s, ly = (r + 0.5 - B.h / 2) * d.s;
    return { x: d.x + lx * Math.cos(d.ang) - ly * Math.sin(d.ang), y: d.y + lx * Math.sin(d.ang) + ly * Math.cos(d.ang) };
  }

  /* ---------- drawing ---------- */
  draw(ctx) {
    this.drawRoom(ctx);
    if (!this.L) return;
    this.drawBox(ctx);
    this.drawBed(ctx);
    // the box's name, on a tag sewn to the rug
    ctx.font = `900 12px ${FONT}`;
    const tw = ctx.measureText(this.L.name).width + 22;
    ctx.fillStyle = '#fff6e6';
    ctx.strokeStyle = '#c98a5c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const ny = this.rugRect().y;
    roundRectPath(ctx, W / 2 - tw / 2, ny - 9.5, tw, 19, 9.5);
    ctx.fill();
    ctx.stroke();
    this.text(this.L.name, W / 2, ny + 0.5, { size: 12, color: '#8a4a24' });
    const cs = this.cs;
    for (const d of this.dogs) if (d.place && d !== this.held) this.drawDogAt(ctx, d);
    // the drop preview
    const g = this.ghost;
    if (g && this.held) {
      for (const [r, c] of g.cells) {
        const rr = g.r + r, cc = g.c + c;
        if (rr < 0 || rr >= this.R || cc < 0 || cc >= this.C) continue;
        ctx.fillStyle = g.ok ? 'rgba(255,255,255,0.5)' : 'rgba(255,80,96,0.35)';
        ctx.beginPath();
        roundRectPath(ctx, this.gx + cc * cs + 3, this.gy + rr * cs + 3, cs - 6, cs - 6, cs * 0.25);
        ctx.fill();
      }
    }
    for (const d of this.dogs) if (!d.place && d !== this.held) this.drawDogAt(ctx, d);
    if (this.held) {
      const d = this.held;
      ctx.fillStyle = 'rgba(40,20,5,0.18)';
      ctx.beginPath();
      ctx.ellipse(d.x + 6, d.y + 12, (this.dims(d)[0] * d.s) / 2, (this.dims(d)[1] * d.s) / 2.4, 0, 0, TAU);
      ctx.fill();
      this.drawDogAt(ctx, d);
    }
    for (const z of this.zs) {
      const a = Math.min(1, z.t * 3) * Math.min(1, (1.8 - z.t) * 1.5);
      this.text('z', z.x, z.y, { size: z.sz * (0.8 + z.t * 0.3), color: '#ffffff', stroke: '#6a4a8a', lw: 3, alpha: a });
    }
    if (this.won) {
      const age = this.t - this.won;
      if (age > 0.5) {
        const k = easeOutBack(Math.min(1, (age - 0.5) / 0.45));
        ctx.save();
        ctx.translate(W / 2, this.gy + (this.R * cs) / 2);
        ctx.rotate(-0.06);
        ctx.scale(k, k);
        ctx.fillStyle = 'rgba(58,34,14,0.25)';
        ctx.beginPath();
        roundRectPath(ctx, -121, -22, 246, 52, 18);
        ctx.fill();
        ctx.fillStyle = '#fff6e6';
        ctx.strokeStyle = '#c4843a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        roundRectPath(ctx, -125, -28, 250, 52, 18);
        ctx.fill();
        ctx.stroke();
        this.text('Snug as a bug!', 0, -1, { size: 26, color: '#8a4614' });
        ctx.restore();
      }
    }
  }

  drawRoom(ctx) {
    const x0 = -this.ex - 2, x1 = W + this.ex + 2, y0 = -this.ey - 2, y1 = H + this.ey + 2;
    ctx.fillStyle = '#c48c56';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // floor boards
    const BH = 34, BL = 150;
    for (let row = Math.floor(y0 / BH); row * BH < y1; row++) {
      const y = row * BH, off = hash(row) * BL;
      for (let n = Math.floor((x0 + off) / BL) - 1; n * BL - off < x1; n++) {
        const x = n * BL - off, v = hash(row * 31 + n * 7);
        ctx.fillStyle = `rgb(${190 + v * 26 | 0},${132 + v * 22 | 0},${80 + v * 16 | 0})`;
        ctx.fillRect(x + 1, y + 1, BL - 2, BH - 2);
        ctx.strokeStyle = 'rgba(120,70,30,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let g = 0; g < 3; g++) {
          const gy = y + 7 + g * 9 + hash(row * 13 + n * 3 + g) * 4;
          ctx.moveTo(x + 6, gy);
          ctx.bezierCurveTo(x + BL * 0.3, gy - 2, x + BL * 0.6, gy + 3, x + BL - 6, gy);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(90,50,20,0.35)';
      ctx.fillRect(x0, y, x1 - x0, 1.5);
    }
    // sunshine from a window
    ctx.fillStyle = 'rgba(255,240,200,0.16)';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 40);
    ctx.lineTo(x0 + 260, y0);
    ctx.lineTo(x0 + 520, y0);
    ctx.lineTo(x0 + 60, y1 * 0.75);
    ctx.lineTo(x0, y1 * 0.75);
    ctx.fill();
  }

  // the rug the box sits on, sized to the box
  rugRect() {
    const gw = this.C * this.cs, gh = this.R * this.cs;
    const x0 = Math.max(4 - Math.min(this.ex, 40), this.gx - 44), x1 = Math.min(W - 4 + Math.min(this.ex, 40), this.gx + gw + 44);
    return { x: x0, y: this.gy - 42, w: x1 - x0, h: gh + 84 };
  }

  drawBox(ctx) {
    const cs = this.cs, gw = this.C * cs, gh = this.R * cs, wt = 9, fl = 17;
    const bx0 = this.gx - wt, by0 = this.gy - wt, bx1 = this.gx + gw + wt, by1 = this.gy + gh + wt;
    const rug = this.rugRect();
    ctx.fillStyle = 'rgba(90,50,20,0.18)';
    ctx.beginPath();
    roundRectPath(ctx, rug.x + 2, rug.y + 4, rug.w, rug.h, 26);
    ctx.fill();
    ctx.fillStyle = '#efe2c8';
    ctx.beginPath();
    roundRectPath(ctx, rug.x, rug.y, rug.w, rug.h, 26);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#d0866a';
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    roundRectPath(ctx, rug.x + 8, rug.y + 8, rug.w - 16, rug.h - 16, 19);
    ctx.stroke();
    ctx.setLineDash([]);
    // the flaps, folded open
    const flap = (pts, fold) => {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
      ctx.closePath();
      ctx.fillStyle = '#e4b878';
      ctx.fill();
      ctx.strokeStyle = '#a8723a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(140,90,40,0.5)';
      ctx.beginPath();
      ctx.moveTo(fold[0], fold[1]);
      ctx.lineTo(fold[2], fold[3]);
      ctx.stroke();
    };
    flap([bx0 + 2, by0, bx1 - 2, by0, bx1 - 14, by0 - fl, bx0 + 14, by0 - fl], [bx0 + 6, by0 - 3, bx1 - 6, by0 - 3]);
    flap([bx0 + 2, by1, bx1 - 2, by1, bx1 - 14, by1 + fl, bx0 + 14, by1 + fl], [bx0 + 6, by1 + 3, bx1 - 6, by1 + 3]);
    flap([bx0, by0 + 2, bx0, by1 - 2, bx0 - fl, by1 - 14, bx0 - fl, by0 + 14], [bx0 - 3, by0 + 6, bx0 - 3, by1 - 6]);
    flap([bx1, by0 + 2, bx1, by1 - 2, bx1 + fl, by1 - 14, bx1 + fl, by0 + 14], [bx1 + 3, by0 + 6, bx1 + 3, by1 - 6]);
    // a paw print stamped on the front flap
    ctx.fillStyle = 'rgba(150,96,44,0.5)';
    const px = (bx0 + bx1) / 2, py = by1 + fl * 0.55;
    ctx.beginPath();
    ctx.ellipse(px, py + 1, 4, 3.2, 0, 0, TAU);
    for (const [ox, oy] of [[-5, -3], [-2, -5.5], [2, -5.5], [5, -3]]) {
      ctx.moveTo(px + ox + 1.5, py + oy);
      ctx.arc(px + ox, py + oy, 1.5, 0, TAU);
    }
    ctx.fill();
    // the cardboard walls
    ctx.fillStyle = 'rgba(60,30,8,0.2)';
    ctx.beginPath();
    roundRectPath(ctx, bx0 + 3, by0 + 5, bx1 - bx0, by1 - by0, 5);
    ctx.fill();
    ctx.fillStyle = '#d29c5a';
    ctx.strokeStyle = '#9a6430';
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, bx0, by0, bx1 - bx0, by1 - by0, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a8723c';
    ctx.fillRect(this.gx - 3, this.gy - 3, gw + 6, gh + 6);
    // the blanket inside, with stitched squares
    const [b0, b1] = this.blanket;
    ctx.fillStyle = b0;
    ctx.fillRect(this.gx, this.gy, gw, gh);
    ctx.fillStyle = b1;
    ctx.globalAlpha = 0.45;
    for (let c = 0; c < this.C; c += 2) ctx.fillRect(this.gx + c * cs + cs * 0.35, this.gy, cs * 0.3, gh);
    for (let r = 0; r < this.R; r += 2) ctx.fillRect(this.gx, this.gy + r * cs + cs * 0.35, gw, cs * 0.3);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (let c = 1; c < this.C; c++) {
      ctx.moveTo(this.gx + c * cs, this.gy + 2);
      ctx.lineTo(this.gx + c * cs, this.gy + gh - 2);
    }
    for (let r = 1; r < this.R; r++) {
      ctx.moveTo(this.gx + 2, this.gy + r * cs);
      ctx.lineTo(this.gx + gw - 2, this.gy + r * cs);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // a little shade along the inside of the walls
    const sh = ctx.createLinearGradient(0, this.gy, 0, this.gy + 10);
    sh.addColorStop(0, 'rgba(60,30,10,0.3)');
    sh.addColorStop(1, 'rgba(60,30,10,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(this.gx, this.gy, gw, 10);
    for (const t of this.toys) this.drawToy(ctx, t);
  }

  drawBed(ctx) {
    const { x, y, w, h } = this.tray;
    ctx.fillStyle = 'rgba(60,30,8,0.2)';
    ctx.beginPath();
    roundRectPath(ctx, x + 4, y + 7, w, h, 34);
    ctx.fill();
    ctx.fillStyle = '#7f93bd';
    ctx.strokeStyle = '#56688f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, x, y, w, h, 34);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#aec1e2';
    ctx.beginPath();
    roundRectPath(ctx, x + 13, y + 13, w - 26, h - 26, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    roundRectPath(ctx, x + 19, y + 19, w - 38, h - 38, 19);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawToy(ctx, t) {
    const s = this.cs;
    ctx.save();
    ctx.translate(this.gx + (t.c + 0.5) * s, this.gy + (t.r + 0.5) * s);
    ctx.rotate(t.kind * 0.7 - 0.4 + Math.sin(this.t * 28) * 0.25 * t.wig);
    const k = 1 + 0.15 * t.wig;
    ctx.scale(k, k);
    ctx.lineWidth = Math.max(1.2, s * 0.05);
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (t.kind === 0) {
      // tennis ball
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, TAU);
      ctx.fillStyle = '#d2e84c';
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      ctx.arc(-s * 0.32, 0, s * 0.24, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.32, 0, s * 0.24, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();
    } else if (t.kind === 1) {
      // a chew bone
      ctx.beginPath();
      roundRectPath(ctx, -s * 0.22, -s * 0.08, s * 0.44, s * 0.16, s * 0.05);
      for (const [bx, by] of [[-0.24, -0.09], [-0.24, 0.09], [0.24, -0.09], [0.24, 0.09]]) {
        ctx.moveTo(bx * s + s * 0.1, by * s);
        ctx.arc(bx * s, by * s, s * 0.1, 0, TAU);
      }
      ctx.stroke();
      ctx.fillStyle = '#f6ecda';
      ctx.fill();
    } else if (t.kind === 2) {
      // a rubber duck, seen from above
      ctx.fillStyle = '#ffd23a';
      ctx.beginPath();
      ctx.ellipse(-s * 0.04, s * 0.04, s * 0.27, s * 0.2, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.14, -s * 0.06, s * 0.14, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff8a2a';
      ctx.beginPath();
      ctx.ellipse(s * 0.3, -s * 0.05, s * 0.08, s * 0.05, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(s * 0.17, -s * 0.12, s * 0.025, 0, TAU);
      ctx.fill();
    } else {
      // a knotted rope
      ctx.lineWidth = s * 0.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.16);
      ctx.quadraticCurveTo(0, s * 0.12, s * 0.24, -s * 0.16);
      ctx.stroke();
      ctx.strokeStyle = '#e0574a';
      ctx.lineWidth = s * 0.13;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([s * 0.06, s * 0.07]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ecdcb4';
      ctx.lineWidth = Math.max(1.2, s * 0.05);
      ctx.strokeStyle = INK;
      for (const [kx, ky] of [[-0.26, 0.18], [0.26, -0.18]]) {
        ctx.beginPath();
        ctx.arc(kx * s, ky * s, s * 0.1, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ---------- the dogs ---------- */
  drawDogAt(ctx, d) {
    const B = d.b, s = d.s;
    const held = d === this.held, asleep = !!this.won;
    let k = 1 + 0.12 * d.pop * Math.cos((1 - d.pop) * TAU * 1.5) * d.pop;
    if (held) k *= 1.05;
    if (d.place && asleep) k *= 1 + 0.018 * Math.sin(this.t * 2.2 + d.order * 6);
    ctx.save();
    ctx.translate(d.x, d.y);
    d.spin = d.ang + d.tilt + Math.sin(this.t * 40) * 0.12 * d.wig;
    ctx.rotate(d.spin);
    ctx.scale(k, k);
    ctx.translate((-B.w * s) / 2, (-B.h * s) / 2);
    let mood = 0;
    if (d.place && !held) mood = 2;
    else if ((this.t + d.blink) % 4.3 < 0.14) mood = 2;
    const wag = asleep ? 0 : Math.sin(this.t * (held ? 16 : d.place ? 2 : 5) + d.order * 9);
    this.drawDog(ctx, d, s, mood, wag);
    ctx.restore();
  }

  bodyPath(ctx, B, s) {
    ctx.beginPath();
    for (const [x, y, w, h, r] of B.pieces) roundRectPath(ctx, x * s, y * s, w * s, h * s, r * s);
  }

  drawDog(ctx, d, s, mood, wag) {
    const B = d.b, P = d.pal;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // the body: an outline first, then the fur on top, so the joins between squares don't show
    this.bodyPath(ctx, B, s);
    ctx.lineWidth = Math.max(1.6, s * 0.08);
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = P.fur;
    ctx.fill();
    ctx.save();
    ctx.clip();
    this.drawCoat(ctx, d, s);
    // light from the window (top left of the screen, whichever way the dog is turned)
    const a = -d.ang, lx = Math.cos(a) - Math.sin(a), ly = Math.sin(a) + Math.cos(a);
    const cx = (B.w * s) / 2, cy = (B.h * s) / 2, R = Math.max(B.w, B.h) * s * 0.6;
    const g = ctx.createLinearGradient(cx - lx * R, cy - ly * R, cx + lx * R, cy + ly * R);
    g.addColorStop(0, 'rgba(255,255,255,0.26)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(70,35,10,0.2)');
    ctx.fillStyle = g;
    ctx.fillRect(-s, -s, B.w * s + 2 * s, B.h * s + 2 * s);
    ctx.restore();
    for (const [r, c, dir] of B.legs || []) this.drawPaws(ctx, r, c, dir, s, P);
    this.drawTail(ctx, d, s, wag);
    this.drawHead(ctx, d, s, mood);
  }

  drawCoat(ctx, d, s) {
    const B = d.b, P = d.pal, coat = B.coat || [];
    if (B.fluffy) {
      // a soft pale rim of fur: paint the whole body pale, then the coat colour again a little way in
      ctx.fillStyle = P.light;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(-s, -s, (B.w + 2) * s, (B.h + 2) * s);
      ctx.globalAlpha = 1;
      ctx.fillStyle = P.fur;
      ctx.beginPath();
      for (const [x, y, w, h, rr] of B.inner) roundRectPath(ctx, x * s, y * s, w * s, h * s, rr * s);
      ctx.fill();
    }
    if (B.patches) {
      ctx.fillStyle = P.dark;
      ctx.beginPath();
      for (const [r, c, rr] of B.patches) {
        ctx.moveTo((c + 0.5 + rr) * s, (r + 0.5) * s);
        ctx.ellipse((c + 0.5) * s, (r + 0.5) * s, rr * s, rr * 0.86 * s, 0, 0, TAU);
      }
      ctx.fill();
    }
    if (coat.includes('cape')) {
      ctx.fillStyle = P.dark;
      ctx.beginPath();
      for (const [x, y, w, h, rr] of B.cape) roundRectPath(ctx, x * s, y * s, w * s, h * s, rr * s);
      ctx.fill();
    }
    if (coat.includes('spots')) {
      ctx.fillStyle = P.dark;
      ctx.beginPath();
      for (const [x, y, r] of d.spots) {
        ctx.moveTo((x + r) * s, y * s);
        ctx.arc(x * s, y * s, r * s, 0, TAU);
      }
      ctx.fill();
    }
    if (coat.includes('curly')) {
      ctx.fillStyle = P.light;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      for (const [r, c] of B.cells) {
        for (const [ox, oy] of [[0.28, 0.3], [0.62, 0.24], [0.45, 0.55], [0.22, 0.72], [0.7, 0.7]]) {
          ctx.moveTo((c + ox + 0.09) * s, (r + oy) * s);
          ctx.arc((c + ox) * s, (r + oy) * s, s * 0.09, 0, TAU);
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (coat.includes('collar')) {
      // a pale chest just behind the head
      const [r, c, dir] = B.head, [dx, dy] = DIRV[dir];
      ctx.fillStyle = P.light;
      ctx.beginPath();
      ctx.ellipse((c + 0.5 - dx * 0.46) * s, (r + 0.5 - dy * 0.46) * s, (dx ? 0.14 : 0.3) * s, (dy ? 0.14 : 0.3) * s, 0, 0, TAU);
      ctx.fill();
    }

  }

  drawPaws(ctx, r, c, dir, s, P) {
    const [dx, dy] = DIRV[dir], nx = -dy, ny = dx;
    const cx = (c + 0.5 + dx * 0.3) * s, cy = (r + 0.5 + dy * 0.3) * s;
    ctx.lineWidth = Math.max(1.2, s * 0.05);
    ctx.strokeStyle = INK;
    for (const k of [-1, 1]) {
      const px = cx + nx * 0.18 * s * k, py = cy + ny * 0.18 * s * k;
      ctx.fillStyle = P.light;
      ctx.beginPath();
      ctx.ellipse(px, py, 0.13 * s, 0.1 * s, Math.atan2(dy, dx), 0, TAU);
      ctx.fill();
      ctx.stroke();
      if (s > 22) {
        ctx.beginPath();
        for (const t of [-0.04, 0.04]) {
          ctx.moveTo(px + dx * 0.06 * s + nx * t * s, py + dy * 0.06 * s + ny * t * s);
          ctx.lineTo(px + dx * 0.12 * s + nx * t * s, py + dy * 0.12 * s + ny * t * s);
        }
        ctx.stroke();
      }
    }
  }

  drawTail(ctx, d, s, wag) {
    const B = d.b, P = d.pal, [r, c, dir] = B.tail, [dx, dy] = DIRV[dir];
    const lw = Math.max(1.6, s * 0.08);
    ctx.save();
    ctx.translate((c + 0.5 + dx * 0.16) * s, (r + 0.5 + dy * 0.16) * s);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.strokeStyle = INK;
    const t = B.tail_;
    if (t === 'stub') {
      ctx.beginPath();
      ctx.arc(0.18 * s, 0, 0.1 * s, 0, TAU);
      ctx.fillStyle = P.fur;
      ctx.lineWidth = lw * 0.8;
      ctx.fill();
      ctx.stroke();
    } else if (t === 'curl') {
      const w = 0.09 * s;
      ctx.beginPath();
      ctx.arc(0.08 * s, 0, 0.13 * s, Math.PI, Math.PI + TAU * 0.7);
      ctx.lineWidth = w + lw * 1.4;
      ctx.stroke();
      ctx.strokeStyle = P.fur;
      ctx.lineWidth = w;
      ctx.stroke();
    } else if (t === 'plume') {
      // a big fluffy tail curled up over the back
      const k = d.side;
      ctx.beginPath();
      ctx.moveTo(-0.02 * s, -0.08 * s * k);
      ctx.bezierCurveTo(0.3 * s, -0.16 * s * k, 0.36 * s, 0.2 * s * k, 0.06 * s, 0.3 * s * k);
      ctx.bezierCurveTo(0.2 * s, 0.12 * s * k, 0.1 * s, 0.02 * s * k, -0.02 * s, 0.08 * s * k);
      ctx.closePath();
      ctx.fillStyle = P.fur;
      ctx.lineWidth = lw * 0.9;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.22 * s, 0.02 * s * k);
      ctx.quadraticCurveTo(0.24 * s, 0.16 * s * k, 0.1 * s, 0.24 * s * k);
      ctx.strokeStyle = P.light;
      ctx.lineWidth = Math.max(1, 0.06 * s);
      ctx.stroke();
    } else {
      // a wagging tail lying along the body
      const thin = t === 'thin' || t === 'pom';
      const w = (thin ? 0.07 : 0.12) * s, sw = d.side * (0.85 + 0.35 * wag);
      const ex = 0.22 * s, ey = 0.3 * s * Math.sin(sw);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0.34 * s, 0, ex, ey);
      ctx.lineWidth = w + lw * 1.4;
      ctx.stroke();
      ctx.strokeStyle = P.fur;
      ctx.lineWidth = w;
      ctx.stroke();
      if (B.tip || t === 'pom') {
        ctx.beginPath();
        ctx.arc(ex, ey, t === 'pom' ? 0.12 * s : w * 0.6, 0, TAU);
        ctx.fillStyle = t === 'pom' ? P.fur : P.light;
        ctx.lineWidth = lw * 0.7;
        if (t === 'pom') ctx.stroke();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // The head is drawn upright whichever way the dog lies, like a sleepy dog looking up at you, with its front paws
  // tucked under its chin.
  drawHead(ctx, d, s, mood) {
    const B = d.b, P = d.pal, [r, c, dir] = B.head, [dx, dy] = DIRV[dir];
    const R = (B.headR || 0.4) * s, off = B.headOff ?? 0.06;
    const lw = Math.max(1.5, s * 0.07);
    const hf = P.head || P.fur, dark = bright(hf) < 0.32;
    const earC = P.ear || P.dark;
    ctx.save();
    ctx.translate((c + 0.5 + dx * off) * s, (r + 0.5 + dy * off) * s);
    ctx.rotate(-(d.spin || 0));
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const at = (deg, rr) => [Math.cos((deg * Math.PI) / 180) * rr, Math.sin((deg * Math.PI) / 180) * rr];
    // ears that stand up go behind the head
    const UP = { prick: [-158, -104, 1.55], big: [-172, -100, 1.8], small: [-150, -110, 1.32], bat: [-166, -98, 1.72], semi: [-156, -106, 1.5] }[B.ears];
    if (UP) {
      const [a0, a1, L] = UP;
      for (const k of [-1, 1]) {
        const m = (deg) => (k < 0 ? deg : -180 - deg);
        const p0 = at(m(a0), R * 0.96), p1 = at(m(a1), R * 0.96), tip = at(m((a0 + a1) / 2), R * L);
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        if (B.ears === 'bat') {
          // big round-tipped ears
          ctx.arcTo(tip[0], tip[1], p1[0], p1[1], 0.1 * s);
          ctx.lineTo(p1[0], p1[1]);
        } else {
          ctx.lineTo(tip[0], tip[1]);
          ctx.lineTo(p1[0], p1[1]);
        }
        ctx.closePath();
        ctx.fillStyle = B.face === 'mask' || B.face === 'cap' ? P.dark : P.ear || hf;
        ctx.fill();
        ctx.stroke();
        if (s > 16) {
          const q = (u, v, t) => [lerp(u[0], tip[0], t), lerp(u[1], tip[1], t)];
          const i0 = q(p0, tip, 0.22), i1 = q(p1, tip, 0.22), i2 = [lerp((p0[0] + p1[0]) / 2, tip[0], 0.78), lerp((p0[1] + p1[1]) / 2, tip[1], 0.78)];
          ctx.fillStyle = '#f4a0a8';
          ctx.beginPath();
          ctx.moveTo(i0[0], i0[1]);
          ctx.lineTo(i2[0], i2[1]);
          ctx.lineTo(i1[0], i1[1]);
          ctx.fill();
        }
        if (B.ears === 'semi') {
          // the tips flop forward
          const f0 = [lerp(p0[0], tip[0], 0.6), lerp(p0[1], tip[1], 0.6)], f1 = [lerp(p1[0], tip[0], 0.6), lerp(p1[1], tip[1], 0.6)];
          ctx.beginPath();
          ctx.moveTo(f0[0], f0[1]);
          ctx.lineTo(f1[0], f1[1]);
          ctx.lineTo((f0[0] + f1[0]) / 2 + k * 0.03 * s, (f0[1] + f1[1]) / 2 + 0.13 * s);
          ctx.closePath();
          ctx.fillStyle = P.ear || hf;
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    // the head, a little wider than tall
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.06, R * 0.96, 0, 0, TAU);
    ctx.fillStyle = hf;
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = P.light;
    if (B.face === 'cap') {
      // husky: a dark cap with a pale mask and pale spots over the eyes
      ctx.fillStyle = P.dark;
      ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
      ctx.fillStyle = P.light;
      ctx.beginPath();
      ctx.moveTo(-R * 1.1, 0.06 * s);
      ctx.quadraticCurveTo(-0.16 * s, -0.12 * s, 0, 0.02 * s);
      ctx.quadraticCurveTo(0.16 * s, -0.12 * s, R * 1.1, 0.06 * s);
      ctx.lineTo(R * 1.1, R * 1.2);
      ctx.lineTo(-R * 1.1, R * 1.2);
      ctx.fill();
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.13 * s, -0.17 * s, 0.05 * s, 0.035 * s, 0, 0, TAU);
        ctx.fill();
      }
    } else if (B.face === 'blaze') {
      ctx.beginPath();
      ctx.moveTo(-0.04 * s, -R);
      ctx.lineTo(0.04 * s, -R);
      ctx.quadraticCurveTo(0.06 * s, -0.02 * s, 0.2 * s, 0.1 * s);
      ctx.lineTo(0.2 * s, R);
      ctx.lineTo(-0.2 * s, R);
      ctx.lineTo(-0.2 * s, 0.1 * s);
      ctx.quadraticCurveTo(-0.06 * s, -0.02 * s, -0.04 * s, -R);
      ctx.fill();
    } else if (B.face === 'cheeks') {
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.16 * s, 0.14 * s, 0.17 * s, 0.13 * s, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(k * 0.13 * s, -0.16 * s, 0.045 * s, 0.03 * s, 0, 0, TAU);
        ctx.fill();
      }
    } else if (B.face === 'spots') {
      ctx.fillStyle = P.dark;
      for (const [sx, sy, sr] of [[-0.24, -0.2, 0.06], [0.2, -0.26, 0.045], [0.27, 0.06, 0.04], [-0.1, -0.32, 0.035]]) {
        ctx.beginPath();
        ctx.arc(sx * s, sy * s, sr * s, 0, TAU);
        ctx.fill();
      }
    } else if (B.face === 'berner') {
      // Bernese: black, with a white stripe down the face and rust-brown cheeks and spots over the eyes
      ctx.fillStyle = P.tan;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.21 * s, 0.13 * s, 0.11 * s, 0.085 * s, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = P.light;
      ctx.beginPath();
      ctx.moveTo(-0.035 * s, -R);
      ctx.lineTo(0.035 * s, -R);
      ctx.quadraticCurveTo(0.05 * s, -0.02 * s, 0.15 * s, 0.1 * s);
      ctx.lineTo(0.15 * s, R);
      ctx.lineTo(-0.15 * s, R);
      ctx.lineTo(-0.15 * s, 0.1 * s);
      ctx.quadraticCurveTo(-0.05 * s, -0.02 * s, -0.035 * s, -R);
      ctx.fill();
      ctx.fillStyle = P.tan;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.14 * s, -0.17 * s, 0.05 * s, 0.035 * s, 0, 0, TAU);
        ctx.fill();
      }
    } else if (B.face === 'muzzle') {
      // German shepherd: a dark muzzle, fading up between the eyes
      ctx.fillStyle = P.dark;
      ctx.beginPath();
      ctx.ellipse(0, 0.15 * s, 0.23 * s, 0.17 * s, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.ellipse(0, -0.1 * s, 0.075 * s, 0.22 * s, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (B.face === 'patches') {
      // Jack Russell: a white face with a coloured patch over each eye and ear
      ctx.fillStyle = P.dark;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.26 * s, -0.15 * s, 0.2 * s, 0.18 * s, k * 0.3, 0, TAU);
        ctx.fill();
      }
    } else if (B.face === 'beard') {
      // schnauzer: big bushy eyebrows (the beard goes on after the muzzle)
      ctx.fillStyle = P.light;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.15 * s, -0.135 * s, 0.11 * s, 0.045 * s, -k * 0.25, 0, TAU);
        ctx.fill();
      }
    } else if (B.face === 'jowls') {
      // bulldog: a wrinkly face
      ctx.strokeStyle = 'rgba(60,30,10,0.35)';
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(-0.12 * s, -0.22 * s);
      ctx.quadraticCurveTo(0, -0.27 * s, 0.12 * s, -0.22 * s);
      ctx.moveTo(-0.08 * s, -0.15 * s);
      ctx.quadraticCurveTo(0, -0.19 * s, 0.08 * s, -0.15 * s);
      ctx.moveTo(-0.2 * s, 0.02 * s);
      ctx.quadraticCurveTo(-0.24 * s, 0.1 * s, -0.22 * s, 0.18 * s);
      ctx.moveTo(0.2 * s, 0.02 * s);
      ctx.quadraticCurveTo(0.24 * s, 0.1 * s, 0.22 * s, 0.18 * s);
      ctx.stroke();
    } else if (B.face === 'mask') {
      // pug and frenchie: a dark muzzle and wrinkles on the forehead
      ctx.fillStyle = P.dark;
      ctx.beginPath();
      ctx.ellipse(0, 0.16 * s, 0.24 * s, 0.2 * s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,30,10,0.35)';
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(-0.1 * s, -0.2 * s);
      ctx.quadraticCurveTo(0, -0.25 * s, 0.1 * s, -0.2 * s);
      ctx.moveTo(-0.07 * s, -0.13 * s);
      ctx.quadraticCurveTo(0, -0.17 * s, 0.07 * s, -0.13 * s);
      ctx.stroke();
    }
    // soft light from the top left
    const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.25);
    g.addColorStop(0, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(70,35,10,0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    // floppy and folded ears hang on the sides
    if (B.ears === 'flop') {
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * R * 0.92, 0.02 * s, 0.12 * s, 0.25 * s, k * 0.3, 0, TAU);
        ctx.fillStyle = earC;
        ctx.fill();
        ctx.stroke();
      }
    } else if (B.ears === 'long') {
      // long silky ears hanging well below the chin
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * R * 0.98, 0.09 * s, 0.13 * s, 0.33 * s, k * 0.12, 0, TAU);
        ctx.fillStyle = earC;
        ctx.fill();
        ctx.stroke();
        if (s > 18) {
          ctx.save();
          ctx.strokeStyle = 'rgba(40,20,8,0.28)';
          ctx.lineWidth = Math.max(1, s * 0.022);
          ctx.beginPath();
          for (const t of [-0.04, 0.04]) {
            ctx.moveTo(k * (R * 0.98 + t * s), -0.08 * s);
            ctx.quadraticCurveTo(k * (R * 0.98 + t * s + 0.03 * s), 0.1 * s, k * (R * 0.98 + t * s), 0.3 * s);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    } else if (B.ears === 'fold') {
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(k * 0.12 * s, -R * 0.86);
        ctx.quadraticCurveTo(k * 0.4 * s, -R * 1.02, k * R * 1.1, -0.1 * s);
        ctx.lineTo(k * 0.22 * s, -0.18 * s);
        ctx.closePath();
        ctx.fillStyle = B.face === 'mask' ? P.dark : earC;
        ctx.fill();
        ctx.stroke();
      }
    }
    // the muzzle, nose and mouth
    const mz = B.face === 'mask' || B.face === 'muzzle' ? null : P.light;
    if (B.face === 'jowls') {
      // a wide muzzle with heavy jowls hanging down each side
      ctx.fillStyle = mz;
      ctx.beginPath();
      ctx.ellipse(0, 0.15 * s, 0.22 * s, 0.13 * s, 0, 0, TAU);
      for (const k of [-1, 1]) {
        ctx.moveTo((k + 1) * 0.12 * s, 0.22 * s);
        ctx.ellipse(k * 0.12 * s, 0.22 * s, 0.12 * s, 0.085 * s, 0, 0, TAU);
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,36,20,0.55)';
      ctx.lineWidth = Math.max(1, s * 0.028);
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.12 * s, 0.22 * s, 0.12 * s, 0.085 * s, 0, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
      }
    } else if (mz) {
      ctx.beginPath();
      ctx.ellipse(0, 0.15 * s, (B.snout === 'long' ? 0.14 : 0.17) * s, (B.snout === 'long' ? 0.14 : 0.115) * s, 0, 0, TAU);
      ctx.fillStyle = mz;
      ctx.fill();
    }
    if (B.face === 'beard') {
      // a big shaggy beard under the nose
      ctx.fillStyle = P.light;
      ctx.beginPath();
      ctx.ellipse(0, 0.2 * s, 0.21 * s, 0.18 * s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0.2 * s, 0.21 * s, 0.18 * s, 0, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      if (s > 18) {
        ctx.strokeStyle = 'rgba(40,40,44,0.3)';
        ctx.lineWidth = Math.max(1, s * 0.022);
        ctx.beginPath();
        for (const t of [-0.1, 0, 0.1]) {
          ctx.moveTo(t * s, 0.2 * s);
          ctx.lineTo(t * 1.15 * s, 0.33 * s);
        }
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.ellipse(0, 0.1 * s, 0.065 * s, 0.045 * s, 0, 0, TAU);
    ctx.fillStyle = P.nose;
    ctx.fill();
    if (s > 18) {
      ctx.beginPath();
      ctx.ellipse(-0.02 * s, 0.085 * s, 0.022 * s, 0.012 * s, 0, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
    }
    const mouthC = B.face === 'mask' || B.face === 'muzzle' || dark ? 'rgba(255,240,226,0.7)' : 'rgba(58,36,20,0.8)';
    if (s > 14 && B.face === 'jowls') {
      // an underbite: two little bottom teeth showing
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(58,36,20,0.6)';
      ctx.lineWidth = Math.max(0.8, s * 0.016);
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(k * 0.075 * s - 0.022 * s, 0.215 * s);
        ctx.lineTo(k * 0.075 * s, 0.17 * s);
        ctx.lineTo(k * 0.075 * s + 0.022 * s, 0.215 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (s > 14 && B.face !== 'beard') {
      ctx.strokeStyle = mouthC;
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(-0.07 * s, 0.17 * s);
      ctx.quadraticCurveTo(-0.035 * s, 0.21 * s, 0, 0.15 * s);
      ctx.quadraticCurveTo(0.035 * s, 0.21 * s, 0.07 * s, 0.17 * s);
      ctx.stroke();
    }
    // eyes: open and shiny when awake, gently shut when it's comfy
    const ey = -0.04 * s, ex = 0.16 * s;
    for (const k of [-1, 1]) {
      if (mood === 0 && s > 10) {
        if (dark || B.face === 'cap') {
          ctx.beginPath();
          ctx.arc(k * ex, ey, 0.09 * s, 0, TAU);
          ctx.fillStyle = dark ? P.light : 'rgba(255,255,255,0)';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(k * ex, ey, 0.07 * s, 0, TAU);
        ctx.fillStyle = B.eye || '#1a100a';
        ctx.fill();
        if (B.eye) {
          ctx.beginPath();
          ctx.arc(k * ex, ey, 0.035 * s, 0, TAU);
          ctx.fillStyle = '#10141c';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(k * ex - 0.025 * s, ey - 0.025 * s, 0.026 * s, 0, TAU);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(k * ex, ey - 0.03 * s, 0.065 * s, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.strokeStyle = dark ? 'rgba(255,244,230,0.92)' : '#2a1608';
        ctx.lineWidth = Math.max(1.2, s * 0.04);
        ctx.stroke();
      }
      if (s > 18) {
        ctx.fillStyle = 'rgba(255,120,140,0.32)';
        ctx.beginPath();
        ctx.ellipse(k * 0.26 * s, 0.08 * s, 0.065 * s, 0.04 * s, 0, 0, TAU);
        ctx.fill();
      }
    }
    // front paws tucked under the chin
    if (s > 13 && !B.noPaws) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1.1, s * 0.05);
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(k * 0.15 * s, R * 0.9, 0.1 * s, 0.075 * s, 0, 0, TAU);
        ctx.fillStyle = B.coat && B.coat.includes('collar') ? P.light : P.fur;
        ctx.fill();
        ctx.stroke();
        if (s > 26) {
          ctx.beginPath();
          ctx.moveTo(k * 0.15 * s - 0.03 * s, R * 0.9 + 0.01 * s);
          ctx.lineTo(k * 0.15 * s - 0.03 * s, R * 0.9 + 0.06 * s);
          ctx.moveTo(k * 0.15 * s + 0.03 * s, R * 0.9 + 0.01 * s);
          ctx.lineTo(k * 0.15 * s + 0.03 * s, R * 0.9 + 0.06 * s);
          ctx.lineWidth = Math.max(1, s * 0.025);
          ctx.stroke();
          ctx.lineWidth = Math.max(1.1, s * 0.05);
        }
      }
    }
    // a topknot of hair tied up with a bow
    if (B.bow && s > 10) {
      const bx = 0.06 * s, by = -R * 0.9;
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath();
      ctx.ellipse(bx, by - 0.04 * s, 0.08 * s, 0.07 * s, 0, 0, TAU);
      ctx.fillStyle = hf;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = B.bow;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(bx, by + 0.02 * s);
        ctx.lineTo(bx + k * 0.13 * s, by - 0.04 * s);
        ctx.lineTo(bx + k * 0.12 * s, by + 0.09 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(bx, by + 0.025 * s, 0.035 * s, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
