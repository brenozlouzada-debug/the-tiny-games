// brick.js — Brick Bounce
// Slide your finger anywhere to move the paddle and keep the ball in play. Break every brick to clear the stage.
// Some bricks take several hits; some drop power-ups (wide paddle, multi-ball, slow ball, extra life).
import { TAU, clamp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const COLS = 8;
const GAP = 4;
const MARGIN = 10;
const BW = (W - 2 * MARGIN - (COLS - 1) * GAP) / COLS;
const BHT = 16;
const TOP = 70;
const PY = 588;          // paddle centre y
const PH = 12;
const PW = 74;
const WIDE = 116;
const BR = 6.5;          // ball radius
const LIVES = 3;
const ROW_COLORS = ['#ff5d73', '#ff8f4d', '#ffc93d', '#9be15d', '#3ddcc4', '#4cc3ff', '#7b8cff', '#b07bff', '#ff7bd5'];
const POWERS = {
  wide: { label: 'W', color: '#4cc3ff', name: 'Wide paddle' },
  multi: { label: '3', color: '#ffc93d', name: 'Multi-ball' },
  slow: { label: 'S', color: '#9be15d', name: 'Slow ball' },
  life: { label: '♥', color: '#ff5d73', name: 'Extra life' },
};
const fmt = (n) => Number(n).toLocaleString('en-US');

export default class BrickGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(500);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.state = 'intro';
    this.t = 0;
    this.keys = { left: false, right: false };
    this.drag = null;
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['score', 'Score', 0], ['stage', 'Stage', 1], ['lives', 'Lives', '♥♥♥']]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', () => { this.drag = null; });
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open) return;
      if (e.key === 'ArrowLeft') this.keys.left = true;
      else if (e.key === 'ArrowRight') this.keys.right = true;
      else if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) this.launch();
      } else return;
      e.preventDefault();
    });
    this.on(window, 'keyup', (e) => {
      if (e.key === 'ArrowLeft') this.keys.left = false;
      if (e.key === 'ArrowRight') this.keys.right = false;
    });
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
    this.keys.left = this.keys.right = false;
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `Stage ${this.stage}`,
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
    this.buildArena();
  }

  // The arena background is drawn once per size: a neon night with stars, a glowing horizon and a floor grid.
  buildArena() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const c = this.arena || (this.arena = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#060a1c';
    g.fillRect(0, 0, w, h);
    g.translate(ox, oy);
    g.scale(s, s);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1238');
    bg.addColorStop(0.62, '#1a1450');
    bg.addColorStop(1, '#2a0f45');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(200,220,255,${0.15 + rnd() * 0.45})`;
      const z = rnd() < 0.15 ? 2 : 1.2;
      g.fillRect(rnd() * W, rnd() * H * 0.62, z, z);
    }
    // a glowing horizon with a big soft sun behind it
    const HZ = 430;
    const sun = g.createRadialGradient(W / 2, HZ, 4, W / 2, HZ, 150);
    sun.addColorStop(0, 'rgba(255,120,200,0.35)');
    sun.addColorStop(1, 'rgba(255,120,200,0)');
    g.fillStyle = sun;
    g.fillRect(0, HZ - 150, W, 300);
    g.fillStyle = 'rgba(255,140,210,0.6)';
    g.fillRect(0, HZ - 1, W, 2);
    // floor grid in perspective
    g.save();
    g.beginPath();
    g.rect(0, HZ, W, H - HZ + 10);
    g.clip();
    g.strokeStyle = 'rgba(255,110,200,0.22)';
    g.lineWidth = 1;
    for (let k = -10; k <= 10; k++) {
      g.beginPath();
      g.moveTo(W / 2 + k * 14, HZ);
      g.lineTo(W / 2 + k * 90, H + 10);
      g.stroke();
    }
    for (let d = 1; d < 14; d++) {
      const y = HZ + Math.pow(d / 13, 1.8) * (H - HZ + 10);
      g.globalAlpha = 0.3 + (d / 13) * 0.7;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.restore();
    const vig = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,10,0.4)');
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(92,200,255,0.18)';
    g.lineWidth = 6;
    g.strokeRect(1, 1, W - 2, H + 10);
    g.strokeStyle = 'rgba(92,200,255,0.6)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, W - 2, H + 10);
  }

  /* ---------- flow ---------- */
  reset() {
    this.score = 0;
    this.lives = LIVES;
    this.stage = 1;
    this.bestChain = 0;
    this.buildStage();
    this.syncHud();
  }

  buildStage() {
    const n = this.stage;
    const rows = Math.min(4 + n, 9);
    const p = Math.min(0.6 + n * 0.05, 0.92);
    let bricks;
    do {
      bricks = [];
      for (let r = 0; r < rows; r++) {
        const half = [];
        for (let c = 0; c < COLS / 2; c++) half.push(Math.random() < p);
        const full = half.concat(half.slice().reverse());
        const tough = n >= 2 && r < Math.floor(n / 2);
        full.forEach((on, c) => {
          if (!on) return;
          let hp = tough ? 2 : 1;
          if (n >= 4 && Math.random() < 0.08 + n * 0.012) hp = 3;
          bricks.push({ x: MARGIN + c * (BW + GAP), y: TOP + r * (BHT + GAP), w: BW, h: BHT, hp, max: hp, row: r, flash: 0 });
        });
      }
    } while (bricks.length < 14);
    this.bricks = bricks;
    this.caps = [];
    this.effects = { wide: 0, slow: 0 };
    this.paddle = { x: W / 2, w: PW };
    this.speed = Math.min(300 + (n - 1) * 14, 440);
    this.chain = 0;
    this.resetBall();
  }

  resetBall() {
    this.balls = [{ x: this.paddle.x, y: PY - PH / 2 - BR, vx: 0, vy: 0, stuck: true, off: 0, trail: [] }];
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Smash every brick',
      title: 'Brick Bounce',
      steps: [
        'Slide your finger <b>anywhere</b> to move the paddle. Tap to launch the ball.',
        'Where the ball hits the paddle sets its angle. Break bricks in a row for bigger points.',
        'Catch falling capsules: <b>W</b> wide paddle, <b>3</b> multi-ball, <b>S</b> slow ball, <b>♥</b> extra life.',
      ],
      buttons: [{ label: 'Start', primary: true, action: () => { this.state = 'playing'; } }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('stage', this.stage);
    hud.update('lives', this.lives > 3 ? `♥×${this.lives}` : '♥'.repeat(this.lives) + '♡'.repeat(3 - this.lives));
    hud.warn('lives', this.lives === 1);
  }

  /* ---------- input ---------- */
  toWorldX(clientX) {
    const r = this.env.stage.getBoundingClientRect();
    return (clientX - r.left - this.view.ox) / this.view.s;
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.drag) return;
    try { this.env.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.drag = { id: e.pointerId, last: e.clientX, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0 };
  }

  move(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { this.drag = null; return; }
    const dx = (e.clientX - d.last) / this.view.s;
    d.last = e.clientX;
    d.moved += Math.abs(dx);
    if (this.state !== 'playing') return;
    this.movePaddle(this.paddle.x + dx * 1.2);
  }

  up(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.moved < 8 && performance.now() - d.t0 < 400) this.launch();
  }

  movePaddle(x) {
    const p = this.paddle;
    p.x = clamp(x, p.w / 2, W - p.w / 2);
  }

  launch() {
    if (this.state !== 'playing') return;
    let any = false;
    for (const b of this.balls) {
      if (!b.stuck) continue;
      const a = clamp(b.off / (this.paddle.w / 2), -1, 1) * 0.5 + rand(-0.15, 0.15);
      b.vx = Math.sin(a) * this.speed;
      b.vy = -Math.cos(a) * this.speed;
      b.stuck = false;
      any = true;
    }
    if (any) {
      this.env.sfx.paddle();
      this.env.haptic('light');
    }
  }

  /* ---------- physics ---------- */
  frame(dt) {
    this.t += dt;
    if (this.state === 'playing') {
      const kdir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (kdir) this.movePaddle(this.paddle.x + kdir * 460 * dt);
      for (const k of ['wide', 'slow']) {
        if (this.effects[k] > 0) {
          this.effects[k] -= dt;
          if (this.effects[k] <= 0) this.effects[k] = 0;
        }
      }
      const pw = this.effects.wide > 0 ? WIDE : PW;
      this.paddle.w += (pw - this.paddle.w) * Math.min(1, dt * 10);
      this.movePaddle(this.paddle.x);
      this.step(dt);
    }
    for (const b of this.bricks) b.flash = Math.max(0, b.flash - dt * 6);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  step(dt) {
    const { sfx, haptic } = this.env;
    const slow = this.effects.slow > 0 ? 0.65 : 1;
    const pd = this.paddle;
    for (const b of this.balls) {
      if (b.stuck) {
        b.x = pd.x + b.off;
        b.y = PY - PH / 2 - BR;
        continue;
      }
      b.trail.push(b.x, b.y);
      if (b.trail.length > 14) b.trail.splice(0, 2);
      const dist = Math.hypot(b.vx, b.vy) * slow * dt;
      const n = Math.max(1, Math.ceil(dist / 3));
      const k = (slow * dt) / n;
      for (let i = 0; i < n && !b.dead; i++) {
        b.x += b.vx * k;
        b.y += b.vy * k;
        // walls
        if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); sfx.wall(250); }
        else if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); sfx.wall(250); }
        if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy); sfx.wall(250); }
        // paddle
        if (b.vy > 0 && b.y + BR >= PY - PH / 2 && b.y - BR <= PY + PH / 2 && Math.abs(b.x - pd.x) <= pd.w / 2 + BR) {
          const rel = clamp((b.x - pd.x) / (pd.w / 2), -1, 1);
          const a = rel * 1.05; // up to ~60° from straight up
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.sin(a) * sp;
          b.vy = -Math.cos(a) * sp;
          b.y = PY - PH / 2 - BR;
          this.chain = 0;
          sfx.paddle();
          haptic('tick');
        }
        // bricks (one per sub-step)
        for (let j = 0; j < this.bricks.length; j++) {
          const br = this.bricks[j];
          const cx = clamp(b.x, br.x, br.x + br.w);
          const cy = clamp(b.y, br.y, br.y + br.h);
          const dx = b.x - cx;
          const dy = b.y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 > BR * BR) continue;
          if (d2 === 0) {
            b.vy = -b.vy;
          } else {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 2 * vn * nx;
              b.vy -= 2 * vn * ny;
            }
            b.x = cx + nx * BR;
            b.y = cy + ny * BR;
          }
          this.keepSteep(b);
          this.hitBrick(j);
          break;
        }
        if (b.y > H + 30) b.dead = true;
      }
    }
    this.balls = this.balls.filter((b) => !b.dead);

    // capsules
    for (const c of this.caps) {
      c.y += 150 * dt;
      if (c.y + 7 >= PY - PH / 2 && c.y - 7 <= PY + PH / 2 && Math.abs(c.x - pd.x) <= pd.w / 2 + 14) {
        c.got = true;
        this.power(c.type, c.x);
      }
    }
    this.caps = this.caps.filter((c) => !c.got && c.y < H + 20);

    if (this.state !== 'playing') return;
    if (!this.bricks.length) this.stageClear();
    else if (!this.balls.length) this.loseLife();
  }

  // never let the ball settle into a near-flat path
  keepSteep(b) {
    const sp = Math.hypot(b.vx, b.vy);
    const min = sp * 0.3;
    if (Math.abs(b.vy) < min) {
      b.vy = (b.vy < 0 ? -1 : 1) * min;
      b.vx = Math.sign(b.vx || 1) * Math.sqrt(sp * sp - min * min);
    }
  }

  hitBrick(j) {
    const { sfx, haptic } = this.env;
    const br = this.bricks[j];
    const { s, ox, oy } = this.view;
    br.hp--;
    br.flash = 1;
    const sx = ox + (br.x + br.w / 2) * s;
    const sy = oy + (br.y + br.h / 2) * s;
    if (br.hp > 0) {
      this.score += 5;
      sfx.brick(br.row, false);
      this.syncHud();
      return;
    }
    this.bricks.splice(j, 1);
    this.chain++;
    this.bestChain = Math.max(this.bestChain, this.chain);
    const mult = Math.min(this.chain, 8);
    const pts = 10 * br.max * mult;
    this.score += pts;
    sfx.brick(br.row, true);
    haptic('light');
    const col = ROW_COLORS[br.row % ROW_COLORS.length];
    this.fx.burst(sx, sy, { count: 12, colors: [col, '#ffffff'], speed: 170 * s, life: 0.5, size: 4 * s, gravity: 500 * s, shape: 'square' });
    if (mult > 1) this.fx.text(`+${pts}`, sx, sy, { color: '#ffffff', size: 13 + mult, life: 0.6 });
    if (this.bricks.length && Math.random() < 0.13) {
      const r = Math.random();
      const type = r < 0.08 ? 'life' : r < 0.42 ? 'wide' : r < 0.74 ? 'multi' : 'slow';
      this.caps.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, type });
    }
    this.syncHud();
  }

  power(type, x) {
    const { sfx, haptic, toast } = this.env;
    const { s, ox, oy } = this.view;
    sfx.powerup();
    haptic('medium');
    toast(POWERS[type].name);
    this.fx.burst(ox + x * s, oy + PY * s, { count: 14, color: POWERS[type].color, speed: 200 * s, angle: -Math.PI / 2, spread: 2, life: 0.5, size: 4 * s });
    if (type === 'wide') this.effects.wide = 12;
    else if (type === 'slow') this.effects.slow = 9;
    else if (type === 'life') this.lives = Math.min(9, this.lives + 1);
    else if (type === 'multi') {
      const free = this.balls.filter((b) => !b.stuck);
      if (!free.length) {
        this.launch();
        free.push(...this.balls);
      }
      const src = free[0];
      if (src && this.balls.length < 12) {
        for (const da of [-0.45, 0.45]) {
          const c = Math.cos(da);
          const sn = Math.sin(da);
          const nb = { x: src.x, y: src.y, vx: src.vx * c - src.vy * sn, vy: src.vx * sn + src.vy * c, stuck: false, trail: [] };
          this.keepSteep(nb);
          this.balls.push(nb);
        }
      }
    }
    this.syncHud();
  }

  loseLife() {
    const { sfx, haptic } = this.env;
    this.lives--;
    this.caps = [];
    this.effects = { wide: 0, slow: 0 };
    this.chain = 0;
    sfx.fall();
    haptic('error');
    this.shake.add(8);
    this.syncHud();
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    this.env.toast(this.lives === 1 ? 'Last ball!' : `${this.lives} balls left`);
    this.resetBall();
  }

  stageClear() {
    const { sfx, haptic, overlay } = this.env;
    this.state = 'clear';
    const bonus = 100 * this.stage;
    this.score += bonus;
    this.balls = [];
    this.caps = [];
    sfx.win();
    haptic('success');
    this.syncHud();
    this.overTimer = setTimeout(() => {
      if (this.state !== 'clear') return;
      overlay.show({
        kicker: `Stage ${this.stage}`,
        title: 'Stage clear!',
        stats: [
          ['Stage bonus', `+${fmt(bonus)}`],
          ['Score', fmt(this.score)],
          ['Best chain', `${this.bestChain} bricks`],
        ],
        buttons: [{
          label: `Stage ${this.stage + 1}`,
          primary: true,
          action: () => {
            this.stage++;
            this.buildStage();
            this.syncHud();
            this.state = 'playing';
          },
        }],
      });
    }, 700);
  }

  gameOver() {
    const { store, sfx, overlay } = this.env;
    this.state = 'over';
    const best = store.get('best.brick', null);
    const isBest = this.score > 0 && (!best || this.score > best.score);
    if (isBest) store.set('best.brick', { score: this.score, stage: this.stage });
    this.overTimer = setTimeout(() => {
      if (this.state !== 'over') return;
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: `Reached stage ${this.stage}`,
        title: isBest ? 'New high score!' : 'Out of balls',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Score', fmt(this.score)],
          ['Best chain', `${this.bestChain} bricks`],
          ['High score', fmt(isBest ? this.score : best ? best.score : 0)],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => { this.reset(); this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 700);
  }

  /* ---------- drawing ---------- */
  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#060a1c';
    ctx.fillRect(0, 0, w, h);
    if (this.arena) ctx.drawImage(this.arena, this.shake.x, this.shake.y, w, h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);

    // bricks
    for (const b of this.bricks) {
      const col = ROW_COLORS[b.row % ROW_COLORS.length];
      const dim = b.max > 1 ? 1 - (b.max - b.hp) * 0.22 : 1;
      // a soft neon glow and a drop shadow under each brick
      ctx.globalAlpha = 0.22 * dim;
      ctx.fillStyle = col;
      ctx.beginPath();
      roundRectPath(ctx, b.x - 2.5, b.y - 2, b.w + 5, b.h + 5, 7);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#000010';
      ctx.beginPath();
      roundRectPath(ctx, b.x + 1, b.y + 3, b.w - 2, b.h, 4);
      ctx.fill();
      ctx.globalAlpha = dim;
      const bg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      bg.addColorStop(0, col);
      bg.addColorStop(1, this.shade(col, 0.68));
      ctx.fillStyle = bg;
      ctx.beginPath();
      roundRectPath(ctx, b.x, b.y, b.w, b.h, 4);
      ctx.fill();
      ctx.fillStyle = this.shade(col, 0.5);
      ctx.fillRect(b.x + 2, b.y + b.h - 3, b.w - 4, 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(b.x + 3, b.y + 2, b.w - 6, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(b.x + 3, b.y + 2, 4, 2.5);
      if (b.max > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        roundRectPath(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 3.5);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < b.hp; i++) {
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2 + (i - (b.hp - 1) / 2) * 7, b.y + b.h / 2 + 1, 2, 0, TAU);
          ctx.fill();
        }
      }
      if (b.flash > 0) {
        ctx.globalAlpha = b.flash * 0.8;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        roundRectPath(ctx, b.x, b.y, b.w, b.h, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // capsules
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 11px ${FONT}`;
    for (const c of this.caps) {
      const pw = POWERS[c.type];
      ctx.fillStyle = pw.color;
      ctx.beginPath();
      roundRectPath(ctx, c.x - 15, c.y - 7, 30, 14, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(c.x - 10, c.y - 5, 20, 2);
      ctx.fillStyle = '#0a1030';
      ctx.fillText(pw.label, c.x, c.y + 1);
    }

    // paddle
    const pd = this.paddle;
    const wideOn = this.effects.wide > 0;
    if (wideOn) {
      ctx.fillStyle = 'rgba(92,200,255,0.18)';
      ctx.beginPath();
      roundRectPath(ctx, pd.x - pd.w / 2 - 6, PY - PH / 2 - 6, pd.w + 12, PH + 12, 12);
      ctx.fill();
    }
    const under = ctx.createRadialGradient(pd.x, PY + 4, 2, pd.x, PY + 4, pd.w * 0.7);
    under.addColorStop(0, 'rgba(92,200,255,0.35)');
    under.addColorStop(1, 'rgba(92,200,255,0)');
    ctx.fillStyle = under;
    ctx.fillRect(pd.x - pd.w * 0.7, PY - pd.w * 0.3, pd.w * 1.4, pd.w * 0.7);
    const pg = ctx.createLinearGradient(0, PY - PH / 2, 0, PY + PH / 2);
    pg.addColorStop(0, '#b8e8ff');
    pg.addColorStop(0.5, '#5cc8ff');
    pg.addColorStop(1, '#2346d6');
    ctx.fillStyle = pg;
    ctx.beginPath();
    roundRectPath(ctx, pd.x - pd.w / 2, PY - PH / 2, pd.w, PH, PH / 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(pd.x - pd.w / 2 + 6, PY - PH / 2 + 2, pd.w - 12, 2);

    // balls
    const slow = this.effects.slow > 0;
    for (const b of this.balls) {
      for (let i = 0; i < b.trail.length; i += 2) {
        const k = i / b.trail.length;
        ctx.globalAlpha = k * 0.35;
        ctx.fillStyle = slow ? '#c8ff8a' : '#9fdcff';
        ctx.beginPath();
        ctx.arc(b.trail[i], b.trail[i + 1], BR * (0.4 + k * 0.5), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const halo = ctx.createRadialGradient(b.x, b.y, BR * 0.5, b.x, b.y, BR * 2.6);
      halo.addColorStop(0, slow ? 'rgba(200,255,138,0.35)' : 'rgba(159,220,255,0.35)');
      halo.addColorStop(1, 'rgba(159,220,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(b.x - BR * 2.6, b.y - BR * 2.6, BR * 5.2, BR * 5.2);
      const bg = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, BR);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(1, slow ? '#9be15d' : '#bfe6ff');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BR, 0, TAU);
      ctx.fill();
    }

    // hints and timers
    ctx.font = `800 13px ${FONT}`;
    if (this.state === 'playing' && this.balls.some((b) => b.stuck)) {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(this.t * 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Tap to launch', W / 2, PY - 60);
      ctx.globalAlpha = 1;
    }
    let tx = 12;
    ctx.textAlign = 'left';
    for (const k of ['wide', 'slow']) {
      const left = this.effects[k];
      if (left <= 0) continue;
      ctx.fillStyle = POWERS[k].color;
      ctx.fillText(`${POWERS[k].label} ${Math.ceil(left)}s`, tx, H - 18);
      tx += 52;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fx.draw(ctx);
  }

  shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
  }
}
