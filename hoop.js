// hoop.js — Buzzer Beater
// A 60-second basketball shootout. Drag toward the hoop to aim (a longer drag shoots harder) and let go to shoot.
// Shots from behind the line are worth 3, a clean swish adds a bonus point, and three baskets in a row puts you
// on fire: double points until you miss. A shot still in the air when the buzzer goes off still counts.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const FLOOR = 588;        // top of the court floor
const R = 13;             // ball radius
const G = 1500;           // gravity
const SUB = 1 / 240;      // physics sub-step
const BOARD_X = 336;      // front face of the backboard
const BOARD_TOP = 146;
const BOARD_BOT = 258;
const RIM_Y = 236;        // rim height before the hoop starts moving
const RIM_L = 266;        // front of the rim
const RIM_R = 326;        // back of the rim, next to the board
const PIN = 3.5;          // rim tube radius
const THREE_X = 118;      // shots from left of this line are worth 3
const TIME = 60;
const MAX_DRAG = 165;     // longest useful drag, in world units
const POWER = 7.3;        // launch speed per unit of drag
const PREVIEW_T = 0.2;    // seconds of flight the aiming dots show

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return x - Math.floor(x);
};

export default class HoopGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles();
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.layer = document.createElement('canvas');
    this.state = 'intro';
    this.t = 0;
    this.balls = [];
    this.drag = null;
    this.net = 0;
    this.hoopY = 0;
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    const best = env.store.get('best.hoop', null);
    env.hud.set([['time', 'Time', TIME], ['score', 'Score', 0], ['best', 'Best', best ? best.score : 0]]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(window, 'pointermove', (e) => this.move(e));
    this.on(window, 'pointerup', (e) => this.up(e));
    this.on(window, 'pointercancel', () => { this.drag = null; });
    this.resize();
    this.reset();
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    clearTimeout(this.overTimer);
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.drag = null;
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `${Math.ceil(this.time)} s left`,
        title: 'Paused',
        buttons: [
          { label: 'Resume', primary: true, action: () => { this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const s = Math.min(w / W, h / H);
    this.view.s = s;
    this.view.ox = (w - W * s) / 2;
    this.view.oy = (h - H * s) / 2;
    this.renderStatic();
  }

  /* ---------- flow ---------- */
  reset() {
    this.score = 0;
    this.time = TIME;
    this.made = 0;
    this.shots = 0;
    this.threes = 0;
    this.swishes = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.fire = false;
    this.buzzed = false;
    this.balls = [];
    this.spawnAt = 0;
    this.lastX = 160;
    this.fx.clear();
    this.spawn();
    this.syncHud();
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: '60-second shootout',
      title: 'Buzzer Beater',
      steps: [
        'Drag <b>toward the hoop</b> to aim. A longer drag shoots harder. Let go to shoot.',
        'Baskets are worth <b>2</b>, or <b>3</b> from behind the line. A clean <b>swish</b> adds 1.',
        'Make <b>3 in a row</b> to catch fire and score double until you miss.',
      ],
      buttons: [{ label: 'Tip off', primary: true, action: () => { this.state = 'playing'; } }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('score', this.score, true);
    hud.update('time', Math.ceil(this.time));
    hud.warn('time', this.time <= 10 && this.time > 0);
  }

  get rimY() { return RIM_Y + this.hoopY; }

  // a fresh ball on a new spot on the floor
  spawn() {
    let x;
    do x = 34 + Math.random() * 190;
    while (Math.abs(x - this.lastX) < 40);
    this.lastX = x;
    this.balls.push({ x, y: FLOOR - R, vx: 0, vy: 0, ang: Math.random() * TAU, live: true, flying: false, scored: false, done: false, touched: false, t: 0, born: this.t, pts: x < THREE_X ? 3 : 2, trail: [] });
  }

  get ball() { return this.balls.find((b) => b.live); }

  /* ---------- input ---------- */
  local(e) {
    const r = this.env.stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const b = this.ball;
    if (this.state !== 'playing' || !b || b.flying || this.time <= 0) return;
    const p = this.local(e);
    this.drag = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y };
  }

  move(e) {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    const p = this.local(e);
    this.drag.x = p.x;
    this.drag.y = p.y;
  }

  up(e) {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    const v = this.aimVelocity();
    this.drag = null;
    const b = this.ball;
    if (!v || !b || b.flying || this.state !== 'playing') return;
    b.vx = v.vx;
    b.vy = v.vy;
    b.flying = true;
    b.t = 0;
    this.shots++;
    this.env.sfx.flick(v.p);
    this.env.haptic('light');
  }

  // launch velocity for the current drag (in world units), or null if the drag is too short
  aimVelocity() {
    const d = this.drag;
    if (!d) return null;
    const s = this.view.s;
    let dx = (d.x - d.x0) / s;
    let dy = (d.y - d.y0) / s;
    const len = Math.hypot(dx, dy);
    if (len < 14) return null;
    const k = Math.min(len, MAX_DRAG) / len;
    dx *= k;
    dy *= k;
    return { vx: dx * POWER, vy: dy * POWER, p: Math.min(len, MAX_DRAG) / MAX_DRAG };
  }

  /* ---------- loop ---------- */
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const playing = this.state === 'playing';
    if (playing) {
      // the clock
      if (this.time > 0) {
        this.time = Math.max(0, this.time - dt);
        if (this.time === 0) this.buzzer();
        this.syncHud();
      }
      // the hoop starts sliding up and down once you get going
      const k = clamp((this.score - 18) / 30, 0, 1);
      this.hoopY = Math.sin(this.t * (0.7 + k * 0.6)) * 42 * k;
      // physics
      let steps = Math.round(dt / SUB);
      while (steps-- > 0) for (const b of this.balls) if (b.flying) this.step(b);
      for (const b of this.balls) {
        if (!b.flying) continue;
        b.t += dt;
        b.ang += (b.vx / R) * dt;
        b.trail.push(b.x, b.y);
        if (b.trail.length > 16) b.trail.splice(0, 2);
        if (this.fire && b.live && Math.random() < 0.8) {
          this.fx.burst(this.sx(b.x), this.sy(b.y), { count: 1, colors: ['#ffb02e', '#ff6a1f', '#ffe066'], speed: 40, life: 0.45, size: 6 * this.view.s, gravity: -120 });
        }
        if (b.live && !b.scored && b.t > 3.2) this.miss(b);
      }
      this.balls = this.balls.filter((b) => b.live || (b.t < 4 && b.x < W + 40));
      // next ball
      if (!this.ball && this.time > 0 && this.t >= this.spawnAt) this.spawn();
      if (!this.ball && this.time <= 0) this.gameOver();
    }
    this.net = Math.max(0, this.net - dt * 1.6);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  step(b) {
    const py = b.y;
    b.vy += G * SUB;
    b.x += b.vx * SUB;
    b.y += b.vy * SUB;
    const ry = this.rimY;

    // rim: two round tubes
    for (const rx of [RIM_L, RIM_R]) this.hitPoint(b, rx, ry, R + PIN, 0.5, 'rim');
    // backboard: a short vertical segment
    const top = BOARD_TOP + this.hoopY;
    const bot = BOARD_BOT + this.hoopY;
    this.hitPoint(b, BOARD_X + 3, clamp(b.y, top, bot), R + 3, 0.62, 'board');
    // the bracket between rim and board
    this.hitPoint(b, (RIM_R + BOARD_X) / 2, ry, R + 3, 0.5, 'rim');

    // a basket: the centre drops through the ring while moving down
    if (b.live && !b.scored && py < ry && b.y >= ry && b.vy > 0 && b.x > RIM_L + PIN && b.x < RIM_R - PIN) this.basket(b);

    // floor and walls
    if (b.y > FLOOR - R) {
      b.y = FLOOR - R;
      if (b.vy > 0) {
        if (b.vy > 90) this.env.sfx.dribble(b.vy);
        b.vy = -b.vy * 0.62;
        b.vx *= 0.86;
        if (Math.abs(b.vy) < 60) b.vy = 0;
        if (b.live && !b.scored) this.miss(b);
      }
    }
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.6; }
    // over the top of the board and out behind it: a miss
    if (b.x > W + R && b.live) this.miss(b);
    if (b.y > FLOOR - R - 0.5 && b.vy === 0) b.vx *= 0.995;
  }

  hitPoint(b, px, py, min, e, kind) {
    const dx = b.x - px;
    const dy = b.y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) return;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    b.x = px + nx * min;
    b.y = py + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return;
    b.vx -= (1 + e) * vn * nx;
    b.vy -= (1 + e) * vn * ny;
    // a little friction along the surface
    const tx = -ny;
    const ty = nx;
    const vt = b.vx * tx + b.vy * ty;
    b.vx -= vt * tx * 0.12;
    b.vy -= vt * ty * 0.12;
    if (b.live) b.touched = true;
    if (-vn > 60) {
      if (kind === 'rim') this.env.sfx.rim(-vn);
      else this.env.sfx.board(-vn);
      if (kind === 'rim' && -vn > 250) this.env.haptic('tick');
    }
  }

  basket(b) {
    const { sfx, haptic } = this.env;
    b.scored = true;
    b.live = false;
    this.net = 1;
    const swish = !b.touched;
    let pts = b.pts + (swish ? 1 : 0);
    if (this.fire) pts *= 2;
    const late = this.time <= 0;
    this.score += pts;
    this.made++;
    if (b.pts === 3) this.threes++;
    if (swish) this.swishes++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const x = this.sx((RIM_L + RIM_R) / 2);
    const y = this.sy(this.rimY);
    const s = this.view.s;
    let label = `+${pts}`;
    if (swish) label += ' Swish!';
    this.fx.text(label, x - 20 * s, y - 34 * s, { color: this.fire ? '#ffb02e' : '#ffffff', size: Math.round(22 * s) });
    if (late) this.fx.text('Buzzer beater!', this.sx(W / 2), this.sy(330), { color: '#ffe066', size: Math.round(26 * s), life: 1.4 });
    this.fx.burst(x, y + 20 * s, { count: swish ? 26 : 16, colors: this.fire ? ['#ffb02e', '#ff6a1f', '#ffe066'] : ['#ffffff', '#ffd166', '#7ad7ff'], speed: 220 * s, life: 0.7, size: 4 * s, gravity: 380 * s });
    if (swish) sfx.swish();
    sfx.right(this.streak);
    haptic(swish ? 'medium' : 'light');
    if (this.streak === 3 && !this.fire) {
      this.fire = true;
      this.env.toast('On fire! Double points');
      sfx.powerup();
      haptic('success');
    }
    this.spawnAt = this.t + 0.4;
    this.syncHud();
  }

  miss(b) {
    b.live = false;
    this.streak = 0;
    if (this.fire) {
      this.fire = false;
      this.env.toast('Fire’s out');
    }
    this.spawnAt = this.t + 0.35;
  }

  buzzer() {
    if (this.buzzed) return;
    this.buzzed = true;
    this.env.sfx.buzzer();
    this.env.haptic('heavy');
    this.drag = null;
    // a ball still waiting on the floor is out of time
    const b = this.ball;
    if (b && !b.flying) this.balls = this.balls.filter((x) => x !== b);
    this.syncHud();
  }

  gameOver() {
    if (this.state !== 'playing') return;
    const { store, sfx, overlay, hud } = this.env;
    this.state = 'over';
    const best = store.get('best.hoop', null);
    const isBest = this.score > 0 && (!best || this.score > best.score);
    if (isBest) {
      store.set('best.hoop', { score: this.score, made: this.made });
      hud.update('best', this.score, true);
    }
    const acc = this.shots ? Math.round((this.made / this.shots) * 100) : 0;
    this.overTimer = setTimeout(() => {
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: 'Final buzzer',
        title: isBest ? 'New record!' : `${this.score} points`,
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Points', this.score],
          ['Baskets', `${this.made} of ${this.shots} (${acc}%)`],
          ['Three-pointers', this.threes],
          ['Swishes', this.swishes],
          ['Best streak', this.bestStreak],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => { this.reset(); this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 700);
  }

  /* ---------- drawing ---------- */
  sx(x) { return this.view.ox + x * this.view.s; }
  sy(y) { return this.view.oy + y * this.view.s; }

  // the gym: back wall, crowd, lights and the wooden court, drawn once per size
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const L = this.layer;
    L.width = Math.max(1, Math.round(w * dpr));
    L.height = Math.max(1, Math.round(h * dpr));
    const g = L.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(ox, oy);
    g.scale(s, s);
    const ex = ox / s + 2;
    const ey = oy / s + 2;

    const wall = g.createLinearGradient(0, -ey, 0, FLOOR);
    wall.addColorStop(0, '#1a1446');
    wall.addColorStop(1, '#2d2163');
    g.fillStyle = wall;
    g.fillRect(-ex, -ey, W + ex * 2, FLOOR + ey);
    // big wall panels
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 2;
    for (let x = -ex + 10; x < W + ex; x += 72) {
      g.beginPath();
      g.moveTo(x, -ey);
      g.lineTo(x, 400);
      g.stroke();
    }
    // ceiling lights
    for (const lx of [60, 180, 300]) {
      const lg = g.createRadialGradient(lx, 20, 2, lx, 20, 150);
      lg.addColorStop(0, 'rgba(255,240,210,0.35)');
      lg.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = lg;
      g.fillRect(lx - 150, -ey, 300, 200 + ey);
      g.fillStyle = '#fff6dc';
      g.beginPath();
      roundRectPath(g, lx - 16, 10, 32, 6, 3);
      g.fill();
    }
    // a banner on the wall
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.beginPath();
    roundRectPath(g, 40, 96, 150, 54, 10);
    g.fill();
    g.font = `900 13px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,209,102,0.55)';
    g.fillText('HOME OF THE', 115, 114);
    g.font = `900 18px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillText('TINY HOOPERS', 115, 134);

    // bleachers with a crowd
    const stand = g.createLinearGradient(0, 400, 0, FLOOR);
    stand.addColorStop(0, '#1b1640');
    stand.addColorStop(1, '#120e2c');
    g.fillStyle = stand;
    g.fillRect(-ex, 400, W + ex * 2, FLOOR - 400);
    const shirts = ['#ff6b6b', '#ffd166', '#4cc3ff', '#9be15d', '#c49bff', '#ff9ec4', '#ffffff'];
    let n = 0;
    for (let row = 0; row < 6; row++) {
      const y = 418 + row * 28;
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(-ex, y + 16, W + ex * 2, 3);
      for (let x = -ex + (row % 2) * 9; x < W + ex; x += 18) {
        n++;
        if (hash(n) < 0.18) continue;
        const c = shirts[(hash(n + 99) * shirts.length) | 0];
        g.globalAlpha = 0.18 + row * 0.025;
        g.fillStyle = c;
        g.beginPath();
        roundRectPath(g, x - 6, y + 4, 12, 12, 4);
        g.fill();
        g.fillStyle = '#e8c4a0';
        g.beginPath();
        g.arc(x, y, 5, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    // a padded wall along the court
    g.fillStyle = '#3a2a7a';
    g.fillRect(-ex, FLOOR - 30, W + ex * 2, 30);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(-ex, FLOOR - 30, W + ex * 2, 2);
    g.font = `900 11px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let x = 40; x < W; x += 140) g.fillText('★ TINY GAMES ★', x + 30, FLOOR - 15);

    // the court floor: warm wooden planks with a shine
    const fl = g.createLinearGradient(0, FLOOR, 0, H + ey);
    fl.addColorStop(0, '#e0a868');
    fl.addColorStop(1, '#b87a3e');
    g.fillStyle = fl;
    g.fillRect(-ex, FLOOR, W + ex * 2, H - FLOOR + ey);
    g.strokeStyle = 'rgba(120,70,30,0.35)';
    g.lineWidth = 1;
    for (let y = FLOOR + 9; y < H + ey; y += 9) {
      g.beginPath();
      g.moveTo(-ex, y);
      g.lineTo(W + ex, y);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const y = FLOOR + 9 * Math.floor(hash(i + 7) * 6);
      const x = -ex + hash(i + 3) * (W + ex * 2);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 9);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(-ex, FLOOR, W + ex * 2, 2);
    // painted key under the hoop and the three-point line
    g.fillStyle = 'rgba(40,80,190,0.3)';
    g.fillRect(230, FLOOR, W + ex - 230, H - FLOOR + ey);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(230, FLOOR, 3, H - FLOOR + ey);
    g.fillStyle = '#ffffff';
    g.fillRect(THREE_X - 2, FLOOR, 4, H - FLOOR + ey);
    g.font = `900 10px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillText('3 PT', THREE_X - 24, FLOOR + 22);
    g.fillText('2 PT', THREE_X + 26, FLOOR + 22);

    // the hoop's pole (the board and rim are drawn every frame because they can move)
    const pole = g.createLinearGradient(342, 0, 356, 0);
    pole.addColorStop(0, '#8a8fb0');
    pole.addColorStop(1, '#4e5272');
    g.fillStyle = pole;
    g.fillRect(343, 200, 13, FLOOR - 200);
    g.fillStyle = '#2a2d45';
    g.fillRect(336, FLOOR - 6, 28, 8);
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.layer, this.shake.x, this.shake.y, w, h);
    ctx.save();
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    const ry = this.rimY;
    const hy = this.hoopY;

    // backboard
    ctx.fillStyle = '#5a5e80';
    ctx.fillRect(BOARD_X + 6, BOARD_TOP + hy + 40, 10, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(BOARD_X + 2, BOARD_TOP + hy + 3, 10, BOARD_BOT - BOARD_TOP);
    const bg = ctx.createLinearGradient(BOARD_X, 0, BOARD_X + 8, 0);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, '#c9cce6');
    ctx.fillStyle = bg;
    ctx.beginPath();
    roundRectPath(ctx, BOARD_X, BOARD_TOP + hy, 8, BOARD_BOT - BOARD_TOP, 3);
    ctx.fill();
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(BOARD_X, ry - 34, 3, 30);

    // rim bracket and the back of the rim
    ctx.strokeStyle = '#b8401c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(RIM_R, ry);
    ctx.lineTo(BOARD_X, ry);
    ctx.stroke();

    // the balls (their floor shadows first)
    for (const b of this.balls) {
      const k = clamp(1 - (FLOOR - R - b.y) / 400, 0.25, 1);
      ctx.fillStyle = `rgba(0,0,0,${0.28 * k})`;
      ctx.beginPath();
      ctx.ellipse(b.x, FLOOR + 3, R * (0.6 + 0.6 * k), 3.5, 0, 0, TAU);
      ctx.fill();
    }
    // the ball waiting on its spot gets a glowing ring
    const live = this.ball;
    if (live && !live.flying && this.state !== 'over') {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 5);
      ctx.strokeStyle = `rgba(255,209,102,${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(live.x, FLOOR + 3, R + 8 + pulse * 3, 5, 0, 0, TAU);
      ctx.stroke();
    }
    for (const b of this.balls) {
      if (b.flying && b.trail.length > 2) {
        for (let i = 0; i < b.trail.length; i += 2) {
          const k = i / b.trail.length;
          ctx.globalAlpha = k * (this.fire && b.live ? 0.5 : 0.18);
          ctx.fillStyle = this.fire && b.live ? '#ff8a2e' : '#ffffff';
          ctx.beginPath();
          ctx.arc(b.trail[i], b.trail[i + 1], R * (0.35 + k * 0.5), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      const pop = clamp((this.t - b.born) / 0.25, 0, 1);
      this.drawBall(b.x, b.y, R * (0.5 + 0.5 * pop), b.ang);
    }

    // net and the front of the rim, over the ball
    this.drawNet(ry);
    ctx.strokeStyle = '#ff6a2a';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(RIM_L, ry);
    ctx.lineTo(RIM_R, ry);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,180,0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(RIM_L + 2, ry - 1.4);
    ctx.lineTo(RIM_R - 2, ry - 1.4);
    ctx.stroke();

    // aiming: an arrow and the first part of the flight
    const v = this.aimVelocity();
    if (v && live && !live.flying) {
      ctx.fillStyle = '#ffffff';
      let x = live.x;
      let y = live.y;
      let vx = v.vx;
      let vy = v.vy;
      const dt = PREVIEW_T / 8;
      for (let i = 1; i <= 8; i++) {
        vy += G * dt;
        x += vx * dt;
        y += vy * dt;
        ctx.globalAlpha = 1 - i * 0.08;
        ctx.beginPath();
        ctx.arc(x, y, 4.6 - i * 0.25, 0, TAU);
        ctx.fillStyle = 'rgba(20,10,50,0.6)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 3.2 - i * 0.2, 0, TAU);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // power ring around the ball
      ctx.strokeStyle = v.p > 0.85 ? '#ff6b6b' : '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(live.x, live.y, R + 6, -Math.PI / 2, -Math.PI / 2 + TAU * v.p);
      ctx.stroke();
    }

    // points label over the waiting ball
    if (live && !live.flying && this.state === 'playing' && !this.drag) {
      const tag = live.pts === 3 ? '3 PT' : '2 PT';
      ctx.font = `900 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = 34;
      ctx.fillStyle = live.pts === 3 ? 'rgba(255,209,102,0.95)' : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      roundRectPath(ctx, live.x - tw / 2, live.y - R - 26, tw, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#1a1446';
      ctx.fillText(tag, live.x, live.y - R - 17.5);
    }

    // first-shot hint
    if (this.state === 'playing' && this.shots === 0 && !this.drag) {
      ctx.font = `800 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.3 * Math.sin(this.t * 4)})`;
      ctx.fillText('Drag toward the hoop, then let go', W / 2, 360);
    }
    if (this.fire && this.state === 'playing') {
      ctx.font = `900 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255,${150 + 60 * Math.sin(this.t * 10)},40,0.95)`;
      ctx.fillText('ON FIRE ×2', W / 2, 60);
    }
    ctx.restore();
    this.fx.draw(ctx);
  }

  drawNet(ry) {
    const { ctx } = this;
    const k = this.net;
    const sway = Math.sin(this.t * 22) * k * 4;
    const drop = k * 10;
    const n = 6;
    const top = [];
    const bot = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      top.push([RIM_L + (RIM_R - RIM_L) * u, ry + 1]);
      bot.push([RIM_L + 9 + (RIM_R - RIM_L - 18) * u + sway, ry + 40 + drop - Math.sin(u * Math.PI) * 3]);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      if (i > 0) {
        ctx.moveTo(top[i][0], top[i][1]);
        ctx.lineTo(bot[i - 1][0], bot[i - 1][1]);
      }
      if (i < n) {
        ctx.moveTo(top[i][0], top[i][1]);
        ctx.lineTo(bot[i + 1][0], bot[i + 1][1]);
      }
    }
    // two rings across the net
    for (const f of [0.4, 0.75]) {
      for (let i = 0; i <= n; i++) {
        const x = top[i][0] + (bot[i][0] - top[i][0]) * f;
        const y = top[i][1] + (bot[i][1] - top[i][1]) * f;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  drawBall(x, y, r, ang) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffb070');
    g.addColorStop(0.6, '#f0782a');
    g.addColorStop(1, '#b8501a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.strokeStyle = 'rgba(60,20,5,0.75)';
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r * 0.62, -r);
    ctx.quadraticCurveTo(-r * 0.1, 0, -r * 0.62, r);
    ctx.moveTo(r * 0.62, -r);
    ctx.quadraticCurveTo(r * 0.1, 0, r * 0.62, r);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.45, r * 0.32, r * 0.18, -0.5, 0, TAU);
    ctx.fill();
  }
}
