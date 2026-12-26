// hop.js — Wall Hop
// You climb up a narrow shaft, stuck to one wall. Tap to leap to the other wall (tap again mid-air to turn back).
// Spikes on the walls and saws in the middle end the run. Grab gems for bonus points.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const WALL = 30;        // wall thickness
const PR = 13;          // player radius
const SPIKE = 16;       // how far spikes stick out of a wall
const HOP_T = 0.24;     // seconds for a full wall-to-wall hop
const LX = WALL + PR;
const RX = W - WALL - PR;
const GEM_PTS = 10;
const speedAt = (y) => 230 + 200 * (1 - Math.exp(-y / 7000));
const fmt = (n) => Number(n).toLocaleString('en-US');
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// circle vs axis-aligned box (y up)
const hitBox = (cx, cy, r, x0, x1, y0, y1) => {
  const dx = cx - clamp(cx, x0, x1);
  const dy = cy - clamp(cy, y0, y1);
  return dx * dx + dy * dy < r * r;
};

export default class HopGame {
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
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    this.best = env.store.get('best.hop', null);
    env.hud.set([['score', 'Score', 0], ['gems', 'Gems', 0], ['best', 'Best', this.best ? fmt(this.best.score) : 0]]);
    this.on(env.stage, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.tap();
    });
    this.on(window, 'keydown', (e) => {
      if ((e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !env.overlay.open) {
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
        kicker: `${this.height} m up`,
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
    this.py0 = h * 0.7; // where the player sits on screen
  }

  /* ---------- flow ---------- */
  get height() { return Math.max(0, Math.floor(this.p.y / 10)); }
  get score() { return this.height + this.gems * GEM_PTS; }

  reset() {
    this.p = { y: 0, x: LX, side: 0, hop: null, arc: 0, squash: 0, dead: false };
    this.spikes = [];
    this.saws = [];
    this.gemList = [];
    this.trail = [];
    this.gems = 0;
    this.genY = 380;
    this.generate(1400);
    this.syncHud();
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Climb the shaft',
      title: 'Wall Hop',
      steps: [
        'You climb on your own. Tap <b>anywhere</b> to leap to the other wall.',
        'Dodge the <b>spikes</b> on the walls and the <b>saws</b> in the middle.',
        'Tap again in mid-air to turn back. Gems are worth 10 points.',
      ],
      buttons: [{ label: 'Start climbing', primary: true, action: () => { this.state = 'playing'; } }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('gems', this.gems, true);
  }

  // Lay out obstacles ahead of the player. Gaps scale with the climbing speed so every pattern is beatable.
  generate(until) {
    while (this.genY < until) {
      const y = this.genY;
      const lvl = Math.min(1, y / 9000);
      const hd = speedAt(y) * HOP_T;
      // Gap between spikes on opposite walls. You can leap any time from (end of one strip - hop length)
      // to (start of the next), so the timing window is win + hd.
      const win = lerp(150, 75, lvl);
      const cross = 2 * PR + win;
      const r = Math.random();
      if (r < 0.32) {
        // one strip of spikes
        const side = Math.random() < 0.5 ? 0 : 1;
        const len = rand(70, 120 + 80 * lvl);
        this.spikes.push({ side, y0: y, y1: y + len });
        if (Math.random() < 0.6) this.gemList.push({ x: side ? LX : RX, y: y + len / 2, taken: false });
        this.genY = y + len + cross;
      } else if (r < 0.7) {
        // zig-zag: alternating walls
        let side = Math.random() < 0.5 ? 0 : 1;
        const n = 2 + Math.floor(Math.random() * (2 + lvl * 3));
        let yy = y;
        for (let i = 0; i < n; i++) {
          const len = rand(60, 100 + 50 * lvl);
          this.spikes.push({ side, y0: yy, y1: yy + len });
          yy += len;
          if (i < n - 1) this.gemList.push({ x: W / 2, y: yy + cross / 2, taken: false });
          yy += cross;
          side ^= 1;
        }
        this.genY = yy;
      } else if (r < 0.88) {
        // a saw in the middle (stay on your wall), sometimes with spikes on one side
        const sy = y + hd * 0.5 + 40;
        const range = 25 + 70 * lvl;
        this.saws.push({ x: W / 2, cx: W / 2, y: sy, r: 19, x0: W / 2 - range, x1: W / 2 + range, ph: Math.random() * TAU, sp: 1.2 + lvl * 1.4 });
        if (lvl > 0.15 && Math.random() < 0.6) {
          const side = Math.random() < 0.5 ? 0 : 1;
          this.spikes.push({ side, y0: sy - 50, y1: sy + 50 });
        }
        this.genY = sy + 50 + cross;
      } else {
        // a gem run along one wall, spikes on the other
        const side = Math.random() < 0.5 ? 0 : 1;
        const len = rand(140, 220);
        this.spikes.push({ side: side ^ 1, y0: y, y1: y + len });
        for (let g = 20; g < len; g += 40) this.gemList.push({ x: side ? RX : LX, y: y + g, taken: false });
        this.genY = y + len + cross;
      }
    }
  }

  tap() {
    if (this.state !== 'playing') return;
    const p = this.p;
    const { sfx, haptic } = this.env;
    const target = p.hop ? (p.hop.x1 === RX ? LX : RX) : (p.side ? LX : RX);
    const dist = Math.abs(target - p.x);
    p.hop = { x0: p.x, x1: target, t: 0, dur: Math.max(0.06, HOP_T * dist / (RX - LX)) };
    p.side = target === RX ? 1 : 0;
    sfx.hop();
    haptic('tick');
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const p = this.p;
    const { sfx, haptic } = this.env;

    if (this.state === 'playing') {
      const v = speedAt(p.y);
      p.y += v * dt;
      if (p.hop) {
        const hop = p.hop;
        hop.t += dt;
        const k = clamp(hop.t / hop.dur, 0, 1);
        p.x = lerp(hop.x0, hop.x1, k);
        p.arc = Math.sin(Math.PI * k) * 16 * (hop.dur / HOP_T);
        if (k >= 1) {
          p.hop = null;
          p.arc = 0;
          p.squash = 1;
          sfx.grip();
          const sx = this.toSX(p.x + (p.side ? PR : -PR));
          this.fx.burst(sx, this.py0, { count: 6, color: 'rgba(220,255,200,0.8)', speed: 90, angle: p.side ? Math.PI : 0, spread: 1.6, life: 0.3, size: 3, gravity: 200 });
        }
      }
      this.generate(p.y + 1400);

      // collisions
      const px = p.x;
      const py = p.y + p.arc;
      const r = PR - 3;
      for (const sp of this.spikes) {
        if (sp.y1 < py - 40 || sp.y0 > py + 40) continue;
        const x0 = sp.side ? W - WALL - SPIKE : WALL;
        if (hitBox(px, py, r, x0, x0 + SPIKE, sp.y0 + 3, sp.y1 - 3)) { this.die('spikes'); break; }
      }
      if (this.state === 'playing') {
        for (const sw of this.saws) {
          if (Math.abs(sw.y - py) > 60) continue;
          if (Math.hypot(sw.cx - px, sw.y - py) < sw.r + PR - 5) { this.die('saw'); break; }
        }
      }
      for (const g of this.gemList) {
        if (g.taken || Math.abs(g.y - py) > 40) continue;
        if (Math.hypot(g.x - px, g.y - py) < PR + 13) {
          g.taken = true;
          this.gems++;
          sfx.gem(this.gems);
          haptic('light');
          const gx = this.toSX(g.x);
          const gy = this.toSY(g.y);
          this.fx.burst(gx, gy, { count: 12, colors: ['#e9ffb0', '#b5f23d', '#ffffff'], speed: 170, life: 0.45, size: 3.5, gravity: 0, shape: 'square' });
          this.fx.text(`+${GEM_PTS}`, gx, gy - 18, { color: '#e9ffb0', size: 16, life: 0.6 });
        }
      }
      // tidy up what has scrolled away
      const low = p.y - 600;
      if (this.spikes.length && this.spikes[0].y1 < low) this.spikes = this.spikes.filter((o) => o.y1 >= low);
      if (this.saws.length && this.saws[0].y < low) this.saws = this.saws.filter((o) => o.y >= low);
      if (this.gemList.length && this.gemList[0].y < low) this.gemList = this.gemList.filter((o) => o.y >= low);

      if (p.hop) this.trail.push({ x: p.x, y: p.y + p.arc, a: 1 });
      if (this.state === 'playing') {
        const prev = this.lastScore;
        this.lastScore = this.score;
        if (prev !== this.lastScore) this.syncHud();
        const m = this.height;
        if (m > 0 && m % 250 === 0 && m !== this.lastToast) {
          this.lastToast = m;
          this.env.toast(`${m} m!`);
        }
      }
    }

    for (const sw of this.saws) {
      sw.ph += dt * sw.sp;
      sw.cx = lerp(sw.x0, sw.x1, (Math.sin(sw.ph) + 1) / 2);
    }
    for (const tr of this.trail) tr.a -= dt * 5;
    this.trail = this.trail.filter((tr) => tr.a > 0);
    p.squash = Math.max(0, p.squash - dt * 6);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  die(why) {
    const { store, sfx, haptic, overlay } = this.env;
    const p = this.p;
    this.state = 'over';
    p.dead = true;
    sfx.spiked();
    haptic('error');
    this.shake.add(14);
    const x = this.toSX(p.x);
    const y = this.toSY(p.y + p.arc);
    this.fx.burst(x, y, { count: 34, colors: ['#b5f23d', '#e9ffb0', '#ffffff', '#ff4d6d'], speed: 320, life: 0.9, size: 5, gravity: 600, shape: 'square' });
    const score = this.score;
    const best = this.best;
    const isBest = score > 0 && (!best || score > best.score);
    if (isBest) {
      this.best = { score, height: this.height };
      store.set('best.hop', this.best);
      this.env.hud.update('best', fmt(score), true);
    }
    this.overTimer = setTimeout(() => {
      if (this.state !== 'over') return;
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: `${this.height} m up`,
        title: isBest ? 'New high score!' : why === 'saw' ? 'Sawed off!' : 'Spiked!',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Height', `${this.height} m`],
          ['Gems', `${this.gems} × ${GEM_PTS}`],
          ['Score', fmt(score)],
          ['High score', fmt(isBest ? score : best ? best.score : 0)],
        ],
        buttons: [
          { label: 'Climb again', primary: true, action: () => { this.reset(); this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 800);
  }

  /* ---------- drawing ---------- */
  toSX(x) { return this.view.ox + x * this.view.s; }
  toSY(y) { return this.py0 - (y - this.p.y) * this.view.s; }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox } = this.view;
    const p = this.p;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // shaft background
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0f2a2e');
    g.addColorStop(1, '#1b1540');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(ox + this.shake.x, this.shake.y);
    const Y = (y) => this.py0 - (y - p.y) * s;
    const top = p.y + this.py0 / s + 40;   // world y at screen top
    const bot = p.y - (h - this.py0) / s - 40;

    // depth: a soft glow down the middle, two pipes far behind, and drifting dust
    const mid = ctx.createRadialGradient(W * s / 2, h * 0.45, 10, W * s / 2, h * 0.45, h * 0.7);
    mid.addColorStop(0, 'rgba(120,230,200,0.12)');
    mid.addColorStop(1, 'rgba(120,230,200,0)');
    ctx.fillStyle = mid;
    ctx.fillRect(-ox, 0, w, h);
    const pipeScroll = p.y * 0.3;
    for (const [px, pr] of [[W * 0.3, 7], [W * 0.7, 10]]) {
      const pg = ctx.createLinearGradient((px - pr) * s, 0, (px + pr) * s, 0);
      pg.addColorStop(0, 'rgba(255,255,255,0.02)');
      pg.addColorStop(0.35, 'rgba(255,255,255,0.08)');
      pg.addColorStop(1, 'rgba(0,0,0,0.08)');
      ctx.fillStyle = pg;
      ctx.fillRect((px - pr) * s, 0, pr * 2 * s, h);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      const gap = 130;
      for (let j = Math.floor((pipeScroll - 100) / gap) * gap; j < pipeScroll + h / s + 100; j += gap) {
        const y = this.py0 - (j - pipeScroll) * s;
        ctx.fillRect((px - pr - 2) * s, y, (pr + 2) * 2 * s, 5 * s);
      }
    }
    const dustScroll = p.y * 0.6;
    ctx.fillStyle = 'rgba(200,255,230,0.25)';
    for (let i = 0; i < 26; i++) {
      const dx = WALL + hash(i) * (W - 2 * WALL);
      const span = h / s + 80;
      const dy = (((hash(i + 50) * span - dustScroll + Math.sin(this.t * 0.7 + i) * 6) % span) + span) % span;
      ctx.fillRect(dx * s + Math.sin(this.t * 0.5 + i * 3) * 4 * s, h + 40 - dy * s, 1.6 * s, 1.6 * s);
    }

    // far-off beams (parallax)
    ctx.strokeStyle = 'rgba(181,242,61,0.06)';
    ctx.lineWidth = 6 * s;
    const par = p.y * 0.45;
    for (let b = Math.floor((bot - 200) * 0.45 / 150) * 150; b < par + h / s; b += 150) {
      const y = this.py0 - (b - par) * s;
      if (y < -20 || y > h + 20) continue;
      ctx.beginPath();
      ctx.moveTo(WALL * s, y);
      ctx.lineTo((W - WALL) * s, y + 40 * s);
      ctx.stroke();
    }

    // height lines every 100 m, and your best
    ctx.font = `800 ${Math.round(11 * s)}px ${FONT}`;
    ctx.textBaseline = 'bottom';
    for (let m = Math.max(100, Math.ceil(bot / 1000) * 100); m * 10 < top; m += 100) {
      const y = Y(m * 10);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(WALL * s, y, (W - 2 * WALL) * s, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.textAlign = 'left';
      ctx.fillText(`${m} m`, (WALL + 6) * s, y - 2);
    }
    if (this.best && this.best.height > 0) {
      const by = this.best.height * 10;
      if (by < top && by > bot) {
        const y = Y(by);
        ctx.fillStyle = 'rgba(255,209,102,0.6)';
        for (let x = WALL; x < W - WALL; x += 12) ctx.fillRect(x * s, y, 6 * s, 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('Best', (W - WALL - 6) * s, y - 2);
      }
    }

    // walls with bricks
    for (const side of [0, 1]) {
      const x0 = side ? W - WALL : -ox - 2;
      const x1 = side ? W + ox + 2 : WALL;
      ctx.fillStyle = '#2a2350';
      ctx.fillRect(x0 * s, 0, (x1 - x0) * s, h);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      const rowH = 18;
      const startRow = Math.floor(bot / rowH);
      for (let rw = startRow; rw * rowH < top; rw++) {
        const y = Y(rw * rowH);
        ctx.fillRect(x0 * s, y, (x1 - x0) * s, 1.5);
        const off = (rw & 1) * 14;
        for (let bx = (side ? W - WALL : WALL - 28) + off; side ? bx < W + ox : bx > -ox - 28; bx += side ? 28 : -28) {
          ctx.fillRect(bx * s, y - rowH * s, 1.5, rowH * s);
        }
      }
      // some bricks a little lighter or darker, for texture
      for (let rw = startRow; rw * rowH < top; rw++) {
        const y = Y(rw * rowH);
        const off = (rw & 1) * 14;
        for (let k = 0; k < 4; k++) {
          const v = hash(rw * 7 + k * 3 + side * 101);
          if (v > 0.35 && v < 0.75) continue;
          const bx = side ? W - WALL + off + k * 28 : WALL - 28 - off - k * 28;
          ctx.fillStyle = v < 0.35 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.05)';
          ctx.fillRect(bx * s + 1.5, y - rowH * s + 1.5, 26.5 * s, rowH * s - 1.5);
        }
      }
      // shade where the shaft meets the wall
      const edge = side ? W - WALL : WALL;
      const sh = ctx.createLinearGradient(edge * s, 0, (side ? edge - 22 : edge + 22) * s, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0.3)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(side ? (edge - 22) * s : edge * s, 0, 22 * s, h);
      ctx.fillStyle = 'rgba(181,242,61,0.35)';
      ctx.fillRect((side ? W - WALL : WALL - 2) * s, 0, 2 * s, h);
      // moss tufts on the wall edge
      for (let rw = Math.floor(bot / 54); rw * 54 < top; rw++) {
        if (hash(rw * 3 + side * 17) < 0.6) continue;
        const y = Y(rw * 54 + 20);
        const ex = (side ? W - WALL : WALL) * s;
        const dir = side ? -1 : 1;
        ctx.fillStyle = '#2f5a3a';
        ctx.beginPath();
        ctx.ellipse(ex - dir * 1.5 * s, y, 3.5 * s, 8 * s, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#467a48';
        ctx.beginPath();
        ctx.ellipse(ex - dir * 1 * s, y - 2.5 * s, 2 * s, 4.5 * s, 0, 0, TAU);
        ctx.fill();
      }
    }

    // spikes
    for (const sp of this.spikes) {
      if (sp.y1 < bot || sp.y0 > top) continue;
      const n = Math.max(1, Math.round((sp.y1 - sp.y0) / 12));
      const step = (sp.y1 - sp.y0) / n;
      const base = sp.side ? W - WALL : WALL;
      const tip = sp.side ? base - SPIKE : base + SPIKE;
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = sp.y0 + i * step;
        ctx.moveTo(base * s, Y(a));
        ctx.lineTo(tip * s, Y(a + step / 2));
        ctx.lineTo(base * s, Y(a + step));
      }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,228,0.85)';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = sp.y0 + i * step;
        ctx.moveTo(base * s, Y(a + step * 0.15));
        ctx.lineTo(tip * s, Y(a + step / 2));
        ctx.lineTo(base * s, Y(a + step * 0.42));
      }
      ctx.fill();
    }

    // saws and their tracks
    for (const sw of this.saws) {
      if (sw.y < bot || sw.y > top) continue;
      const y = Y(sw.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 3 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sw.x0 * s, y);
      ctx.lineTo(sw.x1 * s, y);
      ctx.stroke();
      this.saw(sw.cx * s, y, sw.r * s, this.t * 9);
    }

    // gems
    for (const gm of this.gemList) {
      if (gm.taken || gm.y < bot || gm.y > top) continue;
      const x = gm.x * s;
      const y = Y(gm.y) + Math.sin(this.t * 4 + gm.y) * 2 * s;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 18 * s);
      glow.addColorStop(0, 'rgba(210,255,140,0.5)');
      glow.addColorStop(1, 'rgba(210,255,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 18 * s, y - 18 * s, 36 * s, 36 * s);
      ctx.fillStyle = '#c8ff5a';
      ctx.beginPath();
      ctx.moveTo(x, y - 9 * s);
      ctx.lineTo(x + 7 * s, y);
      ctx.lineTo(x, y + 9 * s);
      ctx.lineTo(x - 7 * s, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.moveTo(x, y - 9 * s);
      ctx.lineTo(x + 3 * s, y - 1 * s);
      ctx.lineTo(x - 3 * s, y - 1 * s);
      ctx.closePath();
      ctx.fill();
    }

    // hop trail
    for (const tr of this.trail) {
      ctx.globalAlpha = tr.a * 0.35;
      ctx.fillStyle = '#b5f23d';
      ctx.beginPath();
      ctx.arc(tr.x * s, Y(tr.y), PR * s * (0.5 + tr.a * 0.4), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ground at the start
    const gy = Y(-PR);
    if (gy < h) {
      ctx.fillStyle = '#3b2f6e';
      ctx.fillRect(-ox, gy, w, h - gy);
      ctx.fillStyle = 'rgba(181,242,61,0.5)';
      ctx.fillRect(-ox, gy, w, 2 * s);
    }

    if (!p.dead) this.player(p.x * s, Y(p.y + p.arc), s);
    ctx.restore();
    this.fx.draw(ctx);
  }

  saw(x, y, r, rot) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#d9dbe8';
    ctx.beginPath();
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * TAU;
      const a1 = a0 + TAU / teeth * 0.55;
      ctx.lineTo(Math.cos(a0) * r * 0.78, Math.sin(a0) * r * 0.78);
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8f93ad';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  player(x, y, s) {
    const { ctx } = this;
    const p = this.p;
    const face = p.hop ? (p.hop.x1 > p.hop.x0 ? 1 : -1) : (p.side ? -1 : 1);
    const sq = p.squash;
    const rw = PR * s * (1 + sq * 0.25);
    const rh = PR * s * (1 - sq * 0.2);
    ctx.save();
    ctx.translate(x, y);
    if (p.hop) ctx.rotate(face * 0.25 * Math.sin(Math.PI * clamp(p.hop.t / p.hop.dur, 0, 1)));
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    roundRectPath(ctx, -rw, -rh + 3 * s, rw * 2, rh * 2, 7 * s);
    ctx.fill();
    const bg = ctx.createLinearGradient(0, -rh, 0, rh);
    bg.addColorStop(0, '#d8ff7a');
    bg.addColorStop(1, '#7fc41c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    roundRectPath(ctx, -rw, -rh, rw * 2, rh * 2, 7 * s);
    ctx.fill();
    // eyes look where you're heading
    ctx.fillStyle = '#ffffff';
    for (const ex of [-4.5, 4.5]) {
      ctx.beginPath();
      ctx.ellipse((ex + face * 2.5) * s, -2.5 * s, 3.4 * s, 4 * s, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#16210a';
    for (const ex of [-4.5, 4.5]) {
      ctx.beginPath();
      ctx.arc((ex + face * 3.8) * s, -2 * s, 1.8 * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}
