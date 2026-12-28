// koi.js — Koi Pond
// A quiet pond. Tap the water to scatter food and the koi glide over to eat it. Every bite makes a koi bigger, and
// every koi earns coins each second (bigger koi earn a lot more), even while you're away. Feed a pond enough and a
// baby koi appears: there are 25 real kinds of koi (Kohaku, Showa, Asagi, Ogon, Kumonryu and more, some born with
// long butterfly fins or sparkling Gin Rin scales) to collect in the koi book. Spend coins in the shop on each pond:
// clearer water, tasty food, an auto feeder, a mini waterfall, a fountain, a stone lantern, a red bridge, toys the
// koi push around and young koi. Dig up to five ponds, each with its own look, and switch between them at the bottom.
// The koi look and swim like real ones: scales, see-through fins, eyes on the sides of the head and barbels; a few
// tail beats and then a long glide, slow curving turns, resting in the shade, trailing after each other, playing
// with the toys, rising to gulp at the surface and sinking deeper. Swish your finger quickly through the water and
// they dart away and dive.
import { Game, TAU, clamp, lerp, rand, pick, seeded } from './kit.js';
import { short, shopCard, ago } from './sim.js';

const MAX_KOI = 9;
const BABY_EVERY = 12;
const POND = { x: 10, y: 20, w: 340, h: 560 };
const CORNER = 60;
const RED = '#e2401c';
const INK = '#17171d';
const DARK = '#202028';
const BRIDGE_Y = 250;
const FOUNT = { x: 180, y: 330 };

// The kinds of koi, all real varieties. Each one makes a koi's colour and patches: u is how far down the body a
// patch sits (0 the nose, 1 the tail), v how far to one side (-1 to 1; past that it wraps over the side), r its size.
// net: a dark net of scales; pine: a dark centre in every scale (Matsuba); doitsu: no scales except a row of big ones
// down the back; moto: black where the front fins join the body; side: the colour where they join; metal: a shining
// skin. w is how likely a baby is to be that kind (the rare ones are low).
const SHIRO = '#f6f3ec';
const SUMI = '#18181e';
const count = (a, b) => Math.floor(rand(a, b + 1));
const patch = (u0, u1, v, r0, r1, c) => ({ u: rand(u0, u1), v: rand(-v, v), r: rand(r0, r1), c });
// a few big patches stepping down the back, like a Kohaku's
const steps = (c, a, b, u0 = 0.05, u1 = 0.68) => {
  const n = count(a, b);
  return Array.from({ length: n }, (_, i) => ({ u: lerp(u0, u1, n > 1 ? i / (n - 1) : 0.4) + rand(-0.04, 0.04), v: rand(-0.35, 0.35), r: rand(0.5, 0.75), c }));
};
// small spots along the back (never on the head)
const dots = (c, a, b) => Array.from({ length: count(a, b) }, () => patch(0.28, 0.85, 0.55, 0.14, 0.26, c));
// big patches anywhere, wrapping round the body
const wraps = (c, a, b) => Array.from({ length: count(a, b) }, () => patch(0.04, 0.88, 0.8, 0.5, 0.75, c));
// colour down both sides of the belly
const flanks = (c, u0, u1, n) => Array.from({ length: n }, (_, i) => [1, -1].map((s) => ({ u: lerp(u0, u1, i / (n - 1)), v: s * 1.15, r: 0.42, c }))).flat();
const ORANGE = '#f07a30';
const KINDS = [
  { id: 'kohaku', name: 'Kohaku', desc: 'White with red patches', w: 10, base: SHIRO, spots: () => steps(RED, 2, 4) },
  { id: 'sanke', name: 'Taisho Sanke', desc: 'White, red and little black spots', w: 10, base: SHIRO, spots: () => [...steps(RED, 2, 3), ...dots(SUMI, 3, 6)] },
  { id: 'showa', name: 'Showa', desc: 'Black with red and white', w: 9, base: SUMI, moto: true, spots: () => [...steps(RED, 2, 3, 0.04, 0.6), ...wraps(SHIRO, 2, 3)] },
  { id: 'shiroutsuri', name: 'Shiro Utsuri', desc: 'Black and white', w: 5, base: SUMI, moto: true, spots: () => wraps(SHIRO, 3, 4) },
  { id: 'hiutsuri', name: 'Hi Utsuri', desc: 'Black and fiery orange', w: 4, base: SUMI, moto: true, spots: () => wraps('#ec5a1e', 3, 4) },
  { id: 'kiutsuri', name: 'Ki Utsuri', desc: 'Black and yellow', w: 3, base: SUMI, moto: true, spots: () => wraps('#efcb3a', 3, 4) },
  { id: 'bekko', name: 'Shiro Bekko', desc: 'White with little black spots', w: 7, base: SHIRO, spots: () => dots(SUMI, 4, 7) },
  { id: 'asagi', name: 'Asagi', desc: 'A blue net of scales and orange sides', w: 5, base: '#8ea8c0', net: '#34495e', side: ORANGE, spots: () => [...flanks(ORANGE, 0.14, 0.8, 5), { u: 0.08, v: 1.05, r: 0.38, c: ORANGE }, { u: 0.08, v: -1.05, r: 0.38, c: ORANGE }] },
  { id: 'shusui', name: 'Shusui', desc: 'No scales, just a blue row down its back', w: 4, base: '#b3c9da', doitsu: '#2f527e', side: '#ec6a2a', spots: () => flanks('#ec6a2a', 0.15, 0.85, 5) },
  { id: 'goshiki', name: 'Goshiki', desc: 'Red patches over a dark blue net', w: 2, base: '#7a8696', net: '#1c2634', spots: () => steps(RED, 2, 4) },
  { id: 'kujaku', name: 'Kujaku', desc: 'Shining white with orange and a gold net', w: 2, base: '#eef0ee', metal: true, net: '#c08a3a', spots: () => steps('#f08a34', 2, 4) },
  { id: 'tancho', name: 'Tancho', desc: 'White with one red circle on its head', w: 2, base: SHIRO, spots: () => [{ u: 0.1, v: 0, r: 0.5, c: RED, round: true }] },
  { id: 'kigoi', name: 'Kigoi', desc: 'Lemon yellow all over', w: 6, base: '#f2d24a', spots: () => [] },
  { id: 'soragoi', name: 'Soragoi', desc: 'Soft blue-grey, like the sky', w: 7, base: '#93a2b0', net: '#5c6c7c', spots: () => [] },
  { id: 'ochiba', name: 'Ochiba', desc: 'Blue-grey with brown, like autumn leaves', w: 4, base: '#9eabb6', net: '#64707c', spots: () => steps('#a8723c', 2, 4) },
  { id: 'benigoi', name: 'Benigoi', desc: 'Deep red all over', w: 6, base: '#d8481e', spots: () => [] },
  { id: 'karasu', name: 'Karasugoi', desc: 'Black as a crow', w: 4, base: '#1b1b21', spots: () => [] },
  { id: 'chagoi', name: 'Chagoi', desc: 'Brown, big and very friendly', w: 8, base: '#a9763f', net: '#6e4822', spots: () => [] },
  { id: 'ogon', name: 'Yamabuki Ogon', desc: 'Shining gold', w: 5, base: '#f4b42a', metal: true, spots: () => [] },
  { id: 'platinum', name: 'Platinum Ogon', desc: 'Shining silver-white', w: 5, base: '#e8ecef', metal: true, spots: () => [] },
  { id: 'orenji', name: 'Orenji Ogon', desc: 'Shining orange', w: 4, base: '#f6862c', metal: true, spots: () => [] },
  { id: 'kinmatsuba', name: 'Kin Matsuba', desc: 'Gold with dark pine-cone scales', w: 2, base: '#f0b232', metal: true, pine: '#5a3810', spots: () => [] },
  { id: 'akamatsuba', name: 'Aka Matsuba', desc: 'Red with dark pine-cone scales', w: 2, base: '#d4552a', pine: '#3a1206', spots: () => [] },
  { id: 'hariwake', name: 'Hariwake', desc: 'Silver with gold patches', w: 2, base: '#e6eaec', metal: true, spots: () => steps('#f2b63a', 2, 4) },
  { id: 'kumonryu', name: 'Kumonryu', desc: 'Black and white swirls, and no scales', w: 2, base: SUMI, doitsu: '#08080c', spots: () => wraps(SHIRO, 4, 6) },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
// two things a koi of any kind can be born with
const EXTRAS = [
  { id: 'butterfly', name: 'Butterfly fins', desc: 'Long, flowing fins. Any kind can have them' },
  { id: 'ginrin', name: 'Gin Rin', desc: 'Sparkling scales. Any kind can have them' },
];
const pickKind = () => {
  let r = rand(0, KINDS.reduce((a, k) => a + k.w, 0));
  for (const k of KINDS) if ((r -= k.w) < 0) return k;
  return KINDS[0];
};
const newKoi = (size, K = pickKind()) => ({ size, fed: 0, kind: K.id, base: K.base, spots: K.spots(), long: Math.random() < 0.1, gin: !K.doitsu && Math.random() < 0.12 });
const koiName = (k) => `${k.gin ? 'Gin Rin ' : ''}${k.long ? 'Butterfly ' : ''}${(KIND[k.kind] || KINDS[0]).name}`;
// koi saved before there were named kinds: work out which kind each one is from its colours
function guessKind(k) {
  const s = k.spots || [];
  const by = { [DARK]: 'showa', '#f7b62a': 'ogon', '#e6ebef': 'platinum', '#7f9bb4': 'asagi', '#ff7a2a': 'benigoi', '#b27a46': 'chagoi' };
  if (by[k.base]) return by[k.base];
  if (s.some((p) => p.round)) return 'tancho';
  return s.some((p) => p.c === INK) ? 'sanke' : 'kohaku';
}
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lighten = (h, t) => rgbOf(h).map((v) => Math.round(v + (255 - v) * t)).join(',');
const isDark = (h) => {
  const [r, g, b] = rgbOf(h);
  return r * 0.3 + g * 0.59 + b * 0.11 < 70;
};

// 1 for a baby, 0 for a big fish (babies are a little chubbier and quicker)
const baby = (k) => clamp((46 - k.size) / 24, 0, 1);
const bodyLen = (k) => k.size * 1.3;
// half the body's width, where it is widest
const bodyW = (k) => bodyLen(k) * (0.135 + 0.015 * baby(k));
// coins a second: bigger koi earn a lot more (a 46 cm koi about 1, a 92 cm one about 4)
const koiRate = (k) => (k.size * k.size) / 2000;

// how wide the body is along its length: a rounded snout, widest at the shoulders just behind the head, then a long
// smooth taper to the slim stalk of the tail
const prof = (t) => (t < 0.3 ? 0.56 + 0.44 * Math.sin((t / 0.3) * (Math.PI / 2)) : 1 - 0.84 * Math.pow((t - 0.3) / 0.7, 1.7));
const N = 22;
// each patch's slightly wobbly outline, worked out once from the patch itself (so it is the same every time)
const OUTLINES = new WeakMap();
const outline = (s) => {
  let o = OUTLINES.get(s);
  if (!o) {
    const r = seeded(Math.abs(Math.floor(s.u * 9973 + s.v * 7919 + s.r * 104729)) + 7);
    const ph = [r() * TAU, r() * TAU, r() * TAU];
    o = Array.from({ length: 14 }, (_, k) => {
      const a = (k / 14) * TAU;
      return s.round ? 1 : 1 + 0.16 * Math.sin(2 * a + ph[0]) + 0.1 * Math.sin(3 * a + ph[1]) + 0.07 * Math.sin(5 * a + ph[2]);
    });
    OUTLINES.set(s, o);
  }
  return o;
};

// how far a point is from the pond's rounded edge (less than 0 is outside), and which way is back into the water
function edge(x, y) {
  const R = CORNER;
  const cx = clamp(x, POND.x + R, POND.x + POND.w - R);
  const cy = clamp(y, POND.y + R, POND.y + POND.h - R);
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.hypot(dx, dy);
  if (d > 0) return { d: R - d, nx: -dx / d, ny: -dy / d };
  const sides = [[x - POND.x, 1, 0], [POND.x + POND.w - x, -1, 0], [y - POND.y, 0, 1], [POND.y + POND.h - y, 0, -1]];
  sides.sort((a, b) => a[0] - b[0]);
  return { d: sides[0][0], nx: sides[0][1], ny: sides[0][2] };
}

// somewhere in the open water to swim to
const spot = () => ({ x: rand(POND.x + 60, POND.x + POND.w - 60), y: rand(POND.y + 70, POND.y + POND.h - 70) });
// the turn from angle a to angle b, between -PI and PI (a is kept between 0 and TAU)
const angleTo = (a, b) => ((b - a + Math.PI * 3) % TAU) - Math.PI;
// blend two #rrggbb colours
const mix = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};
const rateText = (r) => (r < 10 ? (Math.round(r * 10) / 10).toFixed(1) : short(r));

// The five ponds you can dig, in order. pads are the shady things floating on top that koi like to rest under
// (lily pads, or paper lanterns at night); extra is what else makes the pond its own.
const PINK = ['#ffd0e0', '#ffb0cc', '#ffe58a'];
const WHITE = ['#ffffff', '#eceef6', '#ffd84a'];
const YELLOW = ['#fff6c0', '#ffe27a', '#f0a830'];
const THEMES = [
  {
    name: 'Lily Pond', water: ['#1a6a6a', '#0a3a44'], light: '120,220,200', stones: ['#5a5a52', '#6a6a60', '#7a786c'],
    pads: [{ x: 70, y: 110, r: 34, a: 0.4, flower: PINK }, { x: 300, y: 190, r: 28, a: 2.1 }, { x: 40, y: 450, r: 30, a: 4 }, { x: 292, y: 500, r: 36, a: 5.2, flower: PINK }, { x: 112, y: 150, r: 18, a: 1 }],
  },
  {
    name: 'Blossom Pond', water: ['#2a7488', '#0c3a50'], light: '170,225,255', stones: ['#6a5c60', '#786a6e', '#887a7c'], extra: 'petals', current: [7, 3],
    pads: [{ x: 290, y: 120, r: 30, a: 1.2, flower: WHITE }, { x: 60, y: 330, r: 26, a: 3.3 }, { x: 250, y: 470, r: 24, a: 5.6, flower: WHITE }],
  },
  {
    name: 'Maple Pond', water: ['#2c6a50', '#0e362c'], light: '230,230,160', stones: ['#665846', '#766652', '#86765e'], extra: 'leaves', current: [-4, 3],
    pads: [{ x: 80, y: 180, r: 30, a: 0.9 }, { x: 280, y: 410, r: 34, a: 3.9 }],
  },
  {
    name: 'Moon Pond', water: ['#1c3a6e', '#08183a'], light: '150,180,255', stones: ['#3a3e4e', '#454a5c', '#50556a'], extra: 'moon', night: true,
    pads: [{ x: 90, y: 150, r: 16, lantern: true }, { x: 272, y: 330, r: 16, lantern: true }, { x: 110, y: 470, r: 16, lantern: true }],
  },
  {
    name: 'Moss Pond', water: ['#3a7a48', '#123a22'], light: '200,255,170', stones: ['#4a5a3c', '#566848', '#627654'], extra: 'reeds',
    pads: [{ x: 250, y: 110, r: 26, a: 2.6, flower: YELLOW }, { x: 96, y: 300, r: 30, a: 0.3 }, { x: 268, y: 440, r: 24, a: 4.4, flower: YELLOW }],
  },
];

// What you can buy for each pond. bonus is how much more that pond's koi earn (per level); a later pond's things
// cost more. Toys float about and the koi push them around.
const UPS = {
  water: { icon: '💧', name: 'Clearer water', costs: [60, 400, 2500], bonus: 0.15, desc: 'See down to the pebbles. Koi here earn 15% more each level' },
  food: { icon: '🌰', name: 'Tasty food', costs: [100, 700, 4000], desc: 'Every bite makes a koi grow 40% more each level' },
  feeder: { icon: '⚙', name: 'Auto feeder', costs: [250, 1500, 8000], desc: 'Drops food into the pond by itself, faster each level' },
  fall: { icon: '🌊', name: 'Mini waterfall', costs: [500], bonus: 0.3, desc: 'Fresh splashing water. Koi here earn 30% more' },
  fountain: { icon: '🌈', name: 'Fountain', costs: [1200], bonus: 0.25, desc: 'A sparkling spray in the middle. Koi here earn 25% more' },
  lantern: { icon: '🏮', name: 'Stone lantern', costs: [800], bonus: 0.15, desc: 'Glows by the water. Koi here earn 15% more' },
  bridge: { icon: '🪵', name: 'Red bridge', costs: [5000], bonus: 0.4, desc: 'An arched bridge to swim under. Koi here earn 40% more' },
  duck: { icon: '🦆', name: 'Rubber duck', costs: [150], bonus: 0.1, toy: true, desc: 'Bobs about while the koi nudge it. +10%' },
  ball: { icon: '🔴', name: 'Floating ball', costs: [300], bonus: 0.1, toy: true, desc: 'The koi bump it all over the pond. +10%' },
  boat: { icon: '⚓', name: 'Toy boat', costs: [450], bonus: 0.1, toy: true, desc: 'A little paper boat to push along. +10%' },
};
const POND_UPS = ['water', 'food', 'feeder', 'fall', 'fountain', 'lantern', 'bridge'];
const TOYS = ['duck', 'ball', 'boat'];
const TOY_R = { duck: 10, ball: 9, boat: 11 };
const FEED_EVERY = [0, 6, 3.5, 2];
const POND_COST = [2000, 12000, 60000, 250000];
const KOI_COST = 300;
const priceFor = (base, pond) => Math.round((base * Math.pow(2.5, pond)) / 10) * 10;
const bonusOf = (p) => 1 + Object.keys(UPS).reduce((a, id) => a + (UPS[id].bonus || 0) * ((p.up && p.up[id]) || 0), 0);
const pondRate = (p) => p.koi.reduce((a, k) => a + koiRate(k), 0) * bonusOf(p);

export default class KoiGame extends Game {
  constructor(env) {
    super(env, { id: 'koi', bg: '#0e3a40', calm: true });
    const saved = this.load('ponds', null);
    if (saved && Array.isArray(saved.list) && saved.list.length) this.ponds = saved;
    else {
      // (from before there could be more than one pond: that pond becomes the first)
      const old = this.load('pond', null);
      const first = old && Array.isArray(old.koi) && old.koi.length ? old : { koi: [newKoi(46, KIND.kohaku), newKoi(38), newKoi(30)], eaten: 0, toBaby: 0 };
      this.ponds = { cur: 0, coins: 0, list: [first] };
    }
    for (const p of this.ponds.list) p.up = p.up || {};
    // every koi has a kind (older ones are worked out from their colours), and the koi book lists the kinds found
    this.ponds.found = this.ponds.found || [];
    for (const p of this.ponds.list) {
      for (const k of p.koi) {
        k.kind = k.kind || guessKind(k);
        this.discover(k);
      }
    }
    this.icons = {};
    this.ponds.coins = this.ponds.coins || 0;
    this.runs = []; // the swimming fish of each pond visited this time
    this.caustic = Array.from({ length: 16 }, () => ({ x: rand(0, 360), y: rand(0, 640), r: rand(30, 70), ph: rand(0, TAU) }));
    this.saveT = 0;
    this.hudT = 0;
    this.feedT = 2;
    this.fallT = 0;
    this.fountT = 0;
    this.hop = 0;
    this.enter(clamp(this.ponds.cur || 0, 0, this.ponds.list.length - 1));
    this.rateNow = this.rate();
    // coins earned while you were away (at half speed, for up to 4 hours)
    const away = this.ponds.last ? (Date.now() - this.ponds.last) / 1000 : 0;
    if (away > 60) {
      const got = this.rateNow * Math.min(away, 4 * 3600) * 0.5;
      if (got >= 1) {
        this.ponds.coins += got;
        this.awayMsg = `While you were away (${ago(away)}), your koi earned 🪙 ${short(got)}`;
      }
    }
    this.ponds.last = Date.now();
  }

  spawn(k) {
    const { x, y } = spot();
    const a = rand(0, TAU);
    // (the body starts stretched out behind the head, not crumpled into one spot)
    const seg = bodyLen(k) / 9;
    const spine = Array.from({ length: 10 }, (_, i) => ({ x: x - Math.cos(a) * seg * i, y: y - Math.sin(a) * seg * i }));
    return {
      k, x, y, a, spine,
      v: rand(17, 24) + baby(k) * 8, // its own cruising speed
      cur: rand(8, 16), av: 0, amp: 0.5, wig: rand(0, TAU), finPh: rand(0, TAU),
      mode: 'cruise', modeT: rand(2, 6), dest: spot(), lead: null, toy: null, wander: rand(0, TAU),
      beating: true, beatT: rand(0.3, 1.5),
      depth: rand(0.2, 0.7), depthGoal: rand(0.2, 0.7),
      react: rand(0.15, 0.6), flee: 0, fleeA: 0,
      gulp: 0, sleep: 0, rest: 0, seed: rand(0, 100),
    };
  }

  init() {
    this.env.hud.set([['coins', 'Coins', `🪙 ${short(this.ponds.coins)}`], ['rate', 'Per second', `+${rateText(this.rateNow)}`], ['koi', 'Koi', this.fish.length]]);
    const B = POND.y + POND.h;
    this.prevBtn = { x: 14, y: B + 10, w: 38, h: 40, label: '‹', size: 26, color: 'rgba(255,255,255,0.14)', on: () => this.go(-1) };
    this.nextBtn = { x: 308, y: B + 10, w: 38, h: 40, label: '›', size: 26, color: 'rgba(255,255,255,0.14)', on: () => this.go(1) };
    this.shopBtn = { x: 232, y: B + 12, w: 70, h: 36, label: 'Shop', size: 14, color: '#ffd166', ink: '#2a1a00', on: () => this.openShop() };
    this.buttons = [this.prevBtn, this.nextBtn, this.shopBtn];
  }

  intro() {
    this.showIntro({
      kicker: 'Relax',
      title: 'Koi Pond',
      steps: [
        '<b>Tap the water</b> to scatter food. The koi swim over to eat.',
        'Every bite makes a koi bigger, and <b>bigger koi earn more coins</b> every second, even while you’re away. Feed a pond enough and a baby koi appears: there are <b>25 real kinds</b> to find for your koi book.',
        'Spend coins in the <b>shop</b>: clearer water, a mini waterfall, toys, a bridge, young koi and more. Dig new ponds too: there are five, each with its own look.',
        'Swish your finger fast and they dart away. Your ponds are saved.',
      ],
      play: 'Visit the pond',
    });
  }

  reset() {
    this.sync();
    if (this.awayMsg) {
      this.env.toast(this.awayMsg);
      this.awayMsg = null;
    }
  }

  /* ---------- ponds and coins ---------- */

  // show pond i (its fish carry on from where they were if you've been there already)
  enter(i) {
    this.ponds.cur = i;
    this.data = this.ponds.list[i];
    this.data.up = this.data.up || {};
    this.theme = THEMES[i % THEMES.length];
    this.pads = this.theme.pads;
    if (!this.runs[i]) this.runs[i] = this.data.koi.map((k) => this.spawn(k));
    this.fish = this.runs[i];
    this.food = [];
    this.ripples = [];
    this.bubbles = [];
    this.scare = null;
    this.last = null;
    this.floaters = this.makeFloaters();
    this.toys = TOYS.filter((id) => this.data.up[id]).map((id) => this.makeToy(id));
    const r = seeded(31 + i);
    this.pebbles = Array.from({ length: 70 }, () => ({
      x: POND.x + r() * POND.w, y: POND.y + r() * POND.h, rx: 2.5 + r() * 5, ry: 2 + r() * 3.5, a: r() * TAU,
      c: ['#8a8270', '#a09880', '#6a6458', '#b0a890', '#7a7060'][Math.floor(r() * 5)],
    }));
    this.fade = 1;
    for (const f of this.fish) if (f.mode === 'play') f.mode = 'cruise';
  }

  rate() {
    if (this.data && this.fish) this.data.koi = this.fish.map((f) => f.k);
    return this.ponds.list.reduce((a, p) => a + pondRate(p), 0);
  }

  sync() {
    const { hud } = this.env;
    hud.update('coins', `🪙 ${short(this.ponds.coins)}`);
    hud.update('rate', `+${rateText(this.rateNow)}`);
    hud.update('koi', this.fish.length);
  }

  persist() {
    this.data.koi = this.fish.map((f) => f.k);
    this.ponds.last = Date.now();
    this.save('ponds', this.ponds);
    this.env.store.remove('koi.pond'); // the old one-pond save, now moved over
    const all = this.ponds.list.flatMap((p) => p.koi);
    const eaten = this.ponds.list.reduce((a, p) => a + (p.eaten || 0), 0);
    this.saveBest({ koi: all.length, eaten, big: Math.round(Math.max(...all.map((k) => k.size))), ponds: this.ponds.list.length, rate: Math.round(this.rateNow * 10) / 10 }, () => true);
  }

  go(d) {
    const n = this.ponds.list.length;
    if (n < 2 || this.state !== 'play') return;
    this.persist();
    this.enter((this.ponds.cur + d + n) % n);
    this.persist();
    this.sync();
  }

  dig() {
    const i = this.ponds.list.length;
    if (i >= THEMES.length) return;
    this.env.overlay.hide();
    this.persist();
    const koi = [newKoi(34), newKoi(28), newKoi(24)];
    for (const k of koi) this.discover(k);
    this.ponds.list.push({ koi, eaten: 0, toBaby: 0, up: {} });
    this.enter(i);
    this.rateNow = this.rate();
    this.persist();
    this.sync();
    this.env.toast(`You dug the ${this.theme.name}! Three young koi moved in.`);
    this.sfx.cheer();
    this.env.haptic('success');
    this.fx.burst(180, 300, { count: 30, colors: ['#ffffff', '#ffd88a', '#7af0b0'], speed: 160, life: 0.9, size: 3 });
  }

  openShop() {
    if (this.state !== 'play') return;
    this.renderShop();
  }

  renderShop() {
    const d = this.data;
    const pi = this.ponds.cur;
    const coins = this.ponds.coins;
    const row = (id) => {
      const u = UPS[id];
      const lvl = d.up[id] || 0;
      const n = u.costs.length;
      const name = n > 1 ? `${u.name} ${lvl}/${n}` : u.name;
      if (lvl >= n) return { id, icon: u.icon, name, desc: u.desc, status: n > 1 ? 'max' : 'owned' };
      const price = priceFor(u.costs[lvl], pi);
      return { id, icon: u.icon, name, desc: u.desc, price, can: coins >= price };
    };
    const next = this.ponds.list.length;
    const dig = next < THEMES.length
      ? { id: 'dig', icon: '🪏', name: `Dig the ${THEMES[next].name}`, desc: 'A new pond with three young koi, and its own look', price: POND_COST[next - 1], can: coins >= POND_COST[next - 1] }
      : { id: 'dig', icon: '🪏', name: 'All five ponds', desc: 'You have dug every pond there is', status: 'max' };
    const full = this.fish.length >= MAX_KOI;
    const kp = priceFor(KOI_COST, pi);
    const young = full
      ? { id: 'swap', icon: this.koiIcon('kohaku'), name: 'Swap a koi', desc: 'One of your most common koi goes to live in a friend’s pond, and a young koi of a random kind moves in', price: kp, can: coins >= kp }
      : { id: 'koi', icon: this.koiIcon('kohaku'), name: 'A young koi', desc: 'A young koi of a random kind moves in. Maybe one you haven’t found yet!', price: kp, can: coins >= kp };
    const F = this.ponds.found;
    const book = [...KINDS, ...EXTRAS].map((K) => {
      const got = F.includes(K.id);
      return { id: `book-${K.id}`, icon: this.koiIcon(K.id, !got), name: K.name, desc: K.desc, status: got ? 'owned' : 'locked', tag: got ? 'Found' : '' };
    });
    shopCard(this, {
      kicker: `🪙 ${short(coins)}  ·  +🪙${rateText(this.rateNow)}/s`,
      title: 'Pond shop',
      text: 'Bigger koi earn more coins every second, even while you’re away.',
      sections: [
        { title: this.theme.name, note: `its koi earn +🪙${rateText(pondRate(d))}/s`, items: POND_UPS.map(row) },
        { title: 'Koi', note: `${this.fish.length} of ${MAX_KOI} in this pond`, items: [young] },
        { title: 'Toys', note: 'the koi play with them', items: TOYS.map(row) },
        { title: 'Ponds', note: `you have ${next} of ${THEMES.length}`, items: [dig] },
        { title: 'Koi book', note: `found ${F.filter((id) => KIND[id]).length} of ${KINDS.length} kinds`, items: book },
      ],
      onBuy: (id) => this.buy(id),
      onClose: () => {},
    });
  }

  buy(id) {
    const P = this.ponds;
    const d = this.data;
    const pay = (cost) => {
      if (P.coins < cost) {
        this.sfx.nope();
        this.env.toast(`You need 🪙 ${short(cost)} for that`);
        return false;
      }
      P.coins -= cost;
      this.sfx.buy();
      this.env.haptic('medium');
      return true;
    };
    if (id === 'dig') {
      const next = P.list.length;
      if (next < THEMES.length && pay(POND_COST[next - 1])) {
        this.dig();
        return;
      }
    } else if (id === 'koi' || id === 'swap') {
      if (pay(priceFor(KOI_COST, P.cur))) {
        if (this.fish.length >= MAX_KOI) {
          // (one of the most common kind moves out to make room: the smallest of them, never a rare one first)
          const many = (k) => this.fish.filter((o) => o.k.kind === k.kind).length;
          const keep = (k) => many(k) * 100 + ((KIND[k.kind] || {}).w || 5) - (k.long ? 40 : 0) - (k.gin ? 40 : 0) - k.size * 0.01;
          const out = this.fish.reduce((a, b) => (keep(b.k) > keep(a.k) ? b : a));
          this.fish.splice(this.fish.indexOf(out), 1);
          for (const o of this.fish) if (o.lead === out) o.modeT = 0;
        }
        const s = spot();
        const b = this.addKoi(newKoi(26), s.x, s.y, rand(0, TAU));
        const fresh = this.discover(b.k);
        this.env.toast(`A young ${koiName(b.k)} moved in!${fresh ? ' It’s new in your koi book.' : ''}`);
      }
    } else if (UPS[id]) {
      const u = UPS[id];
      const lvl = d.up[id] || 0;
      if (lvl < u.costs.length && pay(priceFor(u.costs[lvl], P.cur))) {
        d.up[id] = lvl + 1;
        if (u.toy) this.toys.push(this.makeToy(id));
        if (id === 'feeder') this.feedT = 0.5;
      }
    }
    this.rateNow = this.rate();
    this.sync();
    this.persist();
    this.renderShop();
  }

  makeToy(kind) {
    const s = spot();
    return { kind, x: s.x, y: s.y, vx: rand(-8, 8), vy: rand(-8, 8), rot: rand(0, TAU), spin: 0, ph: rand(0, TAU) };
  }

  // what drifts on the surface: petals, leaves or fireflies; reeds grow at the edge
  makeFloaters() {
    const ex = this.theme.extra;
    const anywhere = () => ({ x: rand(POND.x, POND.x + POND.w), y: rand(POND.y, POND.y + POND.h), rot: rand(0, TAU), ph: rand(0, TAU) });
    if (ex === 'petals') return Array.from({ length: 26 }, () => ({ ...anywhere(), vr: rand(-0.6, 0.6), s: rand(3, 5), c: pick(['#ffd3e0', '#ffc0d4', '#ffe6ee']) }));
    if (ex === 'leaves') return Array.from({ length: 11 }, () => ({ ...anywhere(), vr: rand(-0.3, 0.3), s: rand(7, 11), c: pick(['#e8642a', '#f2a033', '#c8402a', '#e88a2a']) }));
    if (ex === 'moon') return Array.from({ length: 9 }, () => ({ ...anywhere(), vx: rand(-6, 6), vy: rand(-6, 6) }));
    if (ex === 'reeds') {
      const r = seeded(11);
      return [[22, 250], [340, 90], [334, 540], [30, 520]].map(([x, y]) => ({
        x, y,
        blades: Array.from({ length: 22 }, () => ({ a: r() * TAU, l: 14 + r() * 26, w: 1.8 + r() * 1.6, bend: (r() - 0.5) * 0.35, c: ['#5a9a3a', '#6aac44', '#4a8a30', '#7abc50'][Math.floor(r() * 4)], ph: r() * TAU, tail: r() < 0.2 })),
      }));
    }
    return [];
  }

  // where a koi likes to rest: in the shade of the pads, by the waterfall, under the bridge
  restSpots() {
    const s = [...this.pads];
    if (this.data.up.fall) s.push({ x: 180, y: 76, r: 16 });
    if (this.data.up.bridge) s.push({ x: 110, y: BRIDGE_Y, r: 14 }, { x: 250, y: BRIDGE_Y, r: 14 });
    return s;
  }

  /* ---------- input ---------- */

  down(p) {
    if (this.state !== 'play' || p.y > POND.y + POND.h + 4) return;
    for (let i = 0; i < 3; i++) this.drop(p.x + rand(-14, 14), p.y + rand(-14, 14));
    this.ripples.push({ x: p.x, y: p.y, r: 4, a: 0.6 });
    this.sfx.plop();
    this.last = { x: p.x, y: p.y, t: this.t };
  }

  // a pellet of food lands in the water (food tapped onto the stones lands in the water instead)
  drop(x, y) {
    if (this.food.length > 30) this.food.shift();
    const fd = { x, y, life: 14, bob: rand(0, TAU), t0: this.t };
    const e = edge(fd.x, fd.y);
    if (e.d < 14) {
      fd.x += e.nx * (14 - e.d);
      fd.y += e.ny * (14 - e.d);
    }
    this.food.push(fd);
  }

  move(p) {
    const l = this.last;
    if (!l) return;
    const dt = Math.max(0.001, this.t - l.t);
    const sp = Math.hypot(p.x - l.x, p.y - l.y) / dt;
    if (sp > 500 && Math.hypot(p.x - l.x, p.y - l.y) > 12) {
      this.ripples.push({ x: p.x, y: p.y, r: 6, a: 0.45 });
      this.scare = { x: p.x, y: p.y, t: this.t };
      for (const f of this.fish) {
        if (Math.hypot(f.x - p.x, f.y - p.y) < 120) {
          // a quick flick away, then a dive
          f.flee = rand(0.8, 1.2);
          f.fleeA = Math.atan2(f.y - p.y, f.x - p.x) + rand(-0.3, 0.3);
          f.depthGoal = 0.9;
          f.mode = 'cruise';
          f.dest = spot();
          f.modeT = rand(4, 8);
          f.sleep = 0;
        }
      }
      if (Math.random() < 0.3) this.sfx.splash();
    }
    this.last = { x: p.x, y: p.y, t: this.t };
  }

  up() {
    this.last = null;
  }

  key(e) {
    if (this.state !== 'play') return;
    if (e.code === 'ArrowLeft') this.go(-1);
    if (e.code === 'ArrowRight') this.go(1);
  }

  /* ---------- the world ---------- */

  update(dt) {
    const P = this.ponds;
    // coins from every pond, all the time (and if the phone slept with the game open, the time it was asleep too,
    // like time away)
    P.coins += this.rateNow * dt;
    const now = Date.now();
    if (this.wall && now - this.wall > 60000) {
      const away = (now - this.wall) / 1000;
      const got = this.rateNow * Math.min(away, 4 * 3600) * 0.5;
      if (got >= 1) {
        P.coins += got;
        this.env.toast(`While you were away (${ago(away)}), your koi earned 🪙 ${short(got)}`);
      }
    }
    this.wall = now;
    this.dirty = true;
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.25;
      this.env.hud.update('coins', `🪙 ${short(P.coins)}`);
    }
    for (const r of this.ripples) {
      r.r += dt * 50;
      r.a -= dt * 0.35;
    }
    this.ripples = this.ripples.filter((r) => r.a > 0);
    for (const b of this.bubbles) {
      b.t += dt;
      b.x += Math.sin(b.t * 5 + b.s) * dt * 3;
    }
    this.bubbles = this.bubbles.filter((b) => b.t < b.life);
    for (const c of this.caustic) c.ph += dt * 0.6;
    this.fade = Math.max(0, this.fade - dt * 2.5);
    this.hop = Math.max(0, this.hop - dt * 3);
    const up = this.data.up;
    // the auto feeder drops a pellet now and then
    if (up.feeder) {
      this.feedT -= dt;
      if (this.feedT <= 0) {
        this.feedT = FEED_EVERY[up.feeder] * rand(0.8, 1.2);
        const s = spot();
        this.drop(s.x, s.y);
        this.ripples.push({ x: s.x, y: s.y, r: 3, a: 0.4 });
        this.hop = 1;
      }
    }
    // the waterfall and the fountain keep the water rippling
    if (up.fall) {
      this.fallT -= dt;
      if (this.fallT <= 0) {
        this.fallT = 0.5;
        this.ripples.push({ x: 180 + rand(-8, 8), y: 48, r: 4, a: 0.4 });
      }
    }
    if (up.fountain) {
      this.fountT -= dt;
      if (this.fountT <= 0) {
        this.fountT = 0.9;
        this.ripples.push({ x: FOUNT.x, y: FOUNT.y, r: 12, a: 0.3 });
      }
    }
    const ex = this.theme.extra;
    if (ex === 'petals' || ex === 'leaves') {
      const [cx, cy] = this.theme.current;
      const slow = ex === 'leaves' ? 0.6 : 1;
      for (const p of this.floaters) {
        p.ph += dt;
        p.x += (cx + Math.sin(p.ph * 0.7) * 4) * dt * slow;
        p.y += (cy + Math.cos(p.ph * 0.5) * 3) * dt * slow;
        p.rot += p.vr * dt;
        if (p.x > POND.x + POND.w + 14) p.x = POND.x - 14;
        if (p.x < POND.x - 14) p.x = POND.x + POND.w + 14;
        if (p.y > POND.y + POND.h + 14) p.y = POND.y - 14;
        if (p.y < POND.y - 14) p.y = POND.y + POND.h + 14;
      }
    } else if (ex === 'moon') {
      for (const p of this.floaters) {
        p.ph += dt;
        p.x += (p.vx + Math.sin(p.ph * 0.8) * 8) * dt;
        p.y += (p.vy + Math.cos(p.ph * 0.6) * 8) * dt;
        if (p.x < POND.x || p.x > POND.x + POND.w) p.vx = -p.vx;
        if (p.y < POND.y || p.y > POND.y + POND.h) p.vy = -p.vy;
      }
    }
    for (const fd of this.food) {
      fd.life -= dt;
      fd.bob += dt * 3;
    }
    this.food = this.food.filter((fd) => fd.life > 0);
    for (const f of this.fish) this.swim(f, dt);
    for (const t of this.toys) this.moveToy(t, dt);
    if (this.prevBtn) {
      const many = P.list.length > 1;
      this.prevBtn.hidden = !many;
      this.nextBtn.hidden = !many;
    }
    this.saveT -= dt;
    if (this.dirty && this.saveT <= 0) {
      this.dirty = false;
      this.saveT = 3;
      this.persist();
    }
  }

  // a toy floats about: it drifts, the koi bump it, and it bounces off the edge and the other toys
  moveToy(t, dt) {
    const r = TOY_R[t.kind];
    t.ph += dt;
    t.vx += Math.cos(t.ph * 0.37 + 1) * 3 * dt;
    t.vy += Math.sin(t.ph * 0.29) * 3 * dt;
    for (const f of this.fish) {
      const w = bodyW(f.k);
      const mx = f.x + Math.cos(f.a) * w * 0.6;
      const my = f.y + Math.sin(f.a) * w * 0.6;
      const d = Math.hypot(t.x - mx, t.y - my);
      const touch = r + w * 0.7;
      if (d < touch && d > 0.1) {
        t.x += ((t.x - mx) / d) * (touch - d);
        t.y += ((t.y - my) / d) * (touch - d);
        t.vx = lerp(t.vx, Math.cos(f.a) * f.cur * 0.9 + ((t.x - mx) / d) * 8, 0.3);
        t.vy = lerp(t.vy, Math.sin(f.a) * f.cur * 0.9 + ((t.y - my) / d) * 8, 0.3);
        t.spin += rand(-1, 1) * 0.6;
      }
    }
    for (const o of this.toys) {
      if (o === t) continue;
      const d = Math.hypot(t.x - o.x, t.y - o.y);
      const room = r + TOY_R[o.kind];
      if (d < room && d > 0.1) {
        t.x += ((t.x - o.x) / d) * (room - d) * 0.5;
        t.y += ((t.y - o.y) / d) * (room - d) * 0.5;
      }
    }
    const fr = Math.exp(-dt * 0.6);
    t.vx *= fr;
    t.vy *= fr;
    t.spin *= Math.exp(-dt);
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    const sp = Math.hypot(t.vx, t.vy);
    if (t.kind === 'ball') t.rot += (t.spin + sp * 0.05) * dt;
    else if (sp > 2) t.rot += angleTo(((t.rot % TAU) + TAU) % TAU, Math.atan2(t.vy, t.vx)) * Math.min(1, dt * 2);
    else t.rot += t.spin * dt * 0.3;
    const e = edge(t.x, t.y);
    if (e.d < r + 2) {
      t.x += e.nx * (r + 2 - e.d);
      t.y += e.ny * (r + 2 - e.d);
      const vn = t.vx * e.nx + t.vy * e.ny;
      if (vn < 0) {
        t.vx -= 1.6 * vn * e.nx;
        t.vy -= 1.6 * vn * e.ny;
      }
    }
  }

  // what a koi does next when there is nothing to eat: rest, follow a friend, play with a toy, or cruise somewhere
  choose(f) {
    const r = Math.random();
    // (a koi only follows one that nobody is following yet, so they make a line rather than a pile)
    const taken = (o) => this.fish.some((x) => x !== f && x.mode === 'follow' && x.lead === o);
    const others = this.fish.filter((o) => o !== f && !(o.mode === 'follow' && o.lead === f) && !taken(o));
    f.lead = null;
    f.toy = null;
    f.dest = null;
    if (f.mode !== 'rest' && r < 0.3) {
      f.mode = 'rest';
      f.modeT = rand(4, 9);
      // koi like the shade under the lily pads
      if (Math.random() < 0.6) {
        const p = pick(this.restSpots());
        const a = rand(0, TAU);
        f.dest = { x: p.x + Math.cos(a) * p.r * 0.4, y: p.y + Math.sin(a) * p.r * 0.4 };
      }
      f.depthGoal = rand(0.3, 0.8);
    } else if (this.toys.length && r < 0.45) {
      f.mode = 'play';
      f.toy = pick(this.toys);
      f.modeT = rand(4, 7);
      f.depthGoal = 0.05;
    } else if (others.length && r < 0.68) {
      f.mode = 'follow';
      f.lead = pick(others);
      f.modeT = rand(5, 11);
    } else {
      f.mode = 'cruise';
      f.dest = spot();
      f.modeT = rand(6, 12);
      f.depthGoal = rand(0.15, 0.75);
    }
  }

  swim(f, dt) {
    const k = f.k;
    const w = bodyW(k);
    const reach = w * prof(0) * 0.8;
    const mouthX = f.x + Math.cos(f.a) * reach;
    const mouthY = f.y + Math.sin(f.a) * reach;
    // the mouth closes again after a gulp
    f.gulp = Math.max(0, f.gulp - dt * 2.4);
    f.modeT -= dt;

    // food: the nearest pellet it has noticed (one further away takes a moment longer to notice)
    let want = null;
    let best = 1e9;
    if (f.flee <= 0) {
      for (const fd of this.food) {
        const d = Math.hypot(fd.x - mouthX, fd.y - mouthY);
        if (d < 280 && d < best && this.t - fd.t0 > f.react + d / 320) {
          best = d;
          want = fd;
        }
      }
    }
    if (!want && f.flee <= 0 && f.modeT <= 0) this.choose(f);

    let gx;
    let gy;
    let speed;
    let urgent = false;
    let hover = false;
    if (f.flee > 0) {
      f.flee -= dt;
      gx = Math.cos(f.fleeA);
      gy = Math.sin(f.fleeA);
      speed = 150;
      urgent = true;
    } else if (want) {
      gx = want.x - mouthX;
      gy = want.y - mouthY;
      const off = Math.abs(angleTo(f.a, Math.atan2(gy, gx)));
      // hurry over, then slow down to take it (and slow right down if it has to turn round)
      speed = clamp(best * 0.9, 12, 58 + 16 * baby(k)) * (best < 50 && off > 1 ? 0.45 : 1);
      urgent = best > 30;
      f.depthGoal = 0;
      if (best < 36) f.gulp = Math.max(f.gulp, 0.5);
      if (best < Math.max(5, w * 0.7)) {
        this.food.splice(this.food.indexOf(want), 1);
        this.eat(f, mouthX, mouthY);
      }
    } else if (f.mode === 'follow' && f.lead) {
      // trail along a little behind another koi's tail
      const L = f.lead;
      const tail = L.spine[L.spine.length - 1];
      gx = tail.x - Math.cos(L.a) * 14 - f.x;
      gy = tail.y - Math.sin(L.a) * 14 - f.y;
      speed = clamp(Math.hypot(gx, gy) * 0.7, 4, L.cur + 14);
      f.depthGoal = clamp(L.depth + 0.08, 0, 1);
    } else if (f.mode === 'play' && f.toy && this.toys.includes(f.toy)) {
      // swim at a toy and give it a push with the nose
      gx = f.toy.x - mouthX;
      gy = f.toy.y - mouthY;
      speed = clamp(Math.hypot(gx, gy) * 0.8, 12, f.v * 1.3);
    } else if (f.mode === 'rest') {
      if (f.dest && Math.hypot(f.dest.x - f.x, f.dest.y - f.y) > 16) {
        gx = f.dest.x - f.x;
        gy = f.dest.y - f.y;
        speed = clamp(Math.hypot(gx, gy) * 0.5, 7, f.v * 0.8);
      } else {
        // hang still, turning very slowly with the fins paddling. Now and then it rises to gulp at the surface,
        // and if it stays still long enough it dozes off
        f.dest = null;
        hover = true;
        f.rest += dt;
        const drift = f.a + Math.sin(this.t * 0.25 + f.seed) * 0.9;
        gx = Math.cos(drift);
        gy = Math.sin(drift);
        speed = 2.5 + Math.sin(this.t * 0.4 + f.seed) * 1.5;
        if (f.rest > 2.5 && f.depthGoal > 0.1) f.sleep = Math.min(1, f.sleep + dt * 0.5);
        if (f.sleep < 0.5 && Math.random() < dt * 0.05) {
          f.depthGoal = 0;
          f.gulp = 1;
          this.ripples.push({ x: mouthX, y: mouthY, r: 2, a: 0.35 });
        }
      }
    } else {
      // cruise to a spot, wandering a little on the way
      if (f.mode !== 'cruise') f.mode = 'cruise';
      if (!f.dest || Math.hypot(f.dest.x - f.x, f.dest.y - f.y) < 30) f.dest = spot();
      f.wander += rand(-1, 1) * dt * 1.2;
      const d = Math.hypot(f.dest.x - f.x, f.dest.y - f.y) || 1;
      gx = (f.dest.x - f.x) / d + Math.cos(f.wander) * 0.45;
      gy = (f.dest.y - f.y) / d + Math.sin(f.wander) * 0.45;
      speed = f.v;
    }
    if (!hover) {
      f.rest = 0;
      f.sleep = Math.max(0, f.sleep - dt * 2);
    }
    const gl = Math.hypot(gx, gy) || 1;
    gx /= gl;
    gy /= gl;
    // the pond's edge: look a little ahead and curve away from it, rather than bumping into it
    const ahead = 26 + f.cur * 0.9;
    for (const [px, py, m, s] of [[f.x, f.y, 46, 2.2], [f.x + Math.cos(f.a) * ahead, f.y + Math.sin(f.a) * ahead, 40, 2.6]]) {
      const e = edge(px, py);
      if (e.d < m) {
        const push = Math.min(1.6, Math.pow(1 - e.d / m, 2));
        gx += e.nx * push * s;
        gy += e.ny * push * s;
      }
    }
    // some personal space, and keeping away from where the water was just swished
    let sx = 0;
    let sy = 0;
    for (const o of this.fish) {
      if (o === f) continue;
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      const room = (k.size + o.k.size) * 0.55;
      if (d < room && d > 0.1) {
        const s = 1 - d / room;
        sx += ((f.x - o.x) / d) * s;
        sy += ((f.y - o.y) / d) * s;
      }
    }
    const sep = want ? 0.5 : f.mode === 'follow' ? 0.8 : 1.3;
    gx += sx * sep;
    gy += sy * sep;
    const sc = this.scare;
    if (sc && this.t - sc.t < 4 && f.flee <= 0) {
      const d = Math.hypot(f.x - sc.x, f.y - sc.y);
      if (d < 130 && d > 0.1) {
        const s = (1 - d / 130) * (1 - (this.t - sc.t) / 4) * 2;
        gx += ((f.x - sc.x) / d) * s;
        gy += ((f.y - sc.y) / d) * s;
      }
    }
    // turning: a smooth curve that eases in and out (slow fish turn slowly; a scared one flicks round)
    f.a = ((f.a % TAU) + TAU) % TAU;
    const diff = angleTo(f.a, Math.atan2(gy, gx));
    const maxTurn = f.flee > 0 ? 7 : 0.8 + f.cur / 38;
    f.av += (clamp(diff * 2.4, -maxTurn, maxTurn) - f.av) * Math.min(1, dt * (f.flee > 0 ? 12 : 3.2));
    f.a += f.av * dt;
    // speed: a few strong tail beats, then a glide where it coasts and slowly loses speed
    f.beatT -= dt;
    if (f.beatT <= 0) {
      f.beating = !f.beating;
      f.beatT = f.beating ? rand(0.7, 1.6) : rand(0.9, 2.4);
    }
    let ampGoal = 0.25;
    if (f.cur < speed && (urgent || f.beating || speed < 6)) {
      f.cur += (speed - f.cur) * Math.min(1, dt * (urgent ? 5 : 1.6));
      ampGoal = urgent ? 1.4 : clamp(0.35 + speed / 30, 0.3, 1);
    } else if (f.cur > speed) f.cur -= (f.cur - speed) * Math.min(1, dt * 1.2);
    else f.cur -= (f.cur - speed * 0.5) * Math.min(1, dt * 0.3);
    f.amp = lerp(f.amp, ampGoal, Math.min(1, dt * 3));
    f.wig += dt * (1.5 + f.amp * (2.2 + f.cur / 16));
    f.finPh += dt * (3 + (1 - clamp(f.cur / 30, 0, 1)) * 3);
    f.depth = lerp(f.depth, f.depthGoal, Math.min(1, dt * (f.flee > 0 ? 1.5 : 0.35)));
    f.x += Math.cos(f.a) * f.cur * dt;
    f.y += Math.sin(f.a) * f.cur * dt;
    const e = edge(f.x, f.y);
    if (e.d < 10) {
      f.x += e.nx * (10 - e.d);
      f.y += e.ny * (10 - e.d);
    }
    // the body follows the head, but each joint only bends so far, so a fish turns instead of curling up in a ball
    const seg = bodyLen(k) / 9;
    const sp = f.spine;
    sp[0].x = f.x;
    sp[0].y = f.y;
    let prev = f.a;
    for (let i = 1; i < sp.length; i++) {
      const a = sp[i - 1];
      const b = sp[i];
      let ang = Math.atan2(a.y - b.y, a.x - b.x);
      const bend = ((ang - prev + Math.PI * 3) % TAU) - Math.PI;
      if (bend > 0.2) ang = prev + 0.2;
      else if (bend < -0.2) ang = prev - 0.2;
      b.x = a.x - Math.cos(ang) * seg;
      b.y = a.y - Math.sin(ang) * seg;
      prev = ang;
    }
  }

  eat(f, mx, my) {
    const tasty = 1 + 0.4 * (this.data.up.food || 0);
    f.k.size = Math.min(92, f.k.size + 0.9 * (60 / (f.k.size + 20)) * tasty);
    f.k.fed++;
    this.data.eaten = (this.data.eaten || 0) + 1;
    this.data.toBaby = (this.data.toBaby || 0) + 1;
    f.gulp = 1;
    this.sfx.slurp();
    // a ring on the water and a few bubbles where it took the food
    this.ripples.push({ x: mx, y: my, r: 3, a: 0.45 });
    for (let i = 0; i < 3; i++) this.bubbles.push({ x: mx + rand(-3, 3), y: my + rand(-3, 3), r: rand(0.8, 2), t: 0, life: rand(0.6, 1.2), s: rand(0, TAU) });
    if (this.data.toBaby >= BABY_EVERY && this.fish.length < MAX_KOI) {
      this.data.toBaby = 0;
      const b = this.addKoi(newKoi(22), f.x, f.y, (f.a + Math.PI * 0.6) % TAU);
      const fresh = this.discover(b.k);
      this.env.toast(`A baby ${koiName(b.k)} appeared!${fresh ? ' It’s new in your koi book.' : ''}${this.fish.length >= MAX_KOI ? ' This pond is full now.' : ''}`);
      this.sfx.cheer();
      this.fx.burst(f.x, f.y, { count: 20, colors: ['#ffffff', '#ffd88a', '#ff9a5a'], speed: 120, life: 0.8, size: 3 });
    }
    this.rateNow = this.rate();
    this.dirty = true;
    this.sync();
  }

  // a koi joins this pond at x, y, facing a
  addKoi(k, x, y, a) {
    const b = this.spawn(k);
    const seg = bodyLen(k) / 9;
    b.x = x;
    b.y = y;
    b.a = a;
    b.spine.forEach((s, i) => {
      s.x = x - Math.cos(a) * seg * i;
      s.y = y - Math.sin(a) * seg * i;
    });
    this.fish.push(b);
    return b;
  }

  // puts a koi's kind (and its fins and scales) in the koi book; true if any of it is new
  discover(k) {
    const F = this.ponds.found;
    let fresh = false;
    for (const id of [k.kind, k.long && 'butterfly', k.gin && 'ginrin']) {
      if (id && !F.includes(id)) {
        F.push(id);
        fresh = true;
      }
    }
    return fresh;
  }

  /* ---------- drawing the koi ---------- */

  // the smooth middle line of a fish, with its swimming sway (more towards the tail), and both edges of its body
  shape(f) {
    const sp = f.spine;
    const n = sp.length;
    const len = bodyLen(f.k);
    const w = bodyW(f.k);
    const pts = [];
    for (let j = 0; j <= N; j++) {
      const t = j / N;
      const fi = t * (n - 1);
      const i0 = Math.min(n - 2, Math.floor(fi));
      const k = fi - i0;
      const a0 = sp[i0];
      const a1 = sp[i0 + 1];
      const dir = Math.atan2(a0.y - a1.y, a0.x - a1.x);
      const sway = Math.sin(f.wig - t * 3.3) * t * t * len * (0.04 + 0.08 * f.amp);
      pts.push({ x: a0.x + (a1.x - a0.x) * k - Math.sin(dir) * sway, y: a0.y + (a1.y - a0.y) * k + Math.cos(dir) * sway, t });
    }
    for (let j = 0; j <= N; j++) {
      const a = pts[Math.max(0, j - 1)];
      const b = pts[Math.min(N, j + 1)];
      const p = pts[j];
      p.a = j === 0 ? f.a : Math.atan2(a.y - b.y, a.x - b.x);
      p.hw = w * prof(p.t);
      p.nx = -Math.sin(p.a);
      p.ny = Math.cos(p.a);
    }
    return { pts, w, len };
  }

  // a point on the body: u along it (0 the nose, 1 the tail), v across it (-1 to 1, edge to edge), and px more pixels
  // across. It bends with the body, so patterns and scales swim along with the fish
  at(pts, len, u, v, px = 0) {
    const fi = clamp(u, 0, 1) * N;
    const i = Math.min(N - 1, Math.floor(fi));
    const t = fi - i;
    const A = pts[i];
    const B = pts[i + 1];
    const nx = lerp(A.nx, B.nx, t);
    const ny = lerp(A.ny, B.ny, t);
    const off = v * lerp(A.hw, B.hw, t) + px;
    let x = lerp(A.x, B.x, t) + nx * off;
    let y = lerp(A.y, B.y, t) + ny * off;
    if (u < 0) {
      x += ny * -u * len;
      y -= nx * -u * len;
    }
    return [x, y];
  }

  // the outline of the body: rounded snout, down one side, across the tail end, back up the other side
  bodyPath(ctx, pts, dx = 0, dy = 0) {
    const L = pts.map((p) => [p.x + p.nx * p.hw + dx, p.y + p.ny * p.hw + dy]);
    const R = pts.map((p) => [p.x - p.nx * p.hw + dx, p.y - p.ny * p.hw + dy]);
    const h = pts[0];
    ctx.beginPath();
    ctx.ellipse(h.x + dx, h.y + dy, h.hw * 0.9, h.hw, h.a, -Math.PI / 2, Math.PI / 2, false);
    for (let j = 1; j < N; j++) ctx.quadraticCurveTo(L[j][0], L[j][1], (L[j][0] + L[j + 1][0]) / 2, (L[j][1] + L[j + 1][1]) / 2);
    ctx.lineTo(L[N][0], L[N][1]);
    ctx.lineTo(R[N][0], R[N][1]);
    for (let j = N - 1; j >= 1; j--) ctx.quadraticCurveTo(R[j][0], R[j][1], (R[j][0] + R[j - 1][0]) / 2, (R[j][1] + R[j - 1][1]) / 2);
    ctx.closePath();
  }

  // a see-through fin: narrow where it joins the body, fanning out to a rounded edge, with thin rays and a stronger
  // front edge. side mirrors it for the other side; root is the colour where it joins the body (or none); wave
  // ripples the edge of long butterfly fins
  fin(ctx, x, y, ang, len, wide, col, side, root, wave = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(1, side);
    ctx.beginPath();
    ctx.moveTo(0, -wide * 0.16);
    ctx.quadraticCurveTo(len * 0.5, -wide * 0.42, len, -wide * 0.22);
    ctx.bezierCurveTo(len * 1.08, wide * 0.18 + wave, len * 0.82, wide * 0.72 + wave, len * 0.45, wide * 0.66 + wave * 0.6);
    ctx.quadraticCurveTo(len * 0.15, wide * 0.42, 0, wide * 0.16);
    ctx.closePath();
    if (root) {
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, root);
      g.addColorStop(0.36, root);
      g.addColorStop(0.62, col);
      g.addColorStop(1, col);
      ctx.fillStyle = g;
    } else ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = Math.max(0.4, wide * 0.035);
    ctx.beginPath();
    for (let r = 1; r <= 5; r++) {
      const q = r / 6;
      ctx.moveTo(len * 0.05, lerp(-wide * 0.12, wide * 0.12, q));
      ctx.lineTo(len * lerp(0.98, 0.5, q * q), lerp(-wide * 0.2, wide * 0.62, q) + wave * q);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = Math.max(0.6, wide * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -wide * 0.16);
    ctx.quadraticCurveTo(len * 0.5, -wide * 0.42, len, -wide * 0.22);
    ctx.stroke();
    ctx.restore();
  }

  drawKoi(ctx, f, icon = false) {
    const { pts, w, len } = this.shape(f);
    const k = f.k;
    const K = KIND[k.kind] || {};
    const dark = isDark(k.base);
    const metal = K.metal ?? k.metal;
    const deep = icon ? 0 : f.depth;
    const fc = dark ? '58,58,70' : lighten(k.base, 0.45);
    const finCol = `rgba(${fc},${dark ? 0.62 : 0.5})`;
    const root = K.moto ? 'rgba(22,22,28,0.88)' : K.side ? `rgba(${rgbOf(K.side).join(',')},0.75)` : null;
    const slow = 1 - clamp(f.cur / 30, 0, 1);
    const long = !!k.long;
    // its shadow on the pond floor: further off and fainter when the fish swims near the surface
    if (!icon) {
      const so = 3 + (1 - deep) * 8;
      ctx.fillStyle = `rgba(0,20,24,${0.12 + deep * 0.12})`;
      this.bodyPath(ctx, pts, so * 0.6, so);
      ctx.fill();
    }
    // the tail fin: two pointed lobes with a fork between them, swaying behind (long and flowing on a butterfly koi)
    const T = pts[N];
    const back = T.a + Math.PI + Math.sin(f.wig - 3.6) * (0.12 + 0.28 * f.amp);
    const tl = len * (long ? 0.5 : 0.3);
    const spread = long ? 0.62 : 0.52;
    const flow = long ? Math.sin(f.wig * 0.8 + 1) * 0.15 : 0;
    const at = (a, r) => [T.x + Math.cos(a) * r, T.y + Math.sin(a) * r];
    const tip1 = at(back + spread + flow, tl);
    const tip2 = at(back - spread + flow, tl);
    const notch = at(back + flow * 0.5, tl * 0.58);
    const c1 = at(back + spread * 1.4, tl * 0.55);
    const c2 = at(back - spread * 1.4, tl * 0.55);
    const m1 = at(back + spread * 0.5 + flow, tl * 0.95);
    const m2 = at(back - spread * 0.5 + flow, tl * 0.95);
    const tg = ctx.createLinearGradient(T.x, T.y, notch[0], notch[1]);
    tg.addColorStop(0, `rgba(${dark ? '40,40,50' : rgbOf(k.base).join(',')},0.9)`);
    tg.addColorStop(1, finCol);
    ctx.beginPath();
    ctx.moveTo(T.x + T.nx * T.hw * 0.9, T.y + T.ny * T.hw * 0.9);
    ctx.quadraticCurveTo(c1[0], c1[1], tip1[0], tip1[1]);
    ctx.quadraticCurveTo(m1[0], m1[1], notch[0], notch[1]);
    ctx.quadraticCurveTo(m2[0], m2[1], tip2[0], tip2[1]);
    ctx.quadraticCurveTo(c2[0], c2[1], T.x - T.nx * T.hw * 0.9, T.y - T.ny * T.hw * 0.9);
    ctx.closePath();
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = Math.max(0.4, len * 0.006);
    ctx.beginPath();
    for (let r = -4; r <= 4; r++) {
      const e = at(back + r * spread * 0.24 + flow * 0.7, tl * (0.62 + Math.abs(r) * 0.08));
      ctx.moveTo(T.x, T.y);
      ctx.lineTo(e[0], e[1]);
    }
    ctx.stroke();
    // two small fins at the belly and two big ones just behind the head. They paddle in turn, most when the fish
    // hangs still, and fold back along the body when it swims fast
    const fl = long ? 1.75 : 1;
    for (const side of [-1, 1]) {
      const flap = Math.sin(f.finPh + (side > 0 ? 0 : 2.5)) * (0.08 + slow * 0.3);
      const wave = long ? Math.sin(f.wig * 0.9 + side) * len * 0.02 : 0;
      const Q = pts[12];
      this.fin(ctx, Q.x + Q.nx * Q.hw * 0.6 * side, Q.y + Q.ny * Q.hw * 0.6 * side, Q.a + Math.PI - side * (0.5 + slow * 0.25 + flap * 0.4), len * 0.11 * fl, len * 0.08 * fl, finCol, side, null, wave * 0.5);
      const P = pts[5];
      this.fin(ctx, P.x + P.nx * P.hw * 0.72 * side, P.y + P.ny * P.hw * 0.72 * side, P.a + Math.PI - side * (0.55 + slow * 0.6 + flap), len * 0.2 * fl, len * 0.14 * fl, finCol, side, root, wave);
    }
    // the body, with its own pattern and scales
    ctx.save();
    this.bodyPath(ctx, pts);
    if (metal) {
      const h = pts[5];
      const mg = ctx.createRadialGradient(h.x - w * 0.3, h.y - w * 0.3, 0, h.x, h.y, len * 0.75);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.22, k.base);
      mg.addColorStop(1, mix(k.base, '#000000', 0.18));
      ctx.fillStyle = mg;
    } else ctx.fillStyle = k.base;
    ctx.fill();
    ctx.clip();
    for (const s of k.spots) this.blob(ctx, pts, len, w, s);
    this.scales(ctx, pts, len, w, f, K, dark, metal);
    // the body is round: darker down both sides, with soft light along the back
    this.bodyPath(ctx, pts);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = w * 0.7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = w * 1.2;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.strokeStyle = metal ? 'rgba(255,255,255,0.42)' : dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = w * 0.4;
    ctx.beginPath();
    for (let j = 2; j <= 15; j++) (j === 2 ? ctx.moveTo : ctx.lineTo).call(ctx, pts[j].x - pts[j].nx * w * 0.18, pts[j].y - pts[j].ny * w * 0.18);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // the deeper it swims, the more it takes on the colour of the water (more so in cloudy water)
    if (deep > 0.02) {
      ctx.fillStyle = `rgba(16,72,80,${deep * (0.3 + this.murk() * 0.6)})`;
      this.bodyPath(ctx, pts);
      ctx.fill();
    }
    ctx.restore();
    // a soft outline
    this.bodyPath(ctx, pts);
    ctx.strokeStyle = dark ? 'rgba(0,0,0,0.45)' : 'rgba(60,35,25,0.22)';
    ctx.lineWidth = Math.max(0.6, w * 0.07);
    ctx.stroke();
    this.dorsal(ctx, pts, w, f, finCol, dark);
    this.head(ctx, f, pts, w, len, dark);
  }

  // one patch of colour with a slightly wobbly edge, wrapped onto the body so it bends as the fish swims
  blob(ctx, pts, len, w, s) {
    const o = outline(s);
    const n = o.length;
    const ap = s.round ? s.r * w * 0.95 : s.r * len * 0.16;
    const au = s.round ? ap / len : s.r * 0.25;
    const P = o.map((m, k) => {
      const a = (k / n) * TAU;
      return this.at(pts, len, s.u + Math.cos(a) * m * au, s.v, Math.sin(a) * m * ap);
    });
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2);
    for (let k = 0; k < n; k++) {
      const q = P[(k + 1) % n];
      ctx.quadraticCurveTo(P[k][0], P[k][1], (P[k][0] + q[0]) / 2, (P[k][1] + q[1]) / 2);
    }
    ctx.fill();
  }

  // the scales: rows of small curved edges, overlapping from head to tail. Some kinds have a strong dark net, Matsuba
  // a dark centre in each scale, shining koi bright edges and Gin Rin koi sparkles; scaleless koi only have a row of
  // big scales down the back
  scales(ctx, pts, len, w, f, K, dark, metal) {
    const gap = len / N;
    const step = Math.max(1, Math.round(3.4 / gap));
    const r = gap * step * 0.62;
    if (r < 1.1) return;
    if (K.doitsu) {
      ctx.fillStyle = `rgba(${rgbOf(K.doitsu).join(',')},0.85)`;
      ctx.beginPath();
      for (let j = 4; j <= N - 4; j += step) {
        const [x, y] = this.at(pts, len, j / N, 0);
        ctx.moveTo(x + r * 1.15, y);
        ctx.ellipse(x, y, r * 1.15, w * 0.2, pts[j].a, 0, TAU);
      }
      ctx.fill();
      return;
    }
    const rows = [-0.82, -0.5, -0.17, 0.17, 0.5, 0.82];
    const centres = [];
    ctx.beginPath();
    for (let j = 3; j <= N - 2; j += step) {
      const a = pts[j].a + Math.PI;
      rows.forEach((v, i) => {
        const [x, y] = this.at(pts, len, (j + (i % 2 ? step * 0.5 : 0)) / N, v);
        ctx.moveTo(x + Math.cos(a - 1.15) * r, y + Math.sin(a - 1.15) * r);
        ctx.arc(x, y, r, a - 1.15, a + 1.15);
        centres.push(x, y, j * 7 + i, a);
      });
    }
    ctx.strokeStyle = K.net ? `rgba(${rgbOf(K.net).join(',')},0.6)` : metal ? 'rgba(255,255,255,0.32)' : dark ? 'rgba(255,255,255,0.07)' : 'rgba(90,55,35,0.11)';
    ctx.lineWidth = r * (K.net ? 0.42 : 0.2);
    ctx.stroke();
    if (K.pine) {
      ctx.fillStyle = `rgba(${rgbOf(K.pine).join(',')},0.5)`;
      ctx.beginPath();
      for (let i = 0; i < centres.length; i += 4) {
        ctx.moveTo(centres[i] + r * 0.45, centres[i + 1]);
        ctx.arc(centres[i], centres[i + 1], r * 0.45, 0, TAU);
      }
      ctx.fill();
    }
    if (f.k.gin) {
      // (each sparkling scale glints along its edge now and then)
      ctx.lineWidth = r * 0.32;
      ctx.lineCap = 'round';
      for (let i = 0; i < centres.length; i += 4) {
        const h = (centres[i + 2] * 0.618034 + (f.seed || 1) * 0.37) % 1;
        if (h > 0.45) continue;
        const a = 0.25 + 0.75 * Math.max(0, Math.sin(this.t * 1.6 + h * 40));
        const d = centres[i + 3];
        ctx.strokeStyle = `rgba(255,255,255,${a * 0.8})`;
        ctx.beginPath();
        ctx.arc(centres[i], centres[i + 1], r * 0.8, d - 0.55, d + 0.55);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }

  // the fin along the back, seen from above: a thin fin that leans over as the fish turns and sways
  dorsal(ctx, pts, w, f, finCol, dark) {
    const lean = clamp(-(f.av || 0) * 0.4 + Math.sin(f.wig - 1.4) * 0.3 * f.amp, -0.9, 0.9);
    const j0 = 7;
    const j1 = 15;
    ctx.beginPath();
    for (let j = j0; j <= j1; j++) (j === j0 ? ctx.moveTo : ctx.lineTo).call(ctx, pts[j].x, pts[j].y);
    for (let j = j1; j >= j0; j--) {
      const h = w * 0.95 * Math.pow(1 - (j - j0) / (j1 - j0 + 1), 0.6) * lean;
      ctx.lineTo(pts[j].x + pts[j].nx * h, pts[j].y + pts[j].ny * h);
    }
    ctx.closePath();
    ctx.fillStyle = finCol;
    ctx.fill();
    // where it joins the back: a darker line down the middle
    ctx.strokeStyle = dark ? 'rgba(0,0,0,0.55)' : 'rgba(40,25,20,0.2)';
    ctx.lineWidth = Math.max(0.6, w * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let j = j0 - 1; j <= j1; j++) (j === j0 - 1 ? ctx.moveTo : ctx.lineTo).call(ctx, pts[j].x, pts[j].y);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // the head: the edges of the gill covers, nostrils, eyes on the sides, the mouth and two pairs of barbels
  head(ctx, f, pts, w, len, dark) {
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.1)' : 'rgba(60,30,20,0.16)';
    ctx.lineWidth = Math.max(0.5, w * 0.07);
    ctx.beginPath();
    for (const s of [-1, 1]) {
      const a = this.at(pts, len, 0.17, s * 0.98);
      const c = this.at(pts, len, 0.235, s * 0.78);
      const b = this.at(pts, len, 0.215, s * 0.32);
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
    }
    ctx.stroke();
    for (const s of [-1, 1]) {
      const [x, y] = this.at(pts, len, 0.03, s * 0.42);
      this.circle(x, y, Math.max(0.4, w * 0.055), dark ? 'rgba(255,255,255,0.12)' : 'rgba(40,20,15,0.3)');
    }
    // the eyes bulge a little from the sides of the head (the shine stays lit from the top left of the screen)
    const er = Math.max(0.8, w * 0.14);
    for (const s of [-1, 1]) {
      const [x, y] = this.at(pts, len, 0.085, s * 0.9);
      this.circle(x, y, er * 1.18, 'rgba(0,0,0,0.28)');
      this.circle(x, y, er, dark ? '#5e5244' : '#b89c66');
      this.circle(x, y, er * 0.66, '#0e0e12');
      this.circle(x - er * 0.3, y - er * 0.3, er * 0.26, 'rgba(255,255,255,0.85)');
    }
    // the mouth at the tip of the snout (a round O when it gulps) and the barbels at its corners
    const h = pts[0];
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.a);
    const mx = h.hw * 0.85;
    if (f.gulp > 0.08) {
      const r = w * 0.2 * (0.5 + f.gulp * 0.5);
      ctx.fillStyle = dark ? '#060608' : '#4a1c20';
      ctx.beginPath();
      ctx.ellipse(mx - r * 0.2, 0, r * 0.8, r, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(200,200,210,0.4)' : 'rgba(255,225,205,0.7)';
      ctx.lineWidth = Math.max(0.5, r * 0.3);
      ctx.stroke();
    }
    ctx.strokeStyle = dark ? 'rgba(200,200,210,0.5)' : `rgba(${lighten(f.k.base, 0.2)},0.75)`;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const wig = Math.sin(f.wig * 0.7 + s) * 0.1;
      for (const [bx, by, l] of [[mx - w * 0.1, w * 0.3, w * 0.38], [mx - w * 0.3, w * 0.42, w * 0.55]]) {
        ctx.lineWidth = Math.max(0.4, w * 0.055);
        ctx.beginPath();
        ctx.moveTo(bx, s * by);
        ctx.quadraticCurveTo(bx + l * 0.2, s * (by + l * 0.55), bx - l * (0.45 + wig), s * (by + l * 0.85));
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    ctx.restore();
  }

  // a little picture of a koi of a kind, for the shop and the koi book (just a faint shape if it isn't found yet)
  koiIcon(id, hidden = false) {
    const key = `${id}${hidden ? '-' : ''}`;
    if (this.icons[key]) return this.icons[key];
    const K = KIND[id] || (id === 'ginrin' ? KIND.showa : KIND.kohaku);
    const k = { size: 36, fed: 0, kind: K.id, base: K.base, spots: K.spots(), long: id === 'butterfly', gin: id === 'ginrin' };
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const x = c.getContext('2d');
    x.scale(2, 2);
    // swimming up and to the left, with a gentle bend
    const len = bodyLen(k);
    const a = -Math.PI * 0.75;
    const seg = len / 9;
    const hx = 32 + Math.cos(a) * len * (k.long ? 0.62 : 0.55);
    const hy = 32 + Math.sin(a) * len * (k.long ? 0.62 : 0.55);
    const spine = [{ x: hx, y: hy }];
    for (let i = 1; i < 10; i++) {
      const p = spine[i - 1];
      const d = a + i * 0.035;
      spine.push({ x: p.x - Math.cos(d) * seg, y: p.y - Math.sin(d) * seg });
    }
    const f = { k, x: hx, y: hy, a, spine, wig: 1.2, amp: 0.3, finPh: 1, depth: 0, cur: 10, av: 0, gulp: 0, seed: 1 };
    const keep = this.ctx;
    this.ctx = x;
    try {
      this.drawKoi(x, f, true);
    } finally {
      this.ctx = keep;
    }
    if (hidden) {
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = 'rgba(255,255,255,0.2)';
      x.fillRect(0, 0, 64, 64);
    }
    this.icons[key] = `<img src="${c.toDataURL()}" alt="" style="width:100%;height:auto;display:block;transform:scale(1.5)">`;
    return this.icons[key];
  }

  /* ---------- drawing the pond ---------- */

  // how cloudy the water is: clearer water upgrades take it away
  murk() {
    return [0.28, 0.14, 0, 0][this.data.up.water || 0];
  }

  glow(ctx, x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  drawPads(ctx) {
    for (const p of this.pads) {
      if (p.lantern) continue;
      const bob = Math.sin(this.t * 0.6 + p.a) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.moveTo(p.x + 5, p.y + 7 + bob);
      ctx.arc(p.x + 5, p.y + 7 + bob, p.r, p.a + 0.25, p.a + TAU - 0.25);
      ctx.fill();
      ctx.fillStyle = '#4aa04a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + bob);
      ctx.arc(p.x, p.y + bob, p.r, p.a + 0.25, p.a + TAU - 0.25);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1.5;
      for (let k = 1; k < 6; k++) {
        const a = p.a + 0.25 + (k / 6) * (TAU - 0.5);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + bob);
        ctx.lineTo(p.x + Math.cos(a) * p.r * 0.85, p.y + bob + Math.sin(a) * p.r * 0.85);
        ctx.stroke();
      }
      if (p.flower) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + this.t * 0.05;
          ctx.fillStyle = p.flower[k % 2];
          ctx.beginPath();
          ctx.ellipse(p.x + Math.cos(a) * 7, p.y + bob + Math.sin(a) * 7, 8, 4, a, 0, TAU);
          ctx.fill();
        }
        this.circle(p.x, p.y + bob, 4, p.flower[2]);
      }
    }
  }

  // drifting cherry petals or maple leaves
  drawFloaters(ctx) {
    const ex = this.theme.extra;
    if (ex !== 'petals' && ex !== 'leaves') return;
    for (const p of this.floaters) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const s = p.s;
      for (const [dx, dy, col] of [[2, 3, 'rgba(0,0,0,0.14)'], [0, 0, p.c]]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        if (ex === 'petals') {
          ctx.moveTo(-s + dx, dy);
          ctx.quadraticCurveTo(dx, -s * 1.1 + dy, s + dx, -s * 0.3 + dy);
          ctx.lineTo(s * 0.55 + dx, dy);
          ctx.lineTo(s + dx, s * 0.3 + dy);
          ctx.quadraticCurveTo(dx, s * 1.1 + dy, -s + dx, dy);
        } else {
          // a five-pointed maple leaf (the two bottom points shorter)
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const r = i % 2 ? s * 0.42 : i === 4 || i === 6 ? s * 0.7 : s;
            (i ? ctx.lineTo : ctx.moveTo).call(ctx, dx + Math.cos(a) * r, dy + Math.sin(a) * r);
          }
          ctx.closePath();
        }
        ctx.fill();
      }
      if (ex === 'leaves') {
        ctx.strokeStyle = 'rgba(110,40,10,0.4)';
        ctx.lineWidth = Math.max(0.6, s * 0.08);
        ctx.beginPath();
        for (const i of [0, 2, 4, 6, 8]) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.7);
        }
        ctx.moveTo(0, 0);
        ctx.lineTo(0, s * 1.05);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawToy(ctx, t) {
    ctx.save();
    ctx.translate(t.x, t.y + Math.sin(t.ph * 2) * 0.8);
    ctx.rotate(t.rot);
    if (t.kind === 'ball') {
      this.circle(3, 4, 9, 'rgba(0,0,0,0.2)');
      const cols = ['#ff4a4a', '#ffffff', '#3a8aff', '#ffffff', '#ffd23a', '#ffffff'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 9, (i * TAU) / 6, ((i + 1) * TAU) / 6);
        ctx.closePath();
        ctx.fill();
      }
      this.circle(0, 0, 9, null, 'rgba(0,0,0,0.18)', 1);
      this.circle(0, 0, 2.6, '#ffffff');
      ctx.rotate(-t.rot);
      this.circle(-3, -3, 2.6, 'rgba(255,255,255,0.55)');
    } else if (t.kind === 'duck') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(3, 4, 12, 8, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd23a';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 10, 7.5, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-8, -3.5);
      ctx.lineTo(-8, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2bc1c';
      ctx.beginPath();
      ctx.ellipse(-4, 0, 5.5, 4, 0, 0, TAU);
      ctx.fill();
      this.circle(5, 0, 5.4, '#ffd84a');
      ctx.fillStyle = '#ff8a2a';
      ctx.beginPath();
      ctx.ellipse(10.5, 0, 3, 2.1, 0, 0, TAU);
      ctx.fill();
      this.circle(6.5, -2.4, 1, '#1a1a1a');
      this.circle(6.5, 2.4, 1, '#1a1a1a');
      this.circle(-5, -3, 1.8, 'rgba(255,255,255,0.5)');
    } else {
      // a folded paper boat with a little red flag
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(3, 4, 13, 6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f6f2e8';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(6, -5.5);
      ctx.lineTo(-10, -5.5);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-10, 5.5);
      ctx.lineTo(6, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(-6, -5.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(-6, 5.5);
      ctx.stroke();
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.moveTo(0, -0.5);
      ctx.lineTo(7, -6);
      ctx.lineTo(1, -8);
      ctx.closePath();
      ctx.fill();
      this.circle(0, 0, 1.2, '#7a5030');
    }
    ctx.restore();
  }

  drawFountain(ctx) {
    const { x, y } = FOUNT;
    this.glow(ctx, x, y, 30, '255,255,255', 0.25);
    this.circle(x + 2, y + 3, 9, 'rgba(0,0,0,0.2)');
    this.circle(x, y, 9, '#8e8c82', 'rgba(0,0,0,0.25)', 1.5);
    this.circle(x, y, 6, '#6ac0d0');
    // droplets fly out and fall back into the water
    for (let i = 0; i < 18; i++) {
      const ph = (this.t * 0.9 + i / 18) % 1;
      const a = i * 2.399;
      const r = 4 + ph * 28;
      this.circle(x + Math.cos(a) * r, y + Math.sin(a) * r, 1 + Math.sin(ph * Math.PI) * 1.8, `rgba(235,248,255,${0.85 * (1 - ph * 0.6)})`);
    }
    this.circle(x, y, 3.5, 'rgba(255,255,255,0.95)');
  }

  drawWaterfall(ctx) {
    const x = 180;
    const top = 2;
    const bottom = 46;
    // rocks round the top of the fall
    const rocks = [[-30, 8, 16, '#6e6e66'], [30, 9, 15, '#77776e'], [-15, -2, 14, '#84847a'], [16, -1, 13, '#7c7c72'], [-42, 22, 11, '#66665e'], [42, 22, 11, '#6a6a62']];
    for (const [dx, dy, r] of rocks) this.circle(x + dx + 3, dy + 4, r, 'rgba(0,0,0,0.25)');
    for (const [dx, dy, r, c] of rocks) {
      this.circle(x + dx, dy, r, c);
      this.circle(x + dx - r * 0.3, dy - r * 0.3, r * 0.45, 'rgba(255,255,255,0.12)');
    }
    // the water pouring down, with streaks running down it
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, 'rgba(180,225,250,0.9)');
    g.addColorStop(1, 'rgba(225,245,255,0.8)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 11, top);
    ctx.lineTo(x + 11, top);
    ctx.lineTo(x + 14, bottom);
    ctx.lineTo(x - 14, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 8]);
    for (let i = 0; i < 6; i++) {
      ctx.lineDashOffset = -this.t * 80 + i * 5;
      ctx.beginPath();
      ctx.moveTo(x - 9 + i * 3.6, top);
      ctx.lineTo(x - 11.5 + i * 4.6, bottom);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // foam where it lands
    for (let k = 0; k < 8; k++) this.circle(x + (k - 3.5) * 4.5 + Math.sin(this.t * 6 + k) * 1.5, bottom + Math.sin(this.t * 5 + k * 1.7) * 2, 3 + (k % 3), 'rgba(255,255,255,0.8)');
  }

  drawFeeder(ctx) {
    ctx.save();
    ctx.translate(336, 30 - this.hop * 3);
    ctx.rotate(2.35);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-8, -6, 22, 18);
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(9, -3, 12, 6);
    ctx.fillStyle = '#a8763e';
    ctx.strokeStyle = '#6a4420';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-11, -9, 22, 18);
    ctx.strokeRect(-11, -9, 22, 18);
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(11, -3);
    ctx.moveTo(-11, 3);
    ctx.lineTo(11, 3);
    ctx.stroke();
    const tasty = this.data.up.food;
    for (const [px, py] of [[-5, 0], [0, 0], [5, 0], [-2, -6], [3, 6]]) this.circle(px, py, 1.8, tasty ? '#f0b040' : '#c88c46');
    ctx.restore();
  }

  drawStoneLantern(ctx) {
    const x = 26;
    const y = 32;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-12, -9, 24, 24);
    ctx.fillStyle = '#7c7a70';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = '#9a988c';
    ctx.fillRect(-14, -14, 28, 28);
    ctx.strokeStyle = '#6a685e';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -14, 28, 28);
    ctx.fillStyle = '#b0aea0';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = this.theme.night ? '#ffe09a' : '#ffd27a';
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }

  // tufts of reeds on the bank: curved, tapering blades, a few with brown cattail heads
  drawReeds(ctx) {
    for (const c of this.floaters) {
      for (const shadow of [true, false]) {
        const o = shadow ? 2.5 : 0;
        for (const b of c.blades) {
          const a = b.a + Math.sin(this.t * 0.8 + b.ph) * 0.04;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const nx = -sa;
          const ny = ca;
          const bx = c.x + o;
          const by = c.y + o * 1.2;
          const tx = bx + ca * b.l + nx * b.l * b.bend * 1.6;
          const ty = by + sa * b.l + ny * b.l * b.bend * 1.6;
          const mx = bx + ca * b.l * 0.5 + nx * b.l * b.bend;
          const my = by + sa * b.l * 0.5 + ny * b.l * b.bend;
          ctx.fillStyle = shadow ? 'rgba(0,0,0,0.16)' : b.c;
          ctx.beginPath();
          ctx.moveTo(bx + nx * b.w, by + ny * b.w);
          ctx.quadraticCurveTo(mx + nx * b.w * 0.7, my + ny * b.w * 0.7, tx, ty);
          ctx.quadraticCurveTo(mx - nx * b.w * 0.7, my - ny * b.w * 0.7, bx - nx * b.w, by - ny * b.w);
          ctx.closePath();
          ctx.fill();
          if (!shadow && b.tail) {
            ctx.strokeStyle = '#6a4428';
            ctx.lineWidth = 4.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(lerp(bx, mx, 1.15), lerp(by, my, 1.15));
            ctx.lineTo(lerp(mx, tx, 0.55), lerp(my, ty, 0.55));
            ctx.stroke();
            ctx.lineCap = 'butt';
          }
        }
      }
      this.circle(c.x, c.y, 4, '#3a6a28');
    }
  }

  drawBridge(ctx) {
    const y = BRIDGE_Y;
    const x0 = -this.ex - 10;
    const x1 = this.W + this.ex + 10;
    // its shadow on the water, then the wooden deck (lighter in the middle, where it arches up)
    ctx.fillStyle = 'rgba(0,15,20,0.25)';
    ctx.fillRect(x0, y - 4, x1 - x0, 36);
    const g = ctx.createLinearGradient(POND.x, 0, POND.x + POND.w, 0);
    g.addColorStop(0, '#76492a');
    g.addColorStop(0.5, '#ae7a4c');
    g.addColorStop(1, '#76492a');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y - 15, x1 - x0, 30);
    ctx.strokeStyle = 'rgba(60,30,10,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(x0 / 9) * 9; x < x1; x += 9) {
      ctx.moveTo(x, y - 15);
      ctx.lineTo(x, y + 15);
    }
    ctx.stroke();
    // red railings on both sides, with posts
    for (const ry of [y - 16, y + 16]) {
      ctx.strokeStyle = '#c8381f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, ry);
      ctx.lineTo(x1, ry);
      ctx.stroke();
      ctx.strokeStyle = '#ff7a5a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, ry - 1);
      ctx.lineTo(x1, ry - 1);
      ctx.stroke();
      for (let x = 20; x < 360; x += 40) {
        this.circle(x, ry, 4, '#a82a16');
        this.circle(x - 1, ry - 1, 2.2, '#e8503a');
      }
    }
  }

  // the Moon Pond: everything a little darker, then the moon, lanterns and fireflies glowing
  drawNight(ctx) {
    this.fillScreen('rgba(6,14,40,0.34)');
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(POND.x, POND.y, POND.w, POND.h, CORNER) : ctx.rect(POND.x, POND.y, POND.w, POND.h);
    ctx.clip();
    // the moon's reflection, wobbling on the water
    const mx = 262 + Math.sin(this.t * 0.7) * 2;
    const my = 108;
    ctx.globalCompositeOperation = 'lighter';
    this.glow(ctx, mx, my, 74, '190,210,255', 0.2);
    for (const p of this.pads) if (p.lantern) this.glow(ctx, p.x, p.y, 50, '255,180,80', 0.4);
    if (this.data.up.lantern) this.glow(ctx, 26, 32, 80, '255,200,110', 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(232,238,255,0.55)';
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,90,0.45)';
    ctx.lineWidth = 2;
    for (const [dy, len] of [[-9, 26], [1, 34], [11, 22]]) {
      const wob = Math.sin(this.t * 2 + dy) * 3;
      ctx.beginPath();
      ctx.moveTo(mx - len / 2 + wob, my + dy);
      ctx.lineTo(mx + len / 2 + wob, my + dy);
      ctx.stroke();
    }
    // floating paper lanterns: round shades with the candle glowing inside
    for (const p of this.pads) {
      if (!p.lantern) continue;
      const bob = Math.sin(this.t * 0.8 + p.x) * 1.5;
      this.circle(p.x + 3, p.y + 5 + bob, 12, 'rgba(0,0,0,0.25)');
      this.circle(p.x, p.y + bob, 12, '#ffcf73', '#c8742a', 1.5);
      this.circle(p.x, p.y + bob, 8, null, 'rgba(200,116,42,0.5)', 1);
      this.circle(p.x, p.y + bob, 4.5, '#fff3c4');
    }
    ctx.restore();
    // fireflies
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.floaters) {
      const a = Math.max(0, Math.sin(p.ph * 2.6));
      if (a <= 0) continue;
      this.glow(ctx, p.x, p.y, 9, '220,255,120', 0.55 * a);
      this.circle(p.x, p.y, 1.4, `rgba(250,255,200,${a})`);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawBar() {
    const B = POND.y + POND.h;
    this.panel(8, B + 4, 344, 52, 16, 'rgba(0,0,0,0.4)');
    const n = this.ponds.list.length;
    const name = n > 1 ? `${this.theme.name} · ${this.ponds.cur + 1} of ${n}` : this.theme.name;
    const left = BABY_EVERY - (this.data.toBaby || 0);
    const note = this.fish.length < MAX_KOI ? `${left} more bite${left === 1 ? '' : 's'} until a baby koi` : 'This pond is full of koi';
    this.text(name, 142, B + 21, { size: 13 });
    this.text(note, 142, B + 39, { size: 10, weight: 700, color: 'rgba(255,255,255,0.72)' });
  }

  draw(ctx) {
    const { W, H } = this;
    const th = this.theme;
    const up = this.data.up;
    const lvl = up.water || 0;
    // stones round the edge, then the water (cloudier until the water is cleared)
    this.fillScreen(th.stones[0]);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      this.circle(180 + Math.cos(a) * 230, 300 + Math.sin(a) * 372, 40 + (i % 3) * 8, i % 2 ? th.stones[1] : th.stones[2]);
    }
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(POND.x, POND.y, POND.w, POND.h, CORNER) : ctx.rect(POND.x, POND.y, POND.w, POND.h);
    ctx.clip();
    const murk = this.murk();
    const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 420);
    g.addColorStop(0, mix(th.water[0], '#5a6a3a', murk));
    g.addColorStop(1, mix(th.water[1], '#2a3420', murk));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // pebbles on the bottom, once the water is clear enough to see them
    if (lvl >= 2) {
      ctx.globalAlpha = lvl >= 3 ? 0.5 : 0.32;
      for (const p of this.pebbles) {
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, p.a, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // dappled light
    const la = 0.07 * [0.7, 1, 1.3, 1.8][lvl];
    ctx.globalCompositeOperation = 'lighter';
    for (const c of this.caustic) {
      const x = c.x + Math.sin(c.ph) * 14;
      const y = c.y + Math.cos(c.ph * 0.8) * 10;
      this.glow(ctx, x, y, c.r, th.light, la);
    }
    ctx.globalCompositeOperation = 'source-over';
    // food (golden once it's the tasty kind)
    const tasty = up.food;
    for (const fd of this.food) {
      const a = Math.min(1, fd.life / 2);
      this.circle(fd.x, fd.y + Math.sin(fd.bob) * 1.2, 3, tasty ? `rgba(240,180,64,${a})` : `rgba(200,140,70,${a})`, tasty ? `rgba(150,90,20,${a})` : `rgba(120,70,30,${a})`, 1);
    }
    // fish: the deepest first, so ones near the surface swim over them
    for (const f of [...this.fish].sort((a, b) => b.depth - a.depth || a.k.size - b.k.size)) this.drawKoi(ctx, f);
    for (const r of this.ripples) this.circle(r.x, r.y, r.r, null, `rgba(255,255,255,${r.a})`, 1.5);
    // things floating on top
    this.drawPads(ctx);
    this.drawFloaters(ctx);
    for (const t of this.toys) this.drawToy(ctx, t);
    if (up.fountain) this.drawFountain(ctx);
    // the clearest water sparkles in the light
    if (lvl >= 3) {
      for (let i = 0; i < 14; i++) {
        const a = Math.max(0, Math.sin(this.t * 1.7 + i * 2.1));
        if (a > 0.6) this.circle(30 + ((i * 97) % 300), 40 + ((i * 173) % 520), 1.4 * a, `rgba(255,255,255,${(a - 0.6) * 2})`);
      }
    }
    for (const b of this.bubbles) {
      const a = 1 - b.t / b.life;
      this.circle(b.x, b.y, b.r * (1 + b.t), null, `rgba(255,255,255,${0.7 * a})`, 0.8);
      this.circle(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, `rgba(255,255,255,${0.8 * a})`);
    }
    ctx.restore();
    // things on the bank and over the water
    if (th.extra === 'reeds') this.drawReeds(ctx);
    if (up.fall) this.drawWaterfall(ctx);
    if (up.feeder) this.drawFeeder(ctx);
    if (up.lantern) this.drawStoneLantern(ctx);
    if (up.bridge) this.drawBridge(ctx);
    if (th.night) this.drawNight(ctx);
    if (this.fade > 0) this.fillScreen(`rgba(4,10,14,${this.fade})`);
    this.drawBar();
  }
}
