// golf.js — Tilt-Curve Marble Golf
// Pull back anywhere to aim, release to shoot. While the marble rolls, tilt the phone
// (or hold the curve bar) to bend its path. Tilt only steers: it never adds speed.
import { TAU, clamp, lerp, FONT, isTouch, createLoop, Particles, Shake, roundRectPath, easeOutCubic } from './core.js';

const BALL_R = 9;
const HOLE_R = 14;
const WALL = 5;                 // half thickness of walls
const MAX_SPEED = 1050;
const SPEED_CAP = 1350;
const STOP_SPEED = 7;
const CURVE = 1.7;              // how fast the path turns at full tilt (rad/s)
const SUB = 1 / 240;            // physics sub-step
const MAX_STROKES = 10;
const GRASS_FRICTION = 0.95, GRASS_ROLL = 65;
const SAND_FRICTION = 3.4, SAND_ROLL = 430;
const BOOST = 1700;
const SINK_SPEED = 430;

// Courses are authored in a 360 × 640 portrait world.
// sand/water/blocks: [x, y, w, h] · boosts: [x, y, w, h, angleDeg] · bumpers: [x, y, r]
// walls: [x1, y1, x2, y2] · movers: [x, y, w, h, ampX, ampY, periodSeconds]
const COURSES = [
  {
    name: 'Warm-Up', par: 2,
    shape: [[40, 50], [320, 50], [320, 600], [40, 600]],
    tee: [180, 530], hole: [180, 130],
    sand: [[135, 300, 90, 54]],
    bumpers: [[95, 215, 13], [265, 215, 13]],
  },
  {
    name: 'Dogleg', par: 3,
    shape: [[40, 50], [320, 50], [320, 210], [175, 210], [175, 600], [40, 600]],
    tee: [107, 545], hole: [272, 122],
    boosts: [[62, 330, 90, 64, -90]],
    sand: [[205, 152, 64, 34]],
    bumpers: [[175, 210, 12]],
  },
  {
    name: 'Island Green', par: 3,
    shape: [[30, 50], [330, 50], [330, 600], [30, 600]],
    tee: [180, 535], hole: [180, 140],
    water: [[30, 250, 86, 150], [244, 250, 86, 150]],
    sand: [[128, 192, 104, 40]],
    bumpers: [[85, 140, 13], [275, 140, 13]],
  },
  {
    name: 'U-Turn', par: 3,
    shape: [[30, 50], [330, 50], [330, 600], [30, 600]],
    blocks: [[172, 215, 16, 390]],
    tee: [258, 540], hole: [100, 510],
    boosts: [[214, 300, 90, 70, -90], [56, 235, 90, 60, 90]],
    sand: [[112, 415, 54, 46]],
    bumpers: [[180, 118, 15]],
  },
  {
    name: 'Pinball', par: 3,
    shape: [[30, 50], [330, 50], [330, 500], [250, 600], [110, 600], [30, 500]],
    tee: [180, 548], hole: [180, 105],
    water: [[30, 50, 62, 62], [268, 50, 62, 62]],
    boosts: [[56, 400, 58, 58, -62], [246, 400, 58, 58, -118]],
    bumpers: [[180, 300, 17], [126, 236, 15], [234, 236, 15], [180, 176, 13], [84, 332, 13], [276, 332, 13]],
  },
  {
    name: 'Gauntlet', par: 4,
    shape: [[30, 50], [330, 50], [330, 600], [30, 600]],
    tee: [180, 552], hole: [80, 100],
    water: [[30, 330, 112, 56], [218, 330, 112, 56]],
    movers: [[150, 255, 60, 14, 85, 0, 2.8]],
    sand: [[54, 140, 74, 36]],
    boosts: [[226, 76, 80, 52, 180]],
    bumpers: [[250, 196, 14], [112, 205, 13]],
  },
];
const PAR_TOTAL = COURSES.reduce((a, c) => a + c.par, 0);

const ICON_PHONE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 9a8 8 0 0 0 0 6M20.5 9a8 8 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const fmtRel = (d) => (d === 0 ? 'E' : d > 0 ? `+${d}` : `${d}`);
const shotSpeed = (power) => 60 + (MAX_SPEED - 60) * Math.pow(power, 1.25);

/* ---------- geometry ---------- */
function buildCourse(def) {
  const segs = [];
  const s = def.shape;
  for (let i = 0; i < s.length; i++) {
    const a = s[i];
    const b = s[(i + 1) % s.length];
    segs.push([a[0], a[1], b[0], b[1]]);
  }
  for (const w of def.walls || []) segs.push(w);
  const rect = ([x, y, w, h]) => ({ x, y, w, h, r: Math.min(16, w / 2, h / 2) });
  const xs = s.map((p) => p[0]);
  const ys = s.map((p) => p[1]);
  return {
    ...def,
    segs,
    bbox: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) },
    sand: (def.sand || []).map(rect),
    water: (def.water || []).map(rect),
    blocks: (def.blocks || []).map(rect),
    boosts: (def.boosts || []).map(([x, y, w, h, deg]) => {
      const a = (deg * Math.PI) / 180;
      // square pads are drawn as discs so angled chevrons sit cleanly inside them
      return { x, y, w, h, r: w === h ? w / 2 : 10, ang: a, dx: Math.cos(a), dy: Math.sin(a) };
    }),
    bumpers: (def.bumpers || []).map(([x, y, r]) => ({ x, y, r, flash: 0 })),
    movers: (def.movers || []).map(([x, y, w, h, ax, ay, period]) => ({ x0: x, y0: y, x, y, w, h, ax, ay, period, vx: 0, vy: 0 })),
  };
}

function inRound(px, py, r) {
  if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) return false;
  const cx = clamp(px, r.x + r.r, r.x + r.w - r.r);
  const cy = clamp(py, r.y + r.r, r.y + r.h - r.r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r.r * r.r;
}

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function moverAt(m, t) {
  const w = TAU / m.period;
  const s = Math.sin(t * w);
  const c = Math.cos(t * w);
  m.x = m.x0 + m.ax * s;
  m.y = m.y0 + m.ay * s;
  m.vx = m.ax * w * c;
  m.vy = m.ay * w * c;
}

function collideSeg(b, sg, rad, e) {
  const [x1, y1, x2, y2] = sg;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = clamp(((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy), 0, 1);
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  let nx = b.x - cx;
  let ny = b.y - cy;
  const d2 = nx * nx + ny * ny;
  if (d2 >= rad * rad) return 0;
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

function collideRect(b, r, e, mvx = 0, mvy = 0) {
  const R = BALL_R;
  const cx = clamp(b.x, r.x, r.x + r.w);
  const cy = clamp(b.y, r.y, r.y + r.h);
  let nx = b.x - cx;
  let ny = b.y - cy;
  const d2 = nx * nx + ny * ny;
  if (d2 >= R * R) return 0;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    nx /= d;
    ny /= d;
    b.x = cx + nx * R;
    b.y = cy + ny * R;
  } else {
    // centre ended up inside the block: push out along the shallowest side
    const l = b.x - r.x, rr = r.x + r.w - b.x, t = b.y - r.y, bo = r.y + r.h - b.y;
    const m = Math.min(l, rr, t, bo);
    if (m === l) { nx = -1; ny = 0; b.x = r.x - R; }
    else if (m === rr) { nx = 1; ny = 0; b.x = r.x + r.w + R; }
    else if (m === t) { nx = 0; ny = -1; b.y = r.y - R; }
    else { nx = 0; ny = 1; b.y = r.y + r.h + R; }
  }
  const rvx = b.vx - mvx;
  const rvy = b.vy - mvy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0;
  b.vx -= (1 + e) * vn * nx;
  b.vy -= (1 + e) * vn * ny;
  return -vn;
}

function noteHit(ev, b, imp) {
  if (imp <= 0) return;
  ev.hits++;
  if (imp > ev.impact) {
    ev.impact = imp;
    ev.ix = b.x;
    ev.iy = b.y;
  }
}

// One physics sub-step. Shared by the real ball and the aim preview.
function stepBall(b, h, C, T, clock, ev) {
  const tired = b.tired || 0;   // grows after a long roll so bumper ping-pong always ends
  let fr = GRASS_FRICTION + tired;
  let roll = GRASS_ROLL;
  let inSand = false;
  for (const s of C.sand) if (inRound(b.x, b.y, s)) { inSand = true; break; }
  if (inSand) {
    fr = SAND_FRICTION + tired;
    roll = SAND_ROLL;
    if (!b.inSand) ev.sand = true;
  }
  b.inSand = inSand;

  let pad = null;
  for (const p of C.boosts) if (inRound(b.x, b.y, p)) { pad = p; break; }
  if (pad) {
    b.vx += pad.dx * BOOST * h;
    b.vy += pad.dy * BOOST * h;
    if (b.boost !== pad) ev.boost = pad;
  }
  b.boost = pad;

  let sp = Math.hypot(b.vx, b.vy);
  // Tilt curve: rotate the velocity toward the tilt direction. Speed is untouched.
  if (sp > 1 && (T.x || T.y)) {
    const cross = (b.vx * T.y - b.vy * T.x) / sp;
    const a = CURVE * cross * h;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const vx = b.vx * c - b.vy * s;
    b.vy = b.vx * s + b.vy * c;
    b.vx = vx;
  }
  if (sp > 0) {
    const ns = clamp(sp * Math.exp(-fr * h) - roll * h, 0, SPEED_CAP);
    b.vx *= ns / sp;
    b.vy *= ns / sp;
  }
  b.x += b.vx * h;
  b.y += b.vy * h;

  const wr = BALL_R + WALL;
  for (const sg of C.segs) noteHit(ev, b, collideSeg(b, sg, wr, 0.78));
  for (const r of C.blocks) noteHit(ev, b, collideRect(b, r, 0.78));
  for (const m of C.movers) {
    moverAt(m, clock);
    noteHit(ev, b, collideRect(b, m, 0.8, m.vx, m.vy));
  }
  for (const p of C.bumpers) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.r + BALL_R;
    if (d < min && d > 0) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = p.x + nx * min;
      b.y = p.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const outV = tired ? -vn * 0.8 : Math.max(-vn * 1.05, 340);
        b.vx += (outV - vn) * nx;
        b.vy += (outV - vn) * ny;
        ev.hits++;
        if (!ev.preview) {
          p.flash = 1;
          ev.bumps.push(p);
        }
      }
    }
  }

  for (const w of C.water) if (inRound(b.x, b.y, w)) return 'water';

  const hx = C.hole[0] - b.x;
  const hy = C.hole[1] - b.y;
  const hd = Math.hypot(hx, hy);
  if (hd < HOLE_R) {
    const pull = 300 + 2600 * (1 - hd / HOLE_R);
    if (hd > 0.01) {
      b.vx += (hx / hd) * pull * h;
      b.vy += (hy / hd) * pull * h;
    }
    if (hd < HOLE_R - BALL_R * 0.5 && Math.hypot(b.vx, b.vy) < SINK_SPEED) return 'hole';
  }
  return null;
}

function polyPath(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function rrPath(g, r, rad = r.r) {
  g.beginPath();
  roundRectPath(g, r.x, r.y, r.w, r.h, rad);
}

// Tiny seeded RNG so sand grains look identical every redraw.
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* ---------- the game ---------- */
export default class GolfGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles();
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.tilt = { slider: 0, sliding: false, keyX: 0, keyY: 0, rawX: 0, rawY: 0, gx: 0, gy: 0, gyro: false, seen: false, neutral: 0, x: 0, y: 0 };
    this.clock = 0;
    this.anim = 0;
    this.state = 'intro';
    this.aim = null;
    this.trail = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.layer = document.createElement('canvas');
    this.onOrient = (e) => this.orient(e);
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    env.hud.set([['hole', 'Hole', `1/${COURSES.length}`], ['par', 'Par', COURSES[0].par], ['strokes', 'Strokes', 0], ['score', 'Score', 'E']]);
    this.buildControls();
    this.on(env.stage, 'pointerdown', (e) => this.pointerDown(e));
    this.on(window, 'pointermove', (e) => this.pointerMove(e));
    this.on(window, 'pointerup', (e) => this.pointerUp(e, false));
    this.on(window, 'pointercancel', (e) => this.pointerUp(e, true));
    this.on(window, 'keydown', (e) => this.key(e, true));
    this.on(window, 'keyup', (e) => this.key(e, false));
    this.newRound();
    this.resize();
    this.state = 'intro';
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    this.disableGyro();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    if (this.state === 'aiming') this.state = 'ready';
    this.aim = null;
  }

  resume() { this.loop.start(); }

  resize() {
    const v = this.env.fit();
    Object.assign(this.view, v);
    this.fitView();
    this.renderStatic();
    if (this.track) this.thumbRange = Math.max(0, this.track.clientWidth / 2 - 31 - 7);
  }

  fitView() {
    const { w, h } = this.view;
    const bb = this.course.bbox;
    const m = 14;
    const s = Math.min(w / (bb.w + m * 2), h / (bb.h + m * 2));
    this.view.s = s;
    this.view.ox = (w - bb.w * s) / 2 - bb.x * s;
    this.view.oy = (h - bb.h * s) / 2 - bb.y * s;
  }

  /* ---------- round flow ---------- */
  newRound() {
    this.card = [];
    this.loadHole(0);
  }

  loadHole(i) {
    this.holeIdx = i;
    this.course = buildCourse(COURSES[i]);
    const [tx, ty] = this.course.tee;
    this.ball = { x: tx, y: ty, vx: 0, vy: 0, inSand: false, boost: null };
    this.lastRest = { x: tx, y: ty };
    this.strokes = 0;
    this.trail = [];
    this.fx.clear();
    this.state = 'ready';
    if (this.view.w > 1) {
      this.fitView();
      this.renderStatic();
    }
    this.updateHud();
  }

  updateHud() {
    const { hud } = this.env;
    const done = this.card.reduce((a, b) => a + b, 0);
    const parDone = COURSES.slice(0, this.card.length).reduce((a, c) => a + c.par, 0);
    hud.update('hole', `${this.holeIdx + 1}/${COURSES.length}`);
    hud.update('par', this.course.par);
    hud.update('strokes', this.strokes, true);
    hud.update('score', fmtRel(done - parDone));
    hud.warn('strokes', this.strokes >= MAX_STROKES - 2);
  }

  showIntro() {
    const tiltCapable = 'DeviceOrientationEvent' in window && isTouch;
    const begin = (gyro) => {
      if (gyro) this.enableGyro();
      this.state = 'ready';
      this.env.toast(`Hole 1 · ${this.course.name} · Par ${this.course.par}`);
    };
    this.env.overlay.show({
      kicker: `${COURSES.length} holes · par ${PAR_TOTAL}`,
      title: 'Marble Golf',
      steps: [
        'Pull back <b>anywhere</b> on the screen and let go to shoot. The dots preview your line.',
        tiltCapable
          ? 'While it rolls, <b>tilt your phone</b> or hold the <b>curve bar</b> to bend its path.'
          : 'While it rolls, hold the <b>curve bar</b> (or arrow keys) to bend its path.',
        'Sand slows you, water costs a stroke, boost pads fling you forward.',
      ],
      buttons: tiltCapable
        ? [
          { label: 'Play with tilt', primary: true, action: () => begin(true) },
          { label: 'Use the curve bar', action: () => begin(false) },
        ]
        : [{ label: 'Tee off', primary: true, action: () => begin(false) }],
    });
  }

  finishHole(strokes) {
    this.state = 'done';
    this.card[this.holeIdx] = strokes;
    this.updateHud();
    const par = this.course.par;
    const diff = strokes - par;
    const name = strokes === 1 ? 'Hole in one!'
      : diff <= -3 ? 'Albatross!'
        : diff === -2 ? 'Eagle!'
          : diff === -1 ? 'Birdie!'
            : diff === 0 ? 'Par'
              : diff === 1 ? 'Bogey'
                : diff === 2 ? 'Double bogey' : `+${diff}`;
    const last = this.holeIdx === COURSES.length - 1;
    this.env.overlay.show({
      kicker: `Hole ${this.holeIdx + 1} · ${this.course.name}`,
      title: name,
      text: `${strokes} stroke${strokes === 1 ? '' : 's'} on a par ${par}.`,
      badge: diff < 0 ? 'Under par' : '',
      html: this.scorecard(),
      buttons: [last
        ? { label: 'See results', primary: true, action: () => this.finishRound() }
        : { label: `Hole ${this.holeIdx + 2}`, primary: true, action: () => this.nextHole() }],
    });
  }

  nextHole() {
    this.loadHole(this.holeIdx + 1);
    this.env.toast(`Hole ${this.holeIdx + 1} · ${this.course.name} · Par ${this.course.par}`);
  }

  finishRound() {
    const { store, overlay, sfx } = this.env;
    const total = this.card.reduce((a, b) => a + b, 0);
    const best = store.get('best.golf', null);
    const isBest = !best || total < best.strokes;
    if (isBest) store.set('best.golf', { strokes: total, par: PAR_TOTAL });
    if (isBest) sfx.win();
    const d = total - PAR_TOTAL;
    overlay.show({
      kicker: 'Round complete',
      title: isBest ? 'New best round!' : d < 0 ? 'Under par!' : d === 0 ? 'Right on par' : `${fmtRel(d)} round`,
      badge: isBest ? 'Personal best' : '',
      html: this.scorecard(),
      stats: [
        ['Total strokes', total],
        ['Course par', PAR_TOTAL],
        ['Your best', isBest ? total : best.strokes],
      ],
      buttons: [
        { label: 'Play again', primary: true, action: () => { this.newRound(); this.env.toast(`Hole 1 · ${this.course.name} · Par ${this.course.par}`); } },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    });
  }

  scorecard() {
    const cols = COURSES.map((c, i) => {
      const s = this.card[i];
      const cls = s == null ? '' : s < c.par ? 'under' : s > c.par ? 'over' : '';
      return `<div class="sc-col${i === this.holeIdx ? ' cur' : ''}"><span>${i + 1}</span><span>${c.par}</span><b class="${cls}">${s ?? '·'}</b></div>`;
    }).join('');
    return `<div class="scorecard"><div class="sc-col sc-head"><span>Hole</span><span>Par</span><b>You</b></div>${cols}</div>`;
  }

  /* ---------- tilt input ---------- */
  buildControls() {
    const c = this.env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="curve-bar">
        <div class="curve-track" data-curve role="slider" aria-label="Curve" aria-valuemin="-1" aria-valuemax="1" aria-valuenow="0">
          <span class="curve-label"><span>◀ Curve</span><span>Curve ▶</span></span>
          <div class="curve-thumb"></div>
        </div>
        <button class="chip-btn" data-gyro aria-pressed="false">${ICON_PHONE}<span>Tilt</span></button>
      </div>`;
    this.track = c.querySelector('[data-curve]');
    this.thumb = c.querySelector('.curve-thumb');
    this.gyroBtn = c.querySelector('[data-gyro]');
    const T = this.tilt;
    const setFrom = (e) => {
      const r = this.track.getBoundingClientRect();
      const half = r.width / 2;
      T.slider = clamp((e.clientX - (r.left + half)) / (half * 0.82), -1, 1);
    };
    this.on(this.track, 'pointerdown', (e) => {
      e.preventDefault();
      T.sliding = true;
      try { this.track.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      setFrom(e);
      this.env.haptic('tick');
    });
    this.on(this.track, 'pointermove', (e) => { if (T.sliding) setFrom(e); });
    const end = () => { T.sliding = false; };
    this.on(this.track, 'pointerup', end);
    this.on(this.track, 'pointercancel', end);
    this.on(this.track, 'lostpointercapture', end);
    this.on(this.gyroBtn, 'click', () => {
      this.env.sfx.ui();
      if (T.gyro) {
        this.disableGyro();
        this.env.toast('Tilt off — use the curve bar');
      } else {
        this.enableGyro();
      }
    });
    this.thumbRange = Math.max(0, this.track.clientWidth / 2 - 31 - 7);
  }

  // Must be called straight from a tap: iOS only shows its permission prompt inside a user gesture.
  enableGyro() {
    const DOE = window.DeviceOrientationEvent;
    const { toast } = this.env;
    if (!DOE) { toast('No tilt sensor — use the curve bar'); return; }
    const go = () => {
      window.removeEventListener('deviceorientation', this.onOrient);
      window.addEventListener('deviceorientation', this.onOrient);
      this.tilt.gyro = true;
      this.tilt.seen = false;
      this.syncGyroBtn();
      clearTimeout(this.gyroCheck);
      this.gyroCheck = setTimeout(() => {
        if (this.tilt.gyro && !this.tilt.seen) {
          this.disableGyro();
          toast('No tilt sensor found — use the curve bar');
        }
      }, 1500);
    };
    if (typeof DOE.requestPermission === 'function') {
      DOE.requestPermission()
        .then((r) => (r === 'granted' ? go() : toast('Tilt not allowed — use the curve bar')))
        .catch(() => toast('Tilt needs HTTPS — use the curve bar'));
    } else {
      go();
    }
  }

  disableGyro() {
    window.removeEventListener('deviceorientation', this.onOrient);
    clearTimeout(this.gyroCheck);
    this.tilt.gyro = false;
    this.tilt.gx = 0;
    this.tilt.gy = 0;
    this.syncGyroBtn();
  }

  syncGyroBtn() {
    if (this.gyroBtn) this.gyroBtn.setAttribute('aria-pressed', String(this.tilt.gyro));
  }

  orient(e) {
    if (e.gamma == null || e.beta == null) return;
    const T = this.tilt;
    if (!T.seen) {
      T.seen = true;
      this.env.toast('Tilt on — lean the phone to curve');
    }
    const so = screen.orientation;
    const ang = ((((so && so.angle) ?? window.orientation ?? 0) % 360) + 360) % 360;
    let x = e.gamma;
    let y = e.beta;
    if (ang === 90) { x = e.beta; y = -e.gamma; }
    else if (ang === 180) { x = -e.gamma; y = -e.beta; }
    else if (ang === 270) { x = -e.beta; y = e.gamma; }
    T.rawX = x;
    T.rawY = y;
  }

  key(e, down) {
    const T = this.tilt;
    const v = down ? 1 : 0;
    if (e.key === 'ArrowLeft') T.keyX = -v;
    else if (e.key === 'ArrowRight') T.keyX = v;
    else if (e.key === 'ArrowUp') T.keyY = -v;
    else if (e.key === 'ArrowDown') T.keyY = v;
    else return;
    e.preventDefault();
  }

  updateTilt(dt) {
    const T = this.tilt;
    if (!T.sliding) T.slider *= Math.exp(-dt * 12);
    if (Math.abs(T.slider) < 0.002) T.slider = 0;
    // The forward/back neutral point is re-learned whenever the ball is at rest,
    // so it adapts to however you happen to hold the phone.
    if (this.state !== 'rolling') T.neutral = T.rawY;
    let x = T.slider + T.keyX;
    let y = T.keyY;
    if (T.gyro && T.seen) {
      const k = Math.min(1, dt * 10);
      const dz = (v) => (Math.abs(v) < 2 ? 0 : v - Math.sign(v) * 2);
      T.gx += (clamp(dz(T.rawX) / 18, -1, 1) - T.gx) * k;
      T.gy += (clamp(dz(T.rawY - T.neutral) / 18, -1, 1) - T.gy) * k;
      x += T.gx;
      y += T.gy;
    }
    T.x = clamp(x, -1, 1);
    T.y = clamp(y, -1, 1);
    if (this.thumb) {
      const px = T.x * (this.thumbRange || 0);
      if (px !== this.lastThumb) {
        this.thumb.style.transform = `translateX(${px.toFixed(1)}px)`;
        this.lastThumb = px;
      }
    }
  }

  /* ---------- aiming ---------- */
  pointerDown(e) {
    if (this.state !== 'ready' || this.aim) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.aim = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, step: 0 };
    try { this.env.stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.state = 'aiming';
    this.env.haptic('light');
  }

  pointerMove(e) {
    const a = this.aim;
    if (!a || e.pointerId !== a.id) return;
    a.x = e.clientX;
    a.y = e.clientY;
    const shot = this.aimShot();
    const step = shot ? Math.floor(shot.power * 4) : 0;
    if (step !== a.step) {
      a.step = step;
      this.env.haptic('tick');
    }
  }

  pointerUp(e, cancelled) {
    const a = this.aim;
    if (!a || e.pointerId !== a.id) return;
    const shot = cancelled ? null : this.aimShot();
    this.aim = null;
    if (this.state !== 'aiming') return;
    if (!shot || shot.power < 0.06) {
      this.state = 'ready';
      return;
    }
    this.shoot(shot);
  }

  aimShot() {
    const a = this.aim;
    if (!a) return null;
    const dx = a.sx - a.x;
    const dy = a.sy - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 4) return null;
    const maxDrag = Math.min(this.view.w, this.view.h) * 0.36;
    return { dx: dx / len, dy: dy / len, power: clamp(len / maxDrag, 0, 1) };
  }

  shoot({ dx, dy, power }) {
    const { sfx, haptic } = this.env;
    const b = this.ball;
    const sp = shotSpeed(power);
    b.vx = dx * sp;
    b.vy = dy * sp;
    this.lastRest = { x: b.x, y: b.y };
    this.strokes++;
    this.updateHud();
    this.trail = [];
    this.rollT = 0;
    b.tired = 0;
    this.state = 'rolling';
    sfx.shoot(power);
    haptic(power > 0.7 ? 'medium' : 'light');
  }

  predict(dx, dy, power) {
    const sp = shotSpeed(power);
    const b = { x: this.ball.x, y: this.ball.y, vx: dx * sp, vy: dy * sp, inSand: false, boost: null };
    const ev = { impact: 0, ix: 0, iy: 0, hits: 0, bumps: [], preview: true };
    const still = { x: 0, y: 0 };
    const pts = [];
    const maxLen = 110 + 300 * power;
    let len = 0;
    let acc = 0;
    let hitAt = -1;
    let clock = this.clock;
    for (let i = 0; i < 600; i++) {
      const px = b.x;
      const py = b.y;
      clock += SUB;
      const r = stepBall(b, SUB, this.course, still, clock, ev);
      const d = Math.hypot(b.x - px, b.y - py);
      len += d;
      acc += d;
      if (acc >= 15) {
        acc = 0;
        pts.push(b.x, b.y);
      }
      if (r) break;
      if (ev.hits > 0 && hitAt < 0) hitAt = len;
      if (hitAt >= 0 && len - hitAt > 50) break;
      if (len > maxLen || Math.hypot(b.vx, b.vy) < STOP_SPEED) break;
    }
    return pts;
  }

  /* ---------- simulation ---------- */
  frame(dt) {
    this.updateTilt(dt);
    if (this.state === 'rolling') {
      this.simulate(dt);
    } else {
      this.clock += dt;
      if (this.state === 'sinking') {
        this.anim += dt;
        if (this.anim > 1.05) this.finishHole(this.strokes);
      } else if (this.state === 'splash') {
        this.anim += dt;
        if (this.anim > 0.85) this.afterSplash();
      }
    }
    for (const p of this.course.bumpers) p.flash = Math.max(0, p.flash - dt * 4);
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  simulate(dt) {
    const n = Math.max(1, Math.ceil(dt / SUB));
    const h = dt / n;
    const b = this.ball;
    const C = this.course;
    const ev = { impact: 0, ix: 0, iy: 0, hits: 0, bumps: [], sand: false, boost: null, preview: false };
    this.rollT += dt;
    b.tired = this.rollT > 7 ? (this.rollT - 7) * 2 : 0;
    for (let i = 0; i < n; i++) {
      this.clock += h;
      const r = stepBall(b, h, C, this.tilt, this.clock, ev);
      if (r === 'water') { this.handleEvents(ev); this.splash(); return; }
      if (r === 'hole') { this.handleEvents(ev); this.sink(); return; }
    }
    this.handleEvents(ev);
    this.trail.push(b.x, b.y);
    if (this.trail.length > 28) this.trail.splice(0, 2);
    if (!pointInPoly(b.x, b.y, C.shape)) {
      // Safety net: never let the marble escape the course.
      b.x = this.lastRest.x;
      b.y = this.lastRest.y;
      b.vx = b.vy = 0;
    }
    const sp = Math.hypot(b.vx, b.vy);
    const hd = Math.hypot(C.hole[0] - b.x, C.hole[1] - b.y);
    if (sp < STOP_SPEED && !b.boost && hd > HOLE_R) this.stopBall();
  }

  handleEvents(ev) {
    const { sfx, haptic } = this.env;
    const b = this.ball;
    if (ev.impact > 60) {
      sfx.wall(ev.impact);
      this.fx.burst(ev.ix, ev.iy, { count: Math.min(10, 2 + ((ev.impact / 120) | 0)), color: '#ffffff', speed: 120, life: 0.35, size: 3, gravity: 0 });
      if (ev.impact > 450) haptic('light');
    }
    if (ev.bumps.length) {
      sfx.bumper();
      haptic('medium');
      this.shake.add(3);
      for (const p of ev.bumps) this.fx.burst(p.x, p.y, { count: 14, colors: ['#ff9cc8', '#ffffff', '#ff5fa2'], speed: 230, life: 0.5, size: 4, gravity: 0 });
    }
    if (ev.sand) {
      sfx.sand();
      this.fx.burst(b.x, b.y, { count: 12, colors: ['#f2d28b', '#e0b864', '#fff1c9'], speed: 90, life: 0.5, size: 3.5, gravity: 120 });
    }
    if (ev.boost) {
      sfx.boost();
      haptic('medium');
      const p = ev.boost;
      this.fx.burst(b.x, b.y, { count: 14, colors: ['#ffe9a8', '#ffb43c', '#ffffff'], speed: 260, angle: p.ang + Math.PI, spread: 0.9, life: 0.45, size: 3.5, gravity: 0 });
    }
  }

  stopBall() {
    const b = this.ball;
    b.vx = b.vy = 0;
    this.lastRest = { x: b.x, y: b.y };
    this.state = 'ready';
    if (this.strokes >= MAX_STROKES) this.pickUp();
  }

  pickUp() {
    this.state = 'done';
    this.env.toast(`Picked up — ${MAX_STROKES} stroke limit`);
    setTimeout(() => this.finishHole(MAX_STROKES), 700);
  }

  splash() {
    const { sfx, haptic } = this.env;
    const b = this.ball;
    this.state = 'splash';
    this.anim = 0;
    this.splashAt = { x: b.x, y: b.y };
    b.vx = b.vy = 0;
    sfx.splash();
    haptic('heavy');
    this.shake.add(5);
    this.fx.burst(b.x, b.y, { count: 26, colors: ['#cfeaff', '#6fb8ff', '#ffffff'], speed: 200, life: 0.7, size: 4, gravity: 380, angle: -Math.PI / 2, spread: Math.PI * 1.4 });
  }

  afterSplash() {
    const b = this.ball;
    this.strokes++;
    b.x = this.lastRest.x;
    b.y = this.lastRest.y;
    b.vx = b.vy = 0;
    b.inSand = false;
    b.boost = null;
    this.trail = [];
    this.env.toast('Splash! +1 stroke');
    this.updateHud();
    if (this.strokes >= MAX_STROKES) this.pickUp();
    else this.state = 'ready';
  }

  sink() {
    const { sfx, haptic } = this.env;
    const b = this.ball;
    this.state = 'sinking';
    this.anim = 0;
    this.sinkFrom = { x: b.x, y: b.y };
    b.vx = b.vy = 0;
    sfx.sink();
    haptic('success');
    const [hx, hy] = this.course.hole;
    this.fx.burst(hx, hy, { count: 46, colors: ['#ff5fa2', '#ffd166', '#4cf0e0', '#3ee08f', '#ffffff', '#a66bff'], speed: 300, life: 1.1, size: 6, gravity: 260, shape: 'square', drag: 1.6 });
    const diff = this.strokes - this.course.par;
    const label = this.strokes === 1 ? 'ACE!' : diff < 0 ? 'NICE!' : 'IN!';
    this.fx.text(label, hx, hy - 34, { color: '#ffffff', size: 24, life: 1.1, vy: -40 });
  }

  /* ---------- drawing ---------- */
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const L = this.layer;
    L.width = Math.max(1, Math.round(w * dpr));
    L.height = Math.max(1, Math.round(h * dpr));
    const g = L.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // a garden around the course: deep grass with tufts, little flowers and bushes
    const bg = g.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#2e8748');
    bg.addColorStop(1, '#123d24');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const rnd = seeded(7);
    g.lineCap = 'round';
    g.lineWidth = 1.5;
    for (let i = 0; i < (w * h) / 240; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(170,240,150,0.16)' : 'rgba(0,40,20,0.24)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 3, y - 4 - rnd() * 3);
      g.stroke();
    }
    for (let i = 0; i < (w * h) / 26000; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 9 + rnd() * 8;
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath();
      g.ellipse(x, y + r * 0.7, r * 1.5, r * 0.5, 0, 0, TAU);
      g.fill();
      for (const [dx, dy, k, c] of [[-r * 0.6, 0, 0.8, '#1d6a36'], [r * 0.6, 0, 0.75, '#1d6a36'], [0, -r * 0.35, 1, '#24803f']]) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(x + dx, y + dy, r * k, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgba(190,255,170,0.18)';
      g.beginPath();
      g.arc(x - r * 0.25, y - r * 0.7, r * 0.45, 0, TAU);
      g.fill();
    }
    const petals = ['#ffffff', '#ffd166', '#ff8fb8', '#c9a8ff'];
    for (let i = 0; i < (w * h) / 4200; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      g.fillStyle = petals[(rnd() * petals.length) | 0];
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5;
        g.beginPath();
        g.arc(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.7, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#ffb13b';
      g.beginPath();
      g.arc(x, y, 1.2, 0, TAU);
      g.fill();
    }
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.38)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    g.lineCap = 'butt';

    g.translate(ox, oy);
    g.scale(s, s);
    const C = this.course;

    // course drop shadow + felt
    g.save();
    g.translate(0, 9);
    polyPath(g, C.shape);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fill();
    g.restore();
    const felt = g.createLinearGradient(0, C.bbox.y, 0, C.bbox.y + C.bbox.h);
    felt.addColorStop(0, '#45d382');
    felt.addColorStop(1, '#22a15c');
    polyPath(g, C.shape);
    g.fillStyle = felt;
    g.fill();

    // checkered mowing, a fine speckle, and inner edge shading
    g.save();
    polyPath(g, C.shape);
    g.clip();
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = -40; y < 700; y += 64) g.fillRect(-100, y, 600, 32);
    g.fillStyle = 'rgba(0,60,20,0.05)';
    for (let x = -40; x < 500; x += 64) g.fillRect(x, -100, 32, 900);
    const speck = seeded(11);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = speck() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,50,20,0.1)';
      g.fillRect(C.bbox.x + speck() * C.bbox.w, C.bbox.y + speck() * C.bbox.h, 1.3, 1.3);
    }
    g.lineWidth = 30;
    g.strokeStyle = 'rgba(0,50,25,0.2)';
    polyPath(g, C.shape);
    g.stroke();
    g.restore();

    // sand
    for (const r of C.sand) {
      g.save();
      rrPath(g, r);
      g.fillStyle = '#f1d08a';
      g.fill();
      g.clip();
      const rnd = seeded(r.x * 31 + r.y * 17);
      g.fillStyle = 'rgba(170,120,40,0.28)';
      for (let i = 0; i < (r.w * r.h) / 40; i++) g.fillRect(r.x + rnd() * r.w, r.y + rnd() * r.h, 1.6, 1.6);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < (r.w * r.h) / 120; i++) g.fillRect(r.x + rnd() * r.w, r.y + rnd() * r.h, 1.4, 1.4);
      g.restore();
      rrPath(g, r);
      g.lineWidth = 2;
      g.strokeStyle = '#d4ab5c';
      g.stroke();
    }

    // water base
    for (const r of C.water) {
      const wg = g.createLinearGradient(0, r.y, 0, r.y + r.h);
      wg.addColorStop(0, '#46a6ff');
      wg.addColorStop(1, '#1e5ed0');
      rrPath(g, r);
      g.fillStyle = wg;
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#a6dcff';
      g.stroke();
    }

    // boost pad base
    for (const p of C.boosts) {
      rrPath(g, p);
      const pad = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      pad.addColorStop(0, 'rgba(255,160,50,0.85)');
      pad.addColorStop(1, 'rgba(240,110,30,0.85)');
      g.fillStyle = pad;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#ffd36e';
      g.stroke();
      g.save();
      rrPath(g, p);
      g.clip();
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(120,50,0,0.25)';
      rrPath(g, p);
      g.stroke();
      g.restore();
    }

    // tee: a darker mat under the start circle
    const [tx, ty] = C.tee;
    g.fillStyle = 'rgba(0,70,30,0.22)';
    g.beginPath();
    roundRectPath(g, tx - 19, ty - 19, 38, 38, 10);
    g.fill();
    g.setLineDash([3, 4]);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.arc(tx, ty, 15, 0, TAU);
    g.stroke();
    g.setLineDash([]);

    // hole
    const [hx, hy] = C.hole;
    const dip = g.createRadialGradient(hx, hy, HOLE_R, hx, hy, HOLE_R + 10);
    dip.addColorStop(0, 'rgba(0,60,30,0.35)');
    dip.addColorStop(1, 'rgba(0,60,30,0)');
    g.fillStyle = dip;
    g.fillRect(hx - HOLE_R - 10, hy - HOLE_R - 10, (HOLE_R + 10) * 2, (HOLE_R + 10) * 2);
    g.beginPath();
    g.arc(hx, hy, HOLE_R + 2, 0, TAU);
    g.fillStyle = '#eef4f0';
    g.fill();
    const hg = g.createRadialGradient(hx, hy - 6, 1, hx, hy, HOLE_R);
    hg.addColorStop(0, '#030806');
    hg.addColorStop(0.7, '#0c1f16');
    hg.addColorStop(1, '#2c4b3b');
    g.beginPath();
    g.arc(hx, hy + 0.6, HOLE_R - 0.4, 0, TAU);
    g.fillStyle = hg;
    g.fill();

    // blocks
    for (const r of C.blocks) {
      g.save();
      g.translate(0, 3);
      rrPath(g, r, 5);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fill();
      g.restore();
      // wooden block with grain
      rrPath(g, r, 5);
      const wood = g.createLinearGradient(0, r.y, 0, r.y + r.h);
      wood.addColorStop(0, '#e6a96b');
      wood.addColorStop(1, '#b8743f');
      g.fillStyle = wood;
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = 'rgba(110,60,25,0.28)';
      g.lineWidth = 1;
      const grain = seeded(r.x * 13 + r.y * 7);
      const across = r.w >= r.h;
      for (let k = 0; k < 6; k++) {
        const o = grain();
        g.beginPath();
        if (across) {
          const y = r.y + 2 + o * (r.h - 4);
          g.moveTo(r.x, y);
          g.bezierCurveTo(r.x + r.w * 0.3, y - 1.5, r.x + r.w * 0.7, y + 1.5, r.x + r.w, y);
        } else {
          const x = r.x + 2 + o * (r.w - 4);
          g.moveTo(x, r.y);
          g.bezierCurveTo(x - 1.5, r.y + r.h * 0.3, x + 1.5, r.y + r.h * 0.7, x, r.y + r.h);
        }
        g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(255,235,200,0.55)';
      g.fillRect(r.x + 3, r.y + 1.5, r.w - 6, 2);
    }

    // walls
    const strokeWalls = () => {
      polyPath(g, C.shape);
      g.stroke();
      for (const [x1, y1, x2, y2] of C.walls || []) {
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
      }
    };
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = WALL * 2;
    g.save();
    g.translate(0, 3);
    g.strokeStyle = 'rgba(0,0,0,0.32)';
    strokeWalls();
    g.restore();
    // wooden rails: a darker edge, the warm wood, and a lit top
    g.strokeStyle = '#8a5228';
    strokeWalls();
    g.lineWidth = WALL * 2 - 2.5;
    g.strokeStyle = '#c98848';
    strokeWalls();
    g.save();
    g.translate(0, -1.4);
    g.lineWidth = 2.2;
    g.strokeStyle = 'rgba(255,214,160,0.9)';
    strokeWalls();
    g.restore();
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    const C = this.course;
    const t = this.clock;
    const sx = this.shake.x;
    const sy = this.shake.y;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#07120e';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(this.layer, sx, sy, w, h);
    ctx.translate(ox + sx, oy + sy);
    ctx.scale(s, s);

    // water shimmer
    for (const r of C.water) {
      ctx.save();
      rrPath(ctx, r);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let yy = r.y + 9; yy < r.y + r.h; yy += 14) {
        ctx.beginPath();
        for (let xx = r.x - 8; xx <= r.x + r.w + 8; xx += 8) {
          const y2 = yy + Math.sin(xx * 0.09 + t * 2.4 + yy * 0.7) * 2.2;
          if (xx === r.x - 8) ctx.moveTo(xx, y2);
          else ctx.lineTo(xx, y2);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // boost chevrons
    for (const p of C.boosts) {
      ctx.save();
      rrPath(ctx, p);
      ctx.clip();
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      ctx.rotate(p.ang);
      const half = Math.hypot(p.w, p.h) / 2;
      const off = (t * 90) % 22;
      ctx.strokeStyle = '#fff1bd';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let k = -half - 22; k < half + 22; k += 22) {
        const xk = k + off;
        ctx.globalAlpha = clamp(1 - Math.abs(xk) / (half + 4), 0, 1) * 0.95;
        ctx.beginPath();
        ctx.moveTo(xk - 6, -9);
        ctx.lineTo(xk + 3, 0);
        ctx.lineTo(xk - 6, 9);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // moving gates
    for (const m of C.movers) {
      moverAt(m, t);
      ctx.save();
      ctx.translate(0, 3);
      rrPath(ctx, m, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fill();
      ctx.restore();
      rrPath(ctx, m, 5);
      ctx.fillStyle = '#ff9a4a';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(40,20,10,0.35)';
      for (let k = m.x - 20; k < m.x + m.w + 20; k += 14) {
        ctx.beginPath();
        ctx.moveTo(k, m.y + m.h);
        ctx.lineTo(k + 7, m.y + m.h);
        ctx.lineTo(k + 7 + m.h, m.y);
        ctx.lineTo(k + m.h, m.y);
        ctx.fill();
      }
      ctx.restore();
    }

    // bumpers
    for (const p of C.bumpers) {
      const f = p.flash;
      const r = p.r * (1 + f * 0.22);
      if (f > 0) {
        ctx.globalAlpha = 0.4 * f;
        ctx.fillStyle = '#ff7ab6';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 10 * f, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(p.x + 2, p.y + 3.5, r, 0, TAU);
      ctx.fill();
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
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.28, 0, TAU);
      ctx.fill();
    }

    this.drawFlag(ctx, t);

    if (this.state === 'aiming') this.drawAim(ctx);
    this.drawBall(ctx);
    this.fx.draw(ctx);

    // curve indicator while rolling
    const T = this.tilt;
    const mag = Math.hypot(T.x, T.y);
    if (this.state === 'rolling' && mag > 0.06) {
      const b = this.ball;
      const ux = T.x / mag;
      const uy = T.y / mag;
      const d = BALL_R + 9 + mag * 8;
      ctx.save();
      ctx.translate(b.x + ux * d, b.y + uy * d);
      ctx.rotate(Math.atan2(uy, ux));
      ctx.globalAlpha = 0.35 + 0.5 * Math.min(1, mag);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-4, -6);
      ctx.lineTo(-4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  drawFlag(ctx, t) {
    const [hx, hy] = this.course.hole;
    const b = this.ball;
    const near = Math.hypot(b.x - hx, b.y - hy);
    let a = clamp((near - 26) / 60, 0.18, 1);
    if (this.state === 'sinking') a = Math.min(a, 1 - clamp(this.anim * 2, 0, 0.82));
    ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + 16, hy + 8);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx, hy - 44);
    ctx.stroke();
    const wv = Math.sin(t * 5) * 3;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 44);
    ctx.quadraticCurveTo(hx + 12, hy - 41 + wv * 0.5, hx + 23, hy - 37 + wv);
    ctx.quadraticCurveTo(hx + 11, hy - 33 + wv * 0.5, hx, hy - 29);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawAim(ctx) {
    const shot = this.aimShot();
    if (!shot) return;
    const b = this.ball;
    const pts = this.predict(shot.dx, shot.dy, shot.power);
    const n = pts.length / 2;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n);
      ctx.globalAlpha = 0.95 - k * 0.8;
      ctx.beginPath();
      ctx.arc(pts[i * 2], pts[i * 2 + 1], 3.2 - k * 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // rubber band behind the ball
    const bl = 16 + shot.power * 48;
    const ex = b.x - shot.dx * bl;
    const ey = b.y - shot.dy * bl;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(ex, ey, 4, 0, TAU);
    ctx.fill();

    // power ring
    const hue = 140 - 140 * shot.power;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R + 8, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `hsl(${hue}, 95%, 60%)`;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R + 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, shot.power));
    ctx.stroke();
    ctx.font = `900 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${Math.round(shot.power * 100)}%`, b.x, b.y - BALL_R - 20);
  }

  drawBall(ctx) {
    const b = this.ball;
    let x = b.x;
    let y = b.y;
    let sc = 1;
    if (this.state === 'sinking') {
      const [hx, hy] = this.course.hole;
      const k = easeOutCubic(clamp(this.anim / 0.28, 0, 1));
      x = lerp(this.sinkFrom.x, hx, k);
      y = lerp(this.sinkFrom.y, hy, k);
      sc = 1 - clamp((this.anim - 0.05) / 0.35, 0, 1);
    } else if (this.state === 'splash') {
      sc = Math.max(0, 1 - this.anim / 0.3);
      for (let i = 0; i < 3; i++) {
        const k = this.anim * 1.4 - i * 0.18;
        if (k <= 0 || k >= 1) continue;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = '#e6f5ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.splashAt.x, this.splashAt.y, 6 + k * 30, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (this.state === 'done') {
      sc = this.card[this.holeIdx] != null && this.strokes < MAX_STROKES ? 0 : 1;
    }

    // trail
    const tr = this.trail;
    for (let i = 0; i < tr.length; i += 2) {
      const k = i / tr.length;
      ctx.globalAlpha = k * 0.3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tr[i], tr[i + 1], BALL_R * (0.35 + 0.5 * k), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (sc <= 0.01) return;

    const r = BALL_R * sc;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.arc(x + 2.5 * sc, y + 3.5 * sc, r, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.5, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#eeebf8');
    g.addColorStop(1, '#aaa3cc');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.38, r * 0.28, 0, TAU);
    ctx.fill();
  }
}
