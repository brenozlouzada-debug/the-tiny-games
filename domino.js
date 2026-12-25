// domino.js — Domino Run
// Draw lines with your finger and dominoes stand up along them. Tip the first one and watch them all go,
// ringing every bell they reach. Split a line in two to send the run both ways, steer around the rocks, and
// try to use as few dominoes as you can. There's a free-play table too, with no bells and plenty of dominoes.
import { Game, rand, roundRectPath } from './kit.js';

const SP = 13; // spacing between dominoes
const TALL = 22; // how far a falling domino reaches
const WIDE = 14;
const THICK = 5;
const FALL = 5.5; // falls per second
const BELL_R = 16;
const AREA = { top: 46, bottom: 548 };
const UP = -Math.PI / 2;
// each level: the first domino, bells, rocks and a route that works (used to set a fair domino budget)
const LEVELS = [
  { start: [60, 500, UP], bells: [[60, 170]], rocks: [], route: [[[60, 488], [60, 175]]] },
  { start: [50, 500, 0], bells: [[300, 160]], rocks: [], route: [[[62, 500], [250, 500], [300, 450], [300, 165]]] },
  { start: [180, 520, UP], bells: [[90, 300], [270, 160]], rocks: [], route: [[[180, 508], [180, 420], [90, 330], [90, 290], [150, 230], [270, 200], [270, 165]]] },
  { start: [40, 300, 0], bells: [[318, 300]], rocks: [[180, 300, 56]], route: [[[52, 300], [100, 300], [130, 210], [230, 210], [260, 300], [314, 300]]] },
  { start: [180, 520, UP], bells: [[60, 150], [300, 150]], rocks: [], route: [[[180, 508], [180, 360]], [[180, 360], [60, 200], [60, 155]], [[180, 360], [300, 200], [300, 155]]] },
  { start: [40, 520, 0], bells: [[90, 380], [270, 300], [90, 160]], rocks: [[180, 420, 30], [180, 250, 30]], route: [[[52, 520], [180, 520], [270, 470], [270, 380], [90, 380], [90, 340], [270, 300], [270, 230], [90, 160]]] },
  { start: [150, 300, 0], bells: [[320, 300], [40, 300], [230, 90]], rocks: [[300, 190, 36], [100, 190, 36]], route: [[[162, 300], [230, 300]], [[230, 300], [320, 300]], [[230, 300], [244, 286], [230, 250], [230, 95]], [[230, 300], [244, 314], [230, 350], [40, 350], [40, 305]]] },
  { start: [180, 500, UP], bells: [[180, 300], [60, 470], [300, 470], [180, 90]], rocks: [[110, 380, 34], [250, 380, 34]], route: [[[180, 488], [180, 300]], [[180, 300], [165, 285], [60, 285], [60, 465]], [[180, 300], [195, 285], [300, 285], [300, 465]], [[180, 300], [180, 95]]] },
  { start: [30, 90, 0], bells: [[330, 90], [330, 500], [30, 500]], rocks: [[180, 300, 70]], route: [[[42, 90], [325, 90], [330, 140], [330, 495], [280, 500], [35, 500]]] },
  { start: [40, 90, 0], bells: [[320, 90], [320, 320], [40, 320], [40, 520], [320, 520]], rocks: [[180, 205, 44], [180, 420, 44]], route: [[[52, 90], [320, 90], [320, 320], [40, 320], [40, 520], [315, 520]]] },
];
const PATH_COLORS = ['#ff6b8b', '#ffc94a', '#5ab8ff', '#7af0b0', '#b08cff', '#ff9a5a'];

const routeLen = (route) => route.reduce((a, line) => a + line.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0), 0);

export default class DominoGame extends Game {
  constructor(env) {
    super(env, { id: 'domino', bg: '#2a1e16' });
    this.prog = this.load('progress', { stars: [] });
    this.dominoes = [];
    this.bells = [];
    this.rocks = [];
    this.level = 0;
  }

  init() {
    this.env.hud.set([['level', 'Table', 1], ['left', 'Dominoes', 0], ['stars', 'Stars', this.totalStars()]]);
    this.tipBtn = { x: 236, y: 568, w: 112, h: 52, label: 'Tip it!', color: '#7af0b0', ink: '#04261a', on: () => this.tip() };
    this.undoBtn = { x: 12, y: 568, w: 104, h: 52, label: 'Undo line', size: 13, on: () => this.undoLine() };
    this.clearBtn = { x: 124, y: 568, w: 104, h: 52, label: 'Clear', size: 13, on: () => this.clearAll() };
    this.buttons = [this.tipBtn, this.undoBtn, this.clearBtn];
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Create',
      title: 'Domino Run',
      steps: [
        '<b>Draw lines</b> starting from the first domino. Dominoes stand up along them.',
        'Tap <b>Tip it!</b> Every <b>bell</b> must ring. Start a new line from an old one to split the run.',
        'Fewer dominoes earn more stars. Or just build in <b>Free play</b>.',
      ],
      total: LEVELS.length,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
      extra: [{ label: 'Free play', action: () => { this.level = -1; this.begin(); } }],
    });
  }

  pauseNote() { return this.level < 0 ? 'Free play' : `Table ${this.level + 1}`; }

  reset() {
    const free = this.level < 0;
    const L = free ? { start: [180, 520, UP], bells: [], rocks: [], route: [] } : LEVELS[this.level];
    this.L = L;
    this.free = free;
    this.ink = free ? 400 : Math.ceil((routeLen(L.route) / SP) * 1.45) + 6;
    this.par = free ? 0 : Math.ceil(routeLen(L.route) / SP);
    this.bells = L.bells.map(([x, y]) => ({ x, y, rung: 0, swing: 0 }));
    this.rocks = L.rocks.map(([x, y, r]) => ({ x, y, r }));
    this.dominoes = [];
    this.lines = 0;
    this.addDomino(L.start[0], L.start[1], L.start[2], -1);
    this.running = false;
    this.fails = 0;
    this.cur = null;
    this.env.hud.update('level', free ? 'Free' : this.level + 1);
    this.sync();
  }

  used() { return this.dominoes.length - 1; }

  sync() {
    this.env.hud.update('left', this.free ? this.used() : `${this.ink - this.used()} left`);
    this.env.hud.update('stars', this.totalStars());
  }

  addDomino(x, y, a, line) {
    this.dominoes.push({ x, y, a, line, f: 0, dir: a, falling: false, born: 0 });
  }

  blocked(x, y) {
    if (y < AREA.top || y > AREA.bottom || x < 8 || x > this.W - 8) return true;
    if (this.rocks.some((r) => Math.hypot(r.x - x, r.y - y) < r.r + 6)) return true;
    return this.dominoes.some((d) => Math.hypot(d.x - x, d.y - y) < 9);
  }

  down(p) {
    if (this.state !== 'play' || this.running) return;
    if (this.anyDown()) this.standUp();
    this.lines++;
    this.cur = { line: this.lines, last: { x: p.x, y: p.y }, placed: 0, first: null };
    // the line's first domino stands where the finger lands; it turns to face the line once it's drawn
    if (!this.blocked(p.x, p.y) && this.used() < this.ink) {
      this.addDomino(p.x, p.y, 0, this.lines);
      this.cur.first = this.dominoes[this.dominoes.length - 1];
      this.cur.placed = 1;
      this.sync();
    }
  }

  move(p) {
    const c = this.cur;
    if (!c) return;
    let dx = p.x - c.last.x;
    let dy = p.y - c.last.y;
    let d = Math.hypot(dx, dy);
    while (d >= SP) {
      const ux = dx / d;
      const uy = dy / d;
      const nx = c.last.x + ux * SP;
      const ny = c.last.y + uy * SP;
      const a = Math.atan2(uy, ux);
      if (!this.blocked(nx, ny)) {
        if (this.used() >= this.ink) {
          if (!this.warned) this.env.toast('Out of dominoes! Undo a line or clear');
          this.warned = true;
          this.cur = null;
          return;
        }
        if (c.first) {
          c.first.a = a;
          c.first.dir = a;
          c.first = null;
        }
        this.addDomino(nx, ny, a, c.line);
        c.placed++;
        if (c.placed % 2 === 0) this.sfx.tick(false);
      }
      c.last = { x: nx, y: ny };
      dx = p.x - c.last.x;
      dy = p.y - c.last.y;
      d = Math.hypot(dx, dy);
    }
    this.sync();
  }

  up() {
    if (this.cur && !this.cur.placed) this.lines--;
    this.cur = null;
    this.warned = false;
  }

  undoLine() {
    if (this.running) return;
    this.standUp();
    const last = Math.max(...this.dominoes.map((d) => d.line));
    if (last < 0) return;
    this.dominoes = this.dominoes.filter((d) => d.line !== last);
    this.sfx.back();
    this.sync();
  }

  clearAll() {
    if (this.running) return;
    this.dominoes = this.dominoes.filter((d) => d.line === -1);
    this.standUp();
    this.sfx.whoosh();
    this.sync();
  }

  anyDown() { return this.dominoes.some((d) => d.f > 0); }

  standUp() {
    for (const d of this.dominoes) {
      d.f = 0;
      d.falling = false;
      d.dir = d.a;
      d.pushed = false;
    }
    for (const b of this.bells) b.rung = 0;
  }

  tip() {
    if (this.state !== 'play' || this.running) return;
    this.standUp();
    const first = this.dominoes[0];
    first.falling = true;
    this.running = true;
    this.quiet = 0;
    this.sfx.whoosh();
  }

  update(dt) {
    for (const b of this.bells) b.swing = Math.max(0, b.swing - dt * 1.4);
    for (const d of this.dominoes) d.born = Math.min(1, d.born + dt * 8);
    if (this.tipBtn) {
      this.tipBtn.off = this.running || this.state !== 'play';
      this.undoBtn.off = this.running;
      this.clearBtn.off = this.running;
    }
    if (!this.running || this.state !== 'play') return;
    let active = false;
    for (const d of this.dominoes) {
      if (!d.falling || d.f >= 1) continue;
      active = true;
      const before = d.f;
      d.f = Math.min(1, d.f + FALL * dt * (0.6 + d.f));
      if (before < 0.55 && d.f >= 0.55) this.push(d);
      if (d.f >= 1) this.sfx.tap(Math.floor(rand(0, 6)));
    }
    if (active) this.quiet = 0;
    else {
      this.quiet += dt;
      if (this.quiet > 0.7) this.finishRun();
    }
  }

  // a falling domino knocks over standing ones in front of it and rings bells it reaches
  push(d) {
    const ux = Math.cos(d.dir);
    const uy = Math.sin(d.dir);
    for (const o of this.dominoes) {
      if (o.falling) continue;
      const dx = o.x - d.x;
      const dy = o.y - d.y;
      const along = dx * ux + dy * uy;
      const side = Math.abs(dx * uy - dy * ux);
      if (along > -1 && along < TALL + 3 && side < WIDE + 2) {
        o.falling = true;
        // it falls away from the domino that hit it (this also turns sharp corners the right way)
        const dl = Math.hypot(dx, dy) || 1;
        const vx = ux + dx / dl;
        const vy = uy + dy / dl;
        o.dir = Math.cos(o.a) * vx + Math.sin(o.a) * vy >= 0 ? o.a : o.a + Math.PI;
      }
    }
    const tx = d.x + ux * TALL;
    const ty = d.y + uy * TALL;
    for (const b of this.bells) {
      if (b.rung) continue;
      if (Math.hypot(b.x - tx, b.y - ty) < BELL_R + 6 || Math.hypot(b.x - d.x, b.y - d.y) < BELL_R + 6) {
        b.rung = 1;
        b.swing = 1;
        const i = this.bells.indexOf(b);
        this.sfx.note(440 * Math.pow(2, ([7, 11, 14, 19, 23][i % 5]) / 12), { inst: 'bell', dur: 0.9, vol: 0.18 });
        this.fx.burst(b.x, b.y, { count: 14, colors: ['#ffe58a', '#ffffff'], speed: 150, life: 0.6, size: 3 });
        this.env.haptic('light');
      }
    }
  }

  finishRun() {
    this.running = false;
    if (this.free) {
      const n = this.dominoes.filter((d) => d.f >= 1).length;
      this.env.toast(`${n} domino${n === 1 ? '' : 'es'} fell`);
      this.saveBest({ ...(this.best() || {}), fell: Math.max(n, (this.best() && this.best().fell) || 0) }, () => true);
      return;
    }
    const all = this.bells.every((b) => b.rung);
    if (!all) {
      this.fails++;
      const n = this.bells.filter((b) => b.rung).length;
      this.env.toast(n ? `${n} of ${this.bells.length} bells rang. Fix the gap and tip again` : 'No bells yet. Draw from the first domino');
      this.sfx.miss();
      return;
    }
    const used = this.used();
    const stars = used <= this.par * 1.1 + 2 ? 3 : used <= this.par * 1.3 + 3 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    const prev = this.best() || {};
    this.saveBest({ ...prev, stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS.length }, () => true);
    this.sync();
    this.state = 'over';
    this.sfx.win();
    this.env.haptic('success');
    const next = this.level + 1 < LEVELS.length;
    this.after(0.6, () => this.env.overlay.show({
      kicker: `Table ${this.level + 1} rung`,
      title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      text: `Every bell rang with ${used} dominoes.${stars < 3 ? ` Try about ${this.par} for three stars.` : ''}`,
      buttons: [
        ...(next ? [{ label: 'Next table', primary: true, action: () => { this.level++; this.begin(); } }] : []),
        { label: 'Try again', primary: !next, action: () => this.begin() },
        { label: 'All tables', action: () => this.intro() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  draw(ctx) {
    const { W, H } = this;
    // a wooden table
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#5a3e2a', '#4a3222', '#3a2618']));
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    for (let y = -this.ey; y < H + this.ey; y += 28) {
      ctx.beginPath();
      ctx.moveTo(-this.ex, y + Math.sin(y) * 3);
      ctx.bezierCurveTo(W * 0.3, y + 6, W * 0.6, y - 6, W + this.ex, y + Math.cos(y) * 3);
      ctx.stroke();
    }
    this.panel(4, AREA.top - 8, W - 8, AREA.bottom - AREA.top + 16, 18, 'rgba(40,90,60,0.55)', 'rgba(255,255,255,0.08)');
    // rocks
    for (const r of this.rocks) {
      this.circle(r.x + 3, r.y + 5, r.r, 'rgba(0,0,0,0.25)');
      const g = ctx.createRadialGradient(r.x - r.r * 0.3, r.y - r.r * 0.4, 3, r.x, r.y, r.r);
      g.addColorStop(0, '#a8a8b0');
      g.addColorStop(1, '#5a5a66');
      this.circle(r.x, r.y, r.r, g);
    }
    // a hint after a few tries
    if (this.fails >= 3 && !this.free && !this.running) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 3;
      for (const line of this.L.route) {
        ctx.beginPath();
        line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    for (const b of this.bells) this.drawBell(ctx, b);
    for (const d of this.dominoes) this.drawDomino(ctx, d);
    // the first domino is marked
    const s = this.dominoes[0];
    if (s && !s.falling && this.state === 'play') {
      const pulse = 1 + Math.sin(this.t * 5) * 0.15;
      this.circle(s.x, s.y, 16 * pulse, null, 'rgba(122,240,176,0.7)', 2);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.a);
      ctx.fillStyle = 'rgba(122,240,176,0.8)';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(16, -5);
      ctx.lineTo(16, 5);
      ctx.fill();
      ctx.restore();
    }
    if (this.state === 'play' && this.used() === 0) this.text('Draw a line from the green domino', W / 2, AREA.top + 20, { size: 14, color: 'rgba(255,255,255,0.7)' });
  }

  drawDomino(ctx, d) {
    const col = d.line < 0 ? '#ffffff' : PATH_COLORS[(d.line - 1) % PATH_COLORS.length];
    const e = d.f * d.f;
    const len = THICK + (TALL - THICK) * e;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.dir);
    const s = d.born < 1 ? 0.5 + d.born * 0.5 : 1;
    ctx.scale(s, s);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    roundRectPath(ctx, -THICK / 2 + 2 + e * 2, -WIDE / 2 + 2, len, WIDE, 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    roundRectPath(ctx, -THICK / 2, -WIDE / 2, len, WIDE, 2);
    ctx.fill();
    // a pip or two once it lies flat enough to see the face
    if (e > 0.4) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(len / 2 - THICK / 2 - 0.5, -WIDE / 2 + 2, 1, WIDE - 4);
      this.circle(len * 0.25, 0, 1.6, 'rgba(0,0,0,0.45)');
      this.circle(len * 0.72, -3, 1.6, 'rgba(0,0,0,0.45)');
      this.circle(len * 0.72, 3, 1.6, 'rgba(0,0,0,0.45)');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(-THICK / 2 + 1, -WIDE / 2 + 1, 1.5, WIDE - 2);
    }
    ctx.restore();
  }

  drawBell(ctx, b) {
    const sw = Math.sin(this.t * 14) * b.swing * 0.35;
    if (b.rung) this.circle(b.x, b.y, BELL_R + 8, 'rgba(255,229,138,0.22)');
    else this.circle(b.x, b.y, BELL_R + 6, null, 'rgba(255,229,138,0.25)', 2);
    ctx.save();
    ctx.translate(b.x, b.y - 10);
    ctx.rotate(sw);
    ctx.fillStyle = b.rung ? '#ffe58a' : '#d4a83a';
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.quadraticCurveTo(-11, 1, -12, 16);
    ctx.lineTo(-14, 20);
    ctx.lineTo(14, 20);
    ctx.lineTo(12, 16);
    ctx.quadraticCurveTo(11, 1, 3, 0);
    ctx.fill();
    this.circle(0, 22, 3, '#8a6a20');
    ctx.restore();
  }
}
