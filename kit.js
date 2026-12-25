// kit.js — the shared frame for the newer games.
// A game extends Game and fills in init / reset / update / draw and the input hooks it needs (down, move, up, key).
// Game handles the canvas (a fixed W×H world, letterboxed to fit the screen), pointer input in world units,
// pause and resume, timers that stop while paused, canvas buttons, intro and game-over cards, and saved bests.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath, easeOutBack, easeOutCubic } from './core.js';

export { TAU, clamp, lerp, rand, FONT, roundRectPath, easeOutBack, easeOutCubic, Particles };

export const pick = (a) => a[(Math.random() * a.length) | 0];
export const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
// a small repeatable random number maker, for levels that must come out the same every time
export const seeded = (seed) => {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const fmt = (n) => Math.floor(n).toLocaleString('en-US');

export class Game {
  constructor(env, o = {}) {
    this.env = env;
    this.id = o.id;
    this.W = o.W || 360;
    this.H = o.H || 640;
    this.bg = o.bg || '#0d0a1d';
    this.calm = !!o.calm; // toys: no pause card, they just carry on
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(o.particles || 500);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.tick(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.ex = 0;
    this.ey = 0;
    this.state = 'intro';
    this.t = 0;
    this.timers = [];
    this.buttons = [];
    this.drag = null;
    this.sfx = env.sfx;
  }

  /* ---------- hooks a game fills in ---------- */
  init() {}
  reset() {}
  update() {}
  draw() {}
  down() {}
  move() {}
  up() {}
  key() {}
  resized() {}
  pauseNote() { return ''; }

  /* ---------- lifecycle ---------- */
  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    this.on(env.stage, 'pointerdown', (e) => {
      if (env.overlay.open) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const p = this.toWorld(e);
      if (this.hitButton(p)) return;
      if (!this.drag) this.drag = { id: e.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, t0: this.t, moved: 0 };
      this.down(p, e);
    });
    this.on(window, 'pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const p = this.toWorld(e);
      this.drag.moved = Math.max(this.drag.moved, Math.hypot(p.x - this.drag.x0, p.y - this.drag.y0));
      this.drag.x = p.x;
      this.drag.y = p.y;
      this.move(p, e);
    });
    const end = (e, cancel) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const d = this.drag;
      this.drag = null;
      this.up(cancel ? { x: d.x, y: d.y } : this.toWorld(e), d, cancel);
    };
    this.on(window, 'pointerup', (e) => end(e, false));
    this.on(window, 'pointercancel', (e) => end(e, true));
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open || e.repeat) return;
      this.key(e);
    });
    this.resize();
    this.init();
    this.loop.start();
    this.intro();
  }

  destroy() {
    this.loop.stop();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
    this.timers = [];
  }

  pause() {
    this.loop.stop();
    this.drag = null;
    if (this.state === 'play') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state !== 'paused' || this.env.overlay.open) return;
    if (this.calm) {
      this.state = 'play';
      return;
    }
    const note = this.pauseNote();
    this.env.overlay.show({
      kicker: note,
      title: 'Paused',
      buttons: [
        { label: 'Resume', primary: true, action: () => { this.state = 'play'; } },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    });
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const s = Math.min(w / this.W, h / this.H);
    this.view.s = s;
    this.view.ox = (w - this.W * s) / 2;
    this.view.oy = (h - this.H * s) / 2;
    this.ex = this.view.ox / s;
    this.ey = this.view.oy / s;
    this.resized();
  }

  toWorld(e) {
    const r = this.env.stage.getBoundingClientRect();
    const { s, ox, oy } = this.view;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  }

  // run fn after `sec` seconds of game time (timers wait while paused)
  after(sec, fn) {
    const tm = { t: sec, fn };
    this.timers.push(tm);
    return tm;
  }

  tick(dt) {
    this.t += dt;
    if (this.state !== 'paused') {
      if (this.timers.length) {
        const due = [];
        this.timers = this.timers.filter((tm) => {
          tm.t -= dt;
          if (tm.t <= 0) {
            due.push(tm);
            return false;
          }
          return true;
        });
        for (const tm of due) tm.fn();
      }
      this.update(dt);
      this.fx.update(dt);
      this.shake.update(dt);
    }
    this.render();
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    this.draw(ctx);
    this.fx.draw(ctx);
    this.drawButtons(ctx);
    if (this.drawTop) this.drawTop(ctx);
  }

  /* ---------- flow ---------- */
  showIntro({ kicker = '', title = '', steps = null, text = '', html = '', play = 'Play', extra = [] }) {
    this.state = 'intro';
    return this.env.overlay.show({
      kicker, title, steps, text, html,
      buttons: [{ label: play, primary: true, action: () => this.begin() }, ...extra],
    });
  }

  begin() {
    this.timers = [];
    this.fx.clear();
    this.reset();
    this.state = 'play';
  }

  gameOver({ kicker = '', title = 'Game over', stats = null, badge = '', again = 'Play again', extra = [], text = '' }, delay = 0.7) {
    this.state = 'over';
    this.drag = null;
    this.after(delay, () => this.env.overlay.show({
      kicker, title, stats, badge, text,
      buttons: [
        { label: again, primary: true, action: () => this.begin() },
        ...extra,
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  // an intro card with a grid of levels; a level opens once the one before it has a star
  showLevels({ kicker = '', title = '', steps = null, text = '', total, stars = [], onPick, extra = [] }) {
    this.state = 'intro';
    let next = 0;
    while (next < total - 1 && stars[next] > 0) next++;
    const cells = Array.from({ length: total }, (_, i) => {
      const open = i === 0 || stars[i - 1] > 0 || stars[i] > 0;
      const s = stars[i] || 0;
      return `<button class="lvl-btn${i === next ? ' next' : ''}" data-lvl="${i}"${open ? '' : ' disabled'}>${i + 1}<small>${s ? '★'.repeat(s) : open ? '·' : '🔒'}</small></button>`;
    }).join('');
    const card = this.env.overlay.show({
      kicker, title, steps, text,
      html: `<div class="lvl-grid">${cells}</div>`,
      buttons: [{ label: `Play level ${next + 1}`, primary: true, action: () => onPick(next) }, ...extra],
    });
    for (const b of card.querySelectorAll('[data-lvl]')) {
      b.addEventListener('click', () => {
        this.sfx.ui();
        this.env.haptic('light');
        this.env.overlay.hide();
        onPick(Number(b.dataset.lvl));
      });
    }
    return card;
  }

  /* ---------- saving ---------- */
  best() { return this.env.store.get(`best.${this.id}`, null); }
  // keeps rec if there's no best yet or better(old, rec) says so; returns true when it's a new best
  saveBest(rec, better) {
    const prev = this.best();
    if (prev && !better(prev, rec)) return false;
    this.env.store.set(`best.${this.id}`, rec);
    return true;
  }
  load(key, def) { return this.env.store.get(`${this.id}.${key}`, def); }
  save(key, val) { this.env.store.set(`${this.id}.${key}`, val); }

  /* ---------- canvas buttons ---------- */
  // b: { x, y, w, h, label, on, color, ink, hidden, off, size, r }
  hitButton(p) {
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      if (b.hidden || b.off) continue;
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        b.pressT = this.t;
        if (!b.quiet) this.sfx.tap();
        this.env.haptic('light');
        b.on(b);
        return true;
      }
    }
    return false;
  }

  drawButtons(ctx) {
    for (const b of this.buttons) {
      if (b.hidden) continue;
      const press = b.pressT !== undefined && this.t - b.pressT < 0.12 ? 0.94 : 1;
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(press, press);
      ctx.globalAlpha = b.off ? 0.4 : 1;
      ctx.fillStyle = b.color || 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      roundRectPath(ctx, -b.w / 2, -b.h / 2, b.w, b.h, b.r ?? Math.min(16, b.h / 2));
      ctx.fill();
      if (b.lit) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      if (b.paint) b.paint(ctx, b);
      if (b.label) this.text(b.label, 0, 1, { size: b.size || 15, color: b.ink || '#fff' });
      ctx.restore();
    }
  }

  /* ---------- drawing helpers ---------- */
  text(str, x, y, { size = 16, color = '#fff', align = 'center', weight = 900, base = 'middle', alpha = 1, stroke = null, lw = 4 } = {}) {
    const { ctx } = this;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    ctx.globalAlpha = alpha;
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.globalAlpha = 1;
  }

  panel(x, y, w, h, r, fill, stroke) {
    const { ctx } = this;
    ctx.beginPath();
    roundRectPath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  circle(x, y, r, fill, stroke, lw = 2) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  // fill the whole visible screen (including the letterbox margins) in world units
  fillScreen(style) {
    const { ctx } = this;
    ctx.fillStyle = style;
    ctx.fillRect(-this.ex - 2, -this.ey - 2, this.W + 2 * this.ex + 4, this.H + 2 * this.ey + 4);
  }

  vgrad(y0, y1, stops) {
    const g = this.ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  }
}
