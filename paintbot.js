// paintbot.js — Paint Bot
// Build a program from blocks (Move, Hop, Left, Right and Loop), press Run, and the robot paints the squares it moves
// onto. Make the painting match the picture exactly. Loops repeat the blocks inside them, and from level 8 a loop can
// go inside another loop. Programs short enough to need loops earn three stars.
import { Game, roundRectPath, easeOutCubic } from './kit.js';

// # = paint here, . = leave blank, ^ > v < = where the robot starts and which way it faces (that square starts painted)
// par: the fewest blocks we know of; room: how many blocks fit in the program
const LEVELS = [
  { name: 'First strokes', par: 3, room: 6, hint: 'Tap Move to add it to your program, then press Run.',
    map: ['.......', '.......', '...#...', '...#...', '...#...', '...^...', '.......'] },
  { name: 'Corner', par: 6, room: 8, hint: 'Right turns the robot. It paints every square it moves onto.',
    map: ['.......', '.......', '..###..', '..#....', '..#....', '..^....', '.......'] },
  { name: 'Loop it', par: 2, room: 4, hint: 'Too long to fit! Tap Loop, then Move, then End. Tap the ×2 to count higher.',
    map: ['...#...', '...#...', '...#...', '...#...', '...#...', '...#...', '...^...'] },
  { name: 'Dotted line', par: 3, room: 5, hint: 'Hop moves one square without painting.',
    map: ['...#...', '.......', '...#...', '.......', '...#...', '.......', '...^...'] },
  { name: 'Square', par: 6, room: 8, hint: 'Paint one side and turn. Then loop it four times.',
    map: ['.......', '.#####.', '.#...#.', '.#...#.', '.#...#.', '.^####.', '.......'] },
  { name: 'Stairs', par: 5, room: 7, hint: 'Up, right, up, right… what repeats?',
    map: ['.....##', '....##.', '...##..', '..##...', '.##....', '##.....', '^......'] },
  { name: 'Dots', par: 5, room: 7, hint: 'Hop, turn, paint, turn back. Then loop it.',
    map: ['......#', '.....#.', '....#..', '...#...', '..#....', '.#.....', '^......'] },
  { name: 'Big frame', par: 4, room: 5, hint: 'New: a loop can go inside another loop!',
    map: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '^######'] },
  { name: 'Cross', par: 8, room: 10, hint: 'Paint an arm, come back to the middle, turn. Four times.',
    map: ['...#...', '...#...', '...#...', '###^###', '...#...', '...#...', '...#...'] },
  { name: 'Two poles', par: 8, room: 10, hint: 'Paint a pole, hop across, paint the next one.',
    map: ['.#...#.', '.#...#.', '.#...#.', '.#...#.', '.#...#.', '.#...#.', '.^...#.'] },
  { name: 'Snake', par: 13, room: 16, hint: 'Two rows make a pattern. Do it twice.',
    map: ['#######', '......#', '#######', '#......', '#######', '......#', '>######'] },
  { name: 'Frame in a frame', par: 13, room: 16, hint: 'The big frame first, then hop inside for the small one.',
    map: ['#######', '#.....#', '#.###.#', '#.#.#.#', '#.###.#', '#.....#', '^######'] },
];
const FACE = { '^': 0, '>': 1, v: 2, '<': 3 };
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const N = 7;
const CELL = 40;
const GX = (360 - N * CELL) / 2;
const GY = 52;
const PAINTS = ['#ff6b9a', '#4ad0ff', '#ffc94a', '#7af0b0', '#b08cff', '#ff9a5a'];
const OPS = {
  M: { name: 'Move', color: '#5ab8ff' },
  H: { name: 'Hop', color: '#b08cff' },
  L: { name: 'Left', color: '#ffc94a' },
  R: { name: 'Right', color: '#ff9a5a' },
  '[': { name: 'Loop', color: '#7af0b0' },
  ']': { name: 'End', color: '#7af0b0' },
};
const LOOP2 = '#4ad8c8'; // a loop inside a loop

function parse(L) {
  const want = new Set();
  let start = null;
  L.map.forEach((row, y) => {
    for (let x = 0; x < N; x++) {
      const ch = row[x];
      if (ch === '#') want.add(y * N + x);
      if (FACE[ch] !== undefined) {
        want.add(y * N + x);
        start = { x, y, d: FACE[ch] };
      }
    }
  });
  return { want, start };
}

// the tokens as a tree: loops hold their blocks (a loop left open closes at the end)
function tree(tokens) {
  const root = [];
  const stack = [root];
  tokens.forEach((t, i) => {
    if (t.op === '[') {
      const node = { op: 'loop', n: t.n, body: [], i };
      stack[stack.length - 1].push(node);
      stack.push(node.body);
    } else if (t.op === ']') {
      if (stack.length > 1) stack.pop();
    } else stack[stack.length - 1].push({ op: t.op, i });
  });
  return root;
}

// every step the program takes, in order, with which turn of each loop it's on
function expand(nodes, out, loops = []) {
  for (const nd of nodes) {
    if (out.length > 2000) return;
    if (nd.op === 'loop') {
      for (let k = 0; k < nd.n; k++) expand(nd.body, out, [...loops, { i: nd.i, k, n: nd.n }]);
    } else out.push({ op: nd.op, i: nd.i, loops });
  }
}

const hasEmptyLoop = (nodes) => nodes.some((nd) => nd.op === 'loop' && (!nd.body.length || hasEmptyLoop(nd.body)));

export default class PaintBotGame extends Game {
  constructor(env) {
    super(env, { id: 'paintbot', bg: '#16122a' });
    this.prog = this.load('progress', { stars: [] });
    this.tokens = [];
    this.level = 0;
    this.L = null;
  }

  init() {
    this.env.hud.set([['level', 'Level', 1], ['blocks', 'Blocks', 0], ['stars', 'Stars', this.totalStars()]]);
  }

  totalStars() {
    return this.prog.stars.reduce((a, b) => a + (b || 0), 0);
  }

  intro() {
    this.showLevels({
      kicker: 'Brain',
      title: 'Paint Bot',
      steps: [
        'Tap the blocks to build a <b>program</b>, then press <b>Run</b>. The robot paints every square it moves onto.',
        'Make the painting match the <b>picture</b> exactly: every marked square painted, and nothing else.',
        '<b>Hop</b> moves without painting. A <b>Loop</b> repeats the blocks inside it. Tap a block in your program to take it out.',
        'Use as few blocks as you can for three stars.',
      ],
      total: LEVELS.length,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
    });
  }

  pauseNote() {
    return `Level ${this.level + 1} · ${LEVELS[this.level].name}`;
  }

  reset() {
    const L = LEVELS[this.level];
    this.L = L;
    this.map = parse(L);
    this.paint = PAINTS[this.level % PAINTS.length];
    this.hasLoop = this.level >= 2;
    this.hasHop = this.level >= 3;
    this.nest = this.level >= 7;
    this.tokens = [];
    this.stopRun();
    this.layout();
    this.env.hud.update('level', this.level + 1);
    this.sync();
  }

  stopRun() {
    this.running = false;
    this.steps = null;
    this.sp = 0;
    this.cur = null;
    this.result = null;
    this.bot = { ...this.map.start, bump: 0 };
    this.anim = null;
    this.painted = new Set([this.map.start.y * N + this.map.start.x]);
    this.splat = new Map();
  }

  layout() {
    const keys = ['M', ...(this.hasHop ? ['H'] : []), 'L', 'R', ...(this.hasLoop ? ['[', ']'] : [])];
    const gap = 6;
    const bw = Math.min(62, Math.floor((340 - gap * (keys.length - 1)) / keys.length));
    const total = keys.length * bw + (keys.length - 1) * gap;
    this.pad = keys.map((k, i) => ({
      k, x: (this.W - total) / 2 + i * (bw + gap), y: 496, w: bw, h: 50, label: '', color: OPS[k].color, ink: '#16122a',
      paint: (ctx, b) => this.drawKey(ctx, b), on: () => this.add(k),
    }));
    this.runBtn = { x: 196, y: 560, w: 150, h: 46, label: '▶ Run', color: '#7af0b0', ink: '#04261a', on: () => this.run() };
    this.clearBtn = { x: 14, y: 560, w: 80, h: 46, label: 'Clear', on: () => this.clearProg() };
    this.undoBtn = { x: 102, y: 560, w: 86, h: 46, label: '⌫ Undo', on: () => this.undo() };
    this.buttons = [...this.pad, this.runBtn, this.clearBtn, this.undoBtn];
  }

  count() {
    return this.tokens.filter((t) => t.op !== ']').length;
  }

  // how many loops are still open at the end of the program
  openLoops() {
    let d = 0;
    for (const t of this.tokens) d += t.op === '[' ? 1 : t.op === ']' ? -1 : 0;
    return d;
  }

  sync() {
    this.env.hud.update('blocks', `${this.count()}/${this.L.room}`);
    this.env.hud.update('stars', this.totalStars());
    const open = this.openLoops();
    const last = this.tokens[this.tokens.length - 1];
    for (const b of this.pad) {
      if (b.k === '[') b.off = open >= (this.nest ? 2 : 1);
      if (b.k === ']') b.off = !open || (last && last.op === '[');
    }
  }

  edit() {
    if (this.running || this.state !== 'play') return false;
    if (this.result) this.stopRun();
    return true;
  }

  add(k) {
    if (!this.edit()) return;
    if (k === ']') {
      if (!this.openLoops()) return;
      this.tokens.push({ op: ']' });
      this.sfx.toggle(false);
      this.sync();
      return;
    }
    if (k === '[' && this.openLoops() >= (this.nest ? 2 : 1)) {
      this.env.toast(this.nest ? 'Two loops deep is the limit' : 'Close this loop with End first');
      this.sfx.nope();
      return;
    }
    if (this.count() >= this.L.room) {
      this.env.toast('Your program is full. Loops can make it shorter!');
      this.sfx.nope();
      return;
    }
    this.tokens.push(k === '[' ? { op: '[', n: 2 } : { op: k });
    this.sfx.tick(true);
    this.sync();
  }

  undo() {
    if (!this.edit()) return;
    this.tokens.pop();
    this.sfx.back();
    this.sync();
  }

  clearProg() {
    if (this.running) {
      this.stopRun();
      return;
    }
    this.stopRun();
    this.tokens = [];
    this.sync();
  }

  // where each token of the program sits on screen (wrapping onto new rows)
  chips() {
    const out = [];
    let x = 14;
    let y = 366;
    let depth = 0;
    this.tokens.forEach((t, i) => {
      const w = t.op === '[' ? 56 : t.op === ']' ? 14 : 36;
      if (x + w > 346) {
        x = 14;
        y += 42;
      }
      if (t.op === ']') depth--;
      out.push({ t, i, x, y, w, h: 36, depth: Math.max(0, depth) });
      if (t.op === '[') depth++;
      x += w + 4;
    });
    return out;
  }

  down(p) {
    if (this.running || this.state !== 'play') return;
    for (const c of this.chips()) {
      if (p.x < c.x - 2 || p.x > c.x + c.w + 2 || p.y < c.y || p.y > c.y + c.h) continue;
      if (c.t.op === ']') return;
      if (this.result) this.stopRun();
      if (c.t.op === '[' && p.x > c.x + 22) {
        // the count: 2, 3, … 9, then 2 again
        c.t.n = c.t.n >= 9 ? 2 : c.t.n + 1;
        this.sfx.tick(true);
        this.env.haptic('light');
      } else if (c.t.op === '[') {
        // take the loop away, keeping the blocks that were inside it
        let d = 0;
        let end = -1;
        for (let j = c.i; j < this.tokens.length; j++) {
          d += this.tokens[j].op === '[' ? 1 : this.tokens[j].op === ']' ? -1 : 0;
          if (d === 0) {
            end = j;
            break;
          }
        }
        if (end >= 0) this.tokens.splice(end, 1);
        this.tokens.splice(c.i, 1);
        this.sfx.back();
      } else {
        this.tokens.splice(c.i, 1);
        this.sfx.back();
      }
      this.sync();
      return;
    }
  }

  key(e) {
    const m = { ArrowUp: 'M', KeyM: 'M', KeyH: 'H', ArrowLeft: 'L', ArrowRight: 'R', BracketLeft: '[', BracketRight: ']' };
    const k = m[e.code];
    if (k && this.pad.some((b) => b.k === k && !b.off)) this.add(k);
    else if (e.code === 'Backspace') this.undo();
    else if (e.code === 'Enter') this.run();
  }

  run() {
    if (this.state !== 'play' || this.running) return;
    if (!this.tokens.length) {
      this.env.toast('Add some blocks first');
      return;
    }
    const t = tree(this.tokens);
    if (hasEmptyLoop(t)) {
      this.env.toast('A loop needs at least one block inside it');
      this.sfx.nope();
      return;
    }
    this.stopRun();
    const steps = [];
    expand(t, steps);
    this.steps = steps;
    this.sp = 0;
    this.running = true;
    this.stepLen = Math.max(0.12, Math.min(0.32, 7 / steps.length));
    this.stepT = 0.15;
    this.sfx.launch();
  }

  exec(s) {
    const b = this.bot;
    const from = { x: b.x, y: b.y, d: b.d };
    this.cur = s;
    if (s.op === 'L') {
      b.d = (b.d + 3) % 4;
      this.sfx.toggle(false);
    } else if (s.op === 'R') {
      b.d = (b.d + 1) % 4;
      this.sfx.toggle(true);
    } else {
      const nx = b.x + DX[b.d];
      const ny = b.y + DY[b.d];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) {
        // the edge of the canvas: the robot bumps it and stays put
        b.bump = 1;
        this.sfx.nope();
      } else {
        b.x = nx;
        b.y = ny;
        if (s.op === 'M') {
          const id = ny * N + nx;
          if (!this.painted.has(id)) this.splat.set(id, 0);
          this.painted.add(id);
          this.sfx.tick(true);
        } else this.sfx.hop();
      }
    }
    this.anim = { from, op: s.op, t: 0 };
  }

  finish() {
    this.running = false;
    this.cur = null;
    const want = this.map.want;
    const extra = [...this.painted].filter((id) => !want.has(id)).length;
    const missing = [...want].filter((id) => !this.painted.has(id)).length;
    if (extra || missing) {
      this.result = 'miss';
      this.sfx.miss();
      this.env.haptic('error');
      this.env.toast(extra
        ? `${extra} square${extra === 1 ? ' was' : 's were'} painted outside the picture`
        : `${missing} square${missing === 1 ? ' is' : 's are'} still blank`);
      return;
    }
    this.result = 'win';
    const n = this.count();
    const par = this.L.par;
    const stars = n <= par ? 3 : n <= par + 2 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS.length }, () => true);
    this.sync();
    this.sfx.win();
    this.env.haptic('success');
    this.fx.burst(180, GY + (N * CELL) / 2, { count: 40, colors: [this.paint, '#ffffff', '#ffe58a'], speed: 260, life: 1, size: 4 });
    this.state = 'over';
    const next = this.level + 1 < LEVELS.length;
    this.after(0.9, () => this.env.overlay.show({
      kicker: `Level ${this.level + 1} · ${this.L.name}`,
      title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      text: `${n} block${n === 1 ? '' : 's'}. ${n <= par ? 'As short as it gets!' : `It can be done in ${par}.`}`,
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
    if (this.anim) this.anim.t = Math.min(1, this.anim.t + dt / (this.stepLen * 0.8));
    if (this.bot) this.bot.bump = Math.max(0, this.bot.bump - dt * 3);
    for (const [id, v] of this.splat) this.splat.set(id, Math.min(1, v + dt * 4));
    if (!this.running || this.state !== 'play') return;
    this.stepT -= dt;
    if (this.stepT > 0) return;
    if (this.sp >= this.steps.length) {
      this.finish();
      return;
    }
    this.exec(this.steps[this.sp++]);
    this.stepT = this.stepLen;
  }

  /* ---------- drawing ---------- */

  draw(ctx) {
    const { W } = this;
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#241c44', '#16122a', '#0e0b1c']));
    if (!this.L) return;
    this.text(`${this.level + 1}. ${this.L.name}`, W / 2, 16, { size: 15 });
    this.text(`${this.L.par} blocks or fewer for ★★★`, W / 2, 34, { size: 11, color: 'rgba(255,255,255,0.5)' });
    this.drawCanvas(ctx);
    this.drawBot(ctx);
    // the hint, then the program
    this.text(this.L.hint, W / 2, 350, { size: 11, color: 'rgba(255,255,255,0.6)' });
    const chips = this.chips();
    const active = this.cur ? this.cur.i : -1;
    const loopsNow = this.cur ? this.cur.loops : [];
    if (!chips.length) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      roundRectPath(ctx, 14, 366, 332, 36, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      this.text('Your program goes here', W / 2, 384, { size: 12, color: 'rgba(255,255,255,0.35)' });
    }
    for (const c of chips) {
      const { t } = c;
      const col = t.op === '[' || t.op === ']' ? (c.depth ? LOOP2 : OPS['['].color) : OPS[t.op].color;
      const on = c.i === active || (t.op === '[' && loopsNow.some((l) => l.i === c.i));
      ctx.globalAlpha = this.running && !on ? 0.6 : 1;
      this.panel(c.x, c.y, c.w, c.h, t.op === ']' ? 5 : 9, col, c.i === active ? '#ffffff' : null);
      if (c.i === active) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (t.op === '[') {
        this.icon(ctx, '[', c.x + 13, c.y + 18, 13, '#16122a');
        const run = loopsNow.find((l) => l.i === c.i);
        this.panel(c.x + 25, c.y + 6, 27, 24, 7, 'rgba(22,18,42,0.22)');
        this.text(run ? `${run.k + 1}/${t.n}` : `×${t.n}`, c.x + 38.5, c.y + 18.5, { size: run ? 11 : 13, color: '#16122a' });
      } else if (t.op === ']') {
        ctx.fillStyle = 'rgba(22,18,42,0.5)';
        ctx.fillRect(c.x + 5, c.y + 8, 4, 20);
      } else this.icon(ctx, t.op, c.x + c.w / 2, c.y + c.h / 2, 13, '#16122a');
    }
    const open = this.openLoops();
    if (open && chips.length && !this.running) {
      const c = chips[chips.length - 1];
      const blink = Math.sin(this.t * 6) > 0;
      if (blink) {
        ctx.fillStyle = OPS['['].color;
        ctx.fillRect(Math.min(c.x + c.w + 6, 344), c.y + 4, 3, 28);
      }
    }
  }

  drawCanvas(ctx) {
    const want = this.map.want;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, GX - 6, GY - 2, N * CELL + 12, N * CELL + 12, 14);
    ctx.fill();
    this.panel(GX - 6, GY - 6, N * CELL + 12, N * CELL + 12, 14, '#f4efe4');
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const id = y * N + x;
        const px = GX + x * CELL;
        const py = GY + y * CELL;
        const isWant = want.has(id);
        const isPaint = this.painted.has(id);
        if (isWant && !isPaint) {
          // a square still to paint: a faint copy of the picture
          ctx.fillStyle = this.paint;
          ctx.globalAlpha = 0.22;
          ctx.beginPath();
          roundRectPath(ctx, px + 3, py + 3, CELL - 6, CELL - 6, 7);
          ctx.fill();
          ctx.globalAlpha = 0.7;
          ctx.strokeStyle = this.paint;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        } else if (!isPaint) {
          this.circle(px + CELL / 2, py + CELL / 2, 1.6, 'rgba(60,50,80,0.18)');
        }
        if (isPaint) {
          const k = this.splat.has(id) ? easeOutCubic(this.splat.get(id)) : 1;
          const s = (CELL - 4) * (0.4 + 0.6 * k);
          const col = isWant ? this.paint : '#e0405a';
          ctx.fillStyle = col;
          ctx.beginPath();
          roundRectPath(ctx, px + (CELL - s) / 2, py + (CELL - s) / 2, s, s, 8);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(px + (CELL - s) / 2 + 5, py + (CELL - s) / 2 + 4, s * 0.45, 3);
          if (!isWant) {
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px + 13, py + 13);
            ctx.lineTo(px + CELL - 13, py + CELL - 13);
            ctx.moveTo(px + CELL - 13, py + 13);
            ctx.lineTo(px + 13, py + CELL - 13);
            ctx.stroke();
            ctx.lineCap = 'butt';
          }
        }
      }
    }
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
      if (this.anim.op === 'H') hop = Math.sin(this.anim.t * Math.PI) * 14;
    }
    const nudge = Math.sin(b.bump * Math.PI) * 5;
    const cx = GX + (x + 0.5) * CELL + DX[b.d] * nudge;
    const cy = GY + (y + 0.5) * CELL + DY[b.d] * nudge;
    this.circle(cx, cy + 4, 13 - hop * 0.2, 'rgba(0,0,0,0.25)');
    ctx.save();
    ctx.translate(cx, cy - hop);
    ctx.rotate((d * Math.PI) / 2);
    // the paint roller in front
    ctx.fillStyle = '#6a6a7a';
    ctx.fillRect(-1.5, -20, 3, 8);
    ctx.fillStyle = this.paint;
    ctx.beginPath();
    roundRectPath(ctx, -11, -25, 22, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-9, -24, 18, 1.6);
    // wheels, body and face
    ctx.fillStyle = '#3a3a4a';
    ctx.fillRect(-15, -8, 4, 16);
    ctx.fillRect(11, -8, 4, 16);
    ctx.fillStyle = '#e6eef8';
    ctx.beginPath();
    roundRectPath(ctx, -12, -13, 24, 25, 8);
    ctx.fill();
    ctx.fillStyle = '#2a2450';
    ctx.beginPath();
    roundRectPath(ctx, -8, -10, 16, 9, 4);
    ctx.fill();
    this.circle(-3.5, -5.5, 2.2, '#7af0f0');
    this.circle(3.5, -5.5, 2.2, '#7af0f0');
    this.circle(0, 5, 3, this.paint);
    ctx.restore();
  }

  // the little pictures on the blocks, drawn (no emoji)
  icon(ctx, op, x, y, s, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = s * 0.22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const head = (hx, hy, a) => {
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(a) * s * 0.42, hy + Math.sin(a) * s * 0.42);
      ctx.lineTo(hx + Math.cos(a + 2.4) * s * 0.36, hy + Math.sin(a + 2.4) * s * 0.36);
      ctx.lineTo(hx + Math.cos(a - 2.4) * s * 0.36, hy + Math.sin(a - 2.4) * s * 0.36);
      ctx.closePath();
      ctx.fill();
    };
    if (op === 'M') {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.55);
      ctx.lineTo(0, -s * 0.2);
      ctx.stroke();
      head(0, -s * 0.42, -Math.PI / 2);
      ctx.globalAlpha = 0.55;
      ctx.fillRect(-s * 0.5, s * 0.6, s, s * 0.22);
    } else if (op === 'H') {
      ctx.setLineDash([s * 0.18, s * 0.2]);
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.1, -s * 0.9, s * 0.35, -s * 0.05);
      ctx.stroke();
      ctx.setLineDash([]);
      head(s * 0.45, s * 0.12, 1.0);
    } else if (op === 'L' || op === 'R') {
      const k = op === 'L' ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(-k * s * 0.3, s * 0.6);
      ctx.lineTo(-k * s * 0.3, 0);
      ctx.quadraticCurveTo(-k * s * 0.3, -s * 0.35, k * s * 0.1, -s * 0.35);
      ctx.stroke();
      head(k * s * 0.32, -s * 0.35, op === 'L' ? Math.PI : 0);
    } else if (op === '[') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.48, -Math.PI * 0.35, Math.PI * 1.3);
      ctx.stroke();
      const a = -Math.PI * 0.35;
      head(Math.cos(a) * s * 0.48, Math.sin(a) * s * 0.48, a + Math.PI / 2 + 0.3);
    } else if (op === ']') {
      ctx.lineWidth = s * 0.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.55);
      ctx.lineTo(s * 0.2, -s * 0.55);
      ctx.lineTo(s * 0.2, s * 0.55);
      ctx.lineTo(-s * 0.3, s * 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  // a block button: its picture and its name
  drawKey(ctx, b) {
    this.icon(ctx, b.k, 0, -7, 14, b.ink);
    this.text(OPS[b.k].name, 0, 15, { size: 11, color: b.ink });
  }
}
