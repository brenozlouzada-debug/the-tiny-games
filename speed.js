// speed.js — Speed Rush
// A +1-speed runner. Your speed goes up every second you run. Walls block the track, each with a number:
// smash one if your speed is at least that number, or crash and the run ends. Switch lanes to pick the
// biggest wall you can break, grab speed pads and trophies, and dodge cones. Spend wins on upgrades between
// runs, and rebirth to multiply your speed gain.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const LANES = [100, 180, 260];
const TRACK_L = 58;
const TRACK_R = 302;
const RUN_Y = 520;              // the runner's screen height
const PX_PER_M = 20;
const ROW_GAP = 34 * PX_PER_M;  // from one wall row to the next
const WORLD_M = 500;            // length of each world
const WORLD_PX = WORLD_M * PX_PER_M;
const WORLDS = [
  { name: 'Meadow', side: '#5cbf4a', side2: '#52b041', track: '#e6cf9f', line: '#fff6dc', deco: 'tree', curb: ['#ff5d5d', '#ffffff'], bits: ['#ffffff', '#ffd166', '#ff8fb8'] },
  { name: 'Desert', side: '#f0c36d', side2: '#e8b658', track: '#c98d55', line: '#ffe1b0', deco: 'cactus', curb: ['#d9573b', '#fff1d6'], bits: ['#c9934a', '#d9a65a'] },
  { name: 'Snowfield', side: '#eef5ff', side2: '#dfeaf8', track: '#9fc4e8', line: '#ffffff', deco: 'pine', curb: ['#4a8fe0', '#ffffff'], bits: ['#c9dcf2', '#b4cbe8'] },
  { name: 'Volcano', side: '#4a2626', side2: '#3e1f1f', track: '#2d2a33', line: '#ff7a3d', deco: 'rock', curb: ['#ff7a3d', '#2a1a1a'], bits: ['#ff7a3d', '#6a3030'] },
  { name: 'Neon City', side: '#1d1b3a', side2: '#24214a', track: '#2c2954', line: '#4df0ff', deco: 'tower', curb: ['#ff4fd8', '#4df0ff'], bits: ['#4df0ff', '#ff4fd8'] },
  { name: 'Outer Space', side: '#0c0c22', side2: '#12122e', track: '#3a3f6b', line: '#c9b8ff', deco: 'star', curb: ['#8f7bff', '#e6ddff'], bits: ['#8f7bff', '#ffffff'] },
];
const worldOf = (i) => WORLDS[i % WORLDS.length];
const wallAt = (m) => 0.9 * Math.pow(1 + m / 100, 2.7);   // the typical wall number at m metres

const UPS = [
  { id: 'legs', name: 'Faster legs', icon: '👟', base: 10, grow: 1.6 },
  { id: 'start', name: 'Head start', icon: '🚀', base: 15, grow: 1.65 },
  { id: 'trophy', name: 'Shiny trophies', icon: '🏆', base: 30, grow: 1.75 },
  { id: 'turbo', name: 'Turbo pads', icon: '⚡', base: 40, grow: 1.9, max: 10 },
  { id: 'shield', name: 'Bubble shield', icon: '🛡️', base: 150, grow: 4, max: 3 },
];
const upCost = (u, l) => Math.round(u.base * Math.pow(u.grow, l));
const rebNeed = (r) => 1500 * Math.pow(5, r);

const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];
const short = (n) => {
  if (n < 1000) return String(Math.floor(n));
  let i = 0;
  while (n >= 999.5 && i < SUFFIX.length - 1) {
    n /= 1000;
    i++;
  }
  return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + SUFFIX[i];
};
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
// two significant digits reads well on a wall: 7, 45, 230, 1.2K
const nice = (v) => {
  if (v < 10) return Math.max(1, Math.round(v));
  const mag = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / mag) * mag;
};
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default class SpeedGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(500);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.t = 0;
    this.phase = 0;
    this.hudIn = 0;
    this.ptr = null;
    this.state = 'ready';
    this.S = this.load();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  /* ---------- save data ---------- */
  load() {
    const d = this.env.store.get('speed.save', null);
    const lv = { legs: 0, start: 0, trophy: 0, turbo: 0, shield: 0 };
    const S = { v: 1, wins: 0, lv, reb: 0, cycleTop: 0, bestM: 0, top: 0, runs: 0 };
    this.isNew = !(d && d.v === 1);
    if (!this.isNew) {
      Object.assign(S, d);
      S.lv = Object.assign(lv, d.lv || {});
    }
    return S;
  }

  save() {
    const S = this.S;
    this.env.store.set('speed.save', S);
    if (S.runs) this.env.store.set('best.speed', { dist: Math.floor(S.bestM), speed: Math.floor(S.top), reb: S.reb });
  }

  /* ---------- numbers ---------- */
  rebMult() { return 1 + this.S.reb; }
  gainAt(l) { return (1 + l) * this.rebMult(); }
  startAt(l) { return (10 + 15 * l) * this.rebMult(); }
  winAt(l) { return (1 + 0.2 * l) * (1 + 0.5 * this.S.reb); }
  padSecs(l) { return 2 + 0.5 * l; }   // a speed pad gives this many seconds' worth of speed gain
  gain() { return this.gainAt(this.S.lv.legs); }
  winMult() { return this.winAt(this.S.lv.trophy); }
  vel() { return 270 + 330 * (1 - Math.exp(-this.rt / 40)); }

  /* ---------- lifecycle ---------- */
  start() {
    const { env } = this;
    env.hud.set([['speed', 'Speed', '0'], ['wins', 'Wins', short(this.S.wins)], ['dist', 'Distance', '0 m']]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', () => { this.ptr = null; });
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') this.steer(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd') this.steer(1);
      else return;
      e.preventDefault();
    });
    this.resize();
    this.newRun();
    this.loop.start();
    if (this.isNew) this.showIntro();
    else this.showReady();
  }

  destroy() {
    this.loop.stop();
    clearTimeout(this.overTimer);
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.ptr = null;
    if (this.state === 'run') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `${fmt(this.dist / PX_PER_M)} m`,
        title: 'Paused',
        buttons: [
          { label: 'Resume', primary: true, action: () => { this.state = 'run'; } },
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
  }

  /* ---------- runs ---------- */
  newRun() {
    this.dist = 0;
    this.rt = 0;
    this.tick = 0;
    this.speed = this.startAt(this.S.lv.start);
    this.lane = 1;
    this.x = LANES[1];
    this.objs = [{ d: 0, type: 'start', lane: -1 }];
    this.nextRow = 40 * PX_PER_M;
    this.rowN = 0;
    this.nextFinish = WORLD_PX;
    this.shields = this.S.lv.shield;
    this.runWins = 0;
    this.walls = 0;
    this.topRun = this.speed;
    this.crashT = 0;
    this.hitBy = null;
    this.fx.clear();
    this.syncHud();
  }

  go() {
    this.newRun();
    this.state = 'run';
  }

  showIntro() {
    this.state = 'ready';
    this.env.overlay.show({
      kicker: '+1 speed every second',
      title: 'Speed Rush',
      steps: [
        'You run on your own, and your <b>speed goes up every second</b>.',
        'Tap the left or right side (or swipe) to switch lanes.',
        'Each wall shows the speed you need to smash it. <b>Green</b> walls break, <b>red</b> ones end your run.',
        'Smashing walls earns <b>wins</b>. Spend them on upgrades between runs.',
      ],
      buttons: [{ label: 'Run!', primary: true, action: () => this.go() }],
    });
  }

  showReady() {
    const S = this.S;
    this.newRun();
    this.state = 'ready';
    this.env.overlay.show({
      kicker: `${short(S.wins)} wins to spend`,
      title: 'Speed Rush',
      text: `You gain <b>+${short(this.gain())} speed</b> every second and start at ${short(this.startAt(S.lv.start))}.`,
      stats: [
        ['Best distance', `${fmt(S.bestM)} m`],
        ['Top speed', short(S.top)],
        ...(S.reb ? [['Rebirths', `${S.reb} (×${this.rebMult()} speed)`]] : []),
      ],
      buttons: [
        { label: 'Run!', primary: true, action: () => this.go() },
        { label: 'Upgrades', action: () => this.showShop() },
      ],
    });
  }

  showShop() {
    this.state = 'ready';
    const rows = UPS.map((u) => `
      <div class="shop-row" data-id="${u.id}">
        <span class="shop-ico">${u.icon}</span>
        <span class="shop-info"><span class="shop-name">${u.name} <small></small></span><span class="shop-eff"></span></span>
        <button class="shop-buy" data-buy="${u.id}"></button>
      </div>`).join('') + `
      <div class="shop-row" data-id="reb">
        <span class="shop-ico">🔁</span>
        <span class="shop-info"><span class="shop-name">Rebirth <small></small></span><span class="shop-eff"></span></span>
        <button class="shop-buy" data-buy="reb"></button>
      </div>`;
    const card = this.env.overlay.show({
      kicker: 'Upgrades',
      title: `${short(this.S.wins)} wins`,
      html: `<div class="shop-list">${rows}</div>`,
      buttons: [{ label: 'Done', primary: true, action: () => this.showReady() }],
    });
    this.sureReb = false;
    for (const b of card.querySelectorAll('[data-buy]')) b.addEventListener('click', () => this.buy(b.dataset.buy));
    this.shopCard = card;
    this.updateShop();
  }

  updateShop() {
    const card = this.shopCard;
    if (!card || !card.isConnected) return;
    const S = this.S;
    card.querySelector('.ov-title').textContent = `${short(S.wins)} wins`;
    for (const u of UPS) {
      const row = card.querySelector(`[data-id="${u.id}"]`);
      const l = S.lv[u.id];
      const maxed = u.max !== undefined && l >= u.max;
      let eff;
      if (u.id === 'legs') eff = `+${short(this.gainAt(l))} → +${short(this.gainAt(l + 1))} speed a second`;
      else if (u.id === 'start') eff = `${short(this.startAt(l))} → ${short(this.startAt(l + 1))} starting speed`;
      else if (u.id === 'trophy') eff = `×${this.winAt(l).toFixed(2)} → ×${this.winAt(l + 1).toFixed(2)} wins`;
      else if (u.id === 'turbo') eff = maxed ? `Pads give ${this.padSecs(l)} s of speed · maxed` : `Pads give ${this.padSecs(l)} → ${this.padSecs(l + 1)} s of speed`;
      else eff = maxed ? `${l} free crashes a run · maxed` : `${l} → ${l + 1} free crash${l + 1 > 1 ? 'es' : ''} a run`;
      row.querySelector('small').textContent = l ? `Lv ${l}` : '';
      row.querySelector('.shop-eff').textContent = eff;
      const btn = row.querySelector('.shop-buy');
      const cost = upCost(u, l);
      btn.textContent = maxed ? 'Max' : `🏆 ${short(cost)}`;
      btn.disabled = maxed || S.wins < cost;
    }
    const row = card.querySelector('[data-id="reb"]');
    const need = rebNeed(S.reb);
    const ready = S.cycleTop >= need;
    row.querySelector('small').textContent = S.reb ? `×${this.rebMult()}` : '';
    row.querySelector('.shop-eff').textContent = ready
      ? `×${S.reb + 1} → ×${S.reb + 2} speed and +50% wins. Resets your wins and upgrades.`
      : `Hit ${short(need)} speed in one run to unlock (best so far: ${short(S.cycleTop)}).`;
    const btn = row.querySelector('.shop-buy');
    btn.textContent = this.sureReb ? 'Sure?' : 'Rebirth';
    btn.disabled = !ready;
  }

  buy(id) {
    const S = this.S;
    if (id === 'reb') {
      if (S.cycleTop < rebNeed(S.reb)) return;
      if (!this.sureReb) {
        this.sureReb = true;
        this.env.sfx.warn();
        this.updateShop();
        return;
      }
      S.reb++;
      S.wins = 0;
      S.cycleTop = 0;
      for (const u of UPS) S.lv[u.id] = 0;
      this.sureReb = false;
      this.env.sfx.win();
      this.env.haptic('success');
      this.env.toast(`Rebirth ${S.reb}! You now gain speed ×${this.rebMult()}`);
      this.save();
      this.syncHud();
      this.updateShop();
      return;
    }
    const u = UPS.find((x) => x.id === id);
    const l = S.lv[id];
    const cost = upCost(u, l);
    if ((u.max !== undefined && l >= u.max) || S.wins < cost) return;
    S.wins -= cost;
    S.lv[id] = l + 1;
    this.sureReb = false;
    this.env.sfx.buy();
    this.env.haptic('medium');
    this.save();
    this.syncHud();
    this.updateShop();
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('speed', short(this.speed));
    hud.update('wins', short(this.S.wins));
    hud.update('dist', `${fmt(this.dist / PX_PER_M)} m`);
  }

  /* ---------- input ---------- */
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.env.overlay.open) return;
    this.ptr = { id: e.pointerId, x: e.clientX, swiped: false };
  }

  move(e) {
    const p = this.ptr;
    if (!p || p.id !== e.pointerId || p.swiped) return;
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > 26) {
      p.swiped = true;
      this.steer(dx > 0 ? 1 : -1);
    }
  }

  up(e) {
    const p = this.ptr;
    if (!p || p.id !== e.pointerId) return;
    this.ptr = null;
    if (p.swiped) return;
    const r = this.env.stage.getBoundingClientRect();
    this.steer(e.clientX < r.left + r.width / 2 ? -1 : 1);
  }

  steer(d) {
    if (this.state !== 'run') return;
    const l = clamp(this.lane + d, 0, 2);
    if (l === this.lane) return;
    this.lane = l;
    this.env.haptic('tick');
  }

  /* ---------- the track ---------- */
  makeRow(d) {
    this.rowN++;
    const m = d / PX_PER_M;
    const nearFinish = Math.abs(d - Math.round(d / WORLD_PX) * WORLD_PX) < 140;
    if (this.rowN % 2 === 0 && !nearFinish) {
      const base = wallAt(m);
      const mults = shuffle([rand(0.5, 0.65), rand(0.95, 1.2), rand(1.7, 2.6)]);
      const open = Math.random() < lerp(0.3, 0.1, clamp(m / 3000, 0, 1)) ? (Math.random() * 3) | 0 : -1;
      for (let lane = 0; lane < 3; lane++) {
        if (lane !== open) this.objs.push({ d, lane, type: 'wall', value: nice(base * mults[lane]) });
      }
      return;
    }
    const kinds = [0, 1, 2].map(() => {
      const r = Math.random();
      return r < 0.22 ? 'pad' : r < 0.5 ? 'trophy' : r < 0.76 ? 'cone' : null;
    });
    if (kinds.every((k) => k === 'cone')) kinds[(Math.random() * 3) | 0] = 'trophy';
    kinds.forEach((type, lane) => { if (type) this.objs.push({ d, lane, type }); });
  }

  nearestLane() {
    let best = 0;
    for (let i = 1; i < 3; i++) if (Math.abs(this.x - LANES[i]) < Math.abs(this.x - LANES[best])) best = i;
    return best;
  }

  frame(dt) {
    this.t += dt;
    if (this.state === 'run') this.run(dt);
    else if (this.state === 'crash') this.crashT += dt;
    this.phase += dt * (this.state === 'run' ? 8 + this.vel() / 45 : 2);
    this.fx.update(dt);
    this.shake.update(dt);
    this.hudIn -= dt;
    if (this.hudIn <= 0) {
      this.hudIn = 0.1;
      this.syncHud();
    }
    this.render();
  }

  run(dt) {
    this.rt += dt;
    this.dist += this.vel() * dt;
    this.tick += dt;
    while (this.tick >= 1) {
      this.tick -= 1;
      const g = this.gain();
      this.speed += g;
      this.fx.text(`+${short(g)}`, this.x + 26, RUN_Y - 26, { color: '#ffe066', size: 14, life: 0.7, vy: -50 });
      this.env.sfx.speedup();
    }
    this.topRun = Math.max(this.topRun, this.speed);
    this.x += (LANES[this.lane] - this.x) * Math.min(1, dt * 20);

    while (this.nextRow < this.dist + 900) {
      this.makeRow(this.nextRow);
      this.nextRow += ROW_GAP / 2;
    }
    while (this.nextFinish < this.dist + 900) {
      this.objs.push({ d: this.nextFinish, type: 'finish', lane: -1, world: Math.round(this.nextFinish / WORLD_PX) });
      this.nextFinish += WORLD_PX;
    }

    const lane = this.nearestLane();
    for (const o of this.objs) {
      if (o.done || o.d > this.dist) continue;
      o.done = true;
      if (o.type === 'finish') this.finish(o);
      else if (o.lane === lane) this.hit(o);
      if (this.state !== 'run') break;
    }
    this.objs = this.objs.filter((o) => o.d > this.dist - 700);
  }

  addWins(w) {
    this.S.wins += w;
    this.runWins += w;
  }

  hit(o) {
    const { sfx, haptic } = this.env;
    const x = LANES[o.lane];
    if (o.type === 'wall') {
      const strong = this.speed >= o.value;
      if (!strong && this.shields <= 0) {
        this.crash(o);
        return;
      }
      if (!strong) {
        this.shields--;
        this.fx.text('Shield!', x, RUN_Y - 60, { color: '#9be8ff', size: 18, life: 0.8 });
        sfx.pop(6);
      }
      o.broken = true;
      this.walls++;
      const w = Math.ceil((1 + Math.pow(o.value, 0.25)) * this.winMult());
      this.addWins(w);
      this.fx.burst(x, RUN_Y - 12, { count: 18, colors: ['#c9573f', '#a8432f', '#e8d3b5'], speed: 260, angle: -Math.PI / 2, spread: 2.4, life: 0.6, size: 6, gravity: 500, shape: 'square' });
      this.fx.text(`+${short(w)} 🏆`, x, RUN_Y - 40, { color: '#ffe066', size: 16, life: 0.7 });
      sfx.smash(o.value > this.speed * 0.6);
      haptic('medium');
      this.shake.add(4);
    } else if (o.type === 'pad') {
      o.taken = true;
      const add = this.gain() * this.padSecs(this.S.lv.turbo);
      this.speed += add;
      this.fx.text(`+${short(add)} speed`, x, RUN_Y - 40, { color: '#6ff7ff', size: 16, life: 0.7 });
      sfx.boost();
      haptic('light');
    } else if (o.type === 'trophy') {
      o.taken = true;
      const w = Math.ceil((1 + o.d / PX_PER_M / 300) * this.winMult());
      this.addWins(w);
      this.fx.text(`+${short(w)} 🏆`, x, RUN_Y - 40, { color: '#ffe066', size: 15, life: 0.7 });
      this.fx.burst(x, RUN_Y - 10, { count: 10, colors: ['#ffe066', '#fff6c8'], speed: 140, life: 0.5, size: 3, gravity: 0, shape: 'square' });
      sfx.trophy();
    } else if (o.type === 'cone') {
      o.taken = true;
      this.speed *= 0.75;
      this.fx.text('-25% speed', x, RUN_Y - 40, { color: '#ff9b6b', size: 15, life: 0.7 });
      this.fx.burst(x, RUN_Y - 10, { count: 10, colors: ['#ff7a1a', '#ffffff'], speed: 200, angle: -Math.PI / 2, spread: 2, life: 0.5, size: 4, gravity: 600, shape: 'square' });
      sfx.stumble();
      haptic('heavy');
      this.shake.add(7);
    }
  }

  finish(o) {
    const w = Math.ceil(15 * o.world * this.winMult());
    this.addWins(w);
    const name = worldOf(o.world).name;
    this.env.toast(`${name}! +${short(w)} wins`);
    this.fx.text(name, W / 2, 230, { color: '#ffffff', size: 28, life: 1.2, vy: -30 });
    this.fx.burst(W / 2, RUN_Y - 40, { count: 50, colors: ['#ff5d73', '#ffe066', '#4df0ff', '#7cf08a', '#ffffff'], speed: 320, life: 1, size: 5, gravity: 300, shape: 'square' });
    this.env.sfx.win();
    this.env.haptic('success');
  }

  crash(o) {
    const { sfx, haptic, overlay } = this.env;
    const S = this.S;
    this.state = 'crash';
    this.crashT = 0;
    this.hitBy = o;
    this.topRun = Math.max(this.topRun, this.speed);
    sfx.crash();
    haptic('error');
    this.shake.add(14);
    this.fx.burst(this.x, RUN_Y - 14, { count: 22, colors: ['#ffe066', '#ffffff'], speed: 220, life: 0.7, size: 4, gravity: 0, shape: 'square' });
    const m = this.dist / PX_PER_M;
    S.runs++;
    const isBest = m > S.bestM;
    if (isBest) S.bestM = m;
    S.top = Math.max(S.top, this.topRun);
    S.cycleTop = Math.max(S.cycleTop, this.topRun);
    this.save();
    this.overTimer = setTimeout(() => {
      if (this.state !== 'crash') return;
      this.state = 'over';
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: `That wall needed ${fmt(o.value)} speed`,
        title: isBest ? 'New record!' : 'Crashed!',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Distance', `${fmt(m)} m`],
          ['Top speed', short(this.topRun)],
          ['Wins earned', `+${short(this.runWins)}`],
          ['Best distance', `${fmt(S.bestM)} m`],
        ],
        buttons: [
          { label: 'Run again', primary: true, action: () => this.go() },
          { label: 'Upgrades', action: () => this.showShop() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 900);
  }

  /* ---------- drawing ---------- */
  sy(d) { return RUN_Y - (d - this.dist); }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = worldOf(Math.floor(this.dist / WORLD_PX)).side;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    this.ground(ox / s + 2, oy / s + 2);
    for (const o of this.objs) {
      const y = this.sy(o.d);
      if (y < -70 || y > H + 70) continue;
      this.drawObj(o, y);
    }
    this.speedLines();
    this.drawRunner();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = ctx.createRadialGradient(w / 2, h * 0.6, Math.min(w, h) * 0.35, w / 2, h * 0.6, Math.max(w, h) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    this.fx.draw(ctx);
  }

  ground(ex, ey) {
    const top = -ey;
    let y1 = H + ey;
    for (let guard = 0; guard < 6 && y1 > top; guard++) {
      const d1 = this.dist + (RUN_Y - y1);
      const wi = Math.max(0, Math.floor(d1 / WORLD_PX + 1e-6));
      const y0 = Math.max(top, this.sy((wi + 1) * WORLD_PX));
      if (y0 >= y1) break;
      this.segment(wi, y0, y1, ex);
      y1 = y0;
    }
  }

  segment(wi, y0, y1, ex) {
    const { ctx } = this;
    const wd = worldOf(wi);
    const dLow = this.dist + (RUN_Y - y1);
    const dHigh = this.dist + (RUN_Y - y0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-ex, y0, W + 2 * ex, y1 - y0);
    ctx.clip();
    ctx.fillStyle = wd.side;
    ctx.fillRect(-ex, y0, W + 2 * ex, y1 - y0);
    ctx.fillStyle = wd.side2;
    for (let d = Math.floor(dLow / 90) * 90; d < dHigh; d += 90) {
      const ya = this.sy(d + 45);
      ctx.fillRect(-ex, ya, TRACK_L + ex, 45);
      ctx.fillRect(TRACK_R, ya, W - TRACK_R + ex, 45);
    }
    if (wd.deco === 'star') {
      ctx.fillStyle = '#ffffff';
      for (let d = Math.floor(dLow / 40) * 40; d < dHigh; d += 40) {
        const k = Math.round(d / 40);
        const x = (k * 97) % 2 ? 8 + ((k * 53) % 44) : TRACK_R + 8 + ((k * 31) % 44);
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(k + this.t * 2));
        ctx.fillRect(x, this.sy(d), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // little flowers, pebbles or sparks scattered on the sides
    for (let d = Math.floor(dLow / 26) * 26; d < dHigh; d += 26) {
      const k = Math.round(d / 26);
      const r1 = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1;
      const r2 = Math.abs(Math.sin(k * 78.233) * 12345.678) % 1;
      const x = r1 < 0.5 ? 6 + r2 * (TRACK_L - 22) : TRACK_R + 16 + r2 * (W - TRACK_R - 22);
      ctx.fillStyle = wd.bits[k % wd.bits.length];
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(x, this.sy(d), 2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // soft shadow beside the track, then striped curbs
    for (const [x, dir] of [[TRACK_L - 8, -1], [TRACK_R + 8, 1]]) {
      const sh = ctx.createLinearGradient(x, 0, x + dir * 14, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0.18)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(dir < 0 ? x - 14 : x, y0, 14, y1 - y0);
    }
    for (let d = Math.floor(dLow / 30) * 30; d < dHigh + 30; d += 30) {
      ctx.fillStyle = wd.curb[Math.round(d / 30) & 1];
      const ya = this.sy(d + 30);
      ctx.fillRect(TRACK_L - 8, ya, 8, 30);
      ctx.fillRect(TRACK_R, ya, 8, 30);
    }
    ctx.fillStyle = wd.track;
    ctx.fillRect(TRACK_L, y0, TRACK_R - TRACK_L, y1 - y0);
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let d = Math.floor(dLow / 90) * 90; d < dHigh; d += 90) ctx.fillRect(TRACK_L, this.sy(d + 45), TRACK_R - TRACK_L, 45);
    // fine grain in the track surface
    for (let d = Math.floor(dLow / 12) * 12; d < dHigh; d += 12) {
      const k = Math.round(d / 12);
      const r1 = Math.abs(Math.sin(k * 3.17) * 9134.77) % 1;
      ctx.fillStyle = k & 1 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(TRACK_L + 8 + r1 * (TRACK_R - TRACK_L - 16), this.sy(d), 2, 2);
    }
    // the track edges catch a little shade
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.fillRect(TRACK_L, y0, 12, y1 - y0);
    ctx.fillRect(TRACK_R - 12, y0, 12, y1 - y0);
    ctx.fillStyle = wd.line;
    ctx.fillRect(TRACK_L, y0, 4, y1 - y0);
    ctx.fillRect(TRACK_R - 4, y0, 4, y1 - y0);
    for (let d = Math.floor(dLow / 60) * 60; d < dHigh; d += 60) {
      const ya = this.sy(d + 30);
      ctx.fillRect(138, ya, 4, 30);
      ctx.fillRect(218, ya, 4, 30);
    }
    for (let k = Math.floor(dLow / 150) - 1; k * 150 < dHigh + 60; k++) this.deco(wd.deco, k, this.sy(k * 150));
    ctx.restore();
  }

  deco(type, k, y) {
    if (type === 'star') return;
    const { ctx } = this;
    const left = k % 2 === 0;
    const x = left ? 26 + (((k * 37) % 13) + 13) % 13 : 334 - (((k * 29) % 13) + 13) % 13;
    if (type === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.arc(x + 4, y + 4, 17, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2f8f3a';
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#48b04e';
      ctx.beginPath();
      ctx.arc(x - 4, y - 4, 10, 0, TAU);
      ctx.fill();
    } else if (type === 'cactus') {
      ctx.fillStyle = '#3f9a4b';
      ctx.beginPath();
      roundRectPath(ctx, x - 5, y - 18, 10, 36, 5);
      ctx.fill();
      ctx.beginPath();
      roundRectPath(ctx, x - 15, y - 6, 10, 7, 3.5);
      roundRectPath(ctx, x + 5, y - 12, 10, 7, 3.5);
      ctx.fill();
    } else if (type === 'pine') {
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x + 15, y + 12);
      ctx.lineTo(x - 15, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x + 6, y - 7);
      ctx.lineTo(x - 6, y - 7);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'rock') {
      ctx.fillStyle = '#2a1a1a';
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 11, 0.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ff7a3d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 2);
      ctx.lineTo(x, y + 3);
      ctx.lineTo(x + 7, y - 3);
      ctx.stroke();
    } else if (type === 'tower') {
      ctx.fillStyle = '#2c2856';
      ctx.fillRect(x - 13, y - 22, 26, 44);
      ctx.fillStyle = k % 3 ? '#4df0ff' : '#ff4fd8';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) if ((r + c + k) % 3) ctx.fillRect(x - 8 + c * 10, y - 17 + r * 10, 6, 5);
    }
  }

  drawObj(o, y) {
    const { ctx } = this;
    if (o.type === 'finish' || o.type === 'start') {
      const sq = 12;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c * sq < TRACK_R - TRACK_L; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#1b1b28' : '#ffffff';
          ctx.fillRect(TRACK_L + c * sq, y - sq + r * sq, sq, sq);
        }
      }
      if (o.type === 'finish') {
        ctx.fillStyle = '#ff5d73';
        ctx.fillRect(TRACK_L - 8, y - 46, 6, 46);
        ctx.fillRect(TRACK_R + 2, y - 46, 6, 46);
        this.tag(W / 2, y - 34, `WORLD ${o.world + 1} · ${worldOf(o.world).name.toUpperCase()}`, '#ffffff', '#ff4f6d');
      }
      return;
    }
    const x = LANES[o.lane];
    if (o.type === 'wall') {
      if (o.broken) return;
      const ok = this.speed >= o.value;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(x - 35, y - 6, 74, 26);
      ctx.fillStyle = ok ? '#2fae63' : '#d8433a';
      ctx.beginPath();
      roundRectPath(ctx, x - 37, y - 14, 74, 28, 5);
      ctx.fill();
      ctx.strokeStyle = ok ? '#1f7d45' : '#9c2a24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 37, y);
      ctx.lineTo(x + 37, y);
      for (const bx of [-18, 0, 18]) {
        ctx.moveTo(x + bx, y - 14);
        ctx.lineTo(x + bx, y);
      }
      for (const bx of [-27, -9, 9, 27]) {
        ctx.moveTo(x + bx, y);
        ctx.lineTo(x + bx, y + 14);
      }
      ctx.stroke();
      const label = short(o.value);
      ctx.font = `900 15px ${FONT}`;
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      roundRectPath(ctx, x - tw / 2, y - 10, tw, 20, 6);
      ctx.fill();
      ctx.fillStyle = ok ? '#1f7d45' : '#b3261e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 1);
    } else if (o.taken) {
      // picked up
    } else if (o.type === 'pad') {
      ctx.fillStyle = '#16213f';
      ctx.beginPath();
      roundRectPath(ctx, x - 26, y - 22, 52, 44, 10);
      ctx.fill();
      ctx.strokeStyle = '#4df0ff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 0.35 + 0.65 * (((this.t * 3 - k * 0.33) % 1 + 1) % 1);
        const yy = y + 10 - k * 11;
        ctx.beginPath();
        ctx.moveTo(x - 12, yy + 5);
        ctx.lineTo(x, yy - 4);
        ctx.lineTo(x + 12, yy + 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    } else if (o.type === 'trophy') {
      const bob = Math.sin(this.t * 4 + o.d) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.ellipse(x, y + 14, 12, 4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f5b31f';
      ctx.beginPath();
      ctx.moveTo(x - 11, y - 12 + bob);
      ctx.lineTo(x + 11, y - 12 + bob);
      ctx.quadraticCurveTo(x + 10, y + 3 + bob, x, y + 4 + bob);
      ctx.quadraticCurveTo(x - 10, y + 3 + bob, x - 11, y - 12 + bob);
      ctx.fill();
      ctx.fillRect(x - 2.5, y + 3 + bob, 5, 6);
      ctx.fillRect(x - 8, y + 8 + bob, 16, 4);
      ctx.strokeStyle = '#f5b31f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x - 11, y - 6 + bob, 4.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(x + 11, y - 6 + bob, 4.5, Math.PI * 1.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#fff6c8';
      ctx.fillRect(x - 6, y - 9 + bob, 3, 7);
    } else if (o.type === 'cone') {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      roundRectPath(ctx, x - 15, y - 15, 30, 30, 5);
      ctx.fill();
      ctx.fillStyle = '#ff9d4d';
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, TAU);
      ctx.fill();
    }
  }

  speedLines() {
    if (this.state !== 'run') return;
    const v = this.vel();
    const a = clamp((v - 330) / 250, 0, 0.5);
    if (a <= 0) return;
    const { ctx } = this;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) {
      const x = TRACK_L + 10 + ((k * 83) % (TRACK_R - TRACK_L - 20));
      const y = ((this.dist * 1.3 + k * 157) % (H + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 26 + a * 30);
      ctx.stroke();
    }
  }

  drawRunner() {
    const { ctx } = this;
    const crashed = this.state === 'crash' || this.state === 'over';
    const k = crashed ? Math.min(1, this.crashT / 0.35) : 0;
    const x = this.x;
    const y = RUN_Y + (crashed ? Math.sin(k * Math.PI) * -14 + k * 26 : 0);
    const ph = this.state === 'ready' ? 0 : this.phase;
    const swing = Math.sin(ph);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 16, 6, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    if (crashed) ctx.rotate(k * 0.9);
    // legs
    for (const [lx, s] of [[-6, swing], [6, -swing]]) {
      ctx.fillStyle = '#26305c';
      ctx.beginPath();
      roundRectPath(ctx, lx - 3.5, -2 + s * 9, 7, 14, 3.5);
      ctx.fill();
      ctx.fillStyle = '#ff3d5a';
      ctx.beginPath();
      ctx.ellipse(lx, -3 + s * 9, 4.5, 5, 0, 0, TAU);
      ctx.fill();
    }
    // arms
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath();
    ctx.arc(-15, 2 - swing * 7, 4, 0, TAU);
    ctx.arc(15, 2 + swing * 7, 4, 0, TAU);
    ctx.fill();
    // body
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.ellipse(0, 3, 13, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(-3, -5, 6, 16);
    // head with cap
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath();
    ctx.arc(0, -1, 7.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1f2a5a';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillRect(-5, -11, 10, 4);
    ctx.restore();
    if (this.shields > 0 && !crashed) {
      ctx.strokeStyle = `rgba(160,230,255,${0.5 + 0.2 * Math.sin(this.t * 4)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y + 1, 24, 0, TAU);
      ctx.stroke();
    }
    if (crashed) {
      ctx.fillStyle = '#ffe066';
      for (let i = 0; i < 3; i++) {
        const a = this.t * 4 + (i * TAU) / 3;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 16, y - 18 + Math.sin(a) * 5, 3, 0, TAU);
        ctx.fill();
      }
    }
    const label = `⚡ ${short(this.speed)}${this.shields > 0 ? ` · shield ×${this.shields}` : ''}`;
    this.tag(x, RUN_Y + 40, label, '#ffffff', 'rgba(20,20,40,0.8)');
  }

  tag(x, y, text, fg, bg) {
    const { ctx } = this;
    ctx.font = `900 12px ${FONT}`;
    const tw = ctx.measureText(text).width + 16;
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

export { wallAt, nice, UPS, upCost, rebNeed };
