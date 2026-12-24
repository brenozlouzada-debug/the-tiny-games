// fish.js — Reel In
// A fishing day on the dock. Hold to aim a cast, let go to throw. Let the hook sink (finger up) or reel it in
// (finger down) to reach the depth you want. When a fish bites, a "!" pops up: tap to hook it. Then keep the
// line tension in the safe band: hold to reel, let go when the fish thrashes. Bigger, deeper fish are worth more.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const SURFACE = 196;
const BOTTOM = 604;
const TIP = { x: 124, y: 104 };
const LAND = { x: 116, y: SURFACE + 6 };   // a hooked fish is reeled to here
const DAY = 120;
const SINK = 45;                          // how fast the hook sinks with your finger up
const EAGER = [1.1, 0.9, 0.7, 0.5];       // how readily fish in each zone go for the hook
const ZONES = [
  { name: 'Shallows', top: 216, bot: 300, count: 4 },
  { name: 'Midwater', top: 306, bot: 404, count: 3 },
  { name: 'Deep', top: 410, bot: 500, count: 3 },
  { name: 'Abyss', top: 508, bot: 590, count: 2 },
];
const FISH = [
  { name: 'Minnow', zone: 0, value: 3, kg: [0.05, 0.2], len: 18, color: '#b9c6d0', fin: '#8fa3b3', w: 10, str: 0.15 },
  { name: 'Sunfish', zone: 0, value: 6, kg: [0.2, 0.7], len: 24, color: '#ffb84d', fin: '#e07a2e', w: 6, str: 0.25, tall: true },
  { name: 'Perch', zone: 0, value: 9, kg: [0.3, 1.2], len: 27, color: '#a3cf5f', fin: '#e8663d', w: 4, str: 0.32, stripes: '#4f7a2a' },
  { name: 'Bass', zone: 1, value: 16, kg: [1, 3], len: 34, color: '#73a04c', fin: '#4a6e2f', w: 8, str: 0.45 },
  { name: 'Rainbow trout', zone: 1, value: 24, kg: [0.8, 2.5], len: 34, color: '#d9ccdb', fin: '#9f8ca3', w: 5, str: 0.5, band: '#ff7aa8' },
  { name: 'Pike', zone: 1, value: 38, kg: [2, 7], len: 46, color: '#93b062', fin: '#5f7d3a', w: 3, str: 0.62, spots: '#e8f0c8' },
  { name: 'Catfish', zone: 2, value: 55, kg: [3, 14], len: 46, color: '#8a6d5a', fin: '#5e4637', w: 6, str: 0.68, whiskers: true },
  { name: 'Eel', zone: 2, value: 70, kg: [1, 4], len: 56, color: '#56656f', fin: '#3a4650', w: 4, str: 0.74, eel: true },
  { name: 'Sturgeon', zone: 2, value: 130, kg: [10, 40], len: 62, color: '#8796a2', fin: '#5b6873', w: 1.6, str: 0.85, spots: '#c9d3db' },
  { name: 'Lanternfish', zone: 3, value: 190, kg: [0.4, 1.5], len: 26, color: '#2d3a58', fin: '#1d2640', w: 4, str: 0.7, glow: '#6ff7ff' },
  { name: 'Anglerfish', zone: 3, value: 320, kg: [2, 9], len: 40, color: '#45343f', fin: '#2e222a', w: 2, str: 0.9, glow: '#ffe066', angler: true },
  { name: 'Moonfish', zone: 3, value: 900, kg: [6, 20], len: 52, color: '#e2e8ff', fin: '#aab8ff', w: 0.5, str: 1, glow: '#d6deff', tall: true },
];
const avgKg = (sp) => (sp.kg[0] + sp.kg[1]) / 2;
const priceOf = (sp, kg) => sp.value * Math.pow(kg / avgKg(sp), 0.7);
const rarity = (sp) => (sp.w >= 5 ? 'Common' : sp.w >= 2.5 ? 'Uncommon' : sp.w >= 1 ? 'Rare' : 'Legendary');
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const money = (n) => `$${fmt(n)}`;
const kgText = (kg) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(1)} kg`);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const SKY = [
  [0, '#ff9e7a', '#ffe1bd'],
  [0.3, '#58b4ff', '#c4ebff'],
  [0.7, '#58b4ff', '#c4ebff'],
  [1, '#43328a', '#ff8a5c'],
];
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], k))).join(',')})`;
};

function fishIcon(sp, found) {
  const body = found ? sp.color : '#3a3756';
  const fin = found ? sp.fin : '#2a2744';
  return `<svg viewBox="0 0 44 26" width="38" height="24" aria-hidden="true"><path d="M33 13 L43 5 L43 21 Z" fill="${fin}"/><ellipse cx="19" cy="13" rx="16" ry="${sp.eel ? 5 : sp.tall ? 10 : 8}" fill="${body}"/>${found ? '<circle cx="9" cy="11" r="2.2" fill="#fff"/><circle cx="8.6" cy="11" r="1.1" fill="#123"/>' : ''}</svg>`;
}

export default class FishGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(400);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.t = 0;
    this.state = 'intro';
    this.holding = false;
    this.fish = [];
    this.lastReel = 0;
    const d = env.store.get('fish.save', null);
    this.save = Object.assign({ v: 1, journal: {}, caught: 0, bestHaul: 0, days: 0 }, d || {});
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  store() {
    const S = this.save;
    this.env.store.set('fish.save', S);
    this.env.store.set('best.fish', { haul: Math.floor(S.bestHaul), species: Object.keys(S.journal).length, total: FISH.length });
  }

  /* ---------- lifecycle ---------- */
  start() {
    const { env } = this;
    env.hud.set([['haul', 'Haul', '$0'], ['count', 'Fish', 0], ['time', 'Time', mmss(DAY)]]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', (e) => this.up(e));
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open || e.repeat || (e.code !== 'Space' && e.key !== 'Enter')) return;
      e.preventDefault();
      this.press();
    });
    this.on(window, 'keyup', (e) => {
      if (e.code !== 'Space' && e.key !== 'Enter') return;
      this.release();
    });
    this.resize();
    this.newDay();
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    clearTimeout(this.overTimer);
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.holding = false;
    if (this.state !== 'intro' && this.state !== 'over') {
      this.pausedFrom = this.state;
      if (this.state === 'charge') this.pausedFrom = 'ready';
      this.state = 'paused';
    }
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `${mmss(Math.max(0, this.left))} left today`,
        title: 'Paused',
        buttons: [
          { label: 'Resume', primary: true, action: () => { this.state = this.pausedFrom; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const s = Math.min(w / W, h / H);
    this.view.s = s;
    this.view.ox = (w - W * s) / 2;
    this.view.oy = (h - H * s) / 2;
    this.renderStatic();
  }

  /* ---------- days ---------- */
  newDay() {
    this.left = DAY;
    this.haul = 0;
    this.count = 0;
    this.biggest = null;
    this.newKinds = 0;
    this.lure = { x: TIP.x, y: TIP.y };
    this.target = null;
    this.fight = null;
    this.card = null;
    this.fish = [];
    ZONES.forEach((z, zi) => { for (let k = 0; k < z.count; k++) this.spawn(zi, true); });
    this.fx.clear();
    this.syncHud();
  }

  begin() {
    this.newDay();
    this.state = 'ready';
  }

  showIntro() {
    this.state = 'intro';
    const n = Object.keys(this.save.journal).length;
    this.env.overlay.show({
      kicker: n ? `${n} of ${FISH.length} fish found` : 'A day on the dock',
      title: 'Reel In',
      steps: [
        '<b>Hold</b> to swing the rod, <b>let go</b> to cast.',
        'Finger up, the hook sinks. Finger down, you reel it in. Deeper water holds rarer fish.',
        'When a <b>!</b> pops up, tap fast to hook the fish.',
        'Hold to reel, but let go when the fish thrashes or the line snaps. Too slack and it slips away.',
      ],
      buttons: [
        { label: 'Start fishing', primary: true, action: () => this.begin() },
        { label: 'Fish journal', action: () => this.showJournal(() => this.showIntro()) },
      ],
    });
  }

  showJournal(back) {
    const J = this.save.journal;
    const rows = FISH.map((sp, i) => {
      const found = J[i] !== undefined;
      return `<div class="shelf-row${found ? '' : ' locked'}">
        <span class="shop-ico">${fishIcon(sp, found)}</span>
        <span class="shop-info"><span class="shop-name">${found ? sp.name : '???'} <small>${rarity(sp)}</small></span><span class="shop-eff">${found ? `Biggest: ${kgText(J[i])}` : `Lives in the ${ZONES[sp.zone].name.toLowerCase()}`}</span></span>
        <span class="shelf-odds">${found ? `~${money(sp.value)}` : ''}</span>
      </div>`;
    }).join('');
    this.env.overlay.show({
      kicker: 'Fish journal',
      title: `${Object.keys(J).length} / ${FISH.length} found`,
      html: `<div class="shop-list">${rows}</div>`,
      buttons: [{ label: 'Close', primary: true, action: back }],
    });
  }

  endDay() {
    const { sfx, overlay } = this.env;
    const S = this.save;
    this.state = 'over';
    this.holding = false;
    S.days++;
    const isBest = this.haul > S.bestHaul;
    if (isBest) S.bestHaul = this.haul;
    this.store();
    this.overTimer = setTimeout(() => {
      if (isBest && this.haul > 0) sfx.win();
      else sfx.lose();
      const b = this.biggest;
      overlay.show({
        kicker: 'Sunset',
        title: isBest && this.haul > 0 ? 'Best day yet!' : 'Day over',
        badge: isBest && this.haul > 0 ? 'Personal best' : '',
        stats: [
          ['Fish caught', fmt(this.count)],
          ['Day\'s haul', money(this.haul)],
          ['Biggest catch', b ? `${b.sp.name}, ${kgText(b.kg)}` : 'None'],
          ...(this.newKinds ? [['New in journal', `+${this.newKinds}`]] : []),
          ['Best day', money(S.bestHaul)],
        ],
        buttons: [
          { label: 'Fish again', primary: true, action: () => this.begin() },
          { label: 'Fish journal', action: () => this.showJournal(() => this.endDayCard()) },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 600);
  }

  endDayCard() {
    clearTimeout(this.overTimer);
    this.state = 'over';
    this.env.overlay.show({
      kicker: 'Sunset',
      title: 'Day over',
      stats: [['Fish caught', fmt(this.count)], ['Day\'s haul', money(this.haul)], ['Best day', money(this.save.bestHaul)]],
      buttons: [
        { label: 'Fish again', primary: true, action: () => this.begin() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('haul', money(this.haul));
    hud.update('count', this.count);
    hud.update('time', mmss(Math.max(0, this.left)));
    hud.warn('time', this.left <= 15 && this.state !== 'over');
  }

  /* ---------- fish ---------- */
  spawn(zi, anywhere) {
    const z = ZONES[zi];
    const list = FISH.filter((f) => f.zone === zi);
    let r = Math.random() * list.reduce((a, f) => a + f.w, 0);
    let sp = list[0];
    for (const f of list) {
      r -= f.w;
      if (r <= 0) {
        sp = f;
        break;
      }
    }
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = rand(z.top + 10, z.bot - 10);
    this.fish.push({
      sp, zi, dir, y, baseY: y,
      x: anywhere ? rand(30, W - 30) : dir > 0 ? -40 : W + 40,
      speed: rand(16, 30) * (1 + sp.str * 0.4),
      kg: sp.kg[0] + (sp.kg[1] - sp.kg[0]) * Math.pow(Math.random(), 1.6),
      state: 'swim', t: rand(0, 10), wig: rand(0, TAU),
    });
  }

  /* ---------- input ---------- */
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.env.overlay.open) return;
    this.press();
  }

  up() { this.release(); }

  press() {
    const { sfx, haptic } = this.env;
    if (this.state === 'landed') {
      this.card.t = Math.max(this.card.t, 1.8);
      return;
    }
    this.holding = true;
    if (this.state === 'ready') {
      this.state = 'charge';
      this.power = 0;
      this.chargeT = 0;
      sfx.charge();
      return;
    }
    if (this.state !== 'water' || !this.target) return;
    const f = this.target;
    if (f.state === 'bite') {
      this.hook(f);
    } else if (f.state === 'nibble') {
      this.scare(f, 'Too early!');
      haptic('error');
    } else if (f.state === 'approach') {
      f.state = 'swim';
      this.target = null;
    }
  }

  release() {
    if (!this.holding) return;
    this.holding = false;
    if (this.state === 'charge') this.cast();
  }

  cast() {
    this.state = 'air';
    const tx = 140 + this.power * 196;
    this.throwFrom = { x: TIP.x, y: TIP.y };
    this.throwTo = { x: tx, y: SURFACE };
    this.throwT = 0;
    this.env.sfx.cast();
    this.env.haptic('light');
  }

  scare(f, text) {
    f.state = 'flee';
    f.dir = f.x < this.lure.x ? -1 : 1;
    f.t = 0;
    this.target = null;
    this.fx.text(text, this.lure.x, this.lure.y - 26, { color: '#ffd1d1', size: 15, life: 0.8 });
  }

  hook(f) {
    const { sfx, haptic } = this.env;
    this.state = 'fight';
    f.state = 'hooked';
    this.fight = { f, tension: 0.3, stamina: 1, dash: 0, dashIn: rand(0.8, 1.8), slack: 0 };
    this.target = null;
    sfx.splash();
    haptic('heavy');
    this.shake.add(4);
    this.fx.text('Hooked!', f.x, f.y - 30, { color: '#ffe066', size: 18, life: 0.8 });
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const st = this.state;
    const live = st !== 'intro' && st !== 'paused' && st !== 'over';
    if (live) {
      this.left -= dt;
      if (this.left <= 0 && (st === 'ready' || st === 'charge' || st === 'air' || st === 'water')) {
        this.left = 0;
        this.endDay();
      }
    }
    if (st !== 'paused') this.swim(dt);
    if (st === 'charge') {
      this.chargeT += dt;
      const k = (this.chargeT * 0.9) % 2;
      this.power = k < 1 ? k : 2 - k;
    } else if (st === 'air') {
      this.throwT += dt / 0.55;
      const k = Math.min(1, this.throwT);
      this.lure.x = lerp(this.throwFrom.x, this.throwTo.x, k);
      this.lure.y = lerp(this.throwFrom.y, this.throwTo.y, k) - Math.sin(k * Math.PI) * 70;
      if (k >= 1) {
        this.state = 'water';
        this.env.sfx.plunk();
        this.fx.burst(this.lure.x, SURFACE, { count: 12, colors: ['#ffffff', '#bfe8ff'], speed: 140, angle: -Math.PI / 2, spread: 1.6, life: 0.5, size: 3, gravity: 500, shape: 'square' });
      }
    } else if (st === 'water') this.moveLure(dt);
    else if (st === 'fight') this.fightStep(dt);
    else if (st === 'landed') {
      this.card.t += dt;
      if (this.card.t > 2.6) {
        this.card = null;
        this.state = 'ready';
        this.lure = { x: TIP.x, y: TIP.y };
      }
    }
    if (Math.random() < dt * 2) this.fx.burst(rand(20, W - 20), BOTTOM - 4, { count: 1, color: 'rgba(255,255,255,0.6)', speed: 10, angle: -Math.PI / 2, spread: 0.4, life: 3, size: 2.5, gravity: -40, drag: 0.4 });
    this.fx.update(dt);
    this.shake.update(dt);
    if (live) this.syncHud();
    this.render();
  }

  swim(dt) {
    const lure = this.lure;
    const lureStill = this.state === 'water' && !this.holding;
    for (const f of this.fish) {
      f.t += dt;
      f.wig += dt * (f.state === 'flee' ? 18 : 7);
      if (f.state === 'swim') {
        f.x += f.dir * f.speed * dt;
        f.y = f.baseY + Math.sin(f.t * 0.8) * 6;
        if (Math.random() < dt * 0.08) f.dir *= -1;
        if (lureStill && !this.target && Math.abs(f.y - lure.y) < 60 && Math.abs(f.x - lure.x) < 130 && lure.y > SURFACE + 10) {
          if (Math.random() < dt * EAGER[f.zi]) {
            f.state = 'approach';
            this.target = f;
          }
        }
      } else if (f.state === 'approach') {
        const z = ZONES[f.zi];
        if (!lureStill || lure.y > z.bot + 30 || lure.y < z.top - 30) {
          f.state = 'swim';
          this.target = null;
          continue;
        }
        f.dir = lure.x >= f.x ? 1 : -1;
        const tx = lure.x - (f.dir * f.sp.len) / 2;
        const dx = tx - f.x;
        const dy = lure.y - f.y;
        const d = Math.hypot(dx, dy);
        const sp = 60 * dt;
        if (d <= sp + 1) {
          f.x = tx;
          f.y = lure.y;
          f.state = 'nibble';
          f.t = 0;
          f.until = rand(0.5, 1.5);
        } else {
          f.x += (dx / d) * sp;
          f.y += (dy / d) * sp;
        }
      } else if (f.state === 'nibble') {
        f.x = lure.x - (f.dir * f.sp.len) / 2 + Math.sin(f.t * 22) * 2;
        if (f.t >= f.until) {
          f.state = 'bite';
          f.t = 0;
          this.env.sfx.bite();
          this.env.haptic('medium');
        }
      } else if (f.state === 'bite') {
        if (f.t > 0.8) this.scare(f, 'It got away');
      } else if (f.state === 'flee') {
        f.x += f.dir * 120 * dt;
        if (f.t > 2.5) {
          f.state = 'swim';
          f.baseY = clamp(f.y, ZONES[f.zi].top + 10, ZONES[f.zi].bot - 10);
        }
      }
    }
    // fish that swim off the edge are replaced by new ones
    const before = this.fish.length;
    this.fish = this.fish.filter((f) => f.state === 'hooked' || f === this.target || (f.x > -60 && f.x < W + 60));
    if (this.fish.length < before) {
      ZONES.forEach((z, zi) => {
        const n = this.fish.filter((f) => f.zi === zi && f.state !== 'hooked').length;
        for (let k = n; k < z.count; k++) this.spawn(zi, false);
      });
    }
  }

  moveLure(dt) {
    const L = this.lure;
    if (this.holding) {
      const dx = LAND.x - L.x;
      const dy = LAND.y - L.y;
      const d = Math.hypot(dx, dy);
      const sp = 140 * dt;
      if (d <= sp + 4) {
        this.state = 'ready';
        this.lure = { x: TIP.x, y: TIP.y };
        this.holding = false;
        return;
      }
      L.x += (dx / d) * sp;
      L.y += (dy / d) * sp;
      if (this.t - this.lastReel > 0.09) {
        this.lastReel = this.t;
        this.env.sfx.reel();
      }
    } else {
      // a nibbling fish holds the hook still
      const held = this.target && (this.target.state === 'nibble' || this.target.state === 'bite');
      if (!held) L.y = Math.min(BOTTOM - 8, L.y + SINK * dt);
    }
  }

  fightStep(dt) {
    const { sfx, haptic } = this.env;
    const F = this.fight;
    const f = F.f;
    const s = f.sp.str;
    const tired = 0.45 + 0.55 * F.stamina;
    if (F.dash > 0) F.dash -= dt;
    else {
      F.dashIn -= dt;
      if (F.dashIn <= 0) {
        F.dash = rand(0.5, 1) * (0.6 + s * 0.6);
        F.dashIn = rand(1.3, 3);
        sfx.thrash();
      }
    }
    const dashing = F.dash > 0;
    if (this.holding) {
      F.tension += (0.2 + s * 0.5 + (dashing ? 1.4 : 0)) * tired * dt;
      const sp = (100 - s * 45) * (dashing ? 0.15 : 1) * dt;
      const dx = LAND.x - f.x;
      const dy = LAND.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      f.x += (dx / d) * sp;
      f.y += (dy / d) * sp;
      f.dir = dx < 0 ? -1 : 1;
      if (this.t - this.lastReel > 0.08) {
        this.lastReel = this.t;
        sfx.reel();
      }
    } else {
      F.tension -= 0.6 * dt;
    }
    if (!this.holding || dashing) {
      const run = (35 + s * 75) * tired * (dashing ? 1.7 : 1) * (this.holding ? 0.5 : 1) * dt;
      const ax = f.x - LAND.x;
      const ay = f.y - LAND.y + 60;
      const d = Math.hypot(ax, ay) || 1;
      const wob = Math.sin(this.t * 2 + f.wig) * 0.5;
      f.x = clamp(f.x + ((ax / d) + wob * (ay / d)) * run, 24, W - 16);
      f.y = clamp(f.y + ((ay / d) - wob * (ax / d)) * run, SURFACE + 16, BOTTOM - 10);
      f.dir = ax > 0 ? 1 : -1;
    }
    F.stamina = Math.max(0, F.stamina - dt * (0.03 + (F.tension > 0.4 ? 0.07 : 0)));
    F.tension = clamp(F.tension, 0, 1.05);
    this.lure.x = f.x + (f.dir * f.sp.len) / 2;
    this.lure.y = f.y;
    if (F.tension >= 1) {
      sfx.lineSnap();
      haptic('error');
      this.shake.add(6);
      return this.lose(f, 'Snap! The line broke');
    }
    F.slack = F.tension <= 0.02 ? F.slack + dt : 0;
    if (F.slack > 1.6) {
      sfx.wrong();
      return this.lose(f, 'It slipped off the hook');
    }
    if (Math.hypot(f.x - LAND.x, f.y - LAND.y) < 22) this.land(f);
    return undefined;
  }

  lose(f, text) {
    this.fight = null;
    f.state = 'flee';
    f.t = 0;
    f.dir = 1;
    this.env.toast(text);
    this.state = 'ready';
    this.lure = { x: TIP.x, y: TIP.y };
  }

  land(f) {
    const { sfx, haptic } = this.env;
    const S = this.save;
    const i = FISH.indexOf(f.sp);
    const price = priceOf(f.sp, f.kg);
    const isNew = S.journal[i] === undefined;
    const record = !isNew && f.kg > S.journal[i];
    if (isNew || record) S.journal[i] = Math.round(f.kg * 100) / 100;
    if (isNew) this.newKinds++;
    S.caught++;
    this.haul += price;
    this.count++;
    if (!this.biggest || price > priceOf(this.biggest.sp, this.biggest.kg)) this.biggest = { sp: f.sp, kg: f.kg };
    this.store();
    this.fish = this.fish.filter((x) => x !== f);
    this.spawn(f.zi, false);
    this.fight = null;
    this.state = 'landed';
    this.card = { sp: f.sp, kg: f.kg, price, isNew, record, t: 0 };
    this.fx.burst(LAND.x, SURFACE, { count: 18, colors: ['#ffffff', '#bfe8ff'], speed: 200, angle: -Math.PI / 2, spread: 1.4, life: 0.6, size: 3, gravity: 500, shape: 'square' });
    sfx.landed(f.sp.zone >= 2 || isNew);
    haptic('success');
  }

  /* ---------- drawing ---------- */
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const c = this.layer || (this.layer = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#071433';
    g.fillRect(0, 0, w, h);
    g.translate(ox, oy);
    g.scale(s, s);
    const ex = ox / s + 2;
    const ey = oy / s + 2;
    const water = g.createLinearGradient(0, SURFACE, 0, BOTTOM);
    water.addColorStop(0, '#3fb0de');
    water.addColorStop(0.3, '#1f78b4');
    water.addColorStop(0.65, '#123f7a');
    water.addColorStop(1, '#081638');
    g.fillStyle = water;
    g.fillRect(-ex, SURFACE, W + 2 * ex, H - SURFACE + ey);
    // light rays
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (const [x, wd] of [[150, 30], [230, 44], [310, 26]]) {
      g.beginPath();
      g.moveTo(x, SURFACE);
      g.lineTo(x + wd, SURFACE);
      g.lineTo(x + wd - 60, 420);
      g.lineTo(x - 90, 420);
      g.fill();
    }
    // sand, rocks and weeds
    g.fillStyle = '#5a4a3a';
    g.beginPath();
    g.moveTo(-ex, BOTTOM);
    for (let x = -ex; x <= W + ex; x += 20) g.lineTo(x, BOTTOM - 4 + Math.sin(x * 0.07) * 4);
    g.lineTo(W + ex, H + ey);
    g.lineTo(-ex, H + ey);
    g.fill();
    g.fillStyle = '#3c3240';
    for (const [x, r] of [[60, 14], [210, 10], [300, 16]]) {
      g.beginPath();
      g.ellipse(x, BOTTOM, r, r * 0.7, 0, Math.PI, 0);
      g.fill();
    }
    g.strokeStyle = '#2f6b4f';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const x of [30, 120, 175, 250, 335]) {
      g.beginPath();
      g.moveTo(x, BOTTOM);
      g.quadraticCurveTo(x + 10, BOTTOM - 30, x - 4, BOTTOM - 56);
      g.stroke();
    }
    g.lineCap = 'butt';
    // depth labels
    g.font = `800 9px ${FONT}`;
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,0.28)';
    for (const z of ZONES) g.fillText(z.name.toUpperCase(), W - 8, z.top + 2);
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.setLineDash([4, 6]);
    g.lineWidth = 1;
    for (const z of ZONES.slice(1)) {
      g.beginPath();
      g.moveTo(0, z.top - 3);
      g.lineTo(W, z.top - 3);
      g.stroke();
    }
    g.setLineDash([]);
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.layer, 0, 0, w, h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    const ex = ox / s + 2;
    const ey = oy / s + 2;

    // sky through the day
    const k = clamp(1 - this.left / DAY, 0, 1);
    let a = SKY[0];
    let b = SKY[SKY.length - 1];
    for (let i = 0; i < SKY.length - 1; i++) {
      if (k >= SKY[i][0] && k <= SKY[i + 1][0]) {
        a = SKY[i];
        b = SKY[i + 1];
        break;
      }
    }
    const kk = (k - a[0]) / (b[0] - a[0] || 1);
    const sky = ctx.createLinearGradient(0, -ey, 0, SURFACE);
    sky.addColorStop(0, mix(a[1], b[1], kk));
    sky.addColorStop(1, mix(a[2], b[2], kk));
    ctx.fillStyle = sky;
    ctx.fillRect(-ex, -ey, W + 2 * ex, SURFACE + ey);
    const sx = lerp(20, 340, k);
    const sy = 150 - Math.sin(k * Math.PI) * 110;
    const sun = ctx.createRadialGradient(sx, sy, 3, sx, sy, 36);
    sun.addColorStop(0, 'rgba(255,250,220,1)');
    sun.addColorStop(0.45, k > 0.8 ? 'rgba(255,170,110,0.9)' : 'rgba(255,230,150,0.9)');
    sun.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(sx - 40, sy - 40, 80, 80);
    // far shore
    ctx.fillStyle = 'rgba(40,90,70,0.55)';
    ctx.beginPath();
    ctx.moveTo(150, SURFACE);
    ctx.quadraticCurveTo(230, SURFACE - 34, 300, SURFACE - 16);
    ctx.quadraticCurveTo(340, SURFACE - 26, W + ex, SURFACE - 12);
    ctx.lineTo(W + ex, SURFACE);
    ctx.fill();

    // fish (behind the surface glare)
    for (const f of this.fish) this.drawFish(f.sp, f.x, f.y, f.dir, 1, f.wig, f.state === 'hooked' && this.fight && this.fight.dash > 0);

    // surface
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-ex, SURFACE);
    for (let x = -ex; x <= W + ex; x += 10) ctx.lineTo(x, SURFACE + Math.sin(x * 0.06 + this.t * 2) * 1.6);
    ctx.lineTo(W + ex, SURFACE + 3);
    ctx.lineTo(-ex, SURFACE + 3);
    ctx.fill();

    this.drawDock(ex);
    this.drawLine();
    this.drawUI();
    this.fx.draw(ctx);
  }

  drawDock(ex) {
    const { ctx } = this;
    ctx.fillStyle = '#6b4a2e';
    for (const x of [24, 88]) ctx.fillRect(x - 5, 150, 10, 110);
    ctx.fillStyle = '#9c6b3f';
    ctx.fillRect(-ex, 148, 112 + ex, 12);
    ctx.fillStyle = '#7d5433';
    ctx.fillRect(-ex, 160, 112 + ex, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    for (let x = 10; x < 112; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 148);
      ctx.lineTo(x, 160);
      ctx.stroke();
    }
    // bucket of the day's catch
    ctx.fillStyle = '#5b8fd1';
    ctx.beginPath();
    ctx.moveTo(22, 128);
    ctx.lineTo(44, 128);
    ctx.lineTo(41, 148);
    ctx.lineTo(25, 148);
    ctx.fill();
    if (this.count) {
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.ellipse(33, 127, 9, 3, 0, 0, TAU);
      ctx.fill();
    }
    // the angler: raincoat, bucket hat, rod
    const tension = this.fight ? this.fight.tension : 0;
    const lean = this.state === 'charge' ? -this.power * 0.25 : this.holding ? 0.06 : 0;
    ctx.save();
    ctx.translate(68, 148);
    ctx.rotate(lean);
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    roundRectPath(ctx, -12, -32, 24, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath();
    ctx.arc(0, -40, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2f7a5a';
    ctx.beginPath();
    ctx.ellipse(0, -46, 15, 4, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    roundRectPath(ctx, -9, -56, 18, 11, 5);
    ctx.fill();
    ctx.fillStyle = '#2a1d14';
    ctx.beginPath();
    ctx.arc(4, -40, 1.4, 0, TAU);
    ctx.fill();
    ctx.restore();
    // rod: bends with line tension and swings back while charging
    const back = this.state === 'charge' ? this.power : 0;
    const tip = this.rodTip();
    ctx.strokeStyle = '#3b2a1e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(80, 132);
    ctx.quadraticCurveTo(102 - back * 20, 112 - back * 30 + tension * 8, tip.x, tip.y);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.arc(82, 130, 4, 0, TAU);
    ctx.fill();
  }

  rodTip() {
    const back = this.state === 'charge' ? this.power : 0;
    const tension = this.fight ? this.fight.tension : 0;
    return { x: TIP.x - back * 46, y: TIP.y - back * 34 + tension * 16 };
  }

  drawLine() {
    const { ctx } = this;
    const st = this.state;
    if (st === 'ready' || st === 'charge' || st === 'intro' || st === 'over' || st === 'landed') {
      const tip = this.rodTip();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x, tip.y + 22);
      ctx.stroke();
      this.hookAt(tip.x, tip.y + 22);
      return;
    }
    const tip = this.rodTip();
    const L = this.lure;
    const tension = this.fight ? this.fight.tension : 0.35;
    const sag = (1 - Math.min(1, tension * 1.3)) * 36;
    ctx.strokeStyle = this.fight && tension > 0.8 ? '#ff8a8a' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + L.x) / 2, (tip.y + L.y) / 2 + sag, L.x, L.y);
    ctx.stroke();
    if (st !== 'fight') this.hookAt(L.x, L.y);
  }

  hookAt(x, y) {
    const { ctx } = this;
    ctx.strokeStyle = '#d7dde5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y + 3, 3, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#ff7aa8';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 6, 3.5, 2.2, 0.4 + Math.sin(this.t * 6) * 0.3, 0, TAU);
    ctx.fill();
  }

  drawUI() {
    const { ctx } = this;
    const st = this.state;
    if (st === 'ready') {
      const pulse = 0.6 + 0.4 * Math.sin(this.t * 4);
      ctx.globalAlpha = pulse;
      this.tag(196, 60, 'Hold to cast', '#ffffff', 'rgba(10,30,60,0.75)');
      ctx.globalAlpha = 1;
    } else if (st === 'charge') {
      const x0 = 150;
      ctx.fillStyle = 'rgba(10,30,60,0.75)';
      ctx.beginPath();
      roundRectPath(ctx, x0, 50, 180, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      roundRectPath(ctx, x0 + 3, 53, 174 * this.power, 10, 5);
      ctx.fill();
      this.tag(240, 30, 'Let go to cast', '#ffffff', 'rgba(10,30,60,0.75)');
      const tx = 140 + this.power * 196;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(tx, SURFACE + 1, 14, 4, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (st === 'water') {
      const z = ZONES.find((zz) => this.lure.y < zz.bot + 4) || ZONES[3];
      if (this.lure.y > SURFACE + 8) this.tag(this.lure.x + (this.lure.x > 260 ? -44 : 44), this.lure.y, z.name, '#e6f6ff', 'rgba(10,30,60,0.7)');
      const f = this.target;
      if (f && f.state === 'bite') {
        const pop = Math.min(1, f.t / 0.12);
        ctx.font = `900 ${Math.round(34 * pop)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#3b2a0c';
        ctx.lineWidth = 4;
        ctx.strokeText('!', this.lure.x, this.lure.y - 34);
        ctx.fillText('!', this.lure.x, this.lure.y - 34);
        this.tag(this.lure.x, this.lure.y - 62, 'TAP!', '#2b1a00', '#ffe066');
      } else if (this.save.caught < 2) {
        this.tag(196, 60, this.holding ? 'Reeling in…' : 'Wait for a bite', '#ffffff', 'rgba(10,30,60,0.75)');
      }
    } else if (st === 'fight') {
      const F = this.fight;
      const x0 = 70;
      const wd = 220;
      ctx.fillStyle = 'rgba(10,30,60,0.8)';
      ctx.beginPath();
      roundRectPath(ctx, x0 - 6, 22, wd + 12, 30, 15);
      ctx.fill();
      // safe band in the middle, danger at the right end
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x0, 31, wd, 12);
      ctx.fillStyle = 'rgba(80,220,120,0.35)';
      ctx.fillRect(x0 + wd * 0.15, 31, wd * 0.6, 12);
      ctx.fillStyle = 'rgba(255,80,80,0.45)';
      ctx.fillRect(x0 + wd * 0.85, 31, wd * 0.15, 12);
      const tx = x0 + wd * clamp(F.tension, 0, 1);
      ctx.fillStyle = F.tension > 0.85 ? '#ff5d5d' : F.tension < 0.08 ? '#9fb3c8' : '#ffffff';
      ctx.beginPath();
      roundRectPath(ctx, tx - 4, 26, 8, 22, 4);
      ctx.fill();
      ctx.font = `900 10px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('LINE', x0 - 2, 16);
      let msg = '';
      if (F.dash > 0 && this.holding) msg = 'It\'s thrashing! Let go!';
      else if (F.tension > 0.85) msg = 'Too tight!';
      else if (F.slack > 0.4) msg = 'Reel it in!';
      if (msg) this.tag(W / 2, 74, msg, '#ffffff', F.slack > 0.4 && !(F.dash > 0) ? 'rgba(40,90,160,0.9)' : 'rgba(200,50,50,0.9)');
    } else if (st === 'landed') this.drawCard();
  }

  drawCard() {
    const { ctx } = this;
    const c = this.card;
    const pop = Math.min(1, c.t / 0.25);
    const sc = 0.8 + 0.2 * (1 - Math.pow(1 - pop, 3));
    ctx.save();
    ctx.translate(W / 2, 300);
    ctx.scale(sc, sc);
    ctx.globalAlpha = Math.min(1, c.t / 0.15) * (c.t > 2.3 ? Math.max(0, 1 - (c.t - 2.3) / 0.3) : 1);
    ctx.fillStyle = 'rgba(12,24,52,0.92)';
    ctx.beginPath();
    roundRectPath(ctx, -130, -92, 260, 184, 22);
    ctx.fill();
    ctx.strokeStyle = c.sp.glow || '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (c.isNew || c.record) this.tag(0, -92, c.isNew ? 'NEW FISH!' : 'BIGGEST YET!', '#2b1a00', '#ffe066');
    const scale = Math.min(2.2, 120 / c.sp.len);
    this.drawFish(c.sp, 0, -34, 1, scale, this.t * 3, false);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText(c.sp.name, 0, 22);
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(`${kgText(c.kg)} · ${rarity(c.sp)}`, 0, 46);
    ctx.font = `900 20px ${FONT}`;
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`+${money(c.price)}`, 0, 72);
    ctx.restore();
  }

  drawFish(sp, x, y, dir, scale, wig, thrash) {
    const { ctx } = this;
    const L = sp.len;
    const ht = sp.eel ? L * 0.2 : sp.tall ? L * 0.56 : L * 0.42;
    const w = Math.sin(wig) * (thrash ? 0.5 : 0.18);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);
    if (thrash) ctx.rotate(Math.sin(this.t * 30) * 0.2);
    if (sp.glow) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, L * 0.9);
      g.addColorStop(0, `${sp.glow}55`);
      g.addColorStop(1, `${sp.glow}00`);
      ctx.fillStyle = g;
      ctx.fillRect(-L, -L, L * 2, L * 2);
    }
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(-L * 0.4, 0);
    ctx.lineTo(-L * 0.68, -ht * 0.55 + w * L * 0.3);
    ctx.lineTo(-L * 0.68, ht * 0.55 + w * L * 0.3);
    ctx.closePath();
    ctx.fill();
    if (!sp.eel) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.15, -ht * 0.4);
      ctx.quadraticCurveTo(0, -ht * 0.85, L * 0.12, -ht * 0.4);
      ctx.fill();
    }
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.5, ht * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, ht * 0.18, L * 0.4, ht * 0.22, 0, 0, TAU);
    ctx.fill();
    if (sp.stripes) {
      ctx.fillStyle = sp.stripes;
      for (const sx of [-0.2, 0, 0.2]) ctx.fillRect(L * sx - 1.5, -ht * 0.42, 3, ht * 0.6);
    }
    if (sp.band) {
      ctx.fillStyle = sp.band;
      ctx.fillRect(-L * 0.38, -ht * 0.08, L * 0.7, ht * 0.18);
    }
    if (sp.spots) {
      ctx.fillStyle = sp.spots;
      for (let k = 0; k < 5; k++) ctx.fillRect(-L * 0.3 + k * L * 0.13, -ht * 0.2 + (k % 2) * ht * 0.2, 2.2, 2.2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(L * 0.3, -ht * 0.1, Math.max(1.8, L * 0.06), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#10202e';
    ctx.beginPath();
    ctx.arc(L * 0.31, -ht * 0.1, Math.max(1, L * 0.03), 0, TAU);
    ctx.fill();
    if (sp.whiskers) {
      ctx.strokeStyle = sp.fin;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(L * 0.45, 0);
      ctx.quadraticCurveTo(L * 0.6, ht * 0.3, L * 0.55, ht * 0.6);
      ctx.moveTo(L * 0.45, ht * 0.08);
      ctx.quadraticCurveTo(L * 0.7, ht * 0.2, L * 0.68, ht * 0.45);
      ctx.stroke();
    }
    if (sp.angler) {
      ctx.strokeStyle = sp.fin;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(L * 0.2, -ht * 0.45);
      ctx.quadraticCurveTo(L * 0.4, -ht * 1.2, L * 0.62, -ht * 0.7);
      ctx.stroke();
      ctx.fillStyle = sp.glow;
      ctx.beginPath();
      ctx.arc(L * 0.62, -ht * 0.7, 3 + Math.sin(this.t * 4) * 0.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  tag(x, y, text, fg, bg) {
    const { ctx } = this;
    ctx.font = `900 12px ${FONT}`;
    const tw = ctx.measureText(text).width + 18;
    ctx.fillStyle = bg;
    ctx.beginPath();
    roundRectPath(ctx, x - tw / 2, y - 11, tw, 22, 11);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }
}

export { FISH, priceOf };
