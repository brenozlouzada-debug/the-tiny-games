// orbit.js — Orbit Hop
// Your little moon circles a planet. Tap to let go: it flies off in a straight line, the way it was heading.
// Get caught by the next planet's pull to keep climbing through space. Grab stars on the way. Planets don't
// hold you forever, and later ones drift and spin you faster.
import { Game, TAU, clamp, lerp, rand, pick } from './kit.js';

const SPEED = 400;
const CAM_Y = 470; // where the current planet sits on screen
const PLANET_COLORS = [
  ['#ff8a5a', '#c84a2a'], ['#5ab8ff', '#2a6ac8'], ['#7af0b0', '#2a9a6a'], ['#ffd34a', '#c8902a'],
  ['#b08cff', '#6a4ac8'], ['#ff6b9a', '#c83a6a'], ['#5ae0e0', '#2a8a9a'],
];

export default class OrbitGame extends Game {
  constructor(env) {
    super(env, { id: 'orbit', bg: '#070a1c' });
    this.planets = [];
    this.stars = [];
    this.trail = [];
    this.bg = Array.from({ length: 90 }, () => ({ x: rand(-40, 400), y: rand(0, 900), z: rand(0.15, 0.6), r: rand(0.5, 1.6) }));
    this.cam = 0;
    this.ball = { x: 180, y: 0, mode: 'orbit' };
    this.score = 0;
    this.got = 0;
  }

  init() {
    this.env.hud.set([['score', 'Planets', 0], ['stars', 'Stars', 0], ['best', 'Best', this.bestScore()]]);
  }

  bestScore() {
    const b = this.best();
    return b ? b.score : 0;
  }

  intro() {
    this.showIntro({
      kicker: 'Arcade',
      title: 'Orbit Hop',
      steps: [
        'Your moon circles a planet. <b>Tap</b> to let go. It flies straight, the way it was heading.',
        'Pass close to the next planet and its <b>pull</b> catches you. Grab <b>stars</b> on the way.',
        'Don’t stay too long: planets only hold you for a few seconds.',
      ],
      play: 'Launch',
    });
  }

  reset() {
    this.planets = [];
    this.stars = [];
    this.trail = [];
    this.score = 0;
    this.got = 0;
    const first = this.makePlanet(180, 470, 0);
    first.r = 24;
    first.ring = 70;
    first.visited = true;
    this.planets.push(first);
    while (this.planets.length < 6) this.addPlanet();
    this.cam = first.y - CAM_Y;
    this.capture(first, 180, 470 - (first.r + 24), 1);
    this.ball.dir = 1;
    this.sync();
  }

  makePlanet(x, y, n) {
    const r = rand(13, 22);
    const [c1, c2] = pick(PLANET_COLORS);
    return {
      x, y, bx: x, r, ring: r + clamp(48 - n * 0.6, 34, 48), c1, c2, visited: false, hold: 0,
      drift: n > 6 && Math.random() < clamp((n - 6) / 14, 0, 0.7) ? rand(30, 70) * pick([-1, 1]) : 0,
      phase: rand(0, TAU), ringed: Math.random() < 0.3, spots: Array.from({ length: 3 }, () => [rand(-0.5, 0.5), rand(-0.5, 0.5), rand(0.15, 0.3)]),
    };
  }

  addPlanet() {
    const last = this.planets[this.planets.length - 1];
    const n = this.planets.length;
    let x = rand(56, 304);
    if (Math.abs(x - last.bx) < 50) x = clamp(last.bx + pick([-1, 1]) * rand(70, 140), 56, 304);
    const y = last.y - rand(150, 205 + Math.min(n, 20));
    const p = this.makePlanet(x, y, n);
    this.planets.push(p);
    // a star or two along the way
    if (Math.random() < 0.7) {
      const t = rand(0.35, 0.65);
      this.stars.push({ x: lerp(last.bx, x, t) + rand(-30, 30), y: lerp(last.y, y, t), got: false, spin: rand(0, TAU) });
    }
  }

  capture(p, x, y, dir) {
    const b = this.ball;
    b.mode = 'orbit';
    b.p = p;
    b.ang = Math.atan2(y - p.y, x - p.x);
    b.rad = Math.hypot(x - p.x, y - p.y);
    b.dir = dir;
    p.hold = 0;
    if (!p.visited) {
      p.visited = true;
      this.score++;
      this.sfx.good(Math.min(this.score, 12));
      this.env.haptic('light');
      this.fx.burst(p.x, p.y, { count: 16, colors: [p.c1, '#ffffff'], speed: 160, life: 0.6, size: 3 });
      while (this.planets.filter((q) => !q.visited).length < 5) this.addPlanet();
    }
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', this.score);
    hud.update('stars', this.got);
    hud.update('best', Math.max(this.score, this.bestScore()));
  }

  spinSpeed() { return Math.min(3.6, 1.7 + this.score * 0.05); }
  holdLimit() { return Math.max(3.2, 7 - this.score * 0.12); }

  launch() {
    const b = this.ball;
    if (b.mode !== 'orbit') return;
    const p = b.p;
    // tangent direction of travel
    const tx = -Math.sin(b.ang) * b.dir;
    const ty = Math.cos(b.ang) * b.dir;
    b.mode = 'fly';
    b.from = p;
    b.vx = tx * SPEED;
    b.vy = ty * SPEED;
    b.flyT = 0;
    this.sfx.whoosh();
  }

  down() {
    if (this.state === 'play') this.launch();
  }

  key(e) {
    if (e.code === 'Space' && this.state === 'play') this.launch();
  }

  update(dt) {
    for (const p of this.planets) {
      if (p.drift) p.x = p.bx + Math.sin(this.t * 0.9 + p.phase) * p.drift;
    }
    for (const s of this.stars) s.spin += dt * 2;
    if (this.state !== 'play') return;
    const b = this.ball;
    if (b.mode === 'orbit') {
      const p = b.p;
      const want = p.r + 24;
      b.rad = lerp(b.rad, want, Math.min(1, dt * 4));
      b.ang += (this.spinSpeed() * b.dir * 70 / b.rad) * dt;
      b.x = p.x + Math.cos(b.ang) * b.rad;
      b.y = p.y + Math.sin(b.ang) * b.rad;
      p.hold += dt;
      if (p.hold > this.holdLimit() && p.visited) {
        // the planet lets go by itself
        this.env.toast('Too slow! The planet let go');
        this.launch();
      }
    } else {
      b.flyT += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      for (const p of this.planets) {
        if (p === b.from && b.flyT < 0.4) continue;
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < p.ring) {
          const cross = (b.x - p.x) * b.vy - (b.y - p.y) * b.vx;
          this.capture(p, b.x, b.y, cross >= 0 ? 1 : -1);
          break;
        }
      }
      if (b.mode === 'fly') {
        const sy = b.y - this.cam;
        const top = Math.min(...this.planets.map((p) => p.y));
        if (b.x < -this.ex - 30 || b.x > this.W + this.ex + 30 || sy > this.H + this.ey + 30 || b.y < top - 220 || b.flyT > 2.6) this.lose();
      }
    }
    // stars
    for (const s of this.stars) {
      if (!s.got && Math.hypot(s.x - b.x, s.y - b.y) < 20) {
        s.got = true;
        this.got++;
        this.sfx.coin();
        this.fx.burst(s.x, s.y, { count: 10, colors: ['#ffe58a', '#ffffff'], speed: 120, life: 0.5, size: 2.5 });
        this.sync();
      }
    }
    this.trail.push({ x: b.x, y: b.y });
    if (this.trail.length > 18) this.trail.shift();
    // camera follows the planet you're on (or the moon while flying)
    const target = (b.mode === 'orbit' ? b.p.y : Math.min(b.y + 120, b.from.y)) - CAM_Y;
    this.cam = lerp(this.cam, Math.min(this.cam, target), Math.min(1, dt * 3));
    if (b.mode === 'orbit') this.cam = lerp(this.cam, target, Math.min(1, dt * 2));
    // forget planets far below
    const cut = this.cam + this.H + 300;
    this.planets = this.planets.filter((p) => p.y < cut || p === b.p);
    this.stars = this.stars.filter((s) => s.y < cut);
  }

  lose() {
    if (this.state !== 'play') return;
    this.state = 'over';
    this.sfx.bad();
    this.env.haptic('error');
    this.shake.add(8);
    const isBest = this.saveBest({ score: this.score, stars: this.got }, (o, n) => n.score > o.score || (n.score === o.score && n.stars > o.stars));
    this.gameOver({
      kicker: 'Lost in space',
      title: isBest ? 'New best!' : `${this.score} planet${this.score === 1 ? '' : 's'}`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Planets', this.score], ['Stars', this.got], ['Best', Math.max(this.score, this.bestScore())]],
    }, 0.8);
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#0a0620', '#070a1c', '#0a1430']));
    // parallax stars
    for (const s of this.bg) {
      const y = (((s.y - this.cam * s.z) % 900) + 900) % 900 - 130;
      this.circle(s.x, y, s.r, `rgba(255,255,255,${0.25 + s.z})`);
    }
    ctx.save();
    ctx.translate(0, -this.cam);
    const b = this.ball;
    // planets
    for (const p of this.planets) {
      const cur = b.mode === 'orbit' && b.p === p;
      const warn = cur ? clamp((p.hold - this.holdLimit() * 0.55) / (this.holdLimit() * 0.45), 0, 1) : 0;
      ctx.setLineDash([3, 7]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = warn > 0 ? `rgba(255,${Math.round(200 - warn * 150)},${Math.round(200 - warn * 150)},${0.35 + warn * 0.4})` : p.visited ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.ring, this.t * 0.3, this.t * 0.3 + TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!p.visited) this.circle(p.x, p.y, p.ring, 'rgba(255,255,255,0.03)');
      const g = ctx.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.4, p.r * 0.2, p.x, p.y, p.r);
      g.addColorStop(0, p.c1);
      g.addColorStop(1, p.c2);
      this.circle(p.x, p.y, p.r, g);
      for (const [sx, sy, sr] of p.spots) this.circle(p.x + sx * p.r, p.y + sy * p.r, sr * p.r, 'rgba(0,0,0,0.13)');
      if (p.ringed) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.45, -0.35, 0, TAU);
        ctx.stroke();
      }
    }
    // stars to collect
    for (const s of this.stars) {
      if (s.got) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.sin(s.spin) * 0.3);
      ctx.fillStyle = '#ffe58a';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 4 : 10;
        const a = (i / 10) * TAU - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.fill();
      ctx.restore();
    }
    // aim guide
    if (b.mode === 'orbit' && this.state === 'play') {
      const tx = -Math.sin(b.ang) * b.dir;
      const ty = Math.cos(b.ang) * b.dir;
      const len = this.score < 3 ? 160 : 70;
      const g2 = ctx.createLinearGradient(b.x, b.y, b.x + tx * len, b.y + ty * len);
      g2.addColorStop(0, 'rgba(255,255,255,0.5)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g2;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + tx * len, b.y + ty * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // trail and moon
    this.trail.forEach((p, i) => this.circle(p.x, p.y, 2 + (i / this.trail.length) * 4, `rgba(200,230,255,${(i / this.trail.length) * 0.35})`));
    this.circle(b.x, b.y, 12, 'rgba(200,230,255,0.15)');
    this.circle(b.x, b.y, 7.5, '#eef4ff');
    this.circle(b.x - 2, b.y - 1.5, 2, 'rgba(0,0,0,0.12)');
    ctx.restore();
    if (this.state === 'play' && this.score === 0) this.text('Tap to let go', W / 2, 120, { size: 18, color: 'rgba(255,255,255,0.7)' });
  }
}
