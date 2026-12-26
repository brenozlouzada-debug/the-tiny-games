// boo.js — Boo Street
// A walk-around scaring town. You're a kid in a ghost costume, and your yard sits at the bottom of a long street that
// winds up through eight neighbourhoods, from cosy Maple Lane to Haunted Hollow. Every house has a parcel on the porch.
// Knock, hide, and jump out right when the neighbour leans out of the door. If your Scare is lower than their bravery
// they just laugh at you, so practise at the mirror in your yard. Scare them and you grab the parcel, but they come
// after you, and the further up the street they live the faster they run, so train on your treadmill too. Your little
// helpers smash the parcels open, and the prizes inside go on your shelves and earn coins, even while you're away.
// Coins buy better mirrors and treadmills, spookier costumes, faster sneakers, more helpers and more shelves.
import { Game, TAU, clamp, lerp, rand, pick, dist } from './kit.js';
import { short, Stick, keyVec, slide, shopCard, ago } from './sim.js';

const NH = 420; // how tall each neighbourhood is
const HOODS = [
  {
    name: 'Maple Lane', brave: 3, spd: 8, rate: 1, ground: '#2c4a30', door: '#7a3a22',
    houses: [['#c8785a', '#6a2a20'], ['#d8b070', '#5a3a28']],
    items: [['🧦', 'Socks'], ['☕', 'Mug'], ['🦆', 'Rubber duck'], ['🧸', 'Teddy bear'], ['🏆', 'Bowling trophy']],
  },
  {
    name: 'Pumpkin Row', brave: 40, spd: 120, rate: 5, ground: '#3a3a24', door: '#4a2a14',
    houses: [['#d88a3a', '#4a2a1a'], ['#9a7a52', '#3a2a1a']],
    items: [['🍬', 'Candy'], ['🕯️', 'Candle'], ['🎃', 'Jack-o’-lantern'], ['🍭', 'Mega lollipop'], ['🎩', 'Magic hat']],
  },
  {
    name: 'Willow Court', brave: 400, spd: 1000, rate: 25, ground: '#24443e', door: '#2a4a48',
    houses: [['#8ab0a8', '#2a4a48'], ['#c8c0a0', '#4a4a3a']],
    items: [['📕', 'Old book'], ['🪀', 'Yo-yo'], ['🎸', 'Guitar'], ['🔭', 'Telescope'], ['🎻', 'Golden violin']],
  },
  {
    name: 'Raven Hill', brave: 3500, spd: 8000, rate: 120, ground: '#36303e', door: '#2a2232',
    houses: [['#6a6078', '#2a2232'], ['#8a7a6a', '#3a2e28']],
    items: [['🪶', 'Raven feather'], ['🗝️', 'Skeleton key'], ['📻', 'Old radio'], ['🔮', 'Crystal ball'], ['🏺', 'Ancient vase']],
  },
  {
    name: 'Foggy Heights', brave: 30e3, spd: 55e3, rate: 600, ground: '#38424c', door: '#3a4450',
    houses: [['#9aa4b0', '#3a4450'], ['#b0a898', '#4a4238']],
    items: [['🧣', 'Scarf'], ['🏮', 'Lantern'], ['🛹', 'Skateboard'], ['🎮', 'Game console'], ['🤖', 'Robot']],
  },
  {
    name: 'Moonlit Manors', brave: 250e3, spd: 380e3, rate: 3000, ground: '#1e2a44', door: '#1a2240',
    houses: [['#5a6a9a', '#1a2240'], ['#8a8ab0', '#2a2a4a']],
    items: [['🕰️', 'Grandfather clock'], ['🖼️', 'Painting'], ['🎹', 'Keyboard'], ['💍', 'Ring'], ['👑', 'Crown']],
  },
  {
    name: 'Graveyard Gate', brave: 2e6, spd: 2.5e6, rate: 15e3, ground: '#28282e', door: '#1e1e24',
    houses: [['#5a5a62', '#1e1e24'], ['#6a5a4a', '#2a2018']],
    items: [['🦴', 'Bone'], ['💀', 'Skull'], ['📜', 'Spell scroll'], ['🧪', 'Glowing potion'], ['⚱️', 'Golden urn']],
  },
  {
    name: 'Haunted Hollow', brave: 18e6, spd: 16e6, rate: 80e3, ground: '#281a36', door: '#160c20',
    houses: [['#5a3a6a', '#1e1028'], ['#4a3a5a', '#160c20']],
    items: [['🕷️', 'Pet spider'], ['🦇', 'Bat'], ['🪄', 'Wand'], ['💎', 'Cursed diamond'], ['🌙', 'Moon stone']],
  },
];
const NZ = HOODS.length;
const YARD = NZ * NH; // your front gate: once you're through it you're safe
const WH = YARD + 660;
const TIERS = [
  { name: 'Common', p: 0.55, m: 1, col: '#cfd6e4' },
  { name: 'Uncommon', p: 0.28, m: 2.5, col: '#7ee08a' },
  { name: 'Rare', p: 0.12, m: 6, col: '#5ab8ff' },
  { name: 'Epic', p: 0.04, m: 15, col: '#c88aff' },
  { name: 'Legendary', p: 0.01, m: 40, col: '#ffc84a' },
];
const BIG_ODDS = [0.38, 0.32, 0.2, 0.08, 0.02]; // the bigger house in each neighbourhood has better parcels
const BONUS = [0.05, 0.08, 0.12, 0.2, 0.3]; // scare you get for a new prize in your index
const BOXES = [
  { name: 'Box', w: 1, hp: 6 },
  { name: 'Crate', w: 0.85, hp: 14 },
  { name: 'Safe', w: 0.7, hp: 30 },
];
const boxOf = (tier) => (tier >= 4 ? 2 : tier >= 2 ? 1 : 0);
const MIRRORS = [
  { name: 'Cracked mirror', gain: 1, cost: 0, col: '#9aa4b8' },
  { name: 'Bathroom mirror', gain: 3, cost: 120, col: '#c8d8e8' },
  { name: 'Dressing mirror', gain: 10, cost: 1500, col: '#e0b080' },
  { name: 'Golden mirror', gain: 35, cost: 18e3, col: '#ffd84a' },
  { name: 'Haunted mirror', gain: 130, cost: 220e3, col: '#7af0b0' },
  { name: 'Crystal mirror', gain: 500, cost: 2.6e6, col: '#7ae8ff' },
  { name: 'Phantom mirror', gain: 2000, cost: 32e6, col: '#c88aff' },
  { name: 'Mirror of Doom', gain: 8000, cost: 400e6, col: '#ff5a6a' },
];
const TREADS = [
  { name: 'Rusty treadmill', gain: 1, cost: 0, col: '#8a8f98' },
  { name: 'Wooden treadmill', gain: 3, cost: 100, col: '#b07a42' },
  { name: 'Steel treadmill', gain: 10, cost: 1200, col: '#c8d0dc' },
  { name: 'Turbo treadmill', gain: 35, cost: 15e3, col: '#4a9aff' },
  { name: 'Neon treadmill', gain: 130, cost: 180e3, col: '#ff5ac8' },
  { name: 'Rocket treadmill', gain: 500, cost: 2.2e6, col: '#ff7a3a' },
  { name: 'Plasma treadmill', gain: 2000, cost: 28e6, col: '#7af0ff' },
  { name: 'Cosmic treadmill', gain: 8000, cost: 350e6, col: '#c88aff' },
];
const COSTUMES = [
  { name: 'Bedsheet', icon: '👻', mult: 1, cost: 0, body: '#f6f4ff', eye: '#1a1440' },
  { name: 'Pumpkin head', icon: '🎃', mult: 1.5, cost: 300, body: '#ff8a2a', eye: '#3a1a00', extra: 'pumpkin' },
  { name: 'Skeleton', icon: '💀', mult: 2, cost: 5000, body: '#2a2834', eye: '#ffffff', extra: 'bones' },
  { name: 'Mummy', icon: '🧻', mult: 3, cost: 60e3, body: '#e8dcc0', eye: '#3a2a10', extra: 'wraps' },
  { name: 'Werewolf', icon: '🐺', mult: 4, cost: 800e3, body: '#7a5a3a', eye: '#ffd84a', extra: 'ears' },
  { name: 'Shadow', icon: '🌑', mult: 6, cost: 10e6, body: '#2a1a40', eye: '#ff4a6a', extra: 'shadow' },
  { name: 'Phantom King', icon: '👑', mult: 10, cost: 150e6, body: '#8a5ad8', eye: '#ffe070', extra: 'crown' },
];
const SHOES = [
  { name: 'Slippers', icon: '🩴', mult: 1, cost: 0 },
  { name: 'Sneakers', icon: '👟', mult: 1.5, cost: 250 },
  { name: 'Trainers', icon: '👟', mult: 2, cost: 4000 },
  { name: 'Spike shoes', icon: '🥾', mult: 3, cost: 50e3 },
  { name: 'Jet boots', icon: '🚀', mult: 4, cost: 650e3 },
  { name: 'Lightning boots', icon: '⚡', mult: 6, cost: 8e6 },
  { name: 'Comet boots', icon: '☄️', mult: 8, cost: 1e8 },
];
const HELPER_COST = [400, 6000, 80e3, 1e6]; // for helpers 2 to 5
const SHELF_COST = [200, 2500, 30e3, 350e3, 4.5e6, 55e6, 700e6];
const PILE = 6;
const SKIN = ['#f2c9a0', '#e0a878', '#c68a5a', '#9a6440', '#6e4428', '#f7d8c0'];
const HAIR = ['#2a1a10', '#6a3a1a', '#c8a050', '#d86a2a', '#9a9aa0', '#1a1a2a'];
const PJS = ['#5a8aff', '#ff7aa0', '#6ad0a0', '#ffb84a', '#a07aff', '#ff6a5a', '#4ac8d8', '#e0e04a'];
const LINES_NO = ['Ha! Cute costume.', 'Was that meant to be scary?', 'Hmph. Nice try, kid.', 'Not scared!', 'Boo yourself!'];
// your yard
const MIRROR = { x: 30, y: YARD + 48, w: 70, h: 92 };
const MIRROR_FRAME = { x: 22, y: YARD + 40, w: 86, h: 106 };
const MAT = { x: 26, y: YARD + 152, w: 78, h: 56 };
const TREAD = { x: 262, y: YARD + 84, w: 74, h: 116 };
const STALL = { x: 16, y: YARD + 238, w: 96, h: 60 };
const SHOP_MAT = { x: 64, y: YARD + 326 };
const BOOK = { x: 296, y: YARD + 248 };
const PAD = { x: 180, y: YARD + 278 };
const SHELF_TOP = YARD + 368;
const SLOTS = [];
for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) SLOTS.push([52 + c * 64, SHELF_TOP + 46 + r * 62]);
const SAVE_V = 2;

// 1.6 → "1.6", 2400 → "2.4K"
const rt = (v) => (v < 10 && v % 1 ? v.toFixed(1) : short(v));

export default class BooGame extends Game {
  constructor(env) {
    super(env, { id: 'boo', bg: '#141030' });
    this.keys = new Set();
    this.stick = new Stick();
    this.floats = [];
    this.banner = null;
    this.menu = null;
    this.welcome = null;
    this.data = this.loadTown();
    this.makeTown();
    this.p = { x: 180, y: YARD + 200, face: 1, carry: null, stun: 0, kx: 0, ky: 0, bob: 0, moving: false };
    this.camY = clamp(this.p.y - 380, 0, WH - 640);
    this.scene = 'walk';
    this.house = null;
    this.door = null;
    this.chaser = null;
    this.fade = 0;
    this.saveT = 0;
    this.hudT = 0;
    this.repT = 0;
    this.stepT = 0;
    this.tapT = 0;
    this.reps = 0;
    this.steps = 0;
    this.belt = 0;
    this.pose = 0;
    this.training = null;
    this.mat = null;
    this.zoneNow = -1;
    this.smashT = 0;
    this.boxShake = 0;
    this.reveal = null;
    this.act = null;
    this.helpers = [0, 1, 2, 3, 4].map((i) => ({ a: (i * TAU) / 5, hop: rand(0, TAU), hit: 0 }));
    this.itemT = SLOTS.map(() => rand(0, 3));
  }

  /* ---------- saving ---------- */

  loadTown() {
    const fresh = { v: SAVE_V, coins: 0, total: 0, scare: 1, speed: 10, mirror: 0, tread: 0, costume: 0, shoe: 0, shelf: 0, helpers: 1, slots: Array(20).fill(null), boxes: [], index: {}, steals: 0, far: -1, last: Date.now() };
    const d = this.load('town', null);
    if (!d || d.v !== SAVE_V || !Array.isArray(d.slots) || !Array.isArray(d.boxes)) return fresh;
    // time passes while you're away: your prizes earn coins (up to two hours' worth) and your helpers keep smashing
    const away = clamp((Date.now() - (d.last || Date.now())) / 1000, 0, 30 * 24 * 3600);
    const coins = this.incomeOf(d) * Math.min(away, 2 * 3600);
    d.coins += coins;
    d.total += coins;
    let left = away * d.helpers;
    let opened = 0;
    while (d.boxes.length && left > 0) {
      const b = d.boxes[0];
      if (left >= b.hp) {
        left -= b.hp;
        d.boxes.shift();
        this.place(b, d);
        opened++;
      } else {
        b.hp -= left;
        left = 0;
      }
    }
    if (away > 30 && (coins >= 1 || opened)) this.welcome = { away, coins, opened };
    return d;
  }

  persist() {
    const d = this.data;
    d.last = Date.now();
    this.save('town', d);
    this.saveBest({ rate: this.income(), items: this.itemCount(), scare: this.scare(), speed: d.speed, far: d.far }, () => true);
  }

  pause() {
    this.persist();
    super.pause();
  }

  destroy() {
    this.persist();
    super.destroy();
  }

  /* ---------- the town ---------- */

  makeTown() {
    this.houses = [];
    this.decor = [];
    this.solids = [MIRROR_FRAME, STALL];
    HOODS.forEach((hood, z) => {
      const y0 = this.y0(z);
      for (let s = 0; s < 2; s++) {
        const x = s ? 270 : 90;
        const h = {
          z, s, x, y0,
          brave: hood.brave * (s ? 2 : 1),
          spd: hood.spd * (s ? 1.35 : 1),
          wall: hood.houses[s][0],
          roof: hood.houses[s][1],
          skin: pick(SKIN),
          hair: pick(HAIR),
          hairStyle: Math.floor(rand(0, 4)),
          pj: pick(PJS),
          glasses: Math.random() < 0.35,
          cool: 0,
          tier: 0,
          rect: { x: x - 62, y: y0 + 70, w: 124, h: 126 },
        };
        h.tier = this.rollTier(h);
        this.houses.push(h);
        this.solids.push(h.rect);
      }
      for (let k = 0; k < 26; k++) {
        const x = rand(8, 352);
        const y = rand(y0 + 8, y0 + NH - 8);
        if (y > y0 + 40 && y < y0 + 246 && (Math.abs(x - 90) < 84 || Math.abs(x - 270) < 84)) continue;
        if (Math.abs(x - 180) < 40) continue;
        if (y > y0 + NH - 76 && Math.abs(x - 180) < 120) continue;
        if (Math.abs(y - (y0 + 300)) < 30 && Math.abs(x - 180) < 60) continue;
        this.decor.push({ z, x, y, r: rand(0.75, 1.25), k: Math.random(), a: rand(0, TAU) });
      }
    });
    this.decor.sort((a, b) => a.y - b.y);
  }

  y0(z) {
    return YARD - (z + 1) * NH;
  }

  zoneAt(y) {
    return y >= YARD ? -1 : clamp(Math.floor((YARD - y) / NH), 0, NZ - 1);
  }

  rollTier(h) {
    const odds = h.s ? BIG_ODDS : TIERS.map((t) => t.p);
    let r = Math.random();
    for (let i = 0; i < odds.length; i++) {
      if (r < odds[i]) return i;
      r -= odds[i];
    }
    return 0;
  }

  scare() {
    return this.data.scare * COSTUMES[this.data.costume].mult;
  }

  cap() {
    return 6 + 2 * this.data.shelf;
  }

  rate(it) {
    return HOODS[it.z].rate * TIERS[it.tier].m;
  }

  incomeOf(d) {
    let s = 0;
    for (const it of d.slots) if (it) s += this.rate(it);
    return s;
  }

  income() {
    return this.incomeOf(this.data);
  }

  itemCount() {
    return this.data.slots.filter(Boolean).length;
  }

  itemName(it) {
    return HOODS[it.z].items[it.tier][1];
  }

  // put a prize on a shelf, swapping out a weaker one (sold) when the shelves are full
  place(it, d = this.data) {
    const res = { bonus: 0, slot: -1, sold: 0, replaced: null };
    const key = `${it.z}-${it.tier}`;
    if (!d.index[key]) {
      d.index[key] = 1;
      res.bonus = Math.round(HOODS[it.z].brave * BONUS[it.tier]) + 1;
      d.scare += res.bonus;
    }
    const item = { z: it.z, tier: it.tier };
    const cap = 6 + 2 * d.shelf;
    for (let i = 0; i < cap; i++) {
      if (!d.slots[i]) {
        d.slots[i] = item;
        res.slot = i;
        return res;
      }
    }
    let low = -1;
    for (let i = 0; i < cap; i++) {
      const s = d.slots[i];
      if (this.rate(s) < this.rate(item) && (low < 0 || this.rate(s) < this.rate(d.slots[low]))) low = i;
    }
    if (low >= 0) {
      res.replaced = d.slots[low];
      res.sold = this.rate(res.replaced) * 20;
      d.slots[low] = item;
      res.slot = low;
    } else res.sold = this.rate(item) * 20;
    d.coins += res.sold;
    return res;
  }

  // how fast you move for a speed stat
  pxs(stat) {
    return 128 + 22 * Math.log10(1 + stat);
  }

  myStat() {
    return this.data.speed * (this.p.carry ? BOXES[this.p.carry.box].w : 1);
  }

  myPx() {
    return this.pxs(this.myStat());
  }

  // a neighbour is as much faster (or slower) than you as their speed is bigger (or smaller) than yours
  chasePx(h) {
    const r = h.spd / Math.max(1, this.myStat());
    return this.myPx() * clamp(Math.pow(r, 0.3), 0.55, 1.8);
  }

  /* ---------- the HUD and cards ---------- */

  init() {
    this.env.hud.set([['coins', 'Coins', short(this.data.coins)], ['scare', 'Scare', short(this.scare())], ['speed', 'Speed', short(this.data.speed)]]);
    this.on(window, 'keydown', (e) => {
      if (!this.env.overlay.open) this.keys.add(e.code);
    });
    this.on(window, 'keyup', (e) => this.keys.delete(e.code));
    this.on(window, 'blur', () => this.keys.clear());
  }

  sync() {
    const { hud } = this.env;
    hud.update('coins', short(this.data.coins));
    hud.update('scare', short(this.scare()));
    hud.update('speed', short(this.data.speed));
  }

  intro() {
    const d = this.data;
    const w = this.welcome;
    if (d.total > 0 || d.steals > 0) {
      const parts = [];
      if (w && w.coins >= 1) parts.push(`your prizes earned 🪙 <b>${short(w.coins)}</b>`);
      if (w && w.opened) parts.push(`your helpers opened <b>${w.opened}</b> parcel${w.opened > 1 ? 's' : ''}`);
      this.showIntro({
        kicker: 'Welcome back',
        title: 'Boo Street',
        text: parts.length ? `While you were away for ${ago(w.away)}, ${parts.join(' and ')}.` : 'Your yard is just how you left it.',
        play: 'Back to the street',
      });
      return;
    }
    this.showIntro({
      kicker: 'Reflex',
      title: 'Boo Street',
      steps: [
        '<b>Drag anywhere</b> to walk. Stand at your <b>mirror</b> to practise scaring, and on your <b>treadmill</b> to get faster. Tap to train harder.',
        'Walk up to a door and knock. <b>Hold</b> to hide, then <b>let go</b> right as they lean out. If your 👻 Scare is lower than their 😱 bravery, they won’t be scared!',
        'Grab the parcel and <b>run home</b>. They chase you, and people further up the street run faster. Prizes on your shelves earn coins, even while you’re away.',
      ],
      play: 'Start',
    });
  }

  pauseNote() {
    return `🪙 ${short(this.data.coins)} · 👻 ${short(this.scare())} · ⚡ ${short(this.data.speed)}`;
  }

  reset() {
    this.buttons = [
      { id: 'home', x: 10, y: 10, w: 86, h: 34, label: '🏠 Home', size: 13, color: 'rgba(10,6,20,0.65)', hidden: true, on: () => this.goHome() },
      { id: 'act', x: 96, y: 552, w: 168, h: 50, label: '', size: 17, color: '#8a5ad8', hidden: true, on: () => this.act && this.act.fn && this.act.fn() },
      { id: 'leave', x: 12, y: 584, w: 120, h: 40, label: '← Leave', size: 14, color: 'rgba(255,255,255,0.16)', hidden: true, on: () => this.leaveDoor() },
    ];
    this.sync();
  }

  btn(id) {
    return this.buttons.find((b) => b.id === id);
  }

  float(x, y, txt, color = '#ffe070', size = 13, scr = false) {
    this.floats.push({ x, y, txt, color, size, t: 1, scr });
  }

  burstAt(x, y, o) {
    this.fx.burst(x, y - this.camY, o);
  }

  goHome() {
    if (this.p.carry || this.state !== 'play' || this.scene !== 'walk') return;
    this.burstAt(this.p.x, this.p.y, { count: 16, colors: ['#ffffff', '#c8b8ff'], speed: 140, life: 0.5, size: 3 });
    this.p.x = 180;
    this.p.y = YARD + 200;
    this.camY = clamp(this.p.y - 380, 0, WH - 640);
    this.sfx.whoosh();
    this.zoneNow = -1;
  }

  /* ---------- input ---------- */

  down(q) {
    if (this.state !== 'play' || this.menu) return;
    if (this.scene === 'door') {
      const d = this.door;
      if (d.phase === 'idle') {
        if (q.x > 120 && q.x < 240 && q.y > 200 && q.y < 440) this.knock();
        return;
      }
      if (d.phase === 'knock' || d.phase === 'open') d.hidden = true;
      return;
    }
    if (this.t - this.tapT > 0.06) {
      if (this.training === 'mirror' || this.onMat()) {
        this.tapT = this.t;
        this.rep(true);
      } else if (this.training === 'tread' || this.onTread()) {
        this.tapT = this.t;
        this.step(true);
      }
    }
    if (this.data.boxes.length && dist(q.x, q.y + this.camY, PAD.x, PAD.y - 12) < 30) {
      this.smash();
      return;
    }
    this.stick.down(q);
  }

  move(q) {
    if (this.scene === 'walk') this.stick.move(q);
  }

  up() {
    this.stick.up();
    if (this.state !== 'play' || this.scene !== 'door') return;
    const d = this.door;
    if (!d.hidden) return;
    d.hidden = false;
    if (d.phase === 'open' && d.open > 0.25) this.boo();
  }

  key(e) {
    if (e.code !== 'Space') return;
    if (this.scene === 'walk') {
      if (this.onMat()) this.rep(true);
      else if (this.onTread()) this.step(true);
      else if (this.act && this.act.fn) this.act.fn();
    } else if (this.door && this.door.phase === 'idle') this.knock();
  }

  /* ---------- training ---------- */

  onMat() {
    const p = this.p;
    return !p.carry && p.x > MAT.x && p.x < MAT.x + MAT.w && p.y > MAT.y && p.y < MAT.y + MAT.h;
  }

  onTread() {
    const p = this.p;
    return !p.carry && p.x > TREAD.x + 4 && p.x < TREAD.x + TREAD.w - 4 && p.y > TREAD.y + 8 && p.y < TREAD.y + TREAD.h - 4;
  }

  rep(tap = false) {
    const d = this.data;
    const gain = MIRRORS[d.mirror].gain;
    d.scare += gain;
    this.reps++;
    this.pose = 1;
    if (tap || this.reps % 2 === 0) this.float(MIRROR.x + MIRROR.w / 2 + rand(-26, 26), MIRROR.y + rand(10, 40), `+${short(gain * COSTUMES[d.costume].mult)} 👻`, '#d8b8ff', 12);
    this.sfx.scribble();
    if (this.reps % 10 === 0) this.sfx.echo(this.reps % 7);
    if (this.reps % 30 === 0) this.env.haptic('light');
    this.env.hud.update('scare', short(this.scare()));
  }

  step(tap = false) {
    const d = this.data;
    const gain = TREADS[d.tread].gain * SHOES[d.shoe].mult;
    d.speed += gain;
    this.steps++;
    this.belt += 6;
    this.p.bob += 1.4;
    if (tap || this.steps % 2 === 0) this.float(this.p.x + rand(-16, 16), this.p.y - 40, `+${short(gain)} ⚡`, '#7af0ff', 12);
    this.sfx.tick(this.steps % 10 === 0);
    if (this.steps % 30 === 0) this.env.haptic('light');
    this.env.hud.update('speed', short(d.speed));
  }

  train(dt) {
    let on = null;
    if (this.state === 'play' && !this.menu && this.scene === 'walk' && !this.p.moving) {
      if (this.onMat()) on = 'mirror';
      else if (this.onTread()) on = 'tread';
    }
    this.training = on;
    this.pose = Math.max(0, this.pose - dt * 3);
    if (on === 'tread') {
      this.belt += dt * 30;
      this.stepT += dt;
      while (this.stepT >= 0.36) {
        this.stepT -= 0.36;
        this.step();
      }
    } else this.stepT = 0;
    if (on === 'mirror') {
      this.repT += dt;
      while (this.repT >= 0.4) {
        this.repT -= 0.4;
        this.rep();
      }
    } else this.repT = 0;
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
    if (this.reveal) {
      this.reveal.t -= dt;
      if (this.reveal.t <= 0) this.reveal = null;
    }
    this.fade = Math.max(0, this.fade - dt * 3);
    this.boxShake = Math.max(0, this.boxShake - dt);
    this.earn(dt);
    this.updateBoxes(dt);
    this.updateShelves(dt);
    for (const h of this.houses) {
      if (h.cool > 0) {
        h.cool -= dt;
        if (h.cool <= 0) h.tier = this.rollTier(h);
      }
    }
    if (this.state !== 'play') {
      this.follow(dt);
      this.showButtons();
      return;
    }
    if (this.scene === 'door') this.updateDoor(dt);
    else {
      if (this.menu) {
        this.p.moving = false;
        this.stick.up();
      } else this.movePlayer(dt);
      this.updateChaser(dt);
      this.findAct();
    }
    this.train(dt);
    this.follow(dt);
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.25;
      this.sync();
    }
    this.saveT += dt;
    if (this.saveT > 5) {
      this.saveT = 0;
      this.persist();
    }
    this.showButtons();
  }

  showButtons() {
    if (!this.buttons.length) return; // the buttons are made when play begins; the welcome screen has none yet
    const walk = this.state === 'play' && this.scene === 'walk' && !this.menu;
    this.btn('home').hidden = !(walk && this.p.y < YARD - 260 && !this.p.carry);
    const a = this.btn('act');
    a.hidden = !(walk && this.act);
    if (this.act) {
      a.label = this.act.label;
      a.off = !this.act.fn;
      a.color = this.act.color || '#8a5ad8';
    }
    this.btn('leave').hidden = !(this.state === 'play' && this.scene === 'door' && this.door && this.door.phase === 'idle');
  }

  earn(dt) {
    const v = this.income() * dt;
    this.data.coins += v;
    this.data.total += v;
  }

  follow(dt) {
    const target = clamp(this.p.y - 380, 0, WH - 640);
    this.camY += (target - this.camY) * Math.min(1, dt * 8);
  }

  movePlayer(dt) {
    const p = this.p;
    let v = this.stick.vec() || keyVec(this.keys);
    p.stun = Math.max(0, p.stun - dt);
    if (p.stun > 0) v = null;
    p.moving = !!v;
    const spd = v ? this.myPx() * v.mag : 0;
    const nx = clamp(p.x + (v ? v.x * spd * dt : 0) + p.kx * dt, 14, 346);
    const ny = clamp(p.y + (v ? v.y * spd * dt : 0) + p.ky * dt, 16, WH - 18);
    const k = Math.pow(0.004, dt);
    p.kx *= k;
    p.ky *= k;
    slide(p, nx, ny, 11, this.solids);
    if (v) {
      if (Math.abs(v.x) > 0.25) p.face = v.x > 0 ? 1 : -1;
      p.bob += dt * (6 + spd / 28);
      if (spd > 200 && Math.random() < dt * 14) this.burstAt(p.x - v.x * 10, p.y + 6, { count: 2, colors: ['rgba(220,210,255,0.6)'], speed: 30, life: 0.35, size: 2.5 });
    }
    if (p.carry && p.y > YARD + 8) this.deliver();
    // the shop and the index open when you step on their mats
    let on = null;
    if (dist(p.x, p.y, SHOP_MAT.x, SHOP_MAT.y) < 22) on = 'shop';
    else if (dist(p.x, p.y, BOOK.x, BOOK.y + 40) < 20) on = 'book';
    if (on && on !== this.mat) {
      if (on === 'shop') this.openShop();
      else this.openIndex();
    }
    this.mat = on;
    const z = this.zoneAt(p.y);
    if (z !== this.zoneNow) {
      if (z > this.zoneNow && z >= 0 && !p.carry) this.zoneBanner(z);
      this.zoneNow = z;
    }
  }

  zoneBanner(z) {
    const hood = HOODS[z];
    const okS = this.scare() >= hood.brave;
    const okV = this.data.speed >= hood.spd;
    this.banner = {
      title: hood.name,
      sub: `Needs 👻${short(hood.brave)} scare · ⚡${short(hood.spd)} speed`,
      note: okS && okV ? 'You’re ready. Go knock!' : !okS ? 'Not scary enough yet. Practise at your mirror!' : 'They’re faster than you. Train on your treadmill!',
      ok: okS && okV,
      t: 2.8,
    };
    this.sfx.whoosh();
  }

  // what the big button at the bottom does right now
  findAct() {
    const p = this.p;
    this.act = null;
    if (p.stun > 0) return;
    if (!p.carry && !(this.chaser && this.chaser.state !== 'back')) {
      for (const h of this.houses) {
        if (Math.abs(p.y - (h.y0 + 214)) < 26 && Math.abs(p.x - h.x) < 30) {
          if (h.cool > 0) this.act = { label: `💤 Lights out ${Math.ceil(h.cool)}s`, color: 'rgba(40,30,60,0.9)' };
          else this.act = { label: '🚪 Knock', fn: () => this.toDoor(h) };
          return;
        }
      }
    }
    if (this.data.boxes.length && dist(p.x, p.y, PAD.x, PAD.y) < 56) this.act = { label: '👊 Smash!', fn: () => this.smash(), color: '#d86a3a' };
  }

  /* ---------- the doorstep ---------- */

  toDoor(h) {
    if (this.state !== 'play') return;
    this.house = h;
    this.scene = 'door';
    this.stick.up();
    this.keys.clear();
    this.p.moving = false;
    this.door = { phase: 'idle', t: 0, open: 0, lean: 0, hidden: false, script: null, st: 0, pop: 0, shock: 0, say: '', sayT: 0, perfect: false };
    this.fade = 1;
    this.sfx.whoosh();
    this.after(0.35, () => {
      if (this.scene === 'door' && this.house === h && this.door.phase === 'idle') this.knock();
    });
  }

  leaveDoor() {
    if (this.scene !== 'door') return;
    this.scene = 'walk';
    this.door = null;
    this.house = null;
    this.fade = 1;
    this.sfx.back();
  }

  knock() {
    const d = this.door;
    d.phase = 'knock';
    d.t = rand(1.1, 1.8);
    d.say = '';
    for (let i = 0; i < 3; i++) this.after(i * 0.16, () => this.sfx.drum('tom', { vol: 0.6 }));
    this.env.haptic('light');
    this.shake.add(1.5);
  }

  // the neighbour's moves this time: how far the door opens and how far they lean out
  makeScript(brave) {
    const k = [{ t: 0, open: 0, lean: 0 }];
    let t = 0;
    const add = (dur, open, lean) => {
      t += dur;
      k.push({ t, open, lean });
    };
    const first = rand(0.28, 0.42);
    add(rand(0.4, 0.7), first, 0);
    add(rand(0.3, 1.0), first, 0);
    const fakes = Math.random() < 0.35 + brave * 0.1 ? (Math.random() < 0.6 ? 1 : 2) : 0;
    for (let i = 0; i < fakes; i++) {
      const o = rand(0.55, 0.85);
      add(rand(0.25, 0.4), o, rand(0.35, 0.6));
      add(rand(0.2, 0.35), o, 0.05);
      add(rand(0.25, 0.7), o, 0.05);
    }
    add(rand(0.3, 0.5), 1, 0.25);
    add(Math.max(0.24, rand(0.35, 0.6) - brave * 0.03), 1, 1);
    add(Math.max(0.16, 0.42 - brave * 0.05), 1, 1);
    add(rand(0.35, 0.5), 1, 0.15);
    add(0.5, 0.85, 0);
    add(0.4, 0, 0);
    return k;
  }

  sample(k, t) {
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i].t) {
        const a = k[i - 1];
        const b = k[i];
        const f = (t - a.t) / (b.t - a.t || 1);
        return { open: lerp(a.open, b.open, f), lean: lerp(a.lean, b.lean, f), end: false };
      }
    }
    return { open: 0, lean: 0, end: true };
  }

  boo() {
    const d = this.door;
    const h = this.house;
    d.pop = 1;
    if (d.lean < 0.65) {
      this.spotted('Too early! Wait until they lean right out of the door.');
      return;
    }
    const perfect = d.lean >= 0.9;
    const scare = this.scare();
    d.shock = 1;
    this.shake.add(perfect ? 8 : 5);
    this.sfx.boom();
    this.env.haptic('heavy');
    this.fx.burst(180, 300, { count: perfect ? 40 : 20, colors: ['#ffffff', '#c8b8ff', '#ffe070'], speed: perfect ? 260 : 180, life: 0.8, size: 4 });
    if (scare < h.brave) {
      this.float(180, 236, 'Not scary enough!', '#ff9a8a', 22, true);
      d.shock = 0.3;
      d.phase = 'unfazed';
      d.t = 1.6;
      d.say = pick(LINES_NO);
      d.sayT = 1.5;
      this.sfx.nope();
      this.env.toast(`Not scary enough! They need 👻 ${short(h.brave)} and you have ${short(scare)}. Practise at your mirror.`);
      return;
    }
    this.float(180, 236, perfect ? 'PERFECT BOO!' : 'Boo!', perfect ? '#ffe070' : '#ffffff', perfect ? 26 : 22, true);
    d.perfect = perfect;
    d.phase = 'flee';
    d.t = 1.1;
    d.say = 'AAAAH!';
    d.sayT = 1.1;
    this.sfx.cheer();
    this.after(0.25, () => this.sfx.whistle());
  }

  spotted(msg) {
    const d = this.door;
    d.phase = 'slam';
    d.t = 1.2;
    d.say = pick(['I see you!', 'Off my porch!', 'Nice try!']);
    d.sayT = 1;
    this.sfx.wrong();
    this.env.haptic('error');
    this.env.toast(msg);
  }

  updateDoor(dt) {
    const d = this.door;
    d.pop = Math.max(0, d.pop - dt * 2.5);
    d.shock = Math.max(0, d.shock - dt * 1.2);
    d.sayT = Math.max(0, d.sayT - dt);
    if (d.phase === 'knock') {
      d.t -= dt;
      if (d.t <= 0) {
        d.phase = 'open';
        d.script = this.makeScript(1 + this.house.z * 0.5 + this.house.s * 0.5);
        d.st = 0;
        this.sfx.slip();
      }
    } else if (d.phase === 'open') {
      d.st += dt;
      const s = this.sample(d.script, d.st);
      d.open = s.open;
      d.lean = s.lean;
      if (!d.hidden && d.open > 0.25) this.spotted('They spotted you! Hold your finger down to stay hidden.');
      else if (s.end) {
        d.phase = 'idle';
        d.say = 'Hm… nobody there.';
        d.sayT = 1.2;
      }
    } else if (d.phase === 'slam') {
      d.open = Math.max(0, d.open - dt * 5);
      d.lean = Math.max(0, d.lean - dt * 5);
      if (d.open === 0 && d.t > 1) {
        this.sfx.thud();
        this.shake.add(4);
        d.t = 1;
      }
      d.t -= dt;
      if (d.t <= 0) d.phase = 'idle';
    } else if (d.phase === 'unfazed') {
      d.t -= dt;
      if (d.t < 0.6) {
        d.open = Math.max(0, d.open - dt * 2.5);
        d.lean = Math.max(0, d.lean - dt * 3);
      }
      if (d.t <= 0) {
        d.phase = 'idle';
        d.open = 0;
        d.lean = 0;
      }
    } else if (d.phase === 'flee') {
      d.t -= dt;
      d.lean = Math.max(0, d.lean - dt * 3);
      if (d.t <= 0) this.grab();
    }
  }

  // you've got the parcel: back out on the street, and the neighbour will be after you in a moment
  grab() {
    const h = this.house;
    const d = this.door;
    let tier = h.tier;
    if (d.perfect && Math.random() < 0.3) tier = Math.min(4, tier + 1);
    this.p.carry = { z: h.z, tier, box: boxOf(tier), h };
    this.p.x = h.x;
    this.p.y = h.y0 + 228;
    this.p.stun = 0;
    this.scene = 'walk';
    this.door = null;
    this.house = null;
    this.fade = 1;
    const head = (d.perfect ? 1.2 : 0.7) + clamp(Math.log10(this.scare() / h.brave), 0, 1) * 0.6;
    this.chaser = { h, x: h.x, y: h.y0 + 212, state: 'stun', t: head, face: 1, bob: 0 };
    this.banner = { title: 'RUN HOME!', sub: `You grabbed a ${BOXES[this.p.carry.box].name.toLowerCase()}!`, note: d.perfect ? 'Perfect scare: extra head start' : 'Get back through your gate', ok: true, t: 1.8 };
    this.sfx.pop(4);
    this.env.haptic('medium');
  }

  updateChaser(dt) {
    const c = this.chaser;
    if (!c) return;
    const p = this.p;
    c.bob += dt * (c.state === 'chase' ? 14 : 6);
    if (c.state === 'stun') {
      c.t -= dt;
      if (c.t <= 0) {
        c.state = 'chase';
        this.sfx.warn();
        this.env.haptic('medium');
        this.float(c.x, c.y - 52, pick(['Come back here!', 'My parcel!', 'Thief!', 'Hey!']), '#ffffff', 14);
      }
      if (!p.carry) c.state = 'back';
    } else if (c.state === 'chase') {
      if (!p.carry) {
        c.state = 'back';
        return;
      }
      this.moveChaser(c, p.x, p.y, this.chasePx(c.h) * dt);
      c.y = Math.min(c.y, YARD - 16);
      if (p.y > YARD - 6) {
        c.state = 'back';
        this.float(c.x, c.y - 50, 'Hmph!', '#ffffff', 15);
      } else if (dist(c.x, c.y, p.x, p.y) < 24 && p.stun <= 0) this.caught(c);
    } else {
      const hx = c.h.x;
      const hy = c.h.y0 + 212;
      if (Math.abs(c.y - (this.camY + 320)) > 760) {
        this.chaser = null;
        return;
      }
      this.moveChaser(c, hx, hy, 150 * dt);
      if (dist(c.x, c.y, hx, hy) < 4) this.chaser = null;
    }
  }

  moveChaser(c, tx, ty, step) {
    const dx = tx - c.x;
    const dy = ty - c.y;
    const l = Math.hypot(dx, dy);
    if (l < 0.01) return;
    const s = Math.min(step, l);
    const ox = c.x;
    const oy = c.y;
    slide(c, c.x + (dx / l) * s, c.y + (dy / l) * s, 10, this.solids);
    // stuck behind a house: go round it towards the middle of the street
    if (Math.hypot(c.x - ox, c.y - oy) < s * 0.3) slide(c, c.x + (c.x < 180 ? 1 : -1) * s, c.y, 10, this.solids);
    if (Math.abs(dx) > 2) c.face = dx > 0 ? 1 : -1;
  }

  caught(c) {
    const p = this.p;
    const it = p.carry;
    const a = Math.atan2(p.y - c.y, p.x - c.x);
    p.kx = Math.cos(a) * 320;
    p.ky = Math.sin(a) * 320 + 100;
    p.stun = 1.2;
    p.carry = null;
    this.shake.add(7);
    this.sfx.thud();
    this.env.haptic('error');
    this.float(p.x, p.y - 34, 'Got you!', '#ff9a8a', 15);
    this.burstAt(p.x, p.y, { count: 12, colors: ['#c89a5a', '#ffffff'], speed: 130, life: 0.5, size: 3 });
    if (c.h.spd > this.data.speed * BOXES[it.box].w) this.env.toast(`Caught! They’re faster than you (⚡${short(c.h.spd)}). Train on your treadmill, then try again.`);
    else this.env.toast('Caught! Run straight for your gate next time.');
    c.state = 'back';
  }

  deliver() {
    const p = this.p;
    const it = p.carry;
    const d = this.data;
    p.carry = null;
    it.h.cool = 22;
    d.steals++;
    d.far = Math.max(d.far, it.z);
    if (d.boxes.length >= PILE) {
      const v = this.rate(it) * 10;
      d.coins += v;
      this.float(p.x, p.y - 30, `+🪙${short(v)}`);
      this.sfx.coin();
      this.env.toast(`Your parcel pile is full, so you sold this one unopened for 🪙 ${short(v)}. Smash some open or buy more helpers.`);
      this.persist();
      return;
    }
    d.boxes.push({ z: it.z, tier: it.tier, box: it.box, hp: BOXES[it.box].hp, max: BOXES[it.box].hp });
    this.sfx.place(2);
    this.env.haptic('success');
    this.float(p.x, p.y - 34, 'Safe! 📦', '#ffffff', 15);
    this.burstAt(PAD.x, PAD.y, { count: 14, colors: ['#ffffff', '#c89a5a'], speed: 120, life: 0.5, size: 3 });
    this.persist();
  }

  /* ---------- opening parcels ---------- */

  smash() {
    const b = this.data.boxes[0];
    if (!b || this.state !== 'play') return;
    this.hit(b, true);
  }

  hit(b, you) {
    b.hp -= 1;
    this.boxShake = 0.15;
    const seen = this.camY + 700 > PAD.y;
    if (seen && (you || Math.random() < 0.5)) this.sfx.press();
    if (you) {
      this.env.haptic('light');
      this.burstAt(PAD.x + rand(-10, 10), PAD.y - 16, { count: 5, colors: ['#c89a5a', '#ffffff'], speed: 90, life: 0.35, size: 2.5 });
    }
    if (b.hp <= 0) this.open();
  }

  updateBoxes(dt) {
    const b = this.data.boxes[0];
    for (const h of this.helpers) h.hit = Math.max(0, h.hit - dt * 4);
    if (!b) {
      this.smashT = 0;
      return;
    }
    this.smashT += dt * this.data.helpers;
    let n = 0;
    while (this.smashT >= 1 && this.data.boxes[0] === b) {
      this.smashT -= 1;
      this.helpers[n++ % this.data.helpers].hit = 1;
      this.hit(b, false);
    }
  }

  open() {
    const d = this.data;
    const b = d.boxes.shift();
    const res = this.place(b);
    const [icon, name] = HOODS[b.z].items[b.tier];
    const tier = TIERS[b.tier];
    this.reveal = { icon, name, tier: b.tier, t: 1.8 };
    const seen = this.camY + 700 > PAD.y;
    if (seen) {
      this.sfx.smash(true);
      this.after(0.15, () => (b.tier >= 3 ? this.sfx.rare(b.tier) : this.sfx.powerup()));
    }
    this.burstAt(PAD.x, PAD.y - 16, { count: 26, colors: ['#ffffff', tier.col, '#c89a5a'], speed: 170, life: 0.7, size: 3.5 });
    if (res.bonus) this.env.toast(`New prize for your index: ${icon} ${name} (${tier.name})! +${short(res.bonus)} scare`);
    else if (res.replaced) this.env.toast(`${icon} ${name}! Your shelves were full, so you sold your ${this.itemName(res.replaced).toLowerCase()} for 🪙 ${short(res.sold)}.`);
    else if (res.slot < 0) this.env.toast(`${icon} ${name}! Your shelves are full of better prizes, so you sold it for 🪙 ${short(res.sold)}.`);
    else if (b.tier >= 3) this.env.toast(`${icon} ${tier.name} ${name}! +${rt(this.rate(b))} coins a second`);
    this.sync();
    this.persist();
  }

  updateShelves(dt) {
    const d = this.data;
    const show = this.scene === 'walk' && this.camY + 640 > SHELF_TOP;
    for (let i = 0; i < this.cap(); i++) {
      const it = d.slots[i];
      if (!it) continue;
      this.itemT[i] -= dt;
      if (this.itemT[i] <= 0) {
        this.itemT[i] = 3;
        if (show) this.float(SLOTS[i][0], SLOTS[i][1] - 24, `+${rt(this.rate(it) * 3)}`, '#ffe070', 11);
      }
    }
  }

  /* ---------- the shop and the index ---------- */

  openMenu(name) {
    this.menu = name;
    this.stick.up();
    this.keys.clear();
    this.p.moving = false;
    this.sfx.ui();
  }

  openShop() {
    this.openMenu('shop');
    this.renderShop();
  }

  tierRows(list, cur, id, desc) {
    const rows = [];
    for (let i = cur; i < Math.min(list.length, cur + 3); i++) {
      const t = list[i];
      const row = { id, icon: t.icon || '🪞', name: t.name, desc: desc(t) };
      if (i === cur) row.status = 'using';
      else if (i === cur + 1) {
        row.price = t.cost;
        row.can = this.data.coins >= t.cost;
      } else row.status = 'locked';
      rows.push(row);
    }
    if (cur === list.length - 1) rows[0].status = 'max';
    return rows;
  }

  renderShop() {
    const d = this.data;
    const shelf = d.shelf < SHELF_COST.length
      ? { id: 'shelf', icon: '🗄️', name: `More shelves (${this.cap() + 2} spots)`, desc: 'Room for two more prizes', price: SHELF_COST[d.shelf], can: d.coins >= SHELF_COST[d.shelf] }
      : { id: 'shelf', icon: '🗄️', name: `Shelves (${this.cap()} spots)`, desc: 'As many as fit', status: 'max' };
    const helper = d.helpers < 5
      ? { id: 'helper', icon: '😈', name: `Helper imp #${d.helpers + 1}`, desc: 'Smashes parcels open with the others', price: HELPER_COST[d.helpers - 1], can: d.coins >= HELPER_COST[d.helpers - 1] }
      : { id: 'helper', icon: '😈', name: 'Helper imps (5)', desc: 'A full crew', status: 'max' };
    const items = [];
    d.slots.forEach((it, i) => {
      if (it && i < this.cap()) items.push({ id: `sell${i}`, icon: HOODS[it.z].items[it.tier][0], name: `${TIERS[it.tier].name} ${this.itemName(it).toLowerCase()}`, desc: `+🪙${rt(this.rate(it))} a second`, label: `Sell 🪙${short(this.rate(it) * 20)}`, can: true, r: this.rate(it) });
    });
    items.sort((a, b) => a.r - b.r);
    const mult = COSTUMES[d.costume].mult;
    shopCard(this, {
      kicker: `🪙 ${short(d.coins)}  ·  👻 ${short(this.scare())}  ·  ⚡ ${short(d.speed)}`,
      title: 'Spooky shop',
      sections: [
        { title: 'Mirrors', note: `now +${short(MIRRORS[d.mirror].gain * mult)} scare a rep`, items: this.tierRows(MIRRORS, d.mirror, 'mirror', (t) => `+${short(t.gain)} scare a rep`) },
        { title: 'Costumes', note: 'multiply all your scare', items: this.tierRows(COSTUMES, d.costume, 'costume', (t) => `Scare ×${t.mult}`) },
        { title: 'Treadmills', note: `now +${short(TREADS[d.tread].gain * SHOES[d.shoe].mult)} a step`, items: this.tierRows(TREADS, d.tread, 'tread', (t) => `+${short(t.gain)} speed a step`).map((r) => ({ ...r, icon: '🏃' })) },
        { title: 'Sneakers', note: 'multiply every step', items: this.tierRows(SHOES, d.shoe, 'shoe', (t) => `Treadmill steps ×${t.mult}`) },
        { title: 'Yard', items: [helper, shelf] },
        { title: 'Sell prizes', note: 'make room for better ones', items },
      ],
      onBuy: (id) => this.buy(id),
      onClose: () => {
        this.menu = null;
      },
    });
  }

  buy(id) {
    const d = this.data;
    const pay = (cost) => {
      if (d.coins < cost) {
        this.sfx.nope();
        this.env.toast(`You need 🪙 ${short(cost)} for that`);
        return false;
      }
      d.coins -= cost;
      this.sfx.buy();
      this.env.haptic('medium');
      return true;
    };
    if (id === 'mirror' && d.mirror < MIRRORS.length - 1) {
      if (pay(MIRRORS[d.mirror + 1].cost)) d.mirror++;
    } else if (id === 'costume' && d.costume < COSTUMES.length - 1) {
      if (pay(COSTUMES[d.costume + 1].cost)) d.costume++;
    } else if (id === 'tread' && d.tread < TREADS.length - 1) {
      if (pay(TREADS[d.tread + 1].cost)) d.tread++;
    } else if (id === 'shoe' && d.shoe < SHOES.length - 1) {
      if (pay(SHOES[d.shoe + 1].cost)) d.shoe++;
    } else if (id === 'shelf' && d.shelf < SHELF_COST.length) {
      if (pay(SHELF_COST[d.shelf])) d.shelf++;
    } else if (id === 'helper' && d.helpers < 5) {
      if (pay(HELPER_COST[d.helpers - 1])) d.helpers++;
    } else if (id.startsWith('sell')) {
      const i = Number(id.slice(4));
      const it = d.slots[i];
      if (it) {
        d.coins += this.rate(it) * 20;
        d.slots[i] = null;
        this.sfx.coin();
      }
    }
    this.sync();
    this.persist();
    this.renderShop();
  }

  openIndex() {
    this.openMenu('book');
    const d = this.data;
    let found = 0;
    const html = HOODS.map((hood, z) => {
      const cells = hood.items.map(([icon, name], t) => {
        const f = d.index[`${z}-${t}`];
        if (f) found++;
        return `<div class="egg-cell${f ? '' : ' no'}" style="box-shadow:inset 0 -3px 0 ${TIERS[t].col}"><span>${f ? icon : '❔'}</span><small>${f ? name : TIERS[t].name}</small></div>`;
      }).join('');
      return `<div class="egg-zone"><div class="egg-zone-h"><span>${hood.name}</span><small>😱${short(hood.brave)} · ⚡${short(hood.spd)}</small></div><div class="egg-cells five">${cells}</div></div>`;
    }).join('');
    this.env.overlay.show({
      kicker: `${found} of ${NZ * 5} prizes found`,
      title: 'Prize index',
      text: 'Every new prize you unbox makes you scarier, and rarer ones help more. The coloured line shows how rare each one is.',
      html: `<div class="egg-index">${html}</div>`,
      buttons: [{ label: 'Done', primary: true, action: () => { this.menu = null; } }],
    });
  }

  /* ---------- drawing: the street ---------- */

  draw(ctx) {
    if (this.scene === 'door') this.drawDoor(ctx);
    else this.drawTown(ctx);
    for (const f of this.floats) if (f.scr) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.45)', lw: 3 });
    if (this.fade > 0) {
      ctx.fillStyle = `rgba(6,4,14,${this.fade})`;
      ctx.fillRect(-this.ex - 2, -this.ey - 2, this.W + this.ex * 2 + 4, this.H + this.ey * 2 + 4);
    }
  }

  drawTown(ctx) {
    const { W, H } = this;
    const cam = this.camY;
    this.fillScreen(HOODS[NZ - 1].ground);
    ctx.save();
    ctx.translate(0, -cam);
    const top = cam - this.ey - 40;
    const bot = cam + H + this.ey + 40;
    const L = -this.ex - 2;
    const FW = W + this.ex * 2 + 4;
    HOODS.forEach((hood, z) => {
      const y0 = this.y0(z);
      if (y0 + NH < top || y0 > bot) return;
      ctx.fillStyle = hood.ground;
      ctx.fillRect(L, Math.max(y0, top), FW, Math.min(y0 + NH, bot) - Math.max(y0, top));
    });
    for (let z = 0; z < NZ - 1; z++) {
      const y = this.y0(z);
      if (y < top - 30 || y > bot + 30) continue;
      const g = ctx.createLinearGradient(0, y - 24, 0, y + 24);
      g.addColorStop(0, HOODS[z + 1].ground);
      g.addColorStop(1, HOODS[z].ground);
      ctx.fillStyle = g;
      ctx.fillRect(L, y - 24, FW, 48);
    }
    // the street up the middle, and the paths to each door
    if (top < YARD) {
      const a = Math.max(top, 0);
      const b = Math.min(bot, YARD);
      ctx.fillStyle = '#4a4650';
      ctx.fillRect(150, a, 60, b - a);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let y = Math.floor(a / 24) * 24; y < b; y += 24) ctx.fillRect(150, y, 60, 2);
      ctx.fillStyle = 'rgba(255,230,160,0.35)';
      for (let y = Math.floor(a / 40) * 40; y < b; y += 40) ctx.fillRect(178, y, 4, 18);
    }
    for (let z = 0; z < NZ; z++) {
      const y0 = this.y0(z);
      if (y0 + NH < top || y0 > bot) continue;
      ctx.fillStyle = '#5a5660';
      ctx.fillRect(76, y0 + 222, 74, 14);
      ctx.fillRect(210, y0 + 222, 74, 14);
    }
    for (const d of this.decor) if (d.y > top - 40 && d.y < bot + 40) this.drawDecor(ctx, d);
    for (const h of this.houses) if (h.y0 + 240 > top && h.y0 + 40 < bot) this.drawHouse(ctx, h);
    for (let z = 0; z < NZ; z++) {
      const y = this.y0(z) + NH - 40;
      if (y > top && y < bot) this.drawSign(ctx, z, y);
      const ly = this.y0(z) + 300;
      if (ly > top - 80 && ly < bot + 80) this.drawLamp(ctx, ly);
    }
    if (bot > YARD - 40) this.drawYard(ctx);
    // people
    const p = this.p;
    const c = this.chaser;
    const showC = c && c.state !== 'stun' && c.y > top - 60 && c.y < bot + 60;
    if (showC && c.y < p.y) this.drawResident(ctx, c);
    this.drawPlayer(ctx);
    if (showC && c.y >= p.y) this.drawResident(ctx, c);
    this.drawWeather(ctx, top, bot);
    for (const f of this.floats) if (!f.scr) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.5)', lw: 3 });
    ctx.restore();
    this.drawUI(ctx);
  }

  drawDecor(ctx, d) {
    const { x, y, r, k } = d;
    switch (d.z) {
      case 0: // maple trees and leaf piles
        if (k < 0.55) {
          this.circle(x + 4, y + 6, 22 * r, 'rgba(0,0,0,0.2)');
          ctx.fillStyle = '#4a2a18';
          ctx.fillRect(x - 3, y, 6, 16 * r);
          this.circle(x, y - 4, 20 * r, ['#c8502a', '#d87a2a', '#b83a2a'][Math.floor(k * 30) % 3]);
          this.circle(x - 7 * r, y - 10 * r, 11 * r, 'rgba(255,190,90,0.35)');
        } else {
          for (let i = 0; i < 5; i++) this.circle(x + Math.cos(d.a + i) * 7, y + Math.sin(d.a + i) * 3, 4, ['#d8602a', '#e0a03a', '#b8402a'][i % 3]);
        }
        break;
      case 1: // pumpkins, some of them lit
        if (k < 0.7) {
          const s = 9 * r;
          ctx.fillStyle = '#e07a1a';
          ctx.beginPath();
          ctx.ellipse(x, y, s * 1.25, s, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,50,0,0.5)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(x, y, s * 0.45, s, 0, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = '#4a6a2a';
          ctx.fillRect(x - 1.5, y - s - 4, 3, 5);
          if (k < 0.3) {
            const fl = 0.7 + Math.sin(this.t * 9 + k * 50) * 0.3;
            ctx.fillStyle = `rgba(255,220,90,${fl})`;
            for (const sx of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(x + sx * 4 - 2.5, y - 1);
              ctx.lineTo(x + sx * 4 + 2.5, y - 1);
              ctx.lineTo(x + sx * 4, y - 5);
              ctx.fill();
            }
            ctx.fillRect(x - 5, y + 2, 10, 2.5);
          }
        } else {
          ctx.strokeStyle = '#8a7a3a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = -1; i <= 1; i++) {
            ctx.moveTo(x + i * 5, y + 4);
            ctx.lineTo(x + i * 6, y - 22 * r);
          }
          ctx.stroke();
        }
        break;
      case 2: // willows and ponds
        if (k < 0.45) {
          ctx.fillStyle = 'rgba(40,90,120,0.6)';
          ctx.beginPath();
          ctx.ellipse(x, y, 26 * r, 11 * r, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.15)';
          ctx.fillRect(x - 8, y - 2, 12, 1.5);
        } else {
          this.circle(x, y - 6, 18 * r, '#2e6a4a');
          ctx.strokeStyle = '#4a8a5a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = -3; i <= 3; i++) {
            ctx.moveTo(x + i * 5 * r, y - 10);
            ctx.quadraticCurveTo(x + i * 7 * r, y + 2, x + i * 6 * r + Math.sin(this.t + i) * 1.5, y + 12 * r);
          }
          ctx.stroke();
        }
        break;
      case 3: // dead trees and crows
        if (k < 0.6) {
          ctx.strokeStyle = '#1e1820';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y + 10);
          ctx.lineTo(x, y - 16 * r);
          ctx.moveTo(x, y - 6 * r);
          ctx.lineTo(x - 10 * r, y - 18 * r);
          ctx.moveTo(x, y - 10 * r);
          ctx.lineTo(x + 11 * r, y - 22 * r);
          ctx.stroke();
          ctx.lineCap = 'butt';
        } else {
          const hop = Math.max(0, Math.sin(this.t * 3 + k * 40)) * 2;
          ctx.fillStyle = '#121014';
          ctx.beginPath();
          ctx.ellipse(x, y - hop, 6, 4, 0, 0, TAU);
          ctx.fill();
          this.circle(x + 5, y - 3 - hop, 3, '#121014');
          ctx.fillStyle = '#e0a020';
          ctx.fillRect(x + 7, y - 3.5 - hop, 3, 1.5);
        }
        break;
      case 4: // rocks and bushes in the fog
        this.circle(x, y, 10 * r, k < 0.5 ? '#5a6470' : '#3a5048');
        this.circle(x - 4, y - 4, 5 * r, 'rgba(255,255,255,0.08)');
        break;
      case 5: // trimmed hedges
        if (k < 0.6) {
          this.panel(x - 16 * r, y - 7, 32 * r, 14, 6, '#24503a');
          this.panel(x - 14 * r, y - 7, 28 * r, 6, 3, 'rgba(255,255,255,0.08)');
        } else {
          ctx.fillStyle = '#24503a';
          ctx.fillRect(x - 2, y - 2, 4, 10);
          this.circle(x, y - 8, 9 * r, '#2a5a42');
        }
        break;
      case 6: // gravestones
        if (k < 0.75) {
          const w = 14 * r;
          const h = 18 * r;
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(x - w / 2 + 3, y - h + 4, w, h);
          ctx.fillStyle = '#7a7a84';
          ctx.beginPath();
          ctx.moveTo(x - w / 2, y);
          ctx.lineTo(x - w / 2, y - h + w / 2);
          ctx.arc(x, y - h + w / 2, w / 2, Math.PI, 0);
          ctx.lineTo(x + w / 2, y);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(x - w / 4, y - h * 0.55, w / 2, 1.5);
          ctx.fillRect(x - w / 4, y - h * 0.4, w / 2, 1.5);
        } else {
          ctx.fillStyle = '#6a6a74';
          ctx.fillRect(x - 2, y - 18 * r, 4, 18 * r);
          ctx.fillRect(x - 7, y - 13 * r, 14, 4);
        }
        break;
      default: // twisted trees and eyes in the dark
        if (k < 0.5) {
          ctx.strokeStyle = '#3a1e4a';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y + 8);
          ctx.quadraticCurveTo(x - 8, y - 6, x + 2, y - 20 * r);
          ctx.quadraticCurveTo(x + 10, y - 28 * r, x + 4, y - 34 * r);
          ctx.moveTo(x - 2, y - 8);
          ctx.quadraticCurveTo(x - 14, y - 14, x - 16 * r, y - 24 * r);
          ctx.stroke();
          ctx.lineCap = 'butt';
        } else {
          const blink = Math.sin(this.t * 1.3 + k * 60) > 0.94 ? 0.3 : 1;
          for (const s of [-1, 1]) {
            ctx.fillStyle = '#c8ff6a';
            ctx.beginPath();
            ctx.ellipse(x + s * 5, y, 2.6, 2.6 * blink, 0, 0, TAU);
            ctx.fill();
          }
        }
    }
  }

  drawHouse(ctx, h) {
    const x = h.x - 62;
    const w = 124;
    const top = h.y0 + 64;
    const wy = h.y0 + 112;
    const by = h.y0 + 200;
    const lit = h.cool <= 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + 7, wy + 8, w, by - wy);
    ctx.fillStyle = h.wall;
    ctx.fillRect(x, wy, w, by - wy);
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    for (let y = wy + 10; y < by; y += 12) ctx.fillRect(x, y, w, 2);
    // roof and chimney
    ctx.fillStyle = h.roof;
    ctx.fillRect(x + w - 36, top - 12, 14, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + w - 38, top - 14, 18, 5);
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(x - 8, wy + 4);
    ctx.lineTo(x + 20, top);
    ctx.lineTo(x + w - 20, top);
    ctx.lineTo(x + w + 8, wy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = 1; k < 4; k++) {
      const yy = top + ((wy + 4 - top) * k) / 4;
      const inset = 20 - (28 * k) / 4;
      ctx.moveTo(x + inset, yy);
      ctx.lineTo(x + w - inset, yy);
    }
    ctx.stroke();
    // windows
    for (const wx of [x + 12, x + w - 40]) {
      this.panel(wx - 2, wy + 14, 32, 30, 3, '#24180f');
      ctx.fillStyle = lit ? '#ffd870' : '#1a1a2c';
      ctx.fillRect(wx + 1, wy + 17, 26, 24);
      ctx.fillStyle = '#24180f';
      ctx.fillRect(wx + 13, wy + 17, 2, 24);
      ctx.fillRect(wx + 1, wy + 28, 26, 2);
    }
    // the door
    const dx = h.x - 15;
    const dy = by - 44;
    this.panel(dx - 3, dy - 3, 36, 47, 3, '#24180f');
    ctx.fillStyle = HOODS[h.z].door;
    ctx.fillRect(dx, dy, 30, 44);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dx + 5, dy + 5, 20, 14);
    ctx.strokeRect(dx + 5, dy + 24, 20, 15);
    this.circle(dx + 24, dy + 24, 2, '#ffd04a');
    this.circle(h.x, dy - 9, 3.5, lit ? '#ffe8a8' : '#4a4a50');
    // step, mat and the parcel waiting on the porch
    this.panel(h.x - 26, by, 52, 9, 2, '#7a7680');
    this.panel(h.x - 18, by + 10, 36, 9, 3, lit ? '#8a3a2a' : '#4a2a24');
    const carried = this.p.carry && this.p.carry.h === h;
    if (lit && !carried) this.drawBox(h.x + 32, by + 4, boxOf(h.tier), 0.75);
    // what it takes
    if (lit) {
      const okS = this.scare() >= h.brave;
      const okV = this.data.speed >= h.spd;
      this.panel(h.x - 47, top + 8, 46, 18, 9, okS ? '#3a9a58' : '#c8403a');
      this.text(`👻${short(h.brave)}`, h.x - 24, top + 17.5, { size: 10.5 });
      this.panel(h.x + 1, top + 8, 46, 18, 9, okV ? '#3a9a58' : '#c8403a');
      this.text(`⚡${short(h.spd)}`, h.x + 24, top + 17.5, { size: 10.5 });
    } else this.text(`💤 ${Math.ceil(h.cool)}s`, h.x, top + 18, { size: 12, color: 'rgba(255,255,255,0.75)' });
  }

  drawLights(ctx, top, bot) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const h of this.houses) {
      if (h.cool > 0 || h.y0 + 260 < top || h.y0 > bot) continue;
      const y = h.y0 + 147;
      const g = ctx.createRadialGradient(h.x, y, 2, h.x, y, 74);
      g.addColorStop(0, 'rgba(255,200,110,0.3)');
      g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(h.x - 74, y - 74, 148, 148);
    }
    ctx.restore();
  }

  drawLamp(ctx, y) {
    for (const x of [144, 216]) {
      ctx.fillStyle = '#1a1820';
      ctx.fillRect(x - 2, y - 36, 4, 38);
      this.circle(x, y - 38, 5, '#ffe8a8');
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(180, y - 20, 4, 180, y - 20, 90);
    g.addColorStop(0, 'rgba(255,220,140,0.18)');
    g.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(90, y - 110, 180, 180);
    ctx.restore();
  }

  drawWeather(ctx, top, bot) {
    this.drawLights(ctx, top, bot);
    // fog drifting over Foggy Heights
    const fy = this.y0(4);
    if (fy + NH > top && fy < bot) {
      for (let i = 0; i < 7; i++) {
        const x = ((this.t * (8 + i * 3) + i * 97) % 520) - 80;
        const y = fy + 30 + i * 55;
        ctx.fillStyle = 'rgba(210,220,235,0.12)';
        ctx.beginPath();
        ctx.ellipse(x, y, 90, 26, 0, 0, TAU);
        ctx.fill();
      }
    }
    // will-o'-wisps in Haunted Hollow
    const hy = this.y0(7);
    if (hy + NH > top && hy < bot) {
      for (let i = 0; i < 6; i++) {
        const x = 180 + Math.sin(this.t * 0.5 + i * 2.1) * 150;
        const y = hy + 40 + ((i * 67 + this.t * 6) % (NH - 60));
        const g = ctx.createRadialGradient(x, y, 1, x, y, 14);
        g.addColorStop(0, 'rgba(190,255,150,0.8)');
        g.addColorStop(1, 'rgba(190,255,150,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 14, y - 14, 28, 28);
      }
    }
  }

  drawSign(ctx, z, y) {
    const hood = HOODS[z];
    this.panel(76, y - 17, 208, 34, 10, 'rgba(14,10,26,0.88)', 'rgba(200,180,255,0.35)');
    ctx.fillStyle = '#2a2236';
    ctx.fillRect(176, y + 17, 8, 16);
    this.text(hood.name, 88, y, { size: 13, align: 'left', color: '#e8dcff' });
    const ok = this.scare() >= hood.brave;
    this.panel(214, y - 11, 62, 22, 11, ok ? '#3a9a58' : '#c8403a');
    this.text(`😱${short(hood.brave)}`, 245, y, { size: 11 });
  }

  drawBox(x, y, type, s = 1) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (type === 0) {
      this.panel(-13, -20, 26, 20, 2, '#c8945a', '#8a6030');
      ctx.fillStyle = '#e8d4a8';
      ctx.fillRect(-3, -20, 6, 20);
    } else if (type === 1) {
      this.panel(-15, -22, 30, 22, 2, '#a8783a', '#5a3a18');
      ctx.strokeStyle = '#5a3a18';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, -15);
      ctx.lineTo(13, -15);
      ctx.moveTo(-13, -7);
      ctx.lineTo(13, -7);
      ctx.moveTo(-13, -20);
      ctx.lineTo(13, -2);
      ctx.stroke();
    } else {
      this.panel(-15, -24, 30, 24, 4, '#6a7080', '#2a2e38');
      this.circle(0, -12, 6, '#c8ccd8', '#2a2e38', 1.5);
      ctx.strokeStyle = '#2a2e38';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(3, -16);
      ctx.stroke();
      ctx.fillStyle = '#ffd84a';
      ctx.fillRect(9, -20, 3, 6);
    }
    ctx.restore();
  }

  // the ghost costume, standing on (0, 0) and about 80 tall
  ghostBody(ctx, ci, pop = 0) {
    const c = COSTUMES[ci];
    const wob = Math.sin(this.t * 4) * 2;
    if (c.extra === 'ears') {
      ctx.fillStyle = '#5a3e26';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 20, -60);
        ctx.lineTo(s * 16, -90 + wob);
        ctx.lineTo(s * 4, -72);
        ctx.fill();
      }
    }
    ctx.save();
    if (c.extra === 'shadow') ctx.globalAlpha = 0.88;
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(-30, -70, 0, -78 + wob);
    ctx.quadraticCurveTo(30, -70, 26, 0);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(26 - i * 13 - 6, 8, 26 - (i + 1) * 13, 0);
    ctx.fill();
    ctx.strokeStyle = c.extra === 'shadow' ? 'rgba(200,120,255,0.5)' : 'rgba(0,0,0,0.15)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
    if (c.extra === 'pumpkin') {
      ctx.strokeStyle = 'rgba(150,60,0,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const s of [-12, 12]) {
        ctx.moveTo(s * 0.4, -76);
        ctx.quadraticCurveTo(s * 1.6, -40, s, 4);
      }
      ctx.stroke();
    } else if (c.extra === 'bones') {
      ctx.strokeStyle = '#e8e4f0';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(0, -2);
      for (let i = 0; i < 3; i++) {
        const y = -24 + i * 8;
        const w = 13 - i * 2;
        ctx.moveTo(-w, y + 2);
        ctx.quadraticCurveTo(0, y - 3, w, y + 2);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (c.extra === 'wraps') {
      ctx.strokeStyle = 'rgba(120,100,60,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = -74; y < 6; y += 9) {
        ctx.moveTo(-32, y);
        ctx.lineTo(32, y + 7);
      }
      ctx.stroke();
    } else if (c.extra === 'ears') {
      ctx.fillStyle = '#9a7a54';
      ctx.beginPath();
      ctx.ellipse(0, -30, 14, 20, 0, 0, TAU);
      ctx.fill();
    } else if (c.extra === 'shadow') {
      for (let i = 0; i < 4; i++) this.circle(Math.sin(this.t * 2 + i * 1.7) * 16, -20 - i * 14, 6, 'rgba(120,60,200,0.35)');
    }
    ctx.restore();
    if (c.extra === 'pumpkin') {
      ctx.fillStyle = '#4a6a2a';
      ctx.fillRect(-3, -86 + wob, 6, 10);
    }
    if (c.extra === 'crown') {
      ctx.fillStyle = '#ffd84a';
      ctx.beginPath();
      ctx.moveTo(-14, -72 + wob);
      ctx.lineTo(-14, -88 + wob);
      ctx.lineTo(-7, -80 + wob);
      ctx.lineTo(0, -92 + wob);
      ctx.lineTo(7, -80 + wob);
      ctx.lineTo(14, -88 + wob);
      ctx.lineTo(14, -72 + wob);
      ctx.fill();
      this.circle(0, -80 + wob, 2.5, '#ff4a6a');
    }
    // eyes and mouth
    const ey = -52 + wob * 0.5;
    const big = pop > 0.3;
    ctx.fillStyle = c.eye;
    if (c.extra === 'pumpkin') {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 9 - 6, ey + 4);
        ctx.lineTo(s * 9 + 6, ey + 4);
        ctx.lineTo(s * 9, ey - (big ? 9 : 6));
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(-12, -36);
      for (let i = 0; i <= 6; i++) ctx.lineTo(-12 + i * 4, -36 + (i % 2 ? 4 : 0) + (big ? 4 : 0));
      ctx.lineTo(12, -30 + (big ? 6 : 0));
      ctx.lineTo(-12, -30 + (big ? 6 : 0));
      ctx.fill();
      return;
    }
    if (c.extra === 'shadow' || c.extra === 'crown') {
      for (const s of [-1, 1]) this.circle(s * 9, ey, 8, c.extra === 'shadow' ? 'rgba(255,70,100,0.35)' : 'rgba(255,224,112,0.3)');
      ctx.fillStyle = c.eye;
    }
    ctx.beginPath();
    ctx.ellipse(-9, ey, 5, big ? 8 : 6, 0, 0, TAU);
    ctx.ellipse(9, ey, 5, big ? 8 : 6, 0, 0, TAU);
    ctx.fill();
    if (big) this.circle(0, -34, 7, c.extra === 'bones' || c.extra === 'shadow' ? '#000000' : '#1a1440');
    if (c.extra === 'ears' && big) {
      ctx.fillStyle = '#ffffff';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 5 - 2, -38);
        ctx.lineTo(s * 5 + 2, -38);
        ctx.lineTo(s * 5, -31);
        ctx.fill();
      }
    }
  }

  drawPlayer(ctx) {
    const p = this.p;
    const moving = p.moving || this.training === 'tread';
    const hop = moving ? Math.abs(Math.sin(p.bob)) * 3 : Math.sin(this.t * 3) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y + 10 - hop);
    if (p.stun > 0) ctx.rotate(Math.sin(p.stun * 20) * 0.3);
    const s = 0.42 * (1 + (this.training === 'mirror' ? this.pose * 0.25 : 0));
    ctx.scale(s * (p.face < 0 ? -1 : 1), s);
    this.ghostBody(ctx, this.data.costume, this.training === 'mirror' ? this.pose : 0);
    ctx.restore();
    if (p.carry) this.drawBox(p.x, p.y - 26 - hop + Math.sin(this.t * 8), p.carry.box, 0.9);
    if (p.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.t * 6 + (i * TAU) / 3;
        this.text('★', p.x + Math.cos(a) * 14, p.y - 26 + Math.sin(a) * 4, { size: 10, color: '#ffe070' });
      }
    }
    if (this.training === 'tread') {
      for (let i = 0; i < 3; i++) {
        const ph = (this.t * 3 + i / 3) % 1;
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - ph)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - 10 + i * 10, p.y + 16 + ph * 16);
        ctx.lineTo(p.x - 10 + i * 10, p.y + 26 + ph * 16);
        ctx.stroke();
      }
    }
  }

  drawResident(ctx, c) {
    const h = c.h;
    const run = c.state === 'chase';
    const sw = Math.sin(c.bob);
    const x = c.x;
    const y = c.y;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 13, 5, 0, 0, TAU);
    ctx.fill();
    if (run) this.circle(x, y + 8, 22, null, 'rgba(255,80,60,0.55)', 2.5);
    ctx.strokeStyle = h.pj;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 2);
    ctx.lineTo(x - 4 + sw * 5, y + 10);
    ctx.moveTo(x + 4, y - 2);
    ctx.lineTo(x + 4 - sw * 5, y + 10);
    ctx.stroke();
    ctx.fillStyle = h.pj;
    ctx.beginPath();
    ctx.ellipse(x, y - 12, 10, 13, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = h.skin;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 18);
    ctx.lineTo(x - 14, y - 20 - (run ? 8 + sw * 4 : 0));
    ctx.moveTo(x + 9, y - 18);
    ctx.lineTo(x + 14, y - 20 - (run ? 8 - sw * 4 : 0));
    ctx.stroke();
    ctx.lineCap = 'butt';
    this.circle(x, y - 31, 9, h.skin);
    ctx.fillStyle = h.hair;
    ctx.beginPath();
    ctx.arc(x, y - 33, 9.5, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    for (const s of [-1, 1]) this.circle(x + s * 3.5 + c.face, y - 31, 1.6, '#1a1a1a');
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 6 + c.face, y - 36);
    ctx.lineTo(x - 1 + c.face, y - 34);
    ctx.moveTo(x + 6 + c.face, y - 36);
    ctx.lineTo(x + 1 + c.face, y - 34);
    ctx.stroke();
    if (run) this.circle(x + c.face, y - 26, 2.2, '#5a1a1a');
    this.text(`⚡${short(h.spd)}`, x, y + 26, { size: 10, color: '#ffffff', alpha: 0.85, stroke: 'rgba(0,0,0,0.5)', lw: 3 });
  }

  /* ---------- drawing: your yard ---------- */

  drawYard(ctx) {
    const L = -this.ex - 2;
    const FW = this.W + this.ex * 2 + 4;
    ctx.fillStyle = '#2e4632';
    ctx.fillRect(L, YARD, FW, WH - YARD + this.ey + 60);
    ctx.fillStyle = 'rgba(120,170,100,0.12)';
    for (let i = 0; i < 46; i++) ctx.fillRect(((i * 97) % 380) - 10, YARD + 14 + ((i * 53) % 600), 9, 2);
    const glow = 0.3 + Math.sin(this.t * 3) * 0.12;
    ctx.fillStyle = `rgba(170,140,255,${glow})`;
    ctx.fillRect(L, YARD - 5, FW, 10);
    for (let x = -this.ex; x < this.W + this.ex; x += 20) {
      if (x > 120 && x < 240) continue;
      ctx.fillStyle = '#cfc6d8';
      ctx.beginPath();
      ctx.moveTo(x - 4, YARD + 22);
      ctx.lineTo(x - 4, YARD + 6);
      ctx.lineTo(x, YARD + 1);
      ctx.lineTo(x + 4, YARD + 6);
      ctx.lineTo(x + 4, YARD + 22);
      ctx.fill();
    }
    ctx.fillStyle = '#cfc6d8';
    ctx.fillRect(L, YARD + 10, 122 - L, 3);
    ctx.fillRect(238, YARD + 10, FW, 3);
    this.text('YOUR YARD · SAFE', 180, YARD + 20, { size: 10, color: 'rgba(220,210,255,0.6)' });
    ctx.fillStyle = 'rgba(90,80,100,0.45)';
    ctx.fillRect(150, YARD + 30, 60, SHELF_TOP - YARD - 40);
    this.drawMirror(ctx);
    this.drawTreadmill(ctx);
    this.drawStall(ctx);
    this.drawPad(ctx);
    this.circle(BOOK.x, BOOK.y + 40, 20, 'rgba(200,180,255,0.25)', 'rgba(220,200,255,0.6)', 2);
    this.panel(BOOK.x - 16, BOOK.y - 16, 32, 26, 5, '#5a3a6a');
    this.text('📖', BOOK.x, BOOK.y - 4, { size: 20 });
    this.text('INDEX', BOOK.x, BOOK.y + 40, { size: 10, color: '#e8dcff' });
    this.drawShelves(ctx);
  }

  drawMirror(ctx) {
    const m = MIRRORS[this.data.mirror];
    const f = MIRROR_FRAME;
    this.panel(MIRROR.x - 18, MIRROR.y - 30, MIRROR.w + 36, 20, 6, '#14101e');
    this.text(`+${short(m.gain * COSTUMES[this.data.costume].mult)}/rep`, MIRROR.x + MIRROR.w / 2, MIRROR.y - 20, { size: 11, color: m.col });
    this.panel(f.x, f.y + 6, f.w, f.h - 6, 10, '#5a3a22', m.col);
    const g = ctx.createLinearGradient(MIRROR.x, MIRROR.y, MIRROR.x + MIRROR.w, MIRROR.y + MIRROR.h);
    g.addColorStop(0, '#9ab0d0');
    g.addColorStop(1, '#3a4a68');
    this.panel(MIRROR.x, MIRROR.y + 6, MIRROR.w, MIRROR.h - 2, 6, g);
    // your reflection practising
    ctx.save();
    ctx.beginPath();
    ctx.rect(MIRROR.x, MIRROR.y + 6, MIRROR.w, MIRROR.h - 2);
    ctx.clip();
    if (this.training === 'mirror' || (this.p.carry === null && dist(this.p.x, this.p.y, MAT.x + MAT.w / 2, MAT.y + MAT.h / 2) < 60)) {
      ctx.save();
      ctx.translate(MIRROR.x + MIRROR.w / 2, MIRROR.y + MIRROR.h + 6);
      const s = 0.62 * (1 + this.pose * 0.3);
      ctx.scale(-s, s);
      ctx.globalAlpha = 0.85;
      this.ghostBody(ctx, this.data.costume, this.pose);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(MIRROR.x + 10, MIRROR.y + 6);
    ctx.lineTo(MIRROR.x + 28, MIRROR.y + 6);
    ctx.lineTo(MIRROR.x, MIRROR.y + 40);
    ctx.lineTo(MIRROR.x, MIRROR.y + 22);
    ctx.fill();
    ctx.restore();
    if (this.data.mirror === 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MIRROR.x + 50, MIRROR.y + 10);
      ctx.lineTo(MIRROR.x + 40, MIRROR.y + 34);
      ctx.lineTo(MIRROR.x + 52, MIRROR.y + 50);
      ctx.stroke();
    }
    // the practice rug
    this.panel(MAT.x, MAT.y, MAT.w, MAT.h, 10, this.training === 'mirror' ? 'rgba(200,140,255,0.45)' : 'rgba(150,110,200,0.3)', 'rgba(220,190,255,0.5)');
    if (this.training !== 'mirror' && !this.p.carry && dist(this.p.x, this.p.y, MAT.x + 40, MAT.y + 28) < 150) {
      this.text('Practise', MAT.x + MAT.w / 2, MAT.y + 20, { size: 11, color: 'rgba(255,255,255,0.7)' });
      this.text('scaring', MAT.x + MAT.w / 2, MAT.y + 36, { size: 11, color: 'rgba(255,255,255,0.7)' });
    }
  }

  drawTreadmill(ctx) {
    const t = TREADS[this.data.tread];
    const { x, y, w, h } = TREAD;
    this.panel(x - 6, y - 30, w + 12, h + 36, 12, '#2a2a34', t.col);
    this.panel(x - 2, y - 26, w + 4, 22, 6, '#14141a');
    this.text(`+${short(t.gain * SHOES[this.data.shoe].mult)}/step`, x + w / 2, y - 15, { size: 11, color: t.col });
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#1e1e26';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    const off = this.belt % 16;
    for (let yy = y - 16 + off; yy < y + h; yy += 16) ctx.fillRect(x, yy, w, 4);
    ctx.restore();
    this.panel(x - 6, y + h - 2, w + 12, 8, 4, t.col);
    if (this.training !== 'tread' && !this.p.carry && dist(this.p.x, this.p.y, x + w / 2, y + h / 2) < 150) {
      this.text('Stand here', x + w / 2, y + h / 2 - 8, { size: 11, color: 'rgba(255,255,255,0.6)' });
      this.text('& tap!', x + w / 2, y + h / 2 + 8, { size: 11, color: 'rgba(255,255,255,0.6)' });
    }
  }

  drawStall(ctx) {
    const { x, y, w, h } = STALL;
    this.panel(x, y + 18, w, h - 18, 6, '#4a3060', '#2a1a3a');
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ff8a2a' : '#6a3a9a';
      ctx.fillRect(x + (i * w) / 6, y, w / 6, 20);
    }
    this.panel(x + 12, y + 28, w - 24, 22, 6, '#f0e6ff');
    this.text('🎭 SHOP', x + w / 2, y + 40, { size: 12, color: '#3a1a5a' });
    this.circle(SHOP_MAT.x, SHOP_MAT.y, 22, 'rgba(255,210,90,0.35)', 'rgba(255,230,140,0.85)', 2);
    this.text('🪙', SHOP_MAT.x, SHOP_MAT.y, { size: 16 });
  }

  drawPad(ctx) {
    const d = this.data;
    this.circle(PAD.x, PAD.y, 34, 'rgba(40,30,60,0.55)', 'rgba(200,170,255,0.35)', 2);
    const n = d.boxes.length;
    // the pile waiting behind
    for (let i = n - 1; i >= 1; i--) {
      const b = d.boxes[i];
      const k = i - 1;
      this.drawBox(PAD.x + (k % 2 ? 24 : -24) + (k > 1 ? (k % 2 ? 8 : -8) : 0), PAD.y + 8 - Math.floor(k / 2) * 10, b.box, 0.6);
    }
    const b = d.boxes[0];
    if (b) {
      const sh = this.boxShake > 0 ? Math.sin(this.t * 80) * 3 : 0;
      this.drawBox(PAD.x + sh, PAD.y + 2, b.box, 1.1);
      const f = b.hp / b.max;
      this.panel(PAD.x - 24, PAD.y - 42, 48, 8, 4, 'rgba(0,0,0,0.5)');
      this.panel(PAD.x - 23, PAD.y - 41, 46 * f, 6, 3, f > 0.5 ? '#7ae08a' : f > 0.25 ? '#ffd84a' : '#ff6a5a');
    } else {
      this.text('Parcels', PAD.x, PAD.y - 6, { size: 10, color: 'rgba(220,210,255,0.5)' });
      this.text('go here', PAD.x, PAD.y + 7, { size: 10, color: 'rgba(220,210,255,0.5)' });
    }
    for (let i = 0; i < d.helpers; i++) {
      const hp = this.helpers[i];
      const a = hp.a + this.t * (b ? 0.6 : 0.3);
      const rr = b ? 30 - hp.hit * 10 : 40;
      const x = PAD.x + Math.cos(a) * rr;
      const y = PAD.y + Math.sin(a) * rr * 0.55 - Math.abs(Math.sin(this.t * 6 + hp.hop)) * (b ? 6 : 2);
      this.text('😈', x, y, { size: 16 });
    }
    if (n > 1) this.text(`+${n - 1} waiting`, PAD.x, PAD.y + 30, { size: 10, color: 'rgba(255,255,255,0.7)' });
    if (this.reveal) {
      const r = this.reveal;
      const k = 1 - r.t / 1.8;
      const y = PAD.y - 40 - Math.min(1, k * 3) * 26;
      const a = Math.min(1, r.t * 2);
      const col = TIERS[r.tier].col;
      const g = ctx.createRadialGradient(PAD.x, y, 2, PAD.x, y, 34);
      g.addColorStop(0, `${col}aa`);
      g.addColorStop(1, `${col}00`);
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.fillRect(PAD.x - 34, y - 34, 68, 68);
      ctx.globalAlpha = 1;
      this.text(r.icon, PAD.x, y, { size: 30 + Math.min(1, k * 4) * 6, alpha: a });
      this.text(`${TIERS[r.tier].name} ${r.name}`, PAD.x, y + 30, { size: 12, color: col, alpha: a, stroke: 'rgba(0,0,0,0.6)', lw: 3 });
    }
  }

  drawShelves(ctx) {
    const d = this.data;
    const bottom = WH - 12;
    this.panel(14, SHELF_TOP, 332, bottom - SHELF_TOP, 14, 'rgba(70,46,30,0.75)', '#8a5e3a');
    const inc = this.income();
    this.panel(100, SHELF_TOP - 28, 160, 24, 12, 'rgba(14,10,26,0.85)');
    this.text(inc ? `Shelves · +🪙${rt(inc)}/s` : 'Your prize shelves', 180, SHELF_TOP - 16, { size: 11, color: '#ffe8b0' });
    this.text(`${this.itemCount()}/${this.cap()}`, 320, SHELF_TOP + 14, { size: 10, color: 'rgba(255,232,176,0.7)' });
    for (let r = 0; r < 4; r++) {
      const y = SHELF_TOP + 46 + r * 62 + 20;
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(22, y, 316, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(22, y + 6, 316, 3);
    }
    for (let i = 0; i < SLOTS.length; i++) {
      const [x, y] = SLOTS[i];
      if (i >= this.cap()) {
        if (i < this.cap() + 2) this.text('🔒', x, y + 4, { size: 12, alpha: 0.45 });
        continue;
      }
      const it = d.slots[i];
      if (!it) {
        this.circle(x, y + 2, 16, 'rgba(0,0,0,0.15)');
        continue;
      }
      const t = TIERS[it.tier];
      if (it.tier >= 2) {
        const g = ctx.createRadialGradient(x, y, 3, x, y, 24);
        g.addColorStop(0, `${t.col}99`);
        g.addColorStop(1, `${t.col}00`);
        ctx.fillStyle = g;
        ctx.fillRect(x - 24, y - 24, 48, 48);
      }
      const bob = it.tier === 4 ? Math.sin(this.t * 3 + i) * 2 : 0;
      this.text(HOODS[it.z].items[it.tier][0], x, y + bob, { size: 24 });
      this.panel(x - 12, y + 15, 24, 4, 2, t.col);
    }
  }

  drawUI(ctx) {
    const { W, H } = this;
    const p = this.p;
    const mx = W - 8;
    const my = 64;
    const mh = 470;
    const sy = (y) => my + (clamp(y, 0, WH) / WH) * mh;
    for (let z = 0; z < NZ; z++) {
      ctx.fillStyle = HOODS[z].ground;
      ctx.fillRect(mx - 3, sy(this.y0(z)), 6, sy(this.y0(z) + NH) - sy(this.y0(z)));
    }
    ctx.fillStyle = '#5a8a5a';
    ctx.fillRect(mx - 3, sy(YARD), 6, sy(WH) - sy(YARD));
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx - 5, sy(this.camY), 10, sy(this.camY + H) - sy(this.camY));
    const c = this.chaser;
    if (c && c.state === 'chase') this.circle(mx, sy(c.y), 3, '#ff4a3a');
    this.circle(mx, sy(p.y), 3.5, '#d8c8ff', '#ffffff', 1.5);
    if (this.state === 'play' && p.carry) {
      const chasing = c && c.state === 'chase';
      if (chasing) {
        const pulse = 0.25 + Math.sin(this.t * 8) * 0.12;
        const vg = ctx.createRadialGradient(180, 320, 200, 180, 320, 420);
        vg.addColorStop(0, 'rgba(255,40,30,0)');
        vg.addColorStop(1, `rgba(255,40,30,${pulse})`);
        ctx.fillStyle = vg;
        ctx.fillRect(-this.ex, -this.ey, W + this.ex * 2, H + this.ey * 2);
        this.panel(40, 52, 272, 52, 16, 'rgba(30,8,8,0.8)');
        this.text('😡 The neighbour is chasing you!', 176, 68, { size: 13 });
        const faster = this.chasePx(c.h) > this.myPx() + 0.5;
        this.text(`They ⚡${short(c.h.spd)}  ·  You ⚡${short(this.myStat())}${faster ? '  · they’re faster!' : ''}`, 176, 88, { size: 11, color: faster ? '#ff9a8a' : '#9af0b0' });
      } else if (c && c.state === 'stun') {
        this.panel(60, 52, 232, 34, 16, 'rgba(14,10,26,0.8)');
        this.text(`They’ll come out in ${c.t.toFixed(1)}s!`, 176, 69, { size: 13, color: '#ffe070' });
      }
      this.panel(110, 594, 140, 30, 15, chasing ? 'rgba(30,8,8,0.75)' : 'rgba(14,10,26,0.7)');
      this.text(`Run home ⬇ ${Math.max(0, Math.round((YARD - p.y) / 10))}m`, 180, 609, { size: 12, color: '#ffe8b0' });
    }
    if (this.banner && !(c && c.state === 'chase')) {
      const b = this.banner;
      const a = Math.min(1, b.t * 2, (2.8 - b.t) * 4);
      ctx.globalAlpha = a;
      this.panel(30, 120, 300, 76, 16, 'rgba(14,10,26,0.82)');
      ctx.globalAlpha = 1;
      this.text(b.title, 180, 140, { size: 20, alpha: a });
      this.text(b.sub, 180, 162, { size: 12, color: '#e8dcff', alpha: a });
      this.text(b.note, 180, 181, { size: 12, color: b.ok ? '#9af0b0' : '#ff9a8a', alpha: a });
    }
    if (this.state === 'play' && !this.menu) this.stick.draw(this, 'rgba(230,220,255,0.55)');
  }

  /* ---------- drawing: the doorstep ---------- */

  sky(top, bottom) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, [top, bottom]));
    for (let i = 0; i < 30; i++) {
      const x = (i * 83) % 360;
      const y = ((i * 47) % 140) - 20;
      const tw = (Math.sin(this.t * 2 + i) + 1) / 2;
      this.circle(x, y, 1 + (i % 3) * 0.4, `rgba(255,255,255,${0.3 + tw * 0.5})`);
    }
  }

  drawDoor(ctx) {
    const h = this.house;
    const d = this.door;
    this.sky('#120e30', '#241c48');
    // the front of the house
    ctx.fillStyle = h.wall;
    ctx.fillRect(-this.ex - 2, 150, this.W + this.ex * 2 + 4, 330);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-this.ex - 2, 150, this.W + this.ex * 2 + 4, 330);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 160; y < 440; y += 18) ctx.fillRect(-this.ex - 2, y, this.W + this.ex * 2 + 4, 3);
    ctx.fillStyle = h.roof;
    ctx.fillRect(-this.ex - 2, 132, this.W + this.ex * 2 + 4, 24);
    // porch light
    const glow = ctx.createRadialGradient(180, 200, 4, 180, 200, 150);
    glow.addColorStop(0, 'rgba(255,220,130,0.45)');
    glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(20, 60, 320, 300);
    this.circle(180, 200, 9, '#ffe8a8');
    // window
    this.panel(262, 250, 70, 64, 6, '#3a2a20');
    this.panel(267, 255, 60, 54, 4, d.phase === 'flee' ? '#ffffff' : '#ffe08a');
    ctx.fillStyle = '#3a2a20';
    ctx.fillRect(296, 255, 3, 54);
    ctx.fillRect(267, 280, 60, 3);
    // porch floor
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(-this.ex - 2, 440, this.W + this.ex * 2 + 4, 40);
    ctx.fillStyle = HOODS[h.z].ground;
    ctx.fillRect(-this.ex - 2, 480, this.W + this.ex * 2 + 4, 200 + this.ey);
    // doorway: the door swings open to the right, the inside is dark
    const DX = 130;
    const DW = 100;
    const DY = 230;
    const DH = 210;
    this.panel(DX - 8, DY - 8, DW + 16, DH + 8, 4, '#3a2a20');
    ctx.fillStyle = '#0e0a14';
    ctx.fillRect(DX, DY, DW, DH);
    if (d.open > 0.02 || d.phase === 'flee') this.drawNeighbour(ctx, h, d, DX, DY, DW);
    const doorW = DW * (1 - d.open * 0.82);
    ctx.fillStyle = HOODS[h.z].door;
    ctx.fillRect(DX + DW - doorW, DY, doorW, DH);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(DX + DW - doorW, DY, doorW, DH);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(DX + DW - doorW + 8, DY + 14, doorW - 16, 80);
    ctx.strokeRect(DX + DW - doorW + 8, DY + 110, doorW - 16, 84);
    this.circle(DX + DW - doorW + 12, DY + 110, 3.5, '#ffd04a');
    // the parcel on the mat
    this.panel(146, 444, 68, 8, 3, '#8a3a2a');
    if (d.phase !== 'flee' || d.t > 0.5) this.drawBox(180, 446, boxOf(h.tier), 1.4);
    // the bush you hide behind, and you
    this.drawGhost(ctx, d);
    for (const [bx, by, br] of [[42, 438, 34], [82, 432, 38], [118, 444, 26], [20, 452, 24]]) this.circle(bx, by, br, '#2f6a3a');
    for (const [bx, by, br] of [[52, 426, 16], [88, 420, 18]]) this.circle(bx, by, br, '#3c7e48');
    // what it takes to scare them
    const scare = this.scare();
    const ok = scare >= h.brave;
    this.panel(24, 84, 312, 46, 14, 'rgba(0,0,0,0.5)');
    this.text(`${HOODS[h.z].name} · ${h.s ? 'big house' : 'house'}`, 180, 98, { size: 11, color: '#d8ccff' });
    this.text(`Bravery 😱${short(h.brave)}   ·   Your scare 👻${short(scare)}`, 180, 116, { size: 13, color: ok ? '#9af0b0' : '#ff9a8a' });
    // speech
    if (d.sayT > 0 && d.say) {
      const w = Math.max(110, d.say.length * 8);
      this.panel(180 - w / 2, 160 - 16, w, 32, 12, '#ffffff');
      this.text(d.say, 180, 160, { size: 13, color: '#1a1440' });
    }
    // what to do
    let tip = '';
    if (d.phase === 'idle') tip = 'Tap the door to knock';
    else if (d.phase === 'knock') tip = d.hidden ? 'Shh… someone’s coming' : 'Press and HOLD to hide!';
    else if (d.phase === 'open') tip = d.hidden ? 'Let go when they lean right out!' : '';
    if (tip) {
      this.panel(40, 500, 280, 40, 20, d.phase === 'knock' && !d.hidden ? '#8a5ad8' : 'rgba(0,0,0,0.5)');
      this.text(tip, 180, 521, { size: 15 });
    }
    if (!ok && (d.phase === 'idle' || d.phase === 'knock')) this.text('Too brave for you! Practise at your mirror.', 180, 556, { size: 12, color: '#ff9a8a' });
  }

  drawNeighbour(ctx, h, d, DX, DY, DW) {
    const fleeing = d.phase === 'flee';
    const lean = d.lean;
    const shock = d.shock;
    const bodyX = DX + 34 + DW * 0.2 * d.open;
    const away = fleeing ? Math.min(1, (1.1 - d.t) * 1.8) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(DX - 80, DY - 40, DW + 80, 260);
    ctx.clip();
    ctx.globalAlpha = 1 - away;
    // body in pyjamas
    ctx.fillStyle = h.pj;
    ctx.beginPath();
    ctx.ellipse(bodyX, DY + 150, 30, 62, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 3; i++) this.circle(bodyX - 6, DY + 118 + i * 22, 2.5, '#ffffff');
    // head leans out of the doorway towards the bush
    const hx = bodyX - lean * 62 + Math.sin(this.t * 30) * shock * 3;
    const hy = DY + 66 + lean * 18 - shock * 18;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-lean * 0.35);
    this.circle(0, 0, 24, h.skin);
    ctx.fillStyle = h.hair;
    if (h.hairStyle === 0) {
      ctx.beginPath();
      ctx.arc(0, -4, 24, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
    } else if (h.hairStyle === 1) {
      this.circle(0, -26, 9, h.hair);
      ctx.beginPath();
      ctx.arc(0, -4, 24, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
    } else if (h.hairStyle === 2) {
      for (let i = -2; i <= 2; i++) this.circle(i * 9, -20 + Math.abs(i) * 3, 9, h.hair);
    } else {
      ctx.fillStyle = '#e04a5a';
      ctx.beginPath();
      ctx.moveTo(-22, -8);
      ctx.lineTo(18, -34);
      ctx.lineTo(22, -8);
      ctx.fill();
      this.circle(18, -34, 5, '#ffffff');
    }
    if (shock > 0.2) {
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = h.hair;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(i * 7, -22);
        ctx.lineTo(i * 10, -36 - shock * 6);
        ctx.stroke();
      }
    }
    // face
    const look = lean > 0.6 && !shock ? Math.sin(this.t * 3) * 3 - 2 : -2;
    const eyeR = shock > 0.2 ? 6.5 : 5;
    for (const s of [-1, 1]) {
      this.circle(s * 9, 0, eyeR, '#ffffff');
      this.circle(s * 9 + look, 0, shock > 0.2 ? 2 : 2.6, '#1a1a1a');
    }
    if (h.glasses) {
      for (const s of [-1, 1]) this.circle(s * 9, 0, 8, null, '#2a2a2a', 2);
      ctx.strokeStyle = '#2a2a2a';
      ctx.beginPath();
      ctx.moveTo(-1, 0);
      ctx.lineTo(1, 0);
      ctx.stroke();
    }
    if (d.phase === 'unfazed') {
      // a smug grin
      ctx.strokeStyle = '#5a2a2a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 8, 8, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (shock > 0.2 || fleeing) this.circle(0, 12, 6 + shock * 2, '#5a1a1a');
    else {
      ctx.strokeStyle = '#5a2a2a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(6, 12);
      ctx.stroke();
    }
    ctx.restore();
    this.circle(DX + DW * 0.18 * d.open + 6, DY + 110, 7, h.skin);
    ctx.restore();
  }

  drawGhost(ctx, d) {
    const hide = d.hidden;
    const pop = d.pop;
    const x = 78 + (hide ? 0 : 10);
    const base = hide ? 470 : 440;
    const s = 1 + pop * 0.35;
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(s, s);
    this.ghostBody(ctx, this.data.costume, pop);
    ctx.restore();
  }
}
