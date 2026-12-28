// fries.js — Fry Night
// You run a little fry shop for five days and five nights. Walk out the back door to the massive potato mountain behind
// the shop and dig potatoes, carry them to the peeler, peel off every spot, fry them, and serve customers at the front
// window. Coins buy a bucket, a sack and a wheelbarrow, an auto peeler, an auto cooker, a bigger fryer, potato robots
// and a fries shooter, and a soda fountain, an onion ring fryer and a milkshake mixer put more on the menu: customers
// then order mixes like fries and a soda. A helper who acts like another player works with you (hire one more). But at
// night some customers aren't human: glowing eyes, a third eye, a smile far too wide.
// Look closely at the window and hit the red emergency button on them before they climb in. The power goes out and has
// to be fixed at the box out back, something eats your potatoes, and something waits in the dark behind the shop.
// Survive five nights. A key hidden in the potato mountain opens the hatch in the kitchen floor: down there is a basement
// with a cold store of potatoes that refills every morning, a backup generator for power cuts, an old safe whose code is
// split across three notes, and a tunnel that is a way out for good.
import { Game, TAU, clamp, lerp, rand, pick, dist, shuffle, roundRectPath, seeded } from './kit.js';
import { short, Stick, keyVec, slide, shopCard } from './sim.js';
import { RINGS, SHAKE } from './art-food.js';

const NIGHTS = 5;
const DAY_LEN = 100;
const NIGHT_LEN = 130;
const FRONT = 150; // the front wall (the street is above it)
const BACK = 506; // the back wall (the lot and the potato mountain are below it)
const LOT = 520;
const WH = 1160;
const COUNTER = { x: 122, y: 164, w: 116, h: 24 };
const WARMER = { x: 46, y: 164, w: 68, h: 32 };
const EMERG = { x: 272, y: 172 };
const PEELER = { x: 12, y: 290, w: 70, h: 80 };
const FRYER = { x: 278, y: 284, w: 70, h: 86 };
const BOARD = { x: 300, y: 412, w: 48, h: 62 };
const HATCH = { x: 157, y: 420, w: 46, h: 34 };
const POWER = { x: 292, y: 572, w: 26, h: 34 };
const DOCK = { x: 60, y: 610 };
const MTN = { x: 180, y: 1150, rx: 390, ry: 390 }; // the massive potato mountain; its top edge is at y 760
const HOPPER = { x: 36, y: 312 };
const BG = { x: -100, y: -100, w: 560, h: WH + 200 }; // the part of the world painted once into a picture
const LAMPS = [132, 262];
const SACKS = { x: 12, y: 382, w: 30, h: 40 };
const PLANT = { x: 12, y: 476, w: 26, h: 28 };
const BIN = { x: 322, y: 382, w: 24, h: 24 };
const CRATES = { x: 226, y: 530, w: 28, h: 22 };
const SOLIDS = [
  { x: -60, y: FRONT, w: 480, h: 14 },
  COUNTER,
  WARMER,
  { x: -60, y: FRONT, w: 70, h: BACK - FRONT + 14 },
  { x: 350, y: FRONT, w: 70, h: BACK - FRONT + 14 },
  { x: -60, y: BACK, w: 210, h: 14 },
  { x: 210, y: BACK, w: 210, h: 14 },
  PEELER,
  FRYER,
  BOARD,
  POWER,
  SACKS,
  PLANT,
  BIN,
  CRATES,
];
// the street: the road, a strip of pavement, then the drive-through lane in front of the shop
const ROAD = 48;
const LANE_TOP = 66;
const LANE = 146; // where the cars' wheels sit in the drive-through
const CAR_GAP = 188;
const CAR_S = 0.72; // cars on the road are a little further away
const CAR_COLS = ['#e0403a', '#4a8aff', '#ffd84a', '#e8e8f0', '#4ad08a', '#9a6aff', '#ff8a3a', '#3a4a5a', '#c8ccd4', '#2aa8a8'];
// car shapes, seen from the side with the front on the left. head is where the driver's face is.
const CAR_KINDS = {
  sedan: {
    len: 86, head: -16, mirror: -46, wheels: [-54, 54], doors: [-44, 6, 54], handles: [-8, 40],
    cab: [[-52, -46], [-32, -92], [40, -92], [64, -46]],
    wins: [[[-46, -48], [-29, -87], [3, -87], [3, -48]], [[9, -48], [9, -87], [37, -87], [56, -48]]],
  },
  hatch: {
    len: 78, head: -14, mirror: -44, wheels: [-50, 50], doors: [-42, 8], handles: [-6],
    cab: [[-48, -46], [-30, -94], [58, -94], [72, -56], [72, -46]],
    wins: [[[-43, -48], [-27, -89], [5, -89], [5, -48]], [[11, -48], [11, -89], [55, -89], [65, -56], [65, -48]]],
  },
  van: {
    len: 90, head: -28, mirror: -58, wheels: [-58, 60], doors: [-60, -2, 44], handles: [-16, 30],
    cab: [[-66, -46], [-54, -100], [90, -100], [90, -46]],
    wins: [[[-60, -50], [-49, -93], [-7, -93], [-7, -50]], [[1, -58], [1, -93], [40, -93], [40, -58]], [[48, -58], [48, -93], [83, -93], [83, -58]]],
  },
  pickup: {
    len: 90, head: -20, mirror: -52, wheels: [-58, 58], doors: [-50, 8], handles: [-14], bed: true,
    cab: [[-56, -46], [-38, -92], [6, -92], [12, -46]],
    wins: [[[-50, -48], [-35, -87], [2, -87], [2, -48]]],
  },
};
const NEW_SIGNS = [['redeyes', 'eyes3'], ['backwards', 'smile'], ['upside', 'fingers'], ['noeyes', 'neck'], []];
const SIGNS = {
  redeyes: { name: 'Glowing red eyes', icon: '🔴' },
  eyes3: { name: 'A third eye', icon: '👁️' },
  backwards: { name: 'Mirror writing in their order', icon: '🪞' },
  smile: { name: 'A smile far too wide for the face', icon: '😁' },
  upside: { name: 'An upside-down face', icon: '🙃' },
  fingers: { name: 'Too many fingers (people have 5)', icon: '✋' },
  noeyes: { name: 'Blank white eyes', icon: '⚪' },
  neck: { name: 'A very long neck', icon: '🦒' },
};
const PERKS = [
  { id: 'hot', icon: '🔥', name: 'Hot oil', d: 'Fries cook 35% faster.' },
  { id: 'tips', icon: '💰', name: 'Big tips', d: 'Customers pay 50% more.' },
  { id: 'patient', icon: '🪑', name: 'Comfy queue', d: 'Customers wait 40% longer.' },
  { id: 'heart', icon: '❤️', name: 'Lucky charm', d: 'Get a heart back (up to 5).' },
  { id: 'arms', icon: '💪', name: 'Strong arms', d: 'Carry 3 more potatoes.' },
  { id: 'peel', icon: '🔪', name: 'Sharp peeler', d: 'Potatoes have fewer spots to peel.' },
  { id: 'legs', icon: '👟', name: 'Quick feet', d: 'Walk 20% faster.' },
  { id: 'brave', icon: '🛡️', name: 'Thick glass', d: 'Not-humans take 3 seconds longer to climb in.' },
  { id: 'gold', icon: '✨', name: 'Golden eye', d: 'Golden potatoes turn up three times as often.' },
];
const CARRY = [
  { name: 'Your hands', icon: '🤲', cap: 2, cost: 0 },
  { name: 'Bucket', icon: '🪣', cap: 5, cost: 30 },
  { name: 'Sack', icon: '🛍️', cap: 10, cost: 160 },
  { name: 'Wheelbarrow', icon: '🛒', cap: 20, cost: 600 },
];
const FRYERS = [
  { name: 'Small fryer', cap: 2, cost: 0 },
  { name: 'Double fryer', cap: 4, cost: 200 },
  { name: 'Big fryer', cap: 6, cost: 650 },
];
const ROBOT_COST = [450, 900, 1800];
// your crew: other players who work the shop with you. One is there from the start; you can hire one more.
const CREW = [
  { name: 'SpudQueen', apron: '#a05ad8', hat: 'cap', hatCol: '#ff7ab0', skin: '#e0a878', hair: '#2a1a10' },
  { name: 'FryGuy_22', apron: '#3a7ae0', hat: 'beanie', hatCol: '#3ac0e8', skin: '#f7d8c0', hair: '#c8a050' },
];
const CREW_COST = [0, 600];
const CHEF = { apron: '#e0403a', hat: 'chef', hatCol: '#f2f4f8', skin: '#f2c9a0', hair: '#6a3a1a' };
// which jobs matter most: a helper drops a job for a more important one
const RANK = { power: 0, rat: 1, counter: 2, fryer: 3, station: 3.5, robot: 4, peel: 5, haul: 6, dig: 7, idle: 8 };
// what's on the menu. Fries are always on it; each machine adds one more thing customers can order.
const MENU = {
  fries: { one: 'fries', two: 'fries', icon: '🍟' },
  soda: { one: 'a soda', two: 'sodas', icon: '🥤' },
  rings: { one: 'onion rings', two: 'boxes of onion rings', icon: RINGS },
  shake: { one: 'a milkshake', two: 'milkshakes', icon: SHAKE },
};
// the machines: where they stand, what they make, and where you stand to use them. Until you buy one, its spot is empty.
const STATIONS = {
  soda: { name: 'Soda fountain', label: 'SODA', cost: 120, batch: 2, time: 2.5, price: 8, burn: false, verb: 'Pour', doing: 'Pouring', box: { x: 12, y: 204, w: 42, h: 62 }, spot: [72, 238] },
  rings: { name: 'Onion ring fryer', label: 'RINGS', cost: 380, batch: 3, time: 7, price: 18, burn: true, verb: 'Fry', doing: 'Frying', box: { x: 60, y: 448, w: 60, h: 46 }, spot: [142, 470] },
  shake: { name: 'Milkshake mixer', label: 'SHAKES', cost: 800, batch: 2, time: 5, price: 26, burn: false, verb: 'Blend', doing: 'Blending', box: { x: 304, y: 206, w: 44, h: 56 }, spot: [282, 240] },
};
const KINDS = Object.keys(STATIONS);
const COST = { peeler: 250, cooker: 650, shooter: 1600, ketchup: 350, torch: 200 };
const SKIN = ['#f2c9a0', '#e0a878', '#c68a5a', '#9a6440', '#6e4428', '#f7d8c0'];
const HAIR = ['#2a1a10', '#6a3a1a', '#c8a050', '#d86a2a', '#9a9aa0', '#1a1a2a', '#e8e0d0'];
const SHIRTS = ['#5a8aff', '#ff7aa0', '#6ad0a0', '#ffb84a', '#a07aff', '#ff6a5a', '#e8e8f0', '#3a3a4a'];
const HATS = ['#e04a4a', '#4a7aff', '#ffb84a', '#6ad0a0', '#a07aff'];
const WORDS = ['One', 'Two', 'Three', 'Four'];
const WIRES = ['#ff4a4a', '#4a8aff', '#ffd84a', '#4ae07a'];
const PEEL = { x: 24, y: 150, w: 312, h: 330 };
const PUZ = { x: 30, y: 160, w: 300, h: 310 };
// the basement under the kitchen hatch: its own room, drawn on its own screen
const BB = { x: -100, y: -100, w: 560, h: 840 }; // the part of it painted once into a picture
const B_LADDER = { x: 180, y: 140 }; // where you stand at the foot of the ladder
const B_BINS = { x: 16, y: 138, w: 66, h: 156 };
const B_SAFE = { x: 284, y: 128, w: 58, h: 64 };
const B_GEN = { x: 270, y: 300, w: 72, h: 58 };
const B_TUN = { x: -6, y: 422, w: 44, h: 86 };
const B_BARREL = { x: 287, y: 452, w: 34, h: 34 };
const B_BULB = { x: 180, y: 300 };
const B_NOTES = [{ x: 122, y: 72, sx: 122, sy: 138, wall: true, rot: -0.07 }, { x: 112, y: 326, rot: 0.35 }, { x: 132, y: 436, rot: -0.4 }];
const B_SOLIDS = [B_BINS, B_SAFE, B_GEN, B_BARREL, { x: 164, y: 40, w: 32, h: 86 }];
const SAFEP = { x: 34, y: 150, w: 292, h: 330 };
const DIM = 'rgba(60,40,30,0.85)';

const IRIS = ['#6a4022', '#3a6ab0', '#4a8a4a', '#8a6a2a', '#3a2a20', '#5a7a8a'];

// a #rrggbb colour made lighter (k > 0) or darker (k < 0)
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

// an eye shape centred on (x, y), w wide each way and h tall each way
const almond = (ctx, x, y, w, h) => {
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x, y - h * 2, x + w, y);
  ctx.quadraticCurveTo(x, y + h * 1.6, x - w, y);
  ctx.closePath();
};

// a potato
const spud = (ctx, x, y, rx, ry, rot = 0, col = '#c48c52') => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.32)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.28, -ry * 0.35, rx * 0.45, ry * 0.32, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(80,45,15,0.5)';
  ctx.fillRect(rx * 0.3, ry * 0.1, 1.2, 1.2);
  ctx.fillRect(-rx * 0.25, ry * 0.35, 1.1, 1.1);
  ctx.restore();
};

// a red carton of fries
const carton = (ctx, x, y, s = 1) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#ffd04a';
  for (let i = 0; i < 5; i++) ctx.fillRect(-6 + i * 2.6, -10 + (i % 2) * 2, 2.2, 9);
  ctx.fillStyle = '#e0a828';
  for (let i = 0; i < 5; i += 2) ctx.fillRect(-6 + i * 2.6, -10, 0.8, 9);
  ctx.fillStyle = '#e0402e';
  ctx.beginPath();
  ctx.moveTo(-7.5, -3);
  ctx.lineTo(7.5, -3);
  ctx.lineTo(5.5, 8);
  ctx.lineTo(-5.5, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b82a1e';
  ctx.fillRect(-7.5, -3, 15, 1.6);
  ctx.fillStyle = '#fff2d8';
  ctx.beginPath();
  ctx.arc(0, 2.6, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
};

// how far a point is from a line segment
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};

export default class FryGame extends Game {
  constructor(env) {
    super(env, { id: 'fries', bg: '#1a1020' });
    this.keys = new Set();
    this.stick = new Stick();
    // the potatoes that make up the mountain
    // (bigger and lighter towards the peak, so it reads as a heap rising towards you, and thick along the edge)
    this.heap = [];
    for (let i = 0; i < 640; i++) {
      const a = rand(Math.PI, TAU);
      const r = i < 170 ? rand(0.9, 1.01) : Math.sqrt(Math.random());
      const x = MTN.x + Math.cos(a) * r * MTN.rx;
      const y = MTN.y + Math.sin(a) * r * MTN.ry;
      if (x < -30 || x > 390) continue;
      const k = 1 + (1 - r) * 0.7;
      this.heap.push({ x, y, h: 1 - r, rx: rand(8, 12) * k, ry: rand(6, 8.5) * k, rot: rand(-0.6, 0.6), shade: rand(0, 1), gold: Math.random() < 0.01 });
    }
    this.heap.sort((a, b) => a.y - b.y);
    this.makeButtons();
    this.newRun();
  }

  newRun() {
    this.n = 1;
    this.phase = 'day';
    this.phaseT = 0;
    this.hearts = 3;
    this.coins = 0;
    this.earned = 0;
    this.served = 0;
    this.caught = 0;
    this.perks = {};
    this.own = { carry: 0, fryer: 0, peeler: false, cooker: false, robots: 0, shooter: false, ketchup: false, torch: false, soda: false, rings: false, shake: false };
    this.stock = { soda: 0, rings: 0, shake: 0 };
    this.st = { soda: { state: 'empty', t: 0, n: 0 }, rings: { state: 'empty', t: 0, n: 0 }, shake: { state: 'empty', t: 0, n: 0 } };
    this.solids = SOLIDS;
    this.raw = 0;
    this.peeled = 0;
    this.bags = 0;
    this.fry = { n: 0, t: 0, state: 'empty' };
    this.p = { x: 180, y: 290, face: 1, carry: 0, bob: 0, moving: false, kx: 0, ky: 0, stun: 0 };
    this.camY = 0;
    this.queue = [];
    this.leaving = [];
    this.spawnT = 8;
    this.shutT = 0;
    this.power = true;
    this.events = [];
    this.shadow = null;
    this.outT = 0;
    this.shadowCool = 0;
    this.muncher = null;
    this.robots = [];
    this.peel = null;
    this.wires = null;
    this.lunge = null;
    this.flash = 0;
    this.digT = 0;
    this.digAnim = 0;
    this.lastDig = -1;
    this.digs = 0;
    this.hasKey = false;
    this.keyPity = 0;
    this.hatchOpen = false;
    this.below = false;
    this.bp = null;
    this.cold = 40; // potatoes in the basement's cold store
    this.code = [0, 1, 2].map(() => Math.floor(Math.random() * 10)); // the old safe's numbers
    this.notes = [false, false, false]; // which of the three notes you've read
    this.safeOpen = false;
    this.dial = null;
    this.dialLast = null;
    this.genNight = 0; // the night the generator was last used (it has fuel for one start a night)
    this.pulls = 0;
    this.pullT = 0;
    this.genRun = 0;
    this.peelT = 0;
    this.act = null;
    this.banner = null;
    this.fly = [];
    this.told = {};
    this.floats = [];
    this.hudT = 0;
    this.car = null;
    this.carT = 6;
    this.crew = [];
    this.addHelper();
  }

  /* ---------- the HUD and cards ---------- */

  init() {
    this.hudSet();
    this.on(window, 'keydown', (e) => {
      if (!this.env.overlay.open) this.keys.add(e.code);
    });
    this.on(window, 'keyup', (e) => this.keys.delete(e.code));
    this.on(window, 'blur', () => this.keys.clear());
  }

  hudSet() {
    this.env.hud.set([
      ['time', `${this.phase === 'day' ? 'Day' : 'Night'} ${this.n}/${NIGHTS}`, this.clockText()],
      ['coins', 'Coins', short(this.coins)],
      ['hearts', 'Hearts', this.heartText()],
    ]);
  }

  heartText() {
    return '♥'.repeat(Math.max(0, this.hearts)) || '–';
  }

  clockText() {
    const len = this.phase === 'day' ? DAY_LEN : NIGHT_LEN;
    let h = (this.phase === 'day' ? 8 : 20) + clamp(this.phaseT / len, 0, 1) * 12;
    h %= 24;
    const hh = Math.floor(h);
    const mm = Math.floor(((h - hh) * 60) / 10) * 10;
    return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
  }

  sync() {
    const { hud } = this.env;
    hud.update('time', this.clockText());
    hud.update('coins', short(this.coins));
    hud.update('hearts', this.heartText());
  }

  intro() {
    this.showIntro({
      kicker: 'Brain',
      title: 'Fry Night',
      steps: [
        '<b>Drag anywhere</b> to walk. Go out the back door and dig potatoes from the <b>potato mountain</b>, then carry them to the <b>peeler</b>. Somewhere in the pile is a <b>key</b> to the hatch in the kitchen floor…',
        'Peel off every spot, fry them, and serve the cars at the <b>drive-through window</b>. Spend coins at the shop board: an auto peeler, an auto cooker, robots and more.',
        'At night <b>some customers aren’t human</b>. Check every driver at the window and hit the red <b>emergency button</b> on them. Fix the power when it goes out, and don’t stay out back in the dark for long…',
        'Buy a <b>soda fountain</b>, an <b>onion ring fryer</b> and a <b>milkshake mixer</b> to sell more. Then customers order mixes, like fries and a soda.',
        'You’re not alone: a <b>helper</b> digs, peels, fries and serves too, and shouts when they spot a not-human. They aren’t always sure, though, so keep an eye on the window.',
      ],
      play: 'Open the shop',
    });
  }

  pauseNote() {
    return `${this.phase === 'day' ? 'Day' : 'Night'} ${this.n} · ${this.clockText()} · 🪙 ${short(this.coins)}`;
  }

  reset() {
    this.newRun();
    this.hudSet();
    this.banner = { title: 'Day 1', sub: 'Dig potatoes out back, then peel, fry, serve!', t: 3.2 };
  }

  makeButtons() {
    this.buttons = [
      { id: 'act', x: 96, y: 556, w: 168, h: 50, label: '', size: 15, color: '#e0603a', hidden: true, on: () => this.act && this.act.fn && this.act.fn() },
      { id: 'signs', x: 10, y: 600, w: 82, h: 32, label: '📋 Signs', size: 12, color: 'rgba(20,10,24,0.75)', hidden: true, on: () => this.showSigns() },
      { id: 'emerg', x: 272, y: 556, w: 78, h: 50, label: '🚨 STOP', size: 14, color: '#d82a2a', hidden: true, on: () => this.emergency() },
    ];
  }

  btn(id) {
    return this.buttons.find((b) => b.id === id);
  }

  float(x, y, txt, color = '#ffe070', size = 13, scr = false) {
    this.floats.push({ x, y, txt, color, size, t: 1.1, scr });
  }

  burstAt(x, y, o) {
    this.fx.burst(x, y - this.camY, o);
  }

  tell(key, msg) {
    if (this.told[key]) return;
    this.told[key] = true;
    this.env.toast(msg);
  }

  gain(v, x, y) {
    v = Math.round(v);
    this.coins = Math.max(0, this.coins + v);
    if (v > 0) this.earned += v;
    if (x !== undefined) this.float(x, y, v >= 0 ? `+🪙${v}` : `-🪙${-v}`, v >= 0 ? '#ffe070' : '#ff8a7a', 14);
    this.sync();
  }

  cap() {
    return CARRY[this.own.carry].cap + (this.perks.arms ? 3 : 0);
  }

  fryCap() {
    return FRYERS[this.own.fryer].cap;
  }

  cookTime() {
    return 6 * (this.perks.hot ? 0.65 : 1);
  }

  price() {
    return 15 * (this.own.ketchup ? 1.5 : 1) * (this.perks.tips ? 1.5 : 1);
  }

  // what one of something sells for
  priceOf(k) {
    return k === 'fries' ? this.price() : STATIONS[k].price * (this.perks.tips ? 1.5 : 1);
  }

  have(k) {
    return k === 'fries' ? this.bags : this.stock[k];
  }

  canFill(c) {
    return Object.entries(c.want).every(([k, n]) => this.have(k) >= n);
  }

  // what's still missing for an order, like '🍟2 🥤1'
  lacking(c) {
    return Object.entries(c.want).filter(([k, n]) => this.have(k) < n).map(([k, n]) => `${MENU[k].icon}×${n - this.have(k)}`).join('  ');
  }

  orderIcons(c) {
    return Object.entries(c.want).map(([k, n]) => `${MENU[k].icon}×${n}`).join('  ');
  }

  reach() {
    return [14, 12, 10, 9, 8][this.n - 1] + (this.perks.brave ? 3 : 0);
  }

  speed() {
    return 150 * (this.perks.legs ? 1.2 : 1) * Math.max(0.75, 1 - this.p.carry * 0.012);
  }

  pool() {
    return NEW_SIGNS.slice(0, this.n).flat();
  }

  signList(fresh = []) {
    return `<ul class="fry-signs">${this.pool().map((k) => `<li><span>${SIGNS[k].icon}</span><span>${SIGNS[k].name}${fresh.includes(k) ? ' <em>new</em>' : ''}</span></li>`).join('')}</ul>`;
  }

  showSigns() {
    if (this.state !== 'play') return;
    this.state = 'brief';
    this.env.overlay.show({
      kicker: `Night ${this.n}`,
      title: 'Signs to look for',
      text: 'Hit the emergency button on any driver with:',
      html: this.signList(),
      buttons: [{ label: 'Back to work', primary: true, action: () => this.go() }],
    });
  }

  go() {
    if (this.state === 'brief' || this.state === 'menu') this.state = 'play';
  }

  /* ---------- days and nights ---------- */

  toNight() {
    this.phase = 'night';
    this.phaseT = 0;
    this.state = 'brief';
    this.stick.up();
    this.keys.clear();
    // tonight's trouble
    this.events = [];
    const cuts = this.n >= 4 ? 2 : this.n >= 2 ? 1 : 0;
    for (let i = 0; i < cuts; i++) this.events.push({ t: rand(18 + i * 50, 60 + i * 50), kind: 'power' });
    if (this.n >= 2) this.events.push({ t: rand(12, 50), kind: 'munch' });
    if (this.n >= 4) this.events.push({ t: rand(70, 110), kind: 'munch' });
    if (this.own.robots && this.n >= 3) this.events.push({ t: rand(25, 100), kind: 'robot' });
    this.hudSet();
    this.sfx.warn();
    const fresh = NEW_SIGNS[this.n - 1];
    const titles = ['Your first night', 'Night two', 'Night three', 'Night four', 'The last night'];
    const extra = !this.hatchOpen && !this.hasKey && this.n >= 2
      ? ' Some say a <b>key</b> is hidden in the potato mountain. It opens the hatch in the kitchen floor…'
      : this.hatchOpen && !this.safeOpen ? ' Down in the basement, the old safe is still locked…' : '';
    this.env.overlay.show({
      kicker: `Night ${this.n} of ${NIGHTS} · 8:00 PM`,
      title: titles[this.n - 1],
      text: `Some customers tonight are not human. Do NOT serve anyone with these. Hit the red emergency button instead.${extra}`,
      html: this.signList(fresh),
      buttons: [{ label: this.n === 1 ? 'I’m ready' : `Start night ${this.n}`, primary: true, action: () => this.go() }],
    });
  }

  toMorning() {
    if (this.n >= NIGHTS) {
      this.finish('survived');
      return;
    }
    this.state = 'brief';
    this.stick.up();
    this.keys.clear();
    this.power = true;
    this.wires = null;
    this.dial = null;
    this.muncher = null;
    this.pulls = 0;
    this.cold = Math.min(60, this.cold + 12); // somebody refills the basement's bins every morning
    for (const r of this.robots) r.stuck = false;
    // the night's strange customers are gone with the dark
    this.queue = this.queue.filter((c) => !c.tell);
    this.sfx.cheer();
    const choices = [];
    const pool = PERKS.filter((p) => (p.id === 'heart' ? this.hearts < 5 : !this.perks[p.id]));
    while (choices.length < 3 && pool.length) choices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.env.overlay.show({
      kicker: `Night ${this.n} survived`,
      title: 'Morning! Pick a perk',
      html: `<ul class="fry-signs">${choices.map((p) => `<li><span>${p.icon}</span><span><b>${p.name}</b>: ${p.d}</span></li>`).join('')}</ul>`,
      stats: [['Coins', short(this.coins)], ['Hearts', this.heartText()]],
      buttons: choices.map((p) => ({ label: `${p.icon} ${p.name}`, action: () => this.takePerk(p) })),
    });
  }

  takePerk(p) {
    if (p.id === 'heart') this.hearts = Math.min(5, this.hearts + 1);
    else this.perks[p.id] = true;
    this.n++;
    this.phase = 'day';
    this.phaseT = 0;
    this.hudSet();
    const psst = this.n === 2 && !this.hasKey && !this.hatchOpen;
    this.banner = { title: `Day ${this.n}`, sub: psst ? 'Psst… something is hidden in the potato pile' : 'The sun’s up. Back to work!', t: psst ? 3.4 : 2.6 };
    this.state = 'play';
  }

  finish(kind) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.peel = null;
    this.wires = null;
    this.dial = null;
    const won = kind !== 'lost';
    const nights = kind === 'survived' ? NIGHTS : this.n - 1;
    const rec = { nights, coins: this.earned, won, escaped: kind === 'escaped' };
    // (surviving all five nights beats everything; then more nights beat fewer, escaping beats losing on the same night,
    // then coins)
    const score = (r) => (r.won && !r.escaped ? 1e9 : 0) + (r.nights ?? r.night ?? 0) * 1e7 + (r.escaped ? 5e6 : 0) + (r.coins || 0);
    const isBest = this.saveBest(rec, (o, nw) => score(nw) > score(o));
    if (won) {
      this.sfx.win();
      this.fx.burst(180, 260, { count: 60, colors: ['#ffd84a', '#ff9a4a', '#ffffff'], speed: 280, life: 1.2, size: 4 });
    } else this.sfx.lose();
    const titles = { survived: 'You made it through five nights', escaped: 'You escaped through the tunnel!', lost: 'The shop is closed for good' };
    this.gameOver({
      kicker: kind === 'survived' ? 'Sunrise!' : kind === 'escaped' ? 'The secret way out' : `${this.phase === 'night' ? 'Night' : 'Day'} ${this.n}`,
      title: titles[kind],
      badge: isBest ? 'Personal best' : '',
      stats: [
        ['Nights survived', `${nights}/${NIGHTS}`],
        ['Coins earned', short(this.earned)],
        ['Customers served', this.served],
        ['Not-humans stopped', this.caught],
      ],
    }, 1.2);
  }

  /* ---------- input ---------- */

  down(q) {
    if (this.state !== 'play') return;
    if (this.peel) {
      this.peelDown(q);
      return;
    }
    if (this.wires) {
      this.wireDown(q);
      return;
    }
    if (this.dial) {
      this.dialDown(q);
      return;
    }
    const m = this.muncher;
    if (!this.below && m && dist(q.x, q.y + this.camY, m.x, m.y) < 30) {
      this.shoo();
      return;
    }
    if (!this.below && this.nearMountain() && this.p.carry < this.cap()) this.dig();
    this.stick.down(q);
  }

  move(q) {
    if (this.peel) this.peelMove(q);
    else if (this.wires) this.wires.at = q;
    else if (!this.dial) this.stick.move(q);
  }

  up(q) {
    this.stick.up();
    if (this.peel) this.peel.last = null;
    if (this.wires) this.wireUp(q);
  }

  key(e) {
    if (e.code === 'Space' && this.act && this.act.fn && !this.peel && !this.wires && !this.dial) this.act.fn();
    if (e.code === 'Escape') {
      this.peel = null;
      this.wires = null;
      this.dial = null;
    }
  }

  /* ---------- the game ---------- */

  update(dt) {
    for (const f of this.floats) {
      f.t -= dt;
      f.y -= dt * 28;
    }
    this.floats = this.floats.filter((f) => f.t > 0);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    this.flash = Math.max(0, this.flash - dt * 1.5);
    this.digAnim = Math.max(0, this.digAnim - dt);
    if (this.lunge) {
      this.lunge.t -= dt;
      if (this.lunge.t <= 0) this.lunge = null;
    }
    for (const f of this.fly) f.t += dt * 2.2;
    this.fly = this.fly.filter((f) => f.t < 1);
    this.genRun = Math.max(0, this.genRun - dt);
    this.pullT = Math.max(0, this.pullT - dt);
    if (this.dial) this.dial.bad = Math.max(0, this.dial.bad - dt);
    this.updatePeelPanel(dt);
    if (this.state !== 'play') {
      this.follow(dt);
      this.showButtons();
      return;
    }
    this.phaseT += dt;
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.5;
      this.sync();
    }
    if (this.phase === 'day' && this.phaseT >= DAY_LEN) {
      this.toNight();
      return;
    }
    if (this.phase === 'night' && this.phaseT >= NIGHT_LEN) {
      this.toMorning();
      return;
    }
    if (this.phase === 'night') {
      for (const e of this.events) {
        if (!e.done && this.phaseT >= e.t) {
          e.done = true;
          this.event(e.kind);
        }
      }
    }
    if (this.peel || this.wires || this.dial) {
      this.p.moving = false;
      if (this.bp) this.bp.moving = false;
      this.stick.up();
    } else if (this.below) this.moveBelow(dt);
    else this.movePlayer(dt);
    this.updateQueue(dt);
    this.updateKitchen(dt);
    this.updateRobots(dt);
    this.updateCrew(dt);
    this.updateShadow(dt);
    this.updateMuncher(dt);
    this.updateCar(dt);
    this.findAct();
    this.follow(dt);
    this.showButtons();
  }

  showButtons() {
    const play = this.state === 'play' && !this.peel && !this.wires && !this.dial;
    const a = this.btn('act');
    a.hidden = !(play && this.act);
    if (this.act) {
      a.label = this.act.label;
      a.off = !this.act.fn;
      a.color = this.act.color || '#e0603a';
    }
    this.btn('signs').hidden = !(play && this.phase === 'night');
    // at the counter the emergency button is right there by the window
    this.btn('emerg').hidden = !(play && this.atCounter() && this.shutT <= 0);
  }

  atCounter() {
    return this.p.y < 240 && Math.abs(this.p.x - 180) < 70;
  }

  follow(dt) {
    const target = clamp(this.p.y - 360, 0, WH - 640);
    this.camY += (target - this.camY) * Math.min(1, dt * 8);
  }

  mtnV(x, y, pad = 0) {
    const dx = (x - MTN.x) / (MTN.rx + pad);
    const dy = (y - MTN.y) / (MTN.ry + pad);
    return dx * dx + dy * dy;
  }

  outOfMountain(o, r) {
    const v = this.mtnV(o.x, o.y, r);
    if (v < 1) {
      const k = 1 / Math.sqrt(v);
      o.x = MTN.x + (o.x - MTN.x) * k;
      o.y = MTN.y + (o.y - MTN.y) * k;
    }
  }

  mtnEdgeY(x) {
    const dx = (x - MTN.x) / MTN.rx;
    return MTN.y - MTN.ry * Math.sqrt(Math.max(0, 1 - dx * dx));
  }

  nearMountain() {
    return this.mtnV(this.p.x, this.p.y, 34) < 1;
  }

  inside() {
    return this.p.y < BACK + 7;
  }

  movePlayer(dt) {
    const p = this.p;
    let v = this.stick.vec() || keyVec(this.keys);
    p.stun = Math.max(0, p.stun - dt);
    if (p.stun > 0) v = null;
    p.moving = !!v;
    const spd = v ? this.speed() * v.mag : 0;
    const nx = clamp(p.x + (v ? v.x * spd * dt : 0) + p.kx * dt, 14, 346);
    const ny = clamp(p.y + (v ? v.y * spd * dt : 0) + p.ky * dt, 176, WH - 16);
    const k = Math.pow(0.004, dt);
    p.kx *= k;
    p.ky *= k;
    slide(p, nx, ny, 11, this.solids);
    this.outOfMountain(p, 11);
    if (v) {
      if (Math.abs(v.x) > 0.25) p.face = v.x > 0 ? 1 : -1;
      p.bob += dt * (6 + spd / 28);
    }
    // potatoes drop into the peeler's hopper when you walk up to it
    if (p.carry > 0 && dist(p.x, p.y, 100, 330) < 42) {
      this.raw += p.carry;
      this.float(HOPPER.x + 10, HOPPER.y - 24, `+${p.carry} 🥔`, '#ffe8b0', 13);
      p.carry = 0;
      this.sfx.plop(2);
      this.env.haptic('light');
      this.tell('peel', 'Now peel them: press Peel and swipe off every brown spot.');
    }
    // standing still at the mountain digs
    if (!p.moving && this.nearMountain() && p.carry < this.cap()) {
      this.digT += dt;
      if (this.digT >= 0.6) {
        this.digT = 0;
        this.dig();
      }
    } else this.digT = 0;
  }

  dig() {
    const p = this.p;
    if (p.carry >= this.cap() || this.t - this.lastDig < 0.2) return;
    this.lastDig = this.t;
    this.digs++;
    this.burstAt(p.x, p.y + 16, { count: 6, colors: ['#b8864a', '#7a5a34', '#d8a868'], speed: 90, life: 0.4, size: 3 });
    if (!this.hasKey && !this.hatchOpen && this.n >= 2) {
      this.keyPity++;
      if (Math.random() < 0.04 || this.keyPity >= 35) {
        this.hasKey = true;
        this.sfx.unlock();
        this.env.haptic('success');
        this.float(p.x, p.y - 50, '🗝️ A KEY!', '#ffe070', 18);
        this.burstAt(p.x, p.y, { count: 30, colors: ['#ffd84a', '#ffffff'], speed: 200, life: 0.8, size: 3.5 });
        this.env.toast('There was a key inside the potato pile! It must open the hatch in the kitchen floor.');
        return;
      }
    }
    if (Math.random() < (this.perks.gold ? 0.12 : 0.04)) {
      this.gain(25, p.x, p.y - 44);
      this.sfx.rare(1);
      this.burstAt(p.x, p.y, { count: 14, colors: ['#ffd84a', '#ffffff'], speed: 150, life: 0.6, size: 3 });
      this.float(p.x, p.y - 62, '✨ Golden potato!', '#ffd84a', 13);
      return;
    }
    p.carry++;
    this.digAnim = 0.3;
    this.fly.push({ x0: p.x + p.face * 22, y0: p.y + 14, x1: p.x, y1: p.y - 50 - Math.min(p.carry, 8) * 3.5, t: 0, spud: true });
    this.sfx.dig(this.digs);
    if (p.carry >= this.cap()) this.tell('full', 'Your hands are full! Carry the potatoes to the peeler inside.');
  }

  // what the big button at the bottom does right now
  findAct() {
    if (this.below) {
      this.findActBelow();
      return;
    }
    const p = this.p;
    const set = (label, fn, color) => {
      this.act = { label, fn, color };
    };
    this.act = null;
    if (p.stun > 0) return;
    const m = this.muncher;
    if (m && dist(p.x, p.y, m.x, m.y) < 64) return set('🐀 Shoo!', () => this.shoo(), '#c8403a');
    if (p.y < 240 && Math.abs(p.x - 180) < 52) {
      const c = this.queue[0];
      if (this.shutT > 0) return set('Shutter closed', null, 'rgba(60,60,70,0.9)');
      if (!c || !c.atWin) return set('No car yet', null, 'rgba(60,40,30,0.85)');
      if (!this.power) return set('Power is out!', null, 'rgba(60,40,30,0.85)');
      if (!this.canFill(c)) return set(`Need ${this.lacking(c)}`, null, 'rgba(60,40,30,0.85)');
      return set(`Serve ${this.orderIcons(c)}`, () => this.serve(), '#3aa860');
    }
    if (dist(p.x, p.y, EMERG.x, EMERG.y + 34) < 30) return set('🚨 Emergency!', () => this.emergency(), '#d82a2a');
    if (dist(p.x, p.y, 100, 330) < 40) {
      if (this.raw > 0) return set(`🔪 Peel (${this.raw} 🥔)`, () => this.openPeel(), '#c8843a');
      return set('Hopper is empty', null, 'rgba(60,40,30,0.85)');
    }
    if (dist(p.x, p.y, 258, 327) < 40) {
      const f = this.fry;
      if (!this.power) return set('No power!', null, 'rgba(60,40,30,0.85)');
      if (f.state === 'ready') return set(`🧺 Collect ${f.n} 🍟`, () => this.collect(), '#3aa860');
      if (f.state === 'burnt') return set('🗑️ Clear burnt', () => this.clearFryer(), '#6a6a74');
      if (f.state === 'cook') return set(`Frying… ${Math.ceil(this.cookTime() - f.t)}s`, null, 'rgba(60,40,30,0.85)');
      if (this.peeled > 0) return set(`🍟 Fry ${Math.min(this.peeled, this.fryCap())}`, () => this.load(), '#e0603a');
      return set('Peel potatoes first', null, 'rgba(60,40,30,0.85)');
    }
    for (const k of KINDS) {
      const S = STATIONS[k];
      const s = this.st[k];
      const ic = MENU[k].icon;
      if (dist(p.x, p.y, S.spot[0], S.spot[1]) >= 32) continue;
      if (!this.own[k]) return set(`${ic} Buy at the shop board`, null, 'rgba(60,40,30,0.85)');
      if (!this.power) return set('No power!', null, 'rgba(60,40,30,0.85)');
      if (s.state === 'ready') return set(`🧺 Collect ${s.n} ${ic}`, () => this.collectStation(k), '#3aa860');
      if (s.state === 'burnt') return set('🗑️ Clear burnt', () => this.clearStation(k), '#6a6a74');
      if (s.state === 'cook') return set(`${S.doing}… ${Math.ceil(S.time - s.t)}s`, null, 'rgba(60,40,30,0.85)');
      return set(`${ic} ${S.verb} ${S.batch}`, () => this.startStation(k), '#e0603a');
    }
    if (dist(p.x, p.y, 282, 443) < 32) return set('🛒 Shop', () => this.openShop(), '#c8843a');
    if (dist(p.x, p.y, HATCH.x + HATCH.w / 2, HATCH.y + HATCH.h / 2) < 30) {
      if (this.hatchOpen) return set('⬇ Climb down', () => this.goDown(), '#8a5e34');
      if (this.hasKey) return set('🗝️ Unlock the hatch', () => this.unlockHatch(), '#c8a030');
      return set('🔒 Locked hatch', () => this.env.toast('It’s locked tight. Maybe a key is hidden in the potato pile out back…'), DIM);
    }
    if (!this.power && dist(p.x, p.y, POWER.x + 13, POWER.y + 48) < 36) return set('🔧 Fix the power', () => this.openWires(), '#d8a020');
    for (const r of this.robots) if (r.stuck && dist(p.x, p.y, r.x, r.y) < 44) return set('🔧 Fix the robot', () => this.fixRobot(r), '#d8a020');
    if (this.nearMountain()) {
      if (p.carry >= this.cap()) return set('Full! Go inside', null, 'rgba(60,40,30,0.85)');
      return set(`⛏️ Dig (${p.carry}/${this.cap()})`, () => this.dig(), '#a8743a');
    }
  }

  /* ---------- the window ---------- */

  newCustomer() {
    const night = this.phase === 'night';
    const tell = night && Math.random() < [0.3, 0.35, 0.4, 0.45, 0.5][this.n - 1] ? pick(this.pool()) : null;
    let fries = 1 + Math.floor(Math.random() * (this.n >= 3 ? 4 : 3));
    // once you sell more than fries, most customers want some of it too (one or two other things)
    const extra = {};
    for (const k of KINDS) {
      if (!this.own[k] || Object.keys(extra).length >= 2 || Math.random() > 0.55) continue;
      extra[k] = Math.random() < 0.7 ? 1 : 2;
    }
    if (Object.keys(extra).length) fries = Math.random() < 0.2 ? 0 : Math.max(1, fries - 1);
    const want = fries ? { fries, ...extra } : extra;
    const max = (75 + 8 * Object.keys(want).length) * (this.perks.patient ? 1.4 : 1);
    let say;
    if (Object.keys(want).length === 1 && fries) {
      const w = WORDS[fries - 1];
      const s = fries > 1 ? 's' : '';
      say = pick([`${w} bag${s} of fries, please!`, `Can I get ${w.toLowerCase()} bag${s}?`, `${w} bag${s} to go!`, `${w} bag${s}, thanks!`]);
    } else {
      const parts = Object.entries(want).map(([k, n]) => (n === 1 ? MENU[k].one : `${WORDS[n - 1].toLowerCase()} ${MENU[k].two}`));
      const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
      say = list[0].toUpperCase() + list.slice(1) + pick([', please!', '!', ', thanks!', ' to go!']);
    }
    return {
      look: {
        skin: pick(SKIN),
        hair: pick(HAIR),
        style: Math.floor(rand(0, 5)),
        hat: pick([null, null, 'cap', 'beanie', 'bow']),
        hatCol: pick(HATS),
        shirt: pick(SHIRTS),
        glasses: Math.random() < 0.25,
        side: Math.random() < 0.5 ? -1 : 1,
        oval: Math.random() < 0.5,
        iris: pick(IRIS),
        blink: rand(0, 4),
      },
      want, tell, pat: max, max, say,
      car: { col: pick(CAR_COLS), kind: pick(Object.keys(CAR_KINDS)) },
      x: 520, y: LANE, roll: 0, atWin: false, arrived: false, winT: 0,
    };
  }

  // where the car at place i in the line stops (the first one stops with its driver right at the window)
  carSpot(c, i) {
    return 180 - CAR_KINDS[c.car.kind].head + i * CAR_GAP;
  }

  updateQueue(dt) {
    const frozen = !this.power;
    if (!frozen) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = this.phase === 'day' ? rand(13, 19) : rand(15, 22);
        if (this.queue.length < 4) {
          const c = this.newCustomer();
          const last = this.queue[this.queue.length - 1];
          if (last) c.x = Math.max(c.x, last.x + CAR_GAP);
          this.queue.push(c);
        }
      }
    }
    this.queue.forEach((c, i) => {
      const d = c.x - this.carSpot(c, i);
      if (!frozen && d > 0.5) {
        const step = Math.min(d, Math.min(80, 12 + d * 1.2) * dt); // cars roll up slowly and ease to a stop
        c.x -= step;
        c.roll += step / 14;
      }
      c.atWin = i === 0 && Math.abs(d) < 1;
    });
    const c = this.queue[0];
    if (c && c.atWin && !frozen) {
      if (!c.arrived) {
        c.arrived = true;
        this.sfx.bubble();
        if (this.phase === 'night') this.sfx.drum('tom', { vol: 0.5 });
        this.tell('first', 'A car pulled up to the window! Stand at the counter to serve them.');
      }
      c.winT += dt;
      c.pat -= dt;
      if (this.shutT > 0) this.shutOn(c);
      else if (c.tell) {
        if (c.winT >= this.reach()) this.attack(c, 'Something climbed in through the window!');
      } else if (c.pat <= 0) {
        this.driveOff(c, 'Too slow!');
        this.sfx.bad();
      } else if (this.own.shooter && this.phase === 'day' && c.winT > 1.2 && this.canFill(c)) this.serve(true);
    }
    for (const l of this.leaving) {
      l.v = Math.min(l.v + 140 * dt, l.run ? 260 : 150);
      l.x -= l.v * dt;
      l.roll += (l.v * dt) / 14;
      l.t -= dt;
    }
    this.leaving = this.leaving.filter((l) => l.x > -280 && l.t > 0);
  }

  driveOff(c, mood, run = false) {
    const i = this.queue.indexOf(c);
    if (i >= 0) this.queue.splice(i, 1);
    const l = { ...c, mood, run, t: 8, v: 0, atWin: false };
    this.leaving.push(l);
    return l;
  }

  serve(auto = false) {
    const c = this.queue[0];
    if (!c || !c.atWin || this.state !== 'play') return;
    if (c.tell) {
      this.attack(c, 'That was NOT a person. Never serve a not-human!');
      return;
    }
    if (!this.canFill(c)) {
      this.sfx.nope();
      return;
    }
    let total = 0;
    let count = 0;
    for (const [k, n] of Object.entries(c.want)) {
      if (k === 'fries') this.bags -= n;
      else this.stock[k] -= n;
      total += n * this.priceOf(k);
      count += n;
    }
    const tip = 1 + 0.5 * clamp(c.pat / c.max, 0, 1);
    this.gain(total * tip, 180, 82);
    this.served++;
    this.sfx.coin(count >= 3);
    this.env.haptic('success');
    if (auto) this.fly.push({ x0: WARMER.x + 34, y0: WARMER.y + 10, x1: 180, y1: 100, t: 0 });
    this.driveOff(c, pick(['Thanks!', 'Yum!', 'Smells great!', 'Perfect!']));
  }

  emergency() {
    if (this.shutT > 0 || this.state !== 'play') return;
    this.shutT = 3.5;
    this.sfx.crash();
    this.shake.add(5);
    this.env.haptic('heavy');
    const c = this.queue[0];
    if (c && c.atWin) this.shutOn(c);
  }

  shutOn(c) {
    if (c.tell) {
      this.caught++;
      this.gain(15, 180, 82);
      this.float(180, 60, 'Gotcha!', '#9af0b0', 16);
      this.sfx.good(4);
      this.driveOff(c, '', true).gone = true;
    } else {
      this.gain(-5, 180, 82);
      this.driveOff(c, 'Hey! Rude!');
      this.sfx.bad();
      this.env.toast('That was a normal customer! Only use the emergency button on not-humans.');
    }
  }

  attack(c, msg) {
    const i = this.queue.indexOf(c);
    if (i >= 0) this.queue.splice(i, 1);
    this.leaving.push({ ...c, empty: true, atWin: false, mood: '', run: false, t: 8, v: 0 }); // the car rolls away with nobody in it
    this.hurt({ c }, msg);
  }

  hurt(lunge, msg) {
    this.lunge = { ...lunge, t: 1.2 };
    this.hearts--;
    this.flash = 1;
    this.shake.add(12);
    this.sfx.boom();
    this.env.haptic('heavy');
    this.env.toast(msg);
    this.sync();
    if (this.hearts <= 0) this.finish('lost');
  }

  /* ---------- the kitchen ---------- */

  updateKitchen(dt) {
    const on = this.power;
    this.shutT = Math.max(0, this.shutT - dt);
    if (this.own.peeler && on && this.raw > 0) {
      this.peelT += dt;
      if (this.peelT >= 2.2) {
        this.peelT = 0;
        this.raw--;
        this.peeled++;
      }
    } else this.peelT = 0;
    const f = this.fry;
    if (f.state === 'cook' && on) {
      f.t += dt;
      if (f.t >= this.cookTime()) {
        f.state = 'ready';
        f.t = 0;
        if (!this.own.cooker) {
          this.sfx.trophy();
          this.tell('ready', 'The fries are ready! Collect them before they burn.');
        }
      }
    } else if (f.state === 'ready') {
      if (this.own.cooker && on) this.collect(true);
      else {
        f.t += dt;
        if (f.t >= 10) {
          f.state = 'burnt';
          this.sfx.bad();
          this.env.toast('The fries burnt! Collect them sooner, or buy an auto cooker.');
        }
      }
    }
    if (f.state === 'empty' && this.own.cooker && on && this.peeled > 0) this.load(true);
    // the soda fountain, the onion ring fryer and the milkshake mixer
    for (const k of KINDS) {
      const S = STATIONS[k];
      const s = this.st[k];
      if (!this.own[k]) continue;
      if (s.state === 'cook' && on) {
        s.t += dt * (k === 'rings' && this.perks.hot ? 1 / 0.65 : 1);
        if (s.t < S.time) continue;
        s.t = 0;
        if (S.burn) {
          s.state = 'ready';
          if (this.inside()) this.sfx.trophy();
        } else {
          this.stock[k] = Math.min(20, this.stock[k] + s.n);
          if (this.inside()) {
            this.float(S.spot[0], S.box.y - 12, `+${s.n} ${MENU[k].icon}`, '#ffe070', 13);
            this.sfx.scoop();
          }
          s.state = 'empty';
          s.n = 0;
        }
      } else if (s.state === 'ready') {
        s.t += dt;
        if (s.t >= 10) {
          s.state = 'burnt';
          this.sfx.bad();
          this.env.toast('The onion rings burnt! Collect them sooner.');
        }
      }
    }
  }

  startStation(k) {
    const s = this.st[k];
    if (!this.own[k] || s.state !== 'empty' || !this.power) return;
    s.state = 'cook';
    s.t = 0;
    s.n = STATIONS[k].batch;
    if (this.inside()) this.sfx.sand();
  }

  collectStation(k) {
    const s = this.st[k];
    if (s.state !== 'ready') return;
    this.stock[k] = Math.min(20, this.stock[k] + s.n);
    this.float(STATIONS[k].spot[0], STATIONS[k].box.y - 12, `+${s.n} ${MENU[k].icon}`, '#ffe070', 13);
    this.sfx.scoop();
    s.state = 'empty';
    s.n = 0;
    s.t = 0;
  }

  clearStation(k) {
    const s = this.st[k];
    s.state = 'empty';
    s.n = 0;
    s.t = 0;
    this.sfx.squish();
  }

  load(auto = false) {
    const f = this.fry;
    if (f.state !== 'empty' || this.peeled <= 0) return;
    const k = Math.min(this.fryCap(), this.peeled);
    this.peeled -= k;
    f.n = k;
    f.state = 'cook';
    f.t = 0;
    if (!auto || this.inside()) this.sfx.sand();
  }

  collect(auto = false) {
    const f = this.fry;
    if (f.state !== 'ready') return;
    this.bags = Math.min(40, this.bags + f.n);
    if (!auto) {
      this.float(FRYER.x + 30, FRYER.y - 10, `+${f.n} 🍟`, '#ffe070', 14);
      this.sfx.scoop();
      this.tell('serve', 'The bags go in the warmer by the window. Serve them at the counter!');
    }
    f.n = 0;
    f.state = 'empty';
    f.t = 0;
  }

  clearFryer() {
    const f = this.fry;
    f.n = 0;
    f.state = 'empty';
    f.t = 0;
    this.sfx.squish();
  }

  escape() {
    if (this.state === 'over') return;
    this.sfx.unlock();
    this.env.haptic('success');
    this.fx.burst(B_TUN.x + 30, B_TUN.y + 44, { count: 40, colors: ['#ffd84a', '#ffffff', '#c8843a'], speed: 220, life: 1, size: 4 });
    this.finish('escaped');
  }

  /* ---------- the basement ---------- */

  unlockHatch() {
    if (!this.hasKey || this.state !== 'play') return;
    this.hasKey = false;
    this.hatchOpen = true;
    this.sfx.unlock();
    this.env.haptic('success');
    this.burstAt(HATCH.x + 23, HATCH.y + 17, { count: 30, colors: ['#ffd84a', '#ffffff', '#c8843a'], speed: 200, life: 0.9, size: 3.5 });
    this.float(HATCH.x + 23, HATCH.y - 24, 'Unlocked!', '#ffe070', 15);
    this.env.toast('The hatch is open! A ladder goes down into a basement.');
  }

  goDown() {
    if (!this.hatchOpen || this.state !== 'play') return;
    this.below = true;
    this.p.moving = false;
    this.bp = { x: B_LADDER.x, y: B_LADDER.y, face: this.p.face, bob: 0, moving: false, stun: 0, carry: this.p.carry };
    this.stick.up();
    this.sfx.scoop();
    if (!this.told.basement) {
      this.told.basement = true;
      this.banner = { title: 'The basement', sub: 'Cold potatoes, an old safe and three notes…', t: 3.4 };
    }
  }

  goUp() {
    this.below = false;
    this.dial = null;
    this.stick.up();
    this.camY = clamp(this.p.y - 360, 0, WH - 640);
    this.sfx.scoop();
  }

  moveBelow(dt) {
    const b = this.bp;
    const v = this.stick.vec() || keyVec(this.keys);
    b.moving = !!v;
    const spd = v ? this.speed() * v.mag : 0;
    const nx = clamp(b.x + (v ? v.x * spd * dt : 0), 26, 334);
    const ny = clamp(b.y + (v ? v.y * spd * dt : 0), 134, 548);
    slide(b, nx, ny, 11, B_SOLIDS);
    if (v) {
      if (Math.abs(v.x) > 0.25) b.face = v.x > 0 ? 1 : -1;
      b.bob += dt * (6 + spd / 28);
    }
  }

  findActBelow() {
    const b = this.bp;
    const set = (label, fn, color) => {
      this.act = { label, fn, color };
    };
    this.act = null;
    const near = (x, y, r) => dist(b.x, b.y, x, y) < r;
    if (near(B_LADDER.x, B_LADDER.y, 30)) return set('⬆ Climb up', () => this.goUp(), '#8a5e34');
    for (let i = 0; i < 3; i++) {
      const n = B_NOTES[i];
      if (near(n.sx ?? n.x, n.sy ?? n.y, 26)) return set(this.notes[i] ? '📜 Read the note again' : '📜 Read the note', () => this.readNote(i), '#9a7440');
    }
    if (near(108, 216, 36)) {
      if (this.cold <= 0) return set('The bins are empty', null, DIM);
      if (this.p.carry >= this.cap()) return set('Your hands are full', null, DIM);
      return set(`🥔 Grab potatoes (${this.cold})`, () => this.grab(), '#a8743a');
    }
    if (near(260, 166, 34)) {
      if (this.safeOpen) return set('The safe is empty', null, DIM);
      return set('🔒 Try the old safe', () => this.openDial(), '#5a6e6a');
    }
    if (near(246, 330, 36)) {
      if (this.power) return set('Generator: for power cuts', null, DIM);
      if (this.genNight === this.n) return set('No fuel left tonight', null, DIM);
      return set(`⚙️ Pull the cord (${this.pulls}/3)`, () => this.pullCord(), '#d8a020');
    }
    if (near(58, 464, 34)) return set('🚪 Crawl into the tunnel', () => this.askTunnel(), '#5a4a6a');
  }

  // a floating word in the basement (the shop's own floats stay upstairs)
  bfloat(x, y, txt, color = '#ffe070', size = 13) {
    this.floats.push({ x, y, txt, color, size, t: 1.1, scr: false, under: true });
  }

  grab() {
    const take = Math.min(this.cold, this.cap() - this.p.carry);
    if (take <= 0) return;
    this.cold -= take;
    this.p.carry += take;
    this.sfx.dig(this.digs++);
    this.env.haptic('light');
    this.bfloat(this.bp.x, this.bp.y - 56, `+${take} 🥔`, '#ffe8b0', 14);
    this.tell('cold', 'Carry them up the ladder to the peeler. The bins fill up again every morning.');
  }

  codeText() {
    return this.code.map((d, i) => (this.notes[i] ? d : '?')).join(' ');
  }

  readNote(i) {
    if (this.state !== 'play') return;
    this.notes[i] = true;
    this.state = 'brief';
    this.stick.up();
    this.sfx.scribble();
    const d = this.code[i];
    const note = [
      { kicker: 'A note pinned by the ladder', title: 'To whoever finds my key', text: `The basement is yours now. Keep the bins full and the lights on, and don’t trust a smile that’s too wide. My savings are in the safe. Its <b>first number is ${d}</b>.` },
      { kicker: 'A note by the potato bins', title: 'They fill up by themselves', text: `Every morning these bins are full again, and I have never once seen who fills them. I stopped asking. The safe’s <b>second number is ${d}</b>.` },
      { kicker: 'A note by the tunnel', title: 'For the worst night', text: `I dug this tunnel for the night I couldn’t take it any more. It comes out far past the mountain. Crawl in and you won’t come back to the shop. The safe’s <b>last number is ${d}</b>.` },
    ][i];
    this.env.overlay.show({
      ...note,
      stats: [['Safe code so far', this.codeText()]],
      buttons: [{ label: 'Put it back', primary: true, action: () => this.go() }],
    });
  }

  openDial() {
    if (this.safeOpen || this.state !== 'play') return;
    this.dial = { d: this.dialLast ? this.dialLast.slice() : [0, 0, 0], bad: 0 };
    this.stick.up();
    this.sfx.ui();
  }

  dialDown(q) {
    const P = SAFEP;
    const dl = this.dial;
    if (q.x > P.x + P.w - 52 && q.y < P.y + 44 && q.y > P.y) {
      this.dialLast = dl.d.slice();
      this.dial = null;
      this.sfx.back();
      return;
    }
    // the arrow above a number (or the number itself) counts up, the arrow below counts down
    for (let i = 0; i < 3 && q.y > 236 && q.y < 394; i++) {
      if (Math.abs(q.x - (100 + i * 80)) > 36) continue;
      dl.d[i] = (dl.d[i] + (q.y < 342 ? 1 : 9)) % 10;
      this.sfx.tick(true);
      this.env.haptic('light');
      return;
    }
    if (q.x > 106 && q.x < 254 && q.y > 406 && q.y < 460) this.trySafe();
  }

  trySafe() {
    const dl = this.dial;
    if (!dl.d.every((v, i) => v === this.code[i])) {
      dl.bad = 1.2;
      this.sfx.wrong();
      this.shake.add(3);
      this.env.haptic('error');
      return;
    }
    this.dial = null;
    this.safeOpen = true;
    this.sfx.trophy();
    this.env.haptic('success');
    this.gain(300);
    const heart = this.hearts < 5;
    if (heart) this.hearts++;
    this.sync();
    this.fx.burst(B_SAFE.x + 29, B_SAFE.y + 32, { count: 40, colors: ['#ffd84a', '#ffffff'], speed: 220, life: 1, size: 3.5 });
    this.bfloat(B_SAFE.x + 20, B_SAFE.y - 6, '+🪙300', '#ffe070', 16);
    if (heart) this.bfloat(B_SAFE.x + 20, B_SAFE.y + 16, '+1 ♥', '#ff8a9a', 15);
    this.env.toast(heart ? 'The safe swung open! The old owner’s savings: 300 coins, and a lucky charm (+1 heart).' : 'The safe swung open! The old owner’s savings: 300 coins.');
  }

  pullCord() {
    if (this.power || this.genNight === this.n || this.state !== 'play') return;
    this.pulls++;
    this.pullT = 0.35;
    this.shake.add(2);
    this.env.haptic('medium');
    if (this.pulls < 3) {
      this.genRun = 0.35;
      this.sfx.squish();
      this.bfloat(B_GEN.x + 30, B_GEN.y - 8, this.pulls === 1 ? 'Put… put…' : 'Put-put-put…', '#e8e0d0', 12);
      return;
    }
    this.pulls = 0;
    this.genNight = this.n;
    this.power = true;
    this.wires = null;
    this.genRun = 6;
    this.sfx.powerup();
    this.env.haptic('success');
    this.bfloat(B_GEN.x + 30, B_GEN.y - 10, 'Power on!', '#9af0b0', 15);
    this.env.toast('The generator roared to life. The power is back on!');
  }

  askTunnel() {
    if (this.state !== 'play') return;
    this.state = 'brief';
    this.stick.up();
    const nights = this.n - 1;
    this.env.overlay.show({
      kicker: 'The old tunnel',
      title: 'Crawl in and leave?',
      text: `It comes out far past the potato mountain. If you crawl in, you leave Fry Night for good and this run ends now, with ${nights} night${nights === 1 ? '' : 's'} survived. Surviving all ${NIGHTS} nights still scores higher.`,
      buttons: [
        { label: 'Crawl in', primary: true, action: () => this.escape() },
        { label: 'Stay and keep working', action: () => this.go() },
      ],
    });
  }

  /* ---------- peeling ---------- */

  openPeel() {
    if (this.raw <= 0) return;
    this.peel = this.newPotato();
    this.stick.up();
    this.sfx.ui();
  }

  newPotato() {
    const spots = [];
    const n = this.perks.peel ? 5 : 7;
    let tries = 0;
    while (spots.length < n && tries++ < 200) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 0.78;
      const x = 180 + Math.cos(a) * 92 * r;
      const y = 312 + Math.sin(a) * 64 * r;
      if (spots.some((s) => dist(s.x, s.y, x, y) < 30)) continue;
      spots.push({ x, y, r: rand(13, 18), rot: rand(0, TAU), gone: 0 });
    }
    return { spots, last: null, done: 0, bits: [] };
  }

  peelDown(q) {
    const pe = this.peel;
    if (q.x > PEEL.x + PEEL.w - 52 && q.y < PEEL.y + 44 && q.y > PEEL.y) {
      this.peel = null;
      this.sfx.back();
      return;
    }
    pe.last = q;
    this.peelMove(q);
  }

  peelMove(q) {
    const pe = this.peel;
    if (!pe || !pe.last || pe.done) return;
    const a = pe.last;
    for (const s of pe.spots) {
      if (s.gone) continue;
      if (segDist(s.x, s.y, a.x, a.y, q.x, q.y) < s.r + 9) {
        s.gone = 1;
        this.sfx.scribble();
        for (let i = 0; i < 6; i++) pe.bits.push({ x: s.x, y: s.y, vx: rand(-120, 120), vy: rand(-160, 20), t: 0.6, rot: rand(0, TAU) });
      }
    }
    pe.last = q;
    if (pe.spots.every((s) => s.gone)) {
      pe.done = 0.45;
      this.raw = Math.max(0, this.raw - 1);
      this.peeled++;
      this.sfx.good(2);
      this.env.haptic('light');
      this.float(180, 236, 'Peeled! +1', '#ffe070', 16, true);
      this.tell('fry', 'Peeled potatoes go on the tray. Take them to the fryer on the right!');
    }
  }

  updatePeelPanel(dt) {
    const pe = this.peel;
    if (!pe) return;
    for (const b of pe.bits) {
      b.t -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 500 * dt;
    }
    pe.bits = pe.bits.filter((b) => b.t > 0);
    if (pe.done) {
      pe.done -= dt;
      if (pe.done <= 0) {
        if (this.raw > 0) this.peel = this.newPotato();
        else {
          this.peel = null;
          this.env.toast('All peeled! Now fry them.');
        }
      }
    }
  }

  /* ---------- the power box ---------- */

  openWires() {
    if (this.power) return;
    this.wires = { left: shuffle([0, 1, 2, 3]), right: shuffle([0, 1, 2, 3]), conn: [-1, -1, -1, -1], sel: -1, at: null };
    this.stick.up();
    this.sfx.ui();
  }

  wireAt(q) {
    for (let i = 0; i < 4; i++) {
      const y = PUZ.y + 86 + i * 56;
      if (Math.abs(q.y - y) < 24) {
        if (Math.abs(q.x - (PUZ.x + 44)) < 30) return { side: 'l', i };
        if (Math.abs(q.x - (PUZ.x + PUZ.w - 44)) < 30) return { side: 'r', i };
      }
    }
    return null;
  }

  wireDown(q) {
    const w = this.wires;
    if (q.x > PUZ.x + PUZ.w - 52 && q.y < PUZ.y + 44 && q.y > PUZ.y) {
      this.wires = null;
      this.sfx.back();
      return;
    }
    const h = this.wireAt(q);
    w.at = q;
    if (h && h.side === 'l' && w.conn[h.i] < 0) {
      w.sel = h.i;
      this.sfx.tick(true);
    } else if (h && h.side === 'r' && w.sel >= 0) this.wireJoin(h.i);
  }

  wireUp(q) {
    const w = this.wires;
    if (!w) return;
    const h = this.wireAt(q);
    if (h && h.side === 'r' && w.sel >= 0) this.wireJoin(h.i);
    if (this.wires) this.wires.at = null;
  }

  wireJoin(j) {
    const w = this.wires;
    if (w.conn.includes(j)) return;
    if (w.left[w.sel] === w.right[j]) {
      w.conn[w.sel] = j;
      w.sel = -1;
      this.sfx.link(w.conn.filter((c) => c >= 0).length);
      if (w.conn.every((c) => c >= 0)) {
        this.powerOn();
        this.env.haptic('success');
      }
    } else {
      w.sel = -1;
      this.sfx.wrong();
      this.shake.add(3);
      this.env.haptic('error');
    }
  }

  powerOn() {
    this.power = true;
    this.wires = null;
    this.sfx.powerup();
    this.float(POWER.x + 13, POWER.y - 10, 'Power on!', '#9af0b0', 15);
    this.burstAt(POWER.x + 13, POWER.y + 10, { count: 20, colors: ['#ffe070', '#ffffff'], speed: 160, life: 0.6, size: 3 });
  }

  /* ---------- night trouble ---------- */

  event(kind) {
    if (kind === 'power' && this.power) {
      this.power = false;
      this.sfx.buzzer();
      this.shake.add(3);
      this.env.toast(this.hatchOpen ? '⚡ The power went out! Fix the box out back, or start the generator in the basement.' : '⚡ The power went out! Fix it at the power box out back.');
    } else if (kind === 'munch' && !this.muncher) {
      this.muncher = { x: 70, y: 386, t: 0, eat: 0, bob: 0 };
      this.sfx.squish();
      this.env.toast('🐀 Something is eating the potatoes in your hopper!');
    } else if (kind === 'robot') {
      const r = this.robots.find((o) => !o.stuck);
      if (r) {
        r.stuck = true;
        this.sfx.warn();
        this.env.toast('🤖 One of your robots got stuck out back!');
      }
    }
  }

  updateMuncher(dt) {
    const m = this.muncher;
    if (!m) return;
    m.bob += dt * 12;
    m.t += dt;
    m.eat += dt;
    if (m.eat >= 2.5) {
      m.eat = 0;
      if (this.raw > 0) {
        this.raw--;
        this.float(HOPPER.x, HOPPER.y - 20, '-1 🥔', '#ff9a8a', 12);
        this.sfx.bite();
      }
    }
    if (m.t > 35) this.muncher = null;
  }

  shoo() {
    const m = this.muncher;
    if (!m) return;
    this.burstAt(m.x, m.y, { count: 12, colors: ['#8a8a94', '#ffffff'], speed: 140, life: 0.5, size: 3 });
    this.float(m.x, m.y - 24, 'Shoo!', '#ffffff', 15);
    this.sfx.smash();
    this.env.haptic('medium');
    this.muncher = null;
  }

  updateShadow(dt) {
    const p = this.p;
    const out = p.y > LOT;
    const night = this.phase === 'night';
    this.shadowCool = Math.max(0, this.shadowCool - dt);
    const busy = !!(this.wires || this.peel);
    if (!busy) this.outT = out && night ? this.outT + dt : 0;
    let s = this.shadow;
    if (!s && out && night && this.outT > 3 && this.shadowCool <= 0) {
      const sx = p.x < 180 ? 330 : 30;
      s = this.shadow = { x: sx, y: clamp(p.y + rand(40, 180), LOT + 60, 900), a: 0, bob: 0 };
      this.outOfMountain(s, 12);
      this.sfx.warn();
      this.tell('shadow', 'Something is moving in the dark… Keep away from it, or go back inside!');
    }
    if (!s) return;
    s.bob += dt * 3;
    if (!out || !night) {
      s.a -= dt * 1.5;
      if (s.a <= 0) this.shadow = null;
      return;
    }
    s.a = Math.min(1, s.a + dt * 0.9);
    // (it creeps much slower while you're busy at the power box, so fixing it is tense but fair)
    const spd = this.speed() * (this.own.torch ? 0.55 : 0.68 + this.n * 0.02) * (0.4 + s.a * 0.6) * (busy ? 0.3 : 1);
    const d = dist(s.x, s.y, p.x, p.y);
    if (d > 1) {
      s.x += ((p.x - s.x) / d) * Math.min(d, spd * dt);
      s.y += ((p.y - s.y) / d) * Math.min(d, spd * dt);
    }
    this.outOfMountain(s, 12);
    if (d < 20 && s.a > 0.6) {
      this.shadow = null;
      this.shadowCool = 10;
      const lost = p.carry;
      p.carry = 0;
      p.stun = 0.8;
      p.ky = -260;
      this.hurt({ shadow: true }, lost ? 'Something grabbed you in the dark! You dropped your potatoes.' : 'Something grabbed you in the dark!');
    }
  }

  /* ---------- robots ---------- */

  addRobot() {
    this.robots.push({ x: DOCK.x, y: DOCK.y, path: [], st: 'out', carry: 0, t: 0, stuck: false, bob: rand(0, TAU), face: 1 });
  }

  updateRobots(dt) {
    for (const r of this.robots) {
      r.bob += dt * 8;
      if (r.stuck) continue;
      if (r.path.length) {
        const [tx, ty] = r.path[0];
        const d = dist(r.x, r.y, tx, ty);
        const s = Math.min(d, 80 * dt);
        if (d > 0.5) {
          r.x += ((tx - r.x) / d) * s;
          r.y += ((ty - r.y) / d) * s;
          if (Math.abs(tx - r.x) > 1) r.face = tx > r.x ? 1 : -1;
        }
        if (d < 2) r.path.shift();
        continue;
      }
      if (r.st === 'toMtn') {
        r.st = 'dig';
        r.t = 2.4;
      } else if (r.st === 'dig') {
        r.t -= dt;
        if (r.t <= 0) {
          r.carry = 3;
          r.st = 'home';
          r.path = [[180, 548], [180, 480], [104, 388]];
        }
      } else if (r.st === 'home') {
        this.raw += r.carry;
        if (this.inside()) this.float(HOPPER.x + 10, HOPPER.y - 20, `+${r.carry} 🥔`, '#ffe8b0', 12);
        r.carry = 0;
        r.st = 'back';
        r.path = [[180, 480], [180, 548]];
      } else {
        const mx = rand(50, 310);
        r.path = [[mx, this.mtnEdgeY(mx) - 14]];
        r.st = 'toMtn';
      }
    }
  }

  /* ---------- your crew ---------- */

  addHelper() {
    const i = this.crew.length;
    const look = CREW[i];
    this.crew.push({ i, name: look.name, look, x: 140 + i * 26, y: 290 + (i % 2) * 24, face: i % 2 ? -1 : 1, bob: rand(0, TAU), moving: false, carry: 0, stun: 0, job: null, goal: null, path: [], think: rand(0, 1), say: null, digT: 0, digAnim: 0, stuckT: 0 });
  }

  chat(h, txt, t = 2.2) {
    h.say = { txt, t };
  }

  // the job this helper should be doing right now (jobs one person can do are left to whoever has them)
  pickJob(h, fresh) {
    const kind = (o) => o.job && (o.job.next ? o.job.next.kind : o.job.kind);
    const free = (k) => !this.crew.some((o) => o !== h && kind(o) === k);
    if (fresh && h.carry > 0) return { kind: 'haul' };
    if (!this.power && free('power')) return { kind: 'power' };
    if (this.muncher && free('rat')) return { kind: 'rat' };
    const c = this.queue[0];
    if (c && !this.atCounter() && free('counter') && (this.phase === 'night' || this.canFill(c))) return { kind: 'counter' };
    const f = this.fry;
    if (!this.own.cooker && this.power && free('fryer') && (f.state === 'ready' || f.state === 'burnt' || (f.state === 'empty' && this.peeled > 0))) return { kind: 'fryer' };
    for (const k of KINDS) {
      if (!this.own[k] || !this.power || this.crew.some((o) => o !== h && o.job && (o.job.next || o.job).kind === 'station' && (o.job.next || o.job).id === k)) continue;
      const s = this.st[k];
      const need = this.queue.reduce((a, q) => a + (q.want[k] || 0), 0);
      if (s.state === 'ready' || s.state === 'burnt' || (s.state === 'empty' && this.stock[k] < Math.max(2, need))) return { kind: 'station', id: k };
    }
    const r = this.robots.find((o) => o.stuck && !this.crew.some((c) => c !== h && c.job && c.job.robot === o));
    if (r) return { kind: 'robot', robot: r };
    if (!this.own.peeler && !this.peel && this.raw > 0 && free('peel')) return { kind: 'peel' };
    const stock = this.raw + this.peeled + this.p.carry + this.crew.reduce((a, o) => a + o.carry, 0);
    if (stock < 14 + this.crew.length * 4) return { kind: 'dig' };
    return { kind: 'idle' };
  }

  setJob(h, job) {
    if (h.carry > 0 && job.kind !== 'haul' && job.kind !== 'power' && job.kind !== 'robot') job = { kind: 'haul', next: job };
    h.job = { ...job, age: 0, t: 0 };
    h.goal = null;
    h.path = [];
  }

  endJob(h) {
    h.job = null;
    h.goal = null;
    h.path = [];
  }

  // inside and out back are joined by the back door
  route(x0, y0, x1, y1) {
    const inA = y0 < BACK + 7;
    const inB = y1 < BACK + 7;
    if (inA === inB) return [[x1, y1]];
    return inA ? [[180, 478], [180, 540], [x1, y1]] : [[180, 540], [180, 478], [x1, y1]];
  }

  // head for a spot; true once they're standing on it
  goTo(h, x, y, near = 16) {
    const g = h.goal;
    if (!g || g[0] !== x || g[1] !== y) {
      h.goal = [x, y];
      h.path = this.route(h.x, h.y, x, y);
    }
    return !h.path.length && dist(h.x, h.y, x, y) < near;
  }

  updateCrew(dt) {
    for (const h of this.crew) {
      if (h.say) {
        h.say.t -= dt;
        if (h.say.t <= 0) h.say = null;
      }
      h.digAnim = Math.max(0, h.digAnim - dt);
      h.think -= dt;
      if (!h.job) {
        this.setJob(h, this.pickJob(h, true));
        h.think = 1;
      } else if (h.think <= 0) {
        h.think = 1;
        // drop what they're doing for something more important
        const want = this.pickJob(h, false);
        const cur = h.job.next ? h.job.next.kind : h.job.kind;
        if (RANK[want.kind] < RANK[cur] && (RANK[want.kind] <= RANK.robot || cur === 'idle')) this.setJob(h, want);
      }
      h.job.age += dt;
      if (h.job.age > 40 && h.job.kind !== 'counter' && h.job.kind !== 'peel') this.endJob(h);
      else {
        this.walkCrew(h, dt);
        if (h.job) this.work(h, dt);
      }
    }
    // people don't stand inside each other
    const all = [...this.crew, this.p];
    for (const a of this.crew) {
      for (const b of all) {
        if (a === b) continue;
        const d = dist(a.x, a.y, b.x, b.y);
        if (d < 18 && d > 0.01) {
          const k = (18 - d) * Math.min(1, dt * 6);
          slide(a, a.x + ((a.x - b.x) / d) * k, a.y + ((a.y - b.y) / d) * k, 10, this.solids);
        }
      }
    }
  }

  walkCrew(h, dt) {
    h.moving = false;
    if (!h.path.length) return;
    const [tx, ty] = h.path[0];
    const d = dist(h.x, h.y, tx, ty);
    if (d < 4) {
      h.path.shift();
      return;
    }
    const spd = 132 * (this.perks.legs ? 1.2 : 1) * Math.max(0.75, 1 - h.carry * 0.012);
    const s = Math.min(d, spd * dt);
    const ox = h.x;
    const oy = h.y;
    slide(h, clamp(h.x + ((tx - h.x) / d) * s, 14, 346), clamp(h.y + ((ty - h.y) / d) * s, 196, WH - 16), 10, this.solids);
    this.outOfMountain(h, 10);
    h.moving = true;
    if (Math.abs(tx - h.x) > 2) h.face = tx > h.x ? 1 : -1;
    h.bob += dt * (6 + spd / 28);
    // something in the way: step around it
    if (dist(ox, oy, h.x, h.y) < s * 0.3) {
      h.stuckT += dt;
      if (h.stuckT > 0.5) {
        h.stuckT = 0;
        h.path.unshift([clamp(h.x + rand(-44, 44), 20, 340), h.y + rand(-44, 44)]);
      }
    } else h.stuckT = 0;
  }

  work(h, dt) {
    const j = h.job;
    const near = Math.abs(h.y - this.p.y) < 320;
    if (j.kind === 'counter') {
      if (this.atCounter()) return this.endJob(h); // you're serving, so they go and do something else
      if (!this.goTo(h, 180, 212)) return;
      const c = this.queue[0];
      const day = this.phase === 'day';
      if (!c || (day && !this.canFill(c))) {
        j.t += dt;
        if (j.t > (c ? 1 : 4)) this.endJob(h);
        return;
      }
      j.t = 0;
      if (!c.atWin || this.shutT > 0 || !this.power) return;
      if (day && c.call === 'unsure') c.call = 'serve'; // (the strange ones are gone by morning)
      if (!c.call) {
        // look the driver over first (longer at night)
        c.seen = (c.seen || 0) + dt;
        const need = this.phase === 'night' ? (c.seenNeed ??= rand(2.2, 3.6)) : 0.8;
        if (c.seen < need) return;
        // (the later the night, the harder the not-humans are to spot, so the crew needs you more)
        const doubt = [0.15, 0.25, 0.35, 0.45, 0.55][this.n - 1];
        if (this.phase === 'night') c.call = c.tell ? (Math.random() < doubt ? 'unsure' : 'stop') : Math.random() < 0.9 ? 'serve' : 'unsure';
        else c.call = 'serve';
        if (c.call === 'unsure') this.chat(h, pick(['Hmm… not sure about this one 🤔', 'Something’s off? You check! 🤔', 'Is that… a person? 🤔']), 4.5);
      }
      if (c.call === 'stop') {
        this.chat(h, pick(['🚨 NOT HUMAN! Shutter!', '🚨 Nope! That’s not a person!', '🚨 Look at it! STOP!']), 2.6);
        this.emergency();
      } else if (c.call === 'serve') {
        if (this.canFill(c)) {
          this.serve(true);
          if (Math.random() < 0.45) this.chat(h, pick(['Order up! 🍟', 'Here you go!', 'Enjoy!', 'Fries for you!']), 1.6);
        } else if (!c.asked) {
          c.asked = true;
          this.chat(h, `We still need ${this.lacking(c)}!`, 2.8);
        }
      }
      return;
    }
    if (j.kind === 'fryer') {
      const f = this.fry;
      if (!this.power || this.own.cooker) return this.endJob(h);
      if (!this.goTo(h, 254, 330)) return;
      j.t += dt;
      if (j.t < 0.5) return;
      if (f.state === 'ready') {
        this.collect();
        this.chat(h, 'Fries up! 🍟', 1.4);
      } else if (f.state === 'burnt') {
        this.clearFryer();
        this.chat(h, 'Oops, burnt… cleaned it!', 1.8);
      } else if (f.state === 'empty' && this.peeled > 0) this.load();
      this.endJob(h);
      return;
    }
    if (j.kind === 'station') {
      const k = j.id;
      const s = this.st[k];
      if (!this.power || !this.own[k]) return this.endJob(h);
      if (!this.goTo(h, STATIONS[k].spot[0], STATIONS[k].spot[1])) return;
      j.t += dt;
      if (j.t < 0.5) return;
      if (s.state === 'ready') {
        this.collectStation(k);
        this.chat(h, `Rings up! ${MENU[k].icon}`, 1.4);
      } else if (s.state === 'burnt') {
        this.clearStation(k);
        this.chat(h, 'Burnt rings… cleaned up!', 1.8);
      } else if (s.state === 'empty') this.startStation(k);
      this.endJob(h);
      return;
    }
    if (j.kind === 'peel') {
      if (this.own.peeler || this.peel || this.raw <= 0) return this.endJob(h);
      if (!this.goTo(h, 104, 330)) return;
      j.t += dt;
      if (j.t >= 2.4) {
        j.t = 0;
        this.raw--;
        this.peeled++;
        if (near) this.sfx.scribble();
        this.float(PEELER.x + 51, PEELER.y + 44, '+1 peeled', '#ffe070', 11);
      }
      return;
    }
    if (j.kind === 'dig') {
      if (!j.spot) {
        const x = rand(60, 300);
        j.spot = [x, this.mtnEdgeY(x) - 16];
      }
      if (!this.goTo(h, j.spot[0], j.spot[1], 24)) return;
      h.digT += dt;
      if (h.digT < 0.75) return;
      h.digT = 0;
      h.digAnim = 0.3;
      this.burstAt(h.x, h.y + 16, { count: 4, colors: ['#b8864a', '#7a5a34', '#d8a868'], speed: 80, life: 0.35, size: 3 });
      if (Math.random() < (this.perks.gold ? 0.12 : 0.04)) {
        this.gain(25, h.x, h.y - 44);
        if (near) this.sfx.rare(1);
        this.chat(h, '✨ Golden potato!', 1.8);
        return;
      }
      h.carry++;
      if (near) this.sfx.dig(this.digs);
      this.fly.push({ x0: h.x + h.face * 22, y0: h.y + 14, x1: h.x, y1: h.y - 50 - Math.min(h.carry, 8) * 3.5, t: 0, spud: true });
      if (h.carry >= this.cap()) this.setJob(h, { kind: 'haul' });
      return;
    }
    if (j.kind === 'haul') {
      if (!h.carry) return this.endJob(h);
      if (!this.goTo(h, 106, 334, 20)) return;
      this.raw += h.carry;
      this.float(HOPPER.x + 10, HOPPER.y - 24, `+${h.carry} 🥔`, '#ffe8b0', 13);
      if (near) this.sfx.plop(2);
      h.carry = 0;
      if (j.next) this.setJob(h, j.next);
      else this.endJob(h);
      return;
    }
    if (j.kind === 'power') {
      if (this.power) return this.endJob(h);
      if (!this.goTo(h, POWER.x + 13, POWER.y + 48)) return;
      if (!j.said) {
        j.said = true;
        this.chat(h, 'I’ve got the power box! ⚡', 2.4);
      }
      j.t += dt;
      if (j.t >= 6) {
        this.powerOn();
        this.chat(h, 'Power’s back on! 💡', 2);
        this.endJob(h);
      }
      return;
    }
    if (j.kind === 'rat') {
      const m = this.muncher;
      if (!m) return this.endJob(h);
      if (!this.goTo(h, m.x + 28, m.y, 20)) return;
      this.shoo();
      this.chat(h, 'Shoo! Get out! 🐀', 1.8);
      this.endJob(h);
      return;
    }
    if (j.kind === 'robot') {
      const r = j.robot;
      if (!r || !r.stuck) return this.endJob(h);
      this.goTo(h, r.x - 24, r.y);
      if (dist(h.x, h.y, r.x, r.y) > 40) return;
      j.t += dt;
      if (j.t >= 2) {
        this.fixRobot(r);
        this.chat(h, 'Robot fixed! 🔧', 1.6);
        this.endJob(h);
      }
      return;
    }
    // nothing to do: hang about the kitchen for a moment
    if (!j.spot) j.spot = [110 + h.i * 44, 262 + (h.i % 2) * 34];
    this.goTo(h, j.spot[0], j.spot[1]);
    j.t += dt;
    if (j.t > 2) this.endJob(h);
  }

  fixRobot(r) {
    r.stuck = false;
    this.sfx.powerup();
    this.float(r.x, r.y - 26, 'Fixed!', '#9af0b0', 14);
  }

  updateCar(dt) {
    if (this.car) {
      this.car.x += this.car.v * dt;
      this.car.roll += Math.abs(this.car.v * dt) / (14 * CAR_S);
      if (this.car.x < -140 || this.car.x > 500) this.car = null;
    } else {
      this.carT -= dt;
      if (this.carT <= 0) {
        this.carT = rand(7, 15);
        const left = Math.random() < 0.5;
        this.car = { x: left ? -120 : 480, v: left ? 190 : -190, y: left ? 18 : 44, roll: 0, col: pick(CAR_COLS), kind: pick(Object.keys(CAR_KINDS)) };
      }
    }
  }

  /* ---------- the shop ---------- */

  openShop() {
    if (this.state !== 'play') return;
    this.state = 'menu';
    this.stick.up();
    this.keys.clear();
    this.sfx.ui();
    this.renderShop();
  }

  renderShop() {
    const u = this.own;
    const c = this.coins;
    const one = (id, icon, name, desc, owned, price) => (owned ? { id, icon, name, desc, status: 'owned' } : { id, icon, name, desc, price, can: c >= price });
    const nc = CARRY[u.carry + 1];
    const carry = nc
      ? { id: 'carry', icon: nc.icon, name: nc.name, desc: `Carry ${nc.cap} potatoes at once`, price: nc.cost, can: c >= nc.cost }
      : { id: 'carry', icon: CARRY[u.carry].icon, name: CARRY[u.carry].name, desc: `Carries ${CARRY[u.carry].cap} potatoes`, status: 'max' };
    const nf = FRYERS[u.fryer + 1];
    const fryer = nf
      ? { id: 'fryer', icon: '🫕', name: nf.name, desc: `Fry ${nf.cap} bags at a time`, price: nf.cost, can: c >= nf.cost }
      : { id: 'fryer', icon: '🫕', name: FRYERS[u.fryer].name, desc: `Fries ${FRYERS[u.fryer].cap} bags at a time`, status: 'max' };
    const robot = u.robots < ROBOT_COST.length
      ? { id: 'robot', icon: '🤖', name: `Potato robot #${u.robots + 1}`, desc: 'Digs potatoes and fills your hopper', price: ROBOT_COST[u.robots], can: c >= ROBOT_COST[u.robots] }
      : { id: 'robot', icon: '🤖', name: 'Potato robots (3)', desc: 'A full crew', status: 'max' };
    const nh = this.crew.length;
    const crew = nh < CREW.length
      ? { id: 'crew', icon: '🧑‍🍳', name: `Hire ${CREW[nh].name}`, desc: 'Another player joins your crew', price: CREW_COST[nh], can: c >= CREW_COST[nh] }
      : { id: 'crew', icon: '🧑‍🍳', name: `Full crew (${CREW.length})`, desc: 'Everyone’s here', status: 'max' };
    const extra = KINDS.filter((k) => u[k]).map((k) => ` · ${MENU[k].icon} ${this.stock[k]}`).join('');
    shopCard(this, {
      kicker: `🪙 ${short(c)}  ·  🥔 ${this.raw} raw · ${this.peeled} peeled · 🍟 ${this.bags}${extra}`,
      title: 'Shop board',
      text: 'Time stops while you shop.',
      sections: [
        { title: 'Carrying', items: [carry] },
        {
          title: 'More to sell',
          items: KINDS.map((k) => one(k, MENU[k].icon, STATIONS[k].name, `Sell ${k === 'rings' ? 'onion rings' : MENU[k].two} for 🪙${STATIONS[k].price} each`, u[k], STATIONS[k].cost)),
        },
        {
          title: 'Machines',
          items: [
            one('peeler', '⚙️', 'Auto peeler', 'Peels potatoes from the hopper by itself', u.peeler, COST.peeler),
            one('cooker', '♨️', 'Auto cooker', 'Loads the fryer and bags the fries by itself', u.cooker, COST.cooker),
            fryer,
            one('shooter', '🎯', 'Fries shooter', 'Serves daytime customers by itself', u.shooter, COST.shooter),
          ],
        },
        { title: 'Helpers', items: [crew, robot] },
        {
          title: 'Extras',
          items: [
            one('ketchup', '🍅', 'Ketchup & salt', 'Every bag sells for 50% more', u.ketchup, COST.ketchup),
            one('torch', '🔦', 'Flashlight', 'See further in the dark, and the dark sees you less', u.torch, COST.torch),
          ],
        },
      ],
      onBuy: (id) => this.buy(id),
      onClose: () => this.go(),
    });
  }

  buy(id) {
    const u = this.own;
    const pay = (cost) => {
      if (this.coins < cost) {
        this.sfx.nope();
        this.env.toast(`You need 🪙 ${short(cost)} for that`);
        return false;
      }
      this.coins -= cost;
      this.sfx.buy();
      this.env.haptic('medium');
      return true;
    };
    if (id === 'carry' && u.carry < CARRY.length - 1) {
      if (pay(CARRY[u.carry + 1].cost)) u.carry++;
    } else if (id === 'fryer' && u.fryer < FRYERS.length - 1) {
      if (pay(FRYERS[u.fryer + 1].cost)) u.fryer++;
    } else if (id === 'crew' && this.crew.length < CREW.length) {
      if (pay(CREW_COST[this.crew.length])) {
        this.addHelper();
        const h = this.crew[this.crew.length - 1];
        h.x = 180;
        h.y = 300;
        this.chat(h, 'Hi everyone! 👋', 2.5);
      }
    } else if (id === 'robot' && u.robots < ROBOT_COST.length) {
      if (pay(ROBOT_COST[u.robots])) {
        u.robots++;
        this.addRobot();
      }
    } else if (STATIONS[id] && !u[id]) {
      if (pay(STATIONS[id].cost)) {
        u[id] = true;
        this.solids = SOLIDS.concat(KINDS.filter((k) => u[k]).map((k) => STATIONS[k].box));
        // nobody gets stuck inside the new machine
        const B = STATIONS[id].box;
        for (const o of [this.p, ...this.crew]) {
          if (o.x > B.x - 10 && o.x < B.x + B.w + 10 && o.y > B.y - 10 && o.y < B.y + B.h + 10) [o.x, o.y] = STATIONS[id].spot;
        }
        this.env.toast(`${MENU[id].icon} The ${STATIONS[id].name.toLowerCase()} is in! Customers will start ordering ${id === 'rings' ? 'onion rings' : MENU[id].two}.`);
      }
    } else if (COST[id] !== undefined && !u[id]) {
      if (pay(COST[id])) u[id] = true;
    }
    this.sync();
    this.renderShop();
  }

  /* ---------- drawing ---------- */

  resized() {
    this.bg = null; // repaint the backgrounds at the new sharpness
    this.bbg = null;
  }

  draw(ctx) {
    if (this.below) {
      this.drawBasement(ctx);
      this.drawUI(ctx);
      return;
    }
    const night = this.phase === 'night';
    const cam = this.camY;
    this.fillScreen('#141018');
    if (!this.bg) this.bg = this.paintBg();
    ctx.save();
    ctx.translate(0, -cam);
    const top = cam - this.ey - 40;
    const bot = cam + this.H + this.ey + 40;
    ctx.drawImage(this.bg, BG.x, BG.y, BG.w, BG.h);
    if (top < FRONT + 30) this.drawStreet(ctx);
    if (bot > FRONT && top < BACK + 30) this.drawShop(ctx);
    if (bot > BACK) this.drawLot(ctx);
    for (const r of this.robots) if (r.y > top - 30 && r.y < bot + 30) this.drawRobot(ctx, r);
    if (this.muncher) this.drawRat(ctx, this.muncher);
    // you and your crew, the ones further back first
    const people = [this.p, ...this.crew].filter((o) => o.y > top - 60 && o.y < bot + 80).sort((a, b) => a.y - b.y);
    for (const o of people) {
      if (o === this.p) this.drawChef(ctx);
      else this.drawPerson(ctx, o, o.look, o.job && o.job.kind === 'dig' && !o.path.length ? o.digAnim : null);
    }
    this.drawSky(ctx, top, bot);
    if (night && bot > LOT) this.drawDark(ctx, LOT, BG.y + BG.h, 0.88);
    if (!this.power && top < BACK + 14) this.drawDark(ctx, FRONT, BACK + 14, 0.92);
    if (night) this.drawLights(ctx, top, bot);
    if (top < FRONT + 40) this.drawOrders(ctx);
    this.drawCrewTags(ctx, top, bot);
    if (this.shadow) this.drawShadow(ctx, this.shadow);
    for (const f of this.fly) {
      const x = f.x0 + (f.x1 - f.x0) * f.t;
      const y = f.y0 + (f.y1 - f.y0) * f.t - Math.sin(f.t * Math.PI) * 40;
      if (f.spud) spud(ctx, x, y, 7, 5, f.t * 9);
      else carton(ctx, x, y, 1.3);
    }
    for (const f of this.floats) if (!f.scr && !f.under) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.5)', lw: 3 });
    ctx.restore();
    this.drawUI(ctx);
  }

  // sunset at the end of the day, dawn after a night, and a blue night over everything outside
  drawSky(ctx, top, bot) {
    const night = this.phase === 'night';
    let col = null;
    let a = 0;
    if (night) {
      col = '#4a4c8c';
      a = 1;
    } else if (this.phaseT > DAY_LEN - 22) {
      col = '#ff9058';
      a = ((this.phaseT - (DAY_LEN - 22)) / 22) * 0.6;
    } else if (this.n > 1 && this.phaseT < 10) {
      col = '#ffa8c8';
      a = (1 - this.phaseT / 10) * 0.5;
    }
    if (!col) return;
    const L = -this.ex - 4;
    const FW = this.W + this.ex * 2 + 8;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = col;
    ctx.globalAlpha = a;
    if (top < FRONT) ctx.fillRect(L, top, FW, FRONT - top);
    if (bot > BACK) ctx.fillRect(L, BACK, FW, bot - BACK);
    ctx.globalAlpha = a * 0.28;
    ctx.fillRect(L, FRONT, FW, BACK - FRONT);
    ctx.restore();
  }

  // the shop's light flickers when a not-human at the window is about to climb in
  winFlicker() {
    const c = this.queue[0];
    if (!c || !c.atWin || !c.tell) return false;
    const late = clamp((c.winT / this.reach() - 0.6) / 0.4, 0, 1);
    return late > 0.25 && Math.sin(this.t * 31) + Math.sin(this.t * 17) > 1.6 - late;
  }

  drawLights(ctx, top, bot) {
    const glow = (x, y, r, col) => {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // headlights and tail lights
    const lamps = (x, y, face, len, s) => {
      const fx = x + face * len * s;
      const far = fx + face * 120 * s;
      const beam = ctx.createLinearGradient(fx, 0, far, 0);
      beam.addColorStop(0, 'rgba(255,240,190,0.24)');
      beam.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(fx, y - 38 * s);
      ctx.lineTo(far, y - 50 * s);
      ctx.lineTo(far, y + 4 * s);
      ctx.lineTo(fx, y - 28 * s);
      ctx.fill();
      glow(fx, y - 34 * s, 16 * s, 'rgba(255,240,190,0.6)');
      glow(x - face * len * s, y - 35 * s, 13 * s, 'rgba(255,40,30,0.5)');
    };
    const neon = this.power && Math.sin(this.t * 23) + Math.sin(this.t * 7.3) > -1.7;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (top < FRONT + 40) {
      for (const x of LAMPS) glow(x, 14, 110, 'rgba(255,200,130,0.3)');
      if (this.power && !this.winFlicker()) glow(180, 116, 118, 'rgba(255,190,110,0.36)');
      if (neon) glow(51, -20, 72, 'rgba(255,110,60,0.34)');
      for (const c of [...this.queue, ...this.leaving]) if (c.x > -200 && c.x < 560 && !c.gone) lamps(c.x, LANE, -1, CAR_KINDS[c.car.kind].len, 1);
      const r = this.car;
      if (r) lamps(r.x, r.y, Math.sign(r.v), CAR_KINDS[r.kind].len, CAR_S);
    }
    if (this.power && bot > FRONT && top < BACK) for (const [x, y] of [[96, 236], [264, 236], [180, 420]]) glow(x, y, 130, 'rgba(255,210,150,0.1)');
    if (bot > LOT) {
      glow(180, BACK + 22, 80, 'rgba(255,210,130,0.36)');
      glow(POWER.x + 13, POWER.y - 4, 52, this.power ? 'rgba(120,255,160,0.2)' : 'rgba(255,80,60,0.45)');
      for (const r of this.robots) glow(r.x, r.y - 10, 32, r.stuck ? 'rgba(255,200,60,0.4)' : 'rgba(120,200,255,0.3)');
    }
    ctx.restore();
    if (top < FRONT + 40 && neon) {
      ctx.save();
      ctx.shadowColor = '#ff6a30';
      ctx.shadowBlur = 10;
      this.text('FRY NIGHT', 60, -20, { size: 11, color: '#ffd27a' });
      ctx.restore();
    }
  }

  drawDark(ctx, y0, y1, k) {
    const p = this.p;
    const r0 = this.own.torch ? 70 : 38;
    const r1 = this.own.torch ? 200 : 130;
    const g = ctx.createRadialGradient(p.x, p.y, r0, p.x, p.y, r1);
    g.addColorStop(0, 'rgba(6,4,16,0)');
    g.addColorStop(1, `rgba(6,4,16,${k})`);
    ctx.fillStyle = g;
    ctx.fillRect(-this.ex - 4, y0, this.W + this.ex * 2 + 8, y1 - y0);
  }

  /* ---------- the background, painted once ---------- */

  paintBg() {
    const R = clamp((this.view.s || 1) * (this.view.dpr || 2), 1.5, 2.5);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(BG.w * R);
    cv.height = Math.ceil(BG.h * R);
    const c = cv.getContext('2d');
    c.scale(R, R);
    c.translate(-BG.x, -BG.y);
    const keep = this.ctx;
    this.ctx = c; // the kit's drawing helpers paint into the background while it's made
    const rnd = seeded(20261225);
    try {
      this.paintStreet(c, rnd);
      this.paintShop(c, rnd);
      this.paintLot(c, rnd);
    } finally {
      this.ctx = keep;
    }
    return cv;
  }

  paintStreet(c, rnd) {
    const L = BG.x;
    const FW = BG.w;
    // the road
    c.fillStyle = '#56565e';
    c.fillRect(L, BG.y, FW, ROAD - BG.y);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.06)';
      c.fillRect(L + rnd() * FW, BG.y + rnd() * (ROAD - BG.y), 1 + rnd() * 2, 1 + rnd() * 1.5);
    }
    c.fillStyle = 'rgba(0,0,0,0.07)';
    c.fillRect(64, -30, 76, 20);
    c.fillRect(246, 34, 56, 10);
    c.fillStyle = 'rgba(244,240,226,0.85)';
    for (let x = -100; x < 460; x += 46) c.fillRect(x, 30, 24, 3);
    c.fillStyle = 'rgba(244,240,226,0.55)';
    c.fillRect(L, ROAD - 4, FW, 2);
    // the curb and a strip of pavement
    c.fillStyle = '#948f84';
    c.fillRect(L, ROAD, FW, 7);
    c.fillStyle = '#ddd8cd';
    c.fillRect(L, ROAD, FW, 4.5);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(L, ROAD, FW, 1.2);
    for (let x = L; x < L + FW; x += 30) {
      const v = Math.floor(rnd() * 14) - 7;
      c.fillStyle = `rgb(${212 + v},${205 + v},${192 + v})`;
      c.fillRect(x, ROAD + 7, 30, LANE_TOP - ROAD - 7);
      c.fillStyle = 'rgba(120,110,95,0.4)';
      c.fillRect(x, ROAD + 7, 1, LANE_TOP - ROAD - 7);
    }
    // the drive-through lane
    c.fillStyle = '#4e4b52';
    c.fillRect(L, LANE_TOP, FW, FRONT - LANE_TOP);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)';
      c.fillRect(L + rnd() * FW, LANE_TOP + rnd() * (FRONT - LANE_TOP), 1 + rnd() * 2, 1 + rnd() * 1.5);
    }
    c.fillStyle = '#e8c040';
    c.fillRect(L, LANE_TOP, FW, 3);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(L, LANE_TOP + 3, FW, 2);
    const oil = c.createRadialGradient(214, 140, 2, 214, 140, 34);
    oil.addColorStop(0, 'rgba(10,8,14,0.35)');
    oil.addColorStop(1, 'rgba(10,8,14,0)');
    c.fillStyle = oil;
    c.fillRect(170, 110, 90, 40);
    // painted arrows and words: cars drive in from the right and leave to the left
    c.fillStyle = 'rgba(244,240,226,0.7)';
    for (const ax of [330, 70]) {
      c.beginPath();
      c.moveTo(ax - 22, 110);
      c.lineTo(ax - 8, 100);
      c.lineTo(ax - 8, 106);
      c.lineTo(ax + 20, 106);
      c.lineTo(ax + 20, 114);
      c.lineTo(ax - 8, 114);
      c.lineTo(ax - 8, 120);
      c.closePath();
      c.fill();
    }
    this.text('DRIVE THRU', 330, 132, { size: 10, color: 'rgba(244,240,226,0.7)' });
    c.fillRect(104, 76, 4, 70);
    // the ledge under the pick-up window
    this.panel(134, 145, 92, 6, 2, '#aab0bc', '#7a808c');
  }

  // a wall seen from above: a brick top with a light edge
  paintWall(c, x, y, w, h) {
    c.fillStyle = '#8e3c2c';
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(60,15,8,0.55)';
    const vert = h > w;
    if (vert) {
      for (let yy = y; yy < y + h; yy += 6) c.fillRect(x, yy, w, 1);
      for (let yy = y, r = 0; yy < y + h; yy += 6, r++) for (let xx = x + (r % 2 ? 3 : 7); xx < x + w; xx += 10) c.fillRect(xx, yy, 1, 6);
    } else {
      for (let yy = y + 4.6; yy < y + h; yy += 4.7) c.fillRect(x, yy, w, 1);
      for (let yy = y, r = 0; yy < y + h; yy += 4.7, r++) for (let xx = x + (r % 2 ? 0 : 6); xx < x + w; xx += 12) c.fillRect(xx, yy, 1, 4.7);
    }
    c.fillStyle = 'rgba(255,190,160,0.22)';
    c.fillRect(x, y, w, 1.5);
  }

  paintShop(c, rnd) {
    // the tiled floor
    for (let y = FRONT + 14, r = 0; y < BACK; y += 24, r++) {
      for (let x = 10, q = 0; x < 350; x += 24, q++) {
        const v = Math.floor(rnd() * 8) - 4;
        c.fillStyle = (r + q) % 2 ? `rgb(${226 + v},${211 + v},${184 + v})` : `rgb(${243 + v},${233 + v},${212 + v})`;
        c.fillRect(x, y, 24, Math.min(24, BACK - y));
        c.fillStyle = 'rgba(255,255,255,0.22)';
        c.fillRect(x + 1, y + 1, 22, 1);
      }
    }
    c.fillStyle = 'rgba(150,130,100,0.35)';
    for (let y = FRONT + 14; y < BACK; y += 24) c.fillRect(10, y, 340, 1);
    for (let x = 10; x < 350; x += 24) c.fillRect(x, FRONT + 14, 1, BACK - FRONT - 14);
    // shade where the floor meets the walls
    const ao = (x, y, w, h, x0, y0, x1, y1) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(60,35,20,0.28)');
      g.addColorStop(1, 'rgba(60,35,20,0)');
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
    };
    ao(10, FRONT + 14, 340, 16, 0, FRONT + 14, 0, FRONT + 30);
    ao(10, FRONT + 14, 14, BACK - FRONT, 10, 0, 24, 0);
    ao(336, FRONT + 14, 14, BACK - FRONT, 350, 0, 336, 0);
    ao(10, BACK - 10, 340, 10, 0, BACK, 0, BACK - 10);
    // a rubber mat by the counter and a doormat by the back door
    this.panel(128, 192, 104, 26, 6, '#4a3e38');
    c.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 134; x < 228; x += 7) for (let y = 197; y < 214; y += 7) c.fillRect(x, y, 3, 3);
    this.panel(154, 484, 52, 18, 4, '#7a5a3a', '#5a3e24');
    c.fillStyle = 'rgba(0,0,0,0.15)';
    for (let x = 158; x < 204; x += 5) c.fillRect(x, 487, 2, 12);
    // the walls, the window and the back door
    this.paintWall(c, BG.x, FRONT, 140 - BG.x, 14);
    this.paintWall(c, 220, FRONT, BG.x + BG.w - 220, 14);
    this.paintWall(c, BG.x, FRONT + 14, 10 - BG.x, BACK - FRONT);
    this.paintWall(c, 350, FRONT + 14, BG.x + BG.w - 350, BACK - FRONT);
    this.paintWall(c, BG.x, BACK, 150 - BG.x, 14);
    this.paintWall(c, 210, BACK, BG.x + BG.w - 210, 14);
    const gl = c.createLinearGradient(140, FRONT, 220, FRONT + 14);
    gl.addColorStop(0, '#a8d8f8');
    gl.addColorStop(0.5, '#d8f0ff');
    gl.addColorStop(1, '#98c8ec');
    c.fillStyle = gl;
    c.fillRect(140, FRONT, 80, 14);
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(150, FRONT + 12);
    c.lineTo(158, FRONT + 2);
    c.moveTo(160, FRONT + 12);
    c.lineTo(164, FRONT + 7);
    c.stroke();
    c.fillStyle = '#5a3a24';
    c.fillRect(138, FRONT, 3, 14);
    c.fillRect(219, FRONT, 3, 14);
    c.fillStyle = '#9a948a';
    c.fillRect(150, BACK, 60, 14);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 152; x < 208; x += 6) c.fillRect(x, BACK + 2, 3, 10);
    c.fillStyle = '#5a3a24';
    c.fillRect(146, BACK - 2, 5, 18);
    c.fillRect(209, BACK - 2, 5, 18);
    this.text('BACK DOOR', 180, BACK - 26, { size: 8, color: 'rgba(90,50,30,0.6)' });
    const shadow = (x, y, w, h) => {
      c.fillStyle = 'rgba(50,30,15,0.2)';
      c.beginPath();
      roundRectPath(c, x + 3, y + 4, w, h, 6);
      c.fill();
    };
    const steel = (x, y, w, h, r = 6) => {
      shadow(x, y, w, h);
      const g = c.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#d6dbe3');
      g.addColorStop(1, '#8e95a2');
      this.panel(x, y, w, h, r, g, '#6a707c');
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(x + r, y + 1.5, w - r * 2, 1.5);
    };
    // the counter, with ketchup, mustard, napkins and the till
    const C = COUNTER;
    shadow(C.x, C.y, C.w, C.h);
    this.panel(C.x, C.y + 8, C.w, C.h - 8, 4, '#7a808c');
    const ct = c.createLinearGradient(0, C.y, 0, C.y + 14);
    ct.addColorStop(0, '#eef1f5');
    ct.addColorStop(1, '#b8bec8');
    this.panel(C.x, C.y, C.w, 15, 4, ct, '#8a909c');
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.fillRect(C.x + 10, C.y + 3, 40, 1.5);
    this.panel(C.x + 6, C.y + 1, 13, 10, 2, '#c8ccd4', '#8a909c');
    c.fillStyle = '#ffffff';
    c.fillRect(C.x + 8, C.y - 2, 9, 6);
    this.panel(C.x + 23, C.y - 3, 6, 13, 2.5, '#d8302a');
    this.panel(C.x + 23.5, C.y - 6, 5, 4, 1.5, '#f4f4f4');
    this.panel(C.x + 31, C.y - 3, 6, 13, 2.5, '#f0c020');
    this.panel(C.x + 31.5, C.y - 6, 5, 4, 1.5, '#d84a2a');
    this.panel(C.x + C.w - 32, C.y - 3, 27, 19, 4, '#34343e', '#1e1e26');
    c.fillStyle = '#5a5a66';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.fillRect(C.x + C.w - 29 + i * 7, C.y + 9 + j * 3.5, 5, 2.5);
    // the warmer
    const W = WARMER;
    steel(W.x, W.y, W.w, W.h, 5);
    this.panel(W.x + 4, W.y + 4, W.w - 8, W.h - 13, 3, '#2a2224');
    this.panel(W.x + 2, W.y - 3, W.w - 4, 5, 2.5, '#5a5f6a');
    this.text('WARMER', W.x + W.w / 2, W.y + W.h + 9, { size: 8, color: 'rgba(90,50,30,0.6)' });
    // the emergency plate
    const E = EMERG;
    shadow(E.x - 16, E.y - 11, 32, 26);
    c.save();
    c.beginPath();
    roundRectPath(c, E.x - 16, E.y - 11, 32, 26, 4);
    c.clip();
    c.fillStyle = '#ffd84a';
    c.fillRect(E.x - 16, E.y - 11, 32, 26);
    c.fillStyle = '#1a1a1a';
    for (let i = -3; i < 5; i++) {
      c.beginPath();
      c.moveTo(E.x - 16 + i * 8, E.y + 15);
      c.lineTo(E.x - 12 + i * 8, E.y + 15);
      c.lineTo(E.x + 8 + i * 8, E.y - 11);
      c.lineTo(E.x + 4 + i * 8, E.y - 11);
      c.fill();
    }
    c.restore();
    this.circle(E.x, E.y + 2, 12, '#3a3a44');
    this.text('EMERGENCY', E.x, E.y + 23, { size: 7.5, color: '#a82a2a' });
    // the peeler
    const P = PEELER;
    steel(P.x, P.y, P.w, P.h, 7);
    for (const [rx, ry] of [[5, 5], [P.w - 5, 5], [5, P.h - 5], [P.w - 5, P.h - 5]]) this.circle(P.x + rx, P.y + ry, 1.6, '#6a707c');
    this.circle(HOPPER.x, HOPPER.y, 20, '#7a808c');
    const hg = c.createRadialGradient(HOPPER.x - 4, HOPPER.y - 4, 2, HOPPER.x, HOPPER.y, 18);
    hg.addColorStop(0, '#5a4c40');
    hg.addColorStop(1, '#2a2018');
    this.circle(HOPPER.x, HOPPER.y, 17, hg);
    this.panel(P.x + 36, P.y + 49, 30, 26, 4, '#f2f4f8', '#8a909c');
    c.fillStyle = '#6a707c';
    c.fillRect(P.x + 22, P.y + 50, 14, 5);
    this.text('PEELER', P.x + P.w / 2, P.y - 7, { size: 8, color: 'rgba(90,50,30,0.6)' });
    // the fryer
    const F = FRYER;
    steel(F.x, F.y, F.w, F.h, 7);
    this.panel(F.x + 9, F.y + 9, F.w - 18, 48, 5, '#2a2a32');
    for (const kx of [F.x + 18, F.x + 35, F.x + 52]) {
      this.circle(kx, F.y + 71, 4, '#3a3a44', '#1e1e26', 1);
      c.fillStyle = '#c8ccd4';
      c.fillRect(kx - 0.7, F.y + 67.5, 1.4, 3.5);
    }
    // the shop board: a chalkboard
    const B = BOARD;
    shadow(B.x, B.y, B.w, B.h);
    this.panel(B.x, B.y, B.w, B.h, 4, '#8a5a2a', '#5a3a1a');
    this.panel(B.x + 4, B.y + 4, B.w - 8, B.h - 8, 2, '#24302a');
    this.text('SHOP', B.x + B.w / 2, B.y + 14, { size: 10, color: '#f0f0e0' });
    c.strokeStyle = 'rgba(240,240,224,0.7)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(B.x + 12, B.y + 28);
    c.lineTo(B.x + 16, B.y + 40);
    c.lineTo(B.x + 26, B.y + 40);
    c.lineTo(B.x + 30, B.y + 28);
    c.closePath();
    for (let i = 0; i < 4; i++) {
      c.moveTo(B.x + 15 + i * 4, B.y + 28);
      c.lineTo(B.x + 15 + i * 4, B.y + 21 + (i % 2) * 2);
    }
    for (let i = 0; i < 2; i++) {
      c.moveTo(B.x + 9, B.y + 46 + i * 6);
      c.lineTo(B.x + B.w - 9, B.y + 46 + i * 6);
    }
    c.stroke();
    this.text('🪙', B.x + 37, B.y + 33, { size: 9 });
    // the basement hatch
    const H = HATCH;
    shadow(H.x, H.y, H.w, H.h);
    this.panel(H.x, H.y, H.w, H.h, 3, '#7a5432', '#3a2614');
    c.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 1; i < 4; i++) c.fillRect(H.x + 2, H.y + (i * H.h) / 4, H.w - 4, 1.2);
    c.fillStyle = '#4a4a52';
    c.fillRect(H.x + 7, H.y + 1, 4, H.h - 2);
    c.fillRect(H.x + H.w - 11, H.y + 1, 4, H.h - 2);
    this.circle(H.x + 9, H.y + 5, 1.2, '#2a2a30');
    this.circle(H.x + H.w - 9, H.y + H.h - 5, 1.2, '#2a2a30');
    // sacks of potatoes, a shelf of cartons, a plant and a bin
    const S = SACKS;
    for (const [sx, sy] of [[S.x + 9, S.y + 26], [S.x + 21, S.y + 14]]) {
      this.circle(sx + 2, sy + 4, 12, 'rgba(50,30,15,0.2)');
      c.fillStyle = '#c8a870';
      c.beginPath();
      c.ellipse(sx, sy, 11, 13, 0, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(120,90,50,0.5)';
      c.lineWidth = 0.8;
      c.beginPath();
      for (let k = -8; k <= 8; k += 4) {
        c.moveTo(sx + k, sy - 10);
        c.lineTo(sx + k * 0.9, sy + 10);
      }
      c.stroke();
      spud(c, sx - 3, sy - 10, 5, 3.6, 0.3);
      spud(c, sx + 3, sy - 11, 4.5, 3.4, -0.4);
    }
    const PL = PLANT;
    this.circle(PL.x + 15, PL.y + 18, 12, 'rgba(50,30,15,0.2)');
    this.circle(PL.x + 13, PL.y + 14, 11, '#c86a3a', '#8a4422', 2);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      c.fillStyle = i % 2 ? '#3e8a3a' : '#5aaa48';
      c.beginPath();
      c.ellipse(PL.x + 13 + Math.cos(a) * 7, PL.y + 14 + Math.sin(a) * 7, 8, 3.5, a, 0, TAU);
      c.fill();
    }
    const BN = BIN;
    this.circle(BN.x + 14, BN.y + 15, 12, 'rgba(50,30,15,0.2)');
    this.circle(BN.x + 12, BN.y + 12, 12, '#6a7a6a', '#4a5a4a', 2);
    this.circle(BN.x + 12, BN.y + 12, 8, '#3a443a');
    this.text('🗑', BN.x + 12, BN.y + 12, { size: 9, alpha: 0.6 });
  }

  paintLot(c, rnd) {
    const L = BG.x;
    const FW = BG.w;
    const y0 = BACK + 14;
    const y1 = BG.y + BG.h;
    c.fillStyle = '#a48056';
    c.fillRect(L, y0, FW, y1 - y0);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = rnd() < 0.55 ? 'rgba(70,45,20,0.16)' : 'rgba(255,235,200,0.1)';
      c.fillRect(L + rnd() * FW, y0 + rnd() * (y1 - y0), 1 + rnd() * 2.5, 1 + rnd() * 2);
    }
    // a worn path to the mountain
    for (let y = y0; y < MTN.y - MTN.ry + 30; y += 6) {
      const g = c.createRadialGradient(180 + Math.sin(y * 0.05) * 4, y, 4, 180, y, 30);
      g.addColorStop(0, 'rgba(210,180,130,0.16)');
      g.addColorStop(1, 'rgba(210,180,130,0)');
      c.fillStyle = g;
      c.fillRect(150, y - 30, 60, 60);
    }
    for (let i = 0; i < 140; i++) {
      const x = L + rnd() * FW;
      const y = y0 + rnd() * (y1 - y0);
      this.circle(x + 0.8, y + 0.8, 1.5 + rnd() * 1.5, 'rgba(60,40,20,0.25)');
      this.circle(x, y, 1.4 + rnd() * 1.4, rnd() < 0.5 ? '#b8b0a0' : '#8a8478');
    }
    // grass tufts, mostly along the edges
    for (let i = 0; i < 120; i++) {
      const edge = rnd() < 0.7;
      const x = edge ? (rnd() < 0.5 ? L + rnd() * (130 - L) * 0.6 : 300 + rnd() * 120) : L + rnd() * FW;
      const y = y0 + 10 + rnd() * (MTN.y - MTN.ry - y0 + 60);
      if (Math.abs(x - 180) < 40) continue;
      c.strokeStyle = rnd() < 0.5 ? '#6a9a3a' : '#5a8a30';
      c.lineWidth = 1.4;
      c.beginPath();
      for (let k = -2; k <= 2; k++) {
        c.moveTo(x + k * 1.6, y);
        c.quadraticCurveTo(x + k * 2.4, y - 4, x + k * 3.2 + (rnd() - 0.5) * 2, y - 7 - rnd() * 3);
      }
      c.stroke();
    }
    // a fence along both sides
    for (const fx of [3, 357]) {
      c.fillStyle = '#7a5a3a';
      c.fillRect(fx - 1.5, y0 + 18, 3, 260);
      c.fillRect(fx - 1.5, y0 + 30, 3, 2);
      for (let y = y0 + 14; y < y0 + 280; y += 26) {
        this.panel(fx - 3.5, y, 7, 9, 2, '#9a7048', '#5a3e22');
      }
    }
    // the step by the back door, crates and a sack, and a sign
    this.panel(144, y0, 72, 14, 3, '#bcb6aa', '#8a8478');
    const CR = CRATES;
    c.fillStyle = 'rgba(50,30,15,0.25)';
    c.fillRect(CR.x + 3, CR.y + 4, CR.w, CR.h);
    this.panel(CR.x, CR.y, CR.w, CR.h, 2, '#b88a52', '#6a4a24');
    c.fillStyle = 'rgba(90,60,25,0.5)';
    c.fillRect(CR.x + 2, CR.y + 7, CR.w - 4, 1.5);
    c.fillRect(CR.x + 2, CR.y + 14, CR.w - 4, 1.5);
    c.strokeStyle = 'rgba(90,60,25,0.6)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(CR.x + 2, CR.y + 2);
    c.lineTo(CR.x + CR.w - 2, CR.y + CR.h - 2);
    c.stroke();
    spud(c, CR.x + 8, CR.y - 2, 5, 3.6, 0.4);
    spud(c, CR.x + 16, CR.y - 3, 5, 3.6, -0.3);
    c.fillStyle = '#c8a870';
    c.beginPath();
    c.ellipse(CR.x + CR.w + 9, CR.y + 12, 9, 11, 0.2, 0, TAU);
    c.fill();
    c.fillStyle = '#5a3a1a';
    c.fillRect(98, 538, 4, 34);
    c.beginPath();
    c.moveTo(58, 530);
    c.lineTo(138, 530);
    c.lineTo(146, 539);
    c.lineTo(138, 548);
    c.lineTo(58, 548);
    c.closePath();
    c.fillStyle = '#c8a060';
    c.fill();
    c.strokeStyle = '#6a4a20';
    c.lineWidth = 1.5;
    c.stroke();
    this.text('🥔 POTATOES ⬇', 100, 539.5, { size: 8.5, color: '#4a2a10' });
    // the power box on its pole, wired to the shop
    const P = POWER;
    c.strokeStyle = '#2a2a30';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(P.x + 13, P.y - 26);
    c.quadraticCurveTo(P.x + 4, y0 + 2, P.x - 6, BACK + 4);
    c.stroke();
    c.fillStyle = 'rgba(40,25,10,0.25)';
    c.fillRect(P.x + 3, P.y + 5, P.w, P.h);
    c.fillStyle = '#3a3a44';
    c.fillRect(P.x + 11, P.y - 30, 4, 40);
    const pg = c.createLinearGradient(P.x, P.y, P.x + P.w, P.y);
    pg.addColorStop(0, '#9aa0ac');
    pg.addColorStop(1, '#6a707c');
    this.panel(P.x, P.y, P.w, P.h, 4, pg, '#4a505c');
    this.text('⚡', P.x + P.w / 2, P.y + 18, { size: 13 });
    // the massive potato mountain
    c.fillStyle = 'rgba(40,24,10,0.3)';
    c.beginPath();
    c.ellipse(MTN.x, MTN.y + 10, MTN.rx + 12, MTN.ry + 8, 0, 0, TAU);
    c.fill();
    const g = c.createRadialGradient(MTN.x, MTN.y - 40, 20, MTN.x, MTN.y, MTN.rx);
    g.addColorStop(0, '#e2ac66');
    g.addColorStop(1, '#966632');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(MTN.x, MTN.y, MTN.rx, MTN.ry, 0, 0, TAU);
    c.fill();
    for (const s of this.heap) {
      const l = 0.8 + s.h * 0.34 - s.shade * 0.1;
      c.fillStyle = 'rgba(70,40,12,0.2)';
      c.beginPath();
      c.ellipse(s.x + 1.5, s.y + 2, s.rx, s.ry, s.rot, 0, TAU);
      c.fill();
      spud(c, s.x, s.y, s.rx, s.ry, s.rot, s.gold ? '#ffd84a' : `rgb(${Math.min(255, Math.round(214 * l))},${Math.min(255, Math.round(156 * l))},${Math.min(255, Math.round(92 * l))})`);
    }
    // sunlight on the top of the heap
    const sun = c.createRadialGradient(MTN.x - 30, MTN.y - 120, 20, MTN.x, MTN.y - 60, MTN.rx);
    sun.addColorStop(0, 'rgba(255,236,190,0.28)');
    sun.addColorStop(1, 'rgba(255,236,190,0)');
    c.fillStyle = sun;
    c.beginPath();
    c.ellipse(MTN.x, MTN.y, MTN.rx, MTN.ry, 0, 0, TAU);
    c.fill();
    const fy = MTN.y - 70;
    c.fillStyle = '#5a3a1a';
    c.fillRect(MTN.x - 2, fy - 44, 4, 46);
    const sy = MTN.y - MTN.ry + 84;
    c.fillStyle = '#5a3a1a';
    c.fillRect(178, sy - 6, 5, 34);
    this.panel(122, sy - 26, 116, 24, 5, '#c8a060', '#6a4a20');
    this.text('POTATO MOUNTAIN', 180, sy - 14, { size: 9.5, color: '#4a2a10' });
    c.strokeStyle = '#7a5a3a';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(250, sy + 10);
    c.lineTo(268, sy - 28);
    c.stroke();
    this.panel(244, sy + 6, 14, 14, 3, '#9aa0ac', '#6a707c');
  }

  /* ---------- the things that move ---------- */

  drawStreet(ctx) {
    const r = this.car;
    if (r) this.drawCarSide(ctx, r.x, r.y, Math.sign(r.v), r, CAR_S, r.roll, true);
    this.drawStreetProps(ctx);
    for (const c of [...this.leaving, ...this.queue]) if (c.x > -200 && c.x < 560) this.drawLaneCar(ctx, c);
  }

  // the tall sign, the street lamps, a hydrant and the menu board, between the road and the drive-through
  drawStreetProps(ctx) {
    const night = this.phase === 'night';
    const base = LANE_TOP - 4;
    this.circle(50.5, base, 6, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = '#34343e';
    ctx.fillRect(48, -6, 5, base + 6);
    this.panel(6, -36, 90, 32, 7, '#2a1a12', '#ffb84a');
    carton(ctx, 22, -18, 0.9);
    this.text('FRY NIGHT', 60, -20, { size: 11, color: '#ffc860' });
    for (const x of LAMPS) {
      this.circle(x, base, 5, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = '#34343e';
      ctx.fillRect(x - 2, 0, 4, base);
      this.panel(x - 5, base - 5, 10, 6, 3, '#2a2a34');
      this.panel(x - 8, -6, 16, 8, 4, '#2a2a34');
      this.circle(x, 1, 4.5, night ? '#fff0c0' : '#e8e6d8');
    }
    this.circle(104, base, 7, 'rgba(0,0,0,0.2)');
    this.panel(97, base - 16, 14, 16, 4, '#d83a2e', '#9a2018');
    this.circle(104, base - 16, 7, '#e8483a', '#9a2018', 1.5);
    this.circle(104, base - 16, 2.5, '#9a2018');
    this.panel(93, base - 11, 22, 5, 2.5, '#c8302a');
    for (const lx of [306, 344]) {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(lx - 2, 26, 4, base - 26);
    }
    this.panel(294, -10, 62, 40, 5, '#8a5a2a', '#5a3a1a');
    this.panel(297, -7, 56, 34, 3, '#24302a');
    this.text('MENU', 325, 1, { size: 9, color: '#ffd27a' });
    const menu = ['fries', ...KINDS.filter((k) => this.own[k])];
    const k = menu[Math.floor(this.t / 2.5) % menu.length];
    this.text(`${MENU[k].icon} 🪙${Math.round(this.priceOf(k))}`, 325, 16, { size: 9.5, color: '#f0f0e0' });
  }

  // a car seen from the side. face -1 drives to the left. roll turns the wheels; shadowy draws a driver's outline.
  drawCarSide(ctx, x, y, face, car, s = 1, roll = 0, shadowy = false) {
    const K = CAR_KINDS[car.kind];
    const col = car.col;
    const poly = (pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face < 0 ? s : -s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 0, K.len + 6, 7, 0, 0, TAU);
    ctx.fill();
    // the cabin and its windows
    const rg = ctx.createLinearGradient(0, -96, 0, -46);
    rg.addColorStop(0, shade(col, 0.28));
    rg.addColorStop(1, shade(col, 0.02));
    ctx.fillStyle = rg;
    poly(K.cab);
    ctx.fill();
    for (const w of K.wins) {
      ctx.fillStyle = '#232a36';
      poly(w);
      ctx.fill();
    }
    if (shadowy) this.circle(K.head, -68, 10, '#0e0e14');
    ctx.save();
    for (const w of K.wins) {
      poly(w);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(190,220,255,0.16)';
      ctx.fillRect(-120, -100, 240, 60);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(w[0][0] + 10, -100);
      ctx.lineTo(w[0][0] + 20, -100);
      ctx.lineTo(w[0][0] - 4, -40);
      ctx.lineTo(w[0][0] - 14, -40);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // a pickup's open bed
    if (K.bed) {
      this.panel(14, -62, 76, 18, 4, shade(col, -0.05));
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(18, -62, 68, 3);
    }
    // the body
    const bg = ctx.createLinearGradient(0, -48, 0, -8);
    bg.addColorStop(0, shade(col, 0.18));
    bg.addColorStop(0.45, col);
    bg.addColorStop(1, shade(col, -0.34));
    ctx.fillStyle = bg;
    ctx.beginPath();
    roundRectPath(ctx, -K.len, -48, K.len * 2, 40, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-K.len + 12, -45, K.len * 2 - 24, 2);
    for (const wx of K.wheels) {
      ctx.fillStyle = '#16161c';
      ctx.beginPath();
      ctx.arc(wx, -12, 19, Math.PI, 0);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const dx of K.doors) {
      ctx.moveTo(dx, -46);
      ctx.lineTo(dx, -16);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    for (const hx of K.handles) ctx.fillRect(hx, -39, 9, 2.5);
    this.panel(K.mirror - 5, -56, 10, 8, 3, shade(col, -0.2));
    // bumpers and lights
    ctx.fillStyle = '#3a3a44';
    ctx.beginPath();
    roundRectPath(ctx, -K.len - 4, -20, 20, 10, 4);
    ctx.fill();
    ctx.beginPath();
    roundRectPath(ctx, K.len - 16, -20, 20, 10, 4);
    ctx.fill();
    this.panel(-K.len - 1, -39, 10, 9, 3, '#fff4c8');
    this.panel(K.len - 8, -41, 9, 11, 3, '#e8302a');
    // the wheels
    for (const wx of K.wheels) {
      this.circle(wx, -14, 14.5, '#1e1e24');
      this.circle(wx, -14, 8.5, '#b8bec8', '#7a808c', 1.5);
      ctx.strokeStyle = '#7a808c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = -roll + (k * TAU) / 5;
        ctx.moveTo(wx + Math.cos(a) * 2.5, -14 + Math.sin(a) * 2.5);
        ctx.lineTo(wx + Math.cos(a) * 7, -14 + Math.sin(a) * 7);
      }
      ctx.stroke();
      this.circle(wx, -14, 2.4, '#5a606c');
    }
    ctx.restore();
  }

  // a car in the drive-through, with its driver leaning out of the window
  drawLaneCar(ctx, c) {
    const K = CAR_KINDS[c.car.kind];
    ctx.save();
    if (c.gone) ctx.globalAlpha = clamp(c.t - 7, 0, 1);
    this.drawCarSide(ctx, c.x, LANE, -1, c.car, 1, c.roll);
    if (!c.empty) this.drawDriver(ctx, c, false);
    ctx.restore();
    if (!c.gone && Math.random() < 0.012) this.burstAt(c.x + K.len + 8, LANE - 14, { count: 1, colors: ['rgba(210,210,220,0.55)'], speed: 18, life: 0.7, size: 4 });
  }

  // the door hides everything below the window, so they look like they're sitting in the car
  drawDriver(ctx, c, dark) {
    const K = CAR_KINDS[c.car.kind];
    const hx = c.x + K.head;
    const win = K.wins[0];
    ctx.save();
    // they sit inside the car, seen through the driver's window
    ctx.beginPath();
    win.forEach(([px, py], i) => (i ? ctx.lineTo(c.x + px, LANE + py) : ctx.moveTo(c.x + px, LANE + py)));
    ctx.closePath();
    if (c.tell === 'neck') {
      // ...except a head on a neck that long, which pokes right out of the car
      const xs = win.map(([px]) => c.x + px);
      const topY = LANE + Math.min(...win.map(([, py]) => py));
      ctx.rect(Math.min(...xs), topY - 300, Math.max(...xs) - Math.min(...xs), 302);
    }
    ctx.clip();
    this.drawCustomer(ctx, c, hx, LANE - 67, 0.34, { dark });
    ctx.restore();
    if (!dark && c.atWin) this.drawHand(ctx, c, hx + c.look.side * 22, LANE - 47, 0.5);
  }

  // the order over the car at the window (and what drivers say as they leave), on top of the night
  drawOrders(ctx) {
    if (this.phase === 'night') {
      for (const c of [...this.queue, ...this.leaving]) {
        if (c.empty || c.x < -120 || c.x > 480) continue;
        ctx.save();
        const a = c.gone ? clamp(c.t - 7, 0, 1) : 1;
        // the shop's light falls on whoever is at the window (unless the power is out, or it flickers)
        if (c.atWin && this.power && !this.winFlicker()) {
          ctx.globalAlpha = a * 0.88;
          this.drawDriver(ctx, c, false);
        }
        ctx.globalAlpha = a;
        this.drawDriver(ctx, c, true);
        ctx.restore();
      }
    }
    for (const l of this.leaving) {
      if (l.mood) this.text(l.mood, l.x + CAR_KINDS[l.car.kind].head, 50, { size: 12, color: l.mood === 'Too slow!' || l.mood === 'Hey! Rude!' ? '#ff9a8a' : '#ffffff', alpha: clamp(l.t - 6, 0, 1), stroke: 'rgba(0,0,0,0.55)', lw: 3 });
    }
    const c = this.queue[0];
    if (!c || !c.atWin || this.shutT > 0) return;
    const by = 12 - (c.tell === 'neck' ? 25 : 0);
    const msg = c.say;
    const mix = Object.keys(c.want).length > 1 || !c.want.fries;
    const bw = Math.min(310, Math.max(130, msg.length * 6.8 + 28));
    const bh = mix ? 52 : 36;
    const fs = clamp((12 * (bw - 22)) / (msg.length * 6.8), 8.5, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    roundRectPath(ctx, 180 - bw / 2 + 2, by + 3, bw, bh, 13);
    ctx.fill();
    this.panel(180 - bw / 2, by, bw, bh, 13, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(172, by + bh - 1);
    ctx.lineTo(180, by + bh + 9);
    ctx.lineTo(188, by + bh - 1);
    ctx.fill();
    if (c.tell === 'backwards') {
      ctx.save();
      ctx.translate(180 + (Math.random() < 0.05 ? rand(-2, 2) : 0), by + 13);
      ctx.scale(-1, 1);
      this.text([...msg].reverse().join(''), 0, 0, { size: fs, color: '#1a1020' });
      ctx.restore();
    } else this.text(msg, 180, by + 13, { size: fs, color: '#1a1020' });
    if (mix) this.text(this.orderIcons(c), 180, by + 30, { size: 12, color: '#6a4a3a' });
    // how patient they are
    const k = clamp(c.pat / c.max, 0, 1);
    const bx = 180 - bw / 2 + 16;
    this.panel(bx, by + bh - 11, bw - 32, 5, 2.5, 'rgba(0,0,0,0.12)');
    this.panel(bx, by + bh - 11, (bw - 32) * k, 5, 2.5, k > 0.5 ? '#4ac86a' : k > 0.25 ? '#f0b020' : '#ff5a4a');
  }

  badge(x, y, txt) {
    const w = 8 + String(txt).length * 6;
    this.panel(x - w / 2, y - 7, w, 14, 7, 'rgba(30,20,14,0.8)');
    this.text(String(txt), x, y + 0.5, { size: 9.5, color: '#fff4e0' });
  }

  drawShop(ctx) {
    const night = this.phase === 'night';
    const on = this.power;
    // the till's screen
    const C = COUNTER;
    this.panel(C.x + C.w - 29, C.y, 21, 7, 2, on ? '#7af0a0' : '#1e2a22');
    // the warmer glows under its lamp and holds the bags of fries
    const W = WARMER;
    if (on) {
      const g = ctx.createLinearGradient(0, W.y + 4, 0, W.y + W.h - 9);
      g.addColorStop(0, 'rgba(255,170,80,0.75)');
      g.addColorStop(1, 'rgba(200,80,30,0.45)');
      this.panel(W.x + 4, W.y + 4, W.w - 8, W.h - 13, 3, g);
    }
    for (let i = Math.min(this.bags, 8) - 1; i >= 0; i--) carton(ctx, W.x + 12 + (i % 4) * 14, W.y + 13 + Math.floor(i / 4) * 7, 0.78);
    if (this.bags) this.badge(W.x + W.w - 6, W.y + W.h - 2, this.bags);
    // the emergency button
    const E = EMERG;
    const glowE = night ? 0.5 + Math.sin(this.t * 4) * 0.3 : 0;
    const bg = ctx.createRadialGradient(E.x - 3, E.y - 1, 1, E.x, E.y + 2, 10);
    bg.addColorStop(0, '#ff7a6a');
    bg.addColorStop(1, '#b81a1a');
    this.circle(E.x, E.y + 2, 9.5, bg, `rgba(255,140,120,${0.3 + glowE * 0.7})`, 2);
    this.circle(E.x - 3, E.y - 1, 2.6, 'rgba(255,255,255,0.5)');
    // potatoes waiting in the hopper, and peeled ones on the tray
    const P = PEELER;
    for (let i = 0; i < Math.min(this.raw, 8); i++) {
      const a = i * 2.4;
      const r = i ? 6 + (i % 3) * 2.5 : 0;
      spud(ctx, HOPPER.x + Math.cos(a) * r, HOPPER.y + Math.sin(a) * r * 0.8, 5.5, 4.2, a);
    }
    if (this.raw) this.badge(HOPPER.x, HOPPER.y + 26, this.raw);
    for (let i = 0; i < Math.min(this.peeled, 4); i++) spud(ctx, P.x + 45 + (i % 2) * 12, P.y + 56 + Math.floor(i / 2) * 9, 5, 3.8, i, '#f6dc86');
    if (this.peeled) this.badge(P.x + 51, P.y + 84, this.peeled);
    if (this.own.peeler) {
      this.panel(P.x + 40, P.y + 6, 26, 38, 4, '#4a5060', '#2a2e38');
      const a = this.peelT * 6;
      ctx.strokeStyle = '#d8e0ec';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        ctx.moveTo(P.x + 53, P.y + 26);
        ctx.lineTo(P.x + 53 + Math.cos(a + (i * TAU) / 3) * 9, P.y + 26 + Math.sin(a + (i * TAU) / 3) * 9);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
      this.circle(P.x + 53, P.y + 26, 2.5, '#9aa0ac');
      this.text('AUTO', P.x + 53, P.y + 11, { size: 7, color: '#7af0a0' });
    } else this.text('🔪', P.x + 53, P.y + 24, { size: 16 });
    // the fryer: hot oil, bubbles, the basket
    const F = FRYER;
    const f = this.fry;
    const og = ctx.createLinearGradient(0, F.y + 12, 0, F.y + 54);
    if (f.state === 'burnt') {
      og.addColorStop(0, '#4a3a22');
      og.addColorStop(1, '#2a1a10');
    } else {
      og.addColorStop(0, on ? '#ffd060' : '#8a7038');
      og.addColorStop(1, on ? '#d88a20' : '#5a4a2a');
    }
    this.panel(F.x + 12, F.y + 12, F.w - 24, 42, 4, og);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(F.x + 15, F.y + 15, F.w - 30, 2);
    if (f.state === 'cook' && on) {
      for (let i = 0; i < 7; i++) {
        const ph = (this.t * 1.7 + i * 0.37) % 1;
        this.circle(F.x + 18 + ((i * 11) % 34), F.y + 50 - ph * 34, 1.5 + ph * 2.2, `rgba(255,255,230,${0.75 * (1 - ph)})`);
      }
    }
    if (f.n && f.state !== 'empty') {
      ctx.strokeStyle = '#3a3a44';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(F.x + 15, F.y + 17, F.w - 30, 32);
      const col = f.state === 'burnt' ? '#2a1a10' : f.state === 'ready' ? '#ffcc3a' : '#f8e8a8';
      for (let i = 0; i < Math.min(f.n * 2, 12); i++) {
        ctx.fillStyle = col;
        ctx.save();
        ctx.translate(F.x + 20 + (i % 6) * 6, F.y + 26 + Math.floor(i / 6) * 13);
        ctx.rotate((i % 3) * 0.2 - 0.2);
        ctx.fillRect(-1.5, -6, 3, 12);
        ctx.restore();
      }
      ctx.fillStyle = '#3a3a44';
      ctx.fillRect(F.x + F.w / 2 - 2, F.y + 2, 4, 15);
    }
    if (f.state === 'cook') {
      const k = f.t / this.cookTime();
      this.panel(F.x + 8, F.y + 58, F.w - 16, 7, 3.5, 'rgba(0,0,0,0.45)');
      this.panel(F.x + 9, F.y + 59, (F.w - 18) * k, 5, 2.5, '#ffb84a');
    } else if (f.state === 'ready') {
      const k = f.t / 10;
      this.panel(F.x + 8, F.y + 58, F.w - 16, 7, 3.5, 'rgba(0,0,0,0.45)');
      this.panel(F.x + 9, F.y + 59, (F.w - 18) * (1 - k), 5, 2.5, k > 0.6 ? '#ff5a4a' : '#7ae08a');
      this.text('READY!', F.x + F.w / 2, F.y - 8, { size: 10, color: '#2a9a50', alpha: 0.6 + Math.sin(this.t * 8) * 0.4 });
    } else if (f.state === 'burnt') {
      for (let i = 0; i < 4; i++) {
        const ph = (this.t * 0.8 + i / 4) % 1;
        this.circle(F.x + 34 + Math.sin(ph * 6 + i) * 9, F.y + 14 - ph * 46, 6 + ph * 9, `rgba(70,70,70,${0.5 * (1 - ph)})`);
      }
    }
    if (f.state === 'cook' && on) {
      for (let i = 0; i < 2; i++) {
        const ph = (this.t * 0.6 + i / 2) % 1;
        this.circle(F.x + 26 + i * 18 + Math.sin(ph * 5) * 4, F.y + 8 - ph * 30, 5 + ph * 6, `rgba(255,255,255,${0.22 * (1 - ph)})`);
      }
    }
    if (this.own.cooker) this.text('AUTO', F.x + F.w / 2, F.y + 80, { size: 8, color: '#2a8a4a' });
    else this.text(`${this.fryCap()} max`, F.x + F.w / 2, F.y + 80, { size: 8, color: 'rgba(40,40,50,0.6)' });
    if (f.state !== 'ready') this.text('FRYER', F.x + F.w / 2, F.y - 7, { size: 8, color: 'rgba(90,50,30,0.6)' });
    // the hatch's lock, or the key that opens it
    const H = HATCH;
    if (this.hatchOpen) this.drawOpenHatch(ctx);
    else {
      this.text(this.hasKey ? '🗝️' : '🔒', H.x + H.w / 2, H.y + H.h / 2, { size: 13 });
      if (this.hasKey) this.circle(H.x + H.w / 2, H.y + H.h / 2, 26 + Math.sin(this.t * 4) * 3, null, 'rgba(255,216,74,0.7)', 2);
    }
    this.drawStations(ctx);
    // the shutter
    if (this.shutT > 0) {
      ctx.fillStyle = '#8a8f9a';
      ctx.fillRect(138, FRONT - 1, 84, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 142; x < 220; x += 8) ctx.fillRect(x, FRONT, 2, 14);
    }
  }

  // the soda fountain, the onion ring fryer and the milkshake mixer (or the empty spot waiting for each)
  drawStations(ctx) {
    const on = this.power;
    const steel = (x, y, w, h, r = 6) => {
      ctx.fillStyle = 'rgba(50,30,15,0.2)';
      ctx.beginPath();
      roundRectPath(ctx, x + 3, y + 4, w, h, r);
      ctx.fill();
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#d6dbe3');
      g.addColorStop(1, '#8e95a2');
      this.panel(x, y, w, h, r, g, '#6a707c');
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + r, y + 1.5, w - r * 2, 1.5);
    };
    const bar = (B, y, k, col) => {
      this.panel(B.x + 5, B.y + y, B.w - 10, 6, 3, 'rgba(0,0,0,0.45)');
      this.panel(B.x + 6, B.y + y + 1, (B.w - 12) * clamp(k, 0, 1), 4, 2, col);
    };
    for (const k of KINDS) {
      const S = STATIONS[k];
      const B = S.box;
      const s = this.st[k];
      const lab = { size: 8, color: 'rgba(90,50,30,0.6)' };
      if (!this.own[k]) {
        // an empty spot on the floor, marked out for the machine
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(120,90,60,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        roundRectPath(ctx, B.x + 2, B.y + 2, B.w - 4, B.h - 4, 6);
        ctx.stroke();
        ctx.restore();
        this.text(MENU[k].icon, B.x + B.w / 2, B.y + B.h / 2 - 7, { size: 15, alpha: 0.35 });
        this.text(`🪙${S.cost}`, B.x + B.w / 2, B.y + B.h / 2 + 11, { size: 8, color: 'rgba(90,50,30,0.55)' });
        continue;
      }
      const cook = s.state === 'cook';
      const k01 = s.t / S.time;
      if (k === 'soda') {
        steel(B.x, B.y, B.w, B.h, 6);
        // the fountain's face: three flavours, each with its own nozzle
        this.panel(B.x + 5, B.y + 5, B.w - 10, 20, 3, '#2a2a34');
        ['#e8302a', '#f0a020', '#3ab84a'].forEach((col, i) => {
          const nx = B.x + 11 + i * 10;
          this.panel(nx - 4, B.y + 8, 8, 9, 2, col);
          ctx.fillStyle = '#5a5f6a';
          ctx.fillRect(nx - 1.5, B.y + 25, 3, 5);
        });
        // the drip tray and a cup under the middle nozzle
        this.panel(B.x + 4, B.y + 42, B.w - 8, 5, 2, '#5a5f6a');
        const cx = B.x + 21;
        if (cook) {
          ctx.fillStyle = on ? 'rgba(120,40,20,0.85)' : 'rgba(80,40,20,0.5)';
          ctx.fillRect(cx - 1, B.y + 30, 2, 6);
          this.text('🥤', cx, B.y + 37, { size: 13 });
          bar(B, 50, k01, '#5ac8ff');
        }
        this.text('SODA', B.x + B.w / 2, B.y - 7, lab);
      } else if (k === 'rings') {
        steel(B.x, B.y, B.w, B.h, 6);
        const og = ctx.createLinearGradient(0, B.y + 6, 0, B.y + 32);
        if (s.state === 'burnt') {
          og.addColorStop(0, '#4a3a22');
          og.addColorStop(1, '#2a1a10');
        } else {
          og.addColorStop(0, on ? '#ffd060' : '#8a7038');
          og.addColorStop(1, on ? '#d88a20' : '#5a4a2a');
        }
        this.panel(B.x + 7, B.y + 6, B.w - 14, 26, 4, og);
        if (cook && on) {
          for (let i = 0; i < 5; i++) {
            const ph = (this.t * 1.9 + i * 0.41) % 1;
            this.circle(B.x + 13 + ((i * 9) % 34), B.y + 29 - ph * 20, 1.2 + ph * 1.8, `rgba(255,255,230,${0.75 * (1 - ph)})`);
          }
        }
        if (s.state !== 'empty') {
          const col = s.state === 'burnt' ? '#2a1a10' : s.state === 'ready' ? '#d8902a' : '#f0d898';
          for (let i = 0; i < s.n; i++) {
            ctx.strokeStyle = col;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.ellipse(B.x + 19 + i * 11, B.y + 19 + (i % 2) * 3, 5.5, 4.2, 0, 0, TAU);
            ctx.stroke();
          }
        }
        if (cook) bar(B, 36, k01, '#ffb84a');
        else if (s.state === 'ready') {
          bar(B, 36, 1 - s.t / 10, s.t > 6 ? '#ff5a4a' : '#7ae08a');
          this.text('READY!', B.x + B.w / 2, B.y - 8, { size: 10, color: '#2a9a50', alpha: 0.6 + Math.sin(this.t * 8) * 0.4 });
        } else if (s.state === 'burnt') {
          for (let i = 0; i < 3; i++) {
            const ph = (this.t * 0.8 + i / 3) % 1;
            this.circle(B.x + 30 + Math.sin(ph * 6 + i) * 7, B.y + 8 - ph * 34, 5 + ph * 7, `rgba(70,70,70,${0.5 * (1 - ph)})`);
          }
        }
        if (s.state !== 'ready') this.text('RINGS', B.x + B.w / 2, B.y - 7, lab);
      } else {
        steel(B.x, B.y, B.w, B.h, 6);
        // the mixer: a spindle coming down into a tall steel cup that shakes while it blends
        this.panel(B.x + 6, B.y + 4, B.w - 12, 10, 3, '#4a5060');
        ctx.fillStyle = '#9aa0ac';
        ctx.fillRect(B.x + B.w / 2 - 1.5, B.y + 14, 3, 10);
        const jig = cook && on ? Math.sin(this.t * 60) * 1.2 : 0;
        const cg = ctx.createLinearGradient(B.x + 12, 0, B.x + B.w - 12, 0);
        cg.addColorStop(0, '#eef1f5');
        cg.addColorStop(0.5, '#b8bec8');
        cg.addColorStop(1, '#8e95a2');
        if (cook) this.panel(B.x + 12 + jig, B.y + 19, B.w - 24, 17, 4, cg, '#6a707c');
        this.panel(B.x + 6, B.y + 36, B.w - 12, 5, 2, '#5a5f6a');
        this.circle(B.x + 10, B.y + 9, 2.2, cook && on ? '#7af0a0' : '#2a3a2e');
        if (cook) bar(B, 42, k01, '#ff9ac0');
        this.text('SHAKES', B.x + B.w / 2, B.y - 7, lab);
      }
      // how many are made and waiting to be served
      if (this.stock[k]) this.badge(B.x + B.w / 2, B.y + B.h, `${MENU[k].icon}${this.stock[k]}`);
    }
  }

  drawLot(ctx) {
    this.panel(172, BACK + 14, 16, 6, 3, '#2a2a30');
    this.circle(180, BACK + 20, 4, this.phase === 'night' ? '#fff0c0' : '#d8d4c4');
    const P = POWER;
    const lamp = this.power ? '#7af0a0' : Math.sin(this.t * 12) > 0 ? '#ff4a3a' : '#5a1a14';
    this.circle(P.x + P.w / 2, P.y - 4, 4, lamp, 'rgba(0,0,0,0.4)', 1);
    if (!this.power && Math.random() < 0.15) this.burstAt(P.x + rand(4, 22), P.y + rand(4, 30), { count: 2, colors: ['#ffe070', '#ffffff'], speed: 90, life: 0.25, size: 2 });
    if (this.own.robots) {
      this.circle(DOCK.x, DOCK.y, 18, 'rgba(120,200,255,0.25)', 'rgba(120,200,255,0.6)', 2);
      this.circle(DOCK.x, DOCK.y, 11, null, 'rgba(120,200,255,0.4)', 1.5);
      this.text('🔌', DOCK.x, DOCK.y, { size: 11 });
    }
    const fy = MTN.y - 70;
    ctx.fillStyle = '#e0403a';
    ctx.beginPath();
    ctx.moveTo(MTN.x + 2, fy - 44);
    ctx.quadraticCurveTo(MTN.x + 16, fy - 40 + Math.sin(this.t * 5) * 3, MTN.x + 30 + Math.sin(this.t * 4) * 3, fy - 36);
    ctx.lineTo(MTN.x + 2, fy - 28);
    ctx.fill();
  }

  drawChef(ctx) {
    const p = this.p;
    this.drawPerson(ctx, p, CHEF, this.nearMountain() || this.digAnim > 0 ? this.digAnim : null);
    if (this.hasKey) this.text('🗝️', p.x - 17, p.y - 34, { size: 12 });
  }

  // a person in a white jacket and an apron. shovel is how far through a dig they are (null: no shovel).
  drawPerson(ctx, p, L, shovel = null) {
    const hop = p.moving ? Math.abs(Math.sin(p.bob)) * 3 : 0;
    const sw = p.moving ? Math.sin(p.bob) : 0;
    const x = p.x;
    const y = p.y - hop;
    const skin = L.skin;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    if (p.stun > 0) {
      ctx.translate(x, y);
      ctx.rotate(Math.sin(p.stun * 20) * 0.3);
      ctx.translate(-x, -y);
    }
    // legs and shoes
    for (const sx of [-1, 1]) {
      const lift = sx * sw * 3;
      ctx.fillStyle = '#2e2e3a';
      ctx.beginPath();
      roundRectPath(ctx, x + sx * 4.5 - 3.2, y - 2 - Math.max(0, -lift), 6.4, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#16161c';
      ctx.beginPath();
      ctx.ellipse(x + sx * 4.5, y + 10 - Math.max(0, -lift), 4.2, 2.6, 0, 0, TAU);
      ctx.fill();
    }
    // the white jacket and the apron
    const jg = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
    jg.addColorStop(0, '#ffffff');
    jg.addColorStop(1, '#cfd4dc');
    ctx.fillStyle = jg;
    ctx.beginPath();
    roundRectPath(ctx, x - 11.5, y - 25, 23, 25, 9);
    ctx.fill();
    ctx.fillStyle = L.apron;
    ctx.beginPath();
    roundRectPath(ctx, x - 8, y - 14, 16, 15, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(x - 4, y - 8, 8, 5);
    for (const sx of [-3, 3]) for (const yy of [-21, -17]) this.circle(x + sx, y + yy, 1, '#9aa0ac');
    ctx.fillStyle = L.apron;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 25);
    ctx.lineTo(x, y - 20);
    ctx.lineTo(x + 6, y - 25);
    ctx.fill();
    // arms: swinging, or up holding the potatoes
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      const hx = p.carry ? x + sx * 9 : x + sx * 13 + Math.sin(sx * sw * 0.6) * 3;
      const hy = p.carry ? y - 44 : y - 8 + sx * sw * 2;
      ctx.strokeStyle = '#e8ebf0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + sx * 10, y - 21);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      this.circle(hx, hy, 3, skin);
    }
    ctx.lineCap = 'butt';
    // the head
    const hg = ctx.createRadialGradient(x - 3, y - 33, 1, x, y - 30, 10);
    hg.addColorStop(0, shade(skin, 0.12));
    hg.addColorStop(1, shade(skin, -0.14));
    this.circle(x, y - 30, 9, hg);
    ctx.fillStyle = L.hair;
    ctx.beginPath();
    ctx.arc(x, y - 31, 9.2, Math.PI * 0.95, Math.PI * 1.25);
    ctx.lineTo(x - 7, y - 33);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 31, 9.2, Math.PI * 1.75, Math.PI * 2.05);
    ctx.lineTo(x + 7, y - 33);
    ctx.fill();
    const lk = p.face * 1.2;
    for (const sx of [-3.2, 3.2]) {
      this.circle(x + sx + lk, y - 30, 1.4, '#2a1a10');
      this.circle(x + sx + lk + 0.5, y - 30.6, 0.5, '#ffffff');
    }
    for (const sx of [-5.5, 5.5]) this.circle(x + sx, y - 27, 1.8, 'rgba(255,120,120,0.3)');
    ctx.strokeStyle = '#a0484e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x + lk, y - 27.5, 2.2, 0.3, Math.PI - 0.3);
    ctx.stroke();
    // the hat
    if (L.hat === 'chef') {
      this.panel(x - 8.5, y - 42, 17, 6, 2, '#f2f4f8', '#d0d4dc');
      for (const [hx, hy, hr] of [[-5.5, -45, 5.5], [5.5, -45, 5.5], [0, -48, 6.8]]) {
        const tg = ctx.createRadialGradient(x + hx - 2, y + hy - 2, 1, x + hx, y + hy, hr);
        tg.addColorStop(0, '#ffffff');
        tg.addColorStop(1, '#dde1e8');
        this.circle(x + hx, y + hy, hr, tg);
      }
    } else if (L.hat === 'cap') {
      ctx.fillStyle = L.hatCol;
      ctx.beginPath();
      ctx.arc(x, y - 33, 9.6, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = shade(L.hatCol, -0.2);
      ctx.beginPath();
      roundRectPath(ctx, x + (p.face > 0 ? -2 : -14), y - 35, 16, 4, 2);
      ctx.fill();
      this.circle(x, y - 42.5, 1.6, shade(L.hatCol, -0.25));
    } else if (L.hat === 'beanie') {
      ctx.fillStyle = L.hatCol;
      ctx.beginPath();
      ctx.arc(x, y - 32, 9.8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = shade(L.hatCol, -0.18);
      ctx.fillRect(x - 9.8, y - 34, 19.6, 3.5);
      this.circle(x, y - 43, 3.2, '#ffffff');
    }
    ctx.restore();
    // a shovel at the mountain, swinging when they dig
    if (shovel !== null) {
      const sw2 = shovel > 0 ? Math.sin((shovel / 0.3) * Math.PI) : 0;
      const ang = p.face * (0.5 + sw2 * 0.9);
      const hx = x + p.face * 12;
      const hy = y - 14;
      const ex = hx + Math.sin(ang) * 26;
      const ey = hy + Math.cos(ang) * 26;
      ctx.strokeStyle = '#7a5a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(-ang);
      this.panel(-5, -2, 10, 12, 3, '#b0b8c4', '#6a707c');
      ctx.restore();
    }
    // what they're carrying
    const n = p.carry;
    for (let i = 0; i < Math.min(n, 8); i++) spud(ctx, x + (i % 2 ? 5 : -5), y - 60 - Math.floor(i / 2) * 7, 7, 5, i * 0.7);
    if (n > 8) this.text(`×${n}`, x + 17, y - 72, { size: 11, color: '#ffe8b0', stroke: 'rgba(0,0,0,0.5)', lw: 3 });
  }

  // name tags and chat over your crew, like other players (on top of the dark, so you can always find them)
  drawCrewTags(ctx, top, bot) {
    for (const h of this.crew) {
      if (h.y < top - 40 || h.y > bot + 90) continue;
      const ty = h.y - (h.carry ? 74 + Math.floor((Math.min(h.carry, 8) - 1) / 2) * 7 : 63);
      this.text('', 0, 0, { size: 9.5 });
      const w = ctx.measureText(h.name).width + 20;
      const tx = clamp(h.x, w / 2 + 2, 358 - w / 2);
      this.panel(tx - w / 2, ty - 8, w, 15, 7.5, 'rgba(20,14,24,0.6)');
      this.circle(tx - w / 2 + 7, ty - 0.5, 3, h.look.apron);
      this.text(h.name, tx + 4, ty, { size: 9.5, color: '#ffffff' });
      if (h.say) {
        const a = Math.min(1, h.say.t * 3);
        this.text('', 0, 0, { size: 10 });
        const bw = ctx.measureText(h.say.txt).width + 18;
        const bx = clamp(h.x - bw / 2, 4, 356 - bw);
        ctx.globalAlpha = a;
        this.panel(bx, ty - 32, bw, 20, 9, '#ffffff');
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(h.x - 5, ty - 13);
        ctx.lineTo(h.x, ty - 8);
        ctx.lineTo(h.x + 5, ty - 13);
        ctx.fill();
        this.text(h.say.txt, bx + bw / 2, ty - 22, { size: 10, color: '#1a1020' });
        ctx.globalAlpha = 1;
      }
    }
  }

  drawRobot(ctx, r) {
    const hop = r.stuck ? 0 : Math.abs(Math.sin(r.bob)) * 1.5;
    const x = r.x;
    const y = r.y - hop;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 10, 12, 4, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    if (r.stuck) {
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.t * 30) * 0.06);
      ctx.translate(-x, -y);
    }
    // tracks
    this.panel(x - 13, y + 1, 26, 9, 4, '#2a2a32');
    ctx.fillStyle = '#4a4a54';
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 11 + i * 5 + ((this.t * (r.stuck ? 0 : 20)) % 5), y + 3, 2, 5);
    // body
    const g = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
    g.addColorStop(0, '#f0f3f7');
    g.addColorStop(1, '#a4aebe');
    this.panel(x - 12, y - 20, 24, 22, 7, g, '#7a8496');
    // face screen and eyes
    this.panel(x - 8, y - 16, 16, 10, 3, '#14202c');
    const blink = !r.stuck && (this.t + (r.wink ??= rand(0, 3))) % 3.2 < 0.14;
    const eye = r.stuck ? '#ff5a3a' : '#5ae0ff';
    if (!blink) for (const sx of [-3.5, 3.5]) this.panel(x + sx - 1.5 + r.face, y - 13, 3, 4, 1, eye);
    // antenna
    ctx.strokeStyle = '#7a8496';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 20);
    ctx.lineTo(x, y - 27);
    ctx.stroke();
    this.circle(x, y - 28, 2.3, r.stuck ? (Math.sin(this.t * 10) > 0 ? '#ff4a3a' : '#6a1a14') : Math.sin(this.t * 3 + r.bob) > 0 ? '#7af0a0' : '#2a6a40');
    // little arms holding what it carries
    ctx.strokeStyle = '#8a94a6';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const up = r.carry ? -26 : -6;
    ctx.moveTo(x - 12, y - 10);
    ctx.lineTo(x - 14, y + up * 0.5 - 4);
    ctx.moveTo(x + 12, y - 10);
    ctx.lineTo(x + 14, y + up * 0.5 - 4);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
    for (let i = 0; i < r.carry; i++) spud(ctx, x - 6 + i * 6, y - 34 - (i % 2) * 3, 4.5, 3.4, i);
    if (r.st === 'dig' && !r.stuck && Math.random() < 0.12) this.burstAt(r.x, r.y + 10, { count: 2, colors: ['#b8864a'], speed: 60, life: 0.3, size: 2.5 });
    if (r.stuck) {
      for (let i = 0; i < 2; i++) {
        const ph = (this.t * 0.9 + i / 2) % 1;
        this.circle(x + 4 + Math.sin(ph * 6) * 3, y - 24 - ph * 22, 3 + ph * 5, `rgba(90,90,90,${0.45 * (1 - ph)})`);
      }
      this.text('⚠️', x, y - 46, { size: 14, alpha: 0.6 + Math.sin(this.t * 8) * 0.4 });
    }
  }

  // the rat that eats your potatoes
  drawRat(ctx, m) {
    const chew = Math.sin(m.bob) * 1.5;
    const x = m.x;
    const y = m.y;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 7, 14, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#e8a0a8';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 11, y + 2);
    ctx.quadraticCurveTo(x + 24, y + 8 + Math.sin(this.t * 4) * 3, x + 28, y - 4);
    ctx.stroke();
    ctx.lineCap = 'butt';
    const g = ctx.createRadialGradient(x + 1, y - 4, 1, x + 2, y, 14);
    g.addColorStop(0, '#9a9aa4');
    g.addColorStop(1, '#5a5a66');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x + 3, y, 12, 8, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(x - 8, y - 2 + chew * 0.3);
    ctx.fillStyle = '#7a7a86';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 5.5, -0.2, 0, TAU);
    ctx.fill();
    this.circle(2, -5, 3, '#7a7a86');
    this.circle(2, -5, 1.8, '#e8a0a8');
    this.circle(-6, 0.5 + chew * 0.3, 1.6, '#e88a9a');
    this.circle(-2, -1.5, 1.2, '#100810');
    this.circle(-1.6, -1.9, 0.4, '#ffffff');
    ctx.strokeStyle = 'rgba(40,40,40,0.6)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (const d of [-2, 0, 2]) {
      ctx.moveTo(-5, 1);
      ctx.lineTo(-11, 1 + d);
    }
    ctx.stroke();
    ctx.restore();
    spud(ctx, x - 16, y + 3, 4.5, 3.4, 0.5);
    this.text('nom', x + 16, y - 16, { size: 9, color: '#ffffff', alpha: 0.5 + Math.sin(this.t * 10) * 0.5, stroke: 'rgba(0,0,0,0.5)', lw: 2 });
  }

  drawShadow(ctx, s) {
    const a = s.a;
    ctx.save();
    ctx.globalAlpha = a * 0.92;
    ctx.fillStyle = '#05030a';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 18, 14, 26, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const w = Math.sin(this.t * 3 + i) * 4;
      ctx.beginPath();
      ctx.ellipse(s.x - 12 + i * 6 + w, s.y + 6, 4, 9, 0, 0, TAU);
      ctx.fill();
    }
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 8;
    for (const sx of [-5, 5]) {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.ellipse(s.x + sx, s.y - 28, 3, 1.6, sx * 0.08, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawUI(ctx) {
    const { W } = this;
    const p = this.p;
    const c = this.queue[0];
    const atCounter = this.atCounter();
    // things you need to know about when they're off screen
    const chips = [];
    const unsure = c && c.atWin && this.shutT <= 0 && !atCounter && c.call === 'unsure' && this.crew.find((h) => h.job && h.job.kind === 'counter');
    if (unsure) chips.push({ txt: `🤔 ${unsure.name} isn’t sure about a driver ⬆`, col: 'rgba(160,30,30,0.85)' });
    else if (c && c.atWin && this.shutT <= 0 && !atCounter && (this.below || this.camY > 60)) chips.push({ txt: '🚗 A car is at the window ⬆', col: this.phase === 'night' ? 'rgba(160,30,30,0.85)' : 'rgba(30,20,10,0.75)' });
    if (!this.power) {
      const gen = this.below && this.genNight !== this.n;
      chips.push({ txt: gen ? '⚡ Power out! Start the generator ⚙️' : this.below ? '⚡ Power out! Fix the box out back' : '⚡ Power out! Fix the box out back ⬇', col: 'rgba(160,110,10,0.9)' });
    }
    if (this.muncher && (this.below || Math.abs(this.muncher.y - p.y) > 300)) chips.push({ txt: '🐀 Something’s eating your potatoes!', col: 'rgba(160,30,30,0.85)' });
    // (stacked up from just above the big button, so they never cover the counter or the window)
    let cy = 512;
    if (this.state === 'play' && !this.peel && !this.wires && !this.dial) {
      for (const ch of chips) {
        this.panel(40, cy, 280, 28, 14, ch.col);
        this.text(ch.txt, 180, cy + 14, { size: 12 });
        cy -= 34;
      }
    }
    if (this.banner && this.state === 'play') {
      const b = this.banner;
      const a = Math.min(1, b.t * 2);
      ctx.globalAlpha = a;
      this.panel(30, 236, 300, 64, 16, 'rgba(20,10,20,0.82)');
      ctx.globalAlpha = 1;
      this.text(b.title, 180, 256, { size: 20, alpha: a });
      this.text(b.sub, 180, 280, { size: 12, color: '#ffe8b0', alpha: a });
    }
    if (this.state === 'play' && !this.peel && !this.wires && !this.dial) this.stick.draw(this, 'rgba(255,240,220,0.55)');
    if (this.state === 'play' && p.carry && !this.peel) {
      this.panel(W - 92, 612, 82, 24, 12, 'rgba(30,20,10,0.75)');
      this.text(`🥔 ${p.carry}/${this.cap()}`, W - 51, 624, { size: 12, color: '#ffe8b0' });
    }
  }

  drawTop(ctx) {
    if (this.peel) this.drawPeel(ctx);
    if (this.wires) this.drawWires(ctx);
    if (this.dial) this.drawDial(ctx);
    for (const f of this.floats) if (f.scr) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.5)', lw: 3 });
    if (this.lunge) this.drawLunge(ctx);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(200,20,20,${this.flash * 0.35})`;
      ctx.fillRect(-this.ex, -this.ey, this.W + this.ex * 2, this.H + this.ey * 2);
    }
  }

  drawPeel(ctx) {
    const pe = this.peel;
    const { x, y, w, h } = PEEL;
    ctx.fillStyle = 'rgba(10,6,4,0.55)';
    ctx.fillRect(-this.ex, -this.ey, this.W + this.ex * 2, this.H + this.ey * 2);
    this.panel(x, y, w, h, 20, '#3a2a1e', '#c8843a');
    this.text('Peel off every spot!', 180, y + 24, { size: 15 });
    this.panel(x + w - 46, y + 10, 34, 28, 10, 'rgba(255,255,255,0.15)');
    this.text('✕', x + w - 29, y + 24, { size: 15 });
    this.circle(180, 316, 108, 'rgba(255,255,255,0.06)');
    const pop = pe.done > 0 ? 1 + (0.45 - pe.done) * 0.3 : 1;
    ctx.save();
    ctx.translate(180, 312);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#f8e08a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 92, 64, -0.1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#d8b050';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-30, -26, 30, 12, -0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
    for (const s of pe.spots) {
      if (s.gone) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = '#8a5a2a';
      ctx.beginPath();
      ctx.ellipse(0, 0, s.r, s.r * 0.75, 0, 0, TAU);
      ctx.fill();
      this.circle(-s.r * 0.3, -2, 2.2, '#5a3618');
      this.circle(s.r * 0.35, 2, 1.8, '#5a3618');
      ctx.restore();
    }
    for (const b of pe.bits) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.t * 2);
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot + b.t * 8);
      ctx.fillStyle = '#8a5a2a';
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
    const left = pe.spots.filter((s) => !s.gone).length;
    this.text(pe.done > 0 ? 'Peeled!' : `${left} spot${left === 1 ? '' : 's'} left · swipe across them`, 180, y + h - 66, { size: 13, color: pe.done > 0 ? '#9af0b0' : '#ffe8b0' });
    this.text(`Hopper: ${this.raw} 🥔   Peeled: ${this.peeled}`, 180, y + h - 40, { size: 12, color: 'rgba(255,255,255,0.7)' });
  }

  drawWires(ctx) {
    const wz = this.wires;
    const { x, y, w, h } = PUZ;
    ctx.fillStyle = 'rgba(4,2,10,0.6)';
    ctx.fillRect(-this.ex, -this.ey, this.W + this.ex * 2, this.H + this.ey * 2);
    this.panel(x, y, w, h, 20, '#2a2e38', '#d8a020');
    this.text('Fix the power box', 180, y + 26, { size: 15 });
    this.text('Tap a wire, then its colour on the right', 180, y + 50, { size: 11, color: 'rgba(255,255,255,0.65)' });
    this.panel(x + w - 46, y + 10, 34, 28, 10, 'rgba(255,255,255,0.15)');
    this.text('✕', x + w - 29, y + 24, { size: 15 });
    const lx = x + 44;
    const rx = x + w - 44;
    const ty = (i) => y + 86 + i * 56;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const j = wz.conn[i];
      if (j >= 0) {
        ctx.strokeStyle = WIRES[wz.left[i]];
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(lx, ty(i));
        ctx.bezierCurveTo(180, ty(i), 180, ty(j), rx, ty(j));
        ctx.stroke();
      }
    }
    if (wz.sel >= 0) {
      const a = wz.at;
      ctx.strokeStyle = WIRES[wz.left[wz.sel]];
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(lx, ty(wz.sel));
      ctx.lineTo(a ? a.x : lx + 40, a ? a.y : ty(wz.sel));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'butt';
    for (let i = 0; i < 4; i++) {
      const on = wz.sel === i;
      this.panel(x + 10, ty(i) - 14, 40, 28, 6, '#1a1c22');
      this.circle(lx, ty(i), on ? 15 : 12, WIRES[wz.left[i]], on ? '#ffffff' : 'rgba(0,0,0,0.4)', on ? 3 : 2);
      this.panel(x + w - 50, ty(i) - 14, 40, 28, 6, '#1a1c22');
      this.circle(rx, ty(i), 12, WIRES[wz.right[i]], wz.conn.includes(i) ? '#ffffff' : 'rgba(0,0,0,0.4)', 2);
    }
  }

  /* ---------- the basement, drawn ---------- */

  // the kitchen hatch once it's open: the lid up, and a ladder going down into the dark
  drawOpenHatch(ctx) {
    const H = HATCH;
    ctx.fillStyle = '#0c0806';
    ctx.fillRect(H.x + 2, H.y + 2, H.w - 4, H.h - 4);
    if (this.power) {
      const g = ctx.createRadialGradient(H.x + H.w / 2, H.y + H.h * 0.7, 2, H.x + H.w / 2, H.y + H.h * 0.7, 26);
      g.addColorStop(0, 'rgba(255,190,110,0.35)');
      g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(H.x + 2, H.y + 2, H.w - 4, H.h - 4);
    }
    for (let k = 0; k < 4; k++) {
      ctx.globalAlpha = 1 - k * 0.22;
      ctx.fillStyle = '#9a6a3a';
      ctx.fillRect(H.x + 13, H.y + 5 + k * 7, H.w - 26, 2.2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(H.x + 11, H.y + 2, 3, H.h - 6);
    ctx.fillRect(H.x + H.w - 14, H.y + 2, 3, H.h - 6);
    const dark = ctx.createLinearGradient(0, H.y, 0, H.y + H.h);
    dark.addColorStop(0, 'rgba(12,8,6,0)');
    dark.addColorStop(1, 'rgba(12,8,6,0.8)');
    ctx.fillStyle = dark;
    ctx.fillRect(H.x + 2, H.y + 2, H.w - 4, H.h - 4);
    // the lid, swung up against its hinges
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(H.x + 2, H.y - 4, H.w - 4, 6);
    ctx.fillStyle = '#8a5e38';
    ctx.beginPath();
    ctx.moveTo(H.x, H.y + 1);
    ctx.lineTo(H.x + H.w, H.y + 1);
    ctx.lineTo(H.x + H.w - 4, H.y - 13);
    ctx.lineTo(H.x + 4, H.y - 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let k = 1; k < 3; k++) ctx.fillRect(H.x + 3, H.y + 1 - k * 4.7, H.w - 6, 1);
    ctx.fillStyle = '#4a4a52';
    ctx.fillRect(H.x + 7, H.y - 2, 4, 4);
    ctx.fillRect(H.x + H.w - 11, H.y - 2, 4, 4);
  }

  paintBasement() {
    const R = clamp((this.view.s || 1) * (this.view.dpr || 2), 1.5, 2.5);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(BB.w * R);
    cv.height = Math.ceil(BB.h * R);
    const c = cv.getContext('2d');
    c.scale(R, R);
    c.translate(-BB.x, -BB.y);
    const keep = this.ctx;
    this.ctx = c;
    try {
      this.paintCellar(c, seeded(20261228));
    } finally {
      this.ctx = keep;
    }
    return cv;
  }

  paintCellar(c, rnd) {
    const X0 = BB.x;
    const X1 = BB.x + BB.w;
    const Y1 = BB.y + BB.h;
    // the stone floor
    c.fillStyle = '#2a211b';
    c.fillRect(X0, 90, BB.w, Y1 - 90);
    for (let row = 0, y = 96; y < 600; row++, y += 30) {
      for (let x = X0 + (row % 2 ? -22 : 0); x < X1; x += 44) {
        const v = rnd();
        c.fillStyle = v < 0.33 ? '#4a3d33' : v < 0.66 ? '#52443a' : '#45392f';
        c.beginPath();
        roundRectPath(c, x + 1.5, y + 1.5, 41, 27, 5);
        c.fill();
        c.fillStyle = 'rgba(255,240,220,0.05)';
        c.fillRect(x + 5, y + 3.5, 33, 2);
        if (rnd() < 0.2) {
          c.strokeStyle = 'rgba(20,14,10,0.45)';
          c.lineWidth = 0.8;
          c.beginPath();
          const cx = x + 8 + rnd() * 26;
          c.moveTo(cx, y + 4);
          c.lineTo(cx + rnd() * 8 - 4, y + 12);
          c.lineTo(cx + rnd() * 10 - 5, y + 24);
          c.stroke();
        }
      }
    }
    // the back wall, brick
    c.fillStyle = '#2a1a12';
    c.fillRect(X0, BB.y, BB.w, 196);
    for (let row = 0, y = BB.y; y < 96; row++, y += 13) {
      for (let x = X0 + (row % 2 ? -13 : 0); x < X1; x += 26) {
        const v = rnd();
        c.fillStyle = v < 0.3 ? '#5e3c2c' : v < 0.6 ? '#684432' : v < 0.85 ? '#56382a' : '#704a36';
        c.fillRect(x + 1, y + 1, 24, 11);
      }
    }
    const fade = c.createLinearGradient(0, 84, 0, 126);
    fade.addColorStop(0, 'rgba(0,0,0,0.55)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = fade;
    c.fillRect(X0, 84, BB.w, 42);
    c.fillStyle = '#3a2a20';
    c.fillRect(X0, 92, BB.w, 4);
    // the side walls and the near wall
    const wall = (x, y, w, h) => {
      c.fillStyle = '#1e1612';
      c.fillRect(x, y, w, h);
    };
    wall(X0, 92, 14 - X0, Y1 - 92);
    wall(346, 92, X1 - 346, Y1 - 92);
    wall(X0, 566, BB.w, Y1 - 566);
    c.fillStyle = '#3e3026';
    c.fillRect(12, 96, 4, 472);
    c.fillRect(344, 96, 4, 472);
    c.fillRect(12, 564, 336, 4);
    for (const [x0, x1] of [[16, 40], [344, 320]]) {
      const g = c.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(Math.min(x0, x1), 96, 24, 468);
    }
    // the tunnel, dug into the left wall, half boarded up
    const T = B_TUN;
    c.fillStyle = '#3a2a1a';
    c.beginPath();
    c.ellipse(T.x + T.w + 8, T.y + T.h - 6, 22, 9, 0.2, 0, TAU);
    c.fill();
    c.fillStyle = '#5a4a3a';
    c.beginPath();
    c.moveTo(T.x - 4, T.y + T.h + 4);
    c.lineTo(T.x - 4, T.y + 20);
    c.quadraticCurveTo(T.x - 4, T.y - 4, T.x + T.w / 2, T.y - 4);
    c.quadraticCurveTo(T.x + T.w + 4, T.y - 4, T.x + T.w + 4, T.y + 20);
    c.lineTo(T.x + T.w + 4, T.y + T.h + 4);
    c.closePath();
    c.fill();
    const hole = c.createLinearGradient(T.x + T.w, 0, T.x, 0);
    hole.addColorStop(0, '#1a120c');
    hole.addColorStop(1, '#050302');
    c.fillStyle = hole;
    c.beginPath();
    c.moveTo(T.x, T.y + T.h);
    c.lineTo(T.x, T.y + 22);
    c.quadraticCurveTo(T.x, T.y + 2, T.x + T.w / 2, T.y + 2);
    c.quadraticCurveTo(T.x + T.w, T.y + 2, T.x + T.w, T.y + 22);
    c.lineTo(T.x + T.w, T.y + T.h);
    c.closePath();
    c.fill();
    for (const [y, a, l] of [[T.y + 26, -0.25, 52], [T.y + 62, 0.3, 40]]) {
      c.save();
      c.translate(T.x + T.w / 2, y);
      c.rotate(a);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(-l / 2 + 2, -2, l, 9);
      c.fillStyle = '#7a5432';
      c.fillRect(-l / 2, -5, l, 9);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(-l / 2, 0, l, 1);
      this.circle(-l / 2 + 4, -0.5, 1.3, '#3a3a40');
      c.restore();
    }
    // shelves on the back wall: jars, cans, rope and an old lantern
    const shelf = (x0, x1) => {
      c.fillStyle = '#4a3020';
      c.fillRect(x0, 16, 4, 76);
      c.fillRect(x1 - 4, 16, 4, 76);
      for (const y of [44, 72]) {
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(x0, y + 4, x1 - x0, 4);
        c.fillStyle = '#8a6040';
        c.fillRect(x0, y, x1 - x0, 5);
      }
    };
    shelf(20, 100);
    shelf(214, 342);
    const jar = (x, y, col) => {
      c.fillStyle = col;
      c.beginPath();
      roundRectPath(c, x - 5, y - 15, 10, 15, 3);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.fillRect(x - 3, y - 12, 2, 8);
      c.fillStyle = '#8a8a90';
      c.fillRect(x - 5.5, y - 17, 11, 3);
    };
    [[30, 44, '#c88a3a'], [44, 44, '#8ab04a'], [58, 44, '#c85a4a'], [86, 44, '#d8b04a'], [34, 72, '#a8603a'], [62, 72, '#6a9a5a'], [76, 72, '#c88a3a']].forEach(([x, y, col]) => jar(x, y, col));
    const can = (x, y, col) => {
      c.fillStyle = col;
      c.fillRect(x - 7, y - 14, 14, 14);
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.fillRect(x - 7, y - 14, 14, 2);
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(x - 7, y - 6, 14, 3);
    };
    can(228, 44, '#5a7ab0');
    can(246, 44, '#b05a4a');
    can(312, 72, '#7a8a5a');
    can(328, 72, '#5a7ab0');
    for (let k = 0; k < 3; k++) this.circle(282, 62 - k * 1.5, 9 - k * 2.2, null, '#a8885a', 2.2);
    this.panel(306, 28, 14, 16, 3, '#3a3a40');
    this.circle(313, 36, 4, '#c8b890');
    c.fillStyle = '#3a3a40';
    c.fillRect(309, 24, 8, 4);
    // the ladder up to the kitchen
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(170, BB.y, 30, 230);
    for (let y = BB.y + 8; y < 126; y += 14) {
      c.fillStyle = '#9a6a3a';
      c.fillRect(166, y, 28, 4);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(166, y + 3, 28, 1);
    }
    c.fillStyle = '#8a5a30';
    c.fillRect(163, BB.y, 5, 228);
    c.fillRect(192, BB.y, 5, 228);
    c.fillStyle = 'rgba(255,230,190,0.15)';
    c.fillRect(163, BB.y, 1.5, 228);
    c.fillRect(192, BB.y, 1.5, 228);
    // the cold store: two big wooden bins
    for (const y of [B_BINS.y, B_BINS.y + 82]) {
      const x = B_BINS.x;
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(x + 4, y + 6, 66, 74);
      this.panel(x, y, 66, 74, 4, '#7a5432', '#3a2614');
      c.fillStyle = '#2a1c12';
      c.fillRect(x + 5, y + 5, 56, 64);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let k = 1; k < 3; k++) c.fillRect(x, y + k * 24.5, 5, 1.2);
    }
    this.panel(B_BINS.x + 10, B_BINS.y - 13, 46, 12, 3, '#3a2a1e');
    this.text('COLD STORE', B_BINS.x + 33, B_BINS.y - 7, { size: 6.5, color: '#e8dcc0' });
    // an old barrel
    const Bx = B_BARREL.x + 17;
    const By = B_BARREL.y + 17;
    this.circle(Bx + 3, By + 5, 18, 'rgba(0,0,0,0.3)');
    this.circle(Bx, By, 17, '#7a5432', '#3a2614', 2);
    this.circle(Bx, By, 13, null, '#5a5a62', 2.5);
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 1;
    c.beginPath();
    for (const k of [-6, 0, 6]) {
      c.moveTo(Bx + k, By - 11);
      c.lineTo(Bx + k, By + 11);
    }
    c.stroke();
    // cobwebs in the far corners
    c.strokeStyle = 'rgba(230,230,235,0.22)';
    c.lineWidth = 0.7;
    for (const [x, d] of [[16, 1], [344, -1]]) {
      c.beginPath();
      for (let k = 0; k <= 4; k++) {
        const a = (k / 4) * (Math.PI / 2);
        c.moveTo(x, 96);
        c.lineTo(x + Math.cos(a) * 34 * d, 96 + Math.sin(a) * 34);
      }
      for (const r of [10, 19, 28]) {
        for (let k = 0; k < 4; k++) {
          const a0 = (k / 4) * (Math.PI / 2);
          const a1 = ((k + 1) / 4) * (Math.PI / 2);
          c.moveTo(x + Math.cos(a0) * r * d, 96 + Math.sin(a0) * r);
          c.quadraticCurveTo(x + Math.cos((a0 + a1) / 2) * r * 0.8 * d, 96 + Math.sin((a0 + a1) / 2) * r * 0.8, x + Math.cos(a1) * r * d, 96 + Math.sin(a1) * r);
        }
      }
      c.stroke();
    }
  }

  drawBasement(ctx) {
    if (!this.bbg) this.bbg = this.paintBasement();
    this.fillScreen('#120d0a');
    ctx.drawImage(this.bbg, BB.x, BB.y, BB.w, BB.h);
    // the potatoes left in the bins
    const n = Math.min(this.cold, 60);
    for (let i = 0; i < n; i++) {
      const j = i % 30;
      const h = Math.sin(i * 12.9898) * 43758.5453;
      const r = h - Math.floor(h);
      const x = B_BINS.x + 11 + (j % 5) * 11 + (r - 0.5) * 3;
      const y = B_BINS.y + (i < 30 ? 0 : 82) + 10 + Math.floor(j / 5) * 10 + (r - 0.5) * 2;
      spud(ctx, x, y, 6.2, 4.6, r * 3 - 1.5, r < 0.33 ? '#c48c52' : r < 0.66 ? '#b8804a' : '#d09a5c');
    }
    this.drawSafe(ctx);
    this.drawGen(ctx);
    this.drawNotes(ctx);
    const b = this.bp;
    b.carry = this.p.carry;
    this.drawPerson(ctx, b, CHEF, null);
    this.drawCellarLight(ctx);
    for (const f of this.floats) if (f.under) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.5)', lw: 3 });
  }

  drawSafe(ctx) {
    const S = B_SAFE;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(S.x + 4, S.y + 8, S.w, S.h);
    this.panel(S.x, S.y, S.w, S.h, 6, '#3e4c48', '#182220');
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(S.x + 4, S.y + 3, S.w - 8, 8);
    if (this.safeOpen) {
      this.panel(S.x + 6, S.y + 14, S.w - 12, S.h - 20, 3, '#121816');
      ctx.fillStyle = '#2a3430';
      ctx.fillRect(S.x + 7, S.y + 32, S.w - 14, 2);
      this.panel(S.x - 13, S.y + 12, 14, S.h - 16, 3, '#4a5a56', '#182220');
      this.circle(S.x - 6, S.y + 34, 3.5, '#c8ccc4');
    } else {
      this.panel(S.x + 6, S.y + 14, S.w - 12, S.h - 20, 3, '#465652', '#24302c');
      this.circle(S.x + 24, S.y + 40, 11, '#c8ccc4', '#2a3430', 2);
      ctx.strokeStyle = '#4a524e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        ctx.moveTo(S.x + 24 + Math.cos(a) * 8, S.y + 40 + Math.sin(a) * 8);
        ctx.lineTo(S.x + 24 + Math.cos(a) * 10.5, S.y + 40 + Math.sin(a) * 10.5);
      }
      ctx.stroke();
      this.circle(S.x + 24, S.y + 40, 4, '#6a726e');
      ctx.strokeStyle = '#c8ccc4';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(S.x + 45, S.y + 31);
      ctx.lineTo(S.x + 45, S.y + 49);
      ctx.stroke();
      ctx.lineCap = 'butt';
      this.circle(S.x + 45, S.y + 40, 3, '#8a928e');
    }
  }

  drawGen(ctx) {
    const G = B_GEN;
    const run = this.genRun > 0 || (this.genNight === this.n && this.phase === 'night' && this.power);
    const j = run ? Math.sin(this.t * 70) * 0.8 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(G.x + 4, G.y + 14, G.w, G.h - 8);
    ctx.save();
    ctx.translate(j, 0);
    this.panel(G.x, G.y + 8, G.w, G.h - 8, 6, '#3a3a40', '#1a1a1e');
    this.panel(G.x + 8, G.y + 20, 34, 32, 5, '#8a8e96', '#3a3c42');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let k = 0; k < 4; k++) ctx.fillRect(G.x + 12, G.y + 25 + k * 6.5, 26, 2);
    this.panel(G.x + 34, G.y + 1, 34, 22, 8, '#d0442c', '#6a1a10');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(G.x + 40, G.y + 5, 18, 3);
    this.circle(G.x + 60, G.y + 12, 3.5, '#e8e8e8', '#6a6a70', 1);
    ctx.fillStyle = '#2a2a2e';
    ctx.fillRect(G.x + G.w - 11, G.y + 24, 7, 24);
    // the pull cord and its handle
    const out = this.pullT > 0 ? 10 * (this.pullT / 0.35) : 0;
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(G.x + 10, G.y + 36);
    ctx.lineTo(G.x - 6 - out, G.y + 41);
    ctx.stroke();
    this.panel(G.x - 13 - out, G.y + 34, 8, 15, 3, '#2a2a2e', '#111114');
    const blink = !this.power && this.genNight !== this.n && Math.sin(this.t * 6) > 0;
    this.circle(G.x + 52, G.y + 42, 3.5, run ? '#5af08a' : blink ? '#ff5a3a' : '#4a4a50');
    ctx.restore();
    if (run) {
      for (let k = 0; k < 3; k++) {
        const ph = (this.t * 0.9 + k / 3) % 1;
        this.circle(G.x + G.w - 7 + Math.sin(ph * 6) * 3, G.y + 22 - ph * 36, 4 + ph * 7, `rgba(200,200,205,${0.28 * (1 - ph)})`);
      }
    }
  }

  drawNotes(ctx) {
    B_NOTES.forEach((n, i) => {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-6, -7, 16, 19);
      ctx.fillStyle = this.notes[i] ? '#d8cca8' : '#f3e8cc';
      ctx.fillRect(-8, -9, 16, 19);
      ctx.strokeStyle = 'rgba(60,40,20,0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        ctx.moveTo(-5, -4 + k * 4);
        ctx.lineTo(k === 3 ? 1 : 5, -4 + k * 4);
      }
      ctx.stroke();
      if (n.wall) this.circle(0, -7.5, 1.8, '#d83a2a');
      ctx.restore();
      if (!this.notes[i]) this.circle(n.x, n.y, 15 + Math.sin(this.t * 3 + i) * 2, null, 'rgba(255,230,150,0.5)', 1.5);
    });
  }

  // the bulb when the power is on; only your own light when it's out. A little of the kitchen's light falls down the hatch.
  drawCellarLight(ctx) {
    const L = -this.ex - 4;
    const T = -this.ey - 4;
    const FW = this.W + this.ex * 2 + 8;
    const FH = this.H + this.ey * 2 + 8;
    const b = this.bp;
    let g;
    if (this.power) {
      g = ctx.createRadialGradient(B_BULB.x, B_BULB.y, 50, B_BULB.x, B_BULB.y, 440);
      g.addColorStop(0, 'rgba(10,6,4,0)');
      g.addColorStop(1, 'rgba(10,6,4,0.7)');
    } else {
      const r0 = this.own.torch ? 70 : 38;
      const r1 = this.own.torch ? 200 : 130;
      g = ctx.createRadialGradient(b.x, b.y, r0, b.x, b.y, r1);
      g.addColorStop(0, 'rgba(6,4,10,0)');
      g.addColorStop(1, 'rgba(6,4,10,0.93)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(L, T, FW, FH);
    const glow = (x, y, r, col) => {
      const gg = ctx.createRadialGradient(x, y, 2, x, y, r);
      gg.addColorStop(0, col);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(180, 10, 90, this.power ? 'rgba(255,210,150,0.2)' : 'rgba(140,150,210,0.1)');
    if (this.power) glow(B_BULB.x, B_BULB.y, 170, 'rgba(255,200,120,0.2)');
    const G = B_GEN;
    const run = this.genRun > 0 || (this.genNight === this.n && this.phase === 'night' && this.power);
    if (run) glow(G.x + 52, G.y + 42, 22, 'rgba(90,240,140,0.35)');
    else if (!this.power && this.genNight !== this.n) glow(G.x + 52, G.y + 42, 26, 'rgba(255,90,60,0.4)');
    ctx.restore();
    // the bulb itself
    if (this.power) {
      this.circle(B_BULB.x, B_BULB.y, 11, 'rgba(255,230,170,0.25)');
      this.circle(B_BULB.x, B_BULB.y, 6, '#fff4d0', '#c8a060', 1.5);
    } else this.circle(B_BULB.x, B_BULB.y, 6, '#4a4640', '#2a2620', 1.5);
  }

  drawDial(ctx) {
    const dl = this.dial;
    const { x, y, w, h } = SAFEP;
    ctx.fillStyle = 'rgba(4,2,10,0.6)';
    ctx.fillRect(-this.ex, -this.ey, this.W + this.ex * 2, this.H + this.ey * 2);
    this.panel(x, y, w, h, 20, '#2c3634', '#8a9a90');
    this.text('The old safe', 180, y + 26, { size: 15 });
    this.text('Set the three numbers, then pull the handle', 180, y + 50, { size: 11, color: 'rgba(255,255,255,0.65)' });
    this.text(`From the notes: ${this.codeText()}`, 180, y + 72, { size: 12, color: '#ffe8b0' });
    this.panel(x + w - 46, y + 10, 34, 28, 10, 'rgba(255,255,255,0.15)');
    this.text('✕', x + w - 29, y + 24, { size: 15 });
    const tri = (cx, cy, up) => {
      const k = up ? -1 : 1;
      ctx.fillStyle = '#e8f0e0';
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 6 * k);
      ctx.lineTo(cx + 11, cy - 6 * k);
      ctx.lineTo(cx, cy + 8 * k);
      ctx.closePath();
      ctx.fill();
    };
    const sx = dl.bad > 0 ? Math.sin(this.t * 60) * 3 * Math.min(1, dl.bad) : 0;
    for (let i = 0; i < 3; i++) {
      const cx = 100 + i * 80;
      this.panel(cx - 30, 238, 60, 44, 12, 'rgba(255,255,255,0.1)');
      tri(cx, 260, true);
      this.panel(cx - 30, 288, 60, 52, 10, '#141a18', '#5a6a64');
      this.text(String(dl.d[i]), cx + sx, 315, { size: 30, color: dl.bad > 0 ? '#ff9a8a' : '#e8f0e0' });
      this.panel(cx - 30, 346, 60, 44, 12, 'rgba(255,255,255,0.1)');
      tri(cx, 368, false);
    }
    const bad = dl.bad > 0;
    this.panel(110, 410, 140, 46, 16, bad ? '#a83a2a' : '#c8a030');
    this.text(bad ? 'Not the right code' : 'Pull the handle', 180, 433, { size: 14, color: bad ? '#ffffff' : '#2a1a06' });
  }

  drawLunge(ctx) {
    const l = this.lunge;
    const f = 1 - l.t / 1.2;
    const grow = Math.min(1, f * 4.5);
    const s = 0.9 + grow * grow * 2.7;
    const { W, H, ex, ey } = this;
    ctx.save();
    ctx.globalAlpha = Math.min(1, l.t * 2.5);
    ctx.fillStyle = f < 0.06 ? '#ffffff' : '#120006';
    ctx.fillRect(-ex, -ey, W + ex * 2, H + ey * 2);
    const jx = (Math.random() - 0.5) * 14 * (1 - f * 0.5);
    const jy = (Math.random() - 0.5) * 10;
    if (l.c) {
      this.drawCustomer(ctx, l.c, 180 + jx, 300 + jy - grow * 40, s, { lunge: grow });
      // too many fingers: both hands reach out of the screen at you
      if (l.c.tell === 'fingers') for (const side of [-1, 1]) this.drawHand(ctx, l.c, 180 + side * (70 + grow * 60), 560 - grow * 70, 1.6 + grow * 1.4, Math.PI + side * 0.5);
    } else this.drawThing(ctx, 180 + jx, 300 + jy, s, grow);
    // static, and a red edge
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
      ctx.fillRect(-ex, Math.random() * (H + ey * 2) - ey, W + ex * 2, 1 + Math.random() * 3);
    }
    const v = ctx.createRadialGradient(180, 320, 110, 180, 320, 430);
    v.addColorStop(0, 'rgba(120,0,0,0)');
    v.addColorStop(1, 'rgba(120,0,0,0.78)');
    ctx.fillStyle = v;
    ctx.fillRect(-ex, -ey, W + ex * 2, H + ey * 2);
    ctx.restore();
  }

  // the thing from the dark behind the shop, up close
  drawThing(ctx, x, y, s, k) {
    const t = this.t;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#030106';
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * 0.3;
      const len = 96 + Math.sin(t * 6 + i * 1.7) * 14;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.1) * 40, Math.sin(a - 0.1) * 50);
      ctx.quadraticCurveTo(Math.cos(a) * len * 0.7 + Math.sin(t * 5 + i) * 12, Math.sin(a) * len * 0.7, Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + 0.12) * 40, Math.sin(a + 0.12) * 50);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 10, 60, 80, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#f4f4ff';
      ctx.beginPath();
      ctx.ellipse(sx * 22, -16, 11, 4 + k * 5, sx * 0.35, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    for (const sx of [-1, 1]) this.circle(sx * 22, -16, 2.2, '#000000');
    const mh = 10 + k * 26;
    ctx.fillStyle = '#2a0008';
    ctx.beginPath();
    ctx.ellipse(0, 34, 32, mh, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f4f0e0';
    for (let i = -4; i <= 4; i++) {
      const tx = i * 7;
      const top = 34 - mh * Math.sqrt(Math.max(0, 1 - (tx / 32) ** 2));
      const bot = 34 + mh * Math.sqrt(Math.max(0, 1 - (tx / 32) ** 2));
      ctx.beginPath();
      ctx.moveTo(tx - 3, top);
      ctx.lineTo(tx, top + 8 + k * 4);
      ctx.lineTo(tx + 3, top);
      ctx.moveTo(tx - 3, bot);
      ctx.lineTo(tx, bot - 8 - k * 4);
      ctx.lineTo(tx + 3, bot);
      ctx.fill();
    }
    ctx.restore();
  }

  // a customer from the shoulders up. o.lunge (0 to 1) is the jump scare; o.dark draws only what shines in the dark.
  drawCustomer(ctx, c, cx, cy, s, o = {}) {
    const L = c.look;
    const tell = c.tell;
    const t = this.t;
    const k = o.lunge || 0;
    const dark = !!o.dark;
    const ph = L.blink || 0;
    // how close a not-human is to climbing in: they go grey, stare harder and start to twitch
    const late = k || (tell ? clamp((c.winT / this.reach() - 0.6) / 0.4, 0, 1) : 0);
    const twitch = !k && late > 0 ? Math.sin(t * 47) * 2.6 * late : 0;
    const neck = tell === 'neck' ? 46 + Math.sin(t * 1.1) * 4 + k * 40 : 0;
    const sway = tell === 'neck' ? Math.sin(t * 1.3) * 7 : 0;
    const tilt = tell === 'neck' ? Math.sin(t * 1.3 + 0.6) * 0.14 : Math.sin(t * 0.5 + ph) * 0.03 + late * Math.sin(t * 9) * 0.04;
    const breathe = Math.sin(t * (1.8 + late * 5) + ph) * 1.6;
    const skin = L.skin;
    const hx = sway + twitch;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (!dark) {
      // shoulders, collar and neck
      const by = 62 + breathe;
      const g = ctx.createLinearGradient(0, by, 0, by + 140);
      g.addColorStop(0, shade(L.shirt, 0.1));
      g.addColorStop(1, shade(L.shirt, -0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      roundRectPath(ctx, -88, by, 176, 150, 52);
      ctx.fill();
      ctx.fillStyle = shade(L.shirt, -0.3);
      ctx.beginPath();
      ctx.moveTo(-24, by + 1);
      ctx.lineTo(0, by + 28);
      ctx.lineTo(24, by + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-16, by);
      ctx.lineTo(0, by + 20);
      ctx.lineTo(16, by);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-15, by + 4);
      ctx.lineTo(-12 + hx, 26 - neck);
      ctx.lineTo(12 + hx, 26 - neck);
      ctx.lineTo(15, by + 4);
      ctx.closePath();
      ctx.fill();
      if (tell === 'neck') {
        // the creases of a neck that's far too long
        ctx.strokeStyle = 'rgba(90,30,20,0.3)';
        ctx.lineWidth = 1.6;
        for (let i = 1; i <= 6; i++) {
          const yy = 26 - neck + (i * (by - 22 + neck)) / 7;
          const xx = lerp(hx, 0, i / 7);
          ctx.beginPath();
          ctx.moveTo(xx - 10, yy);
          ctx.quadraticCurveTo(xx, yy + 3.5, xx + 10, yy);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(60,20,10,0.2)';
      ctx.beginPath();
      ctx.ellipse(hx, 40 - neck, 14, 8, 0, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(hx, -neck);
    ctx.rotate(tilt);
    if (!dark) this.drawHead(ctx, L, late, tell);
    ctx.save();
    if (tell === 'upside') ctx.scale(1, -1); // the face is upside down; the hair isn't
    this.drawFace(ctx, c, dark, late, k);
    ctx.restore();
    if (tell === 'eyes3') this.drawThirdEye(ctx, dark, k);
    ctx.restore();
    ctx.restore();
  }

  drawHead(ctx, L, late, tell) {
    const skin = L.skin;
    const hair = L.hair;
    if (L.style === 3) {
      ctx.fillStyle = shade(hair, -0.15);
      ctx.beginPath();
      roundRectPath(ctx, -50, -36, 100, 104, 36);
      ctx.fill();
    }
    for (const sx of [-1, 1]) {
      ctx.fillStyle = shade(skin, -0.05);
      ctx.beginPath();
      ctx.ellipse(sx * 41, 3, 7.5, 10.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(110,40,30,0.22)';
      ctx.beginPath();
      ctx.ellipse(sx * 41.5, 3, 3.6, 6.5, 0, 0, TAU);
      ctx.fill();
    }
    const hg = ctx.createRadialGradient(-14, -18, 6, 0, 2, 54);
    hg.addColorStop(0, shade(skin, 0.14));
    hg.addColorStop(0.65, skin);
    hg.addColorStop(1, shade(skin, -0.26));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 41, 45, 0, 0, TAU);
    ctx.fill();
    if (late > 0) {
      ctx.fillStyle = `rgba(70,90,100,${late * 0.4})`;
      ctx.fill();
    }
    for (const sx of [-1, 1]) this.circle(sx * 23, 13, 7.5, `rgba(255,110,110,${0.2 * (1 - late)})`);
    // hair
    ctx.fillStyle = hair;
    ctx.beginPath();
    if (L.style === 1) {
      for (let a = Math.PI + 0.15; a < TAU - 0.1; a += 0.24) {
        ctx.moveTo(Math.cos(a) * 40 + 11, -6 + Math.sin(a) * 42);
        ctx.arc(Math.cos(a) * 40, -6 + Math.sin(a) * 42, 11, 0, TAU);
      }
    } else if (L.style === 0) {
      ctx.moveTo(-42, -6);
      ctx.bezierCurveTo(-47, -48, -10, -58, 10, -51);
      ctx.bezierCurveTo(36, -46, 47, -28, 42, -6);
      ctx.bezierCurveTo(36, -26, 22, -36, 4, -35);
      ctx.bezierCurveTo(-16, -34, -32, -24, -42, -6);
    } else {
      ctx.moveTo(-42, -6);
      ctx.bezierCurveTo(-44, -52, 44, -52, 42, -6);
      ctx.bezierCurveTo(30, -38, -30, -38, -42, -6);
    }
    if (L.style === 4) {
      ctx.globalAlpha = 0.6;
      ctx.fill();
      ctx.globalAlpha = 1;
    } else ctx.fill();
    if (L.style === 2) this.circle(0, -52, 14, hair);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-6, -10, 36, Math.PI * 1.25, Math.PI * 1.45);
    ctx.stroke();
    // hats (never on a face where they'd hide the sign)
    const hat = (tell === 'eyes3' || tell === 'upside') && L.hat !== 'bow' ? null : L.hat;
    const hc = L.hatCol;
    if (hat === 'cap') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.arc(0, -20, 43, Math.PI, 0);
      ctx.fill();
      this.panel(L.side > 0 ? -6 : -66, -27, 72, 10, 5, shade(hc, -0.25));
      this.circle(0, -62, 3, shade(hc, -0.3));
    } else if (hat === 'beanie') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.arc(0, -17, 43, Math.PI, 0);
      ctx.fill();
      this.panel(-46, -25, 92, 13, 6, shade(hc, -0.2));
      this.circle(0, -62, 8.5, '#ffffff');
    } else if (hat === 'bow') {
      ctx.fillStyle = hc;
      ctx.beginPath();
      ctx.moveTo(24, -38);
      ctx.lineTo(10, -48);
      ctx.lineTo(10, -28);
      ctx.closePath();
      ctx.moveTo(24, -38);
      ctx.lineTo(38, -48);
      ctx.lineTo(38, -28);
      ctx.closePath();
      ctx.fill();
      this.circle(24, -38, 4.5, shade(hc, -0.2));
    }
  }

  drawFace(ctx, c, dark, late, k) {
    const L = c.look;
    const tell = c.tell;
    const t = this.t;
    const ph = L.blink || 0;
    const impatient = !tell && c.pat < c.max * 0.3;
    // people blink and glance around; not-humans never blink, and never stop looking at you
    const blink = !tell && !k && (t + ph * 3) % 4.3 < 0.14;
    const lx = tell ? 0 : Math.sin(t * 0.6 + ph) * 2.2;
    const ly = tell ? 1.3 : 0.6;
    const eyeY = -2;
    const pulse = 0.75 + Math.sin(t * 5) * 0.25;
    if (!dark) {
      ctx.strokeStyle = shade(L.hair, -0.1);
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      const inner = impatient || k ? 4 : late * 3;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * 24, eyeY - 12);
        ctx.quadraticCurveTo(sx * 15, eyeY - 17, sx * 7, eyeY - 12 + inner);
        ctx.stroke();
      }
    }
    for (const ex of [-15, 15]) {
      if (dark) {
        // in the dark only a not-human's eyes catch the light (people's don't)
        if (blink) continue;
        ctx.save();
        if (tell === 'noeyes' || tell === 'redeyes') {
          ctx.shadowColor = tell === 'noeyes' ? '#ffffff' : '#ff2020';
          ctx.shadowBlur = 12;
          ctx.fillStyle = tell === 'noeyes' ? 'rgba(240,240,255,0.9)' : '#ff2a2a';
          ctx.beginPath();
          if (tell === 'noeyes') almond(ctx, ex, eyeY, 9, 6);
          else ctx.arc(ex, eyeY + ly, 4 * pulse + 1, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
        continue;
      }
      if (blink) {
        ctx.strokeStyle = shade(L.skin, -0.45);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - 9, eyeY);
        ctx.quadraticCurveTo(ex, eyeY + 4, ex + 9, eyeY);
        ctx.stroke();
        continue;
      }
      if (late > 0) {
        ctx.fillStyle = `rgba(50,15,45,${0.4 * late})`;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 9, 9, 4, 0, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 7.6, 8.4, 0, 0, TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.clip();
      const ix = ex + lx * 0.8;
      const iy = eyeY + ly + 0.8;
      if (k) {
        // the jump scare: black eyes with a pinprick of light
        ctx.fillStyle = '#060004';
        ctx.fillRect(ex - 11, eyeY - 9, 22, 18);
        this.circle(ex, eyeY + 0.5, 1.8, tell === 'redeyes' ? '#ff3030' : '#ffffff');
      } else if (tell === 'noeyes') {
        ctx.strokeStyle = 'rgba(190,150,150,0.55)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (const [a, b, d] of [[-8, -1, 3], [8, 1, -3], [-7, 3, 2]]) {
          ctx.moveTo(ex + a, eyeY + b);
          ctx.quadraticCurveTo(ex + a * 0.6, eyeY + b + d, ex + a * 0.3, eyeY + b);
        }
        ctx.stroke();
      } else {
        const red = tell === 'redeyes';
        if (red) {
          const rg = ctx.createRadialGradient(ix, iy, 0.5, ix, iy, 6);
          rg.addColorStop(0, '#fff0c0');
          rg.addColorStop(0.35, '#ff3a20');
          rg.addColorStop(1, '#8a0000');
          this.circle(ix, iy, 5.8, rg);
          ctx.fillStyle = '#120000';
          ctx.beginPath();
          ctx.ellipse(ix, iy, 1.2, 4.6, 0, 0, TAU);
          ctx.fill();
        } else {
          this.circle(ix, iy, 5.6, L.iris);
          this.circle(ix, iy, impatient ? 3.3 : 3 - late * 1.6, '#120c08');
        }
        this.circle(ix + 2, iy - 2.3, 1.9, 'rgba(255,255,255,0.95)');
        this.circle(ix - 1.9, iy + 2, 0.9, 'rgba(255,255,255,0.7)');
      }
      ctx.restore();
      ctx.strokeStyle = shade(L.skin, -0.55);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 7.6, 8.4, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      if (tell === 'redeyes' || tell === 'noeyes') {
        // the glow spills onto the cheeks
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createRadialGradient(ix, iy, 2, ix, iy, 18);
        gl.addColorStop(0, tell === 'redeyes' ? `rgba(255,40,20,${0.55 * pulse})` : 'rgba(200,220,255,0.3)');
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(ix - 18, iy - 18, 36, 36);
        ctx.restore();
      }
    }
    if (dark) {
      if (tell === 'smile') {
        // a grin floating in the dark
        ctx.save();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 6;
        this.drawTeeth(ctx, 0.8);
        ctx.restore();
      }
      return;
    }
    if (L.glasses) {
      for (const sx of [-15, 15]) {
        this.circle(sx, eyeY, 12, 'rgba(200,230,255,0.13)', '#2a2a2a', 2.6);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx - 6, eyeY - 5);
        ctx.lineTo(sx - 1, eyeY - 9);
        ctx.stroke();
      }
      ctx.strokeStyle = '#2a2a2a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-3, eyeY - 1);
      ctx.lineTo(3, eyeY - 1);
      ctx.stroke();
    }
    // a little button nose
    ctx.lineCap = 'round';
    ctx.fillStyle = shade(L.skin, -0.16);
    ctx.beginPath();
    ctx.ellipse(0, 10, 4.4, 3.2, 0, 0, TAU);
    ctx.fill();
    this.circle(-1.4, 9, 1.3, 'rgba(255,255,255,0.3)');
    // mouth
    if (k) {
      // the jaw drops open
      const mh = 8 + k * 24;
      const mg = ctx.createRadialGradient(0, 28, 2, 0, 28, 30);
      mg.addColorStop(0, '#000000');
      mg.addColorStop(1, '#4a0010');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(0, 26 + k * 8, 20 + k * 8, mh, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f4f0e0';
      for (let i = -3; i <= 3; i++) {
        const tx = i * 6;
        const w = Math.sqrt(Math.max(0, 1 - (tx / (20 + k * 8)) ** 2));
        const top = 26 + k * 8 - mh * w;
        const bot = 26 + k * 8 + mh * w;
        ctx.beginPath();
        ctx.moveTo(tx - 2.6, top);
        ctx.lineTo(tx, top + 6 + k * 4);
        ctx.lineTo(tx + 2.6, top);
        ctx.moveTo(tx - 2.6, bot);
        ctx.lineTo(tx, bot - 6 - k * 4);
        ctx.lineTo(tx + 2.6, bot);
        ctx.fill();
      }
      if (tell === 'smile') this.drawTeeth(ctx, 1.15);
    } else if (tell === 'smile') {
      // the smile goes from ear to ear, and it is full of teeth
      ctx.strokeStyle = 'rgba(90,30,20,0.3)';
      ctx.lineWidth = 1.8;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * 44, 2);
        ctx.quadraticCurveTo(sx * 47, -6, sx * 42, -12);
        ctx.stroke();
      }
      this.drawTeeth(ctx, 1);
    } else if (impatient) {
      ctx.strokeStyle = '#a0404a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-9, 25);
      ctx.quadraticCurveTo(0, 18, 9, 25);
      ctx.stroke();
    } else if ((ph * 7) % 1 < 0.6 && late < 0.2) {
      // a big open smile
      const lips = () => {
        ctx.beginPath();
        ctx.moveTo(-14, 17);
        ctx.quadraticCurveTo(0, 19.5, 14, 17);
        ctx.quadraticCurveTo(11, 29, 0, 29);
        ctx.quadraticCurveTo(-11, 29, -14, 17);
        ctx.closePath();
      };
      lips();
      ctx.fillStyle = '#8a2a3a';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-15, 15, 30, 6);
      ctx.beginPath();
      ctx.ellipse(0, 30, 7.5, 4.5, 0, 0, TAU);
      ctx.fillStyle = '#ff8a9a';
      ctx.fill();
      ctx.restore();
      lips();
      ctx.strokeStyle = '#6a1a2a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#a8484e';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-11, 18);
      ctx.quadraticCurveTo(0, 28, 11, 18);
      ctx.stroke();
      if (late > 0.2) {
        // a not-human's mouth starts to hang open
        ctx.fillStyle = '#2a0008';
        ctx.beginPath();
        ctx.ellipse(0, 23, 4 + late * 3, 1 + late * 4, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.lineCap = 'butt';
  }

  // the far-too-wide smile, with rows of teeth (w makes it wider)
  drawTeeth(ctx, w) {
    const W = 46 * w;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-W, 4);
    ctx.quadraticCurveTo(0, 26, W, 4);
    ctx.quadraticCurveTo(0, 58, -W, 4);
    ctx.closePath();
    const mg = ctx.createLinearGradient(0, 8, 0, 40);
    mg.addColorStop(0, '#3a0010');
    mg.addColorStop(1, '#120004');
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#d86a7a';
    ctx.fillRect(-W, 4, W * 2, 4);
    ctx.fillStyle = '#f2ecda';
    const n = 9;
    for (let i = -n; i <= n; i++) {
      const tx = (i / n) * W * 0.95;
      const u = tx / W;
      const top = 4 + 11 * (1 - u * u);
      const bot = 4 + 27 * (1 - u * u);
      const tw = 2.6 * w;
      ctx.beginPath();
      ctx.moveTo(tx - tw, top - 2);
      ctx.lineTo(tx, top + 7 * (1 - u * u * 0.5));
      ctx.lineTo(tx + tw, top - 2);
      ctx.moveTo(tx - tw, bot + 2);
      ctx.lineTo(tx, bot - 6 * (1 - u * u * 0.5));
      ctx.lineTo(tx + tw, bot + 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#6a1a22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-W, 4);
    ctx.quadraticCurveTo(0, 26, W, 4);
    ctx.quadraticCurveTo(0, 58, -W, 4);
    ctx.stroke();
  }

  // an eye in the middle of the forehead that slowly opens, closes and looks around
  drawThirdEye(ctx, dark, k) {
    const t = this.t;
    const y = -23;
    const open = k ? 1 : clamp(0.55 + Math.sin(t * 0.9) * 0.6, 0.1, 1);
    const px = Math.sin(t * 1.7) * 3;
    const py = Math.cos(t * 1.3) * 1;
    if (dark) {
      if (open < 0.3) return;
      ctx.save();
      ctx.shadowColor = '#e8ff60';
      ctx.shadowBlur = 10;
      this.circle(px, y + py, 2.2, '#e8ff60');
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(100,30,30,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, y, 11.5, 8, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,30,40,0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const [a, l] of [[0.3, 9], [2.6, 8], [3.6, 10], [5.9, 7], [1.6, 6]]) {
      ctx.moveTo(Math.cos(a) * 10, y + Math.sin(a) * 6.5);
      ctx.quadraticCurveTo(Math.cos(a + 0.3) * (10 + l * 0.6), y + Math.sin(a + 0.3) * (6.5 + l * 0.5), Math.cos(a) * (10 + l), y + Math.sin(a) * (6.5 + l * 0.7));
    }
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    almond(ctx, 0, y, 8.5, 5.6 * open);
    ctx.fillStyle = '#f6f0dc';
    ctx.fill();
    ctx.clip();
    const ig = ctx.createRadialGradient(px, y + py, 0.5, px, y + py, 4.5);
    ig.addColorStop(0, '#f8f080');
    ig.addColorStop(1, '#8a7a10');
    this.circle(px, y + py, 4.3, ig);
    ctx.fillStyle = '#100800';
    ctx.beginPath();
    ctx.ellipse(px, y + py, 0.9, 3.5, 0, 0, TAU);
    ctx.fill();
    this.circle(px + 1.4, y + py - 1.4, 1, 'rgba(255,255,255,0.9)');
    ctx.restore();
    ctx.strokeStyle = 'rgba(70,20,20,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8.5, y);
    ctx.quadraticCurveTo(0, y - 11.2 * open, 8.5, y);
    ctx.stroke();
  }

  // a hand resting on the sill with its fingers over the edge. People have four fingers and a thumb;
  // the extra-fingered ones have more, a little too long, and they drum them in a wave.
  drawHand(ctx, c, x, y, s = 1, rot = 0) {
    const odd = c.tell === 'fingers';
    const n = odd ? 6 : 4;
    const long = odd ? 1.25 : 1;
    const drum = odd || c.pat < c.max * 0.4;
    const skin = c.look.skin;
    const edge = shade(skin, -0.5);
    const gap = 7.8;
    const span = n * gap;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = edge;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, -7, span / 2 + 5, 10, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const fx = -span / 2 + gap / 2 + i * gap;
      const tap = drum ? Math.max(0, Math.sin(this.t * (odd ? 12 : 9) - i * 0.9)) * 3 : 0;
      const len = (12 + (i > 0 && i < n - 1 ? 2.5 : 0)) * long - tap;
      ctx.fillStyle = skin;
      ctx.beginPath();
      roundRectPath(ctx, fx - 3.2, -5, 6.4, len + 5, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,230,225,0.75)';
      ctx.beginPath();
      roundRectPath(ctx, fx - 2.2, len - 4.5, 4.4, 4, 2);
      ctx.fill();
      ctx.strokeStyle = edge;
    }
    const side = c.look.side > 0 ? -1 : 1;
    ctx.fillStyle = skin;
    ctx.save();
    ctx.translate(side * (span / 2 + 4), -6);
    ctx.rotate(side * -0.5);
    ctx.beginPath();
    roundRectPath(ctx, -3.6, -3, 7.2, 14, 3.6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
}
