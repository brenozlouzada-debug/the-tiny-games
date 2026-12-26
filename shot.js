// shot.js — Trick Shot
// Aim the cannon, turn and slide the bounce pads, then fire the ball into the golden cup.
// The dotted preview shows the path up to the first thing the ball touches. One shot = 3 stars.
import { TAU, clamp, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const R = 8;                // ball radius
const G = 900;
const SUB = 1 / 240;        // fixed physics step, so the preview and the real shot match exactly
const MAX_V = 1800;
const PAD_HALF = 5;
const WALL_HALF = 5;
const CUP_HALF = 4;
const CUP_W = 70;
const CUP_D = 44;
const PAD_E = 1;            // bounce pads keep all of the ball's speed
const WALL_E = 0.5;
const WALL_FR = 0.85;
const CUP_E = 0.35;
const BARREL = 40;
const TILT_STEP = 5;        // degrees per notch when turning a pad
const SLIDE_STEP = 8;       // pixels per notch when sliding a pad
const MAX_FLIGHT = 12;
const STILL_SPEED = 25;
const STILL_TIME = 0.7;
const RAD = Math.PI / 180;

// 360 × 640 portrait world. Left, right and top are walls; the bottom is open.
// cannon: [x, y, start angle, min, max] in degrees (0 = right, -90 = up)
// pads: tilt (turns around x,y) · slide (moves along rail at a fixed angle) · fixed
const LEVELS = [
  {
    name: 'Point & Shoot', speed: 720, cannon: [46, 566, -20, -80, -5], cup: [304, 430],
    blocks: [[0, 580, 96, 60], [248, 430, 112, 210]],
  },
  {
    name: 'Tilt It', speed: 920, cannon: [46, 566, -55, -88, -30], cup: [60, 250],
    blocks: [[0, 580, 96, 60], [0, 250, 120, 16]],
    pads: [{ kind: 'tilt', x: 250, y: 150, len: 90, a: 135 }],
  },
  {
    name: 'Corner Pocket', speed: 900, cannon: [46, 566, -70, -88, -20], cup: [300, 610],
    blocks: [[0, 580, 96, 60], [96, 420, 16, 220], [186, 420, 174, 16], [230, 610, 130, 30]], spikes: [[112, 622, 118, 18]],
    pads: [{ kind: 'tilt', x: 160, y: 520, len: 70, a: 135 }],
  },
  {
    name: 'Slide It', speed: 600, cannon: [40, 120, 10, -10, 70], cup: [290, 320],
    blocks: [[0, 134, 40, 16], [170, 0, 24, 400], [280, 320, 20, 320]], spikes: [[0, 622, 360, 18]],
    pads: [{ kind: 'slide', rail: [60, 560, 320, 560], t: 0, len: 84, a: 10 }],
  },
  {
    name: 'The Gap', speed: 700, cannon: [46, 150, -20, -60, -10], cup: [290, 600],
    blocks: [[0, 164, 96, 16], [0, 320, 150, 20], [210, 320, 150, 20], [220, 600, 140, 40]],
    pads: [{ kind: 'tilt', x: 290, y: 220, len: 80, a: 45 }, { kind: 'tilt', x: 180, y: 470, len: 80, a: 135 }],
  },
  {
    name: 'Spike Pit', speed: 700, cannon: [40, 300, 40, 30, 60], cup: [265, 420],
    blocks: [[0, 314, 40, 16], [250, 420, 30, 220]], spikes: [[0, 622, 360, 18]],
    pads: [{ kind: 'slide', rail: [330, 140, 330, 520], t: 0, len: 80, a: 70 }, { kind: 'tilt', x: 130, y: 520, len: 80, a: 0 }],
  },
  {
    name: 'Ricochet', speed: 940, cannon: [314, 566, -150, -172, -125], cup: [90, 330],
    blocks: [[264, 580, 96, 60], [0, 330, 150, 16]], spikes: [[0, 622, 264, 18]],
    pads: [{ kind: 'fixed', x: 120, y: 560, len: 80, a: 60 }, { kind: 'tilt', x: 210, y: 220, len: 90, a: 90 }],
  },
  {
    name: 'Zig-Zag', speed: 1040, cannon: [314, 566, -150, -175, -130], cup: [250, 250],
    blocks: [[264, 580, 96, 60], [120, 250, 240, 18]], spikes: [[0, 622, 264, 18]],
    pads: [{ kind: 'slide', rail: [60, 330, 60, 560], t: 0, len: 80, a: 35 }, { kind: 'tilt', x: 100, y: 100, len: 80, a: 45 }],
  },
  {
    name: 'Up and Over', speed: 940, cannon: [46, 566, -40, -85, -5], cup: [50, 310],
    blocks: [[0, 580, 96, 60], [0, 310, 110, 16], [0, 380, 130, 18]],
    pads: [{ kind: 'tilt', x: 310, y: 480, len: 90, a: 90 }, { kind: 'tilt', x: 260, y: 150, len: 80, a: 0 }],
  },
  {
    name: 'Grand Trick', speed: 940, cannon: [46, 566, -35, -60, -15], cup: [180, 330],
    blocks: [[0, 580, 96, 60], [140, 330, 80, 16], [130, 190, 100, 14]], spikes: [[96, 622, 264, 18], [344, 130, 16, 330]],
    pads: [{ kind: 'tilt', x: 300, y: 470, len: 80, a: 30 }, { kind: 'slide', rail: [320, 120, 320, 400], t: 0.5, len: 70, a: 45 }],
  },
];

const ICONS = {
  levels: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="currentColor"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/></g></svg>',
  ccw: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6.5 9.5A7 7 0 1 1 5 14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M3.5 5.5l3 4 4-2.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cw: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M17.5 9.5A7 7 0 1 0 19 14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M20.5 5.5l-3 4-4-2.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
};

/* ---------- geometry & physics ---------- */
const wrapNear = (a, center) => {
  while (a < center - 180) a += 360;
  while (a >= center + 180) a -= 360;
  return a;
};
const norm180 = (a) => ((a % 180) + 180) % 180;
const inRect = (x, y, r, pad = 0) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L2 = dx * dx + dy * dy || 1e-9;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function placePad(p) {
  if (p.kind === 'slide') {
    const [x1, y1, x2, y2] = p.rail;
    p.cx = x1 + (x2 - x1) * p.t;
    p.cy = y1 + (y2 - y1) * p.t;
  } else {
    p.cx = p.x;
    p.cy = p.y;
  }
  const c = (Math.cos(p.a * RAD) * p.len) / 2;
  const s = (Math.sin(p.a * RAD) * p.len) / 2;
  p.x1 = p.cx - c;
  p.y1 = p.cy - s;
  p.x2 = p.cx + c;
  p.y2 = p.cy + s;
}

function buildLevel(def) {
  const rect = ([x, y, w, h]) => ({ x, y, w, h });
  const [cx, cy] = def.cup;
  const l = cx - CUP_W / 2;
  const r = cx + CUP_W / 2;
  const top = cy - CUP_D;
  const segs = (def.walls || []).map(([x1, y1, x2, y2]) => [x1, y1, x2, y2, WALL_HALF, WALL_E]);
  segs.push([l, top, l, cy, CUP_HALF, CUP_E], [l, cy, r, cy, CUP_HALF, CUP_E], [r, cy, r, top, CUP_HALF, CUP_E]);
  const pads = (def.pads || []).map((p) => {
    const q = { ...p, flash: 0, a0: p.a, t0: p.t };
    if (q.kind === 'slide') q.railLen = Math.hypot(q.rail[2] - q.rail[0], q.rail[3] - q.rail[1]);
    placePad(q);
    return q;
  });
  const [gx, gy, ga, gmin, gmax] = def.cannon;
  return {
    ...def,
    segs,
    pads,
    blocks: (def.blocks || []).map(rect),
    spikes: (def.spikes || []).map(rect),
    gun: { x: gx, y: gy, a: ga, a0: ga, min: gmin, max: gmax },
    cupBox: { l: l + CUP_HALF, r: r - CUP_HALF, top: top + R * 0.6, bottom: cy },
  };
}

// Reflect the ball off a surface with normal (nx, ny). Returns the impact speed.
function bounce(b, nx, ny, e, fr, h) {
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  const hard = -vn > 45;
  const tx = -ny;
  const ty = nx;
  const vt = (b.vx * tx + b.vy * ty) * (hard ? fr : 1 - 1.5 * h);
  const out = -vn * (hard ? e : Math.min(e, 0.2));
  b.vx = nx * out + tx * vt;
  b.vy = ny * out + ty * vt;
  return -vn;
}

function collideSeg(b, x1, y1, x2, y2, rad, e, fr, h) {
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
  if (d2 < 1e-8) {
    const len = Math.sqrt(L2);
    nx = -dy / len;
    ny = dx / len;
  } else {
    const d = Math.sqrt(d2);
    nx /= d;
    ny /= d;
  }
  b.x = cx + nx * rad;
  b.y = cy + ny * rad;
  return bounce(b, nx, ny, e, fr, h);
}

function collideRect(b, r, e, fr, h) {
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
  return bounce(b, nx, ny, e, fr, h);
}

function touch(ev, b, imp) {
  if (imp < 0) return;
  ev.touch++;
  if (imp > ev.imp) {
    ev.imp = imp;
    ev.ix = b.x;
    ev.iy = b.y;
  }
}

// The ball leaves the muzzle at the level's speed.
function launch(L) {
  const g = L.gun;
  const c = Math.cos(g.a * RAD);
  const s = Math.sin(g.a * RAD);
  return { x: g.x + c * BARREL, y: g.y + s * BARREL, vx: c * L.speed, vy: s * L.speed };
}

// One fixed physics step. Returns 'cup' | 'popped' | 'lost' | null.
function stepBall(b, h, L, ev) {
  b.vy += G * h;
  b.x += b.vx * h;
  b.y += b.vy * h;
  if (b.x < R) { b.x = R; touch(ev, b, bounce(b, 1, 0, WALL_E, WALL_FR, h)); }
  else if (b.x > W - R) { b.x = W - R; touch(ev, b, bounce(b, -1, 0, WALL_E, WALL_FR, h)); }
  if (b.y < R) { b.y = R; touch(ev, b, bounce(b, 0, 1, WALL_E, WALL_FR, h)); }
  for (const s of L.segs) touch(ev, b, collideSeg(b, s[0], s[1], s[2], s[3], R + s[4], s[5], WALL_FR, h));
  for (const r of L.blocks) touch(ev, b, collideRect(b, r, WALL_E, WALL_FR, h));
  for (const p of L.pads) {
    const imp = collideSeg(b, p.x1, p.y1, p.x2, p.y2, R + PAD_HALF, PAD_E, 1, h);
    if (imp >= 0) {
      ev.touch++;
      if (imp > 60 && ev.pads && !ev.pads.includes(p)) ev.pads.push(p);
    }
  }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_V) {
    b.vx *= MAX_V / sp;
    b.vy *= MAX_V / sp;
  }
  for (const s of L.spikes) if (inRect(b.x, b.y, s, R - 2)) return 'popped';
  const c = L.cupBox;
  if (b.x > c.l && b.x < c.r && b.y > c.top && b.y < c.bottom) return 'cup';
  if (b.y > H + 30) return 'lost';
  return null;
}

// Plays a whole shot without drawing it (used by the level checks).
function simulateShot(L) {
  const b = launch(L);
  const ev = { touch: 0, imp: 0, ix: 0, iy: 0, pads: null };
  let still = 0;
  for (let t = 0; t < MAX_FLIGHT; t += SUB) {
    const r = stepBall(b, SUB, L, ev);
    if (r) return r;
    if (Math.hypot(b.vx, b.vy) < STILL_SPEED) {
      still += SUB;
      if (still > STILL_TIME) return 'stuck';
    } else {
      still = 0;
    }
  }
  return 'timeout';
}

// exported for automated level checks
export { LEVELS, buildLevel, placePad, simulateShot, stepBall, launch, TILT_STEP, SLIDE_STEP };

/* ---------- the game ---------- */
export default class ShotGame {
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
    this.acc = 0;
    this.recoil = 0;
    this.drag = null;
    this.ball = null;
    this.ghost = null;
    this.pv = null;
    this.repeat = null;
    this.progress = env.store.get('shot.progress', []);
    this.idx = this.firstOpen();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['level', 'Level', `1/${LEVELS.length}`], ['shots', 'Shots', '0'], ['stars', 'Stars', '0']]);
    this.buildControls();
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointermove', (e) => this.move(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', (e) => this.up(e));
    this.on(window, 'keydown', (e) => this.key(e));
    this.loadLevel(this.idx, true);
    this.resize();
    this.state = 'intro';
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    this.stopRepeat();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.stopRepeat();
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
    store.set('shot.progress', this.progress);
    store.set('best.shot', {
      stars: this.totalStars(),
      levels: this.progress.filter((s) => s > 0).length,
      total: LEVELS.length,
    });
  }

  /* ---------- flow ---------- */
  loadLevel(i, quiet = false) {
    this.idx = i;
    this.L = buildLevel(LEVELS[i]);
    this.shots = 0;
    this.ghost = null;
    this.ball = null;
    this.drag = null;
    this.fx.clear();
    this.state = 'aim';
    this.pvDirty = true;
    if (this.view.w > 1) this.renderStatic();
    this.syncHud();
    this.syncButtons();
    if (!quiet) this.env.toast(`Level ${i + 1} · ${this.L.name}`);
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('level', `${this.idx + 1}/${LEVELS.length}`);
    hud.update('shots', this.shots, true);
    hud.update('stars', this.totalStars());
  }

  showIntro() {
    const next = this.firstOpen();
    this.env.overlay.show({
      kicker: `${LEVELS.length} levels · ${this.totalStars()}/${LEVELS.length * 3} stars`,
      title: 'Trick Shot',
      steps: [
        '<b>Drag</b> anywhere to aim the cannon. Fine-tune with the <b>turn buttons</b>.',
        '<b>Turn</b> the pads that have a ring and <b>slide</b> the ones on a rail. The dots show the path to the first bounce.',
        'Tap <b>Fire</b> to land the ball in the <b>golden cup</b>. Do it in one shot for 3 stars.',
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

  // Skip the end of a missed shot's fade when the player is ready to go again.
  toAim() {
    if (this.state !== 'missed') return;
    this.state = 'aim';
    this.ball = null;
    this.syncButtons();
  }

  fire() {
    this.toAim();
    if (this.state !== 'aim') return;
    const { sfx, haptic } = this.env;
    this.shots++;
    this.ball = launch(this.L);
    this.trail = [];
    this.path = [this.ball.x, this.ball.y];
    this.flightT = 0;
    this.still = 0;
    this.acc = 0;
    this.drag = null;
    this.bounces = 0;
    this.state = 'flying';
    this.recoil = 1;
    const g = this.L.gun;
    const a = g.a * RAD;
    const mx = g.x + Math.cos(a) * BARREL;
    const my = g.y + Math.sin(a) * BARREL;
    this.fx.burst(mx, my, { count: 16, colors: ['#fff3c9', '#ffd166', '#ff8a5c'], speed: 300, angle: a, spread: 0.8, life: 0.28, size: 5, gravity: 0 });
    this.fx.burst(mx, my, { count: 9, color: '#c9bfe6', speed: 70, angle: a, spread: 1.6, life: 0.8, size: 11, gravity: -50, drag: 3 });
    this.shake.add(3);
    sfx.cannon();
    haptic('heavy');
    this.syncHud();
    this.syncButtons();
  }

  miss(reason) {
    const { sfx, haptic, toast } = this.env;
    const b = this.ball;
    this.state = 'missed';
    this.anim = 0;
    this.missReason = reason;
    this.ghost = this.path;
    this.syncButtons();
    if (reason === 'popped') {
      sfx.spiked();
      haptic('error');
      this.shake.add(7);
      this.fx.burst(b.x, b.y, { count: 24, colors: ['#ff4d6d', '#ffffff', '#ffb36b'], speed: 260, life: 0.55, size: 4, gravity: 300, shape: 'square' });
      toast('Popped on the spikes!');
    } else if (reason === 'lost') {
      sfx.fall();
      haptic('medium');
      toast('Missed! Adjust and try again');
    } else if (reason === 'stopped') {
      sfx.back();
      haptic('light');
    } else {
      sfx.slip();
      haptic('light');
      toast(reason === 'timeout' ? 'Too many bounces!' : 'Missed! Adjust and try again');
    }
  }

  win() {
    const { sfx, haptic } = this.env;
    this.state = 'won';
    this.anim = 0;
    this.shown = false;
    this.lastStars = this.shots === 1 ? 3 : this.shots <= 3 ? 2 : 1;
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
    this.fx.burst(cx, cy - CUP_D, { count: 50, colors: ['#ffd166', '#ff8a5c', '#ff5fa2', '#ffffff', '#4cf0e0'], speed: 320, angle: -Math.PI / 2, spread: Math.PI * 1.2, life: 1.1, size: 6, gravity: 380, shape: 'square', drag: 1.5 });
  }

  showWin() {
    const { overlay, sfx } = this.env;
    const s = this.lastStars;
    const last = this.idx === LEVELS.length - 1;
    if (s === 3) sfx.win();
    const stars = [1, 2, 3].map((n) => `<span class="${n <= s ? 'on' : ''}">★</span>`).join('');
    const tip = s < 3 ? `<p class="ov-text">${s === 2 ? 'Sink it with your first shot for 3 stars.' : 'Sink it within 3 shots for 2 stars.'}</p>` : '';
    overlay.show({
      kicker: `Level ${this.idx + 1} · ${this.L.name}`,
      title: s === 3 ? 'Trick shot!' : s === 2 ? 'Nice shot!' : 'Got it!',
      badge: this.newBest && s === 3 ? 'First try' : '',
      html: `<div class="ink-stars">${stars}</div>${tip}`,
      stats: [['Shots', this.shots], ['Total stars', `${this.totalStars()} / ${LEVELS.length * 3}`]],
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
        <button class="ctrl-btn" data-act="ccw" aria-label="Turn the cannon left">${ICONS.ccw}</button>
        <button class="ctrl-btn" data-act="cw" aria-label="Turn the cannon right">${ICONS.cw}</button>
        <button class="go-btn" data-act="go">Fire</button>
      </div>`;
    this.btn = {};
    for (const b of c.querySelectorAll('[data-act]')) this.btn[b.dataset.act] = b;
    this.on(this.btn.levels, 'click', () => {
      if (this.state === 'intro' || this.state === 'won') return;
      this.env.sfx.ui();
      if (this.state === 'flying') this.ghost = this.path;
      this.state = 'aim';
      this.ball = null;
      this.syncButtons();
      this.showLevels();
    });
    this.on(this.btn.go, 'click', () => {
      if (this.state === 'flying') this.miss('stopped');
      else this.fire();
    });
    // turn buttons repeat while held
    for (const [act, dir] of [['ccw', -1], ['cw', 1]]) {
      const b = this.btn[act];
      this.on(b, 'pointerdown', (e) => {
        e.preventDefault();
        this.stopRepeat();
        this.nudge(dir);
        const id = setTimeout(() => {
          this.repeat = setInterval(() => this.nudge(dir), 70);
        }, 340);
        this.repeat = id;
      });
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.on(b, type, () => this.stopRepeat());
    }
    this.syncButtons();
  }

  stopRepeat() {
    if (this.repeat) {
      clearTimeout(this.repeat);
      clearInterval(this.repeat);
    }
    this.repeat = null;
  }

  syncButtons() {
    const b = this.btn;
    if (!b) return;
    const flying = this.state === 'flying';
    b.go.textContent = flying ? 'Stop' : 'Fire';
    b.go.classList.toggle('reset', flying);
    b.ccw.disabled = flying;
    b.cw.disabled = flying;
  }

  key(e) {
    if (this.env.overlay.open || this.state === 'intro') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { this.nudge(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { this.nudge(1); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      if (this.state === 'aim') this.fire();
    }
  }

  nudge(dir) {
    this.toAim();
    if (this.state !== 'aim') return;
    this.setAim(this.L.gun.a + dir);
  }

  setAim(a) {
    const g = this.L.gun;
    a = clamp(Math.round(a), g.min, g.max);
    if (a === g.a) return;
    g.a = a;
    this.adjusted();
  }

  adjusted() {
    this.pvDirty = true;
    this.env.sfx.tick(false);
    this.env.haptic('tick');
  }

  /* ---------- touch ---------- */
  toWorld(e) {
    const r = this.rect;
    const { s, ox, oy } = this.view;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  }

  pickPad(p) {
    let best = null;
    let bd = 26;
    for (const pad of this.L.pads) {
      if (pad.kind === 'fixed') continue;
      let d = segDist(p.x, p.y, pad.x1, pad.y1, pad.x2, pad.y2);
      if (pad.kind === 'tilt') {
        const r = Math.hypot(p.x - pad.cx, p.y - pad.cy);
        d = Math.min(d, Math.abs(r - (pad.len / 2 + 7)));
      }
      if (d < bd) {
        bd = d;
        best = pad;
      }
    }
    return best;
  }

  down(e) {
    this.toAim();
    if (this.drag || this.state !== 'aim') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.rect = this.env.stage.getBoundingClientRect();
    try { this.env.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const p = this.toWorld(e);
    const pad = this.pickPad(p);
    if (pad) {
      this.drag = { id: e.pointerId, pad, grab: p, a0: pad.a, t0: pad.t, ga: null };
      if (pad.kind === 'tilt' && Math.hypot(p.x - pad.cx, p.y - pad.cy) > 14) {
        this.drag.ga = Math.atan2(p.y - pad.cy, p.x - pad.cx) / RAD;
      }
      this.env.haptic('light');
    } else {
      this.drag = { id: e.pointerId, aim: true };
      this.aimAt(p);
    }
  }

  aimAt(p) {
    const g = this.L.gun;
    if (Math.hypot(p.x - g.x, p.y - g.y) < 24) return;
    const a = wrapNear(Math.atan2(p.y - g.y, p.x - g.x) / RAD, (g.min + g.max) / 2);
    this.setAim(a);
  }

  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.up(e);
      return;
    }
    const p = this.toWorld(e);
    if (d.aim) {
      this.aimAt(p);
      return;
    }
    const pad = d.pad;
    if (pad.kind === 'tilt') {
      const r = Math.hypot(p.x - pad.cx, p.y - pad.cy);
      const fa = Math.atan2(p.y - pad.cy, p.x - pad.cx) / RAD;
      if (d.ga === null) {
        if (r < 16) return;
        d.ga = fa;
        d.a0 = pad.a;
      }
      let delta = fa - d.ga;
      delta = wrapNear(delta, 0);
      const a = norm180(Math.round((d.a0 + delta) / TILT_STEP) * TILT_STEP);
      if (a !== pad.a) {
        pad.a = a;
        placePad(pad);
        this.adjusted();
      }
    } else {
      const [x1, y1, x2, y2] = pad.rail;
      const ux = (x2 - x1) / pad.railLen;
      const uy = (y2 - y1) / pad.railLen;
      const along = (p.x - d.grab.x) * ux + (p.y - d.grab.y) * uy;
      const step = SLIDE_STEP / pad.railLen;
      const t = clamp(Math.round((d.t0 + along / pad.railLen) / step) * step, 0, 1);
      if (Math.abs(t - pad.t) > 1e-6) {
        pad.t = t;
        placePad(pad);
        this.adjusted();
      }
    }
  }

  up(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    if (this.state === 'flying') {
      this.simulate(dt);
    } else if (this.state === 'missed') {
      this.anim += dt;
      if (this.anim > 0.75) this.toAim();
    } else if (this.state === 'won') {
      this.anim += dt;
      if (this.anim > 1.0 && !this.shown) {
        this.shown = true;
        this.showWin();
      }
    }
    if (this.state === 'aim' && this.pvDirty) this.computePreview();
    for (const p of this.L.pads) p.flash = Math.max(0, p.flash - dt * 5);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  simulate(dt) {
    const b = this.ball;
    const ev = { touch: 0, imp: 0, ix: 0, iy: 0, pads: [] };
    this.acc += dt;
    let result = null;
    while (this.acc >= SUB && !result) {
      this.acc -= SUB;
      result = stepBall(b, SUB, this.L, ev);
      this.flightT += SUB;
      if (Math.hypot(b.vx, b.vy) < STILL_SPEED) this.still += SUB;
      else this.still = 0;
    }
    this.handleEvents(ev);
    this.trail.push(b.x, b.y);
    if (this.trail.length > 28) this.trail.splice(0, 2);
    const last = this.path.length;
    if (Math.hypot(b.x - this.path[last - 2], b.y - this.path[last - 1]) > 6) this.path.push(b.x, b.y);
    if (result === 'cup') this.win();
    else if (result) this.miss(result);
    else if (this.still > STILL_TIME) this.miss('stuck');
    else if (this.flightT > MAX_FLIGHT) this.miss('timeout');
  }

  handleEvents(ev) {
    const { sfx, haptic } = this.env;
    if (ev.imp > 90) {
      sfx.wall(ev.imp);
      if (ev.imp > 400) haptic('light');
      this.fx.burst(ev.ix, ev.iy, { count: Math.min(8, 2 + ((ev.imp / 150) | 0)), color: '#ffe0c2', speed: 110, life: 0.3, size: 3, gravity: 0 });
    }
    for (const p of ev.pads) {
      p.flash = 1;
      sfx.boing(this.bounces++);
      haptic('medium');
      this.fx.burst(this.ball.x, this.ball.y, { count: 12, colors: ['#ffb36b', '#ffffff', '#ff7a59'], speed: 200, life: 0.4, size: 4, gravity: 0 });
    }
  }

  // Trace the shot until it first touches something.
  computePreview() {
    this.pvDirty = false;
    const b = launch(this.L);
    const ev = { touch: 0, imp: 0, ix: 0, iy: 0, pads: null };
    const pts = [];
    let px = b.x;
    let py = b.y;
    let run = 0;
    let end = null;
    for (let i = 0; i < 240 * 1.6; i++) {
      const r = stepBall(b, SUB, this.L, ev);
      run += Math.hypot(b.x - px, b.y - py);
      px = b.x;
      py = b.y;
      if (run >= 13) {
        run = 0;
        pts.push(b.x, b.y);
      }
      if (r === 'cup') { end = { x: b.x, y: b.y, cup: true }; break; }
      if (r || ev.touch) { end = { x: b.x, y: b.y }; break; }
    }
    this.pv = { pts, end };
  }

  /* ---------- drawing ---------- */
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const Lc = this.layer;
    Lc.width = Math.max(1, Math.round(w * dpr));
    Lc.height = Math.max(1, Math.round(h * dpr));
    const g = Lc.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b0616';
    g.fillRect(0, 0, w, h);
    g.translate(ox, oy);
    g.scale(s, s);
    const L = this.L;

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2b1342');
    bg.addColorStop(1, '#120a24');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // a big-top tent behind the course: soft stripes, a spotlight and a string of bulbs along the top
    for (let x = 0, k = 0; x < W; x += 30, k++) {
      if (k % 2) continue;
      g.fillStyle = 'rgba(255,120,170,0.05)';
      g.beginPath();
      g.moveTo(W / 2 + (x - W / 2) * 0.25, -10);
      g.lineTo(x, H);
      g.lineTo(x + 30, H);
      g.lineTo(W / 2 + (x + 30 - W / 2) * 0.25, -10);
      g.closePath();
      g.fill();
    }
    const spot = g.createRadialGradient(W / 2, -40, 10, W / 2, H * 0.4, H * 0.75);
    spot.addColorStop(0, 'rgba(255,220,240,0.18)');
    spot.addColorStop(1, 'rgba(255,220,240,0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,200,230,0.07)';
    for (let y = 12; y < H; y += 24) {
      for (let x = 12; x < W; x += 24) {
        g.beginPath();
        g.arc(x, y, 1.1, 0, TAU);
        g.fill();
      }
    }
    const bulbs = ['#ffd166', '#ff7ab6', '#7ad7ff', '#9cf0a8'];
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= W; x += 4) {
      const y = 14 + Math.abs(Math.sin((x / W) * Math.PI * 3)) * 12;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    for (let i = 0; i < 18; i++) {
      const x = 10 + i * ((W - 20) / 17);
      const y = 14 + Math.abs(Math.sin((x / W) * Math.PI * 3)) * 12 + 4;
      const c = bulbs[i % bulbs.length];
      const halo = g.createRadialGradient(x, y, 0, x, y, 11);
      halo.addColorStop(0, c + '66');
      halo.addColorStop(1, c + '00');
      g.fillStyle = halo;
      g.fillRect(x - 11, y - 11, 22, 22);
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, 2.8, 0, TAU);
      g.fill();
    }
    const fade = g.createLinearGradient(0, H - 70, 0, H);
    fade.addColorStop(0, 'rgba(11,6,22,0)');
    fade.addColorStop(1, 'rgba(11,6,22,0.85)');
    g.fillStyle = fade;
    g.fillRect(0, H - 70, W, 70);
    g.fillStyle = '#c9c0f5';
    g.fillRect(-4, 0, 4, H);
    g.fillRect(W, 0, 4, H);
    g.fillRect(-4, -4, W + 8, 4);

    // spikes (strips taller than wide sit on a side wall and point inward)
    for (const r of L.spikes) {
      if (r.h > r.w) {
        const left = r.x + r.w / 2 > W / 2;
        const base = left ? r.x + r.w : r.x;
        const tip = left ? r.x : r.x + r.w;
        g.fillStyle = '#3b0f22';
        g.fillRect(left ? r.x + r.w * 0.45 : r.x, r.y, r.w * 0.55, r.h);
        const n = Math.max(1, Math.round(r.h / 12));
        const sh = r.h / n;
        for (let i = 0; i < n; i++) {
          const y = r.y + i * sh;
          g.fillStyle = '#ff4d6d';
          g.beginPath();
          g.moveTo(base, y);
          g.lineTo(tip, y + sh / 2);
          g.lineTo(base, y + sh);
          g.closePath();
          g.fill();
        }
        continue;
      }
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

    // blocks and walls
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
      // panel seams, a lit top edge and a shaded bottom edge
      g.save();
      g.beginPath();
      roundRectPath(g, r.x, r.y, r.w, r.h, 5);
      g.clip();
      g.strokeStyle = 'rgba(80,60,150,0.22)';
      g.lineWidth = 1;
      for (let yy = r.y + 16; yy < r.y + r.h - 4; yy += 16) {
        g.beginPath();
        g.moveTo(r.x, yy);
        g.lineTo(r.x + r.w, yy);
        g.stroke();
      }
      for (let xx = r.x + 24; xx < r.x + r.w - 4; xx += 24) {
        g.beginPath();
        g.moveTo(xx, r.y);
        g.lineTo(xx, r.y + r.h);
        g.stroke();
      }
      g.fillStyle = 'rgba(60,40,130,0.25)';
      g.fillRect(r.x, r.y + r.h - 3, r.w, 3);
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(r.x + 3, r.y + 1.5, r.w - 6, 1.6);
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
    }

    // rails and turn rings for the movable pads
    for (const p of L.pads) {
      if (p.kind === 'slide') {
        const [x1, y1, x2, y2] = p.rail;
        g.strokeStyle = 'rgba(255,190,160,0.22)';
        g.lineWidth = 4;
        g.setLineDash([2, 9]);
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
        g.setLineDash([]);
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(255,190,160,0.4)';
        for (const [x, y] of [[x1, y1], [x2, y2]]) {
          g.beginPath();
          g.arc(x, y, 5, 0, TAU);
          g.stroke();
        }
      } else if (p.kind === 'tilt') {
        g.strokeStyle = 'rgba(255,190,160,0.2)';
        g.lineWidth = 2;
        g.setLineDash([3, 7]);
        g.beginPath();
        g.arc(p.x, p.y, p.len / 2 + 7, 0, TAU);
        g.stroke();
        g.setLineDash([]);
      }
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
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    const L = this.L;
    const sx = this.shake.x;
    const sy = this.shake.y;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0616';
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
      ctx.beginPath();
      ctx.arc(cx - 22 + i * 22, cy - CUP_D - 8 - ((ph * 7) % 14), 1.6 + a, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // last shot
    if (this.ghost && this.ghost.length > 3 && this.state !== 'flying') {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 7]);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(this.ghost[0], this.ghost[1]);
      for (let i = 2; i < this.ghost.length; i += 2) ctx.lineTo(this.ghost[i], this.ghost[i + 1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // aim preview
    if (this.state === 'aim' && this.pv) {
      const p = this.pv.pts;
      const n = p.length / 2;
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.95 - (0.6 * i) / Math.max(1, n);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p[i * 2], p[i * 2 + 1], 2.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const e = this.pv.end;
      if (e) {
        ctx.strokeStyle = e.cup ? '#ffd166' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, R, 0, TAU);
        ctx.stroke();
      }
    }

    this.drawPads(ctx);
    this.drawCannon(ctx);
    if (this.ball) this.drawBall(ctx);
    this.fx.draw(ctx);
    this.drawLabels(ctx);

    if (this.idx === 0 && this.shots === 0 && this.state === 'aim' && !this.drag) {
      ctx.font = `800 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.25 * Math.sin(this.t * 3)})`;
      ctx.fillText('Drag anywhere to aim,', W / 2, 220);
      ctx.fillText('then tap Fire', W / 2, 240);
    }
  }

  drawPads(ctx) {
    const live = this.state === 'aim';
    ctx.lineCap = 'round';
    for (const p of this.L.pads) {
      const movable = p.kind !== 'fixed';
      const held = this.drag && this.drag.pad === p;
      if (movable && live) {
        ctx.strokeStyle = `rgba(255,138,92,${held ? 0.5 : 0.16 + 0.12 * Math.sin(this.t * 4)})`;
        ctx.lineWidth = PAD_HALF * 2 + (held ? 14 : 10);
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      }
      if (p.flash > 0) {
        ctx.strokeStyle = `rgba(255,220,190,${0.5 * p.flash})`;
        ctx.lineWidth = PAD_HALF * 2 + 16 * p.flash;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = PAD_HALF * 2;
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1 + 3);
      ctx.lineTo(p.x2, p.y2 + 3);
      ctx.stroke();
      ctx.strokeStyle = p.flash > 0.4 ? '#ffe3d1' : movable ? '#ff7a59' : '#d9775f';
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(p.x2, p.y2);
      ctx.stroke();
      // highlight stripe on the side facing up
      const nx = -(p.y2 - p.y1) / p.len;
      const ny = (p.x2 - p.x1) / p.len;
      const sgn = ny > 0 ? -1 : 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x1 + (p.x2 - p.x1) * 0.12 + nx * 2 * sgn, p.y1 + (p.y2 - p.y1) * 0.12 + ny * 2 * sgn);
      ctx.lineTo(p.x2 - (p.x2 - p.x1) * 0.12 + nx * 2 * sgn, p.y2 - (p.y2 - p.y1) * 0.12 + ny * 2 * sgn);
      ctx.stroke();
      if (p.kind === 'tilt') {
        ctx.fillStyle = '#2a1238';
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, 6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, 3.4, 0, TAU);
        ctx.fill();
      } else if (p.kind === 'slide') {
        const [x1, y1, x2, y2] = p.rail;
        const ux = (x2 - x1) / p.railLen;
        const uy = (y2 - y1) / p.railLen;
        ctx.fillStyle = '#ffffff';
        for (const dir of [-1, 1]) {
          const bx = p.cx + ux * dir * 9;
          const by = p.cy + uy * dir * 9;
          ctx.beginPath();
          ctx.moveTo(bx + ux * dir * 5, by + uy * dir * 5);
          ctx.lineTo(bx - uy * 4, by + ux * 4);
          ctx.lineTo(bx + uy * 4, by - ux * 4);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#4a2033';
        for (const k of [0.18, 0.82]) {
          ctx.beginPath();
          ctx.arc(p.x1 + (p.x2 - p.x1) * k, p.y1 + (p.y2 - p.y1) * k, 2, 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  drawCannon(ctx) {
    const g = this.L.gun;
    const rec = this.recoil * 7;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.a * RAD);
    const grad = ctx.createLinearGradient(0, -10, 0, 10);
    grad.addColorStop(0, '#9a88c6');
    grad.addColorStop(0.45, '#4d3d72');
    grad.addColorStop(1, '#221a37');
    ctx.fillStyle = grad;
    ctx.beginPath();
    roundRectPath(ctx, -8 - rec, -10, BARREL + 8, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(BARREL - 10 - rec, -11.5, 5, 23);
    ctx.fillRect(13 - rec, -10.5, 4, 21);
    ctx.fillStyle = '#140d24';
    ctx.beginPath();
    ctx.ellipse(BARREL - rec, 0, 3, 7.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // mount
    const mg = ctx.createLinearGradient(0, g.y - 16, 0, g.y + 14);
    mg.addColorStop(0, '#6b5a96');
    mg.addColorStop(1, '#2c2246');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 16, Math.PI, 0);
    ctx.lineTo(g.x + 19, g.y + 14);
    ctx.lineTo(g.x - 19, g.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 4.5, 0, TAU);
    ctx.fill();
  }

  drawBall(ctx) {
    const b = this.ball;
    let alpha = 1;
    if (this.state === 'missed') {
      if (this.missReason === 'popped' || this.missReason === 'lost') return;
      alpha = Math.max(0, 1 - this.anim / 0.5);
    } else if (this.state === 'won') {
      alpha = Math.max(0, 1 - this.anim / 0.5);
    }
    const tr = this.trail || [];
    for (let i = 0; i < tr.length; i += 2) {
      const k = i / tr.length;
      ctx.globalAlpha = k * 0.35 * alpha;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(tr[i], tr[i + 1], R * (0.3 + 0.6 * k), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.25 * alpha;
    ctx.fillStyle = '#ffb36b';
    ctx.beginPath();
    ctx.arc(b.x, b.y, R + 5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = alpha;
    const gr = ctx.createRadialGradient(b.x - R * 0.35, b.y - R * 0.4, 0.5, b.x, b.y, R);
    gr.addColorStop(0, '#fffbe8');
    gr.addColorStop(0.55, '#ffd166');
    gr.addColorStop(1, '#ff7a3d');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawLabels(ctx) {
    const d = this.drag;
    if (!d || this.state !== 'aim') return;
    let text;
    let x;
    let y;
    if (d.aim) {
      const g = this.L.gun;
      const el = Math.round(Math.atan2(-Math.sin(g.a * RAD), Math.abs(Math.cos(g.a * RAD))) / RAD);
      text = `${el}°`;
      x = g.x + (g.x < W / 2 ? 34 : -34);
      y = g.y - 38;
    } else if (d.pad.kind === 'tilt') {
      const a = d.pad.a > 90 ? d.pad.a - 180 : d.pad.a;
      text = `${-a}°`;
      x = d.pad.cx;
      y = d.pad.cy - d.pad.len / 2 - 22;
    } else {
      return;
    }
    x = clamp(x, 26, W - 26);
    y = clamp(y, 16, H - 16);
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width + 16;
    ctx.fillStyle = 'rgba(20,10,36,0.88)';
    ctx.beginPath();
    roundRectPath(ctx, x - tw / 2, y - 12, tw, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, y + 0.5);
  }
}
