// kick.js — Spot Kick
// Ten shots at goal. Swipe up from the ball: the direction aims, a longer swipe lifts the ball higher, a faster
// one hits it harder. Bend your swipe and the ball bends the same way, which is how you get round the wall
// and fool the keeper. Hit the glowing target for double points.
import { Game, clamp, lerp, rand, pick } from './kit.js';

const SPOT = { x: 180, y: 560 };
const GOAL = { l: 70, r: 290, bar: 120, line: 232 };
const GH = GOAL.line - GOAL.bar; // goal height on screen
const KICKS = 10;
const WALL_T = 0.42;

export default class KickGame extends Game {
  constructor(env) {
    super(env, { id: 'kick', bg: '#0c1a2a' });
    this.kick = 0;
    this.results = [];
    this.score = 0;
    this.phase = 'aim';
    this.path = [];
    this.ball = null;
    this.keeper = { x: 180, tx: 180, dive: 0, side: 0 };
    this.wall = null;
    this.crowd = Array.from({ length: 140 }, (_, i) => ({ x: (i % 35) * 11 - 12 + rand(-2, 2), y: 30 + Math.floor(i / 35) * 12 + rand(-2, 2), c: pick(['#ff6b6b', '#ffd34a', '#5ab8ff', '#ffffff', '#7af0b0', '#ff9a5a']), ph: rand(0, 6) }));
    this.msg = null;
  }

  init() {
    this.env.hud.set([['kick', 'Shot', `1/${KICKS}`], ['score', 'Points', 0], ['best', 'Best', this.best() ? this.best().score : 0]]);
  }

  intro() {
    this.showIntro({
      kicker: 'Sports',
      title: 'Spot Kick',
      steps: [
        '<b>Swipe up</b> from the ball to shoot. A <b>longer</b> swipe lifts it higher.',
        '<b>Bend</b> your swipe and the ball bends too. Curl it round the wall and past the keeper.',
        'A goal is 1 point. Score through the <b>glowing target</b> for 2. You get 10 shots.',
      ],
      play: 'Take the first shot',
    });
  }

  reset() {
    this.kick = 0;
    this.results = [];
    this.score = 0;
    this.setup();
  }

  setup() {
    this.phase = 'aim';
    this.ball = { x: SPOT.x, y: SPOT.y, r: 13, h: 0, t: 0, spin: 0 };
    this.keeper = { x: 180, tx: 180, dive: 0, side: 0, h: 0, react: 0 };
    this.path = [];
    // a defensive wall from the fourth shot on
    this.wall = this.kick >= 3 ? { x: rand(120, 240), n: this.kick >= 7 ? 4 : 3, jump: 0 } : null;
    // a target somewhere tricky in the goal
    const corner = Math.random() < 0.6;
    this.target = {
      x: corner ? pick([GOAL.l + 26, GOAL.r - 26]) : rand(GOAL.l + 30, GOAL.r - 30),
      y: corner ? rand(GOAL.bar + 22, GOAL.bar + 50) : rand(GOAL.bar + 24, GOAL.line - 22),
    };
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('kick', `${Math.min(this.kick + 1, KICKS)}/${KICKS}`);
    hud.update('score', this.score);
  }

  down(p) {
    if (this.state !== 'play' || this.phase !== 'aim') return;
    if (p.y < 380) return;
    this.path = [{ x: p.x, y: p.y, t: this.t }];
  }

  move(p) {
    if (this.phase !== 'aim' || !this.path.length) return;
    this.path.push({ x: p.x, y: p.y, t: this.t });
  }

  up(p) {
    if (this.phase !== 'aim' || !this.path.length) return;
    this.path.push({ x: p.x, y: p.y, t: this.t });
    const pts = this.path;
    const a = pts[0];
    const b = pts[pts.length - 1];
    const dy = a.y - b.y;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 50 || dy < 30) {
      this.path = [];
      if (len > 10) this.env.toast('Swipe up from the ball');
      return;
    }
    // the swipe's bend: how far its middle strays from a straight line
    let bend = 0;
    for (const q of pts) {
      const d = ((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) / len;
      if (Math.abs(d) > Math.abs(bend)) bend = d;
    }
    const dur = Math.max(0.06, b.t - a.t);
    this.shoot((b.x - a.x) / dy, len, len / dur, -bend / len);
  }

  shoot(rx, len, speed, bend) {
    const gx = SPOT.x + rx * (SPOT.y - GOAL.line);
    const gh = clamp((len - 50) / 260, 0, 1.45) * GH;
    const curl = clamp(bend, -0.35, 0.35) * 420;
    const dur = clamp(0.95 - speed / 4200, 0.42, 0.9);
    this.shot = { gx, gh, curl, dur };
    this.phase = 'fly';
    this.ball.t = 0;
    this.sfx.thud();
    this.env.haptic('medium');
    // the keeper reads the shot a moment later, and a curling ball fools him a little
    const k = this.kick;
    const err = rand(-1, 1) * Math.max(10, 46 - k * 3);
    this.keeper.react = Math.max(0.1, 0.28 - k * 0.014);
    this.keeper.tx = clamp(gx - curl * 0.45 + err, GOAL.l + 12, GOAL.r - 12);
    if (this.wall) this.wall.jump = 0.001;
  }

  // where the ball is at time t (0 = spot, 1 = goal line)
  ballAt(t) {
    const s = this.shot;
    const e = 1 - Math.pow(1 - t, 1.5);
    const cx = (SPOT.x + s.gx) / 2 + s.curl;
    const x = (1 - t) * (1 - t) * SPOT.x + 2 * (1 - t) * t * cx + t * t * s.gx;
    const h = s.gh * t + s.gh * 0.55 * 4 * t * (1 - t);
    const yg = lerp(SPOT.y, GOAL.line, e);
    return { x, y: yg - h * lerp(1.35, 1, t), h, r: lerp(13, 6.5, e) };
  }

  update(dt) {
    for (const c of this.crowd) c.ph += dt * (this.msg && this.msg.goal ? 14 : 2);
    if (this.msg) {
      this.msg.t -= dt;
      if (this.msg.t <= 0 && this.state === 'play') {
        this.msg = null;
        this.kick++;
        if (this.kick >= KICKS) this.finish();
        else this.setup();
      }
    }
    if (this.wall && this.wall.jump > 0) this.wall.jump = Math.min(1, this.wall.jump + dt * 2.2);
    if (this.state !== 'play' || this.phase !== 'fly') return;
    const s = this.shot;
    const kp = this.keeper;
    const b = this.ball;
    const prevT = b.t;
    b.t = Math.min(1, b.t + dt / s.dur);
    b.spin += dt * 20;
    Object.assign(b, this.ballAt(b.t));
    // the keeper dives once he has reacted
    kp.react -= dt;
    if (kp.react <= 0) {
      const d = kp.tx - kp.x;
      const step = 330 * dt;
      kp.x += clamp(d, -step, step);
      kp.side = Math.sign(kp.tx - 180);
      kp.dive = Math.min(1, kp.dive + dt * (Math.abs(kp.tx - 180) > 30 ? 5 : 0));
      kp.h = Math.min(1, kp.h + dt * 4);
    }
    // the wall
    if (this.wall && prevT < WALL_T && b.t >= WALL_T) {
      const w = this.wall;
      const half = w.n * 13 + 4;
      const wallH = 40 + Math.sin(w.jump * Math.PI) * 18;
      if (Math.abs(b.x - w.x) < half + b.r && b.h < wallH) return this.result('Blocked by the wall', false);
    }
    if (b.t >= 1) {
      const x = s.gx;
      const y = GOAL.line - s.gh;
      const inX = x > GOAL.l + 5 && x < GOAL.r - 5;
      const inY = s.gh < GH - 4;
      const post = (Math.abs(x - GOAL.l) <= 5 || Math.abs(x - GOAL.r) <= 5) && s.gh < GH + 4;
      const bar = Math.abs(s.gh - GH) <= 4 && x > GOAL.l - 4 && x < GOAL.r + 4;
      if (post || bar) {
        this.sfx.wall(420);
        return this.result(post ? 'Off the post!' : 'Off the bar!', false);
      }
      if (!inX) return this.result('Wide', false);
      if (!inY) return this.result('Over the bar', false);
      // can the keeper reach it?
      const reach = kp.dive > 0.5 ? 40 : 26;
      const tall = kp.dive > 0.5 ? 78 : 92;
      const top = s.gh > tall && Math.abs(x - kp.x) > 12;
      if (Math.abs(x - kp.x) < reach && !top) return this.result('Saved!', false, true);
      const onTarget = Math.hypot(x - this.target.x, y - this.target.y) < 24;
      return this.result(onTarget ? 'Target! Double points' : 'GOAL!', true, false, onTarget);
    }
  }

  result(text, goal, saved, target) {
    this.phase = 'done';
    const pts = goal ? (target ? 2 : 1) : 0;
    this.score += pts;
    this.results.push(goal ? (target ? 2 : 1) : 0);
    this.msg = { text, goal, t: 1.4 };
    if (goal) {
      this.sfx.cheer();
      this.sfx.good(target ? 8 : 4);
      this.env.haptic('success');
      this.fx.burst(this.ball.x, this.ball.y, { count: target ? 40 : 22, colors: ['#ffffff', '#ffd34a', '#7af0b0'], speed: 220, life: 0.8, size: 3.5 });
    } else {
      if (saved) this.sfx.thud();
      this.sfx.miss();
      this.env.haptic('error');
    }
    this.sync();
  }

  finish() {
    this.state = 'over';
    this.sfx.whistle();
    const isBest = this.saveBest({ score: this.score, goals: this.results.filter(Boolean).length }, (o, n) => n.score > o.score);
    const goals = this.results.filter(Boolean).length;
    this.gameOver({
      kicker: 'Full time',
      title: isBest ? 'New best!' : `${this.score} points`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Points', this.score], ['Goals', `${goals}/${KICKS}`], ['Targets hit', this.results.filter((r) => r === 2).length]],
    }, 0.3);
  }

  drawKeeper(ctx) {
    const k = this.keeper;
    const lean = k.side * k.dive * 1.1;
    const lift = k.dive * 18;
    ctx.save();
    ctx.translate(k.x, GOAL.line - 4 - lift);
    ctx.rotate(lean);
    // legs, body, arms, head
    ctx.fillStyle = '#1a1a2a';
    ctx.fillRect(-9, -22, 7, 22);
    ctx.fillRect(2, -22, 7, 22);
    ctx.fillStyle = '#ffd34a';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-12, -52, 24, 32, 6) : ctx.rect(-12, -52, 24, 32);
    ctx.fill();
    const arm = k.h;
    ctx.strokeStyle = '#ffd34a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -46);
    ctx.lineTo(-22 - arm * 4, -40 - arm * 24);
    ctx.moveTo(10, -46);
    ctx.lineTo(22 + arm * 4, -40 - arm * 24);
    ctx.stroke();
    this.circle(-22 - arm * 4, -40 - arm * 24, 5, '#ffffff');
    this.circle(22 + arm * 4, -40 - arm * 24, 5, '#ffffff');
    this.circle(0, -60, 9, '#f2c49a');
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.arc(0, -63, 9, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }

  drawWall(ctx) {
    const w = this.wall;
    const e = 1 - Math.pow(1 - WALL_T, 1.5);
    const y = lerp(SPOT.y, GOAL.line, e);
    const jump = Math.sin(w.jump * Math.PI) * 22;
    for (let i = 0; i < w.n; i++) {
      const x = w.x + (i - (w.n - 1) / 2) * 26;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const by = y - jump;
      ctx.fillStyle = '#1a1a2a';
      ctx.fillRect(x - 8, by - 24, 6, 24);
      ctx.fillRect(x + 2, by - 24, 6, 24);
      ctx.fillStyle = '#e8484a';
      ctx.fillRect(x - 11, by - 56, 22, 34);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 11, by - 46, 22, 3);
      this.circle(x, by - 64, 8.5, '#d8a27a');
      ctx.fillStyle = '#2a1a10';
      ctx.beginPath();
      ctx.arc(x, by - 66, 8.5, Math.PI, 0);
      ctx.fill();
    }
  }

  draw(ctx) {
    const { W, H } = this;
    // night stadium
    this.fillScreen(this.vgrad(-this.ey, 260, ['#0a1424', '#13243a', '#1d3450']));
    ctx.fillStyle = '#0e1a2c';
    ctx.fillRect(-this.ex, 20, W + this.ex * 2, 70);
    for (const c of this.crowd) this.circle(c.x, c.y + Math.max(0, Math.sin(c.ph)) * -3, 4, c.c);
    // pitch with stripes
    ctx.fillStyle = '#2a8a4a';
    ctx.fillRect(-this.ex, 110, W + this.ex * 2, H + this.ey);
    for (let i = 0; i < 9; i++) {
      const y0 = 110 + i * 70;
      if (i % 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(-this.ex, y0, W + this.ex * 2, 70);
      }
    }
    // box lines
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-this.ex, GOAL.line);
    ctx.lineTo(W + this.ex, GOAL.line);
    ctx.moveTo(20, GOAL.line);
    ctx.lineTo(-30, 470);
    ctx.lineTo(390, 470);
    ctx.lineTo(340, GOAL.line);
    ctx.stroke();
    this.circle(SPOT.x, SPOT.y + 10, 4, 'rgba(255,255,255,0.7)');
    // the net
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(GOAL.l, GOAL.bar - 16, GOAL.r - GOAL.l, GH + 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    for (let x = GOAL.l; x <= GOAL.r; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, GOAL.bar - 16);
      ctx.lineTo(x, GOAL.line);
      ctx.stroke();
    }
    for (let y = GOAL.bar - 16; y <= GOAL.line; y += 10) {
      ctx.beginPath();
      ctx.moveTo(GOAL.l, y);
      ctx.lineTo(GOAL.r, y);
      ctx.stroke();
    }
    // target
    if (this.target && this.state === 'play') {
      const pulse = 1 + Math.sin(this.t * 5) * 0.08;
      this.circle(this.target.x, this.target.y, 22 * pulse, 'rgba(255,211,74,0.18)', '#ffd34a', 2.5);
      this.circle(this.target.x, this.target.y, 9 * pulse, null, '#ffd34a', 2);
    }
    // posts and bar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(GOAL.l - 5, GOAL.bar - 5, 5, GH + 5);
    ctx.fillRect(GOAL.r, GOAL.bar - 5, 5, GH + 5);
    ctx.fillRect(GOAL.l - 5, GOAL.bar - 5, GOAL.r - GOAL.l + 10, 5);
    const b = this.ball;
    const behind = this.phase !== 'aim' && b && b.t > 0.98;
    if (behind) this.drawBall(ctx);
    this.drawKeeper(ctx);
    const pastWall = b && b.t > WALL_T;
    if (pastWall && !behind) this.drawBall(ctx);
    if (this.wall) this.drawWall(ctx);
    if (!pastWall && b) this.drawBall(ctx);
    // swipe trail
    if (this.path.length > 1 && this.phase === 'aim') {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      this.path.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.stroke();
    }
    // shot record
    for (let i = 0; i < KICKS; i++) {
      const x = W / 2 + (i - (KICKS - 1) / 2) * 24;
      const r = this.results[i];
      const fill = r === undefined ? 'rgba(255,255,255,0.15)' : r === 2 ? '#ffd34a' : r === 1 ? '#7af0b0' : '#ff6b6b';
      this.circle(x, 612, 8, fill, i === this.kick && this.state === 'play' ? '#ffffff' : null, 2);
    }
    if (this.msg) {
      const s = 1 + Math.max(0, this.msg.t - 1.1) * 2;
      this.text(this.msg.text, W / 2, 320, { size: 34 * Math.min(s, 1.6), color: this.msg.goal ? '#ffe58a' : '#ffffff', stroke: 'rgba(0,0,0,0.5)', lw: 6 });
    } else if (this.state === 'play' && this.phase === 'aim' && this.kick === 0 && !this.path.length) {
      this.text('Swipe up from the ball', W / 2, 500, { size: 16, color: 'rgba(255,255,255,0.85)', stroke: 'rgba(0,0,0,0.3)', lw: 4 });
    } else if (this.state === 'play' && this.phase === 'aim' && this.kick === 3 && !this.path.length) {
      this.text('Bend your swipe to curl it', W / 2, 500, { size: 16, color: 'rgba(255,255,255,0.85)', stroke: 'rgba(0,0,0,0.3)', lw: 4 });
    }
  }

  drawBall(ctx) {
    const b = this.ball;
    if (!b) return;
    const e = this.phase === 'aim' ? 0 : 1 - Math.pow(1 - b.t, 1.5);
    const gy = lerp(SPOT.y, GOAL.line, e);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(b.x, gy + b.r * 0.6, b.r, b.r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    this.circle(b.x, b.y, b.r, '#ffffff', 'rgba(0,0,0,0.25)', 1);
    ctx.save();
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      const a = b.spin + (i / 5) * Math.PI * 2;
      this.circle(b.x + Math.cos(a) * b.r * 0.62, b.y + Math.sin(a) * b.r * 0.62, b.r * 0.26, '#2a2a3a');
    }
    this.circle(b.x, b.y, b.r * 0.3, '#2a2a3a');
    ctx.restore();
  }
}
