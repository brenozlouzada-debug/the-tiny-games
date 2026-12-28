// pipes.js — Garden Pipes
// Tap the pipe pieces to turn them until water from the tap reaches every flower pot. Thirty gardens, from 3 by 3
// up to 7 by 8. Each garden is a random tree of pipes (the same one every time), so there's always a way, and the
// fewer taps you need, the more stars you get.
import { Game, TAU, clamp, seeded, easeOutBack } from './kit.js';

// a piece is a set of pipe ends: up, right, down, left
const UP = 1, RIGHT = 2, DOWN = 4, LEFT = 8;
// each way out of a cell: its bit, which way it moves (column, row), and the bit that points back
const WAYS = [[UP, 0, -1, DOWN], [RIGHT, 1, 0, LEFT], [DOWN, 0, 1, UP], [LEFT, -1, 0, RIGHT]];
const turn = (m) => ((m << 1) | (m >> 3)) & 15; // a quarter turn clockwise
const ends = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
// columns × rows for each garden
const SIZES = [
  [3, 3], [3, 4], [4, 4], [4, 4], [4, 5], [4, 5], [5, 5], [5, 5], [5, 5], [5, 6],
  [5, 6], [5, 6], [6, 6], [6, 6], [6, 6], [6, 6], [6, 7], [6, 7], [6, 7], [6, 7],
  [7, 7], [7, 7], [7, 7], [7, 7], [7, 8], [7, 8], [7, 8], [7, 8], [7, 8], [7, 8],
];
const NAMES = [
  'First sprout', 'Herb pots', 'Tulip row', 'Sunny step', 'Daisy chain', 'Bean poles', 'Rose arch', 'Mint patch',
  'Pea pods', 'Window box', 'Pumpkin patch', 'Lily pond', 'Poppy field', 'Fern corner', 'Berry bush', 'Sweet peas',
  'Orchard edge', 'Lavender lane', 'Cabbage club', 'Marigold maze', 'Rain barrel', 'Greenhouse', 'Sunflower wall',
  'Bluebell wood', 'Cactus shelf', 'Allotment', 'Topiary', 'Water garden', 'Royal roses', 'Grand garden',
];
const PETALS = ['#ff6b8b', '#ffcf3a', '#b07aff', '#ff8a3d', '#ff5a6a', '#6ab8ff', '#fff4f0', '#ff9ad0'];
const LEVELS = SIZES.length;

// Grow a tree of pipes that reaches every cell, starting under the tap. It mostly carries on from the newest cell
// (long winding runs) and sometimes branches from an older one; a cell only gets a fourth pipe end when there's no
// other way.
export function makeLevel(i) {
  const [C, R] = SIZES[i];
  const rnd = seeded(7919 * (i + 1) + 104729);
  const src = (rnd() * C) | 0;
  const m = new Array(R * C).fill(0);
  const seen = new Array(R * C).fill(false);
  const free = (k) => {
    const r = (k / C) | 0, c = k % C, out = [];
    for (let d = 0; d < 4; d++) {
      const nc = c + WAYS[d][1], nr = r + WAYS[d][2];
      if (nc >= 0 && nc < C && nr >= 0 && nr < R && !seen[nr * C + nc]) out.push([d, nr * C + nc]);
    }
    return out;
  };
  const link = (k, d, nk) => {
    m[k] |= WAYS[d][0];
    m[nk] |= WAYS[d][3];
    seen[nk] = true;
  };
  seen[src] = true;
  let left = R * C - 1, live = [src];
  while (left > 0) {
    if (!live.length) {
      // every growing cell is full: carry on from any cell that still has a free neighbour
      for (let k = 0; k < R * C; k++) if (seen[k] && free(k).length) live.push(k);
    }
    const j = rnd() < 0.62 ? live.length - 1 : (rnd() * live.length) | 0;
    const k = live[j], f = free(k);
    if (!f.length || (ends(m[k]) >= 3 && left > 1 && live.length > 1)) {
      live.splice(j, 1);
      continue;
    }
    const [d, nk] = f[(rnd() * f.length) | 0];
    link(k, d, nk);
    live.push(nk);
    left--;
  }
  m[src] |= UP; // the cell under the tap takes the water in from above
  const flowers = [];
  for (let k = 0; k < R * C; k++) if (k !== src && ends(m[k]) === 1) flowers.push(k);
  // turn the pieces round at random (the pots stay put; only their pipe turns)
  let start;
  for (let tries = 0; tries < 20; tries++) {
    start = m.map((v) => {
      let x = v;
      const n = (rnd() * 4) | 0;
      for (let q = 0; q < n; q++) x = turn(x);
      return x;
    });
    if (!solved(start, C, R, src, flowers)) break;
  }
  // the fewest taps that would put every piece back as it was made
  let par = 0;
  for (let k = 0; k < R * C; k++) {
    let x = start[k], n = 0;
    while (x !== m[k] && n < 4) { x = turn(x); n++; }
    par += n;
  }
  const colours = flowers.map(() => PETALS[(rnd() * PETALS.length) | 0]);
  return { C, R, src, sol: m, start, flowers, colours, par, name: NAMES[i] };
}

// which cells the water reaches from the tap, how far along each is, and the way it came in
function flow(cur, C, R, src) {
  const wet = new Array(R * C).fill(-1), from = new Array(R * C).fill(0);
  if (!(cur[src] & UP)) return { wet, from };
  wet[src] = 0;
  from[src] = UP;
  const q = [src];
  while (q.length) {
    const k = q.shift(), r = (k / C) | 0, c = k % C;
    for (const [bit, dc, dr, back] of WAYS) {
      if (!(cur[k] & bit)) continue;
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nc >= C || nr < 0 || nr >= R) continue;
      const nk = nr * C + nc;
      if (wet[nk] >= 0 || !(cur[nk] & back)) continue;
      wet[nk] = wet[k] + 1;
      from[nk] = back;
      q.push(nk);
    }
  }
  return { wet, from };
}
function solved(cur, C, R, src, flowers) {
  const { wet } = flow(cur, C, R, src);
  return flowers.every((k) => wet[k] >= 0);
}

export default class PipesGame extends Game {
  constructor(env) {
    super(env, { id: 'pipes', bg: '#4f8a3a' });
    this.level = 0;
    this.L = null;
  }

  init() {
    this.prog = this.load('progress', { stars: [] });
    this.env.hud.set([['level', 'Garden', 1], ['flowers', 'Watered', '0/0'], ['stars', 'Stars', this.totalStars()]]);
  }

  totalStars() {
    return this.prog.stars.reduce((a, b) => a + (b || 0), 0);
  }

  intro() {
    const going = this.L && !this.won;
    this.showLevels({
      kicker: 'Puzzle',
      title: 'Garden Pipes',
      steps: [
        '<b>Tap</b> a pipe to turn it a quarter turn.',
        'Join the pipes so water from the <b>tap</b> reaches <b>every flower pot</b>.',
        'Use as few taps as you can: close to the <b>par</b> earns 3 stars.',
      ],
      total: LEVELS,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
      extra: going ? [{ label: 'Keep playing', action: () => { this.state = 'play'; } }] : [],
    });
  }

  pauseNote() {
    return this.L ? `Garden ${this.level + 1} · ${this.L.name}` : '';
  }

  reset() {
    const L = makeLevel(this.level);
    this.L = L;
    this.C = L.C;
    this.R = L.R;
    this.cs = Math.floor(Math.min(72, 330 / L.C, 400 / L.R));
    this.gx = Math.round((this.W - L.C * this.cs) / 2);
    this.gy = Math.round(150 + (420 - L.R * this.cs) / 2);
    this.cur = L.start.slice();
    this.spin = new Array(L.R * L.C).fill(0);
    this.bloom = new Array(L.R * L.C).fill(-1);
    this.wetAt = new Array(L.R * L.C).fill(-1);
    this.taps = 0;
    this.won = 0;
    this.buttons = [
      { x: 10, y: 8, w: 84, h: 36, label: 'Gardens', color: 'rgba(30,60,20,0.75)', on: () => this.intro() },
      { x: 266, y: 8, w: 84, h: 36, label: 'Restart', color: 'rgba(30,60,20,0.75)', on: () => this.restart() },
    ];
    this.water(true);
    this.sync();
  }

  restart() {
    if (this.won) return;
    this.cur = this.L.start.slice();
    this.spin.fill(0);
    this.bloom.fill(-1);
    this.wetAt.fill(-1);
    this.taps = 0;
    this.water(true);
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('level', this.level + 1);
    hud.update('flowers', `${this.L.flowers.filter((k) => this.bloom[k] >= 0).length}/${this.L.flowers.length}`);
    hud.update('stars', this.totalStars());
  }

  // let the water run: cells it newly reaches fill one after another, out from the tap
  water(quiet) {
    const { C, R, src, flowers } = this.L;
    const { wet, from } = flow(this.cur, C, R, src);
    this.wet = wet;
    this.from = from;
    let fresh = 0;
    for (let k = 0; k < R * C; k++) {
      if (wet[k] < 0) {
        this.wetAt[k] = -1;
        this.bloom[k] = -1;
      } else if (this.wetAt[k] < 0) {
        this.wetAt[k] = this.t + (quiet ? 0 : wet[k] * 0.035);
      }
    }
    for (const k of flowers) {
      if (wet[k] >= 0 && this.bloom[k] < 0) {
        this.bloom[k] = this.wetAt[k] + 0.1;
        fresh++;
        if (!quiet) {
          const n = fresh;
          this.after(Math.max(0, this.bloom[k] - this.t), () => {
            this.sfx.good(n + 2);
            const [x, y] = this.centre(k);
            this.fx.burst(x, y - this.cs * 0.2, { count: 10, colors: ['#ffffff', this.L.colours[flowers.indexOf(k)]], speed: 90, life: 0.5, size: 2.5, gravity: 60 });
          });
        }
      }
    }
    this.sync();
    if (!quiet && flowers.every((k) => wet[k] >= 0)) this.win();
  }

  centre(k) {
    const r = (k / this.C) | 0, c = k % this.C;
    return [this.gx + (c + 0.5) * this.cs, this.gy + (r + 0.5) * this.cs];
  }

  down(p) {
    if (this.state !== 'play' || this.won) return;
    const c = Math.floor((p.x - this.gx) / this.cs), r = Math.floor((p.y - this.gy) / this.cs);
    if (c < 0 || c >= this.C || r < 0 || r >= this.R) return;
    const k = r * this.C + c;
    this.cur[k] = turn(this.cur[k]);
    this.spin[k] = Math.min(this.spin[k] + 1, 2);
    this.taps++;
    this.sfx.flip();
    this.env.haptic('tick');
    this.water(false);
  }

  win() {
    this.won = this.t;
    const { par } = this.L;
    // a turn too far costs 4 taps to come back round, so 3 stars allows one slip
    const stars = this.taps <= par + 4 ? 3 : this.taps <= par * 1.5 + 4 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS }, () => true);
    this.sync();
    const last = Math.max(...this.L.flowers.map((k) => this.bloom[k]));
    this.after(Math.max(0, last - this.t) + 0.35, () => {
      this.sfx.win();
      this.env.haptic('success');
      this.fx.burst(this.W / 2, this.gy + (this.R * this.cs) / 2, { count: 46, colors: [...this.L.colours, '#ffffff'], speed: 250, life: 1.1, size: 4, gravity: 140 });
    });
    const next = this.level + 1 < LEVELS, end = !next;
    this.after(Math.max(0, last - this.t) + 2, () => {
      this.state = 'over';
      this.env.overlay.show({
        kicker: `Garden ${this.level + 1} · ${this.L.name}`,
        title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        text: `${end ? 'Every garden is watered. What a green thumb!' : `All ${this.L.flowers.length} flowers are watered.`} ${this.taps} taps (par ${par}).`,
        buttons: [
          ...(next ? [{ label: 'Next garden', primary: true, action: () => { this.level++; this.begin(); } }] : []),
          { label: 'Play again', primary: !next, action: () => this.begin() },
          { label: 'All gardens', action: () => this.intro() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    });
  }

  update(dt) {
    if (!this.L) return;
    for (let k = 0; k < this.spin.length; k++) if (this.spin[k] > 0) this.spin[k] = Math.max(0, this.spin[k] - dt * 7);
  }

  /* ---------- drawing ---------- */
  draw(ctx) {
    const { W, H } = this;
    // lawn, with mown stripes
    this.fillScreen('#5a9a40');
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -this.ex - 40; x < W + this.ex + 40; x += 64) ctx.fillRect(x, -this.ey, 32, H + 2 * this.ey);
    // a picket fence along the top
    ctx.fillStyle = '#f2ead8';
    for (let x = -this.ex - 20; x < W + this.ex + 20; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 118);
      ctx.lineTo(x, 70);
      ctx.lineTo(x + 7, 62);
      ctx.lineTo(x + 14, 70);
      ctx.lineTo(x + 14, 118);
      ctx.fill();
    }
    ctx.fillRect(-this.ex, 80, W + 2 * this.ex, 6);
    ctx.fillRect(-this.ex, 104, W + 2 * this.ex, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(-this.ex, 118, W + 2 * this.ex, 6);
    if (!this.L) return;
    const { C, R, src } = this.L, cs = this.cs, gx = this.gx, gy = this.gy;
    // the wooden bed
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(gx - 10, gy - 6, C * cs + 20, R * cs + 20);
    ctx.fillStyle = '#9a6a3a';
    ctx.fillRect(gx - 12, gy - 12, C * cs + 24, R * cs + 24);
    ctx.fillStyle = '#b07c48';
    ctx.fillRect(gx - 12, gy - 12, C * cs + 24, 5);
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(gx - 2, gy - 2, C * cs + 4, R * cs + 4);
    // the soil squares and their pipes
    for (let k = 0; k < R * C; k++) this.drawCell(ctx, k);
    // the pots sit upright on top, whatever way their pipe turns
    this.L.flowers.forEach((k, i) => this.drawFlower(ctx, k, i));
    this.drawTap(ctx, gx + (src + 0.5) * cs, gy);
    // taps so far
    const y = gy + R * cs + 32;
    this.text(`Garden ${this.level + 1} · ${this.L.name}`, W / 2, y, { size: 15, color: '#ffffff', stroke: 'rgba(20,50,10,0.5)', lw: 4 });
    this.text(`Taps ${this.taps}  ·  Par ${this.L.par}`, W / 2, y + 23, { size: 14, color: 'rgba(255,255,255,0.92)', stroke: 'rgba(20,50,10,0.45)', lw: 4 });
    if (this.state === 'play' && !this.won && this.taps === 0) {
      this.text('Tap a pipe to turn it', W / 2, y + 45, { size: 13, color: 'rgba(255,255,255,0.85)' });
    }
    if (this.won) {
      const age = this.t - this.won;
      const k = easeOutBack(clamp((age - 0.6) / 0.45, 0, 1));
      if (k > 0) {
        ctx.save();
        ctx.translate(W / 2, gy + (R * cs) / 2);
        ctx.rotate(-0.05);
        ctx.scale(k, k);
        this.panel(-112, -26, 224, 52, 18, '#f4ffe8', '#4a8a2a');
        this.text('All watered!', 0, 1, { size: 26, color: '#2a6a1a' });
        ctx.restore();
      }
    }
  }

  drawCell(ctx, k) {
    const cs = this.cs, [x, y] = this.centre(k);
    const r = (k / this.C) | 0, c = k % this.C;
    // soil, a little darker where it's been watered
    const damp = this.wetAt[k] >= 0 && this.t >= this.wetAt[k];
    ctx.fillStyle = (r + c) % 2 ? '#6e4a2c' : '#74502f';
    ctx.fillRect(x - cs / 2, y - cs / 2, cs, cs);
    if (damp) {
      ctx.fillStyle = 'rgba(30,18,10,0.22)';
      ctx.fillRect(x - cs / 2, y - cs / 2, cs, cs);
    }
    ctx.fillStyle = 'rgba(255,230,190,0.08)';
    const h = (k * 2654435761) >>> 0;
    for (let i = 0; i < 4; i++) ctx.fillRect(x - cs / 2 + (((h >> (i * 5)) & 31) / 31) * (cs - 4), y - cs / 2 + (((h >> (i * 5 + 3)) & 31) / 31) * (cs - 4), 2.5, 2.5);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - cs / 2 + 0.5, y - cs / 2 + 0.5, cs - 1, cs - 1);
    // the pipe, turning into place
    const m = this.cur[k];
    const a = -this.spin[k] * (Math.PI / 2) * (1 - 0.15 * Math.sin(this.spin[k] * Math.PI));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    const wet = damp && this.spin[k] < 0.05;
    const isPot = this.L.flowers.includes(k);
    const arm = (d) => {
      // a line from the middle to this side (the turn above puts it right)
      const [, dc, dr] = WAYS[d];
      return [dc * cs * 0.5, dr * cs * 0.5];
    };
    const W1 = cs * 0.3, W2 = cs * 0.2;
    ctx.lineCap = 'butt';
    for (const pass of [0, 1, 2]) {
      ctx.strokeStyle = pass === 0 ? '#3a4448' : pass === 1 ? '#8a9ca4' : wet ? '#3aa8f0' : '#5e6e76';
      ctx.lineWidth = pass === 0 ? W1 + 3 : pass === 1 ? W1 : W2;
      ctx.beginPath();
      for (let d = 0; d < 4; d++) {
        if (!(m & WAYS[d][0])) continue;
        const [ex, ey] = arm(d);
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
      if (!isPot) this.circle(0, 0, (pass === 0 ? W1 + 3 : pass === 1 ? W1 : W2) * 0.62, ctx.strokeStyle);
    }
    // running water: little bright streaks moving the way it flows
    if (wet) {
      ctx.strokeStyle = 'rgba(200,240,255,0.85)';
      ctx.lineWidth = W2 * 0.35;
      ctx.setLineDash([cs * 0.08, cs * 0.16]);
      ctx.lineDashOffset = -this.t * cs * 0.9;
      for (let d = 0; d < 4; d++) {
        const bit = WAYS[d][0];
        if (!(m & bit)) continue;
        const [ex, ey] = arm(d);
        ctx.beginPath();
        if (bit === this.from[k]) { ctx.moveTo(ex, ey); ctx.lineTo(0, 0); } else { ctx.moveTo(0, 0); ctx.lineTo(ex, ey); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // water spilling out of any open end
      const rr = (k / this.C) | 0, cc = k % this.C;
      for (let d = 0; d < 4; d++) {
        const [bit, dc, dr, back] = WAYS[d];
        if (!(m & bit) || (k === this.L.src && bit === UP)) continue;
        const nc = cc + dc, nr = rr + dr;
        const open = nc < 0 || nc >= this.C || nr < 0 || nr >= this.R || !(this.cur[nr * this.C + nc] & back);
        if (!open) continue;
        const [ex, ey] = arm(d);
        for (let i = 0; i < 3; i++) {
          const f = (this.t * 1.6 + i / 3) % 1;
          ctx.globalAlpha = 1 - f;
          this.circle(ex * (1 + f * 0.25) + Math.sin(i * 2.1) * cs * 0.05, ey * (1 + f * 0.25) + Math.cos(i * 1.7) * cs * 0.05, cs * 0.05 * (1 + f), '#7ad0ff');
        }
        ctx.globalAlpha = 1;
      }
    }
    // the metal bands where pipes join the edge of a square
    ctx.fillStyle = '#4a5a62';
    for (let d = 0; d < 4; d++) {
      if (!(m & WAYS[d][0])) continue;
      const [ex, ey] = arm(d);
      ctx.save();
      ctx.translate(ex * 0.86, ey * 0.86);
      ctx.rotate(Math.atan2(ey, ex));
      ctx.fillRect(-cs * 0.035, -W1 * 0.62, cs * 0.07, W1 * 1.24);
      ctx.restore();
    }
    ctx.restore();
  }

  drawFlower(ctx, k, i) {
    const cs = this.cs, [x, y] = this.centre(k);
    const col = this.L.colours[i];
    const b = this.bloom[k];
    const open = b >= 0 ? easeOutBack(clamp((this.t - b) / 0.6, 0, 1)) : 0;
    const s = cs / 60;
    ctx.save();
    ctx.translate(x, y + 6 * s);
    // the stem: droops when thirsty, stands up when watered
    const droop = (1 - open) * 0.9;
    const sway = Math.sin(this.t * 1.8 + i) * 0.06 * open;
    const tipX = Math.sin(droop + sway) * 14 * s, tipY = -10 * s - Math.cos(droop + sway) * 14 * s;
    ctx.strokeStyle = open > 0.05 ? '#3a8a2a' : '#7a8a4a';
    ctx.lineWidth = 2.6 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -8 * s);
    ctx.quadraticCurveTo(0, -18 * s, tipX, tipY);
    ctx.stroke();
    // two leaves
    ctx.fillStyle = open > 0.05 ? '#4aa83a' : '#8a9a5a';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sd * 5 * s, -13 * s, 5 * s, 2.2 * s, sd * (0.5 + droop * 0.5), 0, TAU);
      ctx.fill();
    }
    // the flower: a closed, faded bud, opening into petals
    ctx.translate(tipX, tipY);
    if (open < 0.05) {
      ctx.rotate(droop);
      ctx.fillStyle = '#9a8a6a';
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 3.4 * s, 5 * s, 0, 0, TAU);
      ctx.fill();
    } else {
      const pr = (4 + 4 * open) * s;
      ctx.fillStyle = col;
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * TAU + i;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * pr * 0.75, Math.sin(a) * pr * 0.75, pr * 0.62, pr * 0.42, a, 0, TAU);
        ctx.fill();
      }
      this.circle(0, 0, pr * 0.42, '#ffd84a', 'rgba(120,80,0,0.35)', 1);
    }
    ctx.restore();
    // the pot
    ctx.save();
    ctx.translate(x, y + 6 * s);
    ctx.fillStyle = '#c8643a';
    ctx.beginPath();
    ctx.moveTo(-10 * s, -8 * s);
    ctx.lineTo(10 * s, -8 * s);
    ctx.lineTo(7.5 * s, 10 * s);
    ctx.lineTo(-7.5 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e07a4a';
    ctx.fillRect(-11.5 * s, -11 * s, 23 * s, 5 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(-7.5 * s, 4 * s, 15 * s, 2 * s);
    ctx.restore();
  }

  drawTap(ctx, x, gy) {
    const s = this.cs / 60;
    // a pipe coming over the edge of the bed, and the brass tap on it
    ctx.fillStyle = '#5e6e76';
    ctx.fillRect(x - 6, gy - 44, 12, 34);
    ctx.fillStyle = '#c89a3a';
    ctx.beginPath();
    ctx.ellipse(x, gy - 44, 14, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8c060';
    ctx.fillRect(x - 3, gy - 64, 6, 18);
    ctx.fillRect(x - 13, gy - 66, 26, 5);
    this.circle(x, gy - 64, 4, '#e8c060');
    // water pouring in, or dripping onto the soil when the pipe below isn't turned to catch it
    const on = this.cur[this.L.src] & UP;
    if (on) {
      ctx.fillStyle = 'rgba(90,190,255,0.85)';
      ctx.fillRect(x - 3.5 * s, gy - 10, 7 * s, 12);
    } else {
      const f = (this.t * 1.3) % 1;
      this.circle(x, gy - 8 + f * 20, 2.6, '#7ad0ff');
    }
  }
}
