// koi.js — Koi Pond
// A quiet pond. Tap the water to scatter food and the koi glide over to eat it. Every fish that eats grows a
// little bigger, and when the pond has been fed enough, a new baby koi appears, each with its own pattern.
// Swish your finger quickly through the water and they dart away. Your koi are still here when you come back.
import { Game, TAU, clamp, lerp, rand, pick } from './kit.js';

const MAX_KOI = 9;
const BABY_EVERY = 12;
const BASES = ['#fbf4ea', '#ff7a2a', '#ffb43a', '#f6efe0', '#ff5a3a', '#2a2a32', '#ffd88a'];
const SPOTS = ['#ff5a2a', '#e8401a', '#1a1a22', '#ffffff', '#ffb43a', '#c82a1a'];
const POND = { x: 10, y: 20, w: 340, h: 596 };

const newKoi = (size) => {
  const base = pick(BASES);
  const spots = Array.from({ length: Math.floor(rand(2, 6)) }, () => ({ u: rand(0.1, 0.85), v: rand(-0.7, 0.7), r: rand(0.25, 0.55), c: pick(SPOTS.filter((c) => c !== base)) }));
  return { size, base, spots, fed: 0 };
};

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
    return { k, x, y, a, v: rand(18, 28), turn: 0, wig: rand(0, TAU), spine: Array.from({ length: 10 }, () => ({ x, y })), flee: 0, target: null, wander: rand(0, TAU) };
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
    // the body follows the head
    const seg = len / 9;
    f.spine[0].x = f.x;
    f.spine[0].y = f.y;
    for (let i = 1; i < f.spine.length; i++) {
      const a = f.spine[i - 1];
      const b = f.spine[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      b.x = a.x + ((b.x - a.x) / d) * seg;
      b.y = a.y + ((b.y - a.y) / d) * seg;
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
      baby.x = f.x;
      baby.y = f.y;
      for (const s of baby.spine) {
        s.x = f.x;
        s.y = f.y;
      }
      this.fish.push(baby);
      this.env.toast('A baby koi appeared!');
      this.sfx.cheer();
      this.fx.burst(f.x, f.y, { count: 20, colors: ['#ffffff', '#ffd88a', '#ff9a5a'], speed: 120, life: 0.8, size: 3 });
    }
    this.dirty = true;
    this.sync();
  }

  drawKoi(ctx, f) {
    const sp = f.spine;
    const len = f.k.size * 1.25;
    const w = len * 0.2;
    const pts = sp.map((p, i) => {
      const t = i / (sp.length - 1);
      const sway = Math.sin(f.wig - t * 3) * t * w * 0.5;
      const a = i === 0 ? f.a : Math.atan2(sp[i - 1].y - p.y, sp[i - 1].x - p.x);
      return { x: p.x - Math.sin(a) * sway, y: p.y + Math.cos(a) * sway, a, t };
    });
    const width = (t) => w * (t < 0.25 ? 0.75 + t : 1 - (t - 0.25) * 1.15);
    // shadow on the pond floor
    ctx.save();
    ctx.translate(6, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    pts.forEach((p) => ctx.lineTo(p.x - Math.sin(p.a) * width(p.t), p.y + Math.cos(p.a) * width(p.t)));
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x + Math.sin(pts[i].a) * width(pts[i].t), pts[i].y - Math.cos(pts[i].a) * width(pts[i].t));
    ctx.fill();
    ctx.restore();
    // fins
    const head = pts[1];
    const fin = Math.sin(f.wig * 1.3) * 0.4;
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      const fx = head.x - Math.sin(head.a) * w * 0.8 * side;
      const fy = head.y + Math.cos(head.a) * w * 0.8 * side;
      ctx.ellipse(fx, fy, w * 0.9, w * 0.4, head.a + side * (1.9 + fin), 0, TAU);
      ctx.fill();
    }
    const tail = pts[pts.length - 1];
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    const ta = tail.a + Math.PI;
    const tw = Math.sin(f.wig) * 0.5;
    ctx.lineTo(tail.x + Math.cos(ta + 0.5 + tw) * w * 1.6, tail.y + Math.sin(ta + 0.5 + tw) * w * 1.6);
    ctx.lineTo(tail.x + Math.cos(ta + tw) * w * 1.1, tail.y + Math.sin(ta + tw) * w * 1.1);
    ctx.lineTo(tail.x + Math.cos(ta - 0.5 + tw) * w * 1.6, tail.y + Math.sin(ta - 0.5 + tw) * w * 1.6);
    ctx.fill();
    // body
    ctx.save();
    ctx.beginPath();
    pts.forEach((p) => ctx.lineTo(p.x - Math.sin(p.a) * width(p.t), p.y + Math.cos(p.a) * width(p.t)));
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x + Math.sin(pts[i].a) * width(pts[i].t), pts[i].y - Math.cos(pts[i].a) * width(pts[i].t));
    ctx.closePath();
    ctx.fillStyle = f.k.base;
    ctx.fill();
    ctx.clip();
    // its own pattern
    for (const s of f.k.spots) {
      const i = Math.min(pts.length - 1, Math.round(s.u * (pts.length - 1)));
      const p = pts[i];
      this.circle(p.x - Math.sin(p.a) * s.v * w, p.y + Math.cos(p.a) * s.v * w, s.r * w * 1.6, s.c);
    }
    // a sheen along the back
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = w * 0.4;
    ctx.beginPath();
    pts.slice(0, 7).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
    // eyes
    const e = pts[0];
    for (const side of [-1, 1]) this.circle(e.x - Math.sin(e.a) * w * 0.5 * side + Math.cos(e.a) * -1, e.y + Math.cos(e.a) * w * 0.5 * side + Math.sin(e.a) * -1, Math.max(1.2, w * 0.13), '#141414');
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
