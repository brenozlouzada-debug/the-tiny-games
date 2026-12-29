// leap.js — Color Leap. A wall of fifteen coloured squares (five across, three high, in nine colours) rushes down
// the runway at you. The sign at the top says which colour to go to: slide left or right into its column, and jump
// so you're at its row when the wall arrives.
// One jump reaches the middle row, a second jump in the air (or holding Jump) reaches the top row.
// Hit the wrong colour and you're knocked off the runway! Drawn on the 2D canvas with our own perspective maths:
// every point is shrunk towards the vanishing point by how far away it is.
import { Game, TAU, clamp, rand, pick, shuffle, roundRectPath } from './kit.js';

const COLS = 5, ROWS = 3; // the wall: five columns across, three rows up
const MID = (COLS - 1) / 2; // the middle column, where you start
const COLW = 1.2; // a column's width, in metres
const ROW = 1.2; // a row's height
const WALLW = COLS * COLW; // the wall's width
const HALF = WALLW / 2 + 0.25; // half the runway's width: a little wider than the wall
const CAMY = 2.3, CAMZ = -4.1, FOC = 258, HOR = 236; // the camera: height, how far behind you, lens, horizon
const ZFAR = 42; // where a new wall appears
const G = 20 * ROW; // gravity
const V1 = Math.sqrt(2 * G * 1.0 * ROW); // one jump: feet reach the middle row's height
const TIERS = ['GROUND', 'MID', 'TOP'];
const COLORS = [
  { name: 'RED', c: '#ff3b3b', d: '#a8141c', shape: 'circle' },
  { name: 'BLUE', c: '#2f7bff', d: '#123f9e', shape: 'square' },
  { name: 'GREEN', c: '#2fc14a', d: '#137a28', shape: 'triangle' },
  { name: 'YELLOW', c: '#ffd21f', d: '#a37f00', shape: 'star' },
  { name: 'PURPLE', c: '#9b4dff', d: '#5418ad', shape: 'diamond' },
  { name: 'ORANGE', c: '#ff8a1a', d: '#a84d00', shape: 'plus' },
  { name: 'PINK', c: '#ff5fb8', d: '#b0186f', shape: 'heart' },
  { name: 'CYAN', c: '#22d3ee', d: '#0a7f99', shape: 'hexagon' },
  { name: 'BROWN', c: '#8f5a36', d: '#4a2812', shape: 'moon' },
];

// how high your middle is → which row of the wall you'd go through
const tierOf = (y) => clamp(Math.floor((y + 0.42 * ROW) / ROW), 0, ROWS - 1);

export default class LeapGame extends Game {
  constructor(env) {
    super(env, { id: 'leap', bg: '#1a1240' });
    this.score = 0;
    this.wall = null;
    this.slide = 0;
    this.pops = [];
    this.flash = 0;
    this.gap = 0.9;
    this.camX = 0;
    this.p = { x: 0, col: MID, y: 0, vy: 0, air: false, jumps: 0, held: false, holdT: 0, run: 0, hit: false };
  }

  init() {
    this.env.hud.set([['score', 'Score', '0'], ['best', 'Best', String((this.best() || {}).score || 0)]]);
    const mk = (label, on, paint) => ({ x: 0, y: 0, w: 96, h: 76, r: 22, label: '', color: 'rgba(255,255,255,0.16)', on, paint, quiet: true });
    this.bLeft = mk('', () => this.shift(-1), (ctx) => this.paintArrow(ctx, -1));
    this.bRight = mk('', () => this.shift(1), (ctx) => this.paintArrow(ctx, 1));
    this.bJump = mk('', () => this.press(), (ctx) => this.paintJump(ctx));
    this.bJump.color = 'rgba(255,214,90,0.3)';
    this.buttons = [this.bLeft, this.bJump, this.bRight];
    this.jumpPtr = null;
    this.on(this.env.stage, 'pointerdown', (e) => {
      if (this.env.overlay.open) return;
      const p = this.toWorld(e), b = this.bJump;
      if (!b.hidden && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) this.jumpPtr = e.pointerId;
    });
    const up = (e) => {
      if (e.pointerId !== this.jumpPtr) return;
      this.jumpPtr = null;
      this.release();
    };
    this.on(window, 'pointerup', up);
    this.on(window, 'pointercancel', up);
    this.on(window, 'keydown', (e) => {
      if (this.env.overlay.open) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    this.on(window, 'keyup', (e) => {
      if (['Space', 'KeyW', 'ArrowUp'].includes(e.code)) this.release();
    });
    this.resized();
    this.stars = Array.from({ length: 40 }, () => ({ x: rand(-30, 390), y: rand(-60, HOR - 30), r: rand(0.6, 1.6), tw: rand(0, TAU) }));
    this.hills = Array.from({ length: 9 }, (_, i) => ({ x: -80 + i * 64 + rand(-14, 14), h: rand(18, 46), w: rand(70, 120) }));
  }

  intro() {
    this.showIntro({
      kicker: 'Color Leap',
      title: 'Go to the colour!',
      text: 'A wall of colour squares rushes at you. The sign at the top says which colour to go through.',
      steps: [
        'Move left and right into the right column.',
        'Jump once for the middle row. Jump again in the air, or hold Jump, for the top row.',
        'Watch the white outline: it shows the square you’ll hit.',
        'Hit the wrong colour and you’re knocked off!',
        'Keyboard: A and D or the arrows to move, Space, W or Up to jump.',
      ],
    });
  }

  pauseNote() { return `Score ${this.score}`; }

  resized() {
    if (!this.bLeft) return;
    const bottom = this.H + this.ey - 14, h = 76;
    this.bLeft.x = 16 - Math.min(this.ex, 10);
    this.bRight.x = this.W - 16 - 96 + Math.min(this.ex, 10);
    this.bJump.x = this.W / 2 - 60;
    this.bJump.w = 120;
    for (const b of this.buttons) {
      b.y = bottom - h;
      b.h = h;
    }
  }

  /* ---------- a run ---------- */
  reset() {
    this.score = 0;
    Object.assign(this.p, { x: 0, col: MID, y: 0, vy: 0, z: 0, vx: 0, vz: 0, spin: 0, air: false, jumps: 0, held: false, holdT: 0, run: 0, hit: false });
    this.wall = null;
    this.gap = 0.9;
    this.camX = 0;
    this.flash = 0;
    this.slide = 0;
    this.pops = [];
    this.env.hud.update('score', 0);
    this.env.hud.update('best', (this.best() || {}).score || 0);
  }

  // how long a wall takes to reach you: slower at first, faster as the score climbs
  travel() { return Math.max(1.55, 4.3 - this.score * 0.085); }

  spawn() {
    const target = (Math.random() * COLORS.length) | 0;
    const others = COLORS.map((_, i) => i).filter((i) => i !== target);
    const nMatch = this.score < 4 ? 4 : this.score < 10 ? 3 : this.score < 18 ? 2 : 1;
    const cells = shuffle([...Array(COLS * ROWS).keys()]);
    const grid = [];
    for (let i = 0; i < COLS * ROWS; i++) grid.push(pick(others));
    for (let k = 0; k < nMatch; k++) grid[cells[k]] = target;
    // grid[row * COLS + col], row 0 at the bottom
    this.wall = { z: ZFAR, speed: (ZFAR) / this.travel(), target, grid, passed: false, open: -1, alpha: 1 };
    this.sfx.whoosh();
  }

  key(e) {
    if (this.state !== 'play') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.shift(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.shift(1);
    else if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') this.press();
  }

  shift(d) {
    const p = this.p;
    if (this.state !== 'play' || p.hit) return;
    const c = clamp(p.col + d, 0, COLS - 1);
    if (c === p.col) return;
    p.col = c;
    this.sfx.tap(c);
    this.env.haptic('tick');
  }

  press() {
    const p = this.p;
    if (this.state !== 'play' || p.hit) return;
    p.held = true;
    p.holdT = 0;
    if (!p.air) {
      p.vy = V1;
      p.air = true;
      p.jumps = 1;
      this.sfx.hop();
      this.env.haptic('light');
    } else if (p.jumps === 1) this.boost();
  }

  release() { this.p.held = false; }

  // the second jump: exactly enough to bring your feet up to the top row's height, wherever you are in the first
  boost() {
    const p = this.p;
    p.vy = Math.sqrt(2 * G * Math.max(0.25 * ROW, 2.0 * ROW - p.y));
    p.jumps = 2;
    this.sfx.boing(2);
    this.env.haptic('light');
  }

  update(dt) {
    dt = Math.min(dt, 1 / 30);
    const p = this.p, play = this.state === 'play';
    for (const b of this.buttons) b.hidden = !play;
    this.flash = Math.max(0, this.flash - dt);
    for (const q of this.pops) q.t += dt;
    this.pops = this.pops.filter((q) => q.t < 1);
    if (this.state === 'intro') {
      p.run += dt * 6;
      return;
    }
    // moving and jumping
    if (!p.hit) {
      p.x += ((p.col - MID) * COLW - p.x) * Math.min(1, dt * 16);
      if (p.air) {
        if (p.held && p.jumps === 1) {
          p.holdT += dt;
          if (p.holdT > 0.24 && p.vy > 0) this.boost();
        }
        p.vy -= G * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) {
          p.y = 0;
          p.vy = 0;
          p.air = false;
          p.jumps = 0;
          this.sfx.land();
        }
      }
      p.run += dt * (play ? 9 : 4);
    } else if (p.y > -14) {
      // knocked off: flying back and over the edge
      p.vy -= G * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;
      p.spin += dt * 7 * Math.sign(p.vx || 1);
      if (p.y < 0 && Math.abs(p.x) < HALF + 0.3 && p.vy < 0 && p.y > -0.4) {
        p.y = 0;
        p.vy = Math.abs(p.vy) * 0.35;
      }
    }
    // the wall is wider than a phone screen, so the camera slides along with you a little to keep you in view
    const vis = (this.W / 2 + this.ex) / (FOC / -CAMZ), reach = Math.max(0, WALLW / 2 + 0.6 - vis);
    if (!p.hit) this.camX += ((p.x / (MID * COLW)) * reach - this.camX) * Math.min(1, dt * 5);
    // the wall
    if (!this.wall) {
      if (!play) return;
      this.gap -= dt;
      if (this.gap <= 0) this.spawn();
      return;
    }
    const w = this.wall, z0 = w.z;
    // after a crash the wall stops where it hit you and fades away
    if (p.hit) {
      w.alpha = Math.max(0, w.alpha - dt * 1.4);
      return;
    }
    w.z -= w.speed * dt;
    if (play) this.slide = (this.slide + w.speed * dt) % 2;
    if (play && !w.passed && z0 > 0 && w.z <= 0) this.arrive(w);
    if (w.passed) {
      w.alpha = clamp(1 + w.z / 1.4, 0, 1);
      if (w.z < CAMZ + 0.6) {
        this.wall = null;
        this.gap = 0.25;
      }
    }
  }

  // the wall reaches you: through the right colour, or knocked off
  arrive(w) {
    const p = this.p;
    const col = clamp(Math.round(p.x / COLW + MID), 0, COLS - 1), row = tierOf(p.y);
    w.passed = true;
    if (w.grid[row * COLS + col] === w.target) {
      w.open = row * COLS + col;
      this.score++;
      this.env.hud.update('score', this.score, true);
      this.sfx.good(this.score);
      this.env.haptic('success');
      this.pops.push({ t: 0, text: '+1', x: this.proj(p.x, p.y + 1.3, 0)[0] });
      const r = this.cellRect(w, col, row, 0.05);
      if (r) this.fx.burst(r.x + r.w / 2, r.y + r.h / 2, { count: 26, colors: [COLORS[w.target].c, '#ffffff'], speed: 260, life: 0.7, size: 5 });
      if (this.score % 5 === 0) {
        this.sfx.speedup();
        this.env.toast('Faster!');
      }
    } else {
      p.hit = true;
      p.vx = (Math.abs(p.x) < 0.3 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(p.x)) * 4;
      p.vz = -1.2;
      p.vy = 6.5;
      this.flash = 0.35;
      this.shake.add(9);
      this.sfx.crash();
      this.env.haptic('medium');
      const prev = (this.best() || {}).score || 0;
      const isBest = this.saveBest({ score: this.score }, (o, n) => n.score > o.score);
      if (isBest) this.env.hud.update('best', this.score, true);
      this.gameOver({
        kicker: `It was ${COLORS[w.grid[row * COLS + col]].name.toLowerCase()}, not ${COLORS[w.target].name.toLowerCase()}`,
        title: 'Knocked off!',
        badge: isBest && this.score > 0 && prev > 0 ? 'New best!' : '',
        stats: [['Walls passed', this.score], ['Best', Math.max(prev, this.score)]],
      }, 1.3);
    }
  }

  /* ---------- the perspective maths ---------- */
  // a point in the world (x across, y up, z away from you) on the screen, and how many pixels a metre is there
  proj(x, y, z) {
    const k = FOC / (z - CAMZ);
    return [this.W / 2 + (x - this.camX) * k, HOR - (y - CAMY) * k, k];
  }

  // where you'd be when the wall gets here, if you don't press anything else
  predict() {
    const p = this.p, w = this.wall;
    if (!w || w.passed) return null;
    const t = w.z / w.speed;
    let y = p.y;
    if (p.air) {
      y = p.y + p.vy * t - 0.5 * G * t * t;
      if (y < 0) y = 0;
    }
    return { col: clamp(p.col, 0, COLS - 1), row: tierOf(y) };
  }

  cellRect(w, col, row, inset = 0.06) {
    if (w.z <= CAMZ + 0.3) return null;
    const x0 = (col - COLS / 2) * COLW + inset, x1 = (col + 1 - COLS / 2) * COLW - inset;
    const y0 = row * ROW + inset, y1 = (row + 1) * ROW - inset;
    const a = this.proj(x0, y1, w.z), b = this.proj(x1, y0, w.z);
    return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] };
  }

  /* ---------- drawing ---------- */
  draw(ctx) {
    this.drawSky(ctx);
    const p = this.p, w = this.wall;
    if (p.hit && p.y < 0) this.drawPlayer(ctx);
    this.drawRunway(ctx);
    if (w && w.z > 0) this.drawWall(ctx, w);
    if (!(p.hit && p.y < 0)) this.drawPlayer(ctx);
    if (w && w.z <= 0) this.drawWall(ctx, w);
    if (this.state !== 'intro') {
      this.drawMeter(ctx);
      this.drawBanner(ctx);
    }
    for (const q of this.pops) {
      this.text(q.text, q.x, HOR + 30 - q.t * 60, { size: 30, color: '#ffffff', stroke: 'rgba(20,10,50,0.7)', lw: 6, alpha: 1 - q.t });
    }
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash / 0.35 * 0.5;
      this.fillScreen('#ff3355');
      ctx.globalAlpha = 1;
    }
  }

  drawSky(ctx) {
    const top = -this.ey - 2, L = -this.ex - 2, R = this.W + this.ex + 2;
    ctx.fillStyle = this.vgrad(top, HOR, ['#140c3a', '#3a1f7a', '#a8448f', '#ff9a6a']);
    ctx.fillRect(L, top, R - L, HOR - top + 1);
    // stars
    for (const s of this.stars) {
      if (s.y > HOR - 70) continue;
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(this.t * 2 + s.tw);
      this.circle(s.x, s.y, s.r, '#ffffff');
    }
    ctx.globalAlpha = 1;
    // the sun sitting on the horizon, right at the vanishing point
    const sg = ctx.createRadialGradient(this.W / 2, HOR, 4, this.W / 2, HOR, 120);
    sg.addColorStop(0, 'rgba(255,236,170,0.95)');
    sg.addColorStop(0.25, 'rgba(255,190,120,0.55)');
    sg.addColorStop(1, 'rgba(255,140,120,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(this.W / 2 - 130, HOR - 130, 260, 130);
    ctx.save();
    ctx.beginPath();
    ctx.rect(L, top, R - L, HOR - top);
    ctx.clip();
    this.circle(this.W / 2, HOR, 34, '#ffd889');
    ctx.fillStyle = 'rgba(255,120,110,0.55)';
    for (let i = 0; i < 4; i++) ctx.fillRect(this.W / 2 - 40, HOR - 8 - i * 8, 80, 2 + i * 0.4);
    ctx.restore();
    // far hills
    ctx.fillStyle = '#4a2468';
    ctx.beginPath();
    ctx.moveTo(L, HOR);
    for (const h of this.hills) {
      ctx.lineTo(h.x - h.w / 2, HOR);
      ctx.quadraticCurveTo(h.x, HOR - h.h * 2, h.x + h.w / 2, HOR);
    }
    ctx.lineTo(R, HOR);
    ctx.closePath();
    ctx.fill();
    // below the runway: a sea of cloud far down
    const bottom = this.H + this.ey + 2;
    ctx.fillStyle = this.vgrad(HOR, bottom, ['#6a3a8a', '#2a1550', '#120a2a']);
    ctx.fillRect(L, HOR, R - L, bottom - HOR);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 6; i++) {
      const y = HOR + 16 + i * i * 9;
      ctx.fillRect(L, y, R - L, 2 + i);
    }
  }

  drawRunway(ctx) {
    const zn = CAMZ + 0.45, zf = 60;
    const a = this.proj(-HALF, 0, zn), b = this.proj(HALF, 0, zn), c = this.proj(HALF, 0, zf), d = this.proj(-HALF, 0, zf);
    // the slab's thickness under the edges
    const t = 0.35;
    const a2 = this.proj(-HALF, -t, zn), b2 = this.proj(HALF, -t, zn), c2 = this.proj(HALF, -t, zf), d2 = this.proj(-HALF, -t, zf);
    ctx.fillStyle = '#2b1d55';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(d2[0], d2[1]); ctx.lineTo(a2[0], a2[1]);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(b2[0], b2[1]);
    ctx.closePath();
    ctx.fill();
    // the top
    const g = ctx.createLinearGradient(0, HOR, 0, a[1]);
    g.addColorStop(0, '#5a4a9a');
    g.addColorStop(1, '#2e2560');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
    ctx.closePath();
    ctx.fill();
    // stripes across the runway rushing towards you, so you feel the speed
    const s = this.slide;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let k = 0; k < 30; k++) {
      const z = 60 - k * 2 + s;
      if (z < zn + 0.2 || z > 60) continue;
      const z1 = Math.max(zn, z - 1);
      const p0 = this.proj(-HALF, 0, z), p1 = this.proj(HALF, 0, z), p2 = this.proj(HALF, 0, z1), p3 = this.proj(-HALF, 0, z1);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();
      ctx.fill();
    }
    // lane lines and glowing edges
    ctx.lineCap = 'round';
    for (let c = 1; c < COLS; c++) {
      const x = (c - COLS / 2) * COLW;
      for (let k = 0; k < 30; k++) {
        const z = 60 - k * 2 + s;
        if (z < zn || z > 60) continue;
        const q0 = this.proj(x, 0, z), q1 = this.proj(x, 0, Math.max(zn, z - 0.9));
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = Math.max(1, q1[2] * 0.05);
        ctx.beginPath();
        ctx.moveTo(q0[0], q0[1]);
        ctx.lineTo(q1[0], q1[1]);
        ctx.stroke();
      }
    }
    for (const side of [-1, 1]) {
      const n = this.proj(side * HALF, 0, zn), f = this.proj(side * HALF, 0, zf);
      ctx.strokeStyle = 'rgba(120,230,255,0.35)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(n[0], n[1]);
      ctx.lineTo(f[0], f[1]);
      ctx.stroke();
      ctx.strokeStyle = '#9af0ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  drawWall(ctx, w) {
    if (w.z <= CAMZ + 0.4 || w.alpha <= 0) return;
    ctx.globalAlpha = w.alpha;
    // its shadow on the runway
    const s0 = this.proj(-HALF, 0, w.z - 0.05), s1 = this.proj(HALF, 0, w.z + 0.5);
    ctx.fillStyle = 'rgba(10,5,30,0.35)';
    ctx.fillRect(s0[0], s1[1], s1[0] - s0[0], s0[1] - s1[1]);
    // the frame
    const fr = 0.12, a = this.proj(-WALLW / 2 - fr, ROWS * ROW + fr, w.z), b = this.proj(WALLW / 2 + fr, 0, w.z);
    const k = a[2];
    ctx.fillStyle = '#1c1430';
    ctx.beginPath();
    roundRectPath(ctx, a[0], a[1], b[0] - a[0], b[1] - a[1], Math.max(2, k * 0.08));
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = Math.max(1, k * 0.025);
    ctx.stroke();
    // the fifteen squares
    const pr = this.predict();
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const i = row * COLS + col, r = this.cellRect(w, col, row);
        if (!r) continue;
        if (i === w.open) {
          // the square you went through has burst open
          ctx.strokeStyle = COLORS[w.target].c;
          ctx.lineWidth = Math.max(1.5, k * 0.04);
          ctx.strokeRect(r.x, r.y, r.w, r.h);
          continue;
        }
        const C = COLORS[w.grid[i]];
        const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
        g.addColorStop(0, C.c);
        g.addColorStop(1, C.d);
        ctx.fillStyle = g;
        ctx.beginPath();
        roundRectPath(ctx, r.x, r.y, r.w, r.h, Math.max(1, k * 0.06));
        ctx.fill();
        // a shine along the top
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(r.x + r.w * 0.08, r.y + r.h * 0.07, r.w * 0.84, r.h * 0.1);
        // each colour has its own shape too, so it's easy to tell them apart
        if (r.w > 14) this.shape(ctx, C.shape, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.2, 'rgba(255,255,255,0.8)');
      }
    }
    // the square you'll hit if you don't press anything else
    if (pr && !this.p.hit) {
      const r = this.cellRect(w, pr.col, pr.row, 0.02);
      if (r) {
        const ok = w.grid[pr.row * COLS + pr.col] === w.target;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, k * 0.06) * (0.85 + 0.15 * Math.sin(this.t * 12));
        ctx.setLineDash(ok ? [] : [Math.max(3, k * 0.12), Math.max(3, k * 0.08)]);
        ctx.beginPath();
        roundRectPath(ctx, r.x, r.y, r.w, r.h, Math.max(1, k * 0.06));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
  }

  shape(ctx, kind, x, y, s, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (kind === 'circle') ctx.arc(x, y, s, 0, TAU);
    else if (kind === 'square') ctx.rect(x - s * 0.85, y - s * 0.85, s * 1.7, s * 1.7);
    else if (kind === 'triangle') {
      ctx.moveTo(x, y - s * 1.05);
      ctx.lineTo(x + s, y + s * 0.75);
      ctx.lineTo(x - s, y + s * 0.75);
    } else if (kind === 'diamond') {
      ctx.moveTo(x, y - s * 1.15);
      ctx.lineTo(x + s * 0.85, y);
      ctx.lineTo(x, y + s * 1.15);
      ctx.lineTo(x - s * 0.85, y);
    } else if (kind === 'plus') {
      const t = s * 0.38;
      ctx.rect(x - s, y - t, s * 2, t * 2);
      ctx.rect(x - t, y - s, t * 2, s * 2);
    } else if (kind === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.48 : s * 1.12;
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
    } else if (kind === 'heart') {
      ctx.moveTo(x, y + s * 0.95);
      ctx.bezierCurveTo(x - s * 1.45, y - s * 0.05, x - s * 0.75, y - s * 1.25, x, y - s * 0.42);
      ctx.bezierCurveTo(x + s * 0.75, y - s * 1.25, x + s * 1.45, y - s * 0.05, x, y + s * 0.95);
    } else if (kind === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.lineTo(x + Math.cos(a) * s * 1.05, y + Math.sin(a) * s * 1.05);
      }
    } else if (kind === 'moon') {
      // a crescent: a circle with a second circle bitten out of its right side
      const r = s * 1.05, cx = x - r * 0.2, d = r * 0.8;
      const a = Math.acos(d / 2 / r), b = Math.PI - a;
      ctx.arc(cx, y, r, a, TAU - a);
      ctx.arc(cx + d, y, r, TAU - b, b, true);
    }
    ctx.closePath();
    ctx.fill();
  }

  // the runner, seen from behind: a round little body with a headband, swinging arms and running feet
  drawPlayer(ctx) {
    const p = this.p;
    const z = p.hit ? p.z : 0;
    const f = this.proj(p.x, Math.max(p.y, p.hit ? -99 : 0), z), sh = this.proj(p.x, 0, z), k = f[2];
    // the shadow under you: smaller and fainter the higher you go
    if (!p.hit || (p.y > -0.2 && Math.abs(p.x) < HALF)) {
      const hgt = Math.max(0, p.y), a = clamp(1 - hgt / (2.6 * ROW), 0.15, 1);
      ctx.fillStyle = `rgba(10,5,30,${0.45 * a})`;
      ctx.beginPath();
      ctx.ellipse(sh[0], sh[1], k * 0.36 * a + k * 0.06, k * 0.09 * a + k * 0.02, 0, 0, TAU);
      ctx.fill();
    }
    const u = k / 75; // drawn at 75 pixels a metre, then scaled
    ctx.save();
    ctx.translate(f[0], f[1]);
    ctx.scale(u, u);
    if (p.hit) ctx.rotate(p.spin);
    const run = p.air || p.hit ? 0 : Math.sin(p.run), bob = p.air ? 0 : Math.abs(run) * 3;
    // feet
    ctx.fillStyle = '#16323a';
    for (const side of [-1, 1]) {
      const lift = p.air ? 4 : Math.max(0, run * side) * 9;
      ctx.beginPath();
      ctx.ellipse(side * 10, -5 - lift, 8, 6, 0, 0, TAU);
      ctx.fill();
    }
    ctx.translate(0, -bob);
    // arms
    ctx.strokeStyle = '#1fb3a0';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const up = p.air ? -22 : run * side * 9;
      ctx.beginPath();
      ctx.moveTo(side * 20, -38);
      ctx.lineTo(side * 31, -30 + up);
      ctx.stroke();
    }
    // body
    const g = ctx.createRadialGradient(-8, -50, 4, 0, -36, 34);
    g.addColorStop(0, '#5ff0d8');
    g.addColorStop(1, '#14907f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -36, 24, 29, 0, 0, TAU);
    ctx.fill();
    // headband and its tails flapping in the wind
    ctx.fillStyle = '#ff4d6a';
    ctx.beginPath();
    ctx.ellipse(0, -50, 23.6, 6, 0, 0, TAU);
    ctx.fill();
    const flap = Math.sin(this.t * 18) * 4;
    ctx.beginPath();
    ctx.moveTo(4, -50);
    ctx.quadraticCurveTo(14, -40 + flap, 26, -44 + flap * 1.5);
    ctx.lineTo(24, -38 + flap * 1.5);
    ctx.quadraticCurveTo(12, -36 + flap, 2, -46);
    ctx.closePath();
    ctx.fill();
    // a patch on the back
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, -26, 11, 12, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // which row you'll hit, beside the wall at your height
  drawMeter(ctx) {
    const pr = this.predict(), cur = tierOf(this.p.y);
    // just past the wall's right edge when the screen is wide enough, otherwise at the screen's edge
    const x = Math.min(this.W + this.ex - 45, this.W / 2 + (WALLW / 2 + 0.45 - this.camX) * (FOC / -CAMZ));
    for (let row = 0; row < ROWS; row++) {
      const a = this.proj(0, (row + 1) * ROW, 0), b = this.proj(0, row * ROW, 0);
      const y = (a[1] + b[1]) / 2, on = pr ? pr.row === row : cur === row;
      this.panel(x, y - 13, 42, 26, 9, on ? '#ffffff' : 'rgba(255,255,255,0.14)', on ? null : 'rgba(255,255,255,0.3)');
      this.text(TIERS[row], x + 21, y + 1, { size: row === 0 ? 9.5 : 11, color: on ? '#2a1a5a' : 'rgba(255,255,255,0.75)' });
    }
    this.text(pr ? 'You’ll hit' : 'Height', x + 21, this.proj(0, ROWS * ROW, 0)[1] - 14, { size: 10, color: 'rgba(255,255,255,0.8)', weight: 800 });
  }

  drawBanner(ctx) {
    const w = this.wall;
    if (!w || w.passed) return;
    const C = COLORS[w.target], top = -this.ey + 10, bw = 276, x = this.W / 2 - bw / 2;
    const pop = clamp((ZFAR - w.z) / 3, 0, 1);
    ctx.save();
    ctx.translate(this.W / 2, top + 30);
    ctx.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
    ctx.translate(-this.W / 2, -(top + 30));
    this.panel(x, top, bw, 60, 18, 'rgba(18,10,46,0.88)', C.c);
    this.text('GO TO:', x + 18, top + 30, { size: 17, color: '#ffffff', align: 'left' });
    this.text(C.name, x + 96, top + 31, { size: 25, color: C.c, stroke: 'rgba(0,0,0,0.35)', lw: 3, align: 'left' });
    const sx = x + bw - 34, sy = top + 30;
    this.panel(sx - 20, sy - 20, 40, 40, 10, C.c, '#ffffff');
    this.shape(ctx, C.shape, sx, sy, 9, 'rgba(255,255,255,0.9)');
    ctx.restore();
  }

  paintArrow(ctx, d) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(d * 16, 0);
    ctx.lineTo(-d * 8, -18);
    ctx.lineTo(-d * 8, 18);
    ctx.closePath();
    ctx.fill();
  }

  paintJump(ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(16, -6);
    ctx.lineTo(6, -6);
    ctx.lineTo(6, 6);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-16, -6);
    ctx.closePath();
    ctx.fill();
    this.text('Jump', 0, 22, { size: 13, color: '#fff' });
  }
}
