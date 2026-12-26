// ink.js — Ink Path
// Draw lines with your finger, then drop the marble and guide it into the golden cup.
// Ink is limited: the less you use, the more stars you earn. Lines can also be drawn mid-fall.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const R = 10;              // marble radius
const INK_HALF = 3;        // half thickness of drawn lines
const WALL_HALF = 5;       // half thickness of level walls
const CUP_HALF = 4;        // half thickness of the cup walls
const CUP_W = 74;
const CUP_D = 46;
const G = 980;
const SUB = 1 / 240;
const MAX_V = 1400;
const MIN_PT = 5;          // minimum distance between stroke points

// Levels use a 360 × 640 portrait world. The sides are walls; the bottom is open.
// walls: [x1, y1, x2, y2] · blocks / spikes / noInk: [x, y, w, h] · bumpers: [x, y, r]
const LEVELS = [
  { name: 'First Line', ink: 700, drop: [80, 70], cup: [280, 610] },
  { name: 'Switchback', ink: 650, drop: [300, 70], cup: [80, 610], walls: [[200, 170, 345, 215]] },
  { name: 'Keep Out', ink: 650, drop: [180, 60], cup: [300, 610], noInk: [[40, 180, 280, 190]], spikes: [[130, 470, 100, 20]] },
  { name: 'Bounce House', ink: 450, drop: [70, 70], cup: [300, 610], bumpers: [[200, 330, 28]], spikes: [[0, 622, 255, 18]] },
  { name: 'High Cup', ink: 600, drop: [60, 70], cup: [295, 470], blocks: [[230, 470, 130, 170]], spikes: [[0, 622, 230, 18]] },
  {
    name: 'Pinball', ink: 500, drop: [180, 60], cup: [60, 610],
    bumpers: [[120, 220, 20], [240, 220, 20], [180, 330, 24], [90, 440, 18], [270, 440, 18]], spikes: [[104, 622, 256, 18]],
  },
  {
    name: 'Shelves', ink: 350, drop: [60, 60], cup: [175, 610],
    walls: [[0, 150, 220, 190], [360, 246, 140, 290], [0, 346, 220, 390]], spikes: [[0, 622, 130, 18], [220, 622, 140, 18]],
  },
  {
    name: 'Narrow Slot', ink: 350, drop: [300, 60], cup: [175, 610],
    blocks: [[0, 300, 150, 20], [200, 300, 160, 20]], noInk: [[120, 230, 110, 140]],
  },
  { name: 'Half-Pipe', ink: 800, drop: [50, 60], cup: [305, 340], blocks: [[250, 340, 110, 16]], spikes: [[0, 622, 360, 18]] },
  {
    name: 'Grand Finale', ink: 800, drop: [40, 60], cup: [315, 380],
    blocks: [[270, 380, 90, 14]], walls: [[0, 260, 100, 300]], noInk: [[120, 120, 130, 160]],
    bumpers: [[200, 470, 24]], spikes: [[0, 622, 360, 18]],
  },
];

const fmtPct = (v) => `${Math.max(0, Math.round(v * 100))}%`;

const ICONS = {
  levels: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="currentColor"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></g></svg>',
  undo: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 7L4.5 11.5 9 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  clear: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
};

/* ---------- geometry ---------- */
function buildLevel(def) {
  const rect = ([x, y, w, h]) => ({ x, y, w, h });
  const [cx, cy] = def.cup;
  const l = cx - CUP_W / 2;
  const r = cx + CUP_W / 2;
  const top = cy - CUP_D;
  const segs = (def.walls || []).map(([x1, y1, x2, y2]) => [x1, y1, x2, y2, WALL_HALF]);
  segs.push([l, top, l, cy, CUP_HALF], [l, cy, r, cy, CUP_HALF], [r, cy, r, top, CUP_HALF]);
  return {
    ...def,
    segs,
    blocks: (def.blocks || []).map(rect),
    spikes: (def.spikes || []).map(rect),
    noInk: (def.noInk || []).map(rect),
    bumpers: (def.bumpers || []).map(([x, y, rad]) => ({ x, y, r: rad, flash: 0 })),
    cupBox: { l: l + CUP_HALF, r: r - CUP_HALF, top: top + R * 0.6, bottom: cy },
  };
}

function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L2 = dx * dx + dy * dy || 1e-9;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

// Liang–Barsky: does segment (x1,y1)-(x2,y2) touch the rectangle?
function segHitsRect(x1, y1, x2, y2, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

const inRect = (x, y, r, pad = 0) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

// Circle vs thick segment. Returns the impact speed, or -1 when not touching.
function collideSeg(b, x1, y1, x2, y2, rad, e) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L2 = dx * dx + dy * dy || 1e-9;
  const t = clamp(((b.x - x1) * dx + (b.y - y1) * dy) / L2, 0, 1);
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  let nx = b.x - cx;
  let ny = b.y - cy;
  const d2 = nx * nx + ny * ny;
  if (d2 >= rad * rad) return -1;
  const d = Math.sqrt(d2) || 1e-4;
  nx /= d;
  ny /= d;
  b.x = cx + nx * rad;
  b.y = cy + ny * rad;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  b.vx -= (1 + e) * vn * nx;
  b.vy -= (1 + e) * vn * ny;
  return -vn;
}

function collideRect(b, r, e) {
  const cx = clamp(b.x, r.x, r.x + r.w);
  const cy = clamp(b.y, r.y, r.y + r.h);
  let nx = b.x - cx;
  let ny = b.y - cy;
  const d2 = nx * nx + ny * ny;
  if (d2 >= R * R) return -1;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    nx /= d;
    ny /= d;
    b.x = cx + nx * R;
    b.y = cy + ny * R;
  } else {
    const l = b.x - r.x, rr = r.x + r.w - b.x, t = b.y - r.y, bo = r.y + r.h - b.y;
    const m = Math.min(l, rr, t, bo);
    if (m === l) { nx = -1; ny = 0; b.x = r.x - R; }
    else if (m === rr) { nx = 1; ny = 0; b.x = r.x + r.w + R; }
    else if (m === t) { nx = 0; ny = -1; b.y = r.y - R; }
    else { nx = 0; ny = 1; b.y = r.y + r.h + R; }
  }
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  b.vx -= (1 + e) * vn * nx;
  b.vy -= (1 + e) * vn * ny;
  return -vn;
}

function hit(ev, b, imp) {
  if (imp < 0) return false;
  if (imp > ev.imp) {
    ev.imp = imp;
    ev.ix = b.x;
    ev.iy = b.y;
  }
  return true;
}

// One physics sub-step. Returns 'cup' | 'spiked' | 'lost' | null.
function stepBall(b, h, L, strokes, ev) {
  b.vy += G * h;
  b.x += b.vx * h;
  b.y += b.vy * h;
  let contact = false;

  if (b.y < R) {
    b.y = R;
    if (b.vy < 0) b.vy = -b.vy * 0.4;
  }
  if (b.x < R) {
    b.x = R;
    if (b.vx < 0) { hit(ev, b, -b.vx); b.vx = -b.vx * 0.4; }
    contact = true;
  } else if (b.x > W - R) {
    b.x = W - R;
    if (b.vx > 0) { hit(ev, b, b.vx); b.vx = -b.vx * 0.4; }
    contact = true;
  }
  for (const s of L.segs) if (hit(ev, b, collideSeg(b, s[0], s[1], s[2], s[3], R + s[4], 0.3))) contact = true;
  for (const r of L.blocks) if (hit(ev, b, collideRect(b, r, 0.3))) contact = true;
  for (const st of strokes) {
    const p = st.pts;
    for (let i = 0; i < p.length - 1; i++) {
      if (hit(ev, b, collideSeg(b, p[i].x, p[i].y, p[i + 1].x, p[i + 1].y, R + INK_HALF, 0.22))) contact = true;
    }
  }
  for (const p of L.bumpers) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.r + R;
    if (d < min && d > 0) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = p.x + nx * min;
      b.y = p.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const outV = Math.max(-vn * 1.05, 420);
        b.vx += (outV - vn) * nx;
        b.vy += (outV - vn) * ny;
        if (ev.bumps) {
          p.flash = 1;
          ev.bumps.push(p);
        }
      }
    }
  }

  // light rolling resistance on surfaces, a little air drag everywhere
  const k = Math.exp(-(contact ? 0.35 : 0.02) * h);
  b.vx *= k;
  b.vy *= k;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_V) {
    b.vx *= MAX_V / sp;
    b.vy *= MAX_V / sp;
  }
  b.rot += (b.vx * h) / R;

  for (const s of L.spikes) if (inRect(b.x, b.y, s, R - 3)) return 'spiked';
  const c = L.cupBox;
  if (b.x > c.l && b.x < c.r && b.y > c.top && b.y < c.bottom) return 'cup';
  if (b.y > H + 40) return 'lost';
  return null;
}

// exported for automated level checks
export { LEVELS, buildLevel, stepBall, segHitsRect, R, INK_HALF, W, H };

/* ---------- the game ---------- */
export default class InkGame {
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
    this.anim = 0;
    this.strokes = [];
    this.trail = [];
    this.drag = null;
    this.progress = env.store.get('ink.progress', []);
    this.idx = this.firstOpen();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['level', 'Level', `1/${LEVELS.length}`], ['ink', 'Ink', '100%'], ['stars', 'Stars', '0']]);
    this.buildControls();
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', (e) => this.up(e));
    this.loadLevel(this.idx, true);
    this.resize();
    this.state = 'intro';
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
    this.endStroke();
    this.drag = null;
  }

  resume() { this.loop.start(); }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const s = Math.min(w / W, h / H);
    this.view.s = s;
    this.view.ox = (w - W * s) / 2;
    this.view.oy = (h - H * s) / 2;
    this.renderStatic();
  }

  /* ---------- progress ---------- */
  firstOpen() {
    for (let i = 0; i < LEVELS.length; i++) if (!this.progress[i]) return i;
    return 0;
  }

  totalStars() {
    return this.progress.reduce((a, s) => a + (s || 0), 0);
  }

  unlocked(i) {
    return i === 0 || (this.progress[i - 1] || 0) > 0;
  }

  saveProgress() {
    const { store } = this.env;
    store.set('ink.progress', this.progress);
    store.set('best.ink', {
      stars: this.totalStars(),
      levels: this.progress.filter((s) => s > 0).length,
      total: LEVELS.length,
    });
  }

  /* ---------- flow ---------- */
  loadLevel(i, quiet = false) {
    this.idx = i;
    this.L = buildLevel(LEVELS[i]);
    this.strokes = [];
    this.drag = null;
    this.fx.clear();
    this.resetBall();
    if (this.view.w > 1) this.renderStatic();
    this.syncHud();
    if (!quiet) this.env.toast(`Level ${i + 1} · ${this.L.name}`);
  }

  resetBall() {
    const [x, y] = this.L.drop;
    this.ball = { x, y, vx: 0, vy: 0, rot: 0 };
    this.trail = [];
    this.still = 0;
    this.fallT = 0;
    this.state = 'drawing';
    this.syncButtons();
  }

  inkUsed() {
    return this.strokes.reduce((a, s) => a + s.len, 0);
  }

  inkLeft() {
    return Math.max(0, this.L.ink - this.inkUsed());
  }

  syncHud() {
    const { hud } = this.env;
    const frac = this.inkLeft() / this.L.ink;
    hud.update('level', `${this.idx + 1}/${LEVELS.length}`);
    hud.update('ink', fmtPct(frac));
    hud.update('stars', this.totalStars());
    hud.warn('ink', frac < 0.15);
  }

  showIntro() {
    const next = this.firstOpen();
    this.env.overlay.show({
      kicker: `${LEVELS.length} levels · ${this.totalStars()}/${LEVELS.length * 3} stars`,
      title: 'Ink Path',
      steps: [
        '<b>Draw lines</b> with your finger. They turn solid the moment you draw them.',
        'Tap <b>Drop</b> to release the marble and guide it into the <b>golden cup</b>. You can keep drawing while it falls.',
        'Ink is limited: use less for more stars. Avoid red spikes. Striped zones block ink.',
      ],
      buttons: [
        { label: `Play level ${next + 1}`, primary: true, action: () => this.loadLevel(next) },
        { label: 'Choose a level', action: () => this.showLevels() },
      ],
    });
  }

  showLevels() {
    const { env } = this;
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
      buttons: [{ label: 'Close', action: () => { if (this.state === 'intro') this.loadLevel(this.idx); } }],
    });
    for (const btn of card.querySelectorAll('[data-lvl]')) {
      btn.addEventListener('click', () => {
        env.sfx.ui();
        env.haptic('light');
        env.overlay.hide();
        this.loadLevel(Number(btn.dataset.lvl));
      });
    }
  }

  drop() {
    if (this.state !== 'drawing') return;
    this.state = 'falling';
    this.still = 0;
    this.fallT = 0;
    this.env.sfx.release();
    this.env.haptic('light');
    this.syncButtons();
  }

  fail(reason) {
    const { sfx, haptic, toast } = this.env;
    const b = this.ball;
    this.state = 'failed';
    this.anim = 0;
    this.failReason = reason;
    this.syncButtons();
    if (reason === 'spiked') {
      sfx.spiked();
      haptic('error');
      this.shake.add(8);
      this.fx.burst(b.x, b.y, { count: 26, colors: ['#ff4d6d', '#ffffff', '#ff9aae'], speed: 280, life: 0.6, size: 4, gravity: 300, shape: 'square' });
      toast('Popped on the spikes!');
    } else if (reason === 'lost') {
      sfx.fall();
      haptic('medium');
      toast('Lost the marble!');
    } else {
      sfx.slip();
      haptic('light');
      toast('Stuck. Try another line');
    }
  }

  win() {
    const { sfx, haptic } = this.env;
    this.state = 'won';
    this.anim = 0;
    this.shown = false;
    const used = this.inkUsed() / this.L.ink;
    this.lastUsed = used;
    this.lastStars = used <= 0.5 ? 3 : used <= 0.75 ? 2 : 1;
    this.newBest = this.lastStars > (this.progress[this.idx] || 0);
    if (this.newBest) {
      this.progress[this.idx] = this.lastStars;
      this.saveProgress();
    }
    this.syncHud();
    this.syncButtons();
    sfx.sink();
    haptic('success');
    const [cx, cy] = this.L.cup;
    this.fx.burst(cx, cy - CUP_D, { count: 50, colors: ['#ffd166', '#4cf0e0', '#ff5fa2', '#ffffff', '#a66bff'], speed: 320, angle: -Math.PI / 2, spread: Math.PI * 1.2, life: 1.1, size: 6, gravity: 380, shape: 'square', drag: 1.5 });
  }

  showWin() {
    const { overlay, sfx } = this.env;
    const s = this.lastStars;
    const last = this.idx === LEVELS.length - 1;
    if (s === 3) sfx.win();
    const stars = [1, 2, 3].map((n) => `<span class="${n <= s ? 'on' : ''}">★</span>`).join('');
    const tip = s < 3 ? `<p class="ov-text">Use ${s === 2 ? 'half' : 'three-quarters'} of the ink or less for ${s === 2 ? '3' : '2'} stars.</p>` : '';
    overlay.show({
      kicker: `Level ${this.idx + 1} · ${this.L.name}`,
      title: s === 3 ? 'Perfect path!' : s === 2 ? 'Nice line!' : 'Made it!',
      badge: this.newBest && s === 3 ? 'Three stars' : '',
      html: `<div class="ink-stars">${stars}</div>${tip}`,
      stats: [['Ink used', fmtPct(this.lastUsed)], ['Total stars', `${this.totalStars()} / ${LEVELS.length * 3}`]],
      buttons: [
        last
          ? { label: 'Choose a level', primary: true, action: () => this.showLevels() }
          : { label: `Level ${this.idx + 2}`, primary: true, action: () => this.loadLevel(this.idx + 1) },
        { label: s === 3 ? 'Replay' : 'Replay for more stars', action: () => this.loadLevel(this.idx) },
      ],
    });
  }

  /* ---------- controls ---------- */
  buildControls() {
    const c = this.env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="ink-bar">
        <button class="ctrl-btn" data-act="levels" aria-label="Levels">${ICONS.levels}</button>
        <button class="ctrl-btn" data-act="undo" aria-label="Undo last line">${ICONS.undo}</button>
        <button class="ctrl-btn" data-act="clear" aria-label="Clear all lines">${ICONS.clear}</button>
        <button class="go-btn" data-act="go">Drop</button>
      </div>`;
    this.btn = {};
    for (const b of c.querySelectorAll('[data-act]')) {
      this.btn[b.dataset.act] = b;
      this.on(b, 'click', () => this.action(b.dataset.act));
    }
    this.syncButtons();
  }

  action(act) {
    const { sfx, haptic } = this.env;
    if (this.state === 'intro' || this.state === 'won') return;
    if (act === 'levels') {
      sfx.ui();
      this.resetBall();
      this.showLevels();
    } else if (act === 'undo') {
      if (!this.strokes.length) return;
      this.strokes.pop();
      sfx.unlink();
      haptic('light');
      this.syncHud();
    } else if (act === 'clear') {
      if (!this.strokes.length) return;
      this.strokes = [];
      sfx.back();
      haptic('medium');
      this.syncHud();
    } else if (act === 'go') {
      if (this.state === 'drawing') this.drop();
      else {
        sfx.back();
        haptic('light');
        this.resetBall();
      }
    }
    this.syncButtons();
  }

  syncButtons() {
    const b = this.btn;
    if (!b) return;
    const has = this.strokes.length > 0;
    b.undo.disabled = !has;
    b.clear.disabled = !has;
    const resetting = this.state === 'falling' || this.state === 'failed';
    b.go.textContent = resetting ? 'Reset' : 'Drop';
    b.go.classList.toggle('reset', resetting);
  }

  /* ---------- drawing ---------- */
  toWorld(e) {
    const r = this.rect;
    const { s, ox, oy } = this.view;
    return { x: clamp((e.clientX - r.left - ox) / s, 0, W), y: clamp((e.clientY - r.top - oy) / s, 0, H) };
  }

  canDrawAt(p) {
    if (this.L.noInk.some((z) => inRect(p.x, p.y, z, INK_HALF))) return false;
    return Math.hypot(p.x - this.ball.x, p.y - this.ball.y) > R + INK_HALF + 3;
  }

  segmentOk(a, b) {
    for (const z of this.L.noInk) {
      if (segHitsRect(a.x, a.y, b.x, b.y, { x: z.x - INK_HALF, y: z.y - INK_HALF, w: z.w + INK_HALF * 2, h: z.h + INK_HALF * 2 })) return 'zone';
    }
    if (segDist(this.ball.x, this.ball.y, a.x, a.y, b.x, b.y) < R + INK_HALF + 2) return 'ball';
    return null;
  }

  down(e) {
    if (this.drag || (this.state !== 'drawing' && this.state !== 'falling')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.rect = this.env.stage.getBoundingClientRect();
    try { this.env.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const p = this.toWorld(e);
    this.drag = { id: e.pointerId, warned: {}, acc: 0 };
    this.pen = p;
    this.tryStart(p);
  }

  tryStart(p) {
    if (this.inkLeft() < 1) {
      this.warn('ink', 'Out of ink. Undo a line to get some back');
      return;
    }
    if (!this.canDrawAt(p)) {
      if (this.L.noInk.some((z) => inRect(p.x, p.y, z, INK_HALF))) this.warn('zone', "Can't draw in striped zones");
      return;
    }
    this.cur = { pts: [p], len: 0 };
    this.strokes.push(this.cur);
  }

  warn(key, text) {
    if (!this.drag || this.drag.warned[key]) return;
    this.drag.warned[key] = true;
    this.env.toast(text);
    this.env.haptic('error');
  }

  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.up(e); // the button was released outside the page: stop drawing
      return;
    }
    const p = this.toWorld(e);
    this.pen = p;
    if (!this.cur) {
      this.tryStart(p);
      return;
    }
    const pts = this.cur.pts;
    const a = pts[pts.length - 1];
    let dist = Math.hypot(p.x - a.x, p.y - a.y);
    if (dist < MIN_PT) return;
    let q = p;
    const left = this.inkLeft();
    let out = false;
    if (dist > left) {
      q = { x: a.x + ((p.x - a.x) * left) / dist, y: a.y + ((p.y - a.y) * left) / dist };
      dist = left;
      out = true;
    }
    const bad = this.segmentOk(a, q);
    if (bad) {
      if (bad === 'zone') this.warn('zone', "Can't draw in striped zones");
      this.endStroke();
      return;
    }
    if (dist > 0.5) {
      pts.push(q);
      this.cur.len += dist;
      d.acc += dist;
      if (d.acc > 26) {
        d.acc = 0;
        this.env.haptic('tick');
        this.env.sfx.scribble();
      }
      this.syncHud();
      this.syncButtons();
    }
    if (out) {
      this.endStroke();
      this.warn('ink', 'Out of ink. Undo a line to get some back');
    }
  }

  endStroke() {
    if (this.cur && this.cur.pts.length < 2) this.strokes.splice(this.strokes.indexOf(this.cur), 1);
    this.cur = null;
    this.syncButtons();
  }

  up(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.endStroke();
    this.drag = null;
    this.pen = null;
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    if (this.state === 'falling') {
      this.simulate(dt);
    } else if (this.state === 'failed') {
      this.anim += dt;
      if (this.anim > 0.95) this.resetBall();
    } else if (this.state === 'won') {
      this.anim += dt;
      if (this.anim > 1.0 && !this.shown) {
        this.shown = true;
        this.showWin();
      }
    }
    for (const p of this.L.bumpers) p.flash = Math.max(0, p.flash - dt * 4);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  simulate(dt) {
    const n = Math.max(1, Math.ceil(dt / SUB));
    const h = dt / n;
    const b = this.ball;
    const ev = { imp: 0, ix: 0, iy: 0, bumps: [] };
    let result = null;
    for (let i = 0; i < n && !result; i++) result = stepBall(b, h, this.L, this.strokes, ev);
    this.handleEvents(ev);
    if (result === 'cup') { this.win(); return; }
    if (result) { this.fail(result); return; }
    this.trail.push(b.x, b.y);
    if (this.trail.length > 24) this.trail.splice(0, 2);
    this.fallT += dt;
    if (this.fallT > 20) {
      this.fail('stuck');
    } else if (Math.hypot(b.vx, b.vy) < 14) {
      this.still += dt;
      if (this.still > 1.6) this.fail('stuck');
    } else {
      this.still = 0;
    }
  }

  handleEvents(ev) {
    const { sfx, haptic } = this.env;
    if (ev.imp > 90) {
      sfx.wall(ev.imp);
      if (ev.imp > 400) haptic('light');
      this.fx.burst(ev.ix, ev.iy, { count: Math.min(8, 2 + ((ev.imp / 150) | 0)), color: '#bff8ff', speed: 110, life: 0.3, size: 3, gravity: 0 });
    }
    if (ev.bumps.length) {
      sfx.bumper();
      haptic('medium');
      this.shake.add(3);
      for (const p of ev.bumps) this.fx.burst(p.x, p.y, { count: 14, colors: ['#ff9cc8', '#ffffff', '#ff5fa2'], speed: 230, life: 0.5, size: 4, gravity: 0 });
    }
  }

  /* ---------- drawing the scene ---------- */
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const Lc = this.layer;
    Lc.width = Math.max(1, Math.round(w * dpr));
    Lc.height = Math.max(1, Math.round(h * dpr));
    const g = Lc.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#060a16';
    g.fillRect(0, 0, w, h);
    g.translate(ox, oy);
    g.scale(s, s);
    const L = this.L;

    // blueprint paper
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#13204a');
    bg.addColorStop(1, '#0a1130');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.lineWidth = 1;
    for (let x = 0; x <= W; x += 20) {
      g.strokeStyle = x % 100 === 0 ? 'rgba(140,180,255,0.12)' : 'rgba(140,180,255,0.05)';
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 0; y <= H; y += 20) {
      g.strokeStyle = y % 100 === 0 ? 'rgba(140,180,255,0.12)' : 'rgba(140,180,255,0.05)';
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    // blueprint details: a lamp glow, faint drafting marks and ruler ticks along the edges
    const lamp = g.createRadialGradient(W * 0.5, H * 0.18, 10, W * 0.5, H * 0.18, H * 0.75);
    lamp.addColorStop(0, 'rgba(120,170,255,0.14)');
    lamp.addColorStop(1, 'rgba(120,170,255,0)');
    g.fillStyle = lamp;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(160,200,255,0.07)';
    g.lineWidth = 1.2;
    for (const [cx, cy, r] of [[W - 46, 120, 34], [52, H - 170, 44]]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r * 0.55, 0, TAU);
      g.stroke();
      g.beginPath();
      g.moveTo(cx - r - 8, cy);
      g.lineTo(cx + r + 8, cy);
      g.moveTo(cx, cy - r - 8);
      g.lineTo(cx, cy + r + 8);
      g.stroke();
    }
    g.strokeStyle = 'rgba(160,200,255,0.22)';
    g.lineWidth = 1;
    for (let y = 0; y <= H; y += 10) {
      const len = y % 100 === 0 ? 9 : y % 50 === 0 ? 6 : 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(len, y);
      g.moveTo(W, y);
      g.lineTo(W - len, y);
      g.stroke();
    }
    const vig = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72);
    vig.addColorStop(0, 'rgba(4,8,24,0)');
    vig.addColorStop(1, 'rgba(4,8,24,0.45)');
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
    // open bottom: fade to dark
    const fade = g.createLinearGradient(0, H - 70, 0, H);
    fade.addColorStop(0, 'rgba(6,10,22,0)');
    fade.addColorStop(1, 'rgba(6,10,22,0.85)');
    g.fillStyle = fade;
    g.fillRect(0, H - 70, W, 70);
    // side walls
    g.fillStyle = '#c9c0f5';
    g.fillRect(-4, 0, 4, H);
    g.fillRect(W, 0, 4, H);

    // no-ink zones
    for (const z of L.noInk) {
      g.save();
      g.beginPath();
      roundRectPath(g, z.x, z.y, z.w, z.h, 10);
      g.fillStyle = 'rgba(255,77,109,0.08)';
      g.fill();
      g.clip();
      g.strokeStyle = 'rgba(255,77,109,0.2)';
      g.lineWidth = 3;
      for (let k = -z.h; k < z.w; k += 14) {
        g.beginPath();
        g.moveTo(z.x + k, z.y + z.h);
        g.lineTo(z.x + k + z.h, z.y);
        g.stroke();
      }
      g.restore();
      g.setLineDash([6, 5]);
      g.lineWidth = 1.5;
      g.strokeStyle = 'rgba(255,120,145,0.6)';
      g.beginPath();
      roundRectPath(g, z.x, z.y, z.w, z.h, 10);
      g.stroke();
      g.setLineDash([]);
      g.font = `900 10px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,150,170,0.85)';
      g.fillText('NO INK', z.x + z.w / 2, z.y + 12);
    }

    // spikes
    for (const r of L.spikes) {
      g.fillStyle = '#3b0f22';
      g.fillRect(r.x, r.y + r.h * 0.45, r.w, r.h * 0.55);
      const n = Math.max(1, Math.round(r.w / 12));
      const sw = r.w / n;
      for (let i = 0; i < n; i++) {
        const x = r.x + i * sw;
        g.fillStyle = '#ff4d6d';
        g.beginPath();
        g.moveTo(x, r.y + r.h);
        g.lineTo(x + sw / 2, r.y);
        g.lineTo(x + sw, r.y + r.h);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath();
        g.moveTo(x + sw / 2, r.y);
        g.lineTo(x + sw * 0.62, r.y + r.h * 0.6);
        g.lineTo(x + sw / 2, r.y + r.h * 0.6);
        g.closePath();
        g.fill();
      }
    }

    // blocks & walls
    for (const r of L.blocks) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      roundRectPath(g, r.x, r.y + 4, r.w, r.h, 5);
      g.fill();
      const bg2 = g.createLinearGradient(0, r.y, 0, r.y + r.h);
      bg2.addColorStop(0, '#e3dcff');
      bg2.addColorStop(1, '#a99ee0');
      g.fillStyle = bg2;
      g.beginPath();
      roundRectPath(g, r.x, r.y, r.w, r.h, 5);
      g.fill();
    }
    g.lineCap = 'round';
    for (const [x1, y1, x2, y2] of LEVELS[this.idx].walls || []) {
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = WALL_HALF * 2;
      g.beginPath();
      g.moveTo(x1, y1 + 4);
      g.lineTo(x2, y2 + 4);
      g.stroke();
      g.strokeStyle = '#d9d1ff';
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x1, y1 - 2);
      g.lineTo(x2, y2 - 2);
      g.stroke();
    }

    // cup
    const [cx, cy] = L.cup;
    const l = cx - CUP_W / 2;
    const rr = cx + CUP_W / 2;
    const top = cy - CUP_D;
    const glow = g.createRadialGradient(cx, cy - CUP_D / 2, 4, cx, cy - CUP_D / 2, CUP_W);
    glow.addColorStop(0, 'rgba(255,209,102,0.35)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    g.fillStyle = glow;
    g.fillRect(cx - CUP_W, cy - CUP_D - CUP_W / 2, CUP_W * 2, CUP_W * 1.6);
    g.fillStyle = 'rgba(255,209,102,0.16)';
    g.fillRect(l, top, CUP_W, CUP_D);
    g.lineJoin = 'round';
    g.lineWidth = CUP_HALF * 2;
    g.strokeStyle = '#ffd166';
    g.beginPath();
    g.moveTo(l, top);
    g.lineTo(l, cy);
    g.lineTo(rr, cy);
    g.lineTo(rr, top);
    g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = '#fff3c9';
    g.beginPath();
    g.moveTo(l - 1.5, top);
    g.lineTo(l - 1.5, cy - 2);
    g.stroke();

    // dropper
    const [dx, dy] = L.drop;
    g.strokeStyle = '#c9c0f5';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(dx - 20, dy - 30);
    g.lineTo(dx - 11, dy - 9);
    g.moveTo(dx + 20, dy - 30);
    g.lineTo(dx + 11, dy - 9);
    g.stroke();
    g.fillStyle = '#c9c0f5';
    g.beginPath();
    roundRectPath(g, dx - 26, dy - 38, 52, 9, 4);
    g.fill();
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    const L = this.L;
    const sx = this.shake.x;
    const sy = this.shake.y;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#060a16';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(this.layer, sx, sy, w, h);
    ctx.translate(ox + sx, oy + sy);
    ctx.scale(s, s);

    // twinkle over the cup
    const [cx, cy] = L.cup;
    for (let i = 0; i < 3; i++) {
      const ph = this.t * 1.6 + i * 2.1;
      const a = (Math.sin(ph) + 1) / 2;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = '#fff3c9';
      const px = cx - 22 + i * 22;
      const py = cy - CUP_D - 8 - ((ph * 7) % 14);
      ctx.beginPath();
      ctx.arc(px, py, 1.6 + a, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // bumpers
    for (const p of L.bumpers) {
      const f = p.flash;
      const r = p.r * (1 + f * 0.2);
      if (f > 0) {
        ctx.globalAlpha = 0.4 * f;
        ctx.fillStyle = '#ff7ab6';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 10 * f, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      const bg = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, 1, p.x, p.y, r);
      bg.addColorStop(0, f > 0.3 ? '#ffffff' : '#ffd2e6');
      bg.addColorStop(0.55, '#ff5fa2');
      bg.addColorStop(1, '#b8285f');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // ink
    const nearlyOut = this.inkLeft() / L.ink < 0.15;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pass = (style, width) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      for (const st of this.strokes) {
        const p = st.pts;
        ctx.beginPath();
        ctx.moveTo(p[0].x, p[0].y);
        if (p.length === 1) ctx.lineTo(p[0].x + 0.01, p[0].y);
        for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
        ctx.stroke();
      }
    };
    pass('rgba(76,240,224,0.16)', INK_HALF * 2 + 9);
    pass(nearlyOut ? '#ffb3c1' : '#4cf0e0', INK_HALF * 2);
    pass('rgba(255,255,255,0.75)', 1.4);

    // pen tip
    if (this.drag && this.pen) {
      ctx.strokeStyle = this.cur ? 'rgba(76,240,224,0.8)' : 'rgba(255,120,145,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.pen.x, this.pen.y, 9, 0, TAU);
      ctx.stroke();
    }

    // first-level hint
    if (this.idx === 0 && !this.strokes.length && this.state === 'drawing') {
      ctx.font = `800 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.25 * Math.sin(this.t * 3)})`;
      ctx.fillText('Draw a ramp from the marble', W / 2, 300);
      ctx.fillText('to the cup, then tap Drop', W / 2, 320);
      ctx.setLineDash([2, 9]);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(60, 150);
      ctx.quadraticCurveTo(110, 430, 250, 470);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    this.drawBall(ctx);
    this.fx.draw(ctx);
  }

  drawBall(ctx) {
    const b = this.ball;
    let alpha = 1;
    if (this.state === 'failed') {
      if (this.failReason === 'spiked' || this.failReason === 'lost') return;
      alpha = Math.max(0, 1 - this.anim / 0.6);
    } else if (this.state === 'won') {
      alpha = Math.max(0, 1 - this.anim / 0.5);
    }
    const tr = this.trail;
    for (let i = 0; i < tr.length; i += 2) {
      const k = i / tr.length;
      ctx.globalAlpha = k * 0.3 * alpha;
      ctx.fillStyle = '#bff8ff';
      ctx.beginPath();
      ctx.arc(tr[i], tr[i + 1], R * (0.35 + 0.5 * k), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(b.x - R * 0.35, b.y - R * 0.4, 0.5, b.x, b.y, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#e3f6ff');
    g.addColorStop(1, '#7fb7d8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.fill();
    // a swirl that shows the marble rolling
    ctx.save();
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.clip();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.strokeStyle = '#ff5fa2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.55, -0.6, 1.6);
    ctx.stroke();
    ctx.strokeStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.55, 2.5, 4.4);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(b.x - R * 0.38, b.y - R * 0.4, R * 0.24, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
