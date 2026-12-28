// curl.js — Stone Slide
// Curling against the computer. Drag on the ice to put the broom where you want to aim, pick which way the stone
// curls, set the weight (how hard), and throw. Nobody throws perfectly, so while the stone slides you rub the
// screen to sweep: a swept stone slides farther and curls less. Four stones each per end, three ends; after every
// end only the team with the stone nearest the middle scores, one point for each stone nearer than the other
// team's best.
import { Game, TAU, clamp, lerp, rand, easeOutBack, roundRectPath, FONT } from './kit.js';

// the sheet, in pixels: the middle of the house (the tee) is at 0, and the stone is thrown from far down the ice
const HR = 115; // the house: the 12-foot circle
const SR = 11; // a stone
const HALF = 150; // half the sheet's width
const BACK = -HR; // the back line touches the back of the house
const BOARD = -HR - 100; // the end of the ice
const HOG = 403; // a stone has to get all the way past this line
const RELEASE = 1300;
const AF = 100; // how fast the ice slows a stone
const KC = 20; // how strongly a turning stone curls
const E = 0.9; // how bouncy granite is
const DT = 1 / 120;
const ENDS = 3;
const PER = 4; // stones for each team in an end
const HOUSE_CAM = -200; // the camera when looking at the house
export { HR, SR, HALF, HOG, RELEASE };
const TEAMS = [
  { name: 'You', handle: '#e2383c', dark: '#8a1418' },
  { name: 'CPU', handle: '#f4c430', dark: '#8a6a0a' },
];
// the weight slider, turned into how far the stone slides if it hits nothing
const WEIGHT = [[0, 960], [0.3, 1150], [0.72, 1425], [1, 2600]];
export function slideFor(w) {
  for (let i = 1; i < WEIGHT.length; i++) {
    const [a, da] = WEIGHT[i - 1], [b, db] = WEIGHT[i];
    if (w <= b) return lerp(da, db, (w - a) / (b - a));
  }
  return WEIGHT[WEIGHT.length - 1][1];
}
const weightName = (w) => (w < 0.3 ? 'Guard' : w < 0.72 ? 'Draw' : 'Takeout');
const FACTS = [
  'Curling began on frozen ponds in Scotland about 500 years ago.',
  'Before a game, the ice is sprinkled with water drops called pebble. They freeze into tiny bumps the stone rides on.',
  'A curling stone is made of granite and weighs up to 20 kg (44 lb).',
  'Most Olympic stones are cut from granite found on Ailsa Craig, a tiny island off the coast of Scotland.',
  'The last stone of an end is called the hammer. Having it is a big advantage.',
  'A stone turning clockwise curls to the right; anticlockwise curls to the left.',
];

// how much a stone curls at speed v: a little while it's fast, more as it slows down
const curlAt = (v) => 0.25 + 0.75 * clamp(1 - v / 650, 0, 1);

// Move every stone on by dt. The stone being swept slows less and curls less. Returns where stones hit each other.
export function step(S, dt, swept = null, sweep = 0) {
  const hits = [];
  for (const s of S) {
    if (!s.vx && !s.vy) continue;
    const v = Math.hypot(s.vx, s.vy);
    const sw = s === swept ? sweep : 0;
    const dec = AF * (1 - 0.12 * sw) * dt;
    if (v <= dec) {
      s.vx = s.vy = 0;
      continue;
    }
    const ux = s.vx / v, uy = s.vy / v, nv = v - dec;
    // the curl pushes sideways, to the right of the way it's going for a clockwise stone
    const lat = s.spin * KC * curlAt(v) * (1 - 0.6 * sw) * dt;
    const vx = ux * nv - uy * lat, vy = uy * nv + ux * lat, k = nv / Math.hypot(vx, vy);
    s.vx = vx * k;
    s.vy = vy * k;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.spin * dt * 1.8;
    // the boards at the end and sides stop a stone that's already out of play
    if (s.y < BOARD + SR) {
      s.y = BOARD + SR;
      s.vx = s.vy = 0;
    }
    if (Math.abs(s.x) > HALF + 12) {
      s.x = Math.sign(s.x) * (HALF + 12);
      s.vx = s.vy = 0;
    }
  }
  for (let i = 0; i < S.length; i++) {
    const a = S[i];
    if (a.out) continue;
    for (let j = i + 1; j < S.length; j++) {
      const b = S[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * SR * SR) continue;
      const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d, over = (2 * SR - d) / 2;
      a.x -= nx * over;
      a.y -= ny * over;
      b.x += nx * over;
      b.y += ny * over;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const slow = Math.hypot(a.vx, a.vy) < Math.hypot(b.vx, b.vy) ? a : b;
      const jv = ((1 + E) / 2) * rel;
      a.vx -= jv * nx;
      a.vy -= jv * ny;
      b.vx += jv * nx;
      b.vy += jv * ny;
      slow.spin *= 0.15; // the stone that was hit only turns a little
      a.hit = b.hit = true;
      hits.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: rel });
    }
  }
  // a stone touching the side line, or all the way past the back line, is out of play
  for (const s of S) {
    if (!s.out && (Math.abs(s.x) > HALF - SR || s.y + SR < BACK)) s.out = 1;
  }
  return hits;
}
const moving = (S) => S.some((s) => s.vx || s.vy);

// who scores: the team with the stone nearest the tee, one point for each of its stones nearer than the other
// team's nearest (only stones touching the house count)
export function scoreEnd(S) {
  const inH = S.filter((s) => !s.out && Math.hypot(s.x, s.y) <= HR + SR)
    .map((s) => ({ s, d: Math.hypot(s.x, s.y) }))
    .sort((a, b) => a.d - b.d);
  if (!inH.length) return { team: -1, pts: 0, counting: [] };
  const team = inH[0].s.team;
  const other = inH.find((o) => o.s.team !== team);
  const counting = inH.filter((o) => o.s.team === team && (!other || o.d < other.d)).map((o) => o.s);
  return { team, pts: counting.length, counting };
}

// a stone leaving the thrower's hand towards the broom at (bx, 0)
export function launch(team, bx, w, spin, errW = 0, errA = 0) {
  const v0 = Math.sqrt(2 * AF * slideFor(w) * (1 + errW));
  const a = Math.atan2(bx, RELEASE) + errA;
  return { team, x: 0, y: RELEASE, vx: v0 * Math.sin(a), vy: -v0 * Math.cos(a), spin, rot: rand(0, TAU), out: 0, hit: false, thrown: true };
}

// play a throw out to the end without anyone sweeping; returns the stones as they finish and the thrown stone's path
export function playOut(S0, t, keepPath) {
  const S = S0.filter((s) => !s.out).map((s) => ({ ...s, thrown: false, hit: false }));
  const me = { ...t };
  S.push(me);
  const path = [];
  let contact = null;
  for (let n = 0; n < 3000 && moving(S); n++) {
    const hits = step(S, DT);
    if (hits.length && !contact) contact = { x: me.x, y: me.y };
    if (keepPath && !contact && n % 6 === 0) path.push([me.x, me.y]);
  }
  if (!me.hit && me.y + SR >= HOG) me.out = 1; // it never got past the hog line
  return { S, me, path, contact };
}

export default class CurlGame extends Game {
  constructor(env) {
    super(env, { id: 'curl', bg: '#e8f2f8' });
    this.stones = [];
    this.camY = HOUSE_CAM;
    this.phase = 'none';
  }

  init() {
    this.env.hud.set([['end', 'End', `1/${ENDS}`], ['you', 'You', 0], ['cpu', 'CPU', 0]]);
  }

  intro() {
    this.showIntro({
      kicker: 'Sports',
      title: 'Stone Slide',
      steps: [
        '<b>Drag</b> on the ice to aim the broom, pick which way the stone <b>curls</b>, set the <b>weight</b>, then <b>Throw</b>.',
        'Nobody throws perfectly. While it slides, <b>rub the screen fast</b> to sweep: a swept stone goes farther and curls less.',
        'After 8 stones, only the stones <b>nearest the middle</b> score. 3 ends against the computer: most points wins.',
      ],
      play: 'Slide the first stone',
    });
  }

  pauseNote() {
    if (!this.pts) return '';
    return `End ${Math.min(this.end + 1, ENDS)} · You ${this.pts[0]} – ${this.pts[1]} CPU`;
  }

  reset() {
    this.end = 0;
    this.pts = [0, 0];
    this.ends = [];
    this.hammer = 0; // you throw last in the first end
    this.w = 0.52;
    this.bx = -76;
    this.spin = 1;
    this.facts = FACTS.slice().sort(() => Math.random() - 0.5);
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.thrown = 0;
    this.result = null;
    this.camY = HOUSE_CAM;
    this.env.hud.update('end', this.end >= ENDS ? 'Extra' : `${this.end + 1}/${ENDS}`);
    this.env.hud.update('you', this.pts[0]);
    this.env.hud.update('cpu', this.pts[1]);
    this.nextTurn();
  }

  // whose turn: the team without the hammer throws first, then you take turns
  get turn() {
    return (this.thrown % 2 === 0 ? 1 - this.hammer : this.hammer);
  }
  left(team) {
    const done = Math.floor(this.thrown / 2) + (this.thrown % 2 === 1 && team === 1 - this.hammer ? 1 : 0);
    return PER - done;
  }

  nextTurn() {
    this.cur = null;
    this.sweep = 0;
    this.sweepAcc = 0;
    if (this.turn === 0) {
      this.phase = 'aim';
      this.buttons = [
        { x: 14, y: 590, w: 100, h: 40, label: '← Curl', color: 'rgba(20,40,70,0.78)', lit: this.spin < 0, on: () => this.setSpin(-1) },
        { x: 120, y: 590, w: 100, h: 40, label: 'Curl →', color: 'rgba(20,40,70,0.78)', lit: this.spin > 0, on: () => this.setSpin(1) },
        { x: 228, y: 590, w: 118, h: 40, label: 'Throw', color: '#e2383c', on: () => this.throwMine() },
      ];
      this.aimPath();
    } else {
      this.phase = 'think';
      this.buttons = [];
      this.think();
    }
  }

  setSpin(s) {
    this.spin = s;
    this.buttons[0].lit = s < 0;
    this.buttons[1].lit = s > 0;
    this.aimPath();
  }

  // the path your throw would take if it left your hand perfectly
  aimPath() {
    this.plan = playOut(this.stones, launch(0, this.bx, this.w, this.spin), true);
  }

  throwMine() {
    if (this.phase !== 'aim') return;
    const P = this.plan;
    this.want = P && !P.contact && !P.me.out ? { x: P.me.x, y: P.me.y } : null;
    this.release(launch(0, this.bx, this.w, this.spin, rand(-0.028, 0.028), rand(-0.0045, 0.0045)), null);
  }

  release(t, intent) {
    this.buttons = [];
    this.cur = t;
    this.intent = intent;
    this.stones.push(t);
    this.phase = 'run';
    this.settle = 0;
    this.ghost = null;
    this.ghostT = 0;
    this.rumble = 0;
    this.sfx.whoosh();
    this.env.haptic('light');
  }

  /* ---------- the computer's turn ---------- */
  // try lots of throws in its head, a few each frame, and keep the best
  think() {
    const C = [];
    for (const spin of [-1, 1]) {
      for (let bx = -120; bx <= 120; bx += 12) {
        for (const w of [0.2, 0.42, 0.5, 0.56, 0.62, 0.68, 0.86, 0.97]) C.push({ bx, w, spin });
      }
    }
    this.ai = { C, i: 0, best: [], t: 0 };
  }

  value(S) {
    const r = scoreEnd(S);
    let v = r.team === 1 ? r.pts * 10 : r.team === 0 ? -r.pts * 10 : 0;
    for (const s of S) {
      if (s.out) continue;
      const d = Math.hypot(s.x, s.y);
      if (d <= HR + SR) v += (s.team === 1 ? 2 : -2.4) * (1 - d / (HR + SR + 20));
      else if (s.y > HR && s.y < HOG - 60 && Math.abs(s.x) < 70) v += s.team === 1 ? 0.5 : -0.3;
    }
    return v;
  }

  thinkStep(dt) {
    const A = this.ai;
    A.t += dt;
    const t0 = performance.now();
    for (; A.i < A.C.length && performance.now() - t0 < 7; A.i++) {
      const c = A.C[A.i];
      const res = playOut(this.stones, launch(1, c.bx, c.w, c.spin), false);
      A.best.push({ c, v: this.value(res.S) + rand(0, 0.6), stop: res.contact ? null : { x: res.me.x, y: res.me.y } });
    }
    if (A.i >= A.C.length && A.t > 0.9) {
      A.best.sort((a, b) => b.v - a.v);
      const pick = A.best[Math.random() < 0.7 ? 0 : Math.min(A.best.length - 1, (Math.random() * 3) | 0)];
      const { bx, w, spin } = pick.c;
      this.ai = null;
      this.release(launch(1, bx, w, spin, rand(-0.035, 0.035), rand(-0.006, 0.006)), pick.stop);
    }
  }

  /* ---------- input ---------- */
  down(p) {
    if (this.state !== 'play') return;
    if (this.phase === 'aim') {
      if (p.y >= 520 && p.y < 584) this.grab = 'weight';
      else if (p.y < 505) this.grab = 'broom';
      else this.grab = null;
      this.aimAt(p);
    } else if (this.phase === 'run') {
      this.last = p;
    }
  }

  aimAt(p) {
    if (this.grab === 'weight') {
      this.w = clamp((p.x - 30) / 300, 0, 1);
      this.aimPath();
    } else if (this.grab === 'broom') {
      this.bx = clamp(p.x - this.W / 2, -HALF + 8, HALF - 8);
      this.aimPath();
    }
  }

  move(p) {
    if (this.phase === 'aim') {
      this.aimAt(p);
    } else if (this.phase === 'run' && this.last) {
      this.sweepAcc += Math.hypot(p.x - this.last.x, p.y - this.last.y);
      this.last = p;
    }
  }

  up() {
    this.grab = null;
    this.last = null;
  }

  key(e) {
    if (this.phase === 'run' && (e.key === ' ' || e.key === 'ArrowUp')) {
      this.sweepAcc += 140;
      e.preventDefault();
    } else if (this.phase === 'aim') {
      if (e.key === 'ArrowLeft') this.bx = Math.max(-HALF + 8, this.bx - 4);
      else if (e.key === 'ArrowRight') this.bx = Math.min(HALF - 8, this.bx + 4);
      else if (e.key === 'ArrowUp') this.w = Math.min(1, this.w + 0.02);
      else if (e.key === 'ArrowDown') this.w = Math.max(0, this.w - 0.02);
      else if (e.key === 'Enter' || e.key === ' ') return this.throwMine();
      else return;
      this.aimPath();
    }
  }

  /* ---------- the stone sliding ---------- */
  update(dt) {
    if (this.state !== 'play') return;
    if (this.phase === 'think' && this.ai) this.thinkStep(dt);
    if (this.phase === 'run') this.run(dt);
    if (this.phase === 'endshow') {
      this.showT += dt;
      if (this.showT > 4.2) this.afterEnd();
    }
    // the camera follows the thrown stone, then settles on the house
    const goal = this.phase === 'run' && this.cur ? Math.max(HOUSE_CAM, this.cur.y - 400) : HOUSE_CAM;
    this.camY += (goal - this.camY) * (1 - Math.exp(-dt * (this.phase === 'run' ? 7 : 3)));
  }

  run(dt) {
    const me = this.cur;
    const mine = me.team === 0;
    // sweeping: how fast you're rubbing the screen
    if (mine) {
      const target = clamp(this.sweepAcc / dt / 1100, 0, 1);
      this.sweepAcc = 0;
      this.sweep += (target - this.sweep) * (1 - Math.exp(-dt * (target > this.sweep ? 14 : 5)));
    }
    // where it would stop with no more sweeping
    this.ghostT -= dt;
    if (this.ghostT <= 0 && (me.vx || me.vy)) {
      this.ghostT = 0.12;
      const others = this.stones.filter((s) => s !== me);
      const g = playOut(others, me, false);
      this.ghost = g.contact ? null : { x: g.me.x, y: g.me.y, out: g.me.out };
      // the computer's sweepers sweep when their stone looks short of where it wanted to go
      if (!mine) this.sweep = this.intent && this.ghost && this.ghost.y > this.intent.y + 6 ? 1 : 0;
    }
    if (this.sweep > 0.15 && (me.vx || me.vy)) {
      this.rubT = (this.rubT || 0) - dt;
      if (this.rubT <= 0) {
        this.rubT = 0.09 - this.sweep * 0.04;
        this.sfx.rub();
      }
    }
    // the granite rumble
    this.rumble -= dt;
    const sp = Math.hypot(me.vx, me.vy);
    if (this.rumble <= 0 && sp > 60) {
      this.rumble = 1.1;
      this.sfx.roll(clamp(sp / 700, 0, 1));
    }
    const fast = mine ? 1 : 1.5;
    let n = Math.round((dt * fast) / DT);
    if (n < 1) n = 1;
    for (let i = 0; i < n; i++) {
      const hits = step(this.stones, DT, me, this.sweep);
      for (const h of hits) {
        if (h.p > 40) {
          this.sfx.thud();
          this.shake.add(Math.min(6, h.p / 80));
          this.env.haptic(h.p > 200 ? 'medium' : 'light');
        } else {
          this.sfx.snap();
        }
        this.fx.burst(this.W / 2 + h.x, h.y - this.camY, { count: 8, colors: ['#ffffff', '#cfe6f4'], speed: 60 + h.p * 0.2, life: 0.4, size: 2.5, gravity: 0 });
      }
    }
    if (!moving(this.stones)) {
      this.settle += dt;
      if (this.settle > 0.6) this.settled();
    }
  }

  settled() {
    const me = this.cur;
    if (!me.hit && me.y + SR >= HOG && !me.out) {
      me.out = 1;
      this.fx.text('Hogged: it must pass the line', this.W / 2, 470, { color: '#2a3a5a', size: 16, life: 1.6, vy: -20 });
    }
    for (const s of this.stones) s.thrown = false;
    this.stones = this.stones.filter((s) => !s.out);
    this.cur = null;
    this.ghost = null;
    this.thrown++;
    if (this.thrown >= PER * 2) this.scoreIt();
    else this.after(0.35, () => this.nextTurn());
    this.phase = this.thrown >= PER * 2 ? 'endshow' : 'wait';
  }

  scoreIt() {
    const r = scoreEnd(this.stones);
    this.result = r;
    this.showT = 0;
    if (r.team >= 0) this.pts[r.team] += r.pts;
    this.ends.push(r.team === 0 ? r.pts : r.team === 1 ? -r.pts : 0);
    this.env.hud.update('you', this.pts[0]);
    this.env.hud.update('cpu', this.pts[1]);
    this.fact = this.facts[this.end % this.facts.length];
    if (r.team === 0) {
      this.sfx.cheer();
      this.sfx.good(r.pts + 3);
      this.env.haptic('success');
    } else if (r.team === 1) {
      this.sfx.bad();
    } else {
      this.sfx.ui();
    }
  }

  afterEnd() {
    const r = this.result;
    // the team that scores throws first next end, so the other team gets the hammer; nobody scoring keeps it
    if (r.team >= 0) this.hammer = 1 - r.team;
    this.end++;
    const tied = this.pts[0] === this.pts[1];
    if (this.end >= ENDS && (!tied || this.end >= ENDS + 2)) return this.finish();
    if (this.end >= ENDS) this.env.toast('Tied! Extra end');
    this.startEnd();
  }

  finish() {
    this.phase = 'done';
    const [a, b] = this.pts;
    const won = a > b, tie = a === b;
    const prev = this.best() || { wins: 0, played: 0, margin: 0 };
    const rec = { wins: prev.wins + (won ? 1 : 0), played: prev.played + 1, margin: Math.max(prev.margin, won ? a - b : 0) };
    this.saveBest(rec, () => true);
    if (won) this.sfx.win();
    else if (!tie) this.sfx.lose();
    this.gameOver({
      kicker: 'Final score',
      title: won ? 'You win!' : tie ? 'A tie!' : 'The computer wins',
      badge: won && a - b > prev.margin ? 'Biggest win yet' : '',
      stats: [['You', a], ['CPU', b], ['Ends', this.ends.map((e) => (e > 0 ? `+${e}` : e < 0 ? `−${-e}` : '0')).join('  ')], ['Games won', `${rec.wins} of ${rec.played}`]],
    }, 0.6);
  }

  /* ---------- drawing ---------- */
  sx(x) {
    return this.W / 2 + x;
  }
  sy(y) {
    return y - this.camY;
  }

  draw(ctx) {
    const { W, H } = this;
    const top = this.camY - this.ey, bot = this.camY + H + this.ey;
    // the boards beside the ice
    this.fillScreen('#3a4a5e');
    const x0 = this.sx(-HALF), x1 = this.sx(HALF);
    ctx.fillStyle = '#eaf3f9';
    ctx.fillRect(x0, this.sy(Math.max(BOARD, top)), x1 - x0, this.sy(bot) - this.sy(Math.max(BOARD, top)));
    if (BOARD > top) {
      ctx.fillStyle = '#2a3646';
      ctx.fillRect(x0 - 10, this.sy(BOARD) - 14, x1 - x0 + 20, 14);
    }
    ctx.fillStyle = '#5a6a80';
    ctx.fillRect(x0 - 10, -this.ey, 10, H + 2 * this.ey);
    ctx.fillRect(x1, -this.ey, 10, H + 2 * this.ey);
    // pebble: tiny frozen drops all over the ice
    ctx.fillStyle = 'rgba(150,190,220,0.35)';
    const cell = 22;
    for (let gy = Math.floor(Math.max(BOARD, top) / cell); gy * cell < bot; gy++) {
      for (let gx = Math.floor(-HALF / cell); gx * cell < HALF; gx++) {
        let h = Math.imul(gx * 73856093 ^ gy * 19349663, 2654435761) >>> 0;
        for (let k = 0; k < 2; k++) {
          const px = gx * cell + (h & 31) * (cell / 32), py = gy * cell + ((h >> 5) & 31) * (cell / 32);
          h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
          if (px > -HALF && px < HALF) ctx.fillRect(this.sx(px), this.sy(py), 1.6, 1.6);
        }
      }
    }
    this.drawHouse(ctx);
    // lines: centre line, tee line, back line, hog line, and the hack at the throwing end
    ctx.strokeStyle = 'rgba(30,40,60,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(this.sx(0), this.sy(Math.max(BOARD, top)));
    ctx.lineTo(this.sx(0), this.sy(RELEASE + 140));
    for (const y of [0, BACK]) {
      ctx.moveTo(x0, this.sy(y));
      ctx.lineTo(x1, this.sy(y));
    }
    ctx.stroke();
    ctx.fillStyle = '#d0383c';
    for (const y of [HOG, RELEASE - 4]) ctx.fillRect(x0, this.sy(y) - 2.5, x1 - x0, 5);
    ctx.fillStyle = '#1e2430';
    ctx.fillRect(this.sx(-16), this.sy(RELEASE + 130), 11, 18);
    ctx.fillRect(this.sx(5), this.sy(RELEASE + 130), 11, 18);
    if (this.phase === 'aim') this.drawAim(ctx);
    // where the stone would stop with no more sweeping
    if (this.phase === 'run' && this.ghost && !this.ghost.out && this.cur.team === 0) {
      const gx = this.sx(this.ghost.x), gy = this.sy(this.ghost.y);
      ctx.setLineDash([4, 4]);
      this.circle(gx, gy, SR, null, 'rgba(30,50,90,0.6)', 2);
      ctx.setLineDash([]);
    }
    // the counting stones glow after an end
    const glow = this.phase === 'endshow' && this.result ? this.result.counting : [];
    for (const s of this.stones) {
      if (glow.includes(s)) this.circle(this.sx(s.x), this.sy(s.y), SR + 5 + Math.sin(this.t * 6) * 1.5, 'rgba(255,240,140,0.75)');
    }
    for (const s of this.stones) this.drawStone(ctx, s);
    if (this.cur && this.sweep > 0.05 && (this.cur.vx || this.cur.vy)) this.drawBrooms(ctx, this.cur);
    this.drawPanel(ctx);
  }

  drawHouse(ctx) {
    const x = this.sx(0), y = this.sy(0);
    this.circle(x, y, HR, '#3b78d6');
    this.circle(x, y, (HR * 2) / 3, '#f2f7fb');
    this.circle(x, y, HR / 3, '#dc4044');
    this.circle(x, y, HR / 12, '#f2f7fb');
    // the rings are painted under the ice, so they look a little frosty
    this.circle(x, y, HR, 'rgba(234,243,249,0.18)');
  }

  drawStone(ctx, s) {
    const x = this.sx(s.x), y = this.sy(s.y);
    if (y < -30 || y > this.H + 30) return;
    ctx.globalAlpha = s.out ? 0.45 : 1;
    ctx.fillStyle = 'rgba(20,40,70,0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + 2.5, SR, SR * 0.95, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(x - SR * 0.35, y - SR * 0.4, 1, x, y, SR);
    g.addColorStop(0, '#b8bec6');
    g.addColorStop(1, '#6a717b');
    this.circle(x, y, SR, g, '#3e434c', 1.4);
    this.circle(x, y, SR * 0.72, null, 'rgba(255,255,255,0.22)', 1);
    const T = TEAMS[s.team];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s.rot);
    ctx.fillStyle = T.handle;
    ctx.strokeStyle = T.dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    roundRectPath(ctx, -SR * 0.78, -SR * 0.24, SR * 1.4, SR * 0.48, SR * 0.24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    this.circle(x, y, SR * 0.2, T.dark);
    ctx.globalAlpha = 1;
  }

  // two sweepers' brushes working the ice just in front of the stone
  drawBrooms(ctx, s) {
    const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
    const T = TEAMS[s.team];
    for (const side of [-1, 1]) {
      const ahead = SR + 12 + (side > 0 ? 9 : 0);
      const wig = side * 3 + Math.sin(this.t * 26 + side) * 7 * this.sweep;
      const px = s.x + ux * ahead - uy * wig, py = s.y + uy * ahead + ux * wig;
      const x = this.sx(px), y = this.sy(py);
      ctx.strokeStyle = T.dark;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + side * 30, y + 26);
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
      ctx.fillStyle = '#20252e';
      ctx.fillRect(-9, -3, 18, 6);
      ctx.fillStyle = T.handle;
      ctx.fillRect(-9, -3, 18, 2);
      ctx.restore();
      if (Math.random() < this.sweep * 0.5) this.fx.burst(x, y, { count: 1, color: '#ffffff', speed: 40, life: 0.3, size: 2, gravity: 0 });
    }
  }

  drawAim(ctx) {
    const P = this.plan;
    // the broom you aim at
    const bx = this.sx(this.bx), by = this.sy(0);
    ctx.strokeStyle = 'rgba(40,60,100,0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(this.sx(0), this.sy(RELEASE));
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + 26, by + 34);
    ctx.stroke();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.3);
    ctx.fillStyle = '#20252e';
    ctx.fillRect(-12, -5, 24, 10);
    ctx.fillStyle = '#e2383c';
    ctx.fillRect(-12, -5, 24, 3);
    ctx.restore();
    // where a perfect throw goes
    if (P) {
      ctx.fillStyle = 'rgba(226,56,60,0.75)';
      for (let i = 0; i < P.path.length; i++) {
        const [x, y] = P.path[i];
        const s = this.sy(y);
        if (s < -10 || s > this.H) continue;
        ctx.beginPath();
        ctx.arc(this.sx(x), s, 1.8, 0, TAU);
        ctx.fill();
      }
      const end = P.contact || (P.me.out ? null : P.me);
      if (end) {
        ctx.setLineDash([4, 4]);
        this.circle(this.sx(end.x), this.sy(end.y), SR, 'rgba(226,56,60,0.12)', 'rgba(226,56,60,0.8)', 2);
        ctx.setLineDash([]);
      }
    }
  }

  // stones left, the turn, and the controls
  drawPanel(ctx) {
    const { W } = this;
    const R = this.result;
    // stones still to throw, each side of the top
    for (const team of [0, 1]) {
      const n = this.left(team);
      for (let i = 0; i < PER; i++) {
        const x = team === 0 ? 42 + i * 14 : W - 42 - i * 14;
        ctx.globalAlpha = i < n ? 1 : 0.22;
        this.circle(x, 18, 6, '#8a919b', '#3e434c', 1);
        this.panel(x - 4, 16.5, 8, 3, 1.5, TEAMS[team].handle);
        ctx.globalAlpha = 1;
      }
      this.text(team === 0 ? 'You' : 'CPU', team === 0 ? 36 : W - 36, 34, { size: 11, color: '#1e2a40', align: team === 0 ? 'left' : 'right' });
    }
    if (this.hammer !== undefined) {
      this.text(`Hammer: ${this.hammer === 0 ? 'you' : 'CPU'}`, W / 2, 16, { size: 11, color: 'rgba(30,42,64,0.7)' });
    }
    if (this.phase === 'aim') {
      ctx.fillStyle = 'rgba(14,26,48,0.62)';
      ctx.fillRect(-this.ex, 510, W + 2 * this.ex, 140 + this.ey);
      // the weight slider
      const zones = [[0, 0.3, 'Guard'], [0.3, 0.72, 'Draw'], [0.72, 1, 'Takeout']];
      for (const [a, b, name] of zones) {
        this.panel(30 + a * 300 + 1, 548, (b - a) * 300 - 2, 10, 5, name === weightName(this.w) ? '#ffffff' : 'rgba(255,255,255,0.3)');
        this.text(name, 30 + ((a + b) / 2) * 300, 534, { size: 12, color: name === weightName(this.w) ? '#ffffff' : 'rgba(255,255,255,0.6)' });
      }
      const kx = 30 + this.w * 300;
      this.circle(kx, 553, 12, '#e2383c', '#ffffff', 2.5);
      this.text(`Your stone · ${this.left(0)} left`, W / 2, 40, { size: 16, color: '#1e2a40' });
      if (this.thrown < 2 && this.end === 0) this.text('Drag the ice to move the broom', W / 2, 62, { size: 12, color: 'rgba(30,42,64,0.75)' });
    } else if (this.phase === 'think') {
      this.text('The computer is lining up…', W / 2, 40, { size: 15, color: '#1e2a40' });
    } else if (this.phase === 'run' && this.cur) {
      const mine = this.cur.team === 0;
      const g = this.ghost;
      if (mine && (this.cur.vx || this.cur.vy)) {
        const want = this.want;
        const short = want && g && !g.out && g.y > want.y + 6;
        const heavy = want && g && (g.out || g.y < want.y - 14);
        const msg = this.sweep > 0.6 ? 'Hurry hard!' : short ? 'Short! Rub to sweep!' : heavy ? (g.out ? 'Too heavy!' : 'A bit heavy: no sweeping') : 'Rub the screen to sweep';
        this.text(msg, W / 2, 600, { size: this.sweep > 0.6 ? 26 : 18, color: '#ffffff', stroke: 'rgba(14,26,48,0.6)', lw: 5 });
        this.panel(90, 618, 180, 8, 4, 'rgba(14,26,48,0.35)');
        this.panel(90, 618, 180 * this.sweep, 8, 4, '#7ad0ff');
      } else if (!mine && this.sweep > 0.5 && (this.cur.vx || this.cur.vy)) {
        this.text('The CPU sweeps!', W / 2, 600, { size: 16, color: '#ffffff', stroke: 'rgba(14,26,48,0.6)', lw: 4 });
      }
      if (this.camY > HOUSE_CAM + 60) this.drawMap(ctx);
    } else if (this.phase === 'endshow' && R) {
      const k = easeOutBack(clamp(this.showT / 0.45, 0, 1));
      ctx.save();
      ctx.translate(W / 2, 470);
      ctx.scale(k, k);
      this.panel(-160, -56, 320, 134, 18, 'rgba(255,255,255,0.95)', '#3b78d6');
      const title = R.team < 0 ? 'Blank end' : R.team === 0 ? `You score ${R.pts}!` : `CPU scores ${R.pts}`;
      this.text(title, 0, -30, { size: 24, color: R.team === 0 ? '#c0282c' : '#1e2a40' });
      this.text(`End ${this.end + 1}: You ${this.pts[0]} – ${this.pts[1]} CPU`, 0, -4, { size: 14, color: '#3a4a60' });
      this.wrapText(this.fact, 0, 24, 290, 13, '#3a4a60');
      ctx.restore();
    }
  }

  wrapText(str, x, y, w, size, color) {
    const { ctx } = this;
    ctx.font = `600 ${size}px ${FONT}`;
    const words = str.split(' ');
    const lines = [];
    let line = '';
    for (const wd of words) {
      const t = line ? `${line} ${wd}` : wd;
      if (ctx.measureText(t).width > w && line) {
        lines.push(line);
        line = wd;
      } else line = t;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => this.text(l, x, y + i * (size + 5), { size, color, weight: 600 }));
  }

  // a little map of the house while the stone is still on its way, with where it would stop
  drawMap(ctx) {
    const mx = this.W - 64, my = 120, k = 0.24;
    ctx.save();
    this.panel(mx - 42, my - 64, 84, 118, 10, 'rgba(234,243,249,0.92)', 'rgba(30,42,64,0.35)');
    ctx.beginPath();
    ctx.rect(mx - 40, my - 62, 80, 114);
    ctx.clip();
    this.circle(mx, my, HR * k, '#3b78d6');
    this.circle(mx, my, ((HR * 2) / 3) * k, '#f2f7fb');
    this.circle(mx, my, (HR / 3) * k, '#dc4044');
    for (const s of this.stones) {
      if (s === this.cur || s.out) continue;
      this.circle(mx + s.x * k, my + s.y * k, Math.max(2.4, SR * k), TEAMS[s.team].handle, '#3e434c', 0.8);
    }
    const g = this.ghost;
    if (g && this.cur.team === 0) {
      ctx.setLineDash([2, 2]);
      this.circle(mx + g.x * k, my + g.y * k, 3.5, null, '#c0282c', 1.5);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}
