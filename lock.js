// lock.js — Rhythm Lockpicker
// A needle sweeps around a safe dial. Tap anywhere while it overlaps a glowing pin to crack it.
// Every crack reverses the needle. Each new safe has more pins, smaller pins and a faster needle.
import { TAU, clamp, rand, FONT, createLoop, Particles, Shake, easeOutBack, easeOutCubic } from './core.js';

const NOTCHES = 32;
const TOL = 0.035;          // extra forgiveness around a pin (radians)
const WRONG_PENALTY = 1.5;  // seconds lost on a mistimed tap

const norm = (a) => ((a % TAU) + TAU) % TAU;
const angDist = (a, b) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI);
const fmt = (n) => Number(n).toLocaleString('en-US');

export default class LockGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles();
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1 };
    this.state = 'intro';
    this.t = 0;
    this.cracks = [];
    this.redFlash = 0;
    this.comboPulse = 0;
    this.dialRot = 0;
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['level', 'Safe', 1], ['score', 'Score', 0], ['combo', 'Combo', 0], ['time', 'Time', '0.0']]);
    this.on(env.stage, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.tap();
    });
    this.on(window, 'keydown', (e) => {
      if ((e.code === 'Space' || e.key === 'Enter') && !this.env.overlay.open) {
        e.preventDefault();
        if (!e.repeat) this.tap();
      }
    });
    this.resize();
    this.reset();
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `Safe ${this.level}`,
        title: 'Paused',
        text: `${this.timeLeft.toFixed(1)} s left on the clock.`,
        buttons: [
          { label: 'Resume', primary: true, action: () => { this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    this.R = Math.max(60, Math.min(w * 0.36, h * 0.29));
    this.cx = w / 2;
    this.cy = h * 0.5;
    this.buildDial();
    this.buildBackground();
  }

  /* ---------- flow ---------- */
  reset() {
    this.level = 1;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.hits = 0;
    this.setupLevel();
    this.syncHud();
  }

  setupLevel() {
    const L = this.level;
    this.pinsTotal = Math.min(4 + L, 14);
    this.pinsLeft = this.pinsTotal;
    this.halfW = Math.max(0.075, 0.24 - (L - 1) * 0.018);
    this.speed = Math.min(1.7 + (L - 1) * 0.2, 4.6);
    this.maxVisible = L >= 4 ? 2 : 1;
    this.timeMax = Math.round(5 + this.pinsTotal * (3.1 / this.speed) * 1.45);
    this.timeLeft = this.timeMax;
    this.needle = { a: 0, dir: 1 };
    this.lastNotch = 0;
    this.lastTick = 0;
    this.lastWarn = Math.ceil(this.timeLeft);
    this.dialRot = 0;
    this.openT = 0;
    this.pins = [];
    this.cracks = [];
    this.spawnPins();
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Crack the safes',
      title: 'Rhythm Lockpicker',
      steps: [
        'Tap <b>anywhere</b> the moment the needle crosses a glowing pin.',
        'Every crack <b>reverses</b> the needle. Keep the rhythm going for combo points.',
        'Wrong taps cost 1.5 s. Gold pins are worth double and add time.',
      ],
      buttons: [{ label: 'Start cracking', primary: true, action: () => { this.state = 'playing'; } }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('level', this.level);
    hud.update('score', fmt(this.score), true);
    hud.update('combo', this.combo, this.combo > 0);
    hud.update('time', Math.max(0, this.timeLeft).toFixed(1));
    hud.warn('time', this.state === 'playing' && this.timeLeft < 3);
  }

  spawnPins() {
    const want = Math.min(this.maxVisible, this.pinsLeft);
    while (this.pins.length < want) {
      if (!this.spawnPin()) break;
    }
  }

  spawnPin() {
    const n = this.needle;
    const minAhead = 0.9 + this.speed * 0.12;
    for (let tries = 0; tries < 40; tries++) {
      const a = norm(n.a + n.dir * rand(minAhead, TAU * 0.82));
      const ok = this.pins.every((p) => angDist(p.a, a) > p.w + this.halfW + 0.35);
      if (!ok) continue;
      const gold = this.level >= 2 && Math.random() < 0.15;
      this.pins.push({ a, w: this.halfW * (gold ? 0.85 : 1), gold, born: this.t, inside: false, flash: 0 });
      return true;
    }
    return false;
  }

  tap() {
    if (this.state !== 'playing') return;
    const a = this.needle.a;
    let best = null;
    let bd = Infinity;
    for (const p of this.pins) {
      const d = angDist(a, p.a);
      if (d <= p.w + TOL && d < bd) {
        best = p;
        bd = d;
      }
    }
    if (best) this.hit(best, bd);
    else this.wrong();
  }

  pinPos(a, r) {
    return { x: this.cx + Math.sin(a) * r, y: this.cy - Math.cos(a) * r };
  }

  hit(p, d) {
    const { sfx, haptic } = this.env;
    const perfect = d < p.w * 0.35;
    this.combo++;
    this.hits++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const mult = Math.min(3, 1 + this.combo * 0.1);
    const pts = Math.round(((100 + (perfect ? 50 : 0)) * this.level * mult * (p.gold ? 2 : 1)) / 5) * 5;
    this.score += pts;
    if (p.gold) this.timeLeft = Math.min(this.timeMax, this.timeLeft + 1.5);
    this.pins.splice(this.pins.indexOf(p), 1);
    this.pinsLeft--;
    this.needle.dir *= -1;
    this.speed *= 1.018;
    this.comboPulse = 1;

    const pos = this.pinPos(p.a, this.R * 0.84);
    const col = p.gold ? ['#ffe28a', '#ffb636', '#ffffff'] : ['#7ffcef', '#3fd9ff', '#ffffff'];
    this.fx.burst(pos.x, pos.y, { count: perfect ? 26 : 16, colors: col, speed: perfect ? 300 : 220, life: 0.55, size: 5, gravity: 200, shape: 'square' });
    this.cracks.push({ a: p.a, w: p.w, t: 0, gold: p.gold });
    const out = this.pinPos(p.a, this.R * 1.32);
    this.fx.text(`+${pts}`, out.x, out.y, { color: p.gold ? '#ffd25a' : '#ffffff', size: 22 });
    if (perfect) this.fx.text('PERFECT', out.x, out.y - 24, { color: '#7ffcef', size: 15, life: 0.8 });
    if (p.gold) this.fx.text('+1.5s', out.x, out.y + 22, { color: '#ffd25a', size: 14, life: 0.8 });
    sfx.crack(this.combo, perfect);
    haptic(perfect ? 'medium' : 'light');

    if (this.pinsLeft <= 0) this.levelClear();
    else this.spawnPins();
    this.syncHud();
  }

  wrong() {
    const { sfx, haptic } = this.env;
    this.combo = 0;
    this.timeLeft -= WRONG_PENALTY;
    this.shake.add(10);
    this.redFlash = 1;
    sfx.wrong();
    haptic('error');
    this.fx.text(`−${WRONG_PENALTY}s`, this.cx, this.cy - this.R * 1.45, { color: '#ff7d93', size: 22 });
    this.syncHud();
    if (this.timeLeft <= 0) this.gameOver();
  }

  levelClear() {
    const { sfx, haptic } = this.env;
    this.state = 'opening';
    this.openT = 0;
    this.shown = false;
    this.bonus = Math.ceil(Math.max(0, this.timeLeft)) * 25 * this.level;
    this.score += this.bonus;
    sfx.unlock();
    haptic('success');
    this.fx.burst(this.cx, this.cy, { count: 60, colors: ['#ffd166', '#ffb636', '#7ffcef', '#ffffff', '#ff8fb8'], speed: 380, life: 1.2, size: 6, gravity: 240, shape: 'square', drag: 1.4 });
    this.syncHud();
  }

  showCleared() {
    this.env.overlay.show({
      kicker: `Safe ${this.level} cracked`,
      title: 'Unlocked!',
      stats: [
        ['Time bonus', `+${fmt(this.bonus)}`],
        ['Score', fmt(this.score)],
        ['Best combo', this.maxCombo],
      ],
      text: this.level === 3 ? 'Next up: two pins at once.' : '',
      buttons: [{
        label: `Safe ${this.level + 1}`,
        primary: true,
        action: () => {
          this.level++;
          this.setupLevel();
          this.state = 'playing';
          this.syncHud();
        },
      }],
    });
  }

  gameOver() {
    const { store, sfx, haptic, overlay } = this.env;
    this.state = 'over';
    this.timeLeft = 0;
    this.syncHud();
    sfx.lose();
    haptic('error');
    const best = store.get('best.lock', null);
    const isBest = this.score > 0 && (!best || this.score > best.score);
    if (isBest) store.set('best.lock', { score: this.score, level: this.level });
    setTimeout(() => {
      if (this.state !== 'over') return;
      overlay.show({
        kicker: `Reached safe ${this.level}`,
        title: isBest ? 'New high score!' : 'Lock jammed',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Score', fmt(this.score)],
          ['Best combo', this.maxCombo],
          ['High score', fmt(isBest ? this.score : best ? best.score : 0)],
        ],
        buttons: [
          { label: 'Try again', primary: true, action: () => { this.reset(); this.state = 'playing'; this.syncHud(); } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 650);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const { sfx, haptic } = this.env;
    if (this.state === 'playing') {
      const n = this.needle;
      n.a = norm(n.a + n.dir * this.speed * dt);

      // ticking as the needle passes each notch
      const notch = Math.floor(n.a / (TAU / NOTCHES));
      if (notch !== this.lastNotch) {
        this.lastNotch = notch;
        if (this.t - this.lastTick > 0.055) {
          this.lastTick = this.t;
          sfx.tick(notch % 4 === 0);
          haptic('tick');
        }
      }

      // slipping past a pin without tapping breaks the combo
      for (const p of this.pins) {
        const inside = angDist(n.a, p.a) <= p.w + TOL;
        if (inside) p.inside = true;
        else if (p.inside) {
          p.inside = false;
          p.flash = 1;
          if (this.combo > 0) {
            this.combo = 0;
            sfx.slip();
            const pos = this.pinPos(p.a, this.R * 1.3);
            this.fx.text('slipped', pos.x, pos.y, { color: '#ffb0bd', size: 15, life: 0.7 });
            this.syncHud();
          }
        }
        p.flash = Math.max(0, p.flash - dt * 3);
      }

      this.timeLeft -= dt;
      const sec = Math.ceil(this.timeLeft);
      if (this.timeLeft < 3 && sec !== this.lastWarn) {
        this.lastWarn = sec;
        sfx.warn();
      }
      if (this.timeLeft <= 0) this.gameOver();
      else this.env.hud.update('time', this.timeLeft.toFixed(1));
      this.env.hud.warn('time', this.timeLeft < 3);
    } else if (this.state === 'opening') {
      this.openT += dt;
      this.dialRot = easeOutBack(clamp(this.openT / 0.9, 0, 1)) * Math.PI;
      if (this.openT > 1.25 && !this.shown) {
        this.shown = true;
        this.showCleared();
      }
    }

    for (const c of this.cracks) c.t += dt;
    this.cracks = this.cracks.filter((c) => c.t < 0.4);
    this.redFlash = Math.max(0, this.redFlash - dt * 3);
    this.comboPulse = Math.max(0, this.comboPulse - dt * 4);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  buildBackground() {
    const { w, h, dpr } = this.view;
    const c = this.bg || (this.bg = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // a vault wall of riveted steel panels
    g.fillStyle = '#17102a';
    g.fillRect(0, 0, w, h);
    const pw = 94;
    const ph = 70;
    for (let y = -ph / 2, row = 0; y < h; y += ph, row++) {
      for (let x = row % 2 ? -pw / 2 : 0; x < w; x += pw) {
        const pg = g.createLinearGradient(0, y, 0, y + ph);
        pg.addColorStop(0, 'rgba(255,255,255,0.045)');
        pg.addColorStop(1, 'rgba(0,0,0,0.12)');
        g.fillStyle = pg;
        g.fillRect(x + 1.5, y + 1.5, pw - 3, ph - 3);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + 1.5, y + 1.5, pw - 3, 1);
        for (const [rx, ry] of [[7, 7], [pw - 7, 7], [7, ph - 7], [pw - 7, ph - 7]]) {
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.beginPath();
          g.arc(x + rx + 0.6, y + ry + 0.8, 2.2, 0, TAU);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.16)';
          g.beginPath();
          g.arc(x + rx, y + ry, 1.9, 0, TAU);
          g.fill();
        }
      }
    }
    // a warm lamp glow on the safe
    const glow = g.createRadialGradient(this.cx, this.cy, this.R * 0.4, this.cx, this.cy, Math.max(w, h) * 0.75);
    glow.addColorStop(0, 'rgba(255,150,40,0.3)');
    glow.addColorStop(0.45, 'rgba(160,60,120,0.14)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(5,2,12,0.6)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);

    // the safe door behind the dial: steel plate, hinges on the left, bolts in the corners
    const R = this.R;
    const half = Math.min(R * 1.38, w / 2 - 10);
    const x0 = this.cx - half;
    const y0 = this.cy - half;
    const side = half * 2;
    const rr = (x, y, ww, hh, r) => {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + ww, y, x + ww, y + hh, r);
      g.arcTo(x + ww, y + hh, x, y + hh, r);
      g.arcTo(x, y + hh, x, y, r);
      g.arcTo(x, y, x + ww, y, r);
      g.closePath();
    };
    g.fillStyle = 'rgba(0,0,0,0.45)';
    rr(x0 + 4, y0 + 12, side, side, 26);
    g.fill();
    for (const k of [0.22, 0.78]) {
      g.fillStyle = '#4a4270';
      rr(x0 - 7, y0 + side * k - 22, 14, 44, 5);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(x0 - 5, y0 + side * k - 19, 2, 38);
    }
    const door = g.createLinearGradient(x0, y0, x0 + side, y0 + side);
    door.addColorStop(0, '#4d4578');
    door.addColorStop(0.5, '#2c254f');
    door.addColorStop(1, '#1b1636');
    g.fillStyle = door;
    rr(x0, y0, side, side, 26);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.3)';
    g.lineWidth = 3;
    rr(x0 + 12, y0 + 12, side - 24, side - 24, 18);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.lineWidth = 1.5;
    rr(x0 + 13.5, y0 + 13.5, side - 27, side - 27, 17);
    g.stroke();
    for (const [bx, by] of [[x0 + 26, y0 + 26], [x0 + side - 26, y0 + 26], [x0 + 26, y0 + side - 26], [x0 + side - 26, y0 + side - 26]]) {
      const bg = g.createRadialGradient(bx - 2, by - 2, 0.5, bx, by, 6.5);
      bg.addColorStop(0, '#d9d2ff');
      bg.addColorStop(1, '#5a5288');
      g.fillStyle = bg;
      g.beginPath();
      g.arc(bx, by, 6, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(20,10,40,0.6)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(bx - 3.5, by);
      g.lineTo(bx + 3.5, by);
      g.stroke();
    }
  }

  buildDial() {
    const { dpr } = this.view;
    const R = this.R;
    const size = Math.ceil(R * 2.3);
    const c = this.dial || (this.dial = document.createElement('canvas'));
    c.width = c.height = Math.ceil(size * dpr);
    this.dialSize = size;
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(size / 2, size / 2);

    // bezel
    const bz = g.createLinearGradient(0, -R * 1.1, 0, R * 1.1);
    bz.addColorStop(0, '#6a6294');
    bz.addColorStop(0.5, '#2f2856');
    bz.addColorStop(1, '#16122c');
    g.fillStyle = bz;
    g.beginPath();
    g.arc(0, 0, R * 1.1, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1.5;
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16;
      const x = Math.sin(a) * R * 1.035;
      const y = -Math.cos(a) * R * 1.035;
      const bg = g.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, R * 0.036);
      bg.addColorStop(0, '#e4defa');
      bg.addColorStop(1, '#4a4372');
      g.fillStyle = bg;
      g.beginPath();
      g.arc(x, y, R * 0.034, 0, TAU);
      g.fill();
    }

    // face
    const face = g.createRadialGradient(0, -R * 0.35, R * 0.1, 0, 0, R);
    face.addColorStop(0, '#3e3274');
    face.addColorStop(1, '#171230');
    g.fillStyle = face;
    g.beginPath();
    g.arc(0, 0, R * 0.98, 0, TAU);
    g.fill();

    // pin groove
    g.lineWidth = R * 0.17;
    g.strokeStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.arc(0, 0, R * 0.84, 0, TAU);
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.beginPath();
    g.arc(0, 0, R * 0.925, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, R * 0.755, 0, TAU);
    g.stroke();

    // notches
    g.lineCap = 'round';
    for (let i = 0; i < NOTCHES; i++) {
      const a = (i / NOTCHES) * TAU;
      const major = i % 4 === 0;
      const r1 = R * 0.955;
      const r0 = r1 - (major ? R * 0.07 : R * 0.035);
      g.strokeStyle = major ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.24)';
      g.lineWidth = major ? 2.5 : 1.5;
      g.beginPath();
      g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
      g.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1);
      g.stroke();
    }
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    const R = this.R;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.bg, 0, 0, w, h);
    ctx.translate(this.shake.x, this.shake.y);
    ctx.save();
    ctx.translate(this.cx, this.cy);

    // timer ring
    const frac = clamp(this.timeLeft / this.timeMax, 0, 1);
    const low = this.state === 'playing' && this.timeLeft < 3;
    ctx.lineWidth = R * 0.055;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = frac > 0.5 ? '#3ee08f' : frac > 0.25 ? '#ffb636' : '#ff4d6d';
    if (low) ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(this.t * 8));
    if (frac > 0.002) {
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.2, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // dial body (spins open when cracked)
    const ds = this.dialSize;
    ctx.save();
    ctx.rotate(this.dialRot);
    ctx.drawImage(this.dial, -ds / 2, -ds / 2, ds, ds);
    ctx.restore();

    const needleA = this.needle.a + this.dialRot;
    const rp = R * 0.84;

    // pins
    ctx.lineCap = 'butt';
    for (const p of this.pins) {
      const k = easeOutBack(clamp((this.t - p.born) / 0.25, 0, 1));
      const prox = clamp(1 - angDist(this.needle.a, p.a) / 0.9, 0, 1);
      const base = p.gold ? '#ffd25a' : '#4cf0e0';
      const a0 = p.a + this.dialRot - Math.PI / 2;
      ctx.shadowColor = base;
      ctx.shadowBlur = 8 + prox * 18;
      ctx.strokeStyle = p.flash > 0 ? '#ff7d93' : base;
      ctx.lineWidth = R * (0.12 + prox * 0.025);
      ctx.beginPath();
      ctx.arc(0, 0, rp, a0 - p.w * k, a0 + p.w * k);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + prox * 0.5})`;
      ctx.lineWidth = R * 0.025;
      ctx.beginPath();
      ctx.arc(0, 0, rp - R * 0.035, a0 - p.w * k * 0.92, a0 + p.w * k * 0.92);
      ctx.stroke();
    }

    // shattered pins
    for (const c of this.cracks) {
      const k = c.t / 0.4;
      const a0 = c.a + this.dialRot - Math.PI / 2;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = c.gold ? '#fff2c0' : '#d9fffb';
      ctx.lineWidth = R * 0.12 * (1 - k * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, rp + R * 0.25 * easeOutCubic(k), a0 - c.w * (1 + k), a0 + c.w * (1 + k));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // needle with motion trail
    if (this.state !== 'opening') {
      const ca = needleA - Math.PI / 2;
      const dir = this.needle.dir;
      ctx.lineCap = 'round';
      for (let i = 5; i >= 1; i--) {
        const ta = ca - dir * i * 0.022 * this.speed;
        ctx.globalAlpha = 0.09 * (6 - i);
        ctx.strokeStyle = '#ffb636';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ta) * R * 0.32, Math.sin(ta) * R * 0.32);
        ctx.lineTo(Math.cos(ta) * R * 0.95, Math.sin(ta) * R * 0.95);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.shadowColor = '#ffb636';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ca) * R * 0.3, Math.sin(ca) * R * 0.3);
      ctx.lineTo(Math.cos(ca) * R * 0.965, Math.sin(ca) * R * 0.965);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.cos(ca) * rp, Math.sin(ca) * rp, R * 0.038, 0, TAU);
      ctx.fill();
    }

    // hub
    const open = this.state === 'opening' || (this.state !== 'playing' && this.pinsLeft === 0);
    const hub = ctx.createRadialGradient(-R * 0.08, -R * 0.1, R * 0.02, 0, 0, R * 0.3);
    hub.addColorStop(0, open ? '#9af7c8' : '#ffd88a');
    hub.addColorStop(1, open ? '#1aa86c' : '#d0661c');
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.29, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(30,15,5,0.5)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = open ? '#052016' : '#2a1505';
    if (open) {
      ctx.font = `900 ${Math.round(R * 0.13)}px ${FONT}`;
      ctx.fillText('OPEN', 0, 0);
    } else {
      ctx.font = `900 ${Math.round(R * 0.22)}px ${FONT}`;
      ctx.fillText(String(this.pinsLeft), 0, -R * 0.03);
      ctx.font = `800 ${Math.round(R * 0.062)}px ${FONT}`;
      ctx.fillText(this.pinsLeft === 1 ? 'PIN LEFT' : 'PINS LEFT', 0, R * 0.14);
    }
    ctx.restore();

    // combo banner
    if (this.combo >= 2) {
      const s = 1 + this.comboPulse * 0.25;
      ctx.save();
      ctx.translate(this.cx, this.cy - R * 1.45);
      ctx.scale(s, s);
      ctx.font = `900 ${Math.round(Math.max(18, R * 0.15))}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = this.combo >= 10 ? '#ffd25a' : '#ffffff';
      ctx.fillText(`COMBO ×${this.combo}`, 0, 0);
      ctx.restore();
    }

    // first-safe hint
    if (this.level === 1 && this.hits < 2 && this.state === 'playing') {
      ctx.font = `800 ${Math.round(Math.max(13, R * 0.085))}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.3 * Math.sin(this.t * 4)})`;
      ctx.fillText('Tap anywhere when the needle hits the pin', this.cx, this.cy + R * 1.45);
    }

    this.fx.draw(ctx);

    if (this.redFlash > 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      v.addColorStop(0, 'rgba(255,40,80,0)');
      v.addColorStop(1, `rgba(255,40,80,${0.45 * this.redFlash})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
