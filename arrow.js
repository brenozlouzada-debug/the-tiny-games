// arrow.js — Bullseye
// Ten arrows, three distances. Press and hold to draw the bow, slide your finger to steady the sight on the
// target, and let go to shoot. Your aim sways a little (more if you hold too long), and the wind pushes the
// arrow sideways, so aim into it. Score up to 10 per arrow.
import { Game, TAU, clamp, lerp, rand, pick } from './kit.js';

const TX = 180;
const TY = 250;
const DIST = [
  { m: 20, r: 92, drift: 6, wind: 2, from: 0 },
  { m: 40, r: 64, drift: 9, wind: 3.5, from: 3 },
  { m: 60, r: 46, drift: 12, wind: 5, from: 6 },
];
const ARROWS = 10;
const RINGS = ['#f4f1e8', '#f4f1e8', '#2a2a34', '#2a2a34', '#3a8ad8', '#3a8ad8', '#e8484a', '#e8484a', '#ffd34a', '#ffd34a'];

export default class ArrowGame extends Game {
  constructor(env) {
    super(env, { id: 'arrow', bg: '#7ac0e8' });
    this.n = 0;
    this.scores = [];
    this.hits = [];
    this.aim = null;
    this.flying = null;
    this.wind = 0;
    this.flag = 0;
    this.msg = null;
    this.clouds = Array.from({ length: 5 }, () => ({ x: rand(-40, 380), y: rand(30, 120), s: rand(0.6, 1.2) }));
  }

  init() {
    this.env.hud.set([['arrow', 'Arrow', `1/${ARROWS}`], ['score', 'Score', 0], ['best', 'Best', this.best() ? this.best().score : 0]]);
  }

  intro() {
    this.showIntro({
      kicker: 'Sports',
      title: 'Bullseye',
      steps: [
        '<b>Press and hold</b> to draw the bow. <b>Slide</b> your finger to move the sight.',
        '<b>Let go</b> to shoot. Hold too long and your arm starts to shake.',
        'Watch the <b>wind</b> flag and aim into it. 10 arrows, 3 distances, up to 10 points each.',
      ],
      play: 'Pick up the bow',
    });
  }

  get d() {
    return this.n >= DIST[2].from ? DIST[2] : this.n >= DIST[1].from ? DIST[1] : DIST[0];
  }

  reset() {
    this.n = 0;
    this.scores = [];
    this.hits = [];
    this.next(true);
  }

  next(first) {
    this.aim = null;
    this.flying = null;
    const d = this.d;
    // a fresh target face at each new distance
    if (first || d !== this.lastD) this.hits = [];
    this.lastD = d;
    this.wind = Math.round(rand(-d.wind, d.wind) * 2) / 2;
    if (Math.abs(this.wind) < 0.5 && Math.random() < 0.5) this.wind = pick([-1, 1]) * d.wind * 0.5;
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('arrow', `${Math.min(this.n + 1, ARROWS)}/${ARROWS}`);
    hud.update('score', this.scores.reduce((a, b) => a + b, 0));
  }

  down(p) {
    if (this.state !== 'play' || this.flying || this.msg) return;
    this.aim = { x: TX + rand(-30, 30), y: TY + rand(10, 40), px: p.x, py: p.y, draw: 0, hold: 0 };
    this.sfx.press();
  }

  move(p) {
    const a = this.aim;
    if (!a) return;
    a.x = clamp(a.x + (p.x - a.px) * 0.7, 10, 350);
    a.y = clamp(a.y + (p.y - a.py) * 0.7, 60, 470);
    a.px = p.x;
    a.py = p.y;
  }

  up() {
    const a = this.aim;
    if (!a) return;
    this.aim = null;
    if (a.draw < 0.25) return;
    const s = this.sight(a);
    const d = this.d;
    // a half-drawn bow drops the arrow low
    const drop = (1 - a.draw) * 70;
    const x = s.x + this.wind * d.drift;
    const y = s.y + drop;
    this.flying = { x0: TX, y0: 600, x, y, t: 0, dur: 0.32 + d.m / 200 };
    this.sfx.whoosh();
    this.env.haptic('light');
  }

  // where the sight is, with sway added
  sight(a) {
    const d = this.d;
    const tired = Math.max(0, a.hold - 3) * 0.9;
    const amp = (4 + d.m / 10) * (a.draw < 1 ? 1.5 : 1) * (1 + tired);
    const t = this.t;
    return {
      x: a.x + (Math.sin(t * 1.3) * 0.7 + Math.sin(t * 3.1) * 0.3) * amp,
      y: a.y + (Math.sin(t * 2.2 + 1) * 0.7 + Math.cos(t * 3.7) * 0.3) * amp,
    };
  }

  update(dt) {
    this.flag += dt * (2 + Math.abs(this.wind));
    for (const c of this.clouds) {
      c.x += this.wind * dt * 4;
      if (c.x > 420) c.x = -60;
      if (c.x < -60) c.x = 420;
    }
    if (this.msg) {
      this.msg.t -= dt;
      if (this.msg.t <= 0 && this.state === 'play') {
        this.msg = null;
        if (this.n >= ARROWS) this.finish();
        else this.next();
      }
    }
    if (this.state !== 'play') return;
    const a = this.aim;
    if (a) {
      a.draw = Math.min(1, a.draw + dt / 0.7);
      a.hold += dt;
      if (a.draw >= 1 && !a.full) {
        a.full = true;
        this.sfx.tick(true);
      }
    }
    const f = this.flying;
    if (f) {
      f.t += dt / f.dur;
      if (f.t >= 1) this.land(f);
    }
  }

  land(f) {
    this.flying = null;
    const d = this.d;
    const dist = Math.hypot(f.x - TX, f.y - TY);
    const ring = dist < d.r ? 10 - Math.floor(dist / (d.r / 10)) : 0;
    const x = dist < d.r * 0.05;
    this.scores.push(ring);
    this.n++;
    if (ring) this.hits.push({ x: f.x, y: f.y, a: rand(-0.3, 0.3) });
    this.msg = { text: ring === 0 ? 'Miss' : x ? 'X! Dead centre' : ring === 10 ? 'Bullseye!' : String(ring), t: 1.2, ring };
    if (ring >= 9) {
      this.sfx.cheer();
      this.fx.burst(f.x, f.y, { count: 24, colors: ['#ffd34a', '#ffffff'], speed: 180, life: 0.6, size: 3 });
      this.env.haptic('success');
    } else if (ring) {
      this.sfx.thud();
      this.sfx.good(ring);
    } else {
      this.sfx.miss();
    }
    this.shake.add(ring ? 2 : 0);
    this.sync();
  }

  finish() {
    this.state = 'over';
    const total = this.scores.reduce((a, b) => a + b, 0);
    const isBest = this.saveBest({ score: total, tens: this.scores.filter((s) => s === 10).length }, (o, n) => n.score > o.score);
    this.gameOver({
      kicker: 'All arrows shot',
      title: isBest ? 'New best!' : `${total} points`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Score', `${total}/100`], ['Bullseyes', this.scores.filter((s) => s === 10).length], ['Arrows', this.scores.join(' ')]],
    }, 0.3);
  }

  drawTarget(ctx) {
    const d = this.d;
    const r = d.r;
    // stand legs
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = Math.max(3, r / 12);
    ctx.beginPath();
    ctx.moveTo(TX - r * 0.6, TY + r * 1.5);
    ctx.lineTo(TX - r * 0.3, TY);
    ctx.moveTo(TX + r * 0.6, TY + r * 1.5);
    ctx.lineTo(TX + r * 0.3, TY);
    ctx.stroke();
    this.circle(TX, TY, r * 1.08, '#e8d8a0', '#b89a5a', 2);
    for (let i = 0; i < 10; i++) {
      const rr = r * (1 - i / 10);
      this.circle(TX, TY, rr, RINGS[i], i === 2 || i === 3 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.18)', 1);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(TX - 3, TY);
    ctx.lineTo(TX + 3, TY);
    ctx.moveTo(TX, TY - 3);
    ctx.lineTo(TX, TY + 3);
    ctx.stroke();
    // arrows stuck in it
    for (const h of this.hits) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.a);
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-1.5, 0, 3, 14);
      ctx.fillStyle = '#ff6b8b';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-6, 18);
      ctx.lineTo(0, 15);
      ctx.lineTo(6, 18);
      ctx.fill();
      ctx.restore();
      this.circle(h.x, h.y, 2, '#2a1a0a');
    }
  }

  drawBow(ctx) {
    const a = this.aim;
    const draw = a ? a.draw : 0;
    const bx = 180;
    const by = 560;
    const pull = draw * 34;
    ctx.save();
    ctx.translate(bx, by);
    // the bow limbs
    ctx.strokeStyle = '#7a4a2a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-82 + draw * 6, 14 + draw * 6);
    ctx.quadraticCurveTo(0, -46 - draw * 10, 82 - draw * 6, 14 + draw * 6);
    ctx.stroke();
    ctx.strokeStyle = '#c89a5a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // string
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-82 + draw * 6, 14 + draw * 6);
    ctx.lineTo(0, 14 + pull);
    ctx.lineTo(82 - draw * 6, 14 + draw * 6);
    ctx.stroke();
    // nocked arrow
    if (!this.flying && !this.msg) {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-1.5, -50, 3, 64 + pull);
      ctx.fillStyle = '#c8c8d8';
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(-5, -48);
      ctx.lineTo(5, -48);
      ctx.fill();
      ctx.fillStyle = '#ff6b8b';
      ctx.beginPath();
      ctx.moveTo(0, 4 + pull);
      ctx.lineTo(-6, 16 + pull);
      ctx.lineTo(0, 12 + pull);
      ctx.lineTo(6, 16 + pull);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, 340, ['#5aa8e0', '#8acaf0', '#c8e8f8']));
    for (const c of this.clouds) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 34 * c.s, 12 * c.s, 0, 0, TAU);
      ctx.ellipse(c.x + 18 * c.s, c.y - 8 * c.s, 20 * c.s, 12 * c.s, 0, 0, TAU);
      ctx.fill();
    }
    // far hills and the range
    ctx.fillStyle = '#7ab86a';
    ctx.beginPath();
    ctx.moveTo(-this.ex, 330);
    ctx.quadraticCurveTo(90, 280, 200, 320);
    ctx.quadraticCurveTo(300, 290, W + this.ex, 315);
    ctx.lineTo(W + this.ex, H + this.ey);
    ctx.lineTo(-this.ex, H + this.ey);
    ctx.fill();
    const g = ctx.createLinearGradient(0, 330, 0, H);
    g.addColorStop(0, '#5aa04a');
    g.addColorStop(1, '#3a7a32');
    ctx.fillStyle = g;
    ctx.fillRect(-this.ex, 340, W + this.ex * 2, H + this.ey - 340);
    // distance markers
    this.text(`${this.d.m} m`, 40, 380, { size: 13, color: 'rgba(255,255,255,0.75)' });
    this.drawTarget(ctx);
    // wind flag
    const wx = 318;
    const wy = 70;
    ctx.strokeStyle = '#5a5a66';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx, wy - 26);
    ctx.lineTo(wx, wy + 30);
    ctx.stroke();
    const len = 8 + Math.abs(this.wind) * 7;
    const dir = Math.sign(this.wind) || 1;
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 24);
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      ctx.lineTo(wx + dir * len * u, wy - 24 + Math.sin(this.flag + u * 4) * 3 * u + u * (6 - Math.abs(this.wind)));
    }
    for (let i = 8; i >= 0; i--) {
      const u = i / 8;
      ctx.lineTo(wx + dir * len * u, wy - 10 + Math.sin(this.flag + u * 4) * 3 * u + u * (6 - Math.abs(this.wind)));
    }
    ctx.fill();
    const arrow = this.wind === 0 ? 'Calm' : `${this.wind < 0 ? '←' : ''} ${Math.abs(this.wind)} ${this.wind > 0 ? '→' : ''}`.trim();
    this.text(arrow, wx, wy + 44, { size: 13, color: '#ffffff', stroke: 'rgba(0,0,0,0.3)', lw: 3 });
    this.text('wind', wx, wy + 60, { size: 10, color: 'rgba(255,255,255,0.8)' });
    // the arrow in flight
    const f = this.flying;
    if (f) {
      const e = f.t;
      const x = lerp(f.x0, f.x, e);
      const y = lerp(f.y0, f.y, e) - Math.sin(e * Math.PI) * 30;
      const sc = lerp(1, 0.35, e);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(f.x - f.x0, -(f.y - f.y0)) * (1 - e));
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-1.5 * sc, -10 * sc, 3 * sc, 60 * sc);
      ctx.fillStyle = '#ff6b8b';
      ctx.fillRect(-5 * sc, 40 * sc, 10 * sc, 10 * sc);
      ctx.restore();
    }
    // the sight
    const a = this.aim;
    if (a) {
      const s = this.sight(a);
      const ready = a.draw >= 1;
      const col = ready ? '#ffffff' : 'rgba(255,255,255,0.6)';
      this.circle(s.x, s.y, 16, null, col, 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 24, s.y);
      ctx.lineTo(s.x - 8, s.y);
      ctx.moveTo(s.x + 8, s.y);
      ctx.lineTo(s.x + 24, s.y);
      ctx.moveTo(s.x, s.y - 24);
      ctx.lineTo(s.x, s.y - 8);
      ctx.moveTo(s.x, s.y + 8);
      ctx.lineTo(s.x, s.y + 24);
      ctx.stroke();
      this.circle(s.x, s.y, 2, col);
      // draw strength
      this.panel(110, 470, 140, 10, 5, 'rgba(0,0,0,0.25)');
      this.panel(110, 470, 140 * a.draw, 10, 5, ready ? (a.hold > 3 ? '#ff8a5a' : '#7af0b0') : '#ffffff');
      if (a.hold > 3) this.text('Shaky!', W / 2, 455, { size: 13, color: '#ffe0d0', stroke: 'rgba(0,0,0,0.3)', lw: 3 });
    }
    this.drawBow(ctx);
    // arrow scores
    for (let i = 0; i < ARROWS; i++) {
      const x = W / 2 + (i - (ARROWS - 1) / 2) * 28;
      const sc = this.scores[i];
      this.panel(x - 12, 600, 24, 24, 7, sc === undefined ? 'rgba(0,0,0,0.2)' : sc >= 9 ? '#ffd34a' : sc >= 7 ? '#e8484a' : sc >= 5 ? '#3a8ad8' : sc > 0 ? '#2a2a34' : 'rgba(255,255,255,0.3)');
      this.text(sc === undefined ? '' : sc === 0 ? '·' : String(sc), x, 612, { size: 12, color: sc >= 9 ? '#2a1a00' : '#ffffff' });
    }
    if (this.msg) {
      this.text(this.msg.text, W / 2, 410, { size: this.msg.ring >= 9 ? 34 : 28, color: this.msg.ring >= 9 ? '#ffe58a' : '#ffffff', stroke: 'rgba(0,0,0,0.45)', lw: 6 });
    } else if (!a && !f && this.state === 'play' && this.n === 0) {
      this.text('Press and hold to draw', W / 2, 455, { size: 15, color: '#ffffff', stroke: 'rgba(0,0,0,0.35)', lw: 4 });
    }
  }
}
