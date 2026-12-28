// skip.js — Skip Stones
// A calm lake. Drag back and let go to throw a flat stone low over the water and count how many times it skips.
// While you aim, the stone in your hand tilts up and down: let go when its front edge is tilted up about 20 degrees,
// the angle scientists found gives the most skips (Clanet, Hersen and Bocquet, Nature, 2004). The sky slowly turns
// from morning to night and back as you throw.
import { Game, TAU, clamp, lerp, rand, pick } from './kit.js';

const PPM = 28; // pixels to a metre on the water
const SX = 64; // where the thrower's hand is, across the screen
const WY = 440; // the line on the water the stone skims along
const G = 9.8;
// how well the stone's tilt suits skipping: 1 at about 20 degrees, falling off either side
export const tiltQ = (tilt) => clamp(1 - Math.abs(tilt - 20) / 22, 0, 1);
// The stone meets the water going at (vx, vy) m/s with tilt q (0 to 1). It skips if it's moving fast enough and
// coming in low enough (a well-tilted stone forgives a steeper drop); each skip loses some speed, so the hops get
// shorter and closer together until it sinks. Returns the new speeds, or null when it sinks.
export function bounce(vx, vy, q) {
  const steep = (Math.atan2(-vy, vx) * 180) / Math.PI;
  // a badly tilted stone needs to be going much faster to bounce at all
  if (vx < 4 + 8 * (1 - q) || steep > 12 + 18 * q) return null;
  const nvx = vx * (0.92 + 0.08 * q) - 0.7;
  const nvy = Math.abs(vy) * (0.3 + 0.2 * q) + nvx * 0.05 * (0.4 + q) + 0.12;
  return [nvx, nvy];
}
const STONES = [
  { name: 'grey slate', c1: '#8a9098', c2: '#5a6068', w: 1 },
  { name: 'sandy pebble', c1: '#c8b090', c2: '#8a7458', w: 0.92 },
  { name: 'dark basalt', c1: '#5a5a60', c2: '#2a2a30', w: 1 },
  { name: 'pink granite', c1: '#d0a098', c2: '#8a6460', w: 0.9 },
  { name: 'green schist', c1: '#8aa088', c2: '#4a6450', w: 0.96 },
];
// the sky through the day: [when, top of sky, horizon, water near, water far, hills, light on the water]
const DAY = [
  [0, '#7ab4e8', '#f2d8c8', '#3a7aa0', '#8ab8d0', '#5a8a7a', 0.6],
  [0.3, '#4a9ae8', '#bfe2f6', '#2a6a9a', '#7ac0e0', '#4a8a5a', 0.8],
  [0.55, '#5a7ac8', '#ffcf8a', '#3a5a8a', '#f0b070', '#4a6a4a', 1],
  [0.7, '#3a3a7a', '#ff8a6a', '#2a3060', '#c06a6a', '#3a3a4a', 0.7],
  [0.85, '#0a1030', '#1a2a5a', '#0a1430', '#1a2850', '#141a2a', 0.35],
  [1, '#7ab4e8', '#f2d8c8', '#3a7aa0', '#8ab8d0', '#5a8a7a', 0.6],
];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixC = (a, b, t) => {
  const A = hex(a), B = hex(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
};

export default class SkipGame extends Game {
  constructor(env) {
    super(env, { id: 'skip', bg: '#3a7aa0', calm: true });
    this.camX = 0;
    this.tod = 0.05;
    this.todGoal = 0.05;
    this.ripples = [];
    this.marks = [];
    this.stone = null;
    this.aim = null;
    this.held = null;
    this.throws = 0;
    this.stars = Array.from({ length: 50 }, () => ({ x: rand(-40, 400), y: rand(-120, 280), s: rand(0.5, 1.6) }));
    this.birds = Array.from({ length: 3 }, (_, i) => ({ x: rand(0, 360), y: rand(110, 200), v: rand(14, 24), ph: i * 2 }));
  }

  init() {
    const b = this.best();
    this.env.hud.set([['skips', 'Skips', 0], ['best', 'Best', b ? b.skips : 0], ['far', 'Farthest', `${b ? b.far : 0} m`]]);
  }

  intro() {
    this.showIntro({
      kicker: 'Relax',
      title: 'Skip Stones',
      steps: [
        '<b>Drag back</b> and let go to throw. Keep it <b>low and flat</b>, and throw hard.',
        'Watch the <b>tilt</b> dial: let go when the stone is tilted about <b>20°</b>. Scientists found that’s the magic angle for skipping.',
        'Count your skips and beat your record. No rush: the sky turns from morning to night as you throw.',
      ],
      play: 'Pick up a stone',
    });
  }

  reset() {
    this.ripples = [];
    this.marks = [];
    this.stone = null;
    this.aim = null;
    this.camX = 0;
    this.newStone();
  }

  newStone() {
    this.held = { ...pick(STONES), r: rand(0.9, 1.15) };
    this.stone = null;
  }

  down(p) {
    if (this.state !== 'play' || !this.held || this.stone) return;
    this.aim = { x0: p.x, y0: p.y, x: p.x, y: p.y, t: 0 };
    this.sfx.press();
  }

  move(p) {
    if (!this.aim) return;
    this.aim.x = p.x;
    this.aim.y = p.y;
  }

  // the throw a drag gives: pull back (left and down) to throw forward (right and up)
  shot(a) {
    const lx = a.x0 - a.x, ly = a.y - a.y0; // forward and upward
    const len = Math.hypot(lx, ly);
    const power = clamp(len / 150, 0, 1);
    const ang = clamp((Math.atan2(ly, Math.max(1, lx)) * 180) / Math.PI, -6, 40);
    return { power, ang, speed: 4 + power * 16, ok: lx > 12 && len > 20 };
  }

  tilt() {
    // the stone rocks between flat and 45 degrees while you hold it
    return 22.5 - 22.5 * Math.cos((this.aim ? this.aim.t : 0) * 2.4);
  }

  up() {
    const a = this.aim;
    if (!a) return;
    const tilt = this.tilt(); // read it while the stone is still in your hand
    this.aim = null;
    const s = this.shot(a);
    if (!s.ok) return;
    const rad = (s.ang * Math.PI) / 180;
    this.stone = { x: 0, y: 1, vx: s.speed * Math.cos(rad), vy: s.speed * Math.sin(rad), q: tiltQ(tilt) * this.held.w, tilt, skips: 0, sunk: 0, spin: 0, ...this.held };
    this.held = null;
    this.throws++;
    this.sfx.whoosh();
    this.env.haptic('light');
    if (Math.abs(tilt - 20) <= 4) this.fx.text('Perfect tilt!', SX + 70, 300, { color: '#ffffff', size: 18 });
  }

  update(dt) {
    this.tod += (this.todGoal - this.tod) * (1 - Math.exp(-dt * 0.6));
    for (const b of this.birds) b.x = ((b.x + b.v * dt + 60) % 480) - 60;
    if (this.aim) this.aim.t += dt;
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 3.2);
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter((m) => m.t < 2.4);
    const st = this.stone;
    if (st && !st.sunk) {
      const n = 4, h = dt / n;
      for (let i = 0; i < n && !st.sunk; i++) {
        st.vy -= G * h;
        st.vx *= 1 - 0.01 * h;
        st.x += st.vx * h;
        st.y += st.vy * h;
        st.spin += h * 30;
        if (st.y <= 0) this.hitWater(st);
      }
      this.camGoal = Math.max(0, st.x - 3.5);
    }
    if (st && st.sunk) {
      st.sunk += dt;
      if (st.sunk > 1.6) this.camGoal = 0;
      if (st.sunk > 1.6 && this.camX < 0.5) this.newStone();
    }
    const goal = this.camGoal || 0;
    this.camX += (goal - this.camX) * (1 - Math.exp(-dt * (st && !st.sunk ? 6 : 2.2)));
  }

  hitWater(st) {
    const nb = bounce(st.vx, st.vy, st.q);
    if (nb) {
      st.y = 0;
      [st.vx, st.vy] = nb;
      st.skips++;
      this.ripples.push({ x: st.x, t: 0, big: 0.5 + Math.min(1, st.vx / 12) * 0.5 });
      this.marks.push({ x: st.x, n: st.skips, t: 0 });
      this.sfx.plop(st.skips);
      this.env.haptic('tick');
      this.env.hud.update('skips', st.skips);
      return;
    }
    // it sinks
    st.y = 0;
    st.sunk = 0.001;
    this.ripples.push({ x: st.x, t: 0, big: 1.3 });
    this.sfx.plunk();
    const sx = SX + (st.x - this.camX) * PPM;
    this.fx.burst(sx, WY, { count: 14, colors: ['#ffffff', '#bfe6ff'], speed: 120, angle: -Math.PI / 2, spread: 1.4, life: 0.6, size: 3, gravity: 380 });
    this.env.hud.update('skips', st.skips);
    const far = Math.round(st.x);
    const b = this.best() || { skips: 0, far: 0 };
    const rec = { skips: Math.max(b.skips, st.skips), far: Math.max(b.far, far) };
    const newSkips = st.skips > b.skips, newFar = far > b.far;
    if (newSkips || newFar) {
      this.saveBest(rec, () => true);
      this.env.hud.update('best', rec.skips);
      this.env.hud.update('far', `${rec.far} m`);
    }
    const msg = st.skips === 0 ? 'Plunk!' : `${st.skips} skip${st.skips === 1 ? '' : 's'}${newSkips ? ' · new best!' : ''}`;
    this.fx.text(msg, this.W / 2, 330, { color: newSkips ? '#ffe58a' : '#ffffff', size: newSkips ? 28 : 24, life: 1.6, vy: -24 });
    if (newSkips && st.skips >= 3) {
      this.sfx.cheer();
      this.env.haptic('success');
    }
    // the day moves on a little with every throw
    this.todGoal += 1 / 14;
  }

  /* ---------- drawing ---------- */
  sky() {
    const t = ((this.tod % 1) + 1) % 1;
    let i = 0;
    while (i < DAY.length - 2 && t > DAY[i + 1][0]) i++;
    const A = DAY[i], B = DAY[i + 1], f = (t - A[0]) / (B[0] - A[0]);
    return { top: mixC(A[1], B[1], f), hor: mixC(A[2], B[2], f), near: mixC(A[3], B[3], f), far: mixC(A[4], B[4], f), hill: mixC(A[5], B[5], f), glint: lerp(A[6], B[6], f), t };
  }

  draw(ctx) {
    const { W, H } = this;
    const S = this.sky();
    const HZ = 300;
    // sky
    this.fillScreen(this.vgrad(-this.ey, HZ, [S.top, S.hor]));
    // stars at night
    const night = clamp(1 - Math.abs(S.t - 0.86) / 0.1, 0, 1);
    if (night > 0) {
      ctx.fillStyle = '#ffffff';
      for (const s of this.stars) {
        ctx.globalAlpha = night * (0.5 + 0.5 * Math.sin(this.t * 2 + s.x));
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }
    // the sun crosses the sky by day; the moon comes up at night
    const sunA = (S.t / 0.75) * Math.PI;
    if (S.t < 0.75) {
      const sx = lerp(-20, W + 20, S.t / 0.75), sy = HZ - Math.sin(sunA) * 230 + 10;
      const late = clamp((S.t - 0.45) / 0.3, 0, 1);
      this.circle(sx, sy, 34, `rgba(255,${Math.round(240 - late * 90)},${Math.round(200 - late * 140)},0.25)`);
      this.circle(sx, sy, 20, `rgb(255,${Math.round(244 - late * 80)},${Math.round(214 - late * 150)})`);
    } else {
      const u = (S.t - 0.75) / 0.25, mx = lerp(W - 40, 60, u), my = HZ - Math.sin(u * Math.PI) * 200 + 10;
      this.circle(mx, my, 16, '#f4f0dc');
      this.circle(mx + 6, my - 4, 14, mixC('#0a1030', '#1a2a5a', 0.5));
    }
    // far hills and trees, sliding past slowly
    const hillX = -this.camX * PPM * 0.08, treeX = -this.camX * PPM * 0.2;
    ctx.fillStyle = S.hill;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(-this.ex - 10, HZ);
    for (let x = -this.ex - 10; x <= W + this.ex + 10; x += 12) {
      const u = (x - hillX) / 90;
      ctx.lineTo(x, HZ - 26 - Math.sin(u) * 14 - Math.sin(u * 2.3 + 1) * 8);
    }
    ctx.lineTo(W + this.ex + 10, HZ);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = S.hill;
    for (let i = -2; i < 20; i++) {
      const x = ((i * 31 + treeX) % 620 + 620) % 620 - 130;
      const h = 14 + ((i * 7919) % 9) * 2;
      ctx.beginPath();
      ctx.moveTo(x - 7, HZ);
      ctx.lineTo(x, HZ - h);
      ctx.lineTo(x + 7, HZ);
      ctx.fill();
    }
    // birds
    if (night < 0.5) {
      ctx.strokeStyle = 'rgba(30,30,40,0.6)';
      ctx.lineWidth = 1.5;
      for (const b of this.birds) {
        const f = Math.sin(this.t * 6 + b.ph) * 3;
        ctx.beginPath();
        ctx.moveTo(b.x - 6, b.y - f);
        ctx.quadraticCurveTo(b.x - 3, b.y - 3, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 3, b.y - 3, b.x + 6, b.y - f);
        ctx.stroke();
      }
    }
    // the lake
    const wg = ctx.createLinearGradient(0, HZ, 0, H + this.ey);
    wg.addColorStop(0, S.far);
    wg.addColorStop(1, S.near);
    ctx.fillStyle = wg;
    ctx.fillRect(-this.ex, HZ, W + 2 * this.ex, H + this.ey - HZ);
    // light glinting on the water
    ctx.fillStyle = `rgba(255,250,230,${0.35 * S.glint})`;
    for (let i = 0; i < 40; i++) {
      const y = HZ + 4 + ((i * 37) % 300) * (0.3 + (i % 5) * 0.15);
      const x = ((i * 97 - this.camX * PPM * (0.3 + (y - HZ) / 300) + this.t * 6) % (W + 80) + W + 80) % (W + 80) - 40;
      const w = 4 + (y - HZ) / 20;
      ctx.globalAlpha = 0.4 + 0.6 * Math.sin(this.t * 2 + i);
      ctx.fillRect(x, y, w, 1.5);
    }
    ctx.globalAlpha = 1;
    // distance markers: small floats every 10 metres
    for (let m = 10; m < 200; m += 10) {
      const x = SX + (m - this.camX) * PPM;
      if (x < -this.ex - 20 || x > W + this.ex + 20) continue;
      const bob = Math.sin(this.t * 1.5 + m) * 1.5;
      this.circle(x, WY + 34 + bob, 5, '#ff6a4a', 'rgba(0,0,0,0.25)', 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 5, WY + 33 + bob, 10, 2);
      this.text(`${m} m`, x, WY + 52, { size: 11, color: 'rgba(255,255,255,0.75)' });
    }
    // ripples where the stone touched the water
    for (const r of this.ripples) {
      const x = SX + (r.x - this.camX) * PPM;
      for (let k = 0; k < 2; k++) {
        const tt = r.t - k * 0.35;
        if (tt <= 0) continue;
        const rx = (6 + tt * 34) * r.big, a = clamp(1 - tt / 2.8, 0, 1) * 0.8;
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(x, WY + 2, rx, rx * 0.2, 0, 0, TAU);
        ctx.stroke();
      }
    }
    for (const m of this.marks) {
      const x = SX + (m.x - this.camX) * PPM;
      this.text(String(m.n), x, WY - 18 - m.t * 10, { size: 13, color: '#ffffff', alpha: clamp(1 - m.t / 2.4, 0, 1), stroke: 'rgba(0,0,0,0.3)', lw: 3 });
    }
    // the shore you throw from
    const shX = SX + (0.6 - this.camX) * PPM;
    if (shX > -this.ex - 200) {
      ctx.fillStyle = '#b8a078';
      ctx.beginPath();
      ctx.moveTo(-this.ex - 10, WY - 6);
      ctx.quadraticCurveTo(shX - 20, WY - 4, shX + 10, WY + 40);
      ctx.lineTo(shX - 40, H + this.ey + 10);
      ctx.lineTo(-this.ex - 10, H + this.ey + 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(shX + 10, WY + 40);
      ctx.quadraticCurveTo(shX - 4, WY + 120, shX - 40, H + this.ey + 10);
      ctx.lineTo(shX - 46, H + this.ey + 10);
      ctx.quadraticCurveTo(shX - 10, WY + 120, shX + 4, WY + 40);
      ctx.fill();
      // pebbles on the beach
      for (let i = 0; i < 26; i++) {
        const px = shX - 30 - ((i * 53) % 160) + Math.sin(i) * 8, py = WY + 60 + ((i * 89) % 200);
        ctx.fillStyle = ['#8a9098', '#c8b090', '#5a5a60', '#d0a098', '#8aa088'][i % 5];
        ctx.beginPath();
        ctx.ellipse(px, py, 5 + (i % 3) * 2, 3 + (i % 2), 0.2 * (i % 4), 0, TAU);
        ctx.fill();
      }
      // the beach gets darker as the light goes
      const dark = clamp((0.8 - S.glint) / 0.45, 0, 1);
      if (dark > 0) {
        ctx.fillStyle = `rgba(12,18,44,${0.6 * dark})`;
        ctx.beginPath();
        ctx.moveTo(-this.ex - 10, WY - 6);
        ctx.quadraticCurveTo(shX - 20, WY - 4, shX + 10, WY + 40);
        ctx.lineTo(shX - 40, H + this.ey + 10);
        ctx.lineTo(-this.ex - 10, H + this.ey + 10);
        ctx.fill();
      }
    }
    // the stone in flight
    const st = this.stone;
    if (st && (!st.sunk || st.sunk < 0.25)) {
      const x = SX + (st.x - this.camX) * PPM, y = WY - st.y * PPM;
      // its shadow on the water
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(x, WY + 3, 7 * st.r, 2, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = st.sunk ? 1 - st.sunk / 0.25 : 1;
      this.drawStone(ctx, x, y, st, -(st.tilt * Math.PI) / 180 + Math.sin(st.spin) * 0.08, 1);
      ctx.globalAlpha = 1;
    }
    this.drawHand(ctx);
    this.drawDial(ctx);
  }

  drawStone(ctx, x, y, s, a, k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    const g = ctx.createLinearGradient(0, -4 * k, 0, 4 * k);
    g.addColorStop(0, s.c1);
    g.addColorStop(1, s.c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8 * s.r * k, 3 * k, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // the thrower on the beach: crouched low, arm swinging back as you drag
  drawHand(ctx) {
    if (this.camX > 4) return;
    const a = this.aim;
    const s = a && this.held ? this.shot(a) : null;
    const back = s ? s.power : 0;
    const fx = SX - 42 - this.camX * PPM, fy = WY - 3;
    const thrown = !this.held && this.stone && this.stone.x < 6;
    const hx = this.held ? SX - this.camX * PPM - back * 30 - (a ? 0 : 6) : SX - this.camX * PPM + 10;
    const hy = this.held ? WY - PPM + back * 4 : WY - PPM - (thrown ? 8 : 0);
    const hip = [fx + 2, fy - 22], sh = [fx + 10 - back * 4, fy - 40];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // legs: knees bent, front foot towards the water
    ctx.strokeStyle = '#3a5a8a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hip[0], hip[1]);
    ctx.lineTo(fx - 6, fy - 10);
    ctx.lineTo(fx - 10, fy);
    ctx.moveTo(hip[0], hip[1]);
    ctx.lineTo(fx + 14, fy - 12);
    ctx.lineTo(fx + 15, fy);
    ctx.stroke();
    ctx.fillStyle = '#2a2a34';
    ctx.fillRect(fx - 14, fy - 2, 9, 4);
    ctx.fillRect(fx + 12, fy - 2, 9, 4);
    // the arm reaching out for balance
    ctx.strokeStyle = '#e0a878';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(sh[0], sh[1]);
    ctx.lineTo(sh[0] + 12, sh[1] - 4 + back * 6);
    ctx.lineTo(sh[0] + 22 - back * 4, sh[1] - 10 + back * 4);
    ctx.stroke();
    // body and head
    ctx.strokeStyle = '#e85a4a';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(hip[0], hip[1]);
    ctx.lineTo(sh[0], sh[1]);
    ctx.stroke();
    this.circle(sh[0] + 5, sh[1] - 11, 7, '#e0a878');
    ctx.fillStyle = '#4a3020';
    ctx.beginPath();
    ctx.arc(sh[0] + 4, sh[1] - 12, 7.4, Math.PI * 0.9, Math.PI * 1.95);
    ctx.fill();
    this.circle(sh[0] + 9, sh[1] - 11, 1.2, '#2a1a10');
    // the throwing arm, low and to the side
    ctx.strokeStyle = '#e0a878';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(sh[0], sh[1] + 2);
    ctx.lineTo((sh[0] + hx) / 2 - 2, (sh[1] + hy) / 2 + 6);
    ctx.lineTo(hx - 4, hy + 1);
    ctx.stroke();
    if (this.held) {
      this.drawStone(ctx, hx, hy, this.held, -(this.tilt() * Math.PI) / 180, 1.1);
      this.circle(hx - 6, hy + 2, 3.4, '#e8b488');
    }
    if (s && s.ok) {
      // the start of the throw: a dotted arc
      const rad = (s.ang * Math.PI) / 180;
      let vx = s.speed * Math.cos(rad), vy = s.speed * Math.sin(rad), x = 0, y = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 1; i <= 9; i++) {
        for (let j = 0; j < 4; j++) {
          const h = 0.012;
          vy -= G * h;
          x += vx * h;
          y += vy * h;
        }
        if (y < 0) break;
        this.circle(hx + x * PPM, WY - y * PPM, 2.2 - i * 0.12, 'rgba(255,255,255,0.8)');
      }
      this.text(s.power > 0.85 ? 'Strong!' : s.power > 0.5 ? 'Good' : 'Gentle', hx + 64, hy - 34, { size: 13, color: '#ffffff', stroke: 'rgba(0,0,0,0.3)', lw: 3 });
    } else if (!a && this.held && this.state === 'play' && this.throws === 0) {
      this.text('Drag back, then let go', this.W / 2, 540, { size: 16, color: '#ffffff', stroke: 'rgba(0,0,0,0.3)', lw: 4 });
    }
  }

  // the tilt dial: the stone seen side-on, with the best angle marked in green
  drawDial(ctx) {
    if (!this.held || this.camX > 2) return;
    const x = this.W - 66, y = 70, R = 44;
    this.panel(x - 56, y - 52, 112, 92, 14, 'rgba(10,30,50,0.45)');
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - R, y + 20);
    ctx.lineTo(x + R, y + 20);
    ctx.stroke();
    // the best band, 15 to 25 degrees
    ctx.fillStyle = 'rgba(122,240,160,0.45)';
    ctx.beginPath();
    ctx.moveTo(x - R + 6, y + 20);
    ctx.arc(x - R + 6, y + 20, R * 1.6, -(25 * Math.PI) / 180, -(15 * Math.PI) / 180);
    ctx.closePath();
    ctx.fill();
    const tl = this.tilt(), a = -(tl * Math.PI) / 180;
    ctx.save();
    ctx.translate(x - R + 6, y + 20);
    ctx.rotate(a);
    ctx.fillStyle = this.held.c1;
    ctx.beginPath();
    ctx.ellipse(R * 0.8, -4, R * 0.8, 5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    const good = Math.abs(tl - 20) <= 5;
    this.text(`Tilt ${Math.round(tl)}°`, x, y - 34, { size: 13, color: good ? '#9af0b8' : '#ffffff' });
    const w = this.held.w;
    this.text(w >= 1 ? 'Very flat stone' : w >= 0.95 ? 'Flat stone' : 'Roundish stone', x, y + 30, { size: 10, color: 'rgba(255,255,255,0.8)', weight: 700 });
  }
}
