// koi.js — Koi Pond
// A quiet pond. Tap the water to scatter food and the koi glide over to eat it. Every fish that eats grows a
// little bigger, and when the pond has been fed enough, a new baby koi appears, each with its own pattern.
// Swish your finger quickly through the water and they dart away. Your koi are still here when you come back.
import { Game, TAU, clamp, lerp, rand, pick } from './kit.js';

const MAX_KOI = 9;
const BABY_EVERY = 12;
const POND = { x: 10, y: 20, w: 340, h: 596 };
const RED = '#e2401c';
const INK = '#17171d';

// The kinds of koi a baby can be. Each makes a colour and a list of patches; u is how far down the body a patch sits
// (0 the nose, 1 the tail), v how far to one side (-1 to 1), r its size. Fish saved before these kinds existed
// keep their own colours and patches.
const patch = (u0, u1, v, r0, r1, c) => ({ u: rand(u0, u1), v: rand(-v, v), r: rand(r0, r1), c });
const KINDS = [
  // white with big red patches along the back
  () => ({ base: '#fbf6ee', spots: Array.from({ length: Math.floor(rand(3, 6)) }, () => patch(0.1, 0.72, 0.45, 0.4, 0.62, RED)) }),
  // white, red patches and small black spots
  () => ({ base: '#fbf6ee', spots: [...Array.from({ length: Math.floor(rand(2, 5)) }, () => patch(0.1, 0.7, 0.45, 0.38, 0.58, RED)), ...Array.from({ length: Math.floor(rand(3, 6)) }, () => patch(0.2, 0.85, 0.75, 0.16, 0.28, INK))] }),
  // black, with red and white patches
  () => ({ base: '#202028', spots: [...Array.from({ length: Math.floor(rand(2, 4)) }, () => patch(0.08, 0.7, 0.55, 0.36, 0.56, RED)), ...Array.from({ length: Math.floor(rand(2, 4)) }, () => patch(0.15, 0.8, 0.7, 0.3, 0.5, '#f6f2ea'))] }),
  // shining gold, all over
  () => ({ base: '#f7b62a', spots: [], metal: true }),
  // shining platinum
  () => ({ base: '#e6ebef', spots: [], metal: true }),
  // blue-grey on top with orange down the sides
  () => ({ base: '#7f9bb4', spots: [...Array.from({ length: 4 }, (_, i) => ({ u: 0.2 + i * 0.16, v: 0.95, r: 0.42, c: '#ff8a3a' })), ...Array.from({ length: 4 }, (_, i) => ({ u: 0.2 + i * 0.16, v: -0.95, r: 0.42, c: '#ff8a3a' }))] }),
  // white with one round red spot on the head
  () => ({ base: '#fbf6ee', spots: [{ u: 0.1, v: 0, r: 0.5, c: RED, round: true }] }),
  // all orange, with a few pale patches
  () => ({ base: '#ff7a2a', spots: Array.from({ length: Math.floor(rand(1, 4)) }, () => patch(0.15, 0.8, 0.6, 0.3, 0.5, '#ffd9a8')) }),
  // warm brown, friendly and plain
  () => ({ base: '#b27a46', spots: [], metal: false }),
];

const newKoi = (size) => Object.assign({ size, fed: 0 }, pick(KINDS)());

// how wide the body is along its length: a rounded head, broad shoulders, then a slim tail
const prof = (t) => (t < 0.3 ? 0.56 + 0.44 * Math.sin((t / 0.3) * (Math.PI / 2)) : 1 - Math.pow((t - 0.3) / 0.7, 1.45) * 0.83);
const N = 22;

export default class KoiGame extends Game {
  constructor(env) {
    super(env, { id: 'koi', bg: '#0e3a40', calm: true });
    const saved = this.load('pond', null);
    this.data = saved && Array.isArray(saved.koi) && saved.koi.length ? saved : { koi: [newKoi(46), newKoi(38), newKoi(30)], eaten: 0, toBaby: 0 };
    this.fish = this.data.koi.map((k) => this.spawn(k));
    this.food = [];
    this.ripples = [];
    this.pads = [
      { x: 70, y: 110, r: 34, a: 0.4, flower: true }, { x: 300, y: 190, r: 28, a: 2.1, flower: false },
      { x: 40, y: 470, r: 30, a: 4, flower: false }, { x: 292, y: 520, r: 36, a: 5.2, flower: true }, { x: 112, y: 150, r: 18, a: 1, flower: false },
    ];
    this.caustic = Array.from({ length: 16 }, () => ({ x: rand(0, 360), y: rand(0, 640), r: rand(30, 70), ph: rand(0, TAU) }));
    this.saveT = 0;
  }

  spawn(k) {
    const x = rand(80, 280);
    const y = rand(120, 520);
    const a = rand(0, TAU);
    // (the body starts stretched out behind the head, not crumpled into one spot)
    const seg = (k.size * 1.25) / 9;
    const spine = Array.from({ length: 10 }, (_, i) => ({ x: x - Math.cos(a) * seg * i, y: y - Math.sin(a) * seg * i }));
    return { k, x, y, a, v: rand(18, 28), turn: 0, wig: rand(0, TAU), spine, flee: 0, target: null, wander: rand(0, TAU) };
  }

  init() {
    this.env.hud.set([['koi', 'Koi', this.fish.length], ['fed', 'Fed', this.data.eaten], ['big', 'Biggest', this.biggest()]]);
  }

  biggest() { return `${Math.round(Math.max(...this.fish.map((f) => f.k.size)))} cm`; }

  intro() {
    this.showIntro({
      kicker: 'Relax',
      title: 'Koi Pond',
      steps: [
        '<b>Tap the water</b> to scatter food. The koi swim over to eat.',
        'Every bite makes a koi a little bigger. Feed the pond enough and a <b>baby koi</b> appears.',
        'Swish your finger fast and they dart away. Your pond is saved.',
      ],
      play: 'Visit the pond',
    });
  }

  reset() {
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('koi', this.fish.length);
    hud.update('fed', this.data.eaten);
    hud.update('big', this.biggest());
  }

  persist() {
    this.data.koi = this.fish.map((f) => f.k);
    this.save('pond', this.data);
    this.saveBest({ koi: this.fish.length, eaten: this.data.eaten, big: Math.round(Math.max(...this.fish.map((f) => f.k.size))) }, () => true);
  }

  down(p) {
    if (this.state !== 'play') return;
    for (let i = 0; i < 3; i++) {
      if (this.food.length > 30) this.food.shift();
      this.food.push({ x: p.x + rand(-14, 14), y: p.y + rand(-14, 14), life: 14, bob: rand(0, TAU), drop: 0 });
    }
    this.ripples.push({ x: p.x, y: p.y, r: 4, a: 0.6 });
    this.sfx.plop();
    this.last = { x: p.x, y: p.y, t: this.t };
  }

  move(p) {
    const l = this.last;
    if (!l) return;
    const dt = Math.max(0.001, this.t - l.t);
    const sp = Math.hypot(p.x - l.x, p.y - l.y) / dt;
    if (sp > 500 && Math.hypot(p.x - l.x, p.y - l.y) > 12) {
      this.ripples.push({ x: p.x, y: p.y, r: 6, a: 0.45 });
      for (const f of this.fish) {
        if (Math.hypot(f.x - p.x, f.y - p.y) < 110) {
          f.flee = 1.2;
          f.a = Math.atan2(f.y - p.y, f.x - p.x);
        }
      }
      if (Math.random() < 0.3) this.sfx.splash();
    }
    this.last = { x: p.x, y: p.y, t: this.t };
  }

  up() {
    this.last = null;
  }

  update(dt) {
    for (const r of this.ripples) {
      r.r += dt * 50;
      r.a -= dt * 0.35;
    }
    this.ripples = this.ripples.filter((r) => r.a > 0);
    for (const c of this.caustic) c.ph += dt * 0.6;
    for (const fd of this.food) {
      fd.life -= dt;
      fd.bob += dt * 3;
    }
    this.food = this.food.filter((fd) => fd.life > 0);
    for (const f of this.fish) this.swim(f, dt);
    this.saveT -= dt;
    if (this.dirty && this.saveT <= 0) {
      this.dirty = false;
      this.saveT = 2;
      this.persist();
    }
  }

  swim(f, dt) {
    const len = f.k.size * 1.25;
    // pick the closest food, if any is near enough
    let want = null;
    let best = 1e9;
    for (const fd of this.food) {
      const d = Math.hypot(fd.x - f.x, fd.y - f.y);
      if (d < best && d < 260) {
        best = d;
        want = fd;
      }
    }
    let goal;
    let speed;
    if (f.flee > 0) {
      f.flee -= dt;
      goal = f.a;
      speed = 140;
    } else if (want) {
      goal = Math.atan2(want.y - f.y, want.x - f.x);
      speed = 46 + 20 * clamp(best / 120, 0, 1);
      if (best < Math.max(8, len * 0.16)) {
        this.food.splice(this.food.indexOf(want), 1);
        this.eat(f);
      }
    } else {
      f.wander += rand(-1, 1) * dt * 1.4;
      goal = f.a + Math.sin(f.wander) * 0.8;
      speed = f.v;
      // give each other a little room
      let px = 0;
      let py = 0;
      for (const o of this.fish) {
        if (o === f) continue;
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (d < 46 && d > 0.1) {
          px += (f.x - o.x) / d;
          py += (f.y - o.y) / d;
        }
      }
      if (px || py) goal = Math.atan2(Math.sin(goal) + py * 1.5, Math.cos(goal) + px * 1.5);
    }
    // stay inside the pond
    const m = 50;
    if (f.x < POND.x + m || f.x > POND.x + POND.w - m || f.y < POND.y + m || f.y > POND.y + POND.h - m) {
      const toC = Math.atan2(POND.y + POND.h / 2 - f.y, POND.x + POND.w / 2 - f.x);
      goal = toC;
    }
    let diff = ((goal - f.a + Math.PI * 3) % TAU) - Math.PI;
    const turnRate = f.flee > 0 ? 5 : 2.2;
    diff = clamp(diff, -turnRate * dt, turnRate * dt);
    f.a += diff;
    f.turn = lerp(f.turn, diff / dt / turnRate, Math.min(1, dt * 6));
    f.cur = lerp(f.cur || speed, speed, Math.min(1, dt * 2));
    f.x += Math.cos(f.a) * f.cur * dt;
    f.y += Math.sin(f.a) * f.cur * dt;
    f.x = clamp(f.x, POND.x + 8, POND.x + POND.w - 8);
    f.y = clamp(f.y, POND.y + 8, POND.y + POND.h - 8);
    f.wig += dt * (3 + f.cur / 18);
    // the body follows the head, but each joint only bends so far, so a fish turns instead of curling up in a ball
    const seg = len / 9;
    const sp = f.spine;
    sp[0].x = f.x;
    sp[0].y = f.y;
    let prev = f.a;
    for (let i = 1; i < sp.length; i++) {
      const a = sp[i - 1];
      const b = sp[i];
      let ang = Math.atan2(a.y - b.y, a.x - b.x);
      const bend = ((ang - prev + Math.PI * 3) % TAU) - Math.PI;
      if (bend > 0.2) ang = prev + 0.2;
      else if (bend < -0.2) ang = prev - 0.2;
      b.x = a.x - Math.cos(ang) * seg;
      b.y = a.y - Math.sin(ang) * seg;
      prev = ang;
    }
  }

  eat(f) {
    f.k.size = Math.min(92, f.k.size + 0.9 * (60 / (f.k.size + 20)));
    f.k.fed++;
    this.data.eaten++;
    this.data.toBaby = (this.data.toBaby || 0) + 1;
    this.sfx.slurp();
    this.ripples.push({ x: f.x, y: f.y, r: 3, a: 0.4 });
    if (this.data.toBaby >= BABY_EVERY && this.fish.length < MAX_KOI) {
      this.data.toBaby = 0;
      const baby = this.spawn(newKoi(22));
      const seg = (22 * 1.25) / 9;
      baby.x = f.x;
      baby.y = f.y;
      baby.a = f.a + Math.PI * 0.6;
      baby.spine.forEach((s, i) => {
        s.x = f.x - Math.cos(baby.a) * seg * i;
        s.y = f.y - Math.sin(baby.a) * seg * i;
      });
      this.fish.push(baby);
      this.env.toast('A baby koi appeared!');
      this.sfx.cheer();
      this.fx.burst(f.x, f.y, { count: 20, colors: ['#ffffff', '#ffd88a', '#ff9a5a'], speed: 120, life: 0.8, size: 3 });
    }
    this.dirty = true;
    this.sync();
  }

  // the smooth middle line of a fish, with its swimming sway (more towards the tail), and both edges of its body
  shape(f) {
    const sp = f.spine;
    const n = sp.length;
    const len = f.k.size * 1.25;
    const w = len * 0.16;
    const pts = [];
    for (let j = 0; j <= N; j++) {
      const t = j / N;
      const fi = t * (n - 1);
      const i0 = Math.min(n - 2, Math.floor(fi));
      const k = fi - i0;
      const a0 = sp[i0];
      const a1 = sp[i0 + 1];
      const dir = Math.atan2(a0.y - a1.y, a0.x - a1.x);
      const sway = Math.sin(f.wig - t * 3.3) * t * t * w * 0.85;
      pts.push({ x: a0.x + (a1.x - a0.x) * k - Math.sin(dir) * sway, y: a0.y + (a1.y - a0.y) * k + Math.cos(dir) * sway, t });
    }
    for (let j = 0; j <= N; j++) {
      const a = pts[Math.max(0, j - 1)];
      const b = pts[Math.min(N, j + 1)];
      const p = pts[j];
      p.a = j === 0 ? f.a : Math.atan2(a.y - b.y, a.x - b.x);
      p.hw = w * prof(p.t);
      p.nx = -Math.sin(p.a);
      p.ny = Math.cos(p.a);
    }
    return { pts, w, len };
  }

  // the outline of the body: round nose, down one side, across the tail end, back up the other side
  bodyPath(ctx, pts, dx = 0, dy = 0) {
    const L = pts.map((p) => [p.x + p.nx * p.hw + dx, p.y + p.ny * p.hw + dy]);
    const R = pts.map((p) => [p.x - p.nx * p.hw + dx, p.y - p.ny * p.hw + dy]);
    const h = pts[0];
    ctx.beginPath();
    ctx.arc(h.x + dx, h.y + dy, h.hw, h.a - Math.PI / 2, h.a + Math.PI / 2, false);
    for (let j = 1; j < N; j++) ctx.quadraticCurveTo(L[j][0], L[j][1], (L[j][0] + L[j + 1][0]) / 2, (L[j][1] + L[j + 1][1]) / 2);
    ctx.lineTo(L[N][0], L[N][1]);
    ctx.lineTo(R[N][0], R[N][1]);
    for (let j = N - 1; j >= 1; j--) ctx.quadraticCurveTo(R[j][0], R[j][1], (R[j][0] + R[j - 1][0]) / 2, (R[j][1] + R[j - 1][1]) / 2);
    ctx.closePath();
  }

  // a see-through fin: a rounded fan from the body, with thin ribs
  fin(ctx, x, y, ang, len, wide, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -wide * 0.35);
    ctx.quadraticCurveTo(len * 0.55, -wide * 0.95, len, -wide * 0.15);
    ctx.quadraticCurveTo(len * 1.05, wide * 0.45, len * 0.7, wide * 0.55);
    ctx.quadraticCurveTo(len * 0.3, wide * 0.5, 0, wide * 0.3);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(0.5, len * 0.035);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(0, k * wide * 0.08);
      ctx.lineTo(len * 0.88, k * wide * 0.17 - wide * 0.05);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawKoi(ctx, f) {
    const { pts, w } = this.shape(f);
    const k = f.k;
    const finCol = k.base === '#202028' ? 'rgba(60,60,72,0.62)' : k.metal ? 'rgba(255,240,200,0.5)' : 'rgba(255,250,240,0.48)';
    // its shadow on the pond floor
    ctx.fillStyle = 'rgba(0,20,24,0.22)';
    this.bodyPath(ctx, pts, 5, 8);
    ctx.fill();
    // the tail: two soft lobes that trail behind and sway the most
    const T = pts[N];
    const back = T.a + Math.PI + Math.sin(f.wig - 3.6) * 0.32;
    const tl = w * 1.75;
    const spread = 0.62;
    const at = (a, r) => [T.x + Math.cos(a) * r, T.y + Math.sin(a) * r];
    const tip1 = at(back + spread, tl);
    const tip2 = at(back - spread, tl);
    const notch = at(back, tl * 0.58);
    const c1 = at(back + spread * 1.25, tl * 0.55);
    const c2 = at(back - spread * 1.25, tl * 0.55);
    const m1 = at(back + spread * 0.45, tl * 0.95);
    const m2 = at(back - spread * 0.45, tl * 0.95);
    const tg = ctx.createLinearGradient(T.x, T.y, notch[0], notch[1]);
    tg.addColorStop(0, k.base === '#202028' ? 'rgba(40,40,50,0.9)' : k.base);
    tg.addColorStop(1, finCol);
    ctx.beginPath();
    ctx.moveTo(T.x + T.nx * T.hw * 0.9, T.y + T.ny * T.hw * 0.9);
    ctx.quadraticCurveTo(c1[0], c1[1], tip1[0], tip1[1]);
    ctx.quadraticCurveTo(m1[0], m1[1], notch[0], notch[1]);
    ctx.quadraticCurveTo(m2[0], m2[1], tip2[0], tip2[1]);
    ctx.quadraticCurveTo(c2[0], c2[1], T.x - T.nx * T.hw * 0.9, T.y - T.ny * T.hw * 0.9);
    ctx.closePath();
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(0.5, w * 0.06);
    for (let r = -3; r <= 3; r++) {
      const e = at(back + r * spread * 0.3, tl * (0.62 + Math.abs(r) * 0.11));
      ctx.beginPath();
      ctx.moveTo(T.x, T.y);
      ctx.lineTo(e[0], e[1]);
      ctx.stroke();
    }
    // the two big front fins and two small back fins, paddling
    const flap = Math.sin(f.wig * 1.25) * 0.28;
    for (const side of [-1, 1]) {
      const P = pts[5];
      const Q = pts[12];
      this.fin(ctx, P.x + P.nx * P.hw * 0.8 * side, P.y + P.ny * P.hw * 0.8 * side, P.a + Math.PI - side * (1.05 + flap * side), w * 1.25, w * 0.95, finCol);
      this.fin(ctx, Q.x + Q.nx * Q.hw * 0.75 * side, Q.y + Q.ny * Q.hw * 0.75 * side, Q.a + Math.PI - side * (0.8 - flap * 0.5 * side), w * 0.7, w * 0.55, finCol);
    }
    // the body, with its own pattern
    ctx.save();
    this.bodyPath(ctx, pts);
    if (k.metal) {
      const h = pts[4];
      const mg = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, w * 6);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.25, k.base);
      mg.addColorStop(1, k.base);
      ctx.fillStyle = mg;
    } else ctx.fillStyle = k.base;
    ctx.fill();
    ctx.clip();
    for (const s of k.spots) {
      const p = pts[Math.round(clamp(s.u, 0, 1) * N)];
      const cx = p.x + p.nx * s.v * p.hw;
      const cy = p.y + p.ny * s.v * p.hw;
      ctx.fillStyle = s.c;
      ctx.beginPath();
      if (s.round) ctx.arc(cx, cy, s.r * w, 0, TAU);
      else ctx.ellipse(cx, cy, s.r * w * 1.9, s.r * w * 1.2, p.a, 0, TAU);
      ctx.fill();
    }
    // faint scales down the back
    ctx.strokeStyle = k.base === '#202028' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
    ctx.lineWidth = Math.max(0.5, w * 0.06);
    for (let j = 5; j < N - 3; j += 2) {
      const p = pts[j];
      for (const v of [-0.5, 0, 0.5]) {
        const x = p.x + p.nx * v * p.hw;
        const y = p.y + p.ny * v * p.hw;
        ctx.beginPath();
        ctx.arc(x, y, w * 0.2, p.a + Math.PI * 0.55, p.a + Math.PI * 1.45);
        ctx.stroke();
      }
    }
    // round shading at the edges, a shine along the back, and the ridge of the back fin
    this.bodyPath(ctx, pts);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = w * 0.7;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.strokeStyle = k.metal ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.26)';
    ctx.lineWidth = w * 0.5;
    ctx.beginPath();
    for (let j = 2; j <= 15; j++) (j === 2 ? ctx.moveTo : ctx.lineTo).call(ctx, pts[j].x - pts[j].nx * w * 0.12, pts[j].y - pts[j].ny * w * 0.12);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = w * 0.16;
    ctx.beginPath();
    for (let j = 7; j <= 14; j++) (j === 7 ? ctx.moveTo : ctx.lineTo).call(ctx, pts[j].x, pts[j].y);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
    // the head: two eyes on the sides, nostrils, and little whiskers
    const h = pts[1];
    const er = Math.max(1.1, w * 0.17);
    for (const side of [-1, 1]) {
      const ex = h.x + h.nx * h.hw * 0.72 * side;
      const ey = h.y + h.ny * h.hw * 0.72 * side;
      this.circle(ex, ey, er, '#f2ead8');
      this.circle(ex + Math.cos(h.a) * er * 0.25, ey + Math.sin(h.a) * er * 0.25, er * 0.62, '#141418');
      if (w > 6) this.circle(ex + Math.cos(h.a) * er * 0.4 - h.nx * er * 0.2, ey + Math.sin(h.a) * er * 0.4 - h.ny * er * 0.2, er * 0.22, 'rgba(255,255,255,0.8)');
    }
    const nose = pts[0];
    const tipX = nose.x + Math.cos(nose.a) * nose.hw * 0.92;
    const tipY = nose.y + Math.sin(nose.a) * nose.hw * 0.92;
    ctx.strokeStyle = k.base === '#202028' ? 'rgba(200,200,210,0.6)' : 'rgba(120,70,40,0.55)';
    ctx.lineWidth = Math.max(0.6, w * 0.07);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const sx = tipX + nose.nx * nose.hw * 0.4 * side;
      const sy = tipY + nose.ny * nose.hw * 0.4 * side;
      const wig = Math.sin(f.wig * 0.7 + side) * 0.15;
      const ba = nose.a + side * (1.25 + wig);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + Math.cos(nose.a) * w * 0.18, sy + Math.sin(nose.a) * w * 0.18, sx + Math.cos(ba) * w * 0.3, sy + Math.sin(ba) * w * 0.3);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  draw(ctx) {
    const { W, H } = this;
    // stones round the edge, then the water
    this.fillScreen('#5a5a52');
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      this.circle(180 + Math.cos(a) * 230, 318 + Math.sin(a) * 390, 40 + (i % 3) * 8, i % 2 ? '#6a6a60' : '#7a786c');
    }
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(POND.x, POND.y, POND.w, POND.h, 60) : ctx.rect(POND.x, POND.y, POND.w, POND.h);
    ctx.clip();
    const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 420);
    g.addColorStop(0, '#1a6a6a');
    g.addColorStop(1, '#0a3a44');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // dappled light
    ctx.globalCompositeOperation = 'lighter';
    for (const c of this.caustic) {
      const x = c.x + Math.sin(c.ph) * 14;
      const y = c.y + Math.cos(c.ph * 0.8) * 10;
      const cg = ctx.createRadialGradient(x, y, 0, x, y, c.r);
      cg.addColorStop(0, 'rgba(120,220,200,0.07)');
      cg.addColorStop(1, 'rgba(120,220,200,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(x - c.r, y - c.r, c.r * 2, c.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    // food
    for (const fd of this.food) {
      const a = Math.min(1, fd.life / 2);
      this.circle(fd.x, fd.y + Math.sin(fd.bob) * 1.2, 3, `rgba(200,140,70,${a})`, `rgba(120,70,30,${a})`, 1);
    }
    // fish, smallest first
    for (const f of [...this.fish].sort((a, b) => a.k.size - b.k.size)) this.drawKoi(ctx, f);
    // ripples
    for (const r of this.ripples) this.circle(r.x, r.y, r.r, null, `rgba(255,255,255,${r.a})`, 1.5);
    // lily pads float on top
    for (const p of this.pads) {
      const bob = Math.sin(this.t * 0.6 + p.a) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.moveTo(p.x + 5, p.y + 7 + bob);
      ctx.arc(p.x + 5, p.y + 7 + bob, p.r, p.a + 0.25, p.a + TAU - 0.25);
      ctx.fill();
      ctx.fillStyle = '#4aa04a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + bob);
      ctx.arc(p.x, p.y + bob, p.r, p.a + 0.25, p.a + TAU - 0.25);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1.5;
      for (let k = 1; k < 6; k++) {
        const a = p.a + 0.25 + (k / 6) * (TAU - 0.5);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + bob);
        ctx.lineTo(p.x + Math.cos(a) * p.r * 0.85, p.y + bob + Math.sin(a) * p.r * 0.85);
        ctx.stroke();
      }
      if (p.flower) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + this.t * 0.05;
          ctx.fillStyle = k % 2 ? '#ffd0e0' : '#ffb0cc';
          ctx.beginPath();
          ctx.ellipse(p.x + Math.cos(a) * 7, p.y + bob + Math.sin(a) * 7, 8, 4, a, 0, TAU);
          ctx.fill();
        }
        this.circle(p.x, p.y + bob, 4, '#ffe58a');
      }
    }
    ctx.restore();
    // a little progress note toward the next baby
    if (this.fish.length < MAX_KOI && this.state === 'play') {
      const left = BABY_EVERY - (this.data.toBaby || 0);
      this.text(`${left} more bite${left === 1 ? '' : 's'} until a baby koi`, W / 2, 628, { size: 11, color: 'rgba(255,255,255,0.7)' });
    }
  }
}
