// blocks.js — Block Fit
// Drag pieces from the tray onto the 8×8 board. A full row or column clears. Clear on back-to-back turns for a
// combo multiplier. The game ends when none of your pieces fit anywhere. An unfinished board is saved.
import { FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const N = 8;
const CELL = 40;
const BX = 20;
const BY = 112;
const TRAY_Y = 528;
const TRAY_X = [64, 180, 296];
const TRAY_CELL = 24;
const LIFT = 84;               // a dragged piece floats above the finger so it stays visible
const COLORS = [
  ['#ff5d73', '#ffa3b1'], ['#ff9f2e', '#ffd08a'], ['#f7d038', '#fff0a0'], ['#45d16a', '#aef2bd'],
  ['#2ec4f0', '#a6e8fb'], ['#5b7cff', '#b5c3ff'], ['#ae5cff', '#dcb8ff'], ['#ff6fd1', '#ffbdea'],
];

// base shapes as [row, col] cells; each is expanded into its rotations (and mirror images)
const BASE = [
  { cells: [[0, 0]], w: 1.5 },
  { cells: [[0, 0], [0, 1]], w: 3, rot: 2 },
  { cells: [[0, 0], [0, 1], [0, 2]], w: 3, rot: 2 },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], w: 2, rot: 2 },
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], w: 1.2, rot: 2 },
  { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], w: 3 },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], w: 0.8 },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], w: 1.2, rot: 2 },
  { cells: [[0, 0], [1, 0], [1, 1]], w: 3, rot: 4 },
  { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], w: 1.6, rot: 4, mirror: true },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], w: 1.4, rot: 4 },
  { cells: [[0, 1], [0, 2], [1, 0], [1, 1]], w: 1, rot: 2, mirror: true },
  { cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], w: 1, rot: 4 },
];

const norm = (cells) => {
  const r0 = Math.min(...cells.map((c) => c[0]));
  const c0 = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const SHAPES = (() => {
  const out = [];
  for (const b of BASE) {
    const seen = new Set();
    const variants = [];
    const add = (cells) => {
      const n = norm(cells);
      const key = JSON.stringify(n);
      if (!seen.has(key)) {
        seen.add(key);
        variants.push(n);
      }
    };
    for (const base of b.mirror ? [b.cells, b.cells.map(([r, c]) => [r, -c])] : [b.cells]) {
      let cells = base;
      for (let k = 0; k < (b.rot || 1); k++) {
        add(cells);
        cells = cells.map(([r, c]) => [c, -r]);
      }
    }
    for (const v of variants) out.push({ cells: v, w: b.w / variants.length });
  }
  return out;
})();
const TOTAL_W = SHAPES.reduce((a, s) => a + s.w, 0);

const fmt = (n) => Number(n).toLocaleString('en-US');

function randomPiece() {
  let r = Math.random() * TOTAL_W;
  let shape = SHAPES[SHAPES.length - 1];
  for (const s of SHAPES) {
    r -= s.w;
    if (r <= 0) {
      shape = s;
      break;
    }
  }
  return makePiece(shape.cells, (Math.random() * COLORS.length) | 0);
}

function makePiece(cells, color) {
  return {
    cells,
    color,
    rows: Math.max(...cells.map((c) => c[0])) + 1,
    cols: Math.max(...cells.map((c) => c[1])) + 1,
  };
}

export default class BlocksGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(600);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.t = 0;
    this.drag = null;
    this.fading = [];
    this.pops = [];
    this.state = 'intro';
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  /* ---------- lifecycle ---------- */
  start() {
    const { env } = this;
    const best = env.store.get('best.blocks', null);
    this.best = best ? best.score : 0;
    env.hud.set([['score', 'Score', 0], ['best', 'Best', fmt(this.best)], ['lines', 'Lines', 0]]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', () => { this.drag = null; });
    this.resize();
    const saved = env.store.get('blocks.save', null);
    if (saved && saved.grid && saved.score > 0) {
      this.restore(saved);
      env.overlay.show({
        kicker: 'Block Fit',
        title: 'Welcome back',
        text: `Your board is just how you left it, with ${fmt(this.score)} points.`,
        buttons: [
          { label: 'Keep playing', primary: true, action: () => { this.state = 'play'; } },
          { label: 'New game', action: () => this.newGame() },
        ],
      });
    } else {
      this.reset();
      env.overlay.show({
        kicker: 'Drag, drop, clear',
        title: 'Block Fit',
        steps: [
          'Drag a piece from the tray onto the board.',
          'Fill a whole <b>row or column</b> to clear it. Clearing several at once scores much more.',
          'Clear on back-to-back turns for a <b>combo</b> multiplier.',
          'The game ends when none of your pieces fit.',
        ],
        buttons: [{ label: 'Play', primary: true, action: () => { this.state = 'play'; } }],
      });
    }
    this.loop.start();
  }

  destroy() {
    this.saveGame();
    this.loop.stop();
    clearTimeout(this.overTimer);
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.drag = null;
    this.saveGame();
  }

  resume() {
    this.loop.start();
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const s = Math.min(w / W, h / H);
    this.view.s = s;
    this.view.ox = (w - W * s) / 2;
    this.view.oy = (h - H * s) / 2;
  }

  /* ---------- game flow ---------- */
  reset() {
    this.grid = Array.from({ length: N }, () => Array(N).fill(-1));
    this.score = 0;
    this.lines = 0;
    this.combo = 0;
    this.sinceClear = 0;
    this.fading = [];
    this.pops = [];
    this.fx.clear();
    this.refill();
    this.syncHud();
  }

  newGame() {
    this.env.store.remove('blocks.save');
    this.reset();
    this.state = 'play';
  }

  restore(d) {
    this.grid = d.grid.map((row) => row.slice());
    this.tray = d.tray.map((p) => (p ? makePiece(p.cells, p.color) : null));
    this.score = d.score;
    this.lines = d.lines;
    this.combo = d.combo;
    this.sinceClear = d.sinceClear;
    if (this.tray.every((p) => !p)) this.refill();
    this.syncHud();
  }

  saveGame() {
    if (this.state === 'over' || !this.grid || this.score <= 0) return;
    this.env.store.set('blocks.save', {
      grid: this.grid,
      tray: this.tray.map((p) => (p ? { cells: p.cells, color: p.color } : null)),
      score: this.score,
      lines: this.lines,
      combo: this.combo,
      sinceClear: this.sinceClear,
    });
  }

  refill() {
    // three random pieces, re-rolled a few times so at least one of them fits if anything can
    let tray;
    for (let tries = 0; tries < 30; tries++) {
      tray = [randomPiece(), randomPiece(), randomPiece()];
      if (tray.some((p) => this.fitsAnywhere(p))) break;
    }
    this.tray = tray;
    this.trayIn = 0;
  }

  fits(p, r0, c0) {
    for (const [r, c] of p.cells) {
      const rr = r0 + r;
      const cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= N || cc >= N || this.grid[rr][cc] >= 0) return false;
    }
    return true;
  }

  fitsAnywhere(p) {
    for (let r = 0; r <= N - p.rows; r++) for (let c = 0; c <= N - p.cols; c++) if (this.fits(p, r, c)) return true;
    return false;
  }

  // rows and columns that would be full with piece p placed at (r0, c0)
  linesWith(p, r0, c0) {
    const filled = (r, c) => this.grid[r][c] >= 0 || p.cells.some(([pr, pc]) => pr + r0 === r && pc + c0 === c);
    const rows = [];
    const cols = [];
    for (let i = 0; i < N; i++) {
      let fr = true;
      let fc = true;
      for (let j = 0; j < N; j++) {
        if (!filled(i, j)) fr = false;
        if (!filled(j, i)) fc = false;
      }
      if (fr) rows.push(i);
      if (fc) cols.push(i);
    }
    return { rows, cols };
  }

  place(k, r0, c0) {
    const { sfx, haptic } = this.env;
    const p = this.tray[k];
    const { rows, cols } = this.linesWith(p, r0, c0);
    for (const [r, c] of p.cells) {
      this.grid[r0 + r][c0 + c] = p.color;
      this.pops.push({ r: r0 + r, c: c0 + c, t: 0 });
    }
    this.tray[k] = null;
    let gained = p.cells.length;
    sfx.snap();
    haptic('light');

    const n = rows.length + cols.length;
    if (n) {
      this.combo++;
      this.sinceClear = 0;
      const pts = 10 * n * n * this.combo;
      gained += pts;
      this.lines += n;
      const cells = new Map();
      for (const r of rows) for (let c = 0; c < N; c++) cells.set(r * N + c, [r, c]);
      for (const c of cols) for (let r = 0; r < N; r++) cells.set(r * N + c, [r, c]);
      const cr = r0 + p.rows / 2;
      const cc = c0 + p.cols / 2;
      for (const [r, c] of cells.values()) {
        const color = this.grid[r][c];
        this.fading.push({ r, c, color, t: -Math.hypot(r - cr, c - cc) * 0.025 });
        this.grid[r][c] = -1;
      }
      const mx = BX + cc * CELL;
      const my = BY + cr * CELL;
      this.fx.text(`+${fmt(pts)}`, mx, my - 10, { color: '#ffffff', size: 22 + Math.min(n, 4) * 3, life: 0.9 });
      if (n >= 2) this.fx.text(['', '', 'Double!', 'Triple!', 'Amazing!'][Math.min(n, 4)] || 'Amazing!', W / 2, BY - 22, { color: '#ffe066', size: 26, life: 1.1, vy: -30 });
      if (this.combo >= 2) this.fx.text(`Combo ×${this.combo}`, W / 2, BY + 4 * CELL, { color: '#7cf0ff', size: 24, life: 1, vy: -40 });
      sfx.clear(n + this.combo - 1);
      haptic(n >= 2 ? 'success' : 'medium');
      this.shake.add(2 + n * 2);
      if (this.grid.every((row) => row.every((v) => v < 0))) {
        gained += 300;
        this.fx.text('Board clear! +300', W / 2, BY + 160, { color: '#ffe066', size: 26, life: 1.4, vy: -20 });
        sfx.win();
      }
    } else {
      this.sinceClear++;
      if (this.sinceClear >= 3) this.combo = 0;
    }
    this.score += gained;
    if (this.tray.every((x) => !x)) this.refill();
    this.syncHud();
    if (!this.tray.some((x) => x && this.fitsAnywhere(x))) this.gameOver();
    else this.saveGame();
  }

  gameOver() {
    const { store, sfx, overlay } = this.env;
    this.state = 'over';
    store.remove('blocks.save');
    const isBest = this.score > this.best;
    if (isBest) {
      this.best = this.score;
      store.set('best.blocks', { score: this.score, lines: this.lines });
    }
    this.overAt = this.t;
    this.overTimer = setTimeout(() => {
      if (this.state !== 'over') return;
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: 'No room left',
        title: isBest ? 'New high score!' : 'Out of moves',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Score', fmt(this.score)],
          ['Lines cleared', fmt(this.lines)],
          ['High score', fmt(this.best)],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => this.newGame() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 900);
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('best', fmt(Math.max(this.best, this.score)));
    hud.update('lines', fmt(this.lines));
  }

  /* ---------- input ---------- */
  toWorld(e) {
    const r = this.env.stage.getBoundingClientRect();
    const { s, ox, oy } = this.view;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.env.overlay.open || this.state !== 'play' || this.drag) return;
    const p = this.toWorld(e);
    if (p.y < TRAY_Y - 80) return;
    const k = p.x < 122 ? 0 : p.x < 238 ? 1 : 2;
    if (!this.tray[k]) return;
    this.drag = { k, id: e.pointerId, x: p.x, y: p.y, grow: 0 };
    this.env.sfx.tick();
    this.env.haptic('tick');
  }

  move(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const p = this.toWorld(e);
    d.x = p.x;
    d.y = p.y;
  }

  up(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    const snap = this.snap(d);
    if (snap) this.place(d.k, snap.r, snap.c);
  }

  // where the dragged piece would land, or null
  snap(d) {
    const p = this.tray[d.k];
    if (!p) return null;
    const { left, top } = this.dragBox(d, p);
    const r = Math.round((top - BY) / CELL);
    const c = Math.round((left - BX) / CELL);
    return this.fits(p, r, c) ? { r, c } : null;
  }

  dragBox(d, p) {
    const left = d.x - (p.cols * CELL) / 2;
    const top = d.y - LIFT - p.rows * CELL + 20;
    return { left, top };
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    for (const f of this.fading) f.t += dt;
    this.fading = this.fading.filter((f) => {
      if (f.t >= 0 && !f.burst) {
        f.burst = true;
        const [a, b] = COLORS[f.color];
        this.fx.burst(BX + f.c * CELL + CELL / 2, BY + f.r * CELL + CELL / 2, { count: 5, colors: [a, b, '#ffffff'], speed: 160, life: 0.6, size: 4, gravity: 420, shape: 'square' });
      }
      return f.t < 0.35;
    });
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 0.25);
    if (this.drag) this.drag.grow = Math.min(1, this.drag.grow + dt * 9);
    this.trayIn = Math.min(1, (this.trayIn ?? 1) + dt * 4);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#16163a');
    bg.addColorStop(1, '#0a0a22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    for (const [gx, gy, gr, rgb] of [[w * 0.15, h * 0.12, w * 0.7, '124,92,255'], [w * 0.9, h * 0.75, w * 0.8, '61,220,196']]) {
      const gl = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gl.addColorStop(0, `rgba(${rgb},0.16)`);
      gl.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = gl;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);

    // board: a raised tray with a lit rim
    const BS = N * CELL + 16;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, BX - 8, BY - 2, BS, BS, 16);
    ctx.fill();
    const bp = ctx.createLinearGradient(0, BY - 8, 0, BY - 8 + BS);
    bp.addColorStop(0, '#2a2a66');
    bp.addColorStop(1, '#1b1b46');
    ctx.fillStyle = bp;
    ctx.beginPath();
    roundRectPath(ctx, BX - 8, BY - 8, BS, BS, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const drag = this.drag;
    const piece = drag ? this.tray[drag.k] : null;
    const snap = drag ? this.snap(drag) : null;
    const lit = new Set();
    if (snap) {
      const { rows, cols } = this.linesWith(piece, snap.r, snap.c);
      for (const r of rows) for (let c = 0; c < N; c++) lit.add(r * N + c);
      for (const c of cols) for (let r = 0; r < N; r++) lit.add(r * N + c);
    }
    const over = this.state === 'over' ? Math.min(1, (this.t - this.overAt) / 0.6) : 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const x = BX + c * CELL;
        const y = BY + r * CELL;
        const v = this.grid[r][c];
        if (v < 0) {
          // an empty, slightly sunken slot
          ctx.fillStyle = '#15153a';
          ctx.beginPath();
          roundRectPath(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 7);
          ctx.fill();
          ctx.fillStyle = '#23235a';
          ctx.beginPath();
          roundRectPath(ctx, x + 2, y + 3.5, CELL - 4, CELL - 5.5, 7);
          ctx.fill();
          continue;
        }
        const pop = this.pops.find((p) => p.r === r && p.c === c);
        const sc = pop ? 1 + Math.sin((pop.t / 0.25) * Math.PI) * 0.12 : 1;
        this.block(x + CELL / 2, y + CELL / 2, CELL * sc, lit.has(r * N + c) ? piece.color : v, over);
      }
    }
    // landing preview
    if (snap) {
      for (const [r, c] of piece.cells) {
        const key = (snap.r + r) * N + snap.c + c;
        const x = BX + (snap.c + c) * CELL + CELL / 2;
        const y = BY + (snap.r + r) * CELL + CELL / 2;
        if (lit.has(key)) this.block(x, y, CELL, piece.color, 0);
        else {
          ctx.globalAlpha = 0.4;
          this.block(x, y, CELL, piece.color, 0);
          ctx.globalAlpha = 1;
        }
      }
    }
    // cells being cleared
    for (const f of this.fading) {
      const k = Math.max(0, f.t) / 0.35;
      ctx.globalAlpha = 1 - k;
      this.block(BX + f.c * CELL + CELL / 2, BY + f.r * CELL + CELL / 2, CELL * (1 - k * 0.6), f.color, 0);
    }
    ctx.globalAlpha = 1;

    if (this.combo >= 2 && this.state === 'play') this.tag(W / 2, BY - 26, `Combo ×${this.combo}`, '#0a0a22', '#7cf0ff');

    // tray
    const tg = ctx.createLinearGradient(0, TRAY_Y - 66, 0, TRAY_Y + 66);
    tg.addColorStop(0, 'rgba(255,255,255,0.08)');
    tg.addColorStop(1, 'rgba(255,255,255,0.03)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    roundRectPath(ctx, 10, TRAY_Y - 66, W - 20, 132, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const tin = this.trayIn ?? 1;
    this.tray.forEach((p, k) => {
      if (!p || (drag && drag.k === k)) return;
      const ok = this.fitsAnywhere(p);
      const off = (1 - tin) * 60 * (k + 1);
      const cs = Math.min(TRAY_CELL, 100 / Math.max(p.rows, p.cols));
      const x0 = TRAY_X[k] - (p.cols * cs) / 2 + off;
      const y0 = TRAY_Y - (p.rows * cs) / 2;
      ctx.globalAlpha = ok ? 1 : 0.3;
      for (const [r, c] of p.cells) this.block(x0 + c * cs + cs / 2, y0 + r * cs + cs / 2, cs, p.color, 0);
      ctx.globalAlpha = 1;
    });

    // dragged piece
    if (drag && piece) {
      const cs = TRAY_CELL + (CELL - TRAY_CELL) * drag.grow;
      const { left, top } = this.dragBox(drag, piece);
      const fx = TRAY_X[drag.k] + (left + (piece.cols * CELL) / 2 - TRAY_X[drag.k]) * drag.grow;
      const fy = TRAY_Y + (top + (piece.rows * CELL) / 2 - TRAY_Y) * drag.grow;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (const [r, c] of piece.cells) {
        ctx.beginPath();
        roundRectPath(ctx, fx - (piece.cols * cs) / 2 + c * cs + 4, fy - (piece.rows * cs) / 2 + r * cs + 8, cs - 4, cs - 4, 7);
        ctx.fill();
      }
      for (const [r, c] of piece.cells) this.block(fx - (piece.cols * cs) / 2 + c * cs + cs / 2, fy - (piece.rows * cs) / 2 + r * cs + cs / 2, cs, piece.color, 0);
    }
    this.fx.draw(ctx);
  }

  block(cx, cy, size, color, grey) {
    const { ctx } = this;
    const [base, hi] = COLORS[color];
    const s = size - 4;
    const x = cx - s / 2;
    const y = cy - s / 2;
    const rad = Math.max(3, s * 0.18);
    // a darker base peeks out at the bottom, so every block looks raised
    ctx.fillStyle = base;
    ctx.beginPath();
    roundRectPath(ctx, x, y, s, s, rad);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + s);
    g.addColorStop(0, hi);
    g.addColorStop(0.55, base);
    g.addColorStop(1, base);
    ctx.fillStyle = g;
    ctx.beginPath();
    roundRectPath(ctx, x, y, s, s - Math.max(2, s * 0.1), rad);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    roundRectPath(ctx, x + s * 0.16, y + s * 0.1, s * 0.4, s * 0.14, s * 0.07);
    ctx.fill();
    if (grey > 0) {
      ctx.fillStyle = `rgba(20,20,50,${grey * 0.6})`;
      ctx.beginPath();
      roundRectPath(ctx, x, y, s, s, rad);
      ctx.fill();
    }
  }

  tag(x, y, text, fg, bg) {
    const { ctx } = this;
    ctx.font = `900 13px ${FONT}`;
    const tw = ctx.measureText(text).width + 18;
    ctx.fillStyle = bg;
    ctx.beginPath();
    roundRectPath(ctx, x - tw / 2, y - 12, tw, 24, 12);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }
}

export { SHAPES };
