// pop.js — Color-Chain Pop
// Drag one continuous path through touching tiles of the same color (diagonals count) and let go.
// Chains of 6+ leave a line-clear tile, 9+ leave a bomb. Reach each stage's goal before moves run out.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const COLS = 7;
const ROWS = 9;
const MOVES = 20;
const LINE_AT = 6;
const BOMB_AT = 9;
const COLORS = [
  { base: '#ff5d73', hi: '#ffa3b0', lo: '#d3344f', glyph: 'circle' },
  { base: '#ffc145', hi: '#ffe19a', lo: '#dc920c', glyph: 'diamond' },
  { base: '#3ddc97', hi: '#95f3c8', lo: '#14a466', glyph: 'triangle' },
  { base: '#4cc9f0', hi: '#a3e7fb', lo: '#1a90c0', glyph: 'square' },
  { base: '#a66bff', hi: '#d1adff', lo: '#7838e6', glyph: 'star' },
];
const CHEERS = ['Sweet!', 'Poptastic!', 'Juicy!', 'Chain master!', 'Bursting!'];
const goalFor = (stage) => Math.round((700 * Math.pow(1.28, stage - 1)) / 50) * 50;
const fmt = (n) => Number(n).toLocaleString('en-US');
let uid = 0;

function drawGlyph(g, kind, x, y, r) {
  g.beginPath();
  if (kind === 'circle') {
    g.arc(x, y, r, 0, TAU);
  } else if (kind === 'diamond') {
    g.moveTo(x, y - r * 1.15);
    g.lineTo(x + r * 1.0, y);
    g.lineTo(x, y + r * 1.15);
    g.lineTo(x - r * 1.0, y);
    g.closePath();
  } else if (kind === 'triangle') {
    g.moveTo(x, y - r * 1.1);
    g.lineTo(x + r * 1.1, y + r * 0.85);
    g.lineTo(x - r * 1.1, y + r * 0.85);
    g.closePath();
  } else if (kind === 'square') {
    roundRectPath(g, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.35);
  } else {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.5 : r * 1.15;
      if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }
  g.fill();
}

export default class PopGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(900);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1 };
    this.time = 0;
    this.events = [];
    this.beams = [];
    this.rings = [];
    this.chain = [];
    this.drag = null;
    this.state = 'intro';
    this.multPulse = 0;
    this.popSounds = 0;
    this.lastLand = 0;
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['stage', 'Stage', 1], ['moves', 'Moves', MOVES], ['score', 'Score', 0]]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', (e) => this.up(e, true));
    this.resize();
    this.newGame();
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    if (this.drag) {
      this.drag = null;
      this.chain = [];
    }
  }

  resume() { this.loop.start(); }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const goalH = 52;
    const pad = 12;
    this.size = Math.max(24, Math.floor(Math.min((w - pad * 2) / COLS, (h - goalH - pad * 2) / ROWS, 76)));
    this.bw = this.size * COLS;
    this.bh = this.size * ROWS;
    this.bx = Math.round((w - this.bw) / 2);
    this.by = Math.round((h - (goalH + this.bh)) / 2 + goalH);
    this.buildSprites();
    this.buildLayer();
  }

  /* ---------- flow ---------- */
  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: `${MOVES} moves per stage`,
      title: 'Color-Chain Pop',
      steps: [
        'Drag <b>one path</b> through 3+ touching tiles of the same color. Diagonals count!',
        `Chain <b>${LINE_AT}+</b> for a line-clear tile, <b>${BOMB_AT}+</b> for a bomb. Pop them inside a later chain.`,
        'Chains of 5+ grow your combo multiplier. Hit the goal before moves run out.',
      ],
      buttons: [{ label: "Let's pop", primary: true, action: () => this.begin() }],
    });
  }

  begin() {
    this.state = 'playing';
    this.env.toast(`Stage ${this.stage} · goal ${fmt(this.goal)}`);
    if (!this.falling && !this.events.length) this.busy = false;
  }

  newGame() {
    this.stage = 1;
    this.score = 0;
    this.stageScore = 0;
    this.moves = MOVES;
    this.goal = goalFor(1);
    this.mult = 1;
    this.events = [];
    this.beams = [];
    this.rings = [];
    this.chain = [];
    this.drag = null;
    this.busy = true;
    this.fx.clear();
    this.fill();
    this.syncHud();
  }

  fill() {
    do {
      this.grid = [];
      for (let c = 0; c < COLS; c++) {
        const col = [];
        for (let r = 0; r < ROWS; r++) {
          const t = this.newTile(c, r);
          t.y = r - ROWS - 1.2 - c * 0.22 - (ROWS - r) * 0.06;
          col.push(t);
        }
        this.grid.push(col);
      }
    } while (!this.hasMove());
    this.falling = true;
  }

  newTile(col, row) {
    return { id: uid++, c: (Math.random() * COLORS.length) | 0, s: null, col, row, y: row, vy: 0, pulse: 0, dead: false };
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('stage', this.stage);
    hud.update('moves', this.moves, true);
    hud.update('score', fmt(this.score), true);
    hud.warn('moves', this.moves <= 3);
  }

  at(delay, fn) {
    this.events.push({ t: this.time + delay, fn });
    this.events.sort((a, b) => a.t - b.t);
  }

  /* ---------- input ---------- */
  local(e) {
    const r = this.rect;
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  cellAt(x, y, radius) {
    const col = Math.floor((x - this.bx) / this.size);
    const row = Math.floor((y - this.by) / this.size);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    if (radius) {
      const cx = this.bx + (col + 0.5) * this.size;
      const cy = this.by + (row + 0.5) * this.size;
      if (Math.hypot(x - cx, y - cy) > this.size * radius) return null;
    }
    return this.grid[col][row];
  }

  down(e) {
    if (this.state !== 'playing' || this.busy || this.drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.rect = this.env.canvas.getBoundingClientRect();
    const p = this.local(e);
    const t = this.cellAt(p.x, p.y, 0);
    if (!t) return;
    try { this.env.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.drag = { id: e.pointerId, last: p };
    this.pointer = p;
    this.chain = [t];
    this.chainColor = t.c;
    t.pulse = 1;
    this.env.sfx.link(0);
    this.env.haptic('tick');
  }

  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const p = this.local(e);
    const dist = Math.hypot(p.x - d.last.x, p.y - d.last.y);
    const steps = Math.max(1, Math.ceil(dist / (this.size * 0.2)));
    for (let i = 1; i <= steps; i++) {
      this.probe(d.last.x + ((p.x - d.last.x) * i) / steps, d.last.y + ((p.y - d.last.y) * i) / steps);
    }
    d.last = p;
    this.pointer = p;
  }

  probe(x, y) {
    const t = this.cellAt(x, y, 0.44);
    if (!t) return;
    const ch = this.chain;
    const last = ch[ch.length - 1];
    if (t === last) return;
    const { sfx, haptic } = this.env;
    if (ch.length >= 2 && t === ch[ch.length - 2]) {
      ch.pop();
      sfx.unlink();
      haptic('tick');
      return;
    }
    if (t.c !== this.chainColor || ch.includes(t)) return;
    if (Math.max(Math.abs(t.col - last.col), Math.abs(t.row - last.row)) !== 1) return;
    ch.push(t);
    t.pulse = 1;
    sfx.link(ch.length - 1);
    if (ch.length === LINE_AT || ch.length === BOMB_AT) {
      sfx.charge();
      haptic('medium');
    } else {
      haptic('tick');
    }
  }

  up(e, cancelled = false) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (!cancelled && this.chain.length >= 3) {
      this.resolve();
    } else {
      if (this.chain.length > 1) this.env.sfx.unlink();
      this.chain = [];
    }
  }

  /* ---------- resolving a chain ---------- */
  resolve() {
    const { sfx, haptic } = this.env;
    const chain = this.chain;
    const n = chain.length;
    this.chain = [];
    this.busy = true;
    this.moves--;

    const prevMult = this.mult;
    this.mult = n >= 5 ? Math.min(this.mult + 1, 6) : 1;
    if (this.mult > prevMult) this.multPulse = 1;

    // which special (if any) this chain leaves behind
    let spawnType = n >= BOMB_AT ? 'bomb' : n >= LINE_AT ? 'line' : null;
    let spawn = null;
    if (spawnType) {
      for (let i = n - 1; i >= 0; i--) {
        if (!chain[i].s) { spawn = chain[i]; break; }
      }
      if (!spawn) spawnType = null;
    }
    if (spawnType === 'line') {
      const i = chain.indexOf(spawn);
      const nb = chain[i - 1] || chain[i + 1];
      const dx = Math.abs(spawn.col - nb.col);
      const dy = Math.abs(spawn.row - nb.row);
      spawnType = dx && !dy ? 'row' : dy && !dx ? 'col' : Math.random() < 0.5 ? 'row' : 'col';
    }

    // everything that will pop, with timing; specials set each other off
    const clear = new Map();
    chain.forEach((t, i) => { if (t !== spawn) clear.set(t, i * 0.04); });
    const effects = [];
    const queue = chain.filter((t) => t.s && t !== spawn);
    while (queue.length) {
      const sp = queue.shift();
      const t0 = clear.get(sp) + 0.06;
      effects.push({ type: sp.s, col: sp.col, row: sp.row, c: sp.c, t: t0 });
      for (const tile of this.affected(sp)) {
        if (tile === spawn || clear.has(tile)) continue;
        const dist = Math.abs(tile.col - sp.col) + Math.abs(tile.row - sp.row);
        clear.set(tile, t0 + 0.03 * dist);
        if (tile.s) queue.push(tile);
      }
    }

    const extra = clear.size - (n - (spawn ? 1 : 0));
    const base = Math.round((10 * n * n) / 3);
    const pts = Math.round(((base + extra * 20) * this.mult) / 5) * 5;
    this.score += pts;
    this.stageScore += pts;

    let order = 0;
    let end = 0;
    for (const [tile, t] of clear) {
      end = Math.max(end, t);
      this.at(t, () => this.popTile(tile, order++));
    }
    for (const ef of effects) {
      end = Math.max(end, ef.t);
      this.at(ef.t, () => this.playEffect(ef));
    }
    if (spawn) {
      this.at(n * 0.04, () => {
        spawn.s = spawnType;
        spawn.pulse = 1.6;
        sfx.charge();
        const { x, y } = this.center(spawn);
        this.fx.text(spawnType === 'bomb' ? 'BOMB!' : 'LINE!', x, y - this.size * 0.6, { color: '#ffffff', size: 18, life: 0.8 });
      });
    }
    this.at(end + 0.14, () => this.collapse(clear));

    const lastTile = chain[n - 1];
    const lp = this.center(lastTile);
    this.at(Math.min(end, n * 0.04), () => {
      this.fx.text(`+${fmt(pts)}`, lp.x, lp.y - this.size * 0.2, { color: COLORS[lastTile.c].hi, size: Math.min(34, 20 + n * 1.2) });
      if (this.mult > 1) this.fx.text(`×${this.mult} combo`, lp.x, lp.y + this.size * 0.35, { color: '#ffd166', size: 15, life: 0.8 });
    });
    this.shake.add(Math.min(14, 2 + n * 0.9));
    haptic(n >= LINE_AT ? 'medium' : 'light');
    this.syncHud();
  }

  affected(sp) {
    const out = [];
    if (sp.s === 'row') {
      for (let c = 0; c < COLS; c++) out.push(this.grid[c][sp.row]);
    } else if (sp.s === 'col') {
      for (let r = 0; r < ROWS; r++) out.push(this.grid[sp.col][r]);
    } else if (sp.s === 'bomb') {
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          if (Math.abs(c - sp.col) + Math.abs(r - sp.row) <= 2) out.push(this.grid[c][r]);
        }
      }
    }
    return out.filter(Boolean);
  }

  center(t) {
    return { x: this.bx + (t.col + 0.5) * this.size, y: this.by + (t.row + 0.5) * this.size };
  }

  popTile(tile, i) {
    tile.dead = true;
    const { x, y } = this.center(tile);
    const col = COLORS[tile.c];
    this.fx.burst(x, y, { count: 9, colors: [col.base, col.hi, '#ffffff'], speed: 240, life: 0.6, size: this.size * 0.16, gravity: 520, shape: 'square', drag: 1.8 });
    this.fx.burst(x, y, { count: 3, color: '#ffffff', speed: 60, life: 0.25, size: this.size * 0.3, gravity: 0 });
    if (this.popSounds < 3) {
      this.popSounds++;
      this.env.sfx.pop(Math.min(i, 14));
    }
  }

  playEffect(ef) {
    const { sfx, haptic } = this.env;
    const col = COLORS[ef.c];
    if (ef.type === 'bomb') {
      const { x, y } = this.center(ef);
      this.rings.push({ x, y, t: 0, color: col.hi });
      this.fx.burst(x, y, { count: 40, colors: ['#ffffff', '#ffd166', col.hi, '#ff8a3d'], speed: 420, life: 0.8, size: this.size * 0.14, gravity: 300, drag: 1.4 });
      sfx.bomb();
      haptic('heavy');
      this.shake.add(16);
    } else {
      this.beams.push({ type: ef.type, col: ef.col, row: ef.row, t: 0, color: col.hi });
      sfx.line();
      haptic('medium');
      this.shake.add(8);
    }
  }

  collapse(clear) {
    for (let c = 0; c < COLS; c++) {
      const col = this.grid[c];
      const kept = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        const t = col[r];
        if (t && !clear.has(t)) kept.push(t);
      }
      const next = new Array(ROWS);
      let r = ROWS - 1;
      for (const t of kept) {
        t.row = r;
        next[r] = t;
        r--;
      }
      const missing = r + 1;
      for (let k = r; k >= 0; k--) {
        const t = this.newTile(c, k);
        t.y = k - missing - 0.35;
        next[k] = t;
      }
      this.grid[c] = next;
    }
    this.falling = true;
  }

  onSettled() {
    if (this.state !== 'playing') return;
    if (this.stageScore >= this.goal) { this.stageClear(); return; }
    if (this.moves <= 0) { this.gameOver(); return; }
    if (!this.hasMove()) { this.shuffle(); return; }
    this.busy = false;
  }

  hasMove() {
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const t = this.grid[c][r];
        let same = 0;
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            if (!dc && !dr) continue;
            const o = this.grid[c + dc] && this.grid[c + dc][r + dr];
            if (o && o.c === t.c && ++same >= 2) return true;
          }
        }
      }
    }
    return false;
  }

  shuffle() {
    this.env.toast('No chains left — shuffling!');
    this.env.sfx.shuffle();
    do {
      for (const col of this.grid) for (const t of col) { t.c = (Math.random() * COLORS.length) | 0; t.pulse = 1; }
    } while (!this.hasMove());
    this.at(0.45, () => { this.busy = false; });
  }

  stageClear() {
    const { sfx, haptic, overlay } = this.env;
    this.state = 'cleared';
    const bonus = this.moves * 25 * this.stage;
    this.score += bonus;
    this.syncHud();
    sfx.win();
    haptic('success');
    const { w } = this.view;
    this.fx.burst(w / 2, this.by + this.bh * 0.4, { count: 70, colors: COLORS.map((c) => c.base).concat('#ffffff'), speed: 420, life: 1.2, size: 8, gravity: 320, shape: 'square', drag: 1.3 });
    this.at(0.7, () => {
      overlay.show({
        kicker: `Stage ${this.stage} clear`,
        title: CHEERS[(this.stage - 1) % CHEERS.length],
        stats: [
          ['Moves left bonus', `+${fmt(bonus)}`],
          ['Score', fmt(this.score)],
          ['Next goal', fmt(goalFor(this.stage + 1))],
        ],
        buttons: [{ label: `Stage ${this.stage + 1}`, primary: true, action: () => this.nextStage() }],
      });
    });
  }

  nextStage() {
    this.stage++;
    this.moves = MOVES;
    this.stageScore = 0;
    this.goal = goalFor(this.stage);
    this.mult = 1;
    this.state = 'playing';
    this.busy = !this.hasMove();
    if (this.busy) this.shuffle();
    this.syncHud();
    this.env.toast(`Stage ${this.stage} · goal ${fmt(this.goal)}`);
  }

  gameOver() {
    const { store, sfx, haptic, overlay } = this.env;
    this.state = 'over';
    sfx.lose();
    haptic('error');
    const best = store.get('best.pop', null);
    const isBest = this.score > 0 && (!best || this.score > best.score);
    if (isBest) store.set('best.pop', { score: this.score, stage: this.stage });
    this.at(0.5, () => {
      overlay.show({
        kicker: `Stage ${this.stage} · ${fmt(this.stageScore)} / ${fmt(this.goal)}`,
        title: isBest ? 'New high score!' : 'Out of moves',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Score', fmt(this.score)],
          ['Stage reached', this.stage],
          ['High score', fmt(isBest ? this.score : best ? best.score : 0)],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => { this.newGame(); this.begin(); } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    });
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.time += dt;
    this.popSounds = 0;
    while (this.events.length && this.events[0].t <= this.time) this.events.shift().fn();

    let moving = false;
    let landed = 0;
    for (const col of this.grid) {
      for (const t of col) {
        if (t.y < t.row || t.vy !== 0) {
          moving = true;
          t.vy = Math.min(40, t.vy + 55 * dt);
          t.y += t.vy * dt;
          if (t.y >= t.row && t.vy > 0) {
            t.y = t.row;
            if (t.vy > 6) {
              t.vy = -t.vy * 0.18;
              landed++;
            } else {
              t.vy = 0;
            }
          }
        }
        if (t.pulse > 0) t.pulse = Math.max(0, t.pulse - dt * 3);
      }
    }
    if (landed && this.time - this.lastLand > 0.07) {
      this.lastLand = this.time;
      this.env.sfx.land();
    }
    if (this.falling && !moving && !this.events.length) {
      this.falling = false;
      this.onSettled();
    }

    for (const b of this.beams) b.t += dt;
    this.beams = this.beams.filter((b) => b.t < 0.4);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.5);
    this.multPulse = Math.max(0, this.multPulse - dt * 3);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  buildSprites() {
    const S = Math.max(8, Math.ceil(this.size * this.view.dpr * 1.15));
    this.sprites = COLORS.map((col) => ({
      none: this.makeSprite(col, 'none', S),
      row: this.makeSprite(col, 'row', S),
      col: this.makeSprite(col, 'col', S),
      bomb: this.makeSprite(col, 'bomb', S),
    }));
  }

  makeSprite(col, kind, S) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const pad = S * 0.07;
    const s = S - pad * 2;
    const r = S * 0.26;

    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    roundRectPath(g, pad, pad + S * 0.045, s, s, r);
    g.fill();

    const body = g.createLinearGradient(0, pad, 0, pad + s);
    body.addColorStop(0, col.hi);
    body.addColorStop(0.45, col.base);
    body.addColorStop(1, col.lo);
    g.fillStyle = body;
    g.beginPath();
    roundRectPath(g, pad, pad, s, s, r);
    g.fill();

    g.save();
    g.beginPath();
    roundRectPath(g, pad, pad, s, s, r);
    g.clip();
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.beginPath();
    g.ellipse(S / 2, pad + s * 0.16, s * 0.42, s * 0.2, 0, 0, TAU);
    g.fill();
    g.restore();

    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = S * 0.025;
    g.beginPath();
    roundRectPath(g, pad + S * 0.012, pad + S * 0.012, s - S * 0.024, s - S * 0.024, r * 0.95);
    g.stroke();
    // a little sparkle in the top-left corner
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.arc(pad + s * 0.2, pad + s * 0.22, S * 0.04, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.arc(pad + s * 0.31, pad + s * 0.17, S * 0.02, 0, TAU);
    g.fill();

    const cx = S / 2;
    const cy = S / 2 + S * 0.015;
    if (kind === 'none') {
      g.fillStyle = 'rgba(255,255,255,0.62)';
      drawGlyph(g, col.glyph, cx, cy, S * 0.15);
    } else if (kind === 'row' || kind === 'col') {
      g.save();
      g.translate(cx, cy);
      if (kind === 'col') g.rotate(Math.PI / 2);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath();
      roundRectPath(g, -s * 0.26, -S * 0.055, s * 0.52, S * 0.11, S * 0.05);
      g.fill();
      for (const sgn of [-1, 1]) {
        g.beginPath();
        g.moveTo(sgn * s * 0.42, 0);
        g.lineTo(sgn * s * 0.24, -S * 0.13);
        g.lineTo(sgn * s * 0.24, S * 0.13);
        g.closePath();
        g.fill();
      }
      g.restore();
    } else {
      g.fillStyle = '#1d1430';
      g.beginPath();
      g.arc(cx, cy + S * 0.03, S * 0.2, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.arc(cx - S * 0.07, cy - S * 0.04, S * 0.05, 0, TAU);
      g.fill();
      g.strokeStyle = '#1d1430';
      g.lineWidth = S * 0.05;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx + S * 0.1, cy - S * 0.12);
      g.quadraticCurveTo(cx + S * 0.16, cy - S * 0.24, cx + S * 0.24, cy - S * 0.22);
      g.stroke();
    }
    return c;
  }

  buildLayer() {
    const { w, h, dpr } = this.view;
    const c = this.layer || (this.layer = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b1038');
    bg.addColorStop(1, '#0d0a1d');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w / 2, this.by + this.bh / 2, 10, w / 2, this.by + this.bh / 2, Math.max(w, h) * 0.7);
    glow.addColorStop(0, 'rgba(255,95,162,0.16)');
    glow.addColorStop(1, 'rgba(255,95,162,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    // soft, out-of-focus bubbles in the background
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tints = ['255,95,162', '120,190,255', '255,209,102', '130,230,170', '180,140,255'];
    for (let i = 0; i < 30; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 5 + rnd() * 18;
      const tint = tints[(rnd() * tints.length) | 0];
      if (y + r > this.by - 74 && y - r < this.by - 6) continue; // keep the goal bar clear
      g.fillStyle = `rgba(${tint},0.07)`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.strokeStyle = `rgba(${tint},0.32)`;
      g.lineWidth = 1.2;
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1.4;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(x, y, r * 0.68, Math.PI * 1.08, Math.PI * 1.42);
      g.stroke();
    }

    const { bx, by, bw, bh, size } = this;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    roundRectPath(g, bx - 8, by - 8 + 5, bw + 16, bh + 16, 22);
    g.fill();
    const tray = g.createLinearGradient(0, by - 8, 0, by + bh + 8);
    tray.addColorStop(0, '#2a1d4f');
    tray.addColorStop(1, '#1a1235');
    g.fillStyle = tray;
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 1.5;
    g.beginPath();
    roundRectPath(g, bx - 8, by - 8, bw + 16, bh + 16, 22);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    g.beginPath();
    roundRectPath(g, bx - 4, by - 4, bw + 8, bh + 8, 18);
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let c2 = 0; c2 < COLS; c2++) {
      for (let r = 0; r < ROWS; r++) {
        g.beginPath();
        roundRectPath(g, bx + c2 * size + size * 0.1, by + r * size + size * 0.1, size * 0.8, size * 0.8, size * 0.22);
        g.fill();
      }
    }
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    const { bx, by, bw, bh, size } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0d0a1d';
    ctx.fillRect(0, 0, w, h);
    const sx = this.shake.x;
    const sy = this.shake.y;
    ctx.drawImage(this.layer, sx, sy, w, h);
    ctx.translate(sx, sy);

    this.drawGoal(ctx);

    // tiles
    const inChain = new Set(this.chain);
    const dragging = this.chain.length > 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx - 8, by - 8, bw + 16, bh + 16);
    ctx.clip();
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const t = this.grid[c][r];
        if (!t || t.dead) continue;
        const x = bx + (c + 0.5) * size;
        const y = by + (t.y + 0.5) * size;
        if (y < by - size) continue;
        let sc = 1 + t.pulse * 0.16;
        if (inChain.has(t)) sc = 1.1 + Math.sin(this.time * 14) * 0.02;
        ctx.globalAlpha = dragging && !inChain.has(t) && t.c !== this.chainColor ? 0.38 : 1;
        const d = size * sc;
        ctx.drawImage(this.sprites[t.c][t.s || 'none'], x - d / 2, y - d / 2, d, d);
        if (t.s) {
          ctx.globalAlpha = 0.45 + 0.35 * Math.sin(this.time * 6 + t.id);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          roundRectPath(ctx, x - d * 0.43, y - d * 0.43, d * 0.86, d * 0.86, d * 0.24);
          ctx.stroke();
          if (t.s === 'bomb') {
            ctx.globalAlpha = 0.6 + 0.4 * Math.random();
            ctx.fillStyle = '#ffd166';
            ctx.beginPath();
            ctx.arc(x + d * 0.21, y - d * 0.2, d * 0.06, 0, TAU);
            ctx.fill();
          }
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // beams and shockwaves
    for (const b of this.beams) {
      const k = b.t / 0.4;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#ffffff';
      const th = size * (0.9 - 0.6 * k);
      if (b.type === 'row') {
        const y = by + (b.row + 0.5) * size;
        ctx.fillRect(bx - 8, y - th / 2, bw + 16, th);
        ctx.fillStyle = b.color;
        ctx.fillRect(bx - 8, y - th, bw + 16, th * 0.25);
        ctx.fillRect(bx - 8, y + th * 0.75, bw + 16, th * 0.25);
      } else {
        const x = bx + (b.col + 0.5) * size;
        ctx.fillRect(x - th / 2, by - 8, th, bh + 16);
        ctx.fillStyle = b.color;
        ctx.fillRect(x - th, by - 8, th * 0.25, bh + 16);
        ctx.fillRect(x + th * 0.75, by - 8, th * 0.25, bh + 16);
      }
    }
    for (const r of this.rings) {
      const k = r.t / 0.5;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = size * 0.3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, size * (0.4 + k * 2.4), 0, TAU);
      ctx.stroke();
      ctx.fillStyle = r.color;
      ctx.globalAlpha = (1 - k) * 0.25;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (dragging) this.drawChain(ctx);
    this.fx.draw(ctx);
  }

  drawGoal(ctx) {
    const { bx, by, bw } = this;
    const prog = clamp(this.stageScore / this.goal, 0, 1);
    const y = by - 48;
    ctx.textBaseline = 'middle';
    ctx.font = `900 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a99fd2';
    ctx.fillText('STAGE GOAL', bx, y);
    ctx.textAlign = 'right';
    ctx.font = `900 15px ${FONT}`;
    ctx.fillStyle = prog >= 1 ? '#3ee08f' : '#ffffff';
    ctx.fillText(`${fmt(this.stageScore)} / ${fmt(this.goal)}`, bx + bw, y);

    const badgeW = this.mult > 1 ? 52 : 0;
    const barW = bw - (badgeW ? badgeW + 8 : 0);
    const barY = y + 14;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    roundRectPath(ctx, bx, barY, barW, 12, 6);
    ctx.fill();
    if (prog > 0) {
      const gr = ctx.createLinearGradient(bx, 0, bx + barW, 0);
      gr.addColorStop(0, '#ff6fae');
      gr.addColorStop(1, '#a66bff');
      ctx.fillStyle = gr;
      ctx.beginPath();
      roundRectPath(ctx, bx, barY, Math.max(12, barW * prog), 12, 6);
      ctx.fill();
    }
    if (badgeW) {
      const s = 1 + this.multPulse * 0.3;
      ctx.save();
      ctx.translate(bx + bw - badgeW / 2, barY + 6);
      ctx.scale(s, s);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      roundRectPath(ctx, -badgeW / 2, -12, badgeW, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#2a1505';
      ctx.textAlign = 'center';
      ctx.font = `900 14px ${FONT}`;
      ctx.fillText(`×${this.mult}`, 0, 1);
      ctx.restore();
    }
  }

  drawChain(ctx) {
    const ch = this.chain;
    const col = COLORS[this.chainColor];
    const size = this.size;
    const pts = ch.map((t) => this.center(t));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (pts.length > 1) {
      const path = () => {
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      };
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = size * 0.26;
      ctx.save();
      ctx.translate(0, 3);
      path();
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = col.hi;
      ctx.lineWidth = size * 0.18;
      path();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = size * 0.065;
      path();
      ctx.stroke();
    }

    // tail to the finger
    const last = pts[pts.length - 1];
    if (this.pointer && this.drag) {
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = col.hi;
      ctx.lineWidth = size * 0.1;
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(this.pointer.x, this.pointer.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#ffffff';
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, size * 0.085, 0, TAU);
      ctx.fill();
    }

    // chain length bubble
    const n = ch.length;
    const bxp = clamp(last.x + size * 0.5, size * 0.4, this.view.w - size * 0.4);
    const byp = Math.max(size * 0.4, last.y - size * 0.62);
    const rad = size * 0.3;
    ctx.fillStyle = n >= 3 ? col.base : 'rgba(40,30,70,0.9)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bxp, byp, rad, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(size * 0.3)}px ${FONT}`;
    ctx.fillText(String(n), bxp, byp + 1);
    if (n >= LINE_AT) {
      const label = n >= BOMB_AT ? 'BOMB' : 'LINE';
      ctx.font = `900 ${Math.round(size * 0.2)}px ${FONT}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10,6,30,0.8)';
      ctx.strokeText(label, bxp, byp + rad + size * 0.16);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(label, bxp, byp + rad + size * 0.16);
    }
  }
}
