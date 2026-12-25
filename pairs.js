// pairs.js — Pair Up
// A memory game. Flip two cards at a time; matching pictures stay face up. Clear the table in as few moves as you
// can for three stars. Ten levels, from six pairs up to eighteen. Peek shows every card for a moment, at a cost.
import { clamp, FONT, createLoop, Particles, Shake, roundRectPath, easeOutBack, easeOutCubic } from './core.js';

const THEMES = {
  animals: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐤'],
  fruit: ['🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🥑', '🌽'],
  ocean: ['🐳', '🐬', '🐟', '🐠', '🐡', '🦈', '🐙', '🦑', '🦀', '🦞', '🦐', '🐚', '🐢', '🌊', '⚓', '🏝️', '⛵', '🧜'],
  space: ['🚀', '🛸', '🌍', '🌙', '⭐', '☄️', '🪐', '👽', '🌞', '🛰️', '🔭', '🌌', '🌠', '🌕', '🌑', '🌎', '👾', '🌟'],
  sweets: ['🍩', '🍪', '🎂', '🍰', '🧁', '🍫', '🍬', '🍭', '🍮', '🍯', '🍦', '🍨', '🥧', '🍡', '🥮', '🍿', '🧇', '🥞'],
  sports: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🏒', '🥊', '⛳', '🏹', '🛹', '⛸️', '🎳', '🥏'],
  bugs: ['🐝', '🐛', '🦋', '🐌', '🐞', '🐜', '🦗', '🕷️', '🦂', '🦟', '🦎', '🐍', '🦔', '🐿️', '🦇', '🐢', '🐸', '🦉'],
  food: ['🍕', '🍔', '🍟', '🌭', '🥪', '🌮', '🌯', '🥗', '🍝', '🍜', '🍣', '🍤', '🥟', '🍙', '🥐', '🥨', '🧀', '🥚'],
  faces: ['😀', '😂', '😍', '🤩', '😎', '🤓', '😴', '🤠', '🥳', '😇', '🤖', '👻', '🤡', '😺', '🙃', '😜', '🤗', '😱'],
};
THEMES.mixed = Object.values(THEMES).map((t) => t.slice(0, 4)).flat();

const LEVELS = [
  { cols: 3, rows: 4, theme: 'animals', name: 'Animals' },
  { cols: 4, rows: 4, theme: 'fruit', name: 'Fruit' },
  { cols: 4, rows: 4, theme: 'ocean', name: 'Ocean' },
  { cols: 4, rows: 5, theme: 'space', name: 'Space' },
  { cols: 4, rows: 5, theme: 'sweets', name: 'Sweets' },
  { cols: 4, rows: 6, theme: 'sports', name: 'Sports' },
  { cols: 4, rows: 6, theme: 'bugs', name: 'Creepy crawlies' },
  { cols: 5, rows: 6, theme: 'food', name: 'Snacks' },
  { cols: 5, rows: 6, theme: 'faces', name: 'Faces' },
  { cols: 6, rows: 6, theme: 'mixed', name: 'Everything' },
];
const PEEK_COST = 3;
const MISS_SHOW = 0.75;
const BACKS = [['#ff8fb8', '#d94d8a'], ['#8fb8ff', '#4d6fd9'], ['#ffc46b', '#e0862a'], ['#9be8b0', '#2fae74'], ['#c49bff', '#7a4dd9']];

const ICONS = {
  levels: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="currentColor"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></g></svg>',
  restart: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M19 8a8 8 0 1 0 1 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M20 3.5V8.5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
};

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default class PairsGame {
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
    this.cards = [];
    this.open = [];
    this.progress = env.store.get('pairs.progress', {});
    this.idx = this.firstUnfinished();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['level', 'Level', 1], ['moves', 'Moves', 0], ['stars', 'Stars', this.totalStars()]]);
    const c = env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="ink-bar">
        <button class="ctrl-btn" data-act="levels" aria-label="Choose a level">${ICONS.levels}</button>
        <button class="ctrl-btn" data-act="restart" aria-label="Restart this level">${ICONS.restart}</button>
        <button class="go-btn" data-act="peek">Peek <small>+${PEEK_COST} moves</small></button>
      </div>`;
    for (const b of c.querySelectorAll('[data-act]')) this.on(b, 'click', () => this.action(b.dataset.act));
    this.peekBtn = c.querySelector('[data-act=peek]');
    this.on(env.stage, 'pointerdown', (e) => this.tap(e));
    this.resize();
    this.load(this.idx);
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    clearTimeout(this.winTimer);
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `Level ${this.idx + 1} · ${this.moves} moves`,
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
    this.layout();
  }

  layout() {
    const { w, h } = this.view;
    const L = LEVELS[this.idx];
    const gap = L.cols >= 5 ? 7 : 9;
    const top = 58;
    const availW = Math.min(w - 24, 520);
    const availH = h - top - 16;
    let cw = (availW - gap * (L.cols - 1)) / L.cols;
    let ch = cw * 1.22;
    if (ch * L.rows + gap * (L.rows - 1) > availH) {
      ch = (availH - gap * (L.rows - 1)) / L.rows;
      cw = ch / 1.22;
    }
    this.cw = Math.floor(cw);
    this.ch = Math.floor(ch);
    this.gap = gap;
    const gw = this.cw * L.cols + gap * (L.cols - 1);
    const gh = this.ch * L.rows + gap * (L.rows - 1);
    this.gx = Math.round((w - gw) / 2);
    this.gy = Math.round(top + (availH - gh) / 2);
    this.top = top;
  }

  /* ---------- flow ---------- */
  totalStars() {
    return Object.values(this.progress).reduce((a, b) => a + b, 0);
  }

  unlocked(i) {
    return i === 0 || (this.progress[i - 1] || 0) > 0;
  }

  firstUnfinished() {
    for (let i = 0; i < LEVELS.length; i++) if (!this.progress[i]) return this.unlocked(i) ? i : Math.max(0, i - 1);
    return LEVELS.length - 1;
  }

  load(i) {
    this.idx = clamp(i, 0, LEVELS.length - 1);
    const L = LEVELS[this.idx];
    const pairs = (L.cols * L.rows) / 2;
    const faces = shuffle([...THEMES[L.theme]]).slice(0, pairs);
    const deck = shuffle([...faces, ...faces]);
    const back = BACKS[this.idx % BACKS.length];
    this.cards = deck.map((face, k) => ({ face, r: Math.floor(k / L.cols), c: k % L.cols, f: 0, up: false, matched: false, matchT: 0, missT: 0, dealT: this.t + 0.12 + k * 0.025, back }));
    this.pairs = pairs;
    this.open = [];
    this.missing = null;
    this.moves = 0;
    this.combo = 0;
    this.peeks = 0;
    this.peekUntil = 0;
    this.found = 0;
    this.layout();
    this.fx.clear();
    this.syncHud();
    clearTimeout(this.winTimer);
    if (this.state !== 'intro') this.state = 'playing';
  }

  starsFor(moves) {
    if (moves <= Math.ceil(this.pairs * 1.6) + 1) return 3;
    if (moves <= Math.ceil(this.pairs * 2.4)) return 2;
    return 1;
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Memory cards',
      title: 'Pair Up',
      steps: [
        'Tap two cards to flip them. A <b>matching pair</b> stays face up.',
        'Remember where every picture is. Clear the table in <b>as few moves</b> as you can for 3 stars.',
        'Stuck? <b>Peek</b> shows every card for a second, but costs 3 moves.',
      ],
      buttons: [
        { label: `Play level ${this.idx + 1}`, primary: true, action: () => { this.state = 'playing'; } },
        { label: 'Choose a level', action: () => this.showLevels() },
      ],
    });
  }

  showLevels() {
    const { env } = this;
    const prev = this.state;
    if (this.state === 'playing') this.state = 'paused';
    const cells = LEVELS.map((L, i) => {
      const open = this.unlocked(i);
      const s = this.progress[i] || 0;
      const stars = open ? `${'★'.repeat(s)}${'☆'.repeat(3 - s)}` : ICONS.lock;
      return `<button class="lvl${open ? '' : ' locked'}${i === this.idx ? ' cur' : ''}" data-lvl="${i}" ${open ? '' : 'disabled'} aria-label="Level ${i + 1}"><b>${i + 1}</b><span>${stars}</span></button>`;
    }).join('');
    const card = env.overlay.show({
      kicker: `${this.totalStars()} / ${LEVELS.length * 3} stars`,
      title: 'Choose a level',
      html: `<div class="lvl-grid">${cells}</div>`,
      buttons: [{ label: 'Close', action: () => { this.state = prev === 'intro' || prev === 'playing' ? 'playing' : prev; } }],
    });
    for (const btn of card.querySelectorAll('[data-lvl]')) {
      btn.addEventListener('click', () => {
        env.sfx.ui();
        env.haptic('light');
        env.overlay.hide();
        this.state = 'playing';
        this.load(Number(btn.dataset.lvl));
      });
    }
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('level', this.idx + 1);
    hud.update('moves', this.moves, true);
    hud.update('stars', this.totalStars());
    if (this.peekBtn) this.peekBtn.disabled = this.state === 'won' || this.found === this.pairs;
  }

  action(act) {
    const { sfx, haptic } = this.env;
    if (act === 'levels') {
      sfx.ui();
      this.showLevels();
    } else if (act === 'restart') {
      if (this.state !== 'playing' && this.state !== 'won') return;
      sfx.shuffle();
      haptic('light');
      this.state = 'playing';
      this.load(this.idx);
    } else if (act === 'peek') {
      if (this.state !== 'playing' || this.t < this.peekUntil) return;
      this.closeMiss();
      for (const c of this.cards) if (!c.matched) c.up = false;
      this.open = [];
      this.peeks++;
      this.moves += PEEK_COST;
      this.peekUntil = this.t + 1.3;
      sfx.flip();
      haptic('light');
      this.syncHud();
    }
  }

  /* ---------- input ---------- */
  cardAt(x, y) {
    for (const c of this.cards) {
      const cx = this.gx + c.c * (this.cw + this.gap);
      const cy = this.gy + c.r * (this.ch + this.gap);
      if (x >= cx - this.gap / 2 && x < cx + this.cw + this.gap / 2 && y >= cy - this.gap / 2 && y < cy + this.ch + this.gap / 2) return c;
    }
    return null;
  }

  tap(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.state !== 'playing' || this.t < this.peekUntil) return;
    const r = this.env.stage.getBoundingClientRect();
    const c = this.cardAt(e.clientX - r.left, e.clientY - r.top);
    if (!c || c.matched || c.up || this.t < c.dealT) return;
    // a mismatched pair still showing flips back straight away
    if (this.missing) this.closeMiss();
    const { sfx, haptic } = this.env;
    c.up = true;
    this.open.push(c);
    sfx.flip();
    haptic('tick');
    if (this.open.length === 2) {
      const [a, b] = this.open;
      this.moves++;
      this.open = [];
      if (a.face === b.face) {
        a.matched = true;
        b.matched = true;
        a.matchT = this.t + 0.18;
        b.matchT = this.t + 0.18;
        this.found++;
        this.combo++;
        this.pendingMatch = { a, b, at: this.t + 0.18 };
      } else {
        this.combo = 0;
        this.missing = { a, b, until: this.t + MISS_SHOW + 0.18 };
      }
      this.syncHud();
    }
  }

  closeMiss() {
    if (!this.missing) return;
    this.missing.a.up = false;
    this.missing.b.up = false;
    this.missing = null;
  }

  celebrate(a, b) {
    const { sfx, haptic } = this.env;
    sfx.match(this.combo);
    haptic('medium');
    for (const c of [a, b]) {
      const [x, y] = this.center(c);
      this.fx.burst(x, y, { count: 12, colors: ['#ffd166', '#ffffff', c.back[0]], speed: 180, life: 0.6, size: 4, gravity: 200 });
    }
    if (this.combo >= 3) this.fx.text(`${this.combo} in a row!`, this.view.w / 2, this.top - 6, { color: '#ffd166', size: 18, life: 0.9 });
    if (this.found === this.pairs) this.win();
  }

  win() {
    const { sfx, store, overlay } = this.env;
    this.state = 'won';
    const stars = this.starsFor(this.moves);
    const before = this.progress[this.idx] || 0;
    if (stars > before) {
      this.progress[this.idx] = stars;
      store.set('pairs.progress', this.progress);
    }
    const done = Object.keys(this.progress).length;
    store.set('best.pairs', { level: done, stars: this.totalStars(), total: LEVELS.length });
    this.syncHud();
    const { w, h } = this.view;
    this.winTimer = setTimeout(() => {
      sfx.win();
      this.env.haptic('success');
      this.fx.burst(w / 2, h * 0.4, { count: 60, colors: ['#ff8fb8', '#ffd166', '#8fb8ff', '#9be8b0', '#ffffff'], speed: 380, life: 1.1, size: 6, gravity: 320, shape: 'square' });
      const starHtml = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">★</span>`).join('');
      const need3 = Math.ceil(this.pairs * 1.6) + 1;
      const tip = stars < 3 ? `<p class="ov-text">Clear it in ${need3} moves or fewer for 3 stars.</p>` : '';
      const last = this.idx === LEVELS.length - 1;
      overlay.show({
        kicker: `Level ${this.idx + 1} · ${this.moves} moves`,
        title: stars === 3 ? 'Amazing memory!' : 'Table cleared!',
        html: `<div class="ink-stars">${starHtml}</div>${tip}`,
        buttons: [
          last
            ? { label: 'Choose a level', primary: true, action: () => this.showLevels() }
            : { label: `Level ${this.idx + 2}`, primary: true, action: () => { this.state = 'playing'; this.load(this.idx + 1); } },
          { label: stars === 3 ? 'Replay' : 'Replay for more stars', action: () => { this.state = 'playing'; this.load(this.idx); } },
        ],
      });
    }, 650);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    if (this.pendingMatch && this.t >= this.pendingMatch.at) {
      const { a, b } = this.pendingMatch;
      this.pendingMatch = null;
      this.celebrate(a, b);
    }
    if (this.missing && this.t >= this.missing.until) {
      this.env.sfx.miss();
      this.missing.a.missT = this.t;
      this.missing.b.missT = this.t;
      this.closeMiss();
    }
    const peeking = this.t < this.peekUntil;
    for (const c of this.cards) {
      const target = c.up || c.matched || peeking ? 1 : 0;
      c.f += clamp(target - c.f, -dt / 0.2, dt / 0.2);
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  center(c) {
    return [this.gx + c.c * (this.cw + this.gap) + this.cw / 2, this.gy + c.r * (this.ch + this.gap) + this.ch / 2];
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3a1640');
    bg.addColorStop(1, '#1a0a24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // a felt table glow
    const glow = ctx.createRadialGradient(w / 2, h * 0.5, 20, w / 2, h * 0.5, Math.max(w, h) * 0.6);
    glow.addColorStop(0, 'rgba(255,143,184,0.16)');
    glow.addColorStop(1, 'rgba(255,143,184,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,200,230,0.05)';
    for (let y = 14; y < h; y += 30) for (let x = (y / 30) % 2 ? 29 : 14; x < w; x += 30) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    // title and pairs progress
    const L = LEVELS[this.idx];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 17px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Level ${this.idx + 1} · ${L.name}`, w / 2, 20);
    const pw = Math.min(220, w - 120);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    roundRectPath(ctx, w / 2 - pw / 2, 36, pw, 8, 4);
    ctx.fill();
    if (this.found > 0) {
      ctx.fillStyle = '#ff8fb8';
      ctx.beginPath();
      roundRectPath(ctx, w / 2 - pw / 2, 36, Math.max(8, (pw * this.found) / this.pairs), 8, 4);
      ctx.fill();
    }
    ctx.font = `800 11px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.textAlign = 'left';
    ctx.fillText(`${this.found}/${this.pairs}`, w / 2 + pw / 2 + 8, 40);
    ctx.textAlign = 'center';

    for (const c of this.cards) this.drawCard(c);
    ctx.restore();
    this.fx.draw(ctx);
  }

  drawCard(c) {
    const { ctx } = this;
    const { cw, ch } = this;
    let [x, y] = this.center(c);
    const deal = clamp((this.t - c.dealT) / 0.35, 0, 1);
    if (deal <= 0) return;
    const { w, h } = this.view;
    const e = easeOutCubic(deal);
    x = w / 2 + (x - w / 2) * e;
    y = h + ch + (y - h - ch) * e;
    // flip: squash horizontally, swap faces at the midpoint
    const sx = Math.max(0.02, Math.abs(Math.cos(c.f * Math.PI)));
    const front = c.f > 0.5;
    let s = 1;
    if (c.matched && this.t > c.matchT) s = 1 + 0.12 * Math.sin(clamp((this.t - c.matchT) / 0.35, 0, 1) * Math.PI);
    let wob = 0;
    if (this.t - c.missT < 0.3) wob = Math.sin((this.t - c.missT) * 50) * (1 - (this.t - c.missT) / 0.3) * 4;
    ctx.save();
    ctx.translate(x + wob, y);
    ctx.scale(sx * s, s * (0.85 + 0.15 * easeOutBack(deal)));
    const r = Math.min(14, cw * 0.18);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, -cw / 2 + 2, -ch / 2 + 5, cw, ch, r);
    ctx.fill();
    if (front) {
      ctx.fillStyle = c.matched ? '#fff6d8' : '#fffaf2';
      ctx.beginPath();
      roundRectPath(ctx, -cw / 2, -ch / 2, cw, ch, r);
      ctx.fill();
      if (c.matched) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.font = `${Math.round(Math.min(cw, ch) * 0.58)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.face, 0, 2);
    } else {
      const g = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
      g.addColorStop(0, c.back[0]);
      g.addColorStop(1, c.back[1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      roundRectPath(ctx, -cw / 2, -ch / 2, cw, ch, r);
      ctx.fill();
      // a pattern of little diamonds inside a border
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      const step = Math.max(9, cw / 5);
      for (let py = -ch / 2; py < ch / 2 + step; py += step) {
        for (let px = -cw / 2 + ((py / step) % 2 ? step / 2 : 0); px < cw / 2 + step; px += step) {
          ctx.beginPath();
          ctx.moveTo(px, py - 3);
          ctx.lineTo(px + 3, py);
          ctx.lineTo(px, py + 3);
          ctx.lineTo(px - 3, py);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      roundRectPath(ctx, -cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10, Math.max(3, r - 4));
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `900 ${Math.round(Math.min(cw, ch) * 0.34)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
    }
    ctx.restore();
  }
}
