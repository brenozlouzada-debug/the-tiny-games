// dodge.js — Laser Dodge
// Slide your finger anywhere to steer a little glowing orb around a grid. Lasers flash a warning line, then fire.
// Spinning beams sweep the floor and pulses ripple out. Grab sparks for points and stay alive as long as you can.
// One touch of a beam ends the run.
import { Game, TAU, clamp, rand, pick, fmt } from './kit.js';

const R = 10;
const ARENA = { x: 14, y: 70, w: 332, h: 520 };
const WARN = 0.9;
const FIRE = 0.4;

export default class DodgeGame extends Game {
  constructor(env) {
    super(env, { id: 'dodge', bg: '#07060f', particles: 700 });
    this.orb = { x: 180, y: 400 };
    this.items = [];
    this.hazards = [];
    this.trail = [];
    this.time = 0;
  }

  init() {
    this.env.hud.set([['score', 'Score', 0], ['time', 'Time', '0.0'], ['sparks', 'Sparks', 0]]);
  }

  intro() {
    const b = this.best();
    this.showIntro({
      kicker: 'Reflex',
      title: 'Laser Dodge',
      steps: [
        '<b>Slide anywhere</b> on the screen to steer the orb. It moves with your finger, so you never cover it.',
        'Lasers <b>flash a warning</b> before they fire. Spinning beams and pulse rings come later.',
        `Grab <b>sparks</b> for bonus points. One hit ends the run.${b ? ` Best: <b>${fmt(b.score)}</b>.` : ''}`,
      ],
      play: 'Power up',
    });
  }

  pauseNote() { return `${this.time.toFixed(1)} s survived`; }

  reset() {
    this.orb = { x: 180, y: 400, vx: 0, vy: 0 };
    this.time = 0;
    this.sparks = 0;
    this.score = 0;
    this.hazards = [];
    this.items = [];
    this.nextT = 1.2;
    this.sparkT = 1;
    this.trail = [];
    this.dead = false;
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('time', this.time.toFixed(1));
    hud.update('sparks', this.sparks);
  }

  down() {}

  move(p) {
    if (this.state !== 'play' || this.dead) return;
    const d = this.drag;
    if (!d) return;
    if (d.lx === undefined) {
      d.lx = d.x0;
      d.ly = d.y0;
    }
    const k = 1.35;
    this.orb.x = clamp(this.orb.x + (p.x - d.lx) * k, ARENA.x + R, ARENA.x + ARENA.w - R);
    this.orb.y = clamp(this.orb.y + (p.y - d.ly) * k, ARENA.y + R, ARENA.y + ARENA.h - R);
    d.lx = p.x;
    d.ly = p.y;
  }

  key(e) {
    const step = 26;
    const o = this.orb;
    if (this.state !== 'play' || this.dead) return;
    if (e.code === 'ArrowLeft') o.x -= step;
    else if (e.code === 'ArrowRight') o.x += step;
    else if (e.code === 'ArrowUp') o.y -= step;
    else if (e.code === 'ArrowDown') o.y += step;
    o.x = clamp(o.x, ARENA.x + R, ARENA.x + ARENA.w - R);
    o.y = clamp(o.y, ARENA.y + R, ARENA.y + ARENA.h - R);
  }

  // a new hazard; harder ones unlock with time
  spawn() {
    const t = this.time;
    const kinds = ['line', 'line'];
    if (t > 8) kinds.push('cross');
    if (t > 15) kinds.push('sweep');
    if (t > 22) kinds.push('pulse');
    if (t > 30) kinds.push('grid');
    let kind = pick(kinds);
    // never more than one spinner or one pulse at a time
    if (kind === 'sweep' && this.hazards.some((h) => h.kind === 'sweep')) kind = 'line';
    if (kind === 'pulse' && this.hazards.some((h) => h.kind === 'pulse')) kind = 'line';
    const A = ARENA;
    if (kind === 'line' || kind === 'cross') {
      const vert = Math.random() < 0.5;
      const aim = Math.random() < 0.5;
      const pos = vert
        ? (aim ? this.orb.x : rand(A.x + 20, A.x + A.w - 20))
        : (aim ? this.orb.y : rand(A.y + 20, A.y + A.h - 20));
      this.hazards.push({ kind: 'beam', vert, pos, w: 16, t: 0 });
      if (kind === 'cross') {
        const pos2 = vert ? (aim ? this.orb.y : rand(A.y + 20, A.y + A.h - 20)) : (aim ? this.orb.x : rand(A.x + 20, A.x + A.w - 20));
        this.hazards.push({ kind: 'beam', vert: !vert, pos: pos2, w: 16, t: -0.25 });
      }
    } else if (kind === 'grid') {
      const vert = Math.random() < 0.5;
      const n = 4;
      const span = vert ? A.w : A.h;
      const off = rand(0, span / n);
      for (let i = 0; i < n; i++) {
        this.hazards.push({ kind: 'beam', vert, pos: (vert ? A.x : A.y) + off + (i * span) / n, w: 14, t: 0 });
      }
    } else if (kind === 'sweep') {
      const cx = rand(A.x + 60, A.x + A.w - 60);
      const cy = rand(A.y + 80, A.y + A.h - 80);
      this.hazards.push({ kind: 'sweep', x: cx, y: cy, a: rand(0, TAU), spin: (Math.random() < 0.5 ? -1 : 1) * rand(0.8, 1.2), len: 150, t: 0, life: 4 });
    } else {
      this.hazards.push({ kind: 'pulse', x: this.orb.x + rand(-60, 60), y: this.orb.y + rand(-60, 60), r: 0, t: 0 });
    }
    this.sfx.warn();
  }

  hit(h) {
    const o = this.orb;
    if (h.kind === 'beam') {
      if (h.t < WARN || h.t > WARN + FIRE) return false;
      const d = h.vert ? Math.abs(o.x - h.pos) : Math.abs(o.y - h.pos);
      return d < h.w / 2 + R - 3;
    }
    if (h.kind === 'sweep') {
      if (h.t < WARN) return false;
      const dx = o.x - h.x;
      const dy = o.y - h.y;
      for (const a of [h.a, h.a + Math.PI]) {
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        const along = dx * ux + dy * uy;
        if (along < 0 || along > h.len) continue;
        if (Math.abs(dx * uy - dy * ux) < 7 + R - 3) return true;
      }
      return Math.hypot(dx, dy) < 14 + R - 3;
    }
    if (h.kind === 'pulse') {
      if (h.t < WARN) return false;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      return Math.abs(d - h.r) < 6 + R - 3;
    }
    return false;
  }

  die() {
    this.dead = true;
    this.shake.add(12);
    this.sfx.crash();
    this.env.haptic('error');
    this.fx.burst(this.orb.x, this.orb.y, { count: 40, colors: ['#5af0ff', '#ffffff', '#ff5af0'], speed: 300, life: 0.9, size: 4 });
    const isBest = this.saveBest({ score: this.score, time: Math.round(this.time * 10) / 10 }, (o, n) => n.score > o.score);
    this.gameOver({
      kicker: 'Zapped',
      title: isBest ? 'New best!' : `${fmt(this.score)} points`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Score', fmt(this.score)], ['Survived', `${this.time.toFixed(1)} s`], ['Sparks', this.sparks]],
    }, 1.1);
  }

  update(dt) {
    for (const it of this.items) it.age += dt;
    if (this.state !== 'play' || this.dead) return;
    this.time += dt;
    this.score = Math.floor(this.time * 10) + this.sparks * 25;
    this.trail.push({ x: this.orb.x, y: this.orb.y });
    if (this.trail.length > 14) this.trail.shift();
    // hazards
    this.nextT -= dt;
    if (this.nextT <= 0) {
      this.spawn();
      this.nextT = Math.max(0.5, 1.7 - this.time * 0.025) * rand(0.8, 1.2);
    }
    for (const h of this.hazards) {
      const before = h.t;
      h.t += dt;
      if (h.kind === 'beam' && before < WARN && h.t >= WARN) this.sfx.zap();
      if (h.kind === 'sweep' && h.t >= WARN) h.a += h.spin * dt;
      if (h.kind === 'pulse' && h.t >= WARN) h.r += 150 * dt;
      if (this.hit(h)) {
        this.die();
        return;
      }
    }
    this.hazards = this.hazards.filter((h) => {
      if (h.kind === 'beam') return h.t < WARN + FIRE + 0.15;
      if (h.kind === 'sweep') return h.t < WARN + h.life;
      return h.r < 520;
    });
    // sparks
    this.sparkT -= dt;
    if (this.sparkT <= 0 && this.items.length < 3) {
      this.sparkT = rand(1.4, 2.6);
      this.items.push({ x: rand(ARENA.x + 24, ARENA.x + ARENA.w - 24), y: rand(ARENA.y + 24, ARENA.y + ARENA.h - 24), age: 0 });
    }
    this.items = this.items.filter((it) => {
      if (Math.hypot(it.x - this.orb.x, it.y - this.orb.y) < R + 12) {
        this.sparks++;
        this.sfx.gem();
        this.env.haptic('light');
        this.fx.burst(it.x, it.y, { count: 14, colors: ['#ffe58a', '#ffffff'], speed: 160, life: 0.5, size: 3, gravity: 0 });
        this.fx.text('+25', it.x, it.y - 14, { color: '#ffe58a', size: 16 });
        return false;
      }
      return it.age < 7;
    });
    this.sync();
  }

  draw(ctx) {
    const A = ARENA;
    this.fillScreen('#07060f');
    // arena
    this.panel(A.x, A.y, A.w, A.h, 18, '#0c0a1c', 'rgba(120,140,255,0.25)');
    ctx.save();
    ctx.beginPath();
    ctx.rect(A.x, A.y, A.w, A.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(120,140,255,0.07)';
    ctx.lineWidth = 1;
    for (let x = A.x; x < A.x + A.w; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, A.y);
      ctx.lineTo(x, A.y + A.h);
      ctx.stroke();
    }
    for (let y = A.y; y < A.y + A.h; y += 26) {
      ctx.beginPath();
      ctx.moveTo(A.x, y);
      ctx.lineTo(A.x + A.w, y);
      ctx.stroke();
    }
    // sparks
    for (const it of this.items) {
      const pulse = 1 + Math.sin(it.age * 8) * 0.15;
      const fade = it.age > 6 ? 0.5 + Math.sin(it.age * 30) * 0.5 : 1;
      ctx.globalAlpha = fade;
      this.circle(it.x, it.y, 14 * pulse, 'rgba(255,229,138,0.18)');
      ctx.fillStyle = '#ffe58a';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + it.age * 2;
        const rr = k % 2 ? 3 : 8 * pulse;
        ctx.lineTo(it.x + Math.cos(a) * rr, it.y + Math.sin(a) * rr);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // hazards
    for (const h of this.hazards) this.drawHazard(ctx, h);
    ctx.restore();
    // orb
    if (!this.dead) {
      this.trail.forEach((p, i) => this.circle(p.x, p.y, R * (i / this.trail.length), `rgba(90,240,255,${(i / this.trail.length) * 0.25})`));
      const o = this.orb;
      this.circle(o.x, o.y, R + 8, 'rgba(90,240,255,0.15)');
      const g = ctx.createRadialGradient(o.x - 3, o.y - 3, 1, o.x, o.y, R);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#5af0ff');
      this.circle(o.x, o.y, R, g);
    }
    if (this.state === 'play' && this.time < 2.5) this.text('Slide anywhere to move', this.W / 2, 620, { size: 14, color: 'rgba(255,255,255,0.6)', alpha: clamp(2.5 - this.time, 0, 1) });
  }

  drawHazard(ctx, h) {
    const A = ARENA;
    if (h.kind === 'beam') {
      if (h.t < 0) return;
      const firing = h.t >= WARN && h.t <= WARN + FIRE;
      const done = h.t > WARN + FIRE;
      const a = done ? clamp(1 - (h.t - WARN - FIRE) / 0.15, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      if (!firing && !done) {
        const blink = Math.sin(h.t * 30) > 0 ? 0.6 : 0.25;
        ctx.strokeStyle = `rgba(255,80,120,${blink})`;
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (h.vert) {
          ctx.moveTo(h.pos, A.y);
          ctx.lineTo(h.pos, A.y + A.h);
        } else {
          ctx.moveTo(A.x, h.pos);
          ctx.lineTo(A.x + A.w, h.pos);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        // closing brackets show the time left
        const k = 1 - h.t / WARN;
        ctx.fillStyle = 'rgba(255,80,120,0.12)';
        if (h.vert) ctx.fillRect(h.pos - h.w / 2 - k * 30, A.y, h.w + k * 60, A.h);
        else ctx.fillRect(A.x, h.pos - h.w / 2 - k * 30, A.w, h.w + k * 60);
      } else {
        const w = h.w * (firing ? 1 + Math.sin(h.t * 60) * 0.1 : 1);
        ctx.fillStyle = 'rgba(255,60,120,0.35)';
        if (h.vert) ctx.fillRect(h.pos - w, A.y, w * 2, A.h);
        else ctx.fillRect(A.x, h.pos - w, A.w, w * 2);
        ctx.fillStyle = '#ff5a8a';
        if (h.vert) ctx.fillRect(h.pos - w / 2, A.y, w, A.h);
        else ctx.fillRect(A.x, h.pos - w / 2, A.w, w);
        ctx.fillStyle = '#ffffff';
        if (h.vert) ctx.fillRect(h.pos - w / 6, A.y, w / 3, A.h);
        else ctx.fillRect(A.x, h.pos - w / 6, A.w, w / 3);
      }
      ctx.restore();
    } else if (h.kind === 'sweep') {
      const live = h.t >= WARN;
      const fadeOut = clamp((WARN + h.life - h.t) / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = live ? fadeOut : 0.5 + Math.sin(h.t * 30) * 0.3;
      ctx.translate(h.x, h.y);
      ctx.rotate(h.a);
      if (live) {
        ctx.fillStyle = 'rgba(255,170,60,0.3)';
        ctx.fillRect(-h.len, -10, h.len * 2, 20);
        ctx.fillStyle = '#ffaa3c';
        ctx.fillRect(-h.len, -5, h.len * 2, 10);
        ctx.fillStyle = '#fff6e0';
        ctx.fillRect(-h.len, -1.5, h.len * 2, 3);
      } else {
        ctx.strokeStyle = 'rgba(255,170,60,0.7)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-h.len, 0);
        ctx.lineTo(h.len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      this.circle(h.x, h.y, 14, '#3a2a10', '#ffaa3c', 3);
    } else if (h.kind === 'pulse') {
      if (h.t < WARN) {
        const k = h.t / WARN;
        this.circle(h.x, h.y, 6 + k * 10, `rgba(170,120,255,${0.4 + Math.sin(h.t * 30) * 0.3})`);
        this.circle(h.x, h.y, 30 * (1 - k) + 8, null, 'rgba(170,120,255,0.6)', 2);
      } else {
        this.circle(h.x, h.y, h.r, null, 'rgba(170,120,255,0.35)', 16);
        this.circle(h.x, h.y, h.r, null, '#c8a0ff', 6);
        this.circle(h.x, h.y, 8, '#c8a0ff');
      }
    }
  }
}
