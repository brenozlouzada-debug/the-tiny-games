// robo.js — Robo Route
// Write a little program, then press Run and watch the robot follow it. Pick up every gear, then reach the flag.
// Forward, turn left, turn right, and later a jump that hops over gaps. Fewer commands earn more stars.
// Each level's best possible program length is worked out by searching every route, so the star target is fair.
import { Game, roundRectPath, easeOutCubic } from './kit.js';

// o = gap, . = floor, G = gear, F = flag, ># = start facing right / down / left / up (> v < ^)
const LEVELS = [
  ['>..F'],
  ['>..o', 'oo.o', 'oo.F'],
  ['>.G.', 'ooo.', 'F...'],
  ['..G..', '.ooo.', '>ooo.', 'ooooF'],
  ['>.G.', '.oo.', 'F..G'],
  ['>.o.F'],
  ['>.o.o.', 'ooooo.', 'F.o.G.'],
  ['G.o.G', '.ooo.', '^ooo.', '.ooo.', 'F.o..'],
  ['...o..', '.oG.o.', '>o..oF', '.oo.o.', '...o..'],
  ['G.o.o.G', 'ooooooo', '>.o.o.F'],
  ['F..o..G', 'oooooo.', 'G.o.o..', '.oooooo', '>.o.G..'],
  ['.G.o.G.', '.ooooo.', '.o.F.o.', '.o.o.o.', '..^.o..', 'ooooooo'],
];
const CMD = {
  F: { icon: '↑', name: 'Forward', color: '#5ab8ff' },
  L: { icon: '↺', name: 'Left', color: '#ffc94a' },
  R: { icon: '↻', name: 'Right', color: '#ff9a5a' },
  J: { icon: '⤒', name: 'Jump', color: '#b08cff' },
};
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];
const FACE = { '>': 0, v: 1, '<': 2, '^': 3 };
const STEP_T = 0.38;

function parse(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const cells = [];
  const gears = [];
  let start = null;
  let flag = null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || 'o';
      cells.push(ch === 'o' ? 0 : 1);
      if (ch === 'G') gears.push({ x, y });
      if (ch === 'F') flag = { x, y };
      if (FACE[ch] !== undefined) start = { x, y, d: FACE[ch] };
    }
  }
  return { w, h, cells, gears, start, flag };
}

const floorAt = (L, x, y) => x >= 0 && y >= 0 && x < L.w && y < L.h && L.cells[y * L.w + x] === 1;

// shortest program: breadth-first over position, facing and gears collected
function solve(L, jump) {
  const key = (x, y, d, m) => ((y * L.w + x) * 4 + d) * 256 + m;
  const full = (1 << L.gears.length) - 1;
  const gearAt = (x, y) => L.gears.findIndex((g) => g.x === x && g.y === y);
  const seen = new Set();
  let q = [[L.start.x, L.start.y, L.start.d, 0]];
  seen.add(key(...q[0]));
  for (let depth = 0; depth < 30 && q.length; depth++) {
    const next = [];
    for (const [x, y, d, m] of q) {
      if (m === full && x === L.flag.x && y === L.flag.y) return depth;
      const moves = [[x, y, (d + 3) % 4], [x, y, (d + 1) % 4], [x + DX[d], y + DY[d], d]];
      if (jump) moves.push([x + DX[d] * 2, y + DY[d] * 2, d]);
      for (const [nx, ny, nd] of moves) {
        if (!floorAt(L, nx, ny)) continue;
        const gi = gearAt(nx, ny);
        const nm = gi >= 0 ? m | (1 << gi) : m;
        const k = key(nx, ny, nd, nm);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push([nx, ny, nd, nm]);
      }
    }
    q = next;
  }
  return -1;
}

export { LEVELS, parse, solve };

export default class RoboGame extends Game {
  constructor(env) {
    super(env, { id: 'robo', bg: '#101826' });
    this.prog = this.load('progress', { stars: [] });
    this.program = [];
    this.L = null;
  }

  init() {
    this.env.hud.set([['level', 'Level', 1], ['cmds', 'Commands', 0], ['stars', 'Stars', this.totalStars()]]);
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Tactics',
      title: 'Robo Route',
      steps: [
        'Tap the command buttons to build a <b>program</b>. Tap a command in the program to remove it.',
        'Press <b>Run</b>. The robot must collect every <b>gear</b> and finish on the <b>flag</b>.',
        'Don’t drive off the edge! Shorter programs earn more stars.',
      ],
      total: LEVELS.length,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
    });
  }

  pauseNote() { return `Level ${this.level + 1}`; }

  reset() {
    this.L = parse(LEVELS[this.level]);
    this.hasJump = this.level >= 5;
    this.par = solve(this.L, this.hasJump);
    this.slots = Math.min(16, this.par + 4);
    this.program = [];
    this.runs = 0;
    this.stopRun();
    this.layout();
    this.env.hud.update('level', this.level + 1);
    this.sync();
  }

  stopRun() {
    this.running = false;
    this.pc = -1;
    this.bot = { x: this.L.start.x, y: this.L.start.y, d: this.L.start.d, fall: 0, z: 0 };
    this.anim = null;
    this.got = new Set();
    this.result = null;
  }

  layout() {
    const L = this.L;
    this.cell = Math.min(52, Math.floor(320 / L.w), Math.floor(300 / L.h));
    this.bx = (this.W - L.w * this.cell) / 2;
    this.by = 90 + (300 - L.h * this.cell) / 2;
    const keys = this.hasJump ? ['F', 'L', 'R', 'J'] : ['F', 'L', 'R'];
    const bw = 64;
    const gap = 10;
    const total = keys.length * bw + (keys.length - 1) * gap;
    this.buttons = keys.map((k, i) => ({
      x: (this.W - total) / 2 + i * (bw + gap), y: 520, w: bw, h: 50, label: CMD[k].icon, size: 26,
      color: CMD[k].color, ink: '#101826', on: () => this.add(k),
    }));
    this.runBtn = { x: 196, y: 580, w: 150, h: 46, label: '▶ Run', color: '#7af0b0', ink: '#04261a', on: () => this.run() };
    this.clearBtn = { x: 14, y: 580, w: 80, h: 46, label: 'Clear', on: () => this.clearProg() };
    this.undoBtn = { x: 102, y: 580, w: 86, h: 46, label: '⌫ Undo', on: () => this.undo() };
    this.buttons.push(this.runBtn, this.clearBtn, this.undoBtn);
  }

  sync() {
    this.env.hud.update('cmds', `${this.program.length}/${this.slots}`);
    this.env.hud.update('stars', this.totalStars());
  }

  add(k) {
    if (this.running || this.state !== 'play') return;
    if (this.result) this.stopRun();
    if (this.program.length >= this.slots) {
      this.env.toast('Program is full');
      this.sfx.nope();
      return;
    }
    this.program.push(k);
    this.sync();
  }

  undo() {
    if (this.running) return;
    if (this.result) this.stopRun();
    this.program.pop();
    this.sync();
  }

  clearProg() {
    if (this.running) {
      this.stopRun();
      return;
    }
    this.stopRun();
    this.program = [];
    this.sync();
  }

  slotRect(i) {
    const per = 8;
    const sw = 38;
    const gap = 4;
    const row = Math.floor(i / per);
    const col = i % per;
    const total = per * sw + (per - 1) * gap;
    return { x: (this.W - total) / 2 + col * (sw + gap), y: 410 + row * (sw + gap), w: sw, h: sw };
  }

  down(p) {
    if (this.running || this.state !== 'play') return;
    for (let i = 0; i < this.program.length; i++) {
      const r = this.slotRect(i);
      if (p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) {
        if (this.result) this.stopRun();
        this.program.splice(i, 1);
        this.sfx.back();
        this.sync();
        return;
      }
    }
  }

  key(e) {
    const m = { ArrowUp: 'F', ArrowLeft: 'L', ArrowRight: 'R', Space: 'J' };
    if (m[e.code] && (m[e.code] !== 'J' || this.hasJump)) this.add(m[e.code]);
    else if (e.code === 'Backspace') this.undo();
    else if (e.code === 'Enter') this.run();
  }

  run() {
    if (this.state !== 'play') return;
    if (this.running) return;
    if (!this.program.length) {
      this.env.toast('Add some commands first');
      return;
    }
    this.stopRun();
    this.runs++;
    this.running = true;
    this.pc = 0;
    this.stepT = 0.2;
    this.sfx.launch();
  }

  exec() {
    const k = this.program[this.pc];
    const b = this.bot;
    const from = { x: b.x, y: b.y, d: b.d };
    if (k === 'L') b.d = (b.d + 3) % 4;
    else if (k === 'R') b.d = (b.d + 1) % 4;
    else {
      const n = k === 'J' ? 2 : 1;
      b.x += DX[b.d] * n;
      b.y += DY[b.d] * n;
    }
    this.anim = { from, k, t: 0 };
    this.sfx[k === 'J' ? 'hop' : k === 'F' ? 'tick' : 'toggle'](k === 'F');
  }

  land() {
    const b = this.bot;
    if (!floorAt(this.L, b.x, b.y)) {
      this.fail('fell');
      return false;
    }
    const gi = this.L.gears.findIndex((g) => g.x === b.x && g.y === b.y);
    if (gi >= 0 && !this.got.has(gi)) {
      this.got.add(gi);
      this.sfx.gem(this.got.size);
      const c = this.center(b.x, b.y);
      this.fx.burst(c.x, c.y, { count: 12, colors: ['#ffe58a', '#ffffff'], speed: 140, life: 0.5, size: 3 });
    }
    return true;
  }

  fail(why) {
    this.running = false;
    this.result = why;
    if (why === 'fell') {
      this.bot.fall = 0.001;
      this.sfx.fall();
      this.env.haptic('error');
    } else {
      this.sfx.miss();
    }
    this.env.toast(why === 'fell' ? 'Oops, off the edge! Tap Run to try again' : why === 'gears' ? 'Some gears were missed' : 'The program ended before the flag');
  }

  finish() {
    const b = this.bot;
    const atFlag = b.x === this.L.flag.x && b.y === this.L.flag.y;
    if (!atFlag || this.got.size < this.L.gears.length) {
      this.fail(atFlag ? 'gears' : 'short');
      return;
    }
    this.running = false;
    this.result = 'win';
    const n = this.program.length;
    const stars = n <= this.par ? 3 : n <= this.par + 2 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS.length }, () => true);
    this.sync();
    this.sfx.win();
    this.env.haptic('success');
    const c = this.center(b.x, b.y);
    this.fx.burst(c.x, c.y, { count: 30, colors: ['#7af0b0', '#ffe58a', '#5ab8ff'], speed: 220, life: 0.9, size: 4 });
    this.state = 'over';
    const next = this.level + 1 < LEVELS.length;
    this.after(0.9, () => this.env.overlay.show({
      kicker: `Level ${this.level + 1} complete`,
      title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      text: `${n} command${n === 1 ? '' : 's'}. ${stars < 3 ? `It can be done in ${this.par}.` : 'As short as it gets!'}`,
      buttons: [
        ...(next ? [{ label: 'Next level', primary: true, action: () => { this.level++; this.begin(); } }] : []),
        { label: 'Try again', primary: !next, action: () => this.begin() },
        { label: 'All levels', action: () => this.intro() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  update(dt) {
    if (!this.runBtn) return;
    this.runBtn.label = this.running ? '■ Stop' : '▶ Run';
    this.runBtn.on = this.running ? () => this.stopRun() : () => this.run();
    if (this.bot && this.bot.fall > 0) this.bot.fall = Math.min(1, this.bot.fall + dt * 1.6);
    if (this.anim) this.anim.t = Math.min(1, this.anim.t + dt / (STEP_T * 0.8));
    if (!this.running || this.state !== 'play') return;
    this.stepT -= dt;
    if (this.stepT > 0) return;
    if (this.pc > 0 || this.anim) {
      // the previous command has finished moving
      const k = this.program[this.pc - 1];
      if ((k === 'F' || k === 'J') && this.anim && this.anim.landed !== true) {
        this.anim.landed = true;
        if (!this.land()) return;
      }
    }
    if (this.pc >= this.program.length) {
      this.finish();
      return;
    }
    this.exec();
    this.pc++;
    this.stepT = STEP_T;
  }

  center(x, y) { return { x: this.bx + (x + 0.5) * this.cell, y: this.by + (y + 0.5) * this.cell }; }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#18243a', '#101826', '#0a1018']));
    const L = this.L;
    if (!L) return;
    const c = this.cell;
    // board
    for (let y = 0; y < L.h; y++) {
      for (let x = 0; x < L.w; x++) {
        if (!floorAt(L, x, y)) continue;
        const px = this.bx + x * c;
        const py = this.by + y * c;
        ctx.fillStyle = '#0a0f18';
        ctx.beginPath();
        roundRectPath(ctx, px + 2, py + 6, c - 4, c - 4, 8);
        ctx.fill();
        ctx.fillStyle = (x + y) % 2 ? '#3a4a66' : '#34435c';
        ctx.beginPath();
        roundRectPath(ctx, px + 2, py + 2, c - 4, c - 4, 8);
        ctx.fill();
      }
    }
    // flag
    const f = this.center(L.flag.x, L.flag.y);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(f.x - 8, f.y - c * 0.36, 3, c * 0.66);
    ctx.fillStyle = this.got.size === L.gears.length ? '#7af0b0' : '#ff6b8b';
    ctx.beginPath();
    ctx.moveTo(f.x - 5, f.y - c * 0.36);
    ctx.lineTo(f.x + c * 0.3, f.y - c * 0.24);
    ctx.lineTo(f.x - 5, f.y - c * 0.1);
    ctx.fill();
    // gears
    L.gears.forEach((g, i) => {
      if (this.got.has(i)) return;
      const p = this.center(g.x, g.y);
      this.drawGear(ctx, p.x, p.y, c * 0.26, this.t);
    });
    this.drawBot(ctx);
    // program strip
    this.text(this.running ? 'Running…' : 'Your program', W / 2, 392, { size: 13, color: 'rgba(255,255,255,0.55)' });
    for (let i = 0; i < this.slots; i++) {
      const r = this.slotRect(i);
      const k = this.program[i];
      const active = this.running && i === this.pc - 1;
      ctx.fillStyle = k ? CMD[k].color : 'rgba(255,255,255,0.06)';
      ctx.globalAlpha = k && this.running && !active && i >= this.pc ? 0.55 : 1;
      ctx.beginPath();
      roundRectPath(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (active) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (k) this.text(CMD[k].icon, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 20, color: '#101826' });
    }
    this.text(`Target: ${this.par} commands for ★★★`, W / 2, 500, { size: 12, color: 'rgba(255,255,255,0.45)' });
  }

  drawGear(ctx, x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 1.5);
    ctx.fillStyle = '#ffd34a';
    ctx.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const rr = k % 2 ? r : r * 1.3;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.fill();
    this.circle(0, 0, r * 0.4, '#3a4a66');
    ctx.restore();
  }

  drawBot(ctx) {
    const b = this.bot;
    let x = b.x;
    let y = b.y;
    let d = b.d;
    let hop = 0;
    if (this.anim && this.anim.t < 1) {
      const e = easeOutCubic(this.anim.t);
      const fr = this.anim.from;
      x = fr.x + (b.x - fr.x) * e;
      y = fr.y + (b.y - fr.y) * e;
      let dd = b.d - fr.d;
      if (dd > 2) dd -= 4;
      if (dd < -2) dd += 4;
      d = fr.d + dd * e;
      if (this.anim.k === 'J') hop = Math.sin(this.anim.t * Math.PI) * this.cell * 0.6;
    }
    const p = this.center(x, y);
    const s = this.cell / 52;
    const fall = b.fall;
    ctx.save();
    ctx.translate(p.x, p.y - hop + fall * 40);
    ctx.scale(s * (1 - fall * 0.7), s * (1 - fall * 0.7));
    ctx.globalAlpha = 1 - fall;
    this.circle(0, 16 + hop / s, 16, 'rgba(0,0,0,0.3)');
    ctx.rotate(d * Math.PI / 2);
    // body
    ctx.fillStyle = '#e6eef8';
    ctx.beginPath();
    roundRectPath(ctx, -16, -15, 30, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#5ab8ff';
    ctx.beginPath();
    roundRectPath(ctx, -2, -11, 14, 22, 5);
    ctx.fill();
    this.circle(6, -5, 3, '#ffffff');
    this.circle(6, 5, 3, '#ffffff');
    ctx.fillStyle = '#ff6b8b';
    ctx.fillRect(14, -4, 5, 8);
    ctx.fillStyle = '#7a8aa0';
    ctx.fillRect(-14, -19, 22, 5);
    ctx.fillRect(-14, 14, 22, 5);
    ctx.restore();
  }
}
