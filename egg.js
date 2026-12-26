// egg.js — Egg Heist
// A walk-around egg-stealing farm. You're a masked kid in a hoodie and a cap. Your farm sits at the bottom of a long trail through nine wild places, from a sunny
// meadow up to a starfield. In each one a guardian sleeps beside its nests. Grab an egg and the guardian wakes up and
// chases you all the way home, and the further out it lives the faster it runs. Train on your treadmill to get faster
// than them, then carry the eggs back to your pen. Eggs hatch into pets (some big, some golden, diamond or even
// rainbow) that earn coins every second, even while you're away. Coins buy better treadmills, running shoes, a bigger
// pen and a guard dog for the raccoon that sneaks in to steal eggs. Everything is saved.
import { Game, TAU, clamp, rand, dist, roundRectPath } from './kit.js';
import { short, Stick, keyVec, slide, shopCard, ago } from './sim.js';
import { RACCOON } from './art-bodies.js'; // our own sneaky raccoon, drawn in code

const ZH = 440; // how tall each wild place is
const ZONES = [
  { name: 'Meadow', guard: '🐓', gname: 'Rooster', spd: 8, rate: 1, hatch: 8, ground: '#8ccf74', dark: '#6fb45c', egg: '#fff4dc', spot: '#e3cc96', pets: [['🐤', 'Chick'], ['🐰', 'Bunny'], ['🦋', 'Butterfly']] },
  { name: 'Forest', guard: '🐗', gname: 'Boar', spd: 150, rate: 5, hatch: 12, ground: '#58a35c', dark: '#3f8a47', egg: '#e2bf92', spot: '#a97b4e', pets: [['🐿️', 'Squirrel'], ['🦉', 'Owl'], ['🦌', 'Deer']] },
  { name: 'Marsh', guard: '🐊', gname: 'Croc', spd: 1200, rate: 25, hatch: 16, ground: '#6c977a', dark: '#557e64', egg: '#b4e6a8', spot: '#5fa865', pets: [['🐸', 'Frog'], ['🐢', 'Turtle'], ['🦩', 'Flamingo']] },
  { name: 'Dunes', guard: '🐍', gname: 'Sand Snake', spd: 9000, rate: 120, hatch: 22, ground: '#efcf88', dark: '#d9b46a', egg: '#fffdf6', spot: '#c8b090', pets: [['🦎', 'Lizard'], ['🐪', 'Camel'], ['🦂', 'Scorpion']] },
  { name: 'Jungle', guard: '🦍', gname: 'Gorilla', spd: 60e3, rate: 600, hatch: 28, ground: '#3f8f4a', dark: '#2e7038', egg: '#ffb04a', spot: '#c86a1a', pets: [['🐒', 'Monkey'], ['🦜', 'Parrot'], ['🐆', 'Leopard']] },
  { name: 'Glacier', guard: '🐻‍❄️', gname: 'Ice Bear', spd: 400e3, rate: 3000, hatch: 35, ground: '#dceef8', dark: '#b8d4e6', egg: '#bfe8ff', spot: '#6ab8e8', pets: [['🐧', 'Penguin'], ['🦭', 'Seal'], ['🐺', 'Snow Wolf']] },
  { name: 'Volcano', guard: '🐉', gname: 'Dragon', spd: 2.5e6, rate: 15e3, hatch: 45, ground: '#6a4242', dark: '#4e2f2f', egg: '#ff8a52', spot: '#ffd04a', pets: [['🦇', 'Ember Bat'], ['🐌', 'Lava Snail'], ['🐲', 'Baby Dragon']] },
  { name: 'Sky Peaks', guard: '🦅', gname: 'Storm Eagle', spd: 15e6, rate: 80e3, hatch: 55, ground: '#9aa8c8', dark: '#7a88aa', egg: '#e8f0ff', spot: '#a8b8ff', pets: [['🐐', 'Mountain Goat'], ['🦙', 'Llama'], ['🦄', 'Unicorn']] },
  { name: 'Starfield', guard: '🐙', gname: 'Void Kraken', spd: 60e6, rate: 450e3, hatch: 70, ground: '#2a2050', dark: '#1a1438', egg: '#c88aff', spot: '#ffffff', pets: [['👽', 'Alien'], ['🤖', 'Robo Pup'], ['🐳', 'Star Whale']] },
];
const NZ = ZONES.length;
// you: a kid in a hoodie, a cap and a thief's mask. Your shoes are whichever pair you've bought.
const ME = { skin: '#f2c094', skinDark: '#d89a6a', hair: '#5a3418', hoodie: '#36b48a', hoodieDark: '#22805e', cap: '#ff7a3a', capDark: '#c8501e', pants: '#34406a', mask: '#2a2230' };
const SHOE_LOOK = [
  { col: '#4ac0e8', sole: '#2a88b0', flip: true },
  { col: '#ffffff', sole: '#e8403a' },
  { col: '#3a7ae8', sole: '#ffffff' },
  { col: '#3a3a44', sole: '#d8d8e0', spikes: true },
  { col: '#c8d0dc', sole: '#5a6070', jet: '#ff9a3a' },
  { col: '#ffd23a', sole: '#c89a10', jet: '#fff27a' },
  { col: '#7af0ff', sole: '#3a8ab8', jet: '#c8a0ff' },
];
const BASE_Y = NZ * ZH; // the safe line at the top of your farm
const WH = BASE_Y + 620;
const SPECIES = [{ p: 0.7, m: 1, tag: '' }, { p: 0.25, m: 2.5, tag: 'Rare' }, { p: 0.05, m: 6, tag: 'Legendary' }];
const SIZES = [
  { name: 'Small', p: 0.5, w: 1, m: 1, s: 0.85 },
  { name: 'Big', p: 0.35, w: 0.85, m: 1.6, s: 1.05 },
  { name: 'Huge', p: 0.15, w: 0.7, m: 2.5, s: 1.3 },
];
const MUTS = [
  { name: '', p: 0.85, m: 1 },
  { name: 'Golden', p: 0.1, m: 3, col: '#ffd84a' },
  { name: 'Diamond', p: 0.04, m: 6, col: '#7ae8ff' },
  { name: 'Rainbow', p: 0.01, m: 15, col: '#ff7ad8' },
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
const SHOES = [
  { name: 'Flip-flops', icon: '🩴', mult: 1, cost: 0 },
  { name: 'Sneakers', icon: '👟', mult: 1.5, cost: 250 },
  { name: 'Trainers', icon: '👟', mult: 2, cost: 4000 },
  { name: 'Spike shoes', icon: '🥾', mult: 3, cost: 50e3 },
  { name: 'Jet boots', icon: '🚀', mult: 4, cost: 650e3 },
  { name: 'Lightning boots', icon: '⚡', mult: 6, cost: 8e6 },
  { name: 'Comet boots', icon: '☄️', mult: 8, cost: 1e8 },
];
const PEN_COST = [150, 2000, 25e3, 300e3, 4e6, 50e6, 600e6];
const DOG_COST = 3000;
const TREAD = { x: 26, y: BASE_Y + 84, w: 76, h: 116 };
const STALL = { x: 250, y: BASE_Y + 64, w: 92, h: 70 };
const SHOP_MAT = { x: 296, y: BASE_Y + 168 };
const BOOK = { x: 64, y: BASE_Y + 238 };
const PEN_TOP = BASE_Y + 292;
const SLOTS = [];
for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) SLOTS.push([52 + c * 64, PEN_TOP + 52 + r * 64]);
const SAVE_V = 2;

// 1.6 → "1.6", 2400 → "2.4K"
const rt = (v) => (v < 10 && v % 1 ? v.toFixed(1) : short(v));

const roll = (list) => {
  let r = Math.random();
  for (let i = 0; i < list.length; i++) {
    if (r < list[i].p) return i;
    r -= list[i].p;
  }
  return 0;
};

export default class EggGame extends Game {
  constructor(env) {
    super(env, { id: 'egg', bg: '#2a2050' });
    this.keys = new Set();
    this.stick = new Stick();
    this.floats = [];
    this.banner = null;
    this.menu = null;
    this.welcome = null;
    this.data = this.loadWorld();
    this.makeWorld();
    this.p = { x: 180, y: BASE_Y + 250, face: 1, carry: null, stun: 0, kx: 0, ky: 0, bob: 0, moving: false };
    this.camY = WH - 640;
    this.saveT = 0;
    this.hudT = 0;
    this.stepT = 0;
    this.tapT = 0;
    this.steps = 0;
    this.belt = 0;
    this.training = false;
    this.mat = null;
    this.zoneNow = -1;
    this.chaser = null;
    this.coon = null;
    this.coonT = rand(80, 120);
    this.dog = { x: 34, y: PEN_TOP + 22, hx: 34, hy: PEN_TOP + 22, face: 1, bob: 0 };
    this.petT = SLOTS.map(() => rand(0, 3));
  }

  /* ---------- saving ---------- */

  loadWorld() {
    const fresh = { v: SAVE_V, coins: 0, total: 0, speed: 10, tread: 0, shoe: 0, pen: 0, dog: false, slots: Array(20).fill(null), index: {}, steals: 0, hatched: 0, far: -1, last: Date.now() };
    const d = this.load('world', null);
    if (!d || d.v !== SAVE_V || !Array.isArray(d.slots)) return fresh;
    // time passes while you're away: eggs hatch and pets earn (up to two hours' worth)
    const away = clamp((Date.now() - (d.last || Date.now())) / 1000, 0, 30 * 24 * 3600);
    let hatched = 0;
    d.slots.forEach((s, i) => {
      if (s && s.k === 'egg') {
        s.t -= away;
        if (s.t <= 0) {
          d.slots[i] = this.hatchOf(s, d);
          delete d.slots[i].bonus;
          hatched++;
        }
      }
    });
    const coins = this.incomeOf(d) * Math.min(away, 2 * 3600);
    d.coins += coins;
    d.total += coins;
    if (away > 30 && (coins > 0 || hatched)) this.welcome = { away, coins, hatched };
    return d;
  }

  persist() {
    const d = this.data;
    d.last = Date.now();
    this.save('world', d);
    this.saveBest({ rate: this.income(), pets: this.petCount(), speed: d.speed, far: d.far }, () => true);
  }

  pause() {
    this.persist();
    super.pause();
  }

  destroy() {
    this.persist();
    super.destroy();
  }

  /* ---------- the world ---------- */

  makeWorld() {
    this.nests = [];
    this.guards = [];
    this.decor = [];
    ZONES.forEach((z, i) => {
      const y0 = this.y0(i);
      this.guards.push({ z: i, x: 180, y: y0 + 82, hx: 180, hy: y0 + 82, state: 'sleep', t: 0, face: 1, bob: rand(0, TAU) });
      for (const [nx, dy] of [[100, 174], [180, 198], [260, 174]]) this.nests.push({ z: i, x: nx, y: y0 + dy, egg: this.newEgg(), refill: 0 });
      for (let k = 0; k < 30; k++) {
        const x = rand(10, 350);
        const y = rand(y0 + 10, y0 + ZH - 10);
        if (dist(x, y, 180, y0 + 150) < 125) continue;
        if (y > y0 + ZH - 80 && Math.abs(x - 180) < 130) continue;
        if (Math.abs(x - 180) < 34) continue;
        this.decor.push({ z: i, x, y, r: rand(0.7, 1.3), k: Math.random(), a: rand(0, TAU) });
      }
    });
    this.decor.sort((a, b) => a.y - b.y);
  }

  newEgg() {
    return { sz: roll(SIZES) };
  }

  y0(i) {
    return BASE_Y - (i + 1) * ZH;
  }

  zoneAt(y) {
    return y >= BASE_Y ? -1 : clamp(Math.floor((BASE_Y - y) / ZH), 0, NZ - 1);
  }

  cap() {
    return 6 + 2 * this.data.pen;
  }

  rate(pet) {
    return ZONES[pet.z].rate * SPECIES[pet.sp].m * SIZES[pet.sz].m * MUTS[pet.mu].m;
  }

  incomeOf(d) {
    let s = 0;
    for (const p of d.slots) if (p && p.k === 'pet') s += this.rate(p);
    return s;
  }

  income() {
    return this.incomeOf(this.data);
  }

  petCount() {
    return this.data.slots.filter((s) => s && s.k === 'pet').length;
  }

  used() {
    return this.data.slots.slice(0, this.cap()).filter(Boolean).length;
  }

  freeSlot() {
    for (let i = 0; i < this.cap(); i++) if (!this.data.slots[i]) return i;
    return -1;
  }

  // how fast you move for a speed stat: every ten times more speed is a little faster on screen
  pxs(stat) {
    return 128 + 22 * Math.log10(1 + stat);
  }

  // your speed right now; a heavy egg slows you down
  myStat() {
    return this.data.speed * (this.p.carry ? SIZES[this.p.carry.sz].w : 1);
  }

  myPx() {
    return this.pxs(this.myStat());
  }

  // a guardian is as much faster (or slower) than you as its speed stat is bigger (or smaller) than yours
  guardPx(g) {
    const r = ZONES[g.z].spd / Math.max(1, this.myStat());
    return this.myPx() * clamp(Math.pow(r, 0.3), 0.55, 1.8);
  }

  /* ---------- hatching ---------- */

  hatchOf(egg, d = this.data) {
    const pet = { k: 'pet', z: egg.z, sp: roll(SPECIES), sz: egg.sz, mu: roll(MUTS) };
    const key = `${pet.z}-${pet.sp}`;
    const had = d.index[key];
    d.index[key] = (had || 0) | (1 << pet.mu);
    if (!had) {
      // a new pet for your index gives you a burst of speed
      const bonus = Math.round(ZONES[pet.z].spd * [0.06, 0.12, 0.25][pet.sp]) + 3;
      d.speed += bonus;
      pet.bonus = bonus;
    }
    d.hatched = (d.hatched || 0) + 1;
    return pet;
  }

  petName(pet) {
    const m = MUTS[pet.mu].name;
    const s = pet.sz ? `${SIZES[pet.sz].name} ` : '';
    return `${m ? `${m} ` : ''}${s}${ZONES[pet.z].pets[pet.sp][1]}`;
  }

  /* ---------- the HUD and cards ---------- */

  init() {
    this.env.hud.set([['coins', 'Coins', short(this.data.coins)], ['speed', 'Speed', short(this.data.speed)], ['pets', 'Pen', `${this.used()}/${this.cap()}`]]);
    this.on(window, 'keydown', (e) => {
      if (!this.env.overlay.open) this.keys.add(e.code);
    });
    this.on(window, 'keyup', (e) => this.keys.delete(e.code));
    this.on(window, 'blur', () => this.keys.clear());
  }

  sync() {
    const { hud } = this.env;
    hud.update('coins', short(this.data.coins));
    hud.update('speed', short(this.data.speed));
    hud.update('pets', `${this.used()}/${this.cap()}`);
  }

  intro() {
    const d = this.data;
    const w = this.welcome;
    if (d.total > 0 || d.slots.some(Boolean)) {
      const parts = [];
      if (w && w.coins >= 1) parts.push(`your pets earned 🪙 <b>${short(w.coins)}</b>`);
      if (w && w.hatched) parts.push(`<b>${w.hatched}</b> egg${w.hatched > 1 ? 's' : ''} hatched`);
      this.showIntro({
        kicker: 'Welcome back',
        title: 'Egg Heist',
        text: parts.length ? `While you were away for ${ago(w.away)}, ${parts.join(' and ')}.` : 'Your farm is just how you left it.',
        play: 'Back to the farm',
      });
      return;
    }
    this.showIntro({
      kicker: 'Arcade',
      title: 'Egg Heist',
      steps: [
        '<b>Drag anywhere</b> to walk. Stand on your <b>treadmill</b> and tap to run: every step makes you faster.',
        'Walk up the trail and grab an egg. Its guardian wakes up and <b>chases you home</b>. Guardians further out are faster, so check the ⚡ on the signs.',
        'Eggs hatch into pets that earn coins every second, even while you’re away. Spend coins in the <b>shop</b>.',
      ],
      play: 'Start',
    });
  }

  pauseNote() {
    return `🪙 ${short(this.data.coins)} · ⚡ ${short(this.data.speed)}`;
  }

  reset() {
    this.buttons = [{ id: 'home', x: 10, y: 10, w: 86, h: 34, label: '🏠 Home', size: 13, color: 'rgba(20,14,8,0.62)', hidden: true, on: () => this.goHome() }];
    this.sync();
  }

  float(x, y, txt, color = '#ffe070', size = 13) {
    this.floats.push({ x, y, txt, color, size, t: 1 });
  }

  burstAt(x, y, o) {
    this.fx.burst(x, y - this.camY, o);
  }

  goHome() {
    if (this.p.carry || this.state !== 'play') return;
    this.burstAt(this.p.x, this.p.y, { count: 16, colors: ['#ffffff', '#ffe070'], speed: 140, life: 0.5, size: 3 });
    this.p.x = 180;
    this.p.y = BASE_Y + 250;
    this.camY = clamp(this.p.y - 380, 0, WH - 640);
    this.sfx.whoosh();
    this.zoneNow = -1;
  }

  /* ---------- input ---------- */

  down(q) {
    if (this.state !== 'play' || this.menu) return;
    const c = this.coon;
    if (c && c.state !== 'flee' && dist(q.x, q.y + this.camY, c.x, c.y) < 34) {
      this.bonk();
      return;
    }
    if (this.onTread() && this.t - this.tapT > 0.06) {
      this.tapT = this.t;
      this.step(true);
    }
    this.stick.down(q);
  }

  move(q) {
    this.stick.move(q);
  }

  up() {
    this.stick.up();
  }

  key(e) {
    if (e.code === 'Space' && this.onTread()) this.step(true);
  }

  /* ---------- the treadmill ---------- */

  onTread() {
    const p = this.p;
    return !p.carry && p.x > TREAD.x + 4 && p.x < TREAD.x + TREAD.w - 4 && p.y > TREAD.y + 8 && p.y < TREAD.y + TREAD.h - 4;
  }

  step(tap = false) {
    const d = this.data;
    const gain = TREADS[d.tread].gain * SHOES[d.shoe].mult;
    d.speed += gain;
    this.steps++;
    this.belt += 6;
    this.p.bob += 1.4;
    if (tap || this.steps % 2 === 0) this.float(this.p.x + rand(-16, 16), this.p.y - 36, `+${short(gain)}`, '#7af0ff', 12);
    this.sfx.tick(this.steps % 10 === 0);
    if (this.steps % 30 === 0) this.env.haptic('light');
    this.env.hud.update('speed', short(d.speed));
  }

  train(dt) {
    const on = this.state === 'play' && !this.menu && this.onTread() && !this.p.moving;
    this.training = on;
    if (!on) {
      this.stepT = 0;
      return;
    }
    this.belt += dt * 30;
    this.stepT += dt;
    while (this.stepT >= 0.36) {
      this.stepT -= 0.36;
      this.step();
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
    this.earn(dt);
    this.updatePen(dt);
    if (this.state !== 'play') {
      this.follow(dt);
      return;
    }
    if (this.menu) {
      this.p.moving = false;
      this.stick.up();
    } else this.movePlayer(dt);
    this.train(dt);
    this.updateNests(dt);
    this.updateGuards(dt);
    this.updateCoon(dt);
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
    this.buttons[0].hidden = !(this.p.y < BASE_Y - 260 && !this.p.carry);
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
    slide(p, nx, ny, 12, [STALL]);
    if (v) {
      if (Math.abs(v.x) > 0.25) p.face = v.x > 0 ? 1 : -1;
      p.bob += dt * (6 + spd / 28);
      if (spd > 200 && Math.random() < dt * 16) this.burstAt(p.x - v.x * 10, p.y + 8, { count: 2, colors: ['rgba(255,255,255,0.7)'], speed: 30, life: 0.35, size: 2.5 });
    }
    // grab an egg
    if (!p.carry && p.stun <= 0) {
      for (const n of this.nests) {
        if (n.egg && dist(p.x, p.y, n.x, n.y) < 22) {
          p.carry = { z: n.z, sz: n.egg.sz, nest: n };
          n.egg = null;
          n.refill = 18;
          this.sfx.pop(4);
          this.env.haptic('light');
          this.float(n.x, n.y - 26, `${SIZES[p.carry.sz].name} egg!`, '#ffffff');
          this.wake(this.guards[n.z]);
          break;
        }
      }
    }
    if (p.carry && p.y > BASE_Y + 8) this.deliver();
    // the shop and the index open when you step on their mats
    let on = null;
    if (dist(p.x, p.y, SHOP_MAT.x, SHOP_MAT.y) < 22) on = 'shop';
    else if (dist(p.x, p.y, BOOK.x, BOOK.y + 30) < 20) on = 'book';
    if (on && on !== this.mat) {
      if (on === 'shop') this.openShop();
      else this.openIndex();
    }
    this.mat = on;
    // a banner when you walk into a new place
    const z = this.zoneAt(p.y);
    if (z !== this.zoneNow) {
      if (z > this.zoneNow && z >= 0) this.zoneBanner(z);
      this.zoneNow = z;
    }
  }

  zoneBanner(i) {
    const z = ZONES[i];
    const mine = this.data.speed;
    const ok = mine >= z.spd;
    this.banner = {
      title: `${z.name}`,
      sub: `${z.guard} ${z.gname} ⚡${short(z.spd)}  ·  you ⚡${short(mine)}`,
      note: ok ? 'You’re faster. Grab an egg!' : 'It’s faster than you! Train more first.',
      ok,
      t: 2.8,
    };
    this.sfx.whoosh();
  }

  wake(g) {
    if (g.state === 'chase' || g.state === 'wake') return;
    g.state = 'wake';
    g.t = 0.75;
    this.chaser = g;
    this.sfx.warn();
    if (g.z === 0) this.sfx.honk();
    this.env.haptic('medium');
    this.shake.add(3);
    this.float(g.x, g.y - 44, '!!', '#ff5a4a', 22);
  }

  updateNests(dt) {
    const c = this.p.carry;
    for (const n of this.nests) {
      if (n.egg || (c && c.nest === n)) continue;
      n.refill -= dt;
      if (n.refill <= 0) n.egg = this.newEgg();
    }
  }

  updateGuards(dt) {
    const p = this.p;
    for (const g of this.guards) {
      g.bob += dt * (g.state === 'chase' ? 14 : 2);
      if (g.state === 'wake') {
        g.t -= dt;
        g.face = p.x > g.x ? 1 : -1;
        if (g.t <= 0) g.state = 'chase';
      } else if (g.state === 'chase') {
        if (!p.carry) {
          g.state = 'back';
          continue;
        }
        this.stepTo(g, p.x, p.y, this.guardPx(g) * dt);
        g.y = Math.min(g.y, BASE_Y - 16);
        if (p.y > BASE_Y - 6) {
          g.state = 'back';
          this.float(g.x, g.y - 40, 'Hmph!', '#ffffff', 15);
          if (this.chaser === g) this.chaser = null;
        } else if (dist(g.x, g.y, p.x, p.y) < 26 && p.stun <= 0) this.caught(g);
      } else if (g.state === 'back') {
        if (Math.abs(g.y - (this.camY + 320)) > 760) {
          g.x = g.hx;
          g.y = g.hy;
        } else this.stepTo(g, g.hx, g.hy, 150 * dt);
        if (dist(g.x, g.y, g.hx, g.hy) < 3) {
          g.state = 'sleep';
          g.x = g.hx;
          g.y = g.hy;
        }
      }
    }
    if (this.chaser && this.chaser.state !== 'chase' && this.chaser.state !== 'wake') this.chaser = null;
  }

  stepTo(a, x, y, d) {
    const dx = x - a.x;
    const dy = y - a.y;
    const l = Math.hypot(dx, dy);
    if (l < 0.01) return;
    const s = Math.min(d, l);
    a.x += (dx / l) * s;
    a.y += (dy / l) * s;
    if (Math.abs(dx) > 2) a.face = dx > 0 ? 1 : -1;
  }

  caught(g) {
    const p = this.p;
    const c = p.carry;
    const a = Math.atan2(p.y - g.y, p.x - g.x);
    p.kx = Math.cos(a) * 340;
    p.ky = Math.sin(a) * 340 + 120;
    p.stun = 1.2;
    this.shake.add(7);
    this.sfx.thud();
    this.env.haptic('error');
    if (c) {
      c.nest.egg = { sz: c.sz };
      c.nest.refill = 0;
      p.carry = null;
      this.float(p.x, p.y - 30, 'Dropped it!', '#ff9a8a', 15);
      this.burstAt(p.x, p.y, { count: 12, colors: ['#ffffff', ZONES[c.z].egg], speed: 130, life: 0.5, size: 3 });
      const z = ZONES[g.z];
      if (z.spd > this.data.speed) this.env.toast(`Caught! The ${z.gname.toLowerCase()} is faster than you (⚡${short(z.spd)}). Train on your treadmill!`);
      else this.env.toast('Caught! Run straight home next time.');
    }
    g.state = 'back';
    this.chaser = null;
  }

  deliver() {
    const p = this.p;
    const c = p.carry;
    const d = this.data;
    p.carry = null;
    this.chaser = null;
    d.steals++;
    d.far = Math.max(d.far, c.z);
    let i = this.freeSlot();
    if (i < 0) {
      // a pen full of pets from easier places makes room for the new egg
      let low = -1;
      for (let j = 0; j < this.cap(); j++) {
        const s = d.slots[j];
        if (s && s.k === 'pet' && s.z < c.z && (low < 0 || this.rate(s) < this.rate(d.slots[low]))) low = j;
      }
      if (low >= 0) {
        const old = d.slots[low];
        const v = this.rate(old) * 20;
        d.coins += v;
        this.env.toast(`Your pen was full, so you sold your ${this.petName(old).toLowerCase()} for 🪙 ${short(v)} to make room.`);
        i = low;
      } else {
        const v = ZONES[c.z].rate * 25 * SIZES[c.sz].m;
        d.coins += v;
        this.float(p.x, p.y - 30, `+🪙${short(v)}`);
        this.sfx.coin();
        this.env.toast(`Your pen is full, so you sold the egg for 🪙 ${short(v)}. Buy more pen space or sell pets in the shop.`);
        return;
      }
    }
    d.slots[i] = { k: 'egg', z: c.z, sz: c.sz, t: ZONES[c.z].hatch };
    const [x, y] = SLOTS[i];
    this.sfx.place(2);
    this.env.haptic('success');
    this.burstAt(x, y, { count: 18, colors: ['#ffffff', '#ffe070', ZONES[c.z].egg], speed: 130, life: 0.6, size: 3 });
    this.float(p.x, p.y - 30, 'Safe! 🥚', '#ffffff', 15);
    this.sync();
    this.persist();
  }

  updatePen(dt) {
    const d = this.data;
    const show = this.camY + 640 > PEN_TOP;
    for (let i = 0; i < d.slots.length; i++) {
      const s = d.slots[i];
      if (!s) continue;
      if (s.k === 'egg') {
        s.t -= dt;
        if (s.t <= 0) this.hatch(i);
        continue;
      }
      this.petT[i] -= dt;
      if (this.petT[i] <= 0) {
        this.petT[i] = 3;
        if (show) this.float(SLOTS[i][0], SLOTS[i][1] - 22, `+${short(this.rate(s) * 3)}`, '#ffe070', 11);
      }
    }
  }

  hatch(i) {
    const pet = this.hatchOf(this.data.slots[i]);
    this.data.slots[i] = pet;
    const [x, y] = SLOTS[i];
    const [icon, name] = ZONES[pet.z].pets[pet.sp];
    const label = this.petName(pet);
    this.float(x, y - 34, `${icon} ${label}!`, '#ffffff', 13);
    this.sfx.powerup();
    this.burstAt(x, y, { count: 24, colors: ['#ffffff', MUTS[pet.mu].col || '#ffe070', ZONES[pet.z].egg], speed: 150, life: 0.7, size: 3 });
    if (pet.bonus) {
      this.env.toast(`New pet for your index: ${icon} ${name}! +${short(pet.bonus)} speed`);
      delete pet.bonus;
    } else if (pet.mu > 0 || pet.sp === 2) {
      this.env.toast(`${icon} ${label}${SPECIES[pet.sp].tag ? ` (${SPECIES[pet.sp].tag})` : ''} hatched! +${rt(this.rate(pet))} coins a second`);
    }
    this.sync();
  }

  /* ---------- the raccoon and the dog ---------- */

  updateCoon(dt) {
    const d = this.data;
    const eggs = [];
    for (let i = 0; i < this.cap(); i++) if (d.slots[i] && d.slots[i].k === 'egg') eggs.push(i);
    let c = this.coon;
    if (!c) {
      if (eggs.length && this.p.y < BASE_Y - 220) {
        this.coonT -= dt;
        if (this.coonT <= 0) {
          this.coonT = rand(90, 140);
          const side = Math.random() < 0.5 ? -1 : 1;
          this.coon = { x: side < 0 ? -24 : 384, y: rand(PEN_TOP + 30, WH - 40), state: 'sneak', slot: eggs[Math.floor(Math.random() * eggs.length)], t: 0, face: -side, loot: null };
          this.env.toast('🦝 A raccoon is sneaking into your pen!');
          this.sfx.warn();
        }
      }
    } else if (c.state === 'sneak') {
      const s = d.slots[c.slot];
      if (!s || s.k !== 'egg') c.state = 'flee';
      else {
        const [x, y] = SLOTS[c.slot];
        this.stepTo(c, x, y, 34 * dt);
        if (dist(c.x, c.y, x, y) < 6) {
          c.state = 'grab';
          c.t = 3;
        }
      }
    } else if (c.state === 'grab') {
      c.t -= dt;
      const s = d.slots[c.slot];
      if (!s || s.k !== 'egg') c.state = 'flee';
      else if (c.t <= 0) {
        c.loot = s;
        d.slots[c.slot] = null;
        c.state = 'flee';
        this.sfx.bad();
        this.env.toast('🦝 A raccoon stole an egg from your pen! A guard dog would stop it.');
        this.sync();
      }
    } else {
      const dir = c.x < 180 ? -1 : 1;
      c.x += dir * 120 * dt;
      c.face = dir;
      if (c.x < -40 || c.x > 400) this.coon = null;
    }
    // the guard dog
    const g = this.dog;
    g.bob += dt * 6;
    c = this.coon;
    if (d.dog && c && c.state !== 'flee' && c.x > 0 && c.x < 360) {
      this.stepTo(g, c.x, c.y, 190 * dt);
      if (dist(g.x, g.y, c.x, c.y) < 18) this.shoo('Woof!');
    } else this.stepTo(g, g.hx, g.hy, 70 * dt);
  }

  bonk() {
    const c = this.coon;
    this.shoo('Bonk!');
    const v = Math.max(5, this.income() * 5);
    this.data.coins += v;
    this.float(c.x, c.y - 44, `+🪙${short(v)}`);
    this.sfx.smash();
    this.env.haptic('medium');
  }

  shoo(word) {
    const c = this.coon;
    if (!c || c.state === 'flee') return;
    c.state = 'flee';
    this.float(c.x, c.y - 28, word, '#ffffff', 15);
    this.burstAt(c.x, c.y, { count: 12, colors: ['#ffffff', '#b0b4bc'], speed: 140, life: 0.5, size: 3 });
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
      const row = { id, icon: t.icon || '🏃', name: t.name, desc: desc(t) };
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
    const pen = d.pen < PEN_COST.length
      ? { id: 'pen', icon: '🧺', name: `Bigger pen (${this.cap() + 2} spots)`, desc: 'Room for two more eggs or pets', price: PEN_COST[d.pen], can: d.coins >= PEN_COST[d.pen] }
      : { id: 'pen', icon: '🧺', name: `Pen (${this.cap()} spots)`, desc: 'As big as it gets', status: 'max' };
    const dog = d.dog
      ? { id: 'dog', icon: '🐕', name: 'Guard dog', desc: 'Chases raccoons out of your pen', status: 'owned' }
      : { id: 'dog', icon: '🐕', name: 'Guard dog', desc: 'Chases raccoons out of your pen', price: DOG_COST, can: d.coins >= DOG_COST };
    const pets = [];
    d.slots.forEach((s, i) => {
      if (s && s.k === 'pet') pets.push({ id: `sell${i}`, icon: ZONES[s.z].pets[s.sp][0], name: this.petName(s), desc: `+🪙${rt(this.rate(s))} a second`, label: `Sell 🪙${short(this.rate(s) * 20)}`, can: true, r: this.rate(s) });
    });
    pets.sort((a, b) => a.r - b.r);
    const treads = this.tierRows(TREADS, d.tread, 'tread', (t) => `+${short(t.gain)} speed a step`);
    for (const r of treads) r.icon = '🏃';
    shopCard(this, {
      kicker: `🪙 ${short(d.coins)}  ·  ⚡ ${short(d.speed)}  ·  +🪙${rt(this.income())}/s`,
      title: 'Farm shop',
      sections: [
        { title: 'Treadmills', note: `now +${short(TREADS[d.tread].gain * SHOES[d.shoe].mult)} a step`, items: treads },
        { title: 'Running shoes', note: 'multiply every step', items: this.tierRows(SHOES, d.shoe, 'shoe', (t) => `Treadmill steps ×${t.mult}`) },
        { title: 'Farm', items: [pen, dog] },
        { title: 'Sell pets', note: 'make room for better ones', items: pets },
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
    if (id === 'tread' && d.tread < TREADS.length - 1) {
      if (pay(TREADS[d.tread + 1].cost)) d.tread++;
    } else if (id === 'shoe' && d.shoe < SHOES.length - 1) {
      if (pay(SHOES[d.shoe + 1].cost)) d.shoe++;
    } else if (id === 'pen' && d.pen < PEN_COST.length) {
      if (pay(PEN_COST[d.pen])) d.pen++;
    } else if (id === 'dog' && !d.dog) {
      if (pay(DOG_COST)) d.dog = true;
    } else if (id.startsWith('sell')) {
      const i = Number(id.slice(4));
      const s = d.slots[i];
      if (s && s.k === 'pet') {
        d.coins += this.rate(s) * 20;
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
    const html = ZONES.map((z, zi) => {
      const cells = z.pets.map(([icon, name], sp) => {
        const f = d.index[`${zi}-${sp}`];
        if (f) found++;
        const dots = MUTS.slice(1).map((m, k) => (f & (1 << (k + 1)) ? `<i style="background:${m.col}"></i>` : '')).join('');
        return `<div class="egg-cell${f ? '' : ' no'}"><span>${f ? icon : '❔'}</span><small>${f ? name : '???'}</small><em>${dots}</em></div>`;
      }).join('');
      return `<div class="egg-zone"><div class="egg-zone-h"><span>${z.guard} ${z.name}</span><small>⚡${short(z.spd)}</small></div><div class="egg-cells">${cells}</div></div>`;
    }).join('');
    this.env.overlay.show({
      kicker: `${found} of ${NZ * 3} pets found`,
      title: 'Pet index',
      text: 'Every new pet you hatch gives you bonus speed, and rarer pets give more. Dots show the golden, diamond and rainbow ones you’ve found.',
      html: `<div class="egg-index">${html}</div>`,
      buttons: [{ label: 'Done', primary: true, action: () => { this.menu = null; } }],
    });
  }

  /* ---------- drawing ---------- */

  draw(ctx) {
    const { W, H } = this;
    const cam = this.camY;
    this.fillScreen(ZONES[NZ - 1].ground);
    ctx.save();
    ctx.translate(0, -cam);
    const top = cam - this.ey - 40;
    const bot = cam + H + this.ey + 40;
    const L = -this.ex - 2;
    const FW = W + this.ex * 2 + 4;
    ZONES.forEach((z, i) => {
      const y0 = this.y0(i);
      const y1 = y0 + ZH;
      if (y1 < top || y0 > bot) return;
      ctx.fillStyle = z.ground;
      ctx.fillRect(L, Math.max(y0, top), FW, Math.min(y1, bot) - Math.max(y0, top));
    });
    for (let i = 0; i < NZ - 1; i++) {
      const y = this.y0(i);
      if (y < top - 30 || y > bot + 30) continue;
      const g = ctx.createLinearGradient(0, y - 26, 0, y + 26);
      g.addColorStop(0, ZONES[i + 1].ground);
      g.addColorStop(1, ZONES[i].ground);
      ctx.fillStyle = g;
      ctx.fillRect(L, y - 26, FW, 52);
    }
    // the trail up the middle
    if (top < BASE_Y) {
      ctx.fillStyle = 'rgba(90,60,30,0.14)';
      ctx.fillRect(152, Math.max(top, 0), 56, Math.min(bot, BASE_Y) - Math.max(top, 0));
    }
    for (const d of this.decor) if (d.y > top - 40 && d.y < bot + 40) this.drawDecor(ctx, d);
    for (let i = 0; i < NZ; i++) {
      const y = this.y0(i) + ZH - 40;
      if (y > top && y < bot) this.drawSign(ctx, i, y);
    }
    if (bot > BASE_Y - 40) this.drawBase(ctx);
    for (const n of this.nests) if (n.y > top - 30 && n.y < bot + 30) this.drawNest(ctx, n);
    const p = this.p;
    const behind = [];
    const front = [];
    for (const g of this.guards) {
      if (g.y < top - 60 || g.y > bot + 60) continue;
      (g.y < p.y ? behind : front).push(g);
    }
    for (const g of behind) this.drawGuard(ctx, g);
    this.drawPlayer(ctx);
    for (const g of front) this.drawGuard(ctx, g);
    if (this.coon) this.drawCoon(ctx, this.coon);
    for (const f of this.floats) this.text(f.txt, f.x, f.y, { size: f.size, color: f.color, alpha: Math.min(1, f.t * 2), stroke: 'rgba(0,0,0,0.45)', lw: 3 });
    ctx.restore();
    this.drawUI(ctx);
  }

  drawDecor(ctx, d) {
    const { x, y, r, k } = d;
    switch (d.z) {
      case 0:
        if (k < 0.6) {
          ctx.strokeStyle = '#5ea54c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = -1; i <= 1; i++) {
            ctx.moveTo(x + i * 4, y);
            ctx.lineTo(x + i * 6, y - 8 * r);
          }
          ctx.stroke();
        } else {
          const c = ['#ff8ab0', '#ffe04a', '#ffffff', '#b89aff'][Math.floor(k * 40) % 4];
          for (let i = 0; i < 5; i++) this.circle(x + Math.cos(d.a + (i * TAU) / 5) * 4, y + Math.sin(d.a + (i * TAU) / 5) * 4, 3, c);
          this.circle(x, y, 2.5, '#ffb030');
        }
        break;
      case 1:
        if (k < 0.5) {
          this.circle(x + 4, y + 5, 20 * r, 'rgba(0,0,0,0.15)');
          this.circle(x, y, 20 * r, '#2f7a3a');
          this.circle(x - 5 * r, y - 5 * r, 12 * r, '#3c8e45');
        } else if (k < 0.7) {
          this.circle(x, y, 6, '#e0443a');
          this.circle(x - 2, y - 1, 1.5, '#ffffff');
          this.circle(x + 2, y + 1, 1.2, '#ffffff');
        } else {
          this.circle(x, y, 9 * r, '#3f8a47');
          this.circle(x + 6, y + 2, 7 * r, '#46954e');
        }
        break;
      case 2:
        if (k < 0.35) {
          ctx.fillStyle = 'rgba(70,140,170,0.65)';
          ctx.beginPath();
          ctx.ellipse(x, y, 30 * r, 13 * r, 0, 0, TAU);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#4a6a3a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = -1; i <= 1; i++) {
            ctx.moveTo(x + i * 5, y);
            ctx.lineTo(x + i * 5 + 2, y - 14 * r);
          }
          ctx.stroke();
          for (let i = -1; i <= 1; i += 2) this.circle(x + i * 5 + 2, y - 15 * r, 2.5, '#8a5a2a');
        }
        break;
      case 3:
        if (k < 0.65) {
          ctx.strokeStyle = 'rgba(180,140,70,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y + 20, 22 * r, -2.3, -0.8);
          ctx.stroke();
        } else this.text('🌵', x, y, { size: 22 * r });
        break;
      case 4:
        if (k < 0.55) {
          this.circle(x + 4, y + 6, 24 * r, 'rgba(0,0,0,0.18)');
          this.circle(x, y, 24 * r, '#25693a');
          this.circle(x - 7 * r, y - 6 * r, 13 * r, '#2f8048');
          this.circle(x + 8 * r, y + 2, 10 * r, '#1f5a32');
        } else this.text(k < 0.8 ? '🌿' : '🍌', x, y, { size: 18 * r });
        break;
      case 5:
        if (k < 0.5) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(x, y, 22 * r, 9 * r, 0, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(140,200,240,0.8)';
          ctx.beginPath();
          ctx.moveTo(x, y - 16 * r);
          ctx.lineTo(x + 10 * r, y + 6);
          ctx.lineTo(x - 10 * r, y + 6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 6:
        if (k < 0.5) {
          const glow = 0.6 + Math.sin(this.t * 2 + k * 20) * 0.3;
          ctx.strokeStyle = `rgba(255,120,40,${glow})`;
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x - 16 * r, y);
          ctx.lineTo(x - 6 * r, y - 5);
          ctx.lineTo(x + 2 * r, y + 3);
          ctx.lineTo(x + 14 * r, y - 4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#3e2828';
          ctx.beginPath();
          ctx.ellipse(x, y, 12 * r, 8 * r, d.a, 0, TAU);
          ctx.fill();
        }
        break;
      case 7:
        if (k < 0.5) {
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          for (let i = 0; i < 3; i++) this.circle(x + i * 12 * r - 12 * r, y + (i % 2) * 3, 10 * r, 'rgba(255,255,255,0.75)');
        } else {
          ctx.fillStyle = '#6a7898';
          ctx.beginPath();
          ctx.moveTo(x - 14 * r, y + 8);
          ctx.lineTo(x - 2, y - 14 * r);
          ctx.lineTo(x + 14 * r, y + 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(x - 6 * r, y - 6 * r);
          ctx.lineTo(x - 2, y - 14 * r);
          ctx.lineTo(x + 4 * r, y - 6 * r);
          ctx.closePath();
          ctx.fill();
        }
        break;
      default: {
        const tw = (Math.sin(this.t * 2 + k * 30) + 1) / 2;
        if (k < 0.85) this.circle(x, y, 1.2 + r, `rgba(255,255,255,${0.3 + tw * 0.6})`);
        else {
          this.circle(x, y, 10 * r, ['#ff9a6a', '#7ac8ff', '#c8a0ff'][Math.floor(k * 30) % 3]);
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(x, y, 17 * r, 4 * r, -0.4, 0, TAU);
          ctx.stroke();
        }
      }
    }
  }

  drawSign(ctx, i, y) {
    const z = ZONES[i];
    const ok = this.data.speed >= z.spd;
    this.panel(84, y - 17, 192, 34, 10, 'rgba(60,36,16,0.85)', 'rgba(255,230,180,0.35)');
    ctx.fillStyle = '#6a4520';
    ctx.fillRect(176, y + 17, 8, 18);
    this.text(`${z.guard} ${z.name}`, 96, y, { size: 13, align: 'left', color: '#ffe8c0' });
    this.panel(200, y - 11, 68, 22, 11, ok ? '#3aa860' : '#d8443a');
    this.text(`⚡${short(z.spd)}`, 234, y, { size: 12 });
  }

  drawEgg(x, y, z, sz, s = 1) {
    const { ctx } = this;
    const zone = ZONES[z];
    const k = SIZES[sz].s * s;
    ctx.fillStyle = zone.egg;
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, 7 * k, 9 * k, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    this.circle(x - 2 * k, y - 2 * k, 1.7 * k, zone.spot);
    this.circle(x + 2.5 * k, y + 3 * k, 1.4 * k, zone.spot);
    this.circle(x + 1 * k, y - 5 * k, 1.1 * k, zone.spot);
  }

  drawNest(ctx, n) {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(n.x + 2, n.y + 5, 19, 12, 0, 0, TAU);
    ctx.fill();
    this.circle(n.x, n.y, 16, '#8a6a3a');
    this.circle(n.x, n.y, 11, '#5e4426');
    ctx.strokeStyle = '#a8844a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + n.x;
      ctx.moveTo(n.x + Math.cos(a) * 9, n.y + Math.sin(a) * 9);
      ctx.lineTo(n.x + Math.cos(a + 0.6) * 16, n.y + Math.sin(a + 0.6) * 16);
    }
    ctx.stroke();
    if (n.egg) {
      this.drawEgg(n.x, n.y - 2, n.z, n.egg.sz);
      if (n.egg.sz === 2) {
        const tw = (Math.sin(this.t * 4 + n.x) + 1) / 2;
        this.text('✦', n.x + 11, n.y - 12, { size: 8 + tw * 4, color: '#ffffff', alpha: 0.5 + tw * 0.5 });
      }
    } else if (!(this.p.carry && this.p.carry.nest === n)) {
      this.text(`${Math.ceil(n.refill)}s`, n.x, n.y + 1, { size: 9, color: 'rgba(255,255,255,0.6)' });
    }
  }

  emoji(icon, x, y, size, face = 1, rot = 0) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (face > 0) ctx.scale(-1, 1);
    this.text(icon, 0, 0, { size });
    ctx.restore();
  }

  drawGuard(ctx, g) {
    const z = ZONES[g.z];
    const awake = g.state === 'wake' || g.state === 'chase';
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 16, 22, 8, 0, 0, TAU);
    ctx.fill();
    if (g.state === 'chase') this.circle(g.x, g.y + 14, 26, null, 'rgba(255,70,60,0.6)', 2.5);
    if (g.state === 'sleep') {
      this.emoji(z.guard, g.x, g.y + Math.sin(g.bob) * 1, 40, g.face, -0.35);
      for (let i = 0; i < 3; i++) {
        const ph = (this.t * 0.6 + i / 3) % 1;
        this.text('z', g.x + 14 + ph * 14, g.y - 22 - ph * 22, { size: 10 + ph * 8, color: '#ffffff', alpha: (1 - ph) * 0.9, stroke: 'rgba(0,0,0,0.3)', lw: 2 });
      }
    } else {
      const hop = awake ? Math.abs(Math.sin(g.bob)) * 5 : 0;
      const shake = g.state === 'wake' ? Math.sin(this.t * 60) * 2 : 0;
      this.emoji(z.guard, g.x + shake, g.y - hop, 42, g.face);
      if (awake) this.text('!', g.x, g.y - 38 - hop, { size: 22, color: '#ff4a4a', stroke: '#ffffff', lw: 4 });
    }
    this.text(`⚡${short(z.spd)}`, g.x, g.y + 30, { size: 10, color: '#ffffff', alpha: 0.85, stroke: 'rgba(0,0,0,0.5)', lw: 3 });
  }

  // you, drawn around your hips: legs and shoes, the hoodie, your arms (up holding the egg when you've got one), your head
  drawRunner(ctx, p, going) {
    const L = ME;
    const S = SHOE_LOOK[Math.min(this.data.shoe, SHOE_LOOK.length - 1)];
    const face = p.face;
    const ol = '#2a1d1a';
    const sw = going ? Math.sin(p.bob) : 0;
    const dazed = p.stun > 0;
    const fill = (col, line = true) => {
      ctx.fillStyle = col;
      ctx.fill();
      if (line) {
        ctx.strokeStyle = ol;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    };
    // a leg or an arm through any number of joints, outlined
    const limb = (col, w, ...pts) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [c, lw] of [[ol, w + 3], [col, w]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i], pts[i + 1]);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    };
    const hand = (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, TAU);
      fill(L.skin);
    };
    // legs, each taking its turn to stride forward
    for (const sx of [-1, 1]) {
      const st = sx * sw;
      const fx = sx * 4 + face * st * 4.5;
      const fy = 10 - Math.max(0, st) * 3.5;
      const sx2 = fx + face * 1.5;
      if (S.jet && going) {
        const fl = 4 + Math.sin(this.t * 40 + sx) * 1.5;
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = S.jet;
        ctx.beginPath();
        ctx.ellipse(sx2 - face * (5 + fl / 2), fy + 0.5, fl, 2, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      limb(L.pants, 5.5, sx * 4, -2, fx, fy - 2.5);
      ctx.beginPath();
      ctx.ellipse(sx2, fy + 0.8, 5, 2.6, 0, 0, TAU);
      fill(S.sole);
      if (S.flip) {
        ctx.beginPath();
        ctx.ellipse(sx2, fy - 0.3, 3.6, 2.1, 0, 0, TAU);
        fill(L.skin, false);
        ctx.strokeStyle = S.col;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx2 - 2.6, fy - 1);
        ctx.lineTo(sx2 + face * 1.5, fy + 0.2);
        ctx.lineTo(sx2 + 2.6, fy - 1);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(sx2, fy - 0.4, 4.4, 2.5, 0, 0, TAU);
        fill(S.col, false);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(sx2 - 1.5, fy - 2, 3, 1);
        if (S.spikes) for (const k of [-2.5, 0, 2.5]) this.circle(sx2 + k, fy + 3.2, 0.8, '#d8d8e0');
      }
    }
    // the hood bunched up behind your neck, then the hoodie
    ctx.beginPath();
    ctx.ellipse(0, -21, 9, 4.5, 0, 0, TAU);
    fill(L.hoodieDark);
    const hg = ctx.createLinearGradient(-10, 0, 10, 0);
    hg.addColorStop(0, L.hoodie);
    hg.addColorStop(1, L.hoodieDark);
    ctx.beginPath();
    roundRectPath(ctx, -10, -22, 20, 23, 8);
    fill(hg);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    roundRectPath(ctx, -6, -9, 12, 6, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2.5, -20);
    ctx.lineTo(-3, -14);
    ctx.moveTo(2.5, -20);
    ctx.lineTo(3, -14);
    ctx.stroke();
    // arms swinging as you run (they're drawn after your head when they're up holding an egg)
    if (!p.carry) {
      for (const sx of [-1, 1]) {
        const hx = sx * 12 - face * sx * sw * 3.5;
        const hy = -6 + sx * sw * 1.5;
        limb(L.hoodie, 5, sx * 8.5, -18, hx, hy);
        hand(hx, hy);
      }
    }
    // your head: hair, a thief's mask, and a cap with its brim pointing the way you're going
    const hy = -31;
    const sk = ctx.createRadialGradient(-3, hy - 3, 1, 0, hy, 10);
    sk.addColorStop(0, L.skin);
    sk.addColorStop(1, L.skinDark);
    ctx.beginPath();
    ctx.arc(0, hy, 9.5, 0, TAU);
    fill(sk);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, hy, 8.7, 0, TAU);
    ctx.clip();
    ctx.fillStyle = L.hair;
    ctx.beginPath();
    ctx.ellipse(-face * 6.5, hy - 1, 4.5, 6.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = L.mask;
    ctx.beginPath();
    roundRectPath(ctx, -10, hy - 1, 20, 5.5, 2.5);
    ctx.fill();
    ctx.restore();
    const ex = face * 2;
    for (const k of [-3.4, 3.4]) {
      if (dazed) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ex + k - 1.4, hy + 0.4);
        ctx.lineTo(ex + k + 1.4, hy + 3);
        ctx.moveTo(ex + k + 1.4, hy + 0.4);
        ctx.lineTo(ex + k - 1.4, hy + 3);
        ctx.stroke();
      } else {
        this.circle(ex + k, hy + 1.7, 1.9, '#ffffff');
        this.circle(ex + k + face * 0.5, hy + 1.8, 1.1, '#1a1020');
      }
    }
    for (const k of [-6, 6]) this.circle(ex + k * 0.9, hy + 5.4, 1.6, 'rgba(255,110,110,0.35)');
    ctx.strokeStyle = '#8a3a2a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (dazed) ctx.arc(ex, hy + 6.6, 1.3, 0, TAU);
    else ctx.arc(ex, hy + 5, 2.2, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, hy - 1.5, 10, Math.PI, 0);
    ctx.closePath();
    fill(L.cap);
    ctx.beginPath();
    ctx.ellipse(face * 9, hy - 2, 7, 2.5, 0, 0, TAU);
    fill(L.capDark);
    this.circle(0, hy - 11.5, 1.6, L.capDark);
    // the egg held up over your head
    if (p.carry) {
      this.drawEgg(0, hy - 23 + Math.sin(this.t * 8), p.carry.z, p.carry.sz, 1.35);
      // elbows out to the sides so your face still shows
      for (const sx of [-1, 1]) {
        limb(L.hoodie, 4.6, sx * 8.5, -18, sx * 15, hy + 2, sx * 11, hy - 14);
        hand(sx * 10.5, hy - 15);
      }
    }
  }

  drawPlayer(ctx) {
    const p = this.p;
    const hop = p.moving || this.training ? Math.abs(Math.sin(p.bob)) * 4 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 14, 5, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y - hop);
    if (p.stun > 0) ctx.rotate(Math.sin(p.stun * 18) * 0.35);
    ctx.scale(0.82, 0.82);
    this.drawRunner(ctx, p, p.moving || this.training);
    ctx.restore();
    if (p.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.t * 6 + (i * TAU) / 3;
        this.text('★', p.x + Math.cos(a) * 14, p.y - 22 + Math.sin(a) * 4, { size: 10, color: '#ffe070' });
      }
    }
    if (this.training) {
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

  drawBase(ctx) {
    const L = -this.ex - 2;
    const FW = this.W + this.ex * 2 + 4;
    ctx.fillStyle = '#a8d878';
    ctx.fillRect(L, BASE_Y, FW, WH - BASE_Y + this.ey + 60);
    ctx.fillStyle = 'rgba(80,140,50,0.25)';
    for (let i = 0; i < 50; i++) ctx.fillRect(((i * 97) % 380) - 10, BASE_Y + 14 + ((i * 53) % 580), 9, 2);
    // the safe line
    const glow = 0.35 + Math.sin(this.t * 3) * 0.15;
    ctx.fillStyle = `rgba(120,255,170,${glow})`;
    ctx.fillRect(L, BASE_Y - 5, FW, 10);
    this.text('SAFE ZONE', 180, BASE_Y + 18, { size: 11, color: 'rgba(30,90,40,0.75)' });
    for (let x = -this.ex; x < this.W + this.ex; x += 22) {
      if (x > 112 && x < 248) continue;
      this.panel(x - 3, BASE_Y + 2, 6, 18, 2, '#946a36');
    }
    // the dirt path
    ctx.fillStyle = 'rgba(150,110,60,0.35)';
    ctx.fillRect(150, BASE_Y + 20, 60, PEN_TOP - BASE_Y - 10);
    this.drawTreadmill(ctx);
    this.drawStall(ctx);
    // the index stand
    this.circle(BOOK.x, BOOK.y + 30, 20, 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0.6)', 2);
    this.panel(BOOK.x - 16, BOOK.y - 18, 32, 26, 5, '#7a4e26');
    this.text('📖', BOOK.x, BOOK.y - 6, { size: 20 });
    this.text('INDEX', BOOK.x, BOOK.y + 30, { size: 10, color: '#3a5a20' });
    this.drawPen(ctx);
  }

  drawTreadmill(ctx) {
    const t = TREADS[this.data.tread];
    const { x, y, w, h } = TREAD;
    this.panel(x - 6, y - 30, w + 12, h + 36, 12, '#3a3a44', t.col);
    this.panel(x - 2, y - 26, w + 4, 22, 6, '#1a1a22');
    this.text(`+${short(t.gain * SHOES[this.data.shoe].mult)}/step`, x + w / 2, y - 15, { size: 11, color: t.col });
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#26262e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    const off = this.belt % 16;
    for (let yy = y - 16 + off; yy < y + h; yy += 16) ctx.fillRect(x, yy, w, 4);
    ctx.restore();
    this.panel(x - 6, y + h - 2, w + 12, 8, 4, t.col);
    if (!this.training && !this.p.carry && dist(this.p.x, this.p.y, x + w / 2, y + h / 2) < 140) {
      this.text('Stand here', x + w / 2, y + h / 2 - 8, { size: 11, color: 'rgba(255,255,255,0.6)' });
      this.text('& tap!', x + w / 2, y + h / 2 + 8, { size: 11, color: 'rgba(255,255,255,0.6)' });
    }
  }

  drawStall(ctx) {
    const { x, y, w, h } = STALL;
    this.panel(x, y + 20, w, h - 20, 6, '#c08a50', '#7a5428');
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#e0403a';
      ctx.fillRect(x + (i * w) / 6, y, w / 6, 22);
    }
    this.panel(x + 14, y + 30, w - 28, 22, 6, '#fff4d8');
    this.text('🛒 SHOP', x + w / 2, y + 42, { size: 12, color: '#5a3a1a' });
    this.circle(SHOP_MAT.x, SHOP_MAT.y, 22, 'rgba(255,220,90,0.45)', 'rgba(255,230,140,0.9)', 2);
    this.text('🪙', SHOP_MAT.x, SHOP_MAT.y, { size: 16 });
  }

  drawPen(ctx) {
    const d = this.data;
    const bottom = WH - 12;
    this.panel(14, PEN_TOP, 332, bottom - PEN_TOP, 14, 'rgba(232,208,138,0.55)');
    ctx.strokeStyle = '#8a5e2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(130, PEN_TOP);
    ctx.lineTo(14, PEN_TOP);
    ctx.lineTo(14, bottom);
    ctx.lineTo(346, bottom);
    ctx.lineTo(346, PEN_TOP);
    ctx.lineTo(230, PEN_TOP);
    ctx.stroke();
    const inc = this.income();
    this.panel(110, PEN_TOP - 30, 140, 24, 12, 'rgba(60,36,16,0.8)');
    this.text(inc ? `+🪙${rt(inc)} a second` : 'Your pen', 180, PEN_TOP - 18, { size: 11, color: '#ffe8b0' });
    for (let i = 0; i < SLOTS.length; i++) {
      const [x, y] = SLOTS[i];
      if (i < this.cap()) {
        this.circle(x, y + 6, 22, 'rgba(160,120,60,0.35)');
        this.circle(x, y + 4, 19, '#e8d08a', '#c8a85a', 2);
      } else if (i < this.cap() + 2) {
        ctx.setLineDash([4, 4]);
        this.circle(x, y + 4, 18, null, 'rgba(120,90,40,0.45)', 2);
        ctx.setLineDash([]);
        this.text('🔒', x, y + 4, { size: 12, alpha: 0.5 });
      }
    }
    for (let i = 0; i < this.cap(); i++) {
      const s = d.slots[i];
      if (!s) continue;
      const [x, y] = SLOTS[i];
      if (s.k === 'egg') {
        const wob = s.t < 2 ? Math.sin(this.t * 30) * 1.5 : 0;
        this.drawEgg(x + wob, y, s.z, s.sz, 1.15);
        const f = 1 - s.t / ZONES[s.z].hatch;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y + 4, 23, -Math.PI / 2, -Math.PI / 2 + f * TAU);
        ctx.stroke();
        this.text(`${Math.ceil(s.t)}s`, x, y + 20, { size: 9, color: '#5a3a1a' });
      } else this.drawPet(ctx, s, x, y, i);
    }
    if (d.dog) this.emoji('🐕', this.dog.x, this.dog.y - Math.abs(Math.sin(this.dog.bob)) * 2, 24, this.dog.face);
  }

  drawPet(ctx, s, x, y, i) {
    const m = MUTS[s.mu];
    const hop = Math.max(0, Math.sin(this.t * 3 + i * 1.7)) * 3;
    if (s.mu === 3) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = `hsl(${(this.t * 140 + i * 40) % 360},90%,65%)`;
      ctx.beginPath();
      ctx.arc(x, y + 2, 21, 0, TAU);
      ctx.stroke();
    } else if (m.col) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, 24);
      g.addColorStop(0, `${m.col}cc`);
      g.addColorStop(1, `${m.col}00`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, TAU);
      ctx.fill();
    }
    this.text(ZONES[s.z].pets[s.sp][0], x, y - hop, { size: 22 * SIZES[s.sz].s });
    if (s.mu > 0) {
      const tw = (Math.sin(this.t * 5 + i) + 1) / 2;
      this.text('✦', x + 13, y - 13, { size: 7 + tw * 5, color: s.mu === 3 ? `hsl(${(this.t * 200) % 360},90%,70%)` : m.col, alpha: 0.6 + tw * 0.4 });
    }
  }

  drawCoon(ctx, c) {
    this.emoji(RACCOON, c.x, c.y, 26, c.face);
    if (c.loot) this.drawEgg(c.x, c.y - 22, c.loot.z, c.loot.sz, 0.9);
    if (c.state === 'grab') {
      const f = 1 - c.t / 3;
      ctx.strokeStyle = '#ff5a4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 20, -Math.PI / 2, -Math.PI / 2 + f * TAU);
      ctx.stroke();
    }
    if (c.state !== 'flee') this.text('Tap!', c.x, c.y - 26, { size: 11, color: '#ffffff', alpha: 0.6 + Math.sin(this.t * 8) * 0.4, stroke: 'rgba(0,0,0,0.4)', lw: 3 });
  }

  drawUI(ctx) {
    const { W, H } = this;
    const p = this.p;
    // the map down the right-hand side
    const mx = W - 8;
    const my = 64;
    const mh = 470;
    const sy = (y) => my + (clamp(y, 0, WH) / WH) * mh;
    for (let i = 0; i < NZ; i++) {
      ctx.fillStyle = ZONES[i].dark;
      ctx.fillRect(mx - 3, sy(this.y0(i)), 6, sy(this.y0(i) + ZH) - sy(this.y0(i)));
    }
    ctx.fillStyle = '#a8d878';
    ctx.fillRect(mx - 3, sy(BASE_Y), 6, sy(WH) - sy(BASE_Y));
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx - 5, sy(this.camY), 10, sy(this.camY + H) - sy(this.camY));
    for (const g of this.guards) if (g.state === 'chase' || g.state === 'wake') this.circle(mx, sy(g.y), 3, '#ff4a3a');
    this.circle(mx, sy(p.y), 3.5, '#f08a3a', '#ffffff', 1.5);
    // being chased
    const g = this.chaser;
    if (this.state === 'play' && g && p.carry) {
      const z = ZONES[g.z];
      const pulse = 0.25 + Math.sin(this.t * 8) * 0.12;
      const vg = ctx.createRadialGradient(180, 320, 200, 180, 320, 420);
      vg.addColorStop(0, 'rgba(255,40,30,0)');
      vg.addColorStop(1, `rgba(255,40,30,${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(-this.ex, -this.ey, W + this.ex * 2, H + this.ey * 2);
      this.panel(40, 52, 272, 52, 16, 'rgba(30,8,8,0.78)');
      this.text(`${z.guard} The ${z.gname.toLowerCase()} is chasing you!`, 176, 68, { size: 13 });
      const faster = this.guardPx(g) > this.myPx() + 0.5;
      this.text(`It ⚡${short(z.spd)}  ·  You ⚡${short(this.myStat())}${faster ? '  · it’s faster!' : ''}`, 176, 88, { size: 11, color: faster ? '#ff9a8a' : '#9af0b0' });
      this.panel(110, 594, 140, 30, 15, 'rgba(30,8,8,0.7)');
      this.text(`Run home ⬇ ${Math.max(0, Math.round((BASE_Y - p.y) / 10))}m`, 180, 609, { size: 12, color: '#ffe8b0' });
    } else if (this.state === 'play' && p.carry) {
      this.panel(110, 594, 140, 30, 15, 'rgba(20,14,8,0.6)');
      this.text('Bring it home ⬇', 180, 609, { size: 12, color: '#ffe8b0' });
    }
    // a raccoon in your pen while you're away
    const c = this.coon;
    if (c && c.state !== 'flee' && c.y - this.camY > H - 10) {
      const a = 0.6 + Math.sin(this.t * 10) * 0.4;
      this.panel(96, 556, 168, 32, 16, `rgba(200,40,30,${0.6 + a * 0.3})`);
      this.text('🦝 Raccoon in your pen! ⬇', 180, 572, { size: 12 });
    }
    if (this.banner && !(g && p.carry)) {
      const b = this.banner;
      const a = Math.min(1, b.t * 2, (2.8 - b.t) * 4);
      ctx.globalAlpha = a;
      this.panel(30, 120, 300, 76, 16, 'rgba(20,14,8,0.78)');
      ctx.globalAlpha = 1;
      this.text(b.title, 180, 140, { size: 20, alpha: a });
      this.text(b.sub, 180, 162, { size: 12, color: '#ffe8b0', alpha: a });
      this.text(b.note, 180, 181, { size: 12, color: b.ok ? '#9af0b0' : '#ff9a8a', alpha: a });
    }
    if (this.state === 'play' && !this.menu) this.stick.draw(this, 'rgba(255,255,255,0.55)');
  }
}
