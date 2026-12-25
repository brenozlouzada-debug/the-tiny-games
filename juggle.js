// juggle.js — Juggle Jam
// Keep the balls in the air under the circus tent. Tap near a ball to bump it back up; where you tap nudges it
// sideways. A new ball joins every so often, up to five. Let one hit the sawdust and the show is over.
import { Game, TAU, clamp, rand, fmt } from './kit.js';

const R = 26;
const G = 520;
const COLORS = [['#ff6b8b', '#ffc2cf'], ['#ffc94a', '#fff0b8'], ['#5ab8ff', '#c8e6ff'], ['#7af0b0', '#d4fbe4'], ['#b08cff', '#e2d6ff']];
const FLOOR = 572;
const MAX = 5;

export default class JuggleGame extends Game {
  constructor(env) {
    super(env, { id: 'juggle', bg: '#1a0e20' });
    this.balls = [];
    this.flags = Array.from({ length: 12 }, (_, i) => i);
  }

  init() {
    this.env.hud.set([['score', 'Bumps', 0], ['balls', 'Balls', 1], ['best', 'Best', this.best() ? fmt(this.best().score) : '–']]);
  }

  intro() {
    this.showIntro({
      kicker: 'Reflex',
      title: 'Juggle Jam',
      steps: [
        '<b>Tap near a ball</b> to bump it upward. Tap to its left to send it right, and the other way round.',
        'A new ball joins every 10 bumps, up to five. Bumps with more balls up are worth more.',
        'Bumping a ball high in the air does nothing. Wait until it falls into your reach, below the line.',
        'If any ball hits the floor, the show is over.',
      ],
      play: 'Start the show',
    });
  }

  pauseNote() { return `${this.score} bumps`; }

  reset() {
    this.balls = [];
    this.score = 0;
    this.bumps = 0;
    this.points = 0;
    this.addBall();
    this.sync();
  }

  addBall() {
    const n = this.balls.length;
    this.balls.push({ x: rand(90, 270), y: 120, vx: rand(-40, 40), vy: -60, c: COLORS[n % COLORS.length], spin: 0, vs: 0, squash: 0, face: 0, born: 0 });
    if (n) {
      this.sfx.whistle();
      this.fx.text('New ball!', this.W / 2, 160, { color: '#ffe58a', size: 22 });
    }
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', this.score);
    hud.update('balls', this.balls.length);
  }

  down(p) {
    if (this.state !== 'play') return;
    // the nearest falling or slow ball within reach of the tap
    let best = null;
    let bd = 1e9;
    for (const b of this.balls) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < R + 46 && d < bd) {
        best = b;
        bd = d;
      }
    }
    if (!best) {
      this.fx.burst(p.x, p.y, { count: 4, color: 'rgba(255,255,255,0.4)', speed: 60, life: 0.3, size: 2, gravity: 0 });
      return;
    }
    if (best.y < 250) {
      this.fx.text('Too high', best.x, best.y + R + 16, { color: 'rgba(255,255,255,0.7)', size: 14, life: 0.5 });
      return;
    }
    if (best.vy < -140) return;
    const off = clamp((best.x - p.x) / (R + 30), -1, 1);
    best.vy = -rand(560, 620) - Math.min(80, this.balls.length * 10);
    best.vx = clamp(best.vx * 0.3 + off * 170, -260, 260);
    best.vs = off * 10;
    best.squash = 1;
    best.face = 0.5;
    this.score++;
    this.bumps++;
    this.points += this.balls.length;
    this.sfx.boing();
    this.env.haptic('light');
    this.fx.burst(best.x, best.y + R * 0.6, { count: 8, colors: [best.c[0], '#ffffff'], speed: 120, life: 0.4, size: 3, angle: Math.PI / 2, spread: 1.6 });
    if (this.bumps % 10 === 0 && this.balls.length < MAX) this.addBall();
    this.sync();
  }

  key(e) {
    if (e.code !== 'Space' || this.state !== 'play') return;
    // bump the lowest ball, straight up
    const low = this.balls.reduce((a, b) => (b.y > a.y ? b : a), this.balls[0]);
    if (low) this.down({ x: low.x, y: low.y + 10 });
  }

  drop(b) {
    if (this.state !== 'play') return;
    b.y = FLOOR - R;
    this.shake.add(8);
    this.sfx.thud();
    this.env.haptic('error');
    this.fx.burst(b.x, FLOOR, { count: 24, colors: ['#e8c890', '#c8a070', b.c[0]], speed: 200, life: 0.7, size: 4, angle: -Math.PI / 2, spread: 2 });
    const isBest = this.saveBest({ score: this.score, balls: this.balls.length }, (o, n) => n.score > o.score);
    this.env.hud.update('best', fmt(this.best().score));
    this.sfx.lose();
    this.gameOver({
      kicker: 'A ball hit the floor',
      title: isBest ? 'New best!' : `${this.score} bumps`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Bumps', this.score], ['Most balls up', this.balls.length], ['Show points', fmt(this.points)]],
    }, 1);
  }

  update(dt) {
    for (const b of this.balls) {
      b.squash = Math.max(0, b.squash - dt * 5);
      b.face = Math.max(0, b.face - dt);
      b.born += dt;
    }
    if (this.state !== 'play') return;
    for (const b of this.balls) {
      b.vy += G * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += b.vs * dt;
      if (b.x < R) {
        b.x = R;
        b.vx = Math.abs(b.vx) * 0.8;
        this.sfx.tap(2);
      } else if (b.x > this.W - R) {
        b.x = this.W - R;
        b.vx = -Math.abs(b.vx) * 0.8;
        this.sfx.tap(2);
      }
      if (b.y < 60 + R && b.vy < 0) {
        b.y = 60 + R;
        b.vy = Math.abs(b.vy) * 0.3;
      }
      if (b.y > FLOOR - R) {
        this.drop(b);
        return;
      }
    }
    // balls bounce off each other a little
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i];
        const c = this.balls[j];
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < R * 2) {
          const nx = dx / d;
          const ny = dy / d;
          const push = (R * 2 - d) / 2;
          a.x -= nx * push;
          a.y -= ny * push;
          c.x += nx * push;
          c.y += ny * push;
          const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
          if (rel < 0) {
            a.vx += rel * nx * 0.9;
            a.vy += rel * ny * 0.9;
            c.vx -= rel * nx * 0.9;
            c.vy -= rel * ny * 0.9;
          }
        }
      }
    }
  }

  draw(ctx) {
    const { W, H } = this;
    // tent stripes
    const top = -this.ey;
    this.fillScreen('#3a1a3a');
    for (let i = -1; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#3a1a3a' : '#2a1030';
      ctx.beginPath();
      ctx.moveTo(W / 2, top - 40);
      ctx.lineTo(-this.ex + (i * (W + this.ex * 2)) / 10, H + this.ey);
      ctx.lineTo(-this.ex + ((i + 1) * (W + this.ex * 2)) / 10, H + this.ey);
      ctx.fill();
    }
    // spotlight
    const g = ctx.createRadialGradient(W / 2, 360, 20, W / 2, 360, 320);
    g.addColorStop(0, 'rgba(255,240,200,0.18)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-this.ex, top, W + this.ex * 2, H + this.ey * 2);
    // bunting
    for (let i = 0; i < 12; i++) {
      const x = 15 + i * 30;
      ctx.fillStyle = COLORS[i % COLORS.length][0];
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 26, 64);
      ctx.lineTo(x + 13, 84 + Math.sin(this.t * 2 + i) * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(W, 64);
    ctx.stroke();
    // reach line
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(0, 250);
    ctx.lineTo(W, 250);
    ctx.stroke();
    ctx.setLineDash([]);
    // floor ring
    ctx.fillStyle = '#c8a070';
    ctx.fillRect(-this.ex, FLOOR, W + this.ex * 2, H + this.ey - FLOOR);
    ctx.fillStyle = '#e8c890';
    ctx.fillRect(-this.ex, FLOOR, W + this.ex * 2, 6);
    ctx.fillStyle = '#ff6b8b';
    ctx.fillRect(-this.ex, FLOOR + 6, W + this.ex * 2, 8);
    // shadows then balls
    for (const b of this.balls) {
      const k = clamp(1 - (FLOOR - b.y) / 500, 0.15, 1);
      ctx.fillStyle = `rgba(0,0,0,${0.3 * k})`;
      ctx.beginPath();
      ctx.ellipse(b.x, FLOOR + 3, R * k, 5 * k, 0, 0, TAU);
      ctx.fill();
    }
    for (const b of this.balls) this.drawBall(ctx, b);
  }

  drawBall(ctx, b) {
    const sq = b.squash * 0.25;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.born < 0.4) ctx.scale(b.born / 0.4, b.born / 0.4);
    ctx.scale(1 + sq, 1 - sq);
    const g = ctx.createRadialGradient(-8, -10, 3, 0, 0, R);
    g.addColorStop(0, b.c[1]);
    g.addColorStop(1, b.c[0]);
    this.circle(0, 0, R, g);
    ctx.save();
    ctx.rotate(b.spin);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, R - 6, -0.6, 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R - 6, Math.PI - 0.6, Math.PI + 0.6);
    ctx.stroke();
    ctx.restore();
    // a face that looks where it's going
    const lx = clamp(b.vx / 200, -1, 1) * 3;
    const ly = clamp(b.vy / 400, -1, 1) * 3;
    const fall = b.vy > 200 && b.y > 380;
    this.circle(-8 + lx, -4 + ly, fall ? 4.5 : 3.5, '#1a0e20');
    this.circle(8 + lx, -4 + ly, fall ? 4.5 : 3.5, '#1a0e20');
    ctx.strokeStyle = '#1a0e20';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (b.face > 0) ctx.arc(lx, 4 + ly, 6, 0.2, Math.PI - 0.2);
    else if (fall) ctx.arc(lx, 10 + ly, 3.5, 0, TAU);
    else ctx.arc(lx, 4 + ly, 5, 0.4, Math.PI - 0.4);
    ctx.stroke();
    ctx.restore();
  }
}
