// words.js — Hidden Words
// A word search. Each theme hides eight words in a 9 × 9 grid: across, down, diagonally, and sometimes
// backwards. Drag across a word to circle it. Finish fast, without a hint, for three stars.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath, easeOutBack } from './core.js';

const N = 9;              // grid size
const PICK = 8;           // words per puzzle
const THREE_STAR = 120;   // seconds
const TWO_STAR = 240;

const THEMES = [
  { id: 'animals', name: 'Animals', icon: '🦁', words: ['LION', 'TIGER', 'ZEBRA', 'HORSE', 'MONKEY', 'RABBIT', 'PANDA', 'GIRAFFE', 'CAMEL', 'OTTER'] },
  { id: 'ocean', name: 'Ocean', icon: '🐙', words: ['SHARK', 'WHALE', 'CORAL', 'OCTOPUS', 'CRAB', 'SQUID', 'WAVE', 'SHELL', 'DOLPHIN', 'SEAL'] },
  { id: 'fruit', name: 'Fruit', icon: '🍎', words: ['APPLE', 'BANANA', 'MANGO', 'GRAPE', 'LEMON', 'CHERRY', 'PEACH', 'PEAR', 'KIWI', 'MELON'] },
  { id: 'space', name: 'Space', icon: '🚀', words: ['PLANET', 'COMET', 'ROCKET', 'MOON', 'STAR', 'ORBIT', 'GALAXY', 'SATURN', 'MARS', 'ALIEN'] },
  { id: 'rainbow', name: 'Rainbow', icon: '🌈', words: ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'PURPLE', 'PINK', 'BROWN', 'BLACK', 'WHITE'] },
  { id: 'sports', name: 'Sports', icon: '⚽', words: ['SOCCER', 'TENNIS', 'HOCKEY', 'GOLF', 'RUGBY', 'BOXING', 'SKIING', 'KARATE', 'SURFING', 'CYCLING'] },
  { id: 'kitchen', name: 'Kitchen', icon: '🍳', words: ['SPOON', 'FORK', 'KNIFE', 'PLATE', 'BOWL', 'OVEN', 'KETTLE', 'TOASTER', 'PAN', 'CUP'] },
  { id: 'weather', name: 'Weather', icon: '⛅', words: ['RAIN', 'SNOW', 'SUNNY', 'CLOUD', 'STORM', 'WIND', 'THUNDER', 'FOG', 'HAIL', 'RAINBOW'] },
  { id: 'music', name: 'Music', icon: '🎸', words: ['PIANO', 'GUITAR', 'DRUMS', 'FLUTE', 'VIOLIN', 'SONG', 'BAND', 'NOTE', 'TRUMPET', 'HARP'] },
  { id: 'body', name: 'Body', icon: '🖐️', words: ['HAND', 'FOOT', 'KNEE', 'ELBOW', 'NOSE', 'EAR', 'MOUTH', 'HEART', 'SHOULDER', 'FINGER'] },
  { id: 'farm', name: 'Farm', icon: '🐄', words: ['COW', 'PIG', 'SHEEP', 'GOAT', 'HEN', 'BARN', 'TRACTOR', 'HAY', 'DUCK', 'FARMER'] },
  { id: 'bugs', name: 'Bugs', icon: '🐞', words: ['ANT', 'BEE', 'BEETLE', 'SPIDER', 'MOTH', 'WASP', 'CRICKET', 'FLY', 'LADYBUG', 'WORM'] },
  { id: 'vehicles', name: 'On the move', icon: '🚂', words: ['CAR', 'BUS', 'TRAIN', 'TRUCK', 'PLANE', 'BOAT', 'BIKE', 'TAXI', 'SCOOTER', 'SUBWAY'] },
  { id: 'jobs', name: 'Jobs', icon: '👩‍🚀', words: ['DOCTOR', 'NURSE', 'PILOT', 'CHEF', 'TEACHER', 'BAKER', 'DENTIST', 'ARTIST', 'JUDGE', 'FARMER'] },
  { id: 'sweets', name: 'Sweets', icon: '🍩', words: ['CANDY', 'CAKE', 'COOKIE', 'DONUT', 'FUDGE', 'TAFFY', 'MUFFIN', 'CUPCAKE', 'PIE', 'WAFFLE'] },
  { id: 'nature', name: 'Nature', icon: '🌲', words: ['TREE', 'RIVER', 'FOREST', 'FLOWER', 'LEAF', 'ROCK', 'MOUNTAIN', 'LAKE', 'GRASS', 'SEED'] },
];

// directions, with the easy ones (across, down, diagonal down) listed more often
const DIRS = [[0, 1], [0, 1], [0, 1], [1, 0], [1, 0], [1, 0], [1, 1], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
const COLORS = ['#ff8a5c', '#ffd23f', '#5ee0a0', '#5cc8ff', '#c49bff', '#ff8fb8', '#9be15d', '#ffb02e'];
const FILL = 'EEEEAAAIIOOUTTTNNSSRRHLDCMPBGFYWKV';

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// lay the words into a grid; returns { grid, placed } or null if it could not fit them
function build(words) {
  const grid = Array.from({ length: N }, () => Array(N).fill(''));
  const placed = [];
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    let ok = false;
    for (let tries = 0; tries < 300 && !ok; tries++) {
      const [dr, dc] = DIRS[Math.floor(Math.random() * DIRS.length)];
      const L = word.length;
      const r0 = Math.floor(Math.random() * N);
      const c0 = Math.floor(Math.random() * N);
      const r1 = r0 + dr * (L - 1);
      const c1 = c0 + dc * (L - 1);
      if (r1 < 0 || r1 >= N || c1 < 0 || c1 >= N) continue;
      let fits = true;
      let overlap = 0;
      for (let i = 0; i < L; i++) {
        const ch = grid[r0 + dr * i][c0 + dc * i];
        if (ch && ch !== word[i]) { fits = false; break; }
        if (ch) overlap++;
      }
      if (!fits || overlap === L) continue;
      for (let i = 0; i < L; i++) grid[r0 + dr * i][c0 + dc * i] = word[i];
      placed.push({ word, r0, c0, r1, c1 });
      ok = true;
    }
    if (!ok) return null;
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grid[r][c]) grid[r][c] = FILL[Math.floor(Math.random() * FILL.length)];
  return { grid, placed };
}

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default class WordsGame {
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
    this.sel = null;
    this.found = [];
    this.progress = env.store.get('words.progress', {});
    this.idx = clamp(env.store.get('words.last', 0), 0, THEMES.length - 1);
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['found', 'Found', `0/${PICK}`], ['time', 'Time', '0:00'], ['stars', 'Stars', this.totalStars()]]);
    const c = env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="ink-bar">
        <button class="ctrl-btn" data-act="themes" aria-label="Choose a theme"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="currentColor"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></g></svg></button>
        <button class="ctrl-btn" data-act="new" aria-label="New grid"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M19 8a8 8 0 1 0 1 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M20 3.5V8.5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <button class="go-btn" data-act="hint">Hint</button>
      </div>`;
    for (const b of c.querySelectorAll('[data-act]')) this.on(b, 'click', () => this.action(b.dataset.act));
    this.hintBtn = c.querySelector('[data-act=hint]');
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(window, 'pointermove', (e) => this.move(e));
    this.on(window, 'pointerup', (e) => this.up(e));
    this.on(window, 'pointercancel', () => { this.sel = null; });
    this.resize();
    this.load(this.idx);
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
    this.sel = null;
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `${THEMES[this.idx].name} · ${this.found.length}/${this.placed.length} found`,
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
    const side = Math.min(w - 24, h * 0.6, 460);
    this.cs = Math.floor(side / N);
    this.gw = this.cs * N;
    this.gx = Math.round((w - this.gw) / 2);
    this.gy = Math.round(Math.max(48, (h - this.gw - 190) / 2 + 30));
  }

  /* ---------- flow ---------- */
  totalStars() {
    return Object.values(this.progress).reduce((a, b) => a + b, 0);
  }

  load(i) {
    this.idx = (i + THEMES.length) % THEMES.length;
    this.env.store.set('words.last', this.idx);
    const theme = THEMES[this.idx];
    let res = null;
    for (let tries = 0; tries < 60 && !res; tries++) res = build(shuffle([...theme.words]).slice(0, PICK));
    for (let n = PICK - 1; !res && n >= 5; n--) res = build(shuffle([...theme.words]).slice(0, n));
    this.grid = res.grid;
    this.placed = res.placed.sort((a, b) => a.word.localeCompare(b.word));
    this.found = [];
    this.hints = 0;
    this.hint = null;
    this.elapsed = 0;
    this.sel = null;
    this.bornT = this.t;
    this.wrongT = -9;
    this.fx.clear();
    this.syncHud();
    if (this.state !== 'intro') this.state = 'playing';
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Word search',
      title: 'Hidden Words',
      steps: [
        'Eight words are hidden in the letters: <b>across</b>, <b>down</b>, <b>diagonally</b>, even <b>backwards</b>.',
        '<b>Drag</b> from the first letter to the last to circle a word.',
        'Find them all in under 2 minutes, without a hint, for <b>3 stars</b>.',
      ],
      buttons: [
        { label: `Play ${THEMES[this.idx].name}`, primary: true, action: () => { this.state = 'playing'; } },
        { label: 'Choose a theme', action: () => this.showThemes() },
      ],
    });
  }

  showThemes() {
    const { env } = this;
    const prev = this.state;
    if (this.state === 'playing') this.state = 'paused';
    const cells = THEMES.map((th, i) => {
      const s = this.progress[th.id] || 0;
      return `<button class="theme-btn${i === this.idx ? ' cur' : ''}" data-theme-i="${i}"><i>${th.icon}</i><b>${th.name}</b><span>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span></button>`;
    }).join('');
    const card = env.overlay.show({
      kicker: `${this.totalStars()} / ${THEMES.length * 3} stars`,
      title: 'Choose a theme',
      html: `<div class="theme-grid">${cells}</div>`,
      buttons: [{ label: 'Close', action: () => { this.state = prev === 'intro' ? 'playing' : prev === 'playing' ? 'playing' : prev; } }],
    });
    for (const btn of card.querySelectorAll('[data-theme-i]')) {
      btn.addEventListener('click', () => {
        env.sfx.ui();
        env.haptic('light');
        env.overlay.hide();
        this.state = 'playing';
        this.load(Number(btn.dataset.themeI));
      });
    }
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('found', `${this.found.length}/${this.placed.length}`, true);
    hud.update('time', fmtTime(this.elapsed));
    hud.update('stars', this.totalStars());
    if (this.hintBtn) this.hintBtn.disabled = this.state === 'won';
  }

  action(act) {
    const { sfx, haptic } = this.env;
    if (act === 'themes') {
      sfx.ui();
      this.showThemes();
    } else if (act === 'new') {
      if (this.state !== 'playing' && this.state !== 'won') return;
      this.state = 'playing';
      sfx.shuffle();
      haptic('light');
      this.load(this.idx);
    } else if (act === 'hint') {
      if (this.state !== 'playing') return;
      const left = this.placed.filter((p) => !this.found.includes(p.word));
      if (!left.length) return;
      // the same word stays hinted until it's found
      let p = this.hint && left.find((q) => q.word === this.hint.word);
      if (!p) p = left[Math.floor(Math.random() * left.length)];
      this.hints++;
      this.hint = { word: p.word, r: p.r0, c: p.c0, t: this.t };
      sfx.unlock();
      haptic('light');
      if (this.hints === 1) this.env.toast('Hint used: this grid can earn up to 2 stars');
    }
  }

  /* ---------- input ---------- */
  cellAt(e) {
    const r = this.env.stage.getBoundingClientRect();
    const x = (e.clientX - r.left - this.gx) / this.cs;
    const y = (e.clientY - r.top - this.gy) / this.cs;
    return { x, y };
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.state !== 'playing') return;
    const { x, y } = this.cellAt(e);
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const r = Math.floor(y);
    const c = Math.floor(x);
    this.sel = { id: e.pointerId, r0: r, c0: c, r1: r, c1: c, len: 0 };
    this.env.sfx.letter(0);
  }

  move(e) {
    const s = this.sel;
    if (!s || e.pointerId !== s.id) return;
    const { x, y } = this.cellAt(e);
    const dx = x - (s.c0 + 0.5);
    const dy = y - (s.r0 + 0.5);
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) {
      s.r1 = s.r0;
      s.c1 = s.c0;
    } else {
      // snap to the nearest of the eight directions
      const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      const dc = Math.round(Math.cos((a * Math.PI) / 4));
      const dr = Math.round(Math.sin((a * Math.PI) / 4));
      const along = dx * dc + dy * dr;
      let len = Math.max(0, Math.round(dc && dr ? along / 2 : along));
      // stay inside the grid
      while (len > 0 && (s.r0 + dr * len < 0 || s.r0 + dr * len >= N || s.c0 + dc * len < 0 || s.c0 + dc * len >= N)) len--;
      s.r1 = s.r0 + dr * len;
      s.c1 = s.c0 + dc * len;
    }
    const len = Math.max(Math.abs(s.r1 - s.r0), Math.abs(s.c1 - s.c0));
    if (len !== s.len) {
      s.len = len;
      this.env.sfx.letter(len);
      this.env.haptic('tick');
    }
  }

  up(e) {
    const s = this.sel;
    if (!s || e.pointerId !== s.id) return;
    this.sel = null;
    if (this.state !== 'playing') return;
    const word = this.cellsOf(s).map(([r, c]) => this.grid[r][c]).join('');
    if (word.length < 2) return;
    const rev = [...word].reverse().join('');
    const p = this.placed.find((q) => !this.found.includes(q.word) && (q.word === word || q.word === rev));
    if (p) this.foundWord(p, s);
    else {
      this.wrongT = this.t;
      this.wrongSel = { ...s };
      this.env.sfx.nope();
    }
  }

  cellsOf(s) {
    const len = Math.max(Math.abs(s.r1 - s.r0), Math.abs(s.c1 - s.c0));
    const dr = Math.sign(s.r1 - s.r0);
    const dc = Math.sign(s.c1 - s.c0);
    const out = [];
    for (let i = 0; i <= len; i++) out.push([s.r0 + dr * i, s.c0 + dc * i]);
    return out;
  }

  foundWord(p, s) {
    const { sfx, haptic } = this.env;
    this.found.push(p.word);
    p.color = COLORS[(this.found.length - 1) % COLORS.length];
    p.foundAt = this.t;
    p.sel = { r0: s.r0, c0: s.c0, r1: s.r1, c1: s.c1 };
    if (this.hint && this.hint.word === p.word) this.hint = null;
    sfx.found(this.found.length);
    haptic('medium');
    const [ax, ay] = this.cellCenter(s.r0, s.c0);
    const [bx, by] = this.cellCenter(s.r1, s.c1);
    for (let i = 0; i <= 6; i++) {
      const k = i / 6;
      this.fx.burst(ax + (bx - ax) * k, ay + (by - ay) * k, { count: 4, colors: [p.color, '#ffffff'], speed: 120, life: 0.6, size: 4, gravity: 150 });
    }
    this.syncHud();
    if (this.found.length === this.placed.length) this.win();
  }

  win() {
    const { sfx, haptic, store, overlay } = this.env;
    this.state = 'won';
    const t = this.elapsed;
    let stars = t <= THREE_STAR ? 3 : t <= TWO_STAR ? 2 : 1;
    if (this.hints > 0) stars = Math.min(stars, 2);
    const theme = THEMES[this.idx];
    const before = this.progress[theme.id] || 0;
    if (stars > before) {
      this.progress[theme.id] = stars;
      store.set('words.progress', this.progress);
    }
    const solved = Object.keys(this.progress).length;
    store.set('best.words', { solved, stars: this.totalStars(), total: THEMES.length });
    this.syncHud();
    sfx.win();
    haptic('success');
    const { w, h } = this.view;
    this.fx.burst(w / 2, h * 0.35, { count: 60, colors: COLORS, speed: 380, life: 1.1, size: 6, gravity: 320, shape: 'square' });
    const starHtml = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">★</span>`).join('');
    const tip = this.hints > 0 && stars < 3 ? '<p class="ov-text">Solve it without a hint to earn the third star.</p>'
      : stars < 3 ? `<p class="ov-text">Find all ${this.placed.length} in under ${fmtTime(stars === 2 ? THREE_STAR : TWO_STAR)} for ${stars + 1} stars.</p>` : '';
    setTimeout(() => {
      if (this.state !== 'won') return;
      overlay.show({
        kicker: `${theme.icon} ${theme.name} · ${fmtTime(t)}`,
        title: stars === 3 ? 'Perfect!' : 'All found!',
        html: `<div class="ink-stars">${starHtml}</div>${tip}`,
        buttons: [
          { label: 'Next theme', primary: true, action: () => { this.state = 'playing'; this.load(this.idx + 1); } },
          { label: stars === 3 ? 'New grid' : 'Try for more stars', action: () => { this.state = 'playing'; this.load(this.idx); } },
          { label: 'Choose a theme', action: () => this.showThemes() },
        ],
      });
    }, 900);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    if (this.state === 'playing') {
      const before = Math.floor(this.elapsed);
      this.elapsed += dt;
      if (Math.floor(this.elapsed) !== before) this.env.hud.update('time', fmtTime(this.elapsed));
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  cellCenter(r, c) {
    return [this.gx + (c + 0.5) * this.cs, this.gy + (r + 0.5) * this.cs];
  }

  capsule(ctx, s, color, width) {
    const [ax, ay] = this.cellCenter(s.r0, s.c0);
    const [bx, by] = this.cellCenter(s.r1, s.c1);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx + (ax === bx && ay === by ? 0.01 : 0), by);
    ctx.stroke();
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    const { cs, gx, gy, gw } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#10362f');
    bg.addColorStop(1, '#091f1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // soft dots
    ctx.fillStyle = 'rgba(160,255,210,0.05)';
    for (let y = 10; y < h; y += 26) for (let x = (y / 26) % 2 ? 23 : 10; x < w; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);

    // theme title
    const theme = THEMES[this.idx];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 18px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${theme.icon}  ${theme.name.toUpperCase()}`, w / 2, gy - 24);

    // the board
    const pad = 8;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, gx - pad + 3, gy - pad + 8, gw + pad * 2, gw + pad * 2, 20);
    ctx.fill();
    const board = ctx.createLinearGradient(0, gy, 0, gy + gw);
    board.addColorStop(0, '#fffaf0');
    board.addColorStop(1, '#f3e9d6');
    ctx.fillStyle = board;
    ctx.beginPath();
    roundRectPath(ctx, gx - pad, gy - pad, gw + pad * 2, gw + pad * 2, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,80,60,0.05)';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((r + c) % 2) ctx.fillRect(gx + c * cs, gy + r * cs, cs, cs);

    // found capsules, the wrong flash and the live selection, under the letters
    const capW = cs * 0.78;
    for (const p of this.placed) {
      if (!p.sel) continue;
      const k = clamp((this.t - p.foundAt) / 0.25, 0, 1);
      ctx.globalAlpha = 0.55;
      this.capsule(ctx, p.sel, p.color, capW * (0.6 + 0.4 * easeOutBack(k)));
    }
    ctx.globalAlpha = 1;
    if (this.t - this.wrongT < 0.35 && this.wrongSel) {
      ctx.globalAlpha = 0.5 * (1 - (this.t - this.wrongT) / 0.35);
      this.capsule(ctx, this.wrongSel, '#ff4d5e', capW);
      ctx.globalAlpha = 1;
    }
    if (this.sel) {
      ctx.globalAlpha = 0.4;
      this.capsule(ctx, this.sel, '#2fae74', capW);
      ctx.globalAlpha = 1;
    }
    // hint: a pulsing ring on the first letter
    if (this.hint) {
      const [hx, hy] = this.cellCenter(this.hint.r, this.hint.c);
      const p = 0.5 + 0.5 * Math.sin(this.t * 6);
      ctx.strokeStyle = `rgba(255,140,40,${0.6 + p * 0.4})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hx, hy, cs * (0.36 + p * 0.08), 0, TAU);
      ctx.stroke();
    }

    // letters
    const selCells = this.sel ? new Set(this.cellsOf(this.sel).map(([r, c]) => r * N + c)) : null;
    ctx.font = `900 ${Math.round(cs * 0.5)}px ${FONT}`;
    const appear = clamp((this.t - this.bornT) / 0.5, 0, 1);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const [x, y] = this.cellCenter(r, c);
        const k = clamp(appear * 2 - (r + c) / (2 * N), 0, 1);
        if (k <= 0) continue;
        ctx.globalAlpha = k;
        ctx.fillStyle = selCells && selCells.has(r * N + c) ? '#0b3d2a' : '#22413a';
        ctx.fillText(this.grid[r][c], x, y + 1 + (1 - k) * 6);
      }
    }
    ctx.globalAlpha = 1;

    // the word list
    this.drawWords(gy + gw + pad + 18);
    ctx.restore();
    this.fx.draw(ctx);
  }

  drawWords(top) {
    const { ctx } = this;
    const { w, h } = this.view;
    const chipH = 30;
    const gap = 8;
    ctx.font = `900 14px ${FONT}`;
    // lay chips out in centred rows
    const rows = [[]];
    let rowW = 0;
    const maxW = Math.min(w - 24, 460);
    for (const p of this.placed) {
      const cw = ctx.measureText(p.word).width + 34;
      if (rowW + cw > maxW && rows[rows.length - 1].length) {
        rows.push([]);
        rowW = 0;
      }
      rows[rows.length - 1].push({ p, cw });
      rowW += cw + gap;
    }
    const avail = h - top - 8;
    const step = Math.min(chipH + gap, avail / Math.max(1, rows.length));
    let y = top;
    for (const row of rows) {
      const total = row.reduce((a, b) => a + b.cw, 0) + gap * (row.length - 1);
      let x = (w - total) / 2;
      for (const { p, cw } of row) {
        const done = this.found.includes(p.word);
        const hinted = this.hint && this.hint.word === p.word;
        ctx.fillStyle = done ? 'rgba(255,255,255,0.06)' : hinted ? 'rgba(255,160,60,0.22)' : 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        roundRectPath(ctx, x, y, cw, Math.min(chipH, step - 2), 15);
        ctx.fill();
        if (done) {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x + 14, y + Math.min(chipH, step - 2) / 2, 4.5, 0, TAU);
          ctx.fill();
        }
        ctx.textAlign = 'left';
        ctx.fillStyle = done ? 'rgba(255,255,255,0.4)' : '#ffffff';
        const ty = y + Math.min(chipH, step - 2) / 2 + 1;
        ctx.fillText(p.word, x + 24, ty);
        if (done) {
          const tw = ctx.measureText(p.word).width;
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(x + 22, ty - 1, tw + 4, 2);
        }
        x += cw + gap;
      }
      y += step;
    }
    ctx.textAlign = 'center';
  }
}
