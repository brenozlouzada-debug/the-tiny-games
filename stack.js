// stack.js — Sky Stack
// A block slides back and forth above the tower. Tap to drop it: whatever hangs over the edge is sliced off,
// so the next block is narrower. Land it dead-on for a Perfect; three in a row and the block grows back.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const BH = 26;          // block height (world units)
const START_W = 190;    // starting block width
const PERFECT = 5;      // how close counts as a perfect drop
const GROW = 10;        // width won back per perfect once the streak reaches 3
const GRAV = 1600;

// sky colours by height: [height, top, bottom]
const SKY = [
  [0, [86, 170, 255], [196, 234, 255]],
  [700, [255, 122, 112], [255, 204, 140]],
  [1600, [70, 38, 132], [236, 118, 150]],
  [2600, [16, 12, 52], [56, 38, 116]],
  [4200, [3, 2, 12], [18, 12, 44]],
];
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export default class StackGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles();
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0 };
    this.state = 'intro';
    this.t = 0;
    this.stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]);
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    const best = env.store.get('best.stack', null);
    env.hud.set([['floors', 'Floors', 0], ['streak', 'Perfect', 0], ['best', 'Best', best ? best.score : 0]]);
    this.on(env.stage, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.tap();
    });
    this.on(window, 'keydown', (e) => {
      if ((e.code === 'Space' || e.key === 'Enter') && !env.overlay.open) {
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
    clearTimeout(this.overTimer);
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
        kicker: `${this.floors} floors`,
        title: 'Paused',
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
    const s = Math.min(w / W, h / 520);
    this.view.s = s;
    this.view.ox = (w - W * s) / 2;
    this.groundY = h - Math.min(110, h * 0.17);
  }

  /* ---------- flow ---------- */
  get floors() { return this.blocks.length - 1; }

  reset() {
    this.blocks = [{ x: (W - START_W) / 2, w: START_W, hue: 205 }];
    this.debris = [];
    this.rings = [];
    this.streak = 0;
    this.bestStreak = 0;
    this.perfects = 0;
    this.cam = 0;
    this.spawn();
    this.syncHud();
  }

  spawn() {
    const n = this.blocks.length;
    const top = this.blocks[n - 1];
    const fromLeft = n % 2 === 1;
    this.cur = {
      w: top.w,
      x: fromLeft ? -top.w * 0.4 : W - top.w * 0.6,
      dir: fromLeft ? 1 : -1,
      hue: (205 + n * 11) % 360,
      born: this.t,
    };
    this.speed = Math.min(130 + this.floors * 6.5, 400);
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Build it sky-high',
      title: 'Sky Stack',
      steps: [
        'Tap <b>anywhere</b> to drop the sliding block onto the tower.',
        'Anything hanging over the edge gets <b>sliced off</b>, so the next block is smaller.',
        'Land it dead-on for a <b>Perfect</b>. Three in a row and the block starts growing back.',
      ],
      buttons: [{ label: 'Start building', primary: true, action: () => { this.state = 'playing'; } }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('floors', this.floors, true);
    hud.update('streak', this.streak, this.streak > 0);
  }

  // world y (up) -> screen y
  sy(y) { return this.groundY - (y - this.cam) * this.view.s; }

  tap() {
    if (this.state !== 'playing' || !this.cur) return;
    const { sfx, haptic } = this.env;
    const { s, ox } = this.view;
    const c = this.cur;
    const top = this.blocks[this.blocks.length - 1];
    const y = this.blocks.length * BH;
    const dx = c.x - top.x;

    if (Math.abs(dx) <= PERFECT) {
      this.streak++;
      this.perfects++;
      let x = top.x;
      let w = c.w;
      const grew = this.streak >= 3 && w < START_W;
      if (grew) {
        const g = Math.min(GROW, START_W - w);
        x -= g / 2;
        w += g;
      }
      this.blocks.push({ x, w, hue: c.hue });
      this.rings.push({ x, y, w, t: 0 });
      sfx.place(this.floors, true);
      haptic('medium');
      const px = ox + (x + w / 2) * s;
      const py = this.sy(y + BH / 2);
      this.fx.text(this.streak > 1 ? `Perfect ×${this.streak}` : 'Perfect!', px, py - 30, { color: '#fff7c2', size: 20 });
      if (grew) this.fx.text('Grow!', px, py - 56, { color: '#9dffb0', size: 15, life: 0.8 });
      this.fx.burst(px, py, { count: 18, colors: ['#ffffff', '#fff3a8', `hsl(${c.hue},90%,75%)`], speed: 240, life: 0.6, size: 4, gravity: 300, shape: 'square' });
    } else {
      const left = Math.max(c.x, top.x);
      const right = Math.min(c.x + c.w, top.x + top.w);
      if (right - left <= 0) {
        this.debris.push({ x: c.x, y, w: c.w, vx: c.dir * this.speed * 0.5, vy: 0, rot: 0, vr: c.dir * 2.2, hue: c.hue });
        this.cur = null;
        this.gameOver();
        return;
      }
      this.streak = 0;
      const side = Math.sign(dx);
      const cutX = side > 0 ? right : c.x;
      const cutW = c.w - (right - left);
      this.debris.push({ x: cutX, y, w: cutW, vx: side * 50, vy: 40, rot: 0, vr: side * 2.6, hue: c.hue });
      this.blocks.push({ x: left, w: right - left, hue: c.hue });
      sfx.place(this.floors, false);
      sfx.chop();
      haptic('light');
      this.shake.add(1.5);
      const ex = ox + (side > 0 ? right : left) * s;
      this.fx.burst(ex, this.sy(y + BH / 2), { count: 8, colors: [`hsl(${c.hue},80%,70%)`, '#ffffff'], speed: 140, life: 0.4, size: 3, gravity: 500, shape: 'square' });
    }
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    if (this.floors % 25 === 0) this.env.toast(`${this.floors} floors!`);
    this.spawn();
    this.syncHud();
  }

  gameOver() {
    const { store, sfx, haptic, overlay } = this.env;
    this.state = 'over';
    sfx.fall();
    haptic('error');
    this.shake.add(6);
    const floors = this.floors;
    const best = store.get('best.stack', null);
    const isBest = floors > 0 && (!best || floors > best.score);
    if (isBest) {
      store.set('best.stack', { score: floors, streak: this.bestStreak });
      this.env.hud.update('best', floors, true);
    }
    this.overTimer = setTimeout(() => {
      if (this.state !== 'over') return;
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: floors === 1 ? '1 floor' : `${floors} floors`,
        title: isBest ? 'New record!' : 'Timber!',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Perfect drops', this.perfects],
          ['Best streak', this.bestStreak],
          ['Record', `${isBest ? floors : best ? best.score : 0} floors`],
        ],
        buttons: [
          { label: 'Build again', primary: true, action: () => { this.reset(); this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 900);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const c = this.cur;
    if (this.state === 'playing' && c) {
      c.x += c.dir * this.speed * dt;
      const minX = -c.w * 0.4;
      const maxX = W - c.w * 0.6;
      if (c.x > maxX) { c.x = maxX; c.dir = -1; }
      if (c.x < minX) { c.x = minX; c.dir = 1; }
    }

    // camera keeps the top of the tower around 40% down the screen
    const { s, h } = this.view;
    const topY = (this.blocks.length + 1) * BH;
    const target = Math.max(0, topY - (this.groundY - h * 0.4) / s);
    this.cam += (target - this.cam) * Math.min(1, dt * 4);

    for (const d of this.debris) {
      d.vy -= GRAV * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
    }
    this.debris = this.debris.filter((d) => this.sy(d.y) < h + 200);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.5);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // sky by height
    const hgt = this.cam;
    let i = 0;
    while (i < SKY.length - 2 && hgt > SKY[i + 1][0]) i++;
    const k = clamp((hgt - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1);
    const top = mix(SKY[i][1], SKY[i + 1][1], k);
    const bot = mix(SKY[i][2], SKY[i + 1][2], k);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgb(top));
    g.addColorStop(1, rgb(bot));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // stars fade in as you climb
    const sa = clamp((hgt - 1500) / 1600, 0, 1);
    if (sa > 0) {
      for (const [sx, syy, z] of this.stars) {
        const y = (((syy * h + hgt * s * 0.06 * (0.5 + z)) % h) + h) % h;
        ctx.globalAlpha = sa * (0.35 + 0.65 * Math.abs(Math.sin(this.t * (0.6 + z) + sx * 20)));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx * w, y, 1 + z * 1.6, 1 + z * 1.6);
      }
      ctx.globalAlpha = 1;
    }

    // sun sinks as the tower grows
    const sunY = this.groundY - 300 * s + hgt * s * 0.35;
    if (sunY < h + 80) {
      const sa2 = clamp(1 - hgt / 2200, 0, 1);
      const sg = ctx.createRadialGradient(w * 0.78, sunY, 0, w * 0.78, sunY, 90 * s);
      sg.addColorStop(0, `rgba(255,244,214,${0.95 * sa2})`);
      sg.addColorStop(0.28, `rgba(255,226,160,${0.7 * sa2})`);
      sg.addColorStop(1, 'rgba(255,200,140,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(w * 0.78 - 90 * s, sunY - 90 * s, 180 * s, 180 * s);
    }

    // clouds drift past (they belong to the lower sky)
    for (let n = 0; n < 12; n++) {
      const cy = 260 + n * 210;
      const y = this.groundY - (cy - hgt * 0.75) * s;
      if (y < -60 || y > h + 60) continue;
      const span = w + 220;
      const x = ((hash(n) * span + this.t * (8 + hash(n + 9) * 14) * s) % span) - 110;
      const a = clamp(1 - cy / 2600, 0.15, 0.8);
      this.cloud(x, y, (0.7 + hash(n + 3) * 0.6) * s, a);
    }

    // a far-off city and nearer hills, sliding away slower than the tower (parallax)
    const cam = this.cam * s;
    const fy = this.groundY + 4 * s + cam * 0.45;
    if (fy - 120 * s < h) {
      ctx.fillStyle = rgb(mix(bot, [40, 50, 110], 0.55), 0.55);
      ctx.beginPath();
      ctx.moveTo(0, h + 10);
      let x = -10;
      for (let n = 0; x < w + 20; n++) {
        const bw = (18 + hash(n + 40) * 26) * s;
        const bh = (30 + hash(n + 70) * 80) * s;
        ctx.lineTo(x, fy - bh);
        ctx.lineTo(x + bw, fy - bh);
        x += bw + 2 * s;
      }
      ctx.lineTo(w + 20, h + 10);
      ctx.fill();
      // a few lit windows in the city, more of them as the sky darkens
      const lit = clamp(hgt / 900, 0.15, 1);
      ctx.fillStyle = `rgba(255,236,170,${0.45 * lit})`;
      x = -10;
      for (let n = 0; x < w + 20; n++) {
        const bw = (18 + hash(n + 40) * 26) * s;
        const bh = (30 + hash(n + 70) * 80) * s;
        for (let r = 0; r < 6; r++) {
          if (hash(n * 13 + r) < 0.55) continue;
          const wy = fy - bh + (8 + r * 12) * s;
          if (wy > fy - 6 * s) break;
          ctx.fillRect(x + bw * (0.25 + hash(n + r * 7) * 0.4), wy, 3 * s, 4 * s);
        }
        x += bw + 2 * s;
      }
    }
    const hy = this.groundY + 2 * s + cam * 0.7;
    if (hy - 60 * s < h) {
      ctx.fillStyle = rgb(mix(bot, [40, 110, 80], 0.6), 0.9);
      ctx.beginPath();
      ctx.moveTo(-10, h + 10);
      for (let x = -10; x <= w + 20; x += 10) ctx.lineTo(x, hy - (22 + Math.sin(x * 0.012 + 1.3) * 16 + Math.sin(x * 0.031) * 7) * s);
      ctx.lineTo(w + 20, h + 10);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(ox + this.shake.x, this.shake.y);

    // ground
    const gy = this.sy(0);
    if (gy < h + 20) {
      ctx.fillStyle = '#2c6b4f';
      ctx.beginPath();
      ctx.moveTo(-ox, gy + 6 * s);
      for (let x = -ox; x <= w - ox + 20; x += 20) ctx.lineTo(x, gy + 4 * s - Math.sin(x * 0.03) * 5 * s - 6 * s);
      ctx.lineTo(w - ox + 20, h + 20);
      ctx.lineTo(-ox, h + 20);
      ctx.fill();
      ctx.fillStyle = '#1f4f3b';
      ctx.fillRect(-ox, gy + 10 * s, w, h);
      // round trees and bushes either side of the foundation
      for (const [tx, tr, tone] of [[18, 20, 0], [52, 14, 1], [W - 24, 22, 0], [W - 60, 13, 1], [W - 92, 9, 1], [86, 9, 1]]) {
        const X = tx * s;
        const base = gy + 2 * s - Math.sin((tx) * 0.03) * 5 * s;
        if (tr > 15) {
          ctx.fillStyle = '#5a3b26';
          ctx.fillRect(X - 2.5 * s, base - tr * 0.9 * s, 5 * s, tr * 0.9 * s);
        }
        ctx.fillStyle = tone ? '#2f8a55' : '#267a49';
        ctx.beginPath();
        ctx.arc(X, base - (tr > 15 ? tr * 1.5 : tr * 0.7) * s, tr * s, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(200,255,190,0.18)';
        ctx.beginPath();
        ctx.arc(X - tr * 0.3 * s, base - (tr > 15 ? tr * 1.85 : tr * 1.0) * s, tr * 0.45 * s, 0, TAU);
        ctx.fill();
      }
    }

    // tower
    const first = Math.max(0, Math.floor((this.cam - (h - this.groundY) / s) / BH) - 1);
    for (let n = first; n < this.blocks.length; n++) {
      const y = n * BH;
      if (this.sy(y + BH) > h) continue;
      const b = this.blocks[n];
      if (n === 0) this.foundation(b);
      else this.block(b.x, y, b.w, b.hue, n);
    }

    // floor markers every 10 floors
    ctx.font = `800 ${Math.round(11 * s)}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let n = 10; n < this.blocks.length + 1; n += 10) {
      const y = this.sy(n * BH);
      if (y < -10 || y > h + 10) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect((W - 22) * s, y - 0.5, 16 * s, 1.5);
      ctx.fillText(String(n), (W - 26) * s, y);
    }

    // the sliding block with guide lines down to the tower
    const c = this.cur;
    if (c && (this.state === 'playing' || this.state === 'intro' || this.state === 'paused')) {
      const tb = this.blocks[this.blocks.length - 1];
      const y = this.blocks.length * BH;
      const y0 = this.sy(y);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.setLineDash([3 * s, 5 * s]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const gx of [tb.x, tb.x + tb.w]) {
        ctx.moveTo(gx * s, y0 - BH * s - 10 * s);
        ctx.lineTo(gx * s, y0);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const drop = Math.max(0, 1 - (this.t - c.born) / 0.18);
      this.block(c.x, y + drop * 18, c.w, c.hue, this.blocks.length, true);
    }

    // sliced-off pieces
    for (const d of this.debris) {
      const cx = (d.x + d.w / 2) * s;
      const cy = this.sy(d.y + BH / 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(d.rot);
      ctx.fillStyle = `hsl(${d.hue},68%,54%)`;
      ctx.beginPath();
      roundRectPath(ctx, (-d.w / 2) * s, (-BH / 2) * s, d.w * s, BH * s, 3 * s);
      ctx.fill();
      ctx.fillStyle = `hsl(${d.hue},85%,72%)`;
      ctx.fillRect((-d.w / 2) * s + 2, (-BH / 2) * s + 1.5 * s, Math.max(0, d.w * s - 4), 4 * s);
      ctx.restore();
    }

    // perfect-drop rings
    for (const r of this.rings) {
      const k2 = r.t / 0.5;
      const grow = 4 + k2 * 16;
      ctx.globalAlpha = 1 - k2;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 * (1 - k2) + 0.5;
      ctx.beginPath();
      roundRectPath(ctx, (r.x - grow) * s, this.sy(r.y + BH) - grow * s, (r.w + grow * 2) * s, (BH + grow * 2) * s, 8 * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this.fx.draw(ctx);
  }

  cloud(x, y, k, a) {
    const { ctx } = this;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 46 * k, 15 * k, 0, 0, TAU);
    ctx.ellipse(x - 24 * k, y + 3 * k, 26 * k, 12 * k, 0, 0, TAU);
    ctx.ellipse(x + 20 * k, y - 8 * k, 26 * k, 15 * k, 0, 0, TAU);
    ctx.fill();
  }

  foundation(b) {
    const { ctx } = this;
    const { s, h } = this.view;
    const y0 = this.sy(BH);
    const g = ctx.createLinearGradient(0, y0, 0, y0 + BH * s);
    g.addColorStop(0, '#8b8fb0');
    g.addColorStop(1, '#5b5f82');
    ctx.fillStyle = g;
    ctx.beginPath();
    roundRectPath(ctx, (b.x - 8) * s, y0, (b.w + 16) * s, BH * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect((b.x - 6) * s, y0 + 2 * s, (b.w + 12) * s, 3 * s);
    ctx.fillStyle = '#4a4e6e';
    ctx.fillRect((b.x - 2) * s, y0 + BH * s, (b.w + 4) * s, Math.max(0, h - y0));
  }

  block(x, y, w, hue, n, live = false) {
    const { ctx } = this;
    const { s } = this.view;
    const X = x * s;
    const Y = this.sy(y + BH);
    const Wd = w * s;
    const Hh = BH * s;
    const body = ctx.createLinearGradient(X, 0, X + Wd, 0);
    body.addColorStop(0, `hsl(${hue},72%,60%)`);
    body.addColorStop(1, `hsl(${hue},66%,48%)`);
    ctx.fillStyle = body;
    ctx.beginPath();
    roundRectPath(ctx, X, Y, Wd, Hh, 3 * s);
    ctx.fill();
    if (Wd > 6) {
      ctx.fillStyle = `hsl(${hue},88%,74%)`;
      ctx.fillRect(X + 2, Y + 1.5 * s, Wd - 4, 4 * s);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(X, Y + Hh - 4 * s, Wd, 4 * s);
    // windows
    if (w > 22) {
      const count = Math.floor((w - 8) / 16);
      const pad = (w - count * 16) / 2;
      for (let j = 0; j < count; j++) {
        const lit = hash(n * 31 + j + Math.floor(x)) > 0.55;
        const wx = (x + pad + j * 16 + 5) * s;
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(wx - 1.2 * s, Y + 8 * s, 8.4 * s, 11.2 * s);
        ctx.fillStyle = lit ? 'rgba(255,240,190,0.92)' : 'rgba(20,16,50,0.34)';
        ctx.fillRect(wx, Y + 9 * s, 6 * s, 9 * s);
        if (lit) {
          ctx.fillStyle = 'rgba(255,200,120,0.5)';
          ctx.fillRect(wx, Y + 14 * s, 6 * s, 4 * s);
        }
      }
    }
    if (live) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      roundRectPath(ctx, X + 0.75, Y + 0.75, Wd - 1.5, Hh - 1.5, 3 * s);
      ctx.stroke();
    }
  }
}
