// chime.js — Chime Drop
// A ball falls from the pipe. Place your wooden bars so it bounces through every bell in one drop, and the bells
// play a tune as it goes. Drag bars out of the tray, tap a bar to turn it, and tap Drop to try.
// Every level is built by dropping a ball over a hidden set of bars and hanging the bells along its path, so there
// is always a way through.
import { Game, TAU, clamp, seeded, roundRectPath } from './kit.js';

const BALL = 9;
const BAR_LEN = 82;
const BAR_HALF = 5;
const G = 900;
const STEP = 1 / 240;
const BELL_R = 15;
const TRAY_Y = 606;
const FIELD_TOP = 112;
const FIELD_BOT = 570;
const BARS = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4];
const BELLS = [2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6];
const LEVELS = BARS.length;
const NOTES = [72, 74, 76, 79, 81, 84, 86, 88];
const hzOf = (m) => 440 * Math.pow(2, (m - 69) / 12);

// one physics step for the ball against the bars and the side walls; returns the index of a bar it bounced off
function stepBall(b, bars, W) {
  b.vy += G * STEP;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  let hit = -1;
  const rr = BALL + BAR_HALF;
  for (let i = 0; i < bars.length; i++) {
    const s = bars[i];
    const hx = Math.cos(s.a) * BAR_LEN / 2;
    const hy = Math.sin(s.a) * BAR_LEN / 2;
    const ax = s.x - hx;
    const ay = s.y - hy;
    const dx = hx * 2;
    const dy = hy * 2;
    const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    let nx = b.x - cx;
    let ny = b.y - cy;
    const d = Math.hypot(nx, ny);
    if (d >= rr || d < 1e-6) continue;
    nx /= d;
    ny /= d;
    b.x = cx + nx * rr;
    b.y = cy + ny * rr;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      b.vx -= 1.8 * vn * nx;
      b.vy -= 1.8 * vn * ny;
      if (vn < -60) hit = i;
    }
  }
  if (b.x < BALL) {
    b.x = BALL;
    b.vx = Math.abs(b.vx) * 0.75;
  } else if (b.x > W - BALL) {
    b.x = W - BALL;
    b.vx = -Math.abs(b.vx) * 0.75;
  }
  return hit;
}

function simulate(level, bars, W, H) {
  const b = { x: level.sx, y: 84, vx: level.vx, vy: 0 };
  const path = [];
  const touched = new Set();
  let slow = 0;
  for (let k = 0; k < 8 / STEP; k++) {
    const hit = stepBall(b, bars, W);
    if (hit >= 0) touched.add(hit);
    if (k % 6 === 0) path.push({ x: b.x, y: b.y, k });
    if (b.y > H + 20) return { path, touched, out: true };
    slow = Math.hypot(b.vx, b.vy) < 12 ? slow + STEP : 0;
    if (slow > 0.6) break;
  }
  return { path, touched, out: false };
}

function segDist(px, py, s) {
  const hx = Math.cos(s.a) * BAR_LEN / 2;
  const hy = Math.sin(s.a) * BAR_LEN / 2;
  const ax = s.x - hx;
  const ay = s.y - hy;
  const t = clamp(((px - ax) * hx * 2 + (py - ay) * hy * 2) / (BAR_LEN * BAR_LEN), 0, 1);
  return Math.hypot(px - ax - t * hx * 2, py - ay - t * hy * 2);
}

function makeLevel(n, W, H) {
  const rnd = seeded(4021 + n * 131);
  const k = BARS[n];
  const m = BELLS[n];
  for (let tries = 0; tries < 900; tries++) {
    const level = { sx: 60 + rnd() * 240, vx: (rnd() - 0.5) * 120 };
    const bars = [];
    for (let j = 0; j < k; j++) {
      const s = { x: 46 + rnd() * 268, y: 160 + rnd() * 380, a: (rnd() - 0.5) * 1.9 };
      if (bars.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 90)) continue;
      bars.push(s);
    }
    if (bars.length < k) continue;
    const run = simulate(level, bars, W, H);
    if (!run.out || run.touched.size < k) continue;
    const bare = simulate(level, [], W, H);
    const pts = run.path.filter((p) => p.y > FIELD_TOP + 10 && p.y < FIELD_BOT && p.x > 26 && p.x < W - 26 && bars.every((s) => segDist(p.x, p.y, s) > 36));
    const bells = [];
    let offBare = 0;
    for (const p of pts) {
      if (bells.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 64)) continue;
      const far = bare.path.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 44);
      if (!far && offBare < Math.ceil(m / 2) && bells.length >= m - Math.ceil(m / 2)) continue;
      if (far) offBare++;
      bells.push({ x: p.x, y: p.y, k: p.k });
      if (bells.length === m) break;
    }
    if (bells.length < m || offBare < Math.ceil(m / 2)) continue;
    bells.sort((a, b) => a.k - b.k);
    level.bells = bells.map((q, i) => ({ x: q.x, y: q.y, note: NOTES[i % NOTES.length] }));
    level.solution = bars;
    return level;
  }
  return null;
}

export default class ChimeGame extends Game {
  constructor(env) {
    super(env, { id: 'chime', bg: '#0c1a24' });
    this.prog = this.load('progress', { stars: [] });
    this.levels = [];
    this.bars = [];
    this.bells = [];
    this.ball = null;
    this.trail = [];
  }

  init() {
    this.env.hud.set([['level', 'Level', 1], ['drops', 'Drops', 0], ['stars', 'Stars', this.totalStars()]]);
    this.dropBtn = { x: 262, y: TRAY_Y - 24, w: 86, h: 48, label: 'Drop', color: '#ffc94a', ink: '#2b1d00', on: () => this.drop() };
    this.buttons = [this.dropBtn];
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Music',
      title: 'Chime Drop',
      steps: [
        '<b>Drag</b> bars out of the tray. <b>Tap</b> a bar to turn it. Drag one back to the tray to take it away.',
        'Tap <b>Drop</b>. The ball has to ring <b>every bell</b> in one fall.',
        'Fewer drops, more stars. There is always a way!',
      ],
      total: LEVELS,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
    });
  }

  pauseNote() { return `Level ${this.level + 1}`; }

  reset() {
    if (!this.levels[this.level]) this.levels[this.level] = makeLevel(this.level, this.W, this.H);
    this.L = this.levels[this.level];
    const k = BARS[this.level];
    this.bars = Array.from({ length: k }, (_, i) => ({ x: 0, y: 0, a: 0, placed: false, slot: i, ring: 0 }));
    this.layoutTray();
    this.bells = this.L.bells.map((b) => ({ ...b, rung: false, swing: 0 }));
    this.drops = 0;
    this.ball = null;
    this.trail = [];
    this.grab = null;
    this.env.hud.update('level', this.level + 1);
    this.env.hud.update('drops', 0);
  }

  layoutTray() {
    for (const b of this.bars) {
      if (b.placed) continue;
      b.x = 52 + b.slot * 58;
      b.y = TRAY_Y;
      b.a = 0;
    }
  }

  barAt(p) {
    for (let i = this.bars.length - 1; i >= 0; i--) {
      const b = this.bars[i];
      if (!b.placed) {
        if (Math.abs(p.x - b.x) < 30 && Math.abs(p.y - b.y) < 24) return b;
      } else if (segDist(p.x, p.y, b) < 22) return b;
    }
    return null;
  }

  down(p) {
    if (this.state !== 'play' || this.ball) return;
    const b = this.barAt(p);
    if (!b) return;
    this.grab = { b, dx: b.x - p.x, dy: b.y - p.y, wasPlaced: b.placed };
  }

  move(p) {
    const g = this.grab;
    if (!g) return;
    if (!g.b.placed && p.y < TRAY_Y - 36) {
      g.b.placed = true;
      g.dx = 0;
      g.dy = 0;
    }
    g.b.x = clamp(p.x + g.dx, 20, this.W - 20);
    g.b.y = p.y + g.dy;
  }

  up(p, d) {
    const g = this.grab;
    this.grab = null;
    if (!g) return;
    const b = g.b;
    if (d.moved < 8 && g.wasPlaced) {
      b.a += Math.PI / 12;
      if (b.a > Math.PI / 2) b.a -= Math.PI;
      this.sfx.tick(false);
      return;
    }
    if (b.y > FIELD_BOT + 20) {
      b.placed = false;
      this.layoutTray();
      this.sfx.back();
    } else if (b.placed) {
      b.y = clamp(b.y, FIELD_TOP + 10, FIELD_BOT);
      this.sfx.place(0, false);
    }
  }

  drop() {
    if (this.state !== 'play' || this.ball) return;
    this.drops++;
    this.env.hud.update('drops', this.drops);
    for (const bell of this.bells) bell.rung = false;
    this.ball = { x: this.L.sx, y: 84, vx: this.L.vx, vy: 0, acc: 0, slow: 0, life: 0 };
    this.trail = [];
    this.sfx.plop(0);
  }

  update(dt) {
    for (const bell of this.bells) bell.swing = Math.max(0, bell.swing - dt * 1.5);
    for (const b of this.bars) b.ring = Math.max(0, b.ring - dt * 4);
    this.dropBtn.off = !!this.ball || this.state !== 'play';
    const ball = this.ball;
    if (!ball || this.state !== 'play') return;
    ball.acc += dt;
    const placed = this.bars.filter((b) => b.placed);
    while (ball.acc >= STEP) {
      ball.acc -= STEP;
      ball.life += STEP;
      const hit = stepBall(ball, placed, this.W);
      if (hit >= 0) {
        placed[hit].ring = 1;
        this.sfx.note(hzOf(48 + hit * 5), { inst: 'marimba', dur: 0.2, vol: 0.12 });
      }
      for (const bell of this.bells) {
        if (bell.rung || Math.hypot(ball.x - bell.x, ball.y - bell.y) > BELL_R + BALL) continue;
        bell.rung = true;
        bell.swing = 1;
        this.sfx.note(hzOf(bell.note), { inst: 'bell', dur: 0.8, vol: 0.18 });
        this.fx.burst(bell.x, bell.y, { count: 10, colors: ['#ffe58a', '#fff6c8'], speed: 140, life: 0.6, size: 3.5, gravity: 200 });
      }
      ball.slow = Math.hypot(ball.vx, ball.vy) < 12 ? ball.slow + STEP : 0;
      if (ball.y > this.H + 30 || ball.slow > 0.6 || ball.life > 9) {
        this.finishDrop();
        return;
      }
    }
    this.trail.push({ x: ball.x, y: ball.y });
    if (this.trail.length > 26) this.trail.shift();
  }

  finishDrop() {
    this.ball = null;
    if (this.bells.every((b) => b.rung)) return this.win();
    const n = this.bells.filter((b) => b.rung).length;
    this.env.toast(n ? `${n} of ${this.bells.length} bells. Try moving a bar` : 'Missed them all. Try again!');
    this.sfx.miss();
    if (this.drops === 5) this.env.toast('Hint: a faint bar shows one good spot');
    this.after(0.5, () => { for (const b of this.bells) b.rung = false; });
    return undefined;
  }

  win() {
    const stars = this.drops <= 2 ? 3 : this.drops <= 5 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS }, () => true);
    this.env.hud.update('stars', this.totalStars());
    this.env.haptic('success');
    this.bells.forEach((b, i) => this.sfx.note(hzOf(b.note), { inst: 'bell', dur: 0.7, vol: 0.12, delay: 0.3 + i * 0.16 }));
    this.state = 'over';
    this.after(0.4 + this.bells.length * 0.16, () => {
      this.sfx.win();
      const next = this.level + 1 < LEVELS;
      this.env.overlay.show({
        kicker: `Level ${this.level + 1} rung`,
        title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        text: `Every bell in ${this.drops} drop${this.drops === 1 ? '' : 's'}.`,
        buttons: [
          ...(next ? [{ label: 'Next level', primary: true, action: () => { this.level++; this.begin(); } }] : []),
          { label: 'Play again', primary: !next, action: () => this.begin() },
          { label: 'All levels', action: () => this.intro() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    });
  }

  draw(ctx) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#10263a', '#0f2030', '#0a1218']));
    // greenhouse panes
    ctx.strokeStyle = 'rgba(160,220,255,0.06)';
    ctx.lineWidth = 2;
    for (let x = -this.ex; x < this.W + this.ex; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, -this.ey);
      ctx.lineTo(x, this.H + this.ey);
      ctx.stroke();
    }
    if (!this.L) return;
    // the pipe
    const sx = this.L.sx;
    ctx.fillStyle = '#7c8a96';
    ctx.fillRect(sx - 14, -this.ey, 28, 70 + this.ey);
    ctx.fillStyle = '#a8b6c2';
    ctx.fillRect(sx - 18, 62, 36, 14);
    if (Math.abs(this.L.vx) > 20) this.text(this.L.vx > 0 ? '›' : '‹', sx + (this.L.vx > 0 ? 26 : -26), 70, { size: 20, color: 'rgba(255,255,255,0.4)' });
    // the hint bar after five drops
    if (this.drops >= 5 && this.state === 'play' && this.L.solution) {
      const s = this.L.solution[0];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.a);
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      roundRectPath(ctx, -BAR_LEN / 2, -BAR_HALF, BAR_LEN, BAR_HALF * 2, BAR_HALF);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    for (const bell of this.bells) this.drawBell(ctx, bell);
    // tray
    this.panel(10, TRAY_Y - 30, 244, 60, 18, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.12)');
    if (this.bars.every((b) => b.placed)) this.text('tray', 132, TRAY_Y, { size: 12, color: 'rgba(255,255,255,0.3)' });
    for (const b of this.bars) this.drawBar(ctx, b);
    // ball and trail
    this.trail.forEach((p, i) => this.circle(p.x, p.y, BALL * (i / this.trail.length) * 0.8, `rgba(200,230,255,${(i / this.trail.length) * 0.3})`));
    if (this.ball) {
      this.circle(this.ball.x, this.ball.y, BALL + 6, 'rgba(200,235,255,0.15)');
      const g = ctx.createRadialGradient(this.ball.x - 3, this.ball.y - 3, 1, this.ball.x, this.ball.y, BALL);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#8fb4d0');
      this.circle(this.ball.x, this.ball.y, BALL, g);
    }
  }

  drawBar(ctx, b) {
    const len = b.placed ? BAR_LEN : 46;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    roundRectPath(ctx, -len / 2 + 2, -BAR_HALF + 3, len, BAR_HALF * 2, BAR_HALF);
    ctx.fill();
    ctx.fillStyle = b.ring > 0 ? '#ffd9a0' : '#c98a4a';
    ctx.beginPath();
    roundRectPath(ctx, -len / 2, -BAR_HALF, len, BAR_HALF * 2, BAR_HALF);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-len / 2 + 5, -BAR_HALF + 1.5, len - 10, 2);
    ctx.restore();
  }

  drawBell(ctx, bell) {
    const sw = Math.sin(this.t * 14) * bell.swing * 0.4;
    ctx.save();
    ctx.translate(bell.x, bell.y - BELL_R);
    ctx.rotate(sw);
    if (bell.rung) this.circle(0, BELL_R, BELL_R + 10, 'rgba(255,229,138,0.2)');
    ctx.fillStyle = bell.rung ? '#ffe58a' : '#c9a24a';
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(-BELL_R * 0.8, 2, -BELL_R * 0.85, BELL_R * 1.3);
    ctx.lineTo(-BELL_R * 1.05, BELL_R * 1.65);
    ctx.lineTo(BELL_R * 1.05, BELL_R * 1.65);
    ctx.lineTo(BELL_R * 0.85, BELL_R * 1.3);
    ctx.quadraticCurveTo(BELL_R * 0.8, 2, 4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-BELL_R * 0.5, BELL_R * 0.4, 3, BELL_R * 0.8);
    this.circle(0, BELL_R * 1.75, 3.5, '#8a6a20');
    ctx.strokeStyle = '#8a6a20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -2, 4, Math.PI, TAU);
    ctx.stroke();
    ctx.restore();
  }
}
