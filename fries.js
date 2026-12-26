// fries.js — Fry Night
// You run a little fry shop for five days and five nights. Walk out the back door to the massive potato mountain behind
// the shop and dig potatoes, carry them to the peeler, peel off every spot, fry them, and serve customers at the front
// window. Coins buy a bucket, a sack and a wheelbarrow, an auto peeler, an auto cooker, a bigger fryer, potato robots
// and a fries shooter. But at night some customers aren't human: glowing eyes, a third eye, a smile far too wide.
// Look closely at the window and hit the red emergency button on them before they climb in. The power goes out and has
// to be fixed at the box out back, something eats your potatoes, and something waits in the dark behind the shop.
// Survive five nights, or find the key hidden in the potato mountain and escape through the basement hatch.
import { Game, TAU, clamp, lerp, rand, pick, dist, shuffle, roundRectPath, seeded } from './kit.js';
import { short, Stick, keyVec, slide, shopCard } from './sim.js';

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
const LAMPS = [40, 300];
const SACKS = { x: 12, y: 382, w: 30, h: 40 };
const SHELF = { x: 12, y: 214, w: 22, h: 56 };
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
  SHELF,
  PLANT,
  BIN,
  CRATES,
];
const QSPOTS = [[180, 118], [124, 112], [72, 108], [24, 112]];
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
const COST = { peeler: 250, cooker: 650, shooter: 1600, ketchup: 350, torch: 200 };
const SKIN = ['#f2c9a0', '#e0a878', '#c68a5a', '#9a6440', '#6e4428', '#f7d8c0'];
const HAIR = ['#2a1a10', '#6a3a1a', '#c8a050', '#d86a2a', '#9a9aa0', '#1a1a2a', '#e8e0d0'];
const SHIRTS = ['#5a8aff', '#ff7aa0', '#6ad0a0', '#ffb84a', '#a07aff', '#ff6a5a', '#e8e8f0', '#3a3a4a'];
const HATS = ['#e04a4a', '#4a7aff', '#ffb84a', '#6ad0a0', '#a07aff'];
const WORDS = ['One', 'Two', 'Three', 'Four'];
const WIRES = ['#ff4a4a', '#4a8aff', '#ffd84a', '#4ae07a'];
const PEEL = { x: 24, y: 150, w: 312, h: 330 };
const PUZ = { x: 30, y: 160, w: 300, h: 310 };
const WIN = { x: 30, y: 12, w: 300, h: 178 };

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
    this.own = { carry: 0, fryer: 0, peeler: false, cooker: false, robots: 0, shooter: false, ketchup: false, torch: false };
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
    this.peelT = 0;
    this.act = null;
    this.banner = null;
    this.fly = [];
    this.told = {};
    this.floats = [];
    this.hudT = 0;
    this.car = null;
    this.carT = 6;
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
        '<b>Drag anywhere</b> to walk. Go out the back door and dig potatoes from the <b>potato mountain</b>, then carry them to the <b>peeler</b>.',
        'Peel off every spot, fry them, and serve customers at the <b>window</b>. Spend coins at the shop board: an auto peeler, an auto cooker, robots and more.',
        'At night <b>some customers aren’t human</b>. Check the window and hit the red <b>emergency button</b> on them. Fix the power when it goes out, and don’t stay out back in the dark for long…',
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
      text: 'Hit the emergency button on anyone at the window with:',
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
    const extra = this.n >= 3 ? ' Some say a <b>key</b> is buried deep in the potato mountain…' : '';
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
    this.muncher = null;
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
    this.banner = { title: `Day ${this.n}`, sub: 'The sun’s up. Back to work!', t: 2.6 };
    this.state = 'play';
  }

  finish(kind) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.peel = null;
    this.wires = null;
    const won = kind !== 'lost';
    const nights = kind === 'survived' ? NIGHTS : this.n - 1;
    const rec = { nights, coins: this.earned, won, escaped: kind === 'escaped' };
    // (surviving all five nights beats escaping early; more nights beat fewer; then coins)
    const score = (r) => (r.won ? 1e9 : 0) + (r.nights ?? r.night ?? 0) * 1e7 + (r.coins || 0);
    const isBest = this.saveBest(rec, (o, nw) => score(nw) > score(o));
    if (won) {
      this.sfx.win();
      this.fx.burst(180, 260, { count: 60, colors: ['#ffd84a', '#ff9a4a', '#ffffff'], speed: 280, life: 1.2, size: 4 });
    } else this.sfx.lose();
    const titles = { survived: 'You made it through five nights', escaped: 'You escaped through the basement!', lost: 'The shop is closed for good' };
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
    const m = this.muncher;
    if (m && dist(q.x, q.y + this.camY, m.x, m.y) < 30) {
      this.shoo();
      return;
    }
    if (this.nearMountain() && this.p.carry < this.cap()) this.dig();
    this.stick.down(q);
  }

  move(q) {
    if (this.peel) this.peelMove(q);
    else if (this.wires) this.wires.at = q;
    else this.stick.move(q);
  }

  up(q) {
    this.stick.up();
    if (this.peel) this.peel.last = null;
    if (this.wires) this.wireUp(q);
  }

  key(e) {
    if (e.code === 'Space' && this.act && this.act.fn && !this.peel && !this.wires) this.act.fn();
    if (e.code === 'Escape') {
      this.peel = null;
      this.wires = null;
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
    if (this.peel || this.wires) {
      this.p.moving = false;
      this.stick.up();
    } else this.movePlayer(dt);
    this.updateQueue(dt);
    this.updateKitchen(dt);
    this.updateRobots(dt);
    this.updateShadow(dt);
    this.updateMuncher(dt);
    this.updateCar(dt);
    this.findAct();
    this.follow(dt);
    this.showButtons();
  }

  showButtons() {
    const play = this.state === 'play' && !this.peel && !this.wires;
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
    slide(p, nx, ny, 11, SOLIDS);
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
    if (!this.hasKey && this.n >= 3 && this.phase === 'night') {
      this.keyPity++;
      if (Math.random() < 0.03 || this.keyPity >= 45) {
        this.hasKey = true;
        this.sfx.unlock();
        this.env.haptic('success');
        this.float(p.x, p.y - 50, '🗝️ A KEY!', '#ffe070', 18);
        this.burstAt(p.x, p.y, { count: 30, colors: ['#ffd84a', '#ffffff'], speed: 200, life: 0.8, size: 3.5 });
        this.env.toast('There was a key inside a potato! It must open the basement hatch in the kitchen.');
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
      if (!c || !c.atWin) return set('No customer yet', null, 'rgba(60,40,30,0.85)');
      if (!this.power) return set('Power is out!', null, 'rgba(60,40,30,0.85)');
      if (this.bags < c.order) return set(`Need ${c.order} 🍟 · have ${this.bags}`, null, 'rgba(60,40,30,0.85)');
      return set(`🍟 Serve ${c.order}`, () => this.serve(), '#3aa860');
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
    if (dist(p.x, p.y, 282, 443) < 32) return set('🛒 Shop', () => this.openShop(), '#c8843a');
    if (dist(p.x, p.y, HATCH.x + HATCH.w / 2, HATCH.y + HATCH.h / 2) < 30) {
      if (this.hasKey) return set('🗝️ Unlock hatch', () => this.escape(), '#c8a030');
      return set('🔒 Locked hatch', () => this.env.toast('It’s locked tight. Maybe the key is buried somewhere…'), 'rgba(60,40,30,0.85)');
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
    const order = 1 + Math.floor(Math.random() * (this.n >= 3 ? 4 : 3));
    const max = 75 * (this.perks.patient ? 1.4 : 1);
    const w = WORDS[order - 1];
    const s = order > 1 ? 's' : '';
    let say = pick([`${w} bag${s} of fries, please!`, `Can I get ${w.toLowerCase()} bag${s}?`, `${w} bag${s} to go!`, `${w} bag${s}, thanks!`]);
    if (tell === 'backwards') say = [...say].reverse().join('');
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
        pants: pick(['#3a4256', '#2a2a34', '#5a4a3a', '#3a5a7a', '#6a6a74']),
      },
      order, tell, pat: max, max, say,
      x: -40, y: 104, bob: rand(0, TAU), atWin: false, arrived: false, winT: 0,
    };
  }

  updateQueue(dt) {
    const frozen = !this.power;
    if (!frozen) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = this.phase === 'day' ? rand(13, 19) : rand(15, 22);
        if (this.queue.length < 4) this.queue.push(this.newCustomer());
      }
    }
    this.queue.forEach((c, i) => {
      const [tx, ty] = QSPOTS[i];
      const d = dist(c.x, c.y, tx, ty);
      if (!frozen && d > 1) {
        const s = Math.min(d, 40 * dt); // customers stroll up slowly
        c.x += ((tx - c.x) / d) * s;
        c.y += ((ty - c.y) / d) * s;
        c.bob += dt * 10;
      }
      c.atWin = i === 0 && d < 2;
    });
    const c = this.queue[0];
    if (c && c.atWin && !frozen) {
      if (!c.arrived) {
        c.arrived = true;
        this.sfx.bubble();
        if (this.phase === 'night') this.sfx.drum('tom', { vol: 0.5 });
        this.tell('first', 'A customer is at the window! Stand at the counter to see their order.');
      }
      c.winT += dt;
      c.pat -= dt;
      if (this.shutT > 0) this.shutOn(c);
      else if (c.tell) {
        if (c.winT >= this.reach()) this.attack(c, 'Something climbed in through the window!');
      } else if (c.pat <= 0) {
        this.walkOff(c, 'Too slow!');
        this.sfx.bad();
      } else if (this.own.shooter && this.phase === 'day' && c.winT > 1.2 && this.bags >= c.order) this.serve(true);
    }
    for (const l of this.leaving) {
      l.x += (l.run ? 160 : 80) * dt;
      l.bob += dt * 10;
      l.t -= dt;
    }
    this.leaving = this.leaving.filter((l) => l.x < 420 && l.t > 0);
  }

  walkOff(c, mood, run = false) {
    const i = this.queue.indexOf(c);
    if (i >= 0) this.queue.splice(i, 1);
    const l = { ...c, mood, run, t: 8 };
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
    if (this.bags < c.order) {
      this.sfx.nope();
      return;
    }
    this.bags -= c.order;
    const tip = 1 + 0.5 * clamp(c.pat / c.max, 0, 1);
    this.gain(c.order * this.price() * tip, 180, 82);
    this.served++;
    this.sfx.coin(c.order >= 3);
    this.env.haptic('success');
    if (auto) this.fly.push({ x0: WARMER.x + 34, y0: WARMER.y + 10, x1: 180, y1: 100, t: 0 });
    this.walkOff(c, pick(['Thanks!', 'Yum!', 'Smells great!', 'Perfect!']));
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
      this.walkOff(c, '', true).gone = true;
    } else {
      this.gain(-5, 180, 82);
      this.walkOff(c, 'Hey! Rude!');
      this.sfx.bad();
      this.env.toast('That was a normal customer! Only use the emergency button on not-humans.');
    }
  }

  attack(c, msg) {
    const i = this.queue.indexOf(c);
    if (i >= 0) this.queue.splice(i, 1);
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
    if (!this.hasKey || this.state !== 'play') return;
    this.sfx.unlock();
    this.env.haptic('success');
    this.burstAt(HATCH.x + 23, HATCH.y + 17, { count: 40, colors: ['#ffd84a', '#ffffff', '#c8843a'], speed: 220, life: 1, size: 4 });
    this.finish('escaped');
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
      this.raw--;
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
        this.power = true;
        this.wires = null;
        this.sfx.powerup();
        this.env.haptic('success');
        this.float(POWER.x + 13, POWER.y - 10, 'Power on!', '#9af0b0', 15);
        this.burstAt(POWER.x + 13, POWER.y + 10, { count: 20, colors: ['#ffe070', '#ffffff'], speed: 160, life: 0.6, size: 3 });
      }
    } else {
      w.sel = -1;
      this.sfx.wrong();
      this.shake.add(3);
      this.env.haptic('error');
    }
  }

  /* ---------- night trouble ---------- */

  event(kind) {
    if (kind === 'power' && this.power) {
      this.power = false;
      this.sfx.buzzer();
      this.shake.add(3);
      this.env.toast('⚡ The power went out! Fix it at the power box out back.');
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

  fixRobot(r) {
    r.stuck = false;
    this.sfx.powerup();
    this.float(r.x, r.y - 26, 'Fixed!', '#9af0b0', 14);
  }

  updateCar(dt) {
    if (this.car) {
      this.car.x += this.car.v * dt;
      if (this.car.x < -120 || this.car.x > 480) this.car = null;
    } else {
      this.carT -= dt;
      if (this.carT <= 0) {
        this.carT = rand(7, 15);
        const left = Math.random() < 0.5;
        this.car = { x: left ? -100 : 460, v: left ? 190 : -190, y: left ? 38 : 16, col: pick(['#e0403a', '#4a8aff', '#ffd84a', '#e8e8f0', '#4ad08a']) };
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
    shopCard(this, {
      kicker: `🪙 ${short(c)}  ·  🥔 ${this.raw} raw · ${this.peeled} peeled · 🍟 ${this.bags}`,
      title: 'Shop board',
      text: 'Time stops while you shop.',
      sections: [
        { title: 'Carrying', items: [carry] },
        {
          title: 'Machines',
          items: [
            one('peeler', '⚙️', 'Auto peeler', 'Peels potatoes from the hopper by itself', u.peeler, COST.peeler),
            one('cooker', '♨️', 'Auto cooker', 'Loads the fryer and bags the fries by itself', u.cooker, COST.cooker),
            fryer,
            one('shooter', '🎯', 'Fries shooter', 'Serves daytime customers by itself', u.shooter, COST.shooter),
          ],
        },
        { title: 'Helpers', items: [robot] },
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
    } else if (id === 'robot' && u.robots < ROBOT_COST.length) {
      if (pay(ROBOT_COST[u.robots])) {
        u.robots++;
        this.addRobot();
      }
    } else if (COST[id] !== undefined && !u[id]) {
      if (pay(COST[id])) u[id] = true;
    }
    this.sync();
    this.renderShop();
  }

  /* ---------- drawing ---------- */

  resized() {
    this.bg = null; // repaint the background at the new sharpness
  }

  draw(ctx) {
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
    this.drawChef(ctx);
    this.drawSky(ctx, top, bot);
    if (night && bot > LOT) this.drawDark(ctx, LOT, BG.y + BG.h, 0.88);
    if (!this.power && top < BACK + 14) this.drawDark(ctx, FRONT, BACK + 14, 0.92);
    if (night) this.drawLights(ctx, top, bot);
    if (this.shadow) this.drawShadow(ctx, this.shadow);
    for (const f of this.fly) {
      const x = f.x0 + (f.x1 - f.x0) * f.t;
      const y = f.y0 + (f.y1 - f.y0) * f.t - Math.sin(f.t * Math.PI) * 40;
      if (f.spud) spud(ctx, x, y, 7, 5, f.t * 9);
      else carton(ctx, x, y, 1.3);
    }
    for (const f of this.floats) if (!f.scr) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.5)', lw: 3 });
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

  drawLights(ctx, top, bot) {
    const glow = (x, y, r, col) => {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const neon = this.power && Math.sin(this.t * 23) + Math.sin(this.t * 7.3) > -1.7;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (top < FRONT + 40) {
      for (const x of LAMPS) glow(x, 96, 96, 'rgba(255,200,130,0.3)');
      if (this.power) glow(180, 146, 120, 'rgba(255,180,100,0.32)');
      if (neon) glow(298, 134, 74, 'rgba(255,110,60,0.34)');
      const c = this.car;
      if (c) {
        const dir = Math.sign(c.v);
        const beam = ctx.createLinearGradient(c.x + dir * 30, 0, c.x + dir * 130, 0);
        beam.addColorStop(0, 'rgba(255,240,190,0.26)');
        beam.addColorStop(1, 'rgba(255,240,190,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(c.x + dir * 30, c.y - 7);
        ctx.lineTo(c.x + dir * 130, c.y - 24);
        ctx.lineTo(c.x + dir * 130, c.y + 24);
        ctx.lineTo(c.x + dir * 30, c.y + 7);
        ctx.fill();
        glow(c.x - dir * 31, c.y, 16, 'rgba(255,40,30,0.5)');
      }
    }
    if (this.power && bot > FRONT && top < BACK) for (const [x, y] of [[96, 236], [264, 236], [180, 420]]) glow(x, y, 130, 'rgba(255,210,150,0.1)');
    if (bot > LOT) {
      glow(180, BACK + 22, 80, 'rgba(255,210,130,0.36)');
      glow(POWER.x + 13, POWER.y - 4, 52, this.power ? 'rgba(120,255,160,0.2)' : 'rgba(255,80,60,0.45)');
      for (const r of this.robots) glow(r.x, r.y - 10, 32, r.stuck ? 'rgba(255,200,60,0.4)' : 'rgba(120,200,255,0.3)');
    }
    ctx.restore();
    if (top < FRONT + 40) {
      if (neon) {
        ctx.save();
        ctx.shadowColor = '#ff6a30';
        ctx.shadowBlur = 10;
        this.text('FRY NIGHT', 304, 135, { size: 11, color: '#ffd27a' });
        ctx.restore();
      }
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
    c.fillRect(L, BG.y, FW, 50 - BG.y);
    for (let i = 0; i < 1100; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.06)';
      c.fillRect(L + rnd() * FW, BG.y + rnd() * (50 - BG.y), 1 + rnd() * 2, 1 + rnd() * 1.5);
    }
    c.fillStyle = 'rgba(0,0,0,0.07)';
    c.fillRect(64, -34, 76, 24);
    c.fillRect(246, 28, 56, 12);
    c.fillStyle = 'rgba(244,240,226,0.85)';
    for (let x = -100; x < 460; x += 46) c.fillRect(x, 21, 24, 3);
    c.fillStyle = 'rgba(244,240,226,0.55)';
    c.fillRect(L, 44, FW, 2);
    this.circle(222, 6, 9, '#4a4a52', '#3a3a42', 2);
    c.strokeStyle = '#3a3a42';
    c.lineWidth = 1.3;
    c.beginPath();
    for (let i = -2; i <= 2; i++) {
      c.moveTo(216, 6 + i * 3);
      c.lineTo(228, 6 + i * 3);
    }
    c.stroke();
    // the curb
    c.fillStyle = '#948f84';
    c.fillRect(L, 50, FW, 9);
    c.fillStyle = '#ddd8cd';
    c.fillRect(L, 50, FW, 5.5);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(L, 50, FW, 1.2);
    // paving slabs
    for (let row = 0, y = 59; y < FRONT; row++, y += 23) {
      const off = row % 2 ? 20 : 0;
      for (let x = L - off; x < L + FW; x += 40) {
        const v = Math.floor(rnd() * 14) - 7;
        c.fillStyle = `rgb(${212 + v},${205 + v},${192 + v})`;
        c.fillRect(x, y, 40, Math.min(23, FRONT - y));
        c.fillStyle = 'rgba(255,255,255,0.22)';
        c.fillRect(x, y, 40, 1.2);
        c.fillStyle = 'rgba(120,110,95,0.4)';
        c.fillRect(x, y, 1, Math.min(23, FRONT - y));
        if (rnd() < 0.09) {
          c.strokeStyle = 'rgba(110,100,85,0.45)';
          c.lineWidth = 0.8;
          c.beginPath();
          let cx = x + 6 + rnd() * 28;
          let cy = y + 2;
          c.moveTo(cx, cy);
          for (let k = 0; k < 4; k++) {
            cx += rnd() * 8 - 4;
            cy += 4 + rnd() * 2;
            c.lineTo(cx, cy);
          }
          c.stroke();
        }
      }
      c.fillStyle = 'rgba(120,110,95,0.4)';
      c.fillRect(L, y, FW, 1);
    }
    const cs = c.createLinearGradient(0, 59, 0, 68);
    cs.addColorStop(0, 'rgba(60,50,40,0.25)');
    cs.addColorStop(1, 'rgba(60,50,40,0)');
    c.fillStyle = cs;
    c.fillRect(L, 59, FW, 9);
    // a little tree in a planter, and a fire hydrant
    this.circle(346, 84, 19, '#8a6a4a', '#6a4a2a', 3);
    this.circle(346, 84, 15, '#5a3e26');
    for (const [dx, dy, r, col] of [[-10, -6, 16, '#3e8a3a'], [10, -10, 15, '#4a9a40'], [2, 6, 17, '#3a7e34'], [-4, -16, 13, '#5aaa48'], [8, 4, 12, '#4a9a40']]) {
      this.circle(346 + dx + 2, 84 + dy + 4, r, 'rgba(0,0,0,0.12)');
      this.circle(346 + dx, 84 + dy, r, col);
    }
    this.circle(340, 70, 6, 'rgba(255,255,255,0.15)');
    this.circle(104, 74, 7.5, 'rgba(0,0,0,0.18)');
    this.panel(97, 60, 14, 18, 4, '#d83a2e', '#9a2018');
    this.circle(104, 60, 7, '#e8483a', '#9a2018', 1.5);
    this.circle(104, 60, 2.5, '#9a2018');
    this.panel(93, 66, 22, 5, 2.5, '#c8302a');
    // lamp posts
    for (const x of LAMPS) {
      this.circle(x, 104, 6, 'rgba(0,0,0,0.2)');
      this.panel(x - 5, 98, 10, 6, 3, '#2a2a34');
      c.fillStyle = '#34343e';
      c.fillRect(x - 2, 66, 4, 34);
      this.panel(x - 8, 60, 16, 8, 4, '#2a2a34');
      this.circle(x, 66, 5, '#e8e6d8');
    }
    // the awning over the window, with its shadow on the pavement
    c.fillStyle = 'rgba(40,20,10,0.18)';
    c.fillRect(114, 122, 134, 10);
    for (let i = 0; i < 6; i++) {
      const x = 120 + i * 20;
      const g = c.createLinearGradient(0, 128, 0, 150);
      const base = i % 2 ? '#f4efe4' : '#e0402e';
      g.addColorStop(0, base);
      g.addColorStop(1, shade(base, -0.25));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, 150);
      c.lineTo(x, 130);
      c.arc(x + 10, 130, 10, Math.PI, 0);
      c.lineTo(x + 20, 150);
      c.closePath();
      c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,0.15)';
    c.fillRect(120, 146, 120, 4);
    // the sign and a menu board on the front of the shop
    this.panel(252, 123, 94, 24, 6, '#2a1a12', '#ffb84a');
    this.text('FRY NIGHT', 304, 135, { size: 11, color: '#ffd27a' });
    carton(c, 266, 136, 0.9);
    this.panel(16, 124, 88, 23, 5, '#26302a', '#8a5a2a');
    this.text('FRIES · 🪙15', 60, 135.5, { size: 10, color: '#f0f0e0' });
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
    const SH = SHELF;
    shadow(SH.x, SH.y, SH.w, SH.h);
    this.panel(SH.x, SH.y, SH.w, SH.h, 3, '#9a6a3a', '#6a4422');
    for (let i = 0; i < 4; i++) carton(c, SH.x + 11, SH.y + 11 + i * 13, 0.85);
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
    if (this.phase === 'night') for (const x of LAMPS) this.circle(x, 66, 5, '#fff0c0');
    if (this.car) this.drawCar(ctx, this.car);
    const people = [...this.leaving, ...this.queue].sort((a, b) => a.y - b.y);
    for (const c of people) this.drawMini(ctx, c);
    const c = this.queue[0];
    if (c && c.atWin && this.shutT <= 0) {
      const pulse = 1 + Math.sin(this.t * 6) * 0.1;
      this.text('🔔', 206, 76, { size: 14 * pulse });
    }
  }

  drawCar(ctx, c) {
    const dir = Math.sign(c.v);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    roundRectPath(ctx, -31, -9, 64, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#1a1a1e';
    for (const [wx, wy] of [[-20, -13], [14, -13], [-20, 9], [14, 9]]) ctx.fillRect(wx, wy, 10, 4);
    const g = ctx.createLinearGradient(0, -12, 0, 12);
    g.addColorStop(0, shade(c.col, 0.2));
    g.addColorStop(1, shade(c.col, -0.3));
    this.panel(-32, -11, 64, 22, 8, g);
    this.panel(-12, -9, 26, 18, 5, shade(c.col, 0.1));
    ctx.fillStyle = '#2a3a50';
    ctx.beginPath();
    roundRectPath(ctx, 10, -8, 9, 16, 3);
    ctx.fill();
    ctx.beginPath();
    roundRectPath(ctx, -20, -8, 7, 16, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(12, -6, 2, 5);
    this.circle(30, -7, 2.4, '#fff4c0');
    this.circle(30, 7, 2.4, '#fff4c0');
    ctx.fillStyle = '#d82a2a';
    ctx.fillRect(-32, -9, 2.5, 5);
    ctx.fillRect(-32, 4, 2.5, 5);
    ctx.restore();
  }

  // a customer out on the pavement
  drawMini(ctx, c) {
    const L = c.look;
    const x = c.x;
    const y = c.y;
    const walking = c.run !== undefined || !c.atWin; // (people leaving keep walking)
    const sw = walking ? Math.sin(c.bob) : 0;
    ctx.save();
    if (c.gone) ctx.globalAlpha = clamp(c.t - 7, 0, 1);
    ctx.translate(x, y);
    ctx.scale(1.15, 1.15);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 11, 4, 0, 0, TAU);
    ctx.fill();
    // legs and shoes
    const pants = L.pants || '#3a4256';
    for (const sx of [-1, 1]) {
      const lift = sx * sw * 3;
      ctx.fillStyle = pants;
      ctx.beginPath();
      roundRectPath(ctx, sx * 4 - 3, -3 - Math.max(0, -lift), 6, 11, 3);
      ctx.fill();
      ctx.fillStyle = '#2a2026';
      ctx.beginPath();
      ctx.ellipse(sx * 4, 8 - Math.max(0, -lift), 3.8, 2.4, 0, 0, TAU);
      ctx.fill();
    }
    // arms swing as they walk
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      const a = sx * sw * 0.5;
      ctx.strokeStyle = shade(L.shirt, -0.15);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(sx * 9, -19);
      ctx.lineTo(sx * 11 + Math.sin(a) * 4, -9);
      ctx.stroke();
      this.circle(sx * 11 + Math.sin(a) * 5, -6.5, 2.6, L.skin);
    }
    ctx.lineCap = 'butt';
    const bg = ctx.createLinearGradient(0, -24, 0, -1);
    bg.addColorStop(0, shade(L.shirt, 0.12));
    bg.addColorStop(1, shade(L.shirt, -0.3));
    this.panel(-9.5, -24, 19, 22, 7, bg);
    // the head (a long neck shows even from here)
    const hy = -32 - (c.tell === 'neck' ? 11 : 0);
    if (c.tell === 'neck') {
      ctx.fillStyle = L.skin;
      ctx.fillRect(-2.5, hy + 4, 5, 16);
    }
    if (L.style === 3) this.panel(-9.5, hy - 8, 19, 18, 7, L.hair);
    const hg = ctx.createRadialGradient(-3, hy - 3, 1, 0, hy, 10);
    hg.addColorStop(0, shade(L.skin, 0.12));
    hg.addColorStop(1, shade(L.skin, -0.15));
    this.circle(0, hy, 8.5, hg);
    ctx.fillStyle = L.hair;
    ctx.beginPath();
    if (L.style === 1) {
      for (let a = Math.PI + 0.2; a < TAU; a += 0.5) {
        ctx.moveTo(Math.cos(a) * 8 + 3.2, hy - 1 + Math.sin(a) * 8);
        ctx.arc(Math.cos(a) * 8, hy - 1 + Math.sin(a) * 8, 3.2, 0, TAU);
      }
    } else ctx.arc(0, hy - 1.5, 9, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    if (L.style === 2) this.circle(0, hy - 10, 3.5, L.hair);
    if (L.hat === 'cap' || L.hat === 'beanie') {
      ctx.fillStyle = L.hatCol;
      ctx.beginPath();
      ctx.arc(0, hy - 2.5, 9, Math.PI, 0);
      ctx.fill();
      if (L.hat === 'beanie') this.circle(0, hy - 11.5, 2.5, '#ffffff');
    }
    // their faces, looking at the shop
    if (!c.gone) {
      const glowEyes = this.phase === 'night' && (c.tell === 'redeyes' || c.tell === 'noeyes');
      if (glowEyes) {
        ctx.shadowColor = c.tell === 'redeyes' ? '#ff2020' : '#ffffff';
        ctx.shadowBlur = 6;
      }
      for (const sx of [-3, 3]) this.circle(sx, hy + 1, glowEyes ? 1.5 : 1.1, c.tell === 'redeyes' && glowEyes ? '#ff3a2a' : glowEyes ? '#ffffff' : '#2a1a10');
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(120,40,40,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, hy + 3.5, 2.2, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
    ctx.restore();
    if (c.mood) this.text(c.mood, x, y - 56, { size: 11, color: c.mood === 'Too slow!' || c.mood === 'Hey! Rude!' ? '#ff9a8a' : '#ffffff', alpha: clamp(c.t - 6, 0, 1), stroke: 'rgba(0,0,0,0.5)', lw: 3 });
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
    this.text(this.hasKey ? '🗝️' : '🔒', H.x + H.w / 2, H.y + H.h / 2, { size: 13 });
    if (this.hasKey) this.circle(H.x + H.w / 2, H.y + H.h / 2, 26 + Math.sin(this.t * 4) * 3, null, 'rgba(255,216,74,0.7)', 2);
    // the shutter
    if (this.shutT > 0) {
      ctx.fillStyle = '#8a8f9a';
      ctx.fillRect(138, FRONT - 1, 84, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 142; x < 220; x += 8) ctx.fillRect(x, FRONT, 2, 14);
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
    const hop = p.moving ? Math.abs(Math.sin(p.bob)) * 3 : 0;
    const sw = p.moving ? Math.sin(p.bob) : 0;
    const x = p.x;
    const y = p.y - hop;
    const skin = '#f2c9a0';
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
    // the white jacket and red apron
    const jg = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
    jg.addColorStop(0, '#ffffff');
    jg.addColorStop(1, '#cfd4dc');
    ctx.fillStyle = jg;
    ctx.beginPath();
    roundRectPath(ctx, x - 11.5, y - 25, 23, 25, 9);
    ctx.fill();
    ctx.fillStyle = '#e0403a';
    ctx.beginPath();
    roundRectPath(ctx, x - 8, y - 14, 16, 15, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(x - 4, y - 8, 8, 5);
    for (const sx of [-3, 3]) for (const yy of [-21, -17]) this.circle(x + sx, y + yy, 1, '#9aa0ac');
    ctx.fillStyle = '#e0403a';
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
    hg.addColorStop(0, '#fcdcb8');
    hg.addColorStop(1, '#e0b088');
    this.circle(x, y - 30, 9, hg);
    ctx.fillStyle = '#6a3a1a';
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
    // the chef's hat
    this.panel(x - 8.5, y - 42, 17, 6, 2, '#f2f4f8', '#d0d4dc');
    for (const [hx, hy, hr] of [[-5.5, -45, 5.5], [5.5, -45, 5.5], [0, -48, 6.8]]) {
      const tg = ctx.createRadialGradient(x + hx - 2, y + hy - 2, 1, x + hx, y + hy, hr);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(1, '#dde1e8');
      this.circle(x + hx, y + hy, hr, tg);
    }
    ctx.restore();
    // a shovel at the mountain, swinging when you dig
    if (this.nearMountain() || this.digAnim > 0) {
      const sw2 = this.digAnim > 0 ? Math.sin((this.digAnim / 0.3) * Math.PI) : 0;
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
    // what you're carrying
    const n = p.carry;
    for (let i = 0; i < Math.min(n, 8); i++) spud(ctx, x + (i % 2 ? 5 : -5), y - 60 - Math.floor(i / 2) * 7, 7, 5, i * 0.7);
    if (n > 8) this.text(`×${n}`, x + 17, y - 72, { size: 11, color: '#ffe8b0', stroke: 'rgba(0,0,0,0.5)', lw: 3 });
    if (this.hasKey) this.text('🗝️', x - 17, y - 34, { size: 12 });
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
    const showWin = this.state === 'play' && atCounter && ((c && c.atWin) || this.shutT > 0);
    // the close-up of the window when you're standing at the counter
    if (showWin) this.drawWindow(ctx, c && c.atWin ? c : null);
    // things you need to know about when they're off screen
    const chips = [];
    if (c && c.atWin && this.shutT <= 0 && !atCounter) chips.push({ txt: this.camY < 90 ? '🔔 Someone’s at the window' : '🔔 Someone’s at the window ⬆', col: this.phase === 'night' ? 'rgba(160,30,30,0.85)' : 'rgba(30,20,10,0.75)' });
    if (!this.power) chips.push({ txt: '⚡ Power out! Fix the box out back ⬇', col: 'rgba(160,110,10,0.9)' });
    if (this.muncher && Math.abs(this.muncher.y - p.y) > 300) chips.push({ txt: '🐀 Something’s eating your potatoes!', col: 'rgba(160,30,30,0.85)' });
    // (stacked up from just above the big button, so they never cover the counter or the window)
    let cy = 512;
    if (this.state === 'play' && !this.peel && !this.wires) {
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
    if (this.state === 'play' && !this.peel && !this.wires) this.stick.draw(this, 'rgba(255,240,220,0.55)');
    if (this.state === 'play' && p.carry && !this.peel) {
      this.panel(W - 92, 612, 82, 24, 12, 'rgba(30,20,10,0.75)');
      this.text(`🥔 ${p.carry}/${this.cap()}`, W - 51, 624, { size: 12, color: '#ffe8b0' });
    }
  }

  drawWindow(ctx, c) {
    const { x, y, w, h } = WIN;
    const night = this.phase === 'night';
    const late = c && c.tell ? clamp((c.winT / this.reach() - 0.6) / 0.4, 0, 1) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = this.vgrad(y, y + h, night ? ['#06081e', '#141238', '#221a3a'] : ['#6ab8ec', '#a8dcff', '#e4f4ff']);
    ctx.fillRect(x, y, w, h);
    if (night) {
      this.circle(x + 250, y + 30, 13, '#f4ecd0');
      this.circle(x + 255, y + 26, 11, '#141238');
    } else {
      for (const [cx2, cy2] of [[x + 60, y + 30], [x + 230, y + 46]]) {
        this.circle(cx2, cy2, 11, 'rgba(255,255,255,0.85)');
        this.circle(cx2 + 12, cy2 - 4, 13, 'rgba(255,255,255,0.85)');
        this.circle(cx2 + 26, cy2, 10, 'rgba(255,255,255,0.85)');
      }
    }
    // the buildings across the street
    const base = y + h - 34;
    let bi = 0;
    for (const [bx, bw, bh] of [[0, 58, 74], [54, 50, 104], [100, 68, 62], [166, 56, 92], [218, 82, 78]]) {
      ctx.fillStyle = night ? '#100e26' : '#8fb4d0';
      ctx.fillRect(x + bx, base - bh, bw, bh);
      for (let wy = base - bh + 10; wy < base - 12; wy += 16) {
        for (let wx = x + bx + 8; wx < x + bx + bw - 10; wx += 14) {
          bi++;
          const lit = night ? (bi * 7) % 5 < 2 : false;
          ctx.fillStyle = lit ? 'rgba(255,210,120,0.75)' : night ? 'rgba(40,40,70,0.8)' : 'rgba(255,255,255,0.4)';
          ctx.fillRect(wx, wy, 6, 8);
        }
      }
    }
    ctx.fillStyle = night ? '#2a2638' : '#b0aca2';
    ctx.fillRect(x, base, w, 34);
    ctx.fillStyle = night ? '#3a3448' : '#c8c4ba';
    ctx.fillRect(x, base, w, 3);
    ctx.fillStyle = night ? '#3a3450' : '#7a7a84';
    ctx.fillRect(x + 26, y + 36, 5, h);
    this.circle(x + 28.5, y + 36, 7, night ? '#ffe8a8' : '#d8d8d0');
    if (night) {
      const fog = ctx.createLinearGradient(0, base - 40, 0, base + 10);
      fog.addColorStop(0, 'rgba(120,110,160,0)');
      fog.addColorStop(1, 'rgba(120,110,160,0.25)');
      ctx.fillStyle = fog;
      ctx.fillRect(x, base - 40, w, 50);
    }
    if (c) this.drawCustomer(ctx, c, 180, y + 98, 0.98);
    if (night) {
      // the shop's light falls on whoever is at the window; the street behind them stays dark
      const g = ctx.createRadialGradient(180, y + 110, 70, 180, y + 110, 210);
      g.addColorStop(0, 'rgba(4,2,14,0)');
      g.addColorStop(1, 'rgba(4,2,14,0.7)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      // and it flickers when a not-human is about to climb in
      if (late > 0.25 && Math.sin(this.t * 31) + Math.sin(this.t * 17) > 1.6 - late) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x, y, w, h);
      }
    }
    if (!this.power) {
      ctx.fillStyle = 'rgba(2,1,8,0.95)';
      ctx.fillRect(x, y, w, h);
      if (c) this.drawCustomer(ctx, c, 180, y + 98, 0.98, { dark: true });
    }
    ctx.restore();
    // the sill
    this.panel(x - 10, y + h - 6, w + 20, 14, 4, '#aab0bc');
    ctx.fillStyle = '#d4d8e0';
    ctx.fillRect(x - 10, y + h - 6, w + 20, 3);
    if (this.shutT > 0) {
      const k = Math.min(1, (3.5 - this.shutT) * 6);
      const sh = h * k;
      ctx.fillStyle = '#8a8f9a';
      ctx.fillRect(x, y, w, sh);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let yy = y + 8; yy < y + sh; yy += 12) ctx.fillRect(x, yy, w, 3);
    }
    ctx.strokeStyle = '#5a3a24';
    ctx.lineWidth = 8;
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 4);
    // their hand rests on the sill (count the fingers)
    if (c && this.power && this.shutT <= 0) this.drawHand(ctx, c, 180 + c.look.side * 84, y + h + 2, 1.4);
    if (!c || this.shutT > 0 || !this.power) return;
    // the order
    const msg = c.say;
    const bw = Math.min(276, Math.max(120, msg.length * 7.2 + 24));
    this.panel(180 - bw / 2, y + 8, bw, 28, 12, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(172, y + 35);
    ctx.lineTo(180, y + 44);
    ctx.lineTo(188, y + 35);
    ctx.fill();
    if (c.tell === 'backwards') {
      ctx.save();
      ctx.translate(180 + (Math.random() < 0.05 ? rand(-2, 2) : 0), y + 22);
      ctx.scale(-1, 1);
      this.text([...msg].reverse().join(''), 0, 0, { size: 12.5, color: '#1a1020' });
      ctx.restore();
    } else this.text(msg, 180, y + 22, { size: 12.5, color: '#1a1020' });
    // how patient they are
    const k = clamp(c.pat / c.max, 0, 1);
    this.panel(x + w - 80, y + 46, 70, 8, 4, 'rgba(0,0,0,0.4)');
    this.panel(x + w - 79, y + 47, 68 * k, 6, 3, k > 0.5 ? '#7ae08a' : k > 0.25 ? '#ffd84a' : '#ff6a5a');
  }

  drawTop(ctx) {
    if (this.peel) this.drawPeel(ctx);
    if (this.wires) this.drawWires(ctx);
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
        // in the dark only eyes catch the light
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
        } else this.circle(ex + lx, eyeY + ly, 1.8, 'rgba(255,255,255,0.75)');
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
        ctx.ellipse(ex, eyeY + 7, 10, 4.5, 0, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      almond(ctx, ex, eyeY, 9.5, 6.8);
      ctx.fillStyle = tell === 'noeyes' ? '#ffffff' : '#fbf8f0';
      ctx.fill();
      ctx.clip();
      const ix = ex + lx;
      const iy = eyeY + ly;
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
          const rg = ctx.createRadialGradient(ix, iy, 0.5, ix, iy, 5.4);
          rg.addColorStop(0, '#fff0c0');
          rg.addColorStop(0.35, '#ff3a20');
          rg.addColorStop(1, '#8a0000');
          this.circle(ix, iy, 5.2, rg);
          ctx.fillStyle = '#120000';
          ctx.beginPath();
          ctx.ellipse(ix, iy, 1.1, 4.3, 0, 0, TAU);
          ctx.fill();
        } else {
          this.circle(ix, iy, 4.9, L.iris, 'rgba(0,0,0,0.35)', 1);
          this.circle(ix, iy, impatient ? 2.4 : 2.2 - late * 1.1, '#120c08');
        }
        this.circle(ix + 1.7, iy - 1.8, 1.3, 'rgba(255,255,255,0.9)');
      }
      ctx.fillStyle = 'rgba(80,40,30,0.16)';
      ctx.fillRect(ex - 10, eyeY - 7, 20, 2.6);
      ctx.restore();
      ctx.strokeStyle = shade(L.skin, -0.5);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(ex - 9.5, eyeY);
      ctx.quadraticCurveTo(ex, eyeY - 13.6, ex + 9.5, eyeY);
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
    // nose
    ctx.strokeStyle = shade(L.skin, -0.32);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1, 3);
    ctx.quadraticCurveTo(-6, 12, -2, 14);
    ctx.quadraticCurveTo(2, 15.5, 5, 13);
    ctx.stroke();
    this.circle(1.5, 9, 2.2, 'rgba(255,255,255,0.16)');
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
    } else {
      ctx.strokeStyle = '#a8484e';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-10, 19);
      ctx.quadraticCurveTo(0, 27, 10, 19);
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
      ctx.strokeStyle = 'rgba(80,30,20,0.3)';
      ctx.beginPath();
      ctx.moveTo(fx - 2, len * 0.45);
      ctx.lineTo(fx + 2, len * 0.45);
      ctx.stroke();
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
