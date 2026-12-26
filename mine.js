// mine.js — Mine Field
// Clear every safe tile without digging up a mine. Each number says how many mines touch that tile.
// Tap to dig, hold to flag (or switch the tap mode with the buttons). Tap a number whose mines are all flagged
// to dig around it. The first tap is always safe.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const SIZES = {
  easy: { label: 'Easy', cols: 8, rows: 10, mines: 10 },
  medium: { label: 'Medium', cols: 10, rows: 14, mines: 22 },
  hard: { label: 'Hard', cols: 12, rows: 18, mines: 40 },
};
const ORDER = ['easy', 'medium', 'hard'];
const NUM = [null, '#6cb6ff', '#5ee08f', '#ff7a7a', '#c49bff', '#ffb35c', '#4fe3e0', '#ffffff', '#b0b8c8'];
const HOLD = 0.36; // seconds to hold for the other action
const mmss = (t) => {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const ICONS = {
  restart: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5.5 12a6.5 6.5 0 1 0 2-4.7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6.5 3.5v4.5H11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  size: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="currentColor"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></g></svg>',
  dig: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3v11" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6.5 13.5h11L12 21z" fill="currentColor"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 21V4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M8 4.5l10 4-10 4z" fill="currentColor"/></svg>',
};

export default class MineGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles();
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1 };
    this.state = 'intro';
    this.t = 0;
    this.mode = 'dig';
    this.press = null;
    this.size = env.store.get('mine.size', 'easy');
    if (!SIZES[this.size]) this.size = 'easy';
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['mines', 'Mines', 0], ['time', 'Time', '0:00'], ['best', 'Best', '—']]);
    this.buildControls();
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', () => { this.press = null; });
    this.resize();
    this.newGame(this.size);
    this.state = 'intro';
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
    this.press = null;
  }

  resume() { this.loop.start(); }

  resize() {
    Object.assign(this.view, this.env.fit());
    this.layout();
  }

  layout() {
    if (!this.cols) return;
    const { w, h } = this.view;
    this.ts = Math.floor(Math.min((w - 20) / this.cols, (h - 20) / this.rows, 54));
    this.bx = Math.round((w - this.ts * this.cols) / 2);
    this.by = Math.round((h - this.ts * this.rows) / 2);
  }

  /* ---------- controls ---------- */
  buildControls() {
    const c = this.env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="ink-bar">
        <button class="ctrl-btn" data-act="new" aria-label="New game">${ICONS.restart}</button>
        <button class="ctrl-btn" data-act="size" aria-label="Board size">${ICONS.size}</button>
        <div class="mine-mode" role="group" aria-label="What a tap does">
          <button class="chip-btn" data-mode="dig" aria-pressed="true">${ICONS.dig}Dig</button>
          <button class="chip-btn" data-mode="flag" aria-pressed="false">${ICONS.flag}Flag</button>
        </div>
      </div>`;
    this.on(c.querySelector('[data-act=new]'), 'click', () => {
      if (this.state === 'intro') return;
      this.env.sfx.ui();
      this.newGame(this.size);
    });
    this.on(c.querySelector('[data-act=size]'), 'click', () => {
      if (this.state === 'intro') return;
      this.env.sfx.ui();
      this.showSizes();
    });
    for (const b of c.querySelectorAll('[data-mode]')) {
      this.on(b, 'click', () => this.setMode(b.dataset.mode));
    }
  }

  setMode(m) {
    if (this.mode === m) return;
    this.mode = m;
    this.env.sfx.toggle(m === 'flag');
    this.env.haptic('light');
    for (const b of this.env.controls.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  }

  /* ---------- flow ---------- */
  newGame(size) {
    clearTimeout(this.overTimer);
    const S = SIZES[size];
    this.size = size;
    this.env.store.set('mine.size', size);
    this.cols = S.cols;
    this.rows = S.rows;
    this.mines = S.mines;
    this.cells = Array.from({ length: S.cols * S.rows }, () => ({ mine: false, n: 0, open: false, flag: false, at: 0, boom: false, wrong: false }));
    this.first = true;
    this.time = 0;
    this.flags = 0;
    this.opened = 0;
    this.pops = [];
    this.press = null;
    this.state = 'playing';
    this.layout();
    this.syncHud();
  }

  bestTimes() { return this.env.store.get('best.mine', null) || {}; }

  sizeLine(k) {
    const S = SIZES[k];
    const b = this.bestTimes()[k];
    return `${S.label} · ${S.cols}×${S.rows} · ${S.mines} mines${b ? ` · best ${mmss(b)}` : ''}`;
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Read the numbers',
      title: 'Mine Field',
      steps: [
        'Tap a tile to <b>dig</b> it. Your first dig is always safe.',
        'A number tells you how many mines touch that tile, including diagonals.',
        '<b>Hold</b> a tile to plant a flag (or switch to Flag below). Tap a number whose mines are all flagged to dig around it.',
      ],
      html: '<p class="ov-text">Pick a field:</p>',
      buttons: ORDER.map((k) => ({
        label: this.sizeLine(k),
        primary: k === this.size,
        action: () => this.newGame(k),
      })),
    });
  }

  showSizes() {
    this.env.overlay.show({
      kicker: 'New game',
      title: 'Pick a field',
      buttons: ORDER.map((k) => ({ label: this.sizeLine(k), primary: k === this.size, action: () => this.newGame(k) }))
        .concat([{ label: 'Keep playing', action: () => {} }]),
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('mines', this.mines - this.flags);
    hud.update('time', mmss(this.time));
    const b = this.bestTimes()[this.size];
    hud.update('best', b ? mmss(b) : '—');
  }

  idx(c, r) { return r * this.cols + c; }

  neighbors(i) {
    const c0 = i % this.cols;
    const r0 = Math.floor(i / this.cols);
    const out = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const c = c0 + dc;
        const r = r0 + dr;
        if (c >= 0 && r >= 0 && c < this.cols && r < this.rows) out.push(this.idx(c, r));
      }
    }
    return out;
  }

  // Mines go in after the first dig, never on or next to it, so the game always opens with a clearing.
  placeMines(safe) {
    const banned = new Set([safe, ...this.neighbors(safe)]);
    const spots = [];
    for (let i = 0; i < this.cells.length; i++) if (!banned.has(i)) spots.push(i);
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (let k = 0; k < this.mines; k++) this.cells[spots[k]].mine = true;
    this.cells.forEach((c, i) => {
      c.n = this.neighbors(i).reduce((a, j) => a + (this.cells[j].mine ? 1 : 0), 0);
    });
  }

  dig(i) {
    const cell = this.cells[i];
    if (cell.open || cell.flag) return;
    if (this.first) {
      this.placeMines(i);
      this.first = false;
    }
    if (cell.mine) {
      this.lose(i);
      return;
    }
    // flood-fill outward from empty tiles, timing each reveal for a ripple
    let count = 0;
    const queue = [[i, 0]];
    while (queue.length) {
      const [j, depth] = queue.shift();
      const c = this.cells[j];
      if (c.open || c.flag || c.mine) continue;
      c.open = true;
      c.at = this.t + Math.min(depth * 0.03, 0.6);
      this.opened++;
      count++;
      if (c.n === 0) for (const k of this.neighbors(j)) if (!this.cells[k].open) queue.push([k, depth + 1]);
    }
    this.env.sfx.dig(count);
    this.env.haptic(count > 6 ? 'medium' : 'light');
    this.checkWin();
  }

  chord(i) {
    const cell = this.cells[i];
    if (!cell.open || !cell.n) return;
    const around = this.neighbors(i);
    const flagged = around.filter((j) => this.cells[j].flag).length;
    if (flagged !== cell.n) {
      this.env.sfx.unlink();
      this.nudge = { i, t: 0 };
      return;
    }
    for (const j of around) {
      if (this.state !== 'playing') return;
      const c = this.cells[j];
      if (!c.open && !c.flag) this.dig(j);
    }
  }

  toggleFlag(i) {
    const c = this.cells[i];
    if (c.open) return;
    c.flag = !c.flag;
    this.flags += c.flag ? 1 : -1;
    c.at = this.t;
    this.env.sfx.flag(c.flag);
    this.env.haptic('medium');
    this.syncHud();
  }

  checkWin() {
    if (this.state !== 'playing' || this.opened < this.cells.length - this.mines) return;
    const { store, sfx, haptic, overlay } = this.env;
    this.state = 'won';
    for (const c of this.cells) {
      if (c.mine && !c.flag) {
        c.flag = true;
        c.at = this.t;
      }
    }
    this.flags = this.mines;
    sfx.win();
    haptic('success');
    const { w, h } = this.view;
    this.fx.burst(w / 2, h / 2, { count: 60, colors: ['#ff6b6b', '#ffd166', '#6cb6ff', '#5ee08f', '#ffffff'], speed: 380, life: 1.2, size: 6, gravity: 260, shape: 'square', drag: 1.4 });
    const all = this.bestTimes();
    const prev = all[this.size];
    const time = Math.max(1, Math.floor(this.time));
    const isBest = !prev || time < prev;
    if (isBest) {
      all[this.size] = time;
      store.set('best.mine', all);
    }
    this.syncHud();
    const S = SIZES[this.size];
    this.overTimer = setTimeout(() => {
      if (this.state !== 'won') return;
      overlay.show({
        kicker: `${S.label} field cleared`,
        title: isBest ? 'New best time!' : 'Field cleared!',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Time', mmss(time)],
          ['Best time', mmss(isBest ? time : prev)],
          ['Field', `${S.cols}×${S.rows} · ${S.mines} mines`],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => this.newGame(this.size) },
          { label: 'Change size', action: () => this.showSizes() },
        ],
      });
    }, 1100);
  }

  lose(i) {
    const { sfx, haptic, overlay } = this.env;
    this.state = 'lost';
    const hit = this.cells[i];
    hit.open = true;
    hit.boom = true;
    hit.at = this.t;
    sfx.bomb();
    haptic('heavy');
    this.shake.add(16);
    this.blast(i, 1);
    // the rest go off in a chain, nearest first
    const c0 = i % this.cols;
    const r0 = Math.floor(i / this.cols);
    let last = 0;
    this.cells.forEach((c, j) => {
      if (j === i) return;
      if (c.mine && !c.flag) {
        const d = Math.hypot((j % this.cols) - c0, Math.floor(j / this.cols) - r0);
        c.open = true;
        c.at = this.t + 0.25 + d * 0.07;
        last = Math.max(last, d * 0.07);
        this.pops.push({ i: j, at: c.at });
      } else if (!c.mine && c.flag) {
        c.wrong = true;
      }
    });
    const pct = Math.floor((this.opened / (this.cells.length - this.mines)) * 100);
    this.overTimer = setTimeout(() => {
      if (this.state !== 'lost') return;
      sfx.lose();
      overlay.show({
        kicker: `${SIZES[this.size].label} field`,
        title: 'Boom!',
        text: 'You dug up a mine.',
        stats: [
          ['Cleared', `${pct}%`],
          ['Time', mmss(this.time)],
        ],
        buttons: [
          { label: 'Try again', primary: true, action: () => this.newGame(this.size) },
          { label: 'Change size', action: () => this.showSizes() },
        ],
      });
    }, 1300 + Math.min(last, 1.2) * 1000);
  }

  blast(i, big) {
    const { x, y } = this.cellXY(i);
    const ts = this.ts;
    this.fx.burst(x + ts / 2, y + ts / 2, { count: big ? 34 : 10, colors: ['#ff6b6b', '#ffb35c', '#ffe08a', '#3a3f55'], speed: big ? 320 : 150, life: big ? 0.9 : 0.5, size: big ? 5 : 3.5, gravity: 300, shape: 'square' });
  }

  /* ---------- input ---------- */
  cellXY(i) {
    return { x: this.bx + (i % this.cols) * this.ts, y: this.by + Math.floor(i / this.cols) * this.ts };
  }

  cellAt(e) {
    const r = this.env.stage.getBoundingClientRect();
    const x = e.clientX - r.left - this.bx;
    const y = e.clientY - r.top - this.by;
    const c = Math.floor(x / this.ts);
    const rr = Math.floor(y / this.ts);
    if (c < 0 || rr < 0 || c >= this.cols || rr >= this.rows) return -1;
    return this.idx(c, rr);
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.state !== 'playing' || this.press) return;
    const i = this.cellAt(e);
    if (i < 0) return;
    try { this.env.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.press = { i, id: e.pointerId, x: e.clientX, y: e.clientY, t: 0, fired: false };
  }

  move(e) {
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) this.press = null;
  }

  up(e) {
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    this.press = null;
    if (p.fired || this.state !== 'playing') return;
    if (this.cellAt(e) !== p.i) return;
    this.act(p.i, this.mode);
  }

  act(i, mode) {
    const c = this.cells[i];
    if (c.open) this.chord(i);
    else if (mode === 'flag') this.toggleFlag(i);
    else if (c.flag) this.env.sfx.unlink();
    else this.dig(i);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    if (this.state === 'playing' && !this.first) {
      const before = Math.floor(this.time);
      this.time += dt;
      if (Math.floor(this.time) !== before) this.env.hud.update('time', mmss(this.time));
    }
    const p = this.press;
    if (p && !p.fired && this.state === 'playing') {
      p.t += dt;
      if (p.t >= HOLD) {
        p.fired = true;
        const c = this.cells[p.i];
        if (!c.open) this.act(p.i, this.mode === 'dig' ? 'flag' : 'dig');
      }
    }
    for (const pop of this.pops) {
      if (!pop.done && this.t >= pop.at) {
        pop.done = true;
        this.blast(pop.i, 0);
        this.env.sfx.land();
        this.shake.add(2);
      }
    }
    if (this.nudge) {
      this.nudge.t += dt;
      if (this.nudge.t > 0.3) this.nudge = null;
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    const ts = this.ts;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // a meadow at dusk: grassy turf to dig into, dark soil underneath
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b3328');
    bg.addColorStop(1, '#0b1712');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (!this.cells) return;
    ctx.fillStyle = 'rgba(160,230,150,0.07)';
    for (let i = 0; i < 90; i++) {
      const hx = Math.sin(i * 12.9898) * 43758.5453;
      const hy = Math.sin(i * 78.233) * 12345.678;
      const x = (hx - Math.floor(hx)) * w;
      const y = (hy - Math.floor(hy)) * h;
      ctx.fillRect(x, y, 1.5, 4);
      ctx.fillRect(x + 2.5, y + 1, 1.5, 3);
    }

    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    const BW = ts * this.cols;
    const BH = ts * this.rows;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, this.bx - 8, this.by - 4, BW + 16, BH + 16, 16);
    ctx.fill();
    const frame = ctx.createLinearGradient(0, this.by - 8, 0, this.by + BH + 8);
    frame.addColorStop(0, '#6b4a30');
    frame.addColorStop(1, '#4a3120');
    ctx.fillStyle = frame;
    ctx.beginPath();
    roundRectPath(ctx, this.bx - 8, this.by - 8, BW + 16, BH + 16, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,180,0.18)';
    ctx.fillRect(this.bx + 6, this.by - 6.5, BW - 12, 1.5);
    ctx.fillStyle = '#2a1e16';
    ctx.beginPath();
    roundRectPath(ctx, this.bx - 2, this.by - 2, BW + 4, BH + 4, 11);
    ctx.fill();

    const p = this.press;
    const pad = Math.max(1, ts * 0.05);
    const rad = ts * 0.18;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(ts * 0.56)}px ${FONT}`;

    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      let { x, y } = this.cellXY(i);
      if (this.nudge && this.nudge.i === i) x += Math.sin(this.nudge.t * 50) * 3 * (1 - this.nudge.t / 0.3);
      const shown = c.open && this.t >= c.at;
      if (!shown) {
        const pressed = p && p.i === i && !p.fired;
        const col = i % this.cols;
        const row = (i / this.cols) | 0;
        const alt = (col + row) % 2 === 1;
        ctx.fillStyle = '#2c5a2a';
        ctx.beginPath();
        roundRectPath(ctx, x + pad, y + pad + Math.max(1.5, ts * 0.06), ts - pad * 2, ts - pad * 2, rad);
        ctx.fill();
        const tg = ctx.createLinearGradient(0, y, 0, y + ts);
        tg.addColorStop(0, pressed ? '#4f9a46' : alt ? '#7fd06a' : '#8edb74');
        tg.addColorStop(1, pressed ? '#3a7a36' : alt ? '#5aae4c' : '#66ba55');
        ctx.fillStyle = tg;
        ctx.beginPath();
        roundRectPath(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2 - Math.max(1.5, ts * 0.06), rad);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + pad + rad * 0.6, y + pad + 1.5, ts - pad * 2 - rad * 1.2, Math.max(1.5, ts * 0.05));
        // a couple of grass blades on each tile
        if (ts >= 22) {
          ctx.fillStyle = 'rgba(30,90,30,0.35)';
          const sd = (i * 37) % 11;
          ctx.fillRect(x + ts * (0.22 + sd * 0.04), y + ts * 0.58, Math.max(1, ts * 0.05), ts * 0.14);
          ctx.fillRect(x + ts * (0.3 + sd * 0.04), y + ts * 0.62, Math.max(1, ts * 0.05), ts * 0.1);
        }
        if (c.flag) this.flag(x, y, ts, c.wrong, clamp((this.t - c.at) / 0.18, 0, 1));
        if (pressed && p.t > 0.08) {
          const k = clamp((p.t - 0.08) / (HOLD - 0.08), 0, 1);
          ctx.strokeStyle = this.mode === 'dig' ? '#ff6b6b' : '#ffffff';
          ctx.lineWidth = Math.max(2, ts * 0.08);
          ctx.beginPath();
          ctx.arc(x + ts / 2, y + ts / 2, ts * 0.32, -Math.PI / 2, -Math.PI / 2 + k * TAU);
          ctx.stroke();
        }
        continue;
      }
      // dug tile, popping in
      const k = clamp((this.t - c.at) / 0.16, 0, 1);
      const sc = 0.7 + 0.3 * k;
      const inset = pad + ((ts - pad * 2) * (1 - sc)) / 2;
      const alt2 = ((i % this.cols) + ((i / this.cols) | 0)) % 2 === 1;
      ctx.fillStyle = c.boom ? '#b8323f' : c.mine ? '#3a2430' : alt2 ? '#3b2c22' : '#423126';
      ctx.beginPath();
      roundRectPath(ctx, x + inset, y + inset, ts - inset * 2, ts - inset * 2, rad);
      ctx.fill();
      if (!c.boom && !c.mine) {
        // the dug hole is shaded at the top edge
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + inset + rad * 0.5, y + inset, ts - inset * 2 - rad, Math.max(1.5, ts * 0.07));
      }
      if (c.mine) this.mineIcon(x + ts / 2, y + ts / 2, ts * 0.27 * sc);
      else if (c.n) {
        ctx.globalAlpha = k;
        ctx.fillStyle = NUM[c.n];
        ctx.fillText(String(c.n), x + ts / 2, y + ts / 2 + ts * 0.03);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    this.fx.draw(ctx);
  }

  flag(x, y, ts, wrong, k) {
    const { ctx } = this;
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    const s = ts / 40 * (0.6 + 0.4 * k);
    ctx.strokeStyle = '#e8ecf6';
    ctx.lineWidth = 2.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6 * s, cy + 11 * s);
    ctx.lineTo(cx - 6 * s, cy - 11 * s);
    ctx.stroke();
    ctx.fillStyle = '#ff5a5f';
    ctx.beginPath();
    ctx.moveTo(cx - 5 * s, cy - 11 * s);
    ctx.lineTo(cx + 10 * s, cy - 5 * s);
    ctx.lineTo(cx - 5 * s, cy + 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx - 6 * s, cy + 12 * s, 6 * s, 2 * s, 0, 0, TAU);
    ctx.fill();
    if (wrong) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 11 * s, cy - 11 * s);
      ctx.lineTo(cx + 11 * s, cy + 11 * s);
      ctx.moveTo(cx + 11 * s, cy - 11 * s);
      ctx.lineTo(cx - 11 * s, cy + 11 * s);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  mineIcon(x, y, r) {
    const { ctx } = this;
    ctx.strokeStyle = '#141826';
    ctx.lineWidth = Math.max(1.5, r * 0.28);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      ctx.moveTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4);
      ctx.lineTo(x - Math.cos(a) * r * 1.4, y - Math.sin(a) * r * 1.4);
    }
    ctx.stroke();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#5a6380');
    g.addColorStop(1, '#141826');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.28, 0, TAU);
    ctx.fill();
  }
}
