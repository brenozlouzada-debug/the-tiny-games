// bowl.js — Strike Lane
// Ten frames of bowling. Drag sideways to line the ball up, then swipe up to bowl: the angle of the swipe aims it,
// its speed sets the pace, and a curved swipe puts spin on the ball so it hooks late. Standard scoring.
import { TAU, clamp, lerp, FONT, createLoop, Particles, Shake, roundRectPath, easeOutCubic } from './core.js';

// world units are inches: x across the lane (0 = centre), y down the lane (0 = foul line)
const LW = 20.75;          // half the lane width
const GUT = 9.25;          // gutter width
const L = 460;             // foul line to the head pin
const DECK_END = L + 36;   // the back of the pin deck; past it is the pit
const FAR = L + 48;
const BR = 4.3;            // ball radius
const PR = 2.4;            // pin radius
const PH = 15;             // pin height
const MB = 15;             // ball mass
const MP = 3.4;            // pin mass
const HOOK = 72;           // sideways pull at full spin (in/s²)
const KNOCK = 14;          // a standing pin pushed faster than this falls
const D0 = 120;            // camera distance behind its near plane
const VERT = 0.78;         // how tall upright things look on screen
const SUB = 1 / 240;

const PIN_SPOTS = [];
for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) PIN_SPOTS.push([(i - r / 2) * 12, L + r * 10.39]);

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// per-frame scores (null while a bonus is still to come)
function frameScores(rolls) {
  const out = [];
  let i = 0;
  for (let f = 0; f < 10 && i < rolls.length; f++) {
    if (rolls[i] === 10) {
      out.push(i + 2 < rolls.length ? 10 + rolls[i + 1] + rolls[i + 2] : null);
      i += 1;
    } else if (i + 1 < rolls.length) {
      const s = rolls[i] + rolls[i + 1];
      out.push(s === 10 ? (i + 2 < rolls.length ? 10 + rolls[i + 2] : null) : s);
      i += 2;
    } else {
      out.push(null);
      break;
    }
  }
  return out;
}

// the marks for each frame's boxes (X, /, -, digits)
function frameMarks(rolls) {
  const marks = [];
  let i = 0;
  for (let f = 0; f < 10; f++) {
    const m = [];
    if (f < 9) {
      if (i < rolls.length) {
        if (rolls[i] === 10) { m.push('', 'X'); i += 1; }
        else {
          m.push(rolls[i] === 0 ? '-' : String(rolls[i]));
          if (i + 1 < rolls.length) m.push(rolls[i] + rolls[i + 1] === 10 ? '/' : rolls[i + 1] === 0 ? '-' : String(rolls[i + 1]));
          i += 2;
        }
      }
    } else {
      // tenth frame: up to three balls
      let prev = null;
      for (let k = 0; k < 3 && i < rolls.length; k++, i++) {
        const v = rolls[i];
        if (v === 10 && (prev === null || prev === 10 || prev === 'spare')) { m.push('X'); prev = 10; }
        else if (prev !== null && prev !== 10 && prev !== 'spare' && prev + v === 10) { m.push('/'); prev = 'spare'; }
        else { m.push(v === 0 ? '-' : String(v)); prev = v; }
      }
    }
    marks.push(m);
  }
  return marks;
}

// a pin, drawn once into its own canvas and stretched as needed
function makePinSprite() {
  const c = document.createElement('canvas');
  const w = 60;
  const h = 188;
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const prof = [[0, 0.44], [0.12, 0.8], [0.27, 1], [0.42, 0.82], [0.58, 0.4], [0.66, 0.42], [0.8, 0.56], [0.92, 0.42], [1, 0]];
  const half = w / 2 - 1;
  const pt = (u, k, side) => [w / 2 + side * half * k, h - 1 - u * (h - 2)];
  g.beginPath();
  let [x0, y0] = pt(prof[0][0], prof[0][1], -1);
  g.moveTo(x0, y0);
  for (let i = 1; i < prof.length; i++) {
    const [ux, uy] = pt((prof[i - 1][0] + prof[i][0]) / 2, (prof[i - 1][1] + prof[i][1]) / 2, -1);
    const [cx, cy] = pt(prof[i - 1][0], prof[i - 1][1], -1);
    if (i > 1) g.quadraticCurveTo(cx, cy, ux, uy);
    else g.lineTo(ux, uy);
  }
  g.lineTo(w / 2, 1);
  for (let i = prof.length - 1; i > 0; i--) {
    const [ux, uy] = pt((prof[i - 1][0] + prof[i][0]) / 2, (prof[i - 1][1] + prof[i][1]) / 2, 1);
    const [cx, cy] = pt(prof[i][0], prof[i][1], 1);
    if (i < prof.length - 1) g.quadraticCurveTo(cx, cy, ux, uy);
    else g.lineTo(ux, uy);
  }
  [x0, y0] = pt(0, 0.44, 1);
  g.lineTo(x0, y0);
  g.closePath();
  const body = g.createLinearGradient(0, 0, w, 0);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.55, '#f2f0f7');
  body.addColorStop(1, '#a9a6bf');
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = '#e8323c';
  g.fillRect(0, h * (1 - 0.65), w, h * 0.035);
  g.fillRect(0, h * (1 - 0.59), w, h * 0.035);
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(w * 0.22, h * 0.1, w * 0.12, h * 0.75);
  g.restore();
  return c;
}

export default class BowlGame {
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
    this.camY = -40;
    this.sprite = makePinSprite();
    this.banner = null;
    this.swipe = null;
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    const best = env.store.get('best.bowl', null);
    env.hud.set([['frame', 'Frame', '1/10'], ['score', 'Score', 0], ['best', 'Best', best ? best.score : 0]]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(window, 'pointermove', (e) => this.move(e));
    this.on(window, 'pointerup', (e) => this.up(e));
    this.on(window, 'pointercancel', () => { this.swipe = null; });
    this.resize();
    this.newGame();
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
    this.swipe = null;
    if (this.state === 'aim' || this.state === 'rolling' || this.state === 'result') {
      this.resumeTo = this.state;
      this.state = 'paused';
    }
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `Frame ${Math.min(10, this.frameIdx + 1)}`,
        title: 'Paused',
        buttons: [
          { label: 'Resume', primary: true, action: () => { this.state = this.resumeTo || 'aim'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    this.cx = w / 2;
    this.K = Math.min(w * 0.98, 520) / (2 * (LW + GUT) + 2);
    this.cardH = 52;
    this.nearY = h + 6;
    this.farY = this.cardH + Math.max(92, h * 0.17);
  }

  /* ---------- flow ---------- */
  newGame() {
    this.rolls = [];
    this.frameIdx = 0;
    this.ballInFrame = 0;
    this.strikes = 0;
    this.spares = 0;
    this.lastX = 0;
    this.rackPins(true);
    this.setupBall();
    this.syncHud();
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Ten frames',
      title: 'Strike Lane',
      steps: [
        'Drag <b>sideways</b> to line the ball up.',
        '<b>Swipe up</b> to bowl. The angle of your swipe aims it and a faster swipe rolls it harder.',
        '<b>Curve your swipe</b> to spin the ball. It hooks late, toward the way you curved.',
      ],
      buttons: [{ label: 'Bowl', primary: true, action: () => { this.state = 'aim'; } }],
    });
  }

  rackPins(all) {
    if (all) {
      this.pins = PIN_SPOTS.map(([x, y], i) => ({ i, x, y, vx: 0, vy: 0, down: false, gone: false, fallA: 0, fallT: 0, wob: 0, born: this.t }));
    } else {
      this.pins = this.pins.filter((p) => !p.down);
      for (const p of this.pins) { p.vx = 0; p.vy = 0; }
    }
  }

  setupBall() {
    this.ball = { x: this.lastX, y: 0, vx: 0, vy: 0, hook: 0, rolling: false, gutter: false, pit: false, spin: 0, hit: false };
    this.standingAtStart = this.pins.filter((p) => !p.down).length;
    this.settle = 0;
  }

  syncHud() {
    const { hud } = this.env;
    const scores = frameScores(this.rolls);
    let total = 0;
    for (const s of scores) if (s !== null) total += s;
    this.total = total;
    hud.update('frame', `${Math.min(10, this.frameIdx + 1)}/10`);
    hud.update('score', total, true);
  }

  /* ---------- input ---------- */
  local(e) {
    const r = this.env.stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.state !== 'aim') return;
    const p = this.local(e);
    this.swipe = { id: e.pointerId, pts: [{ x: p.x, y: p.y, t: performance.now() }], x0: p.x, y0: p.y, bx: this.ball.x, throwAt: -1 };
  }

  move(e) {
    const sw = this.swipe;
    if (!sw || e.pointerId !== sw.id || this.state !== 'aim') return;
    const p = this.local(e);
    sw.pts.push({ x: p.x, y: p.y, t: performance.now() });
    if (sw.throwAt < 0) {
      if (sw.y0 - p.y > 22) {
        sw.throwAt = Math.max(0, sw.pts.length - 2);
      } else {
        // still lining up: the ball follows the finger sideways
        const k = this.proj(0, this.ball.y)[2];
        const nx = clamp(sw.bx + (p.x - sw.x0) / k, -LW + BR, LW - BR);
        if (Math.abs(nx - this.ball.x) > 0.6) this.env.sfx.tick(false);
        this.ball.x = nx;
      }
    }
  }

  up(e) {
    const sw = this.swipe;
    if (!sw || e.pointerId !== sw.id) return;
    this.swipe = null;
    if (this.state !== 'aim' || sw.throwAt < 0) return;
    const end = this.local(e);
    sw.pts.push({ x: end.x, y: end.y, t: performance.now() });
    const pts = sw.pts.slice(sw.throwAt);
    const a = pts[0];
    const b = pts[pts.length - 1];
    const dx = b.x - a.x;
    const dy = a.y - b.y;
    const len = Math.hypot(dx, dy);
    if (dy < 50) return;
    // pace comes from the last moment of the swipe, so a pause before the flick doesn't matter
    let k = pts.length - 1;
    while (k > 0 && b.t - pts[k - 1].t < 160) k--;
    if (k === pts.length - 1 && k > 0) k--;
    const c = pts[k];
    const recent = Math.hypot(b.x - c.x, b.y - c.y);
    const dur = Math.max(0.016, (b.t - c.t) / 1000);
    // curvature: how far the path bulges to one side of the straight line, relative to its length
    let dev = 0;
    for (const p of pts) {
      const d = ((p.x - a.x) * dy - (a.y - p.y) * dx) / len; // > 0 when the path bulges right
      if (Math.abs(d) > Math.abs(dev)) dev = d;
    }
    const ang = clamp(Math.atan2(dx, dy) * 0.08, -0.05, 0.05);
    const speed = clamp(200 + (recent / dur) * 0.09, 240, 390);
    const hook = clamp((-dev / len) * 9, -1, 1);
    this.release(ang, speed, Math.abs(hook) < 0.08 ? 0 : hook);
  }

  release(ang, speed, hook) {
    const b = this.ball;
    b.vx = Math.sin(ang) * speed;
    b.vy = Math.cos(ang) * speed;
    b.hook = hook;
    b.rolling = true;
    this.lastX = b.x;
    this.state = 'rolling';
    this.rollT = 0;
    this.env.sfx.roll(clamp((speed - 240) / 150, 0, 1));
    this.env.haptic('medium');
  }

  /* ---------- loop ---------- */
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    if (this.state === 'rolling') {
      this.rollT += dt;
      let n = Math.round(dt / SUB);
      while (n-- > 0) this.physics(SUB);
      for (const p of this.pins) if (p.down && p.fallT < 1) p.fallT = Math.min(1, p.fallT + dt / 0.28);
      const b = this.ball;
      const moving = this.pins.some((p) => !p.gone && Math.hypot(p.vx, p.vy) > 4);
      const ballDone = b.pit || (!b.rolling);
      if (ballDone && !moving) this.settle += dt;
      else this.settle = 0;
      if (this.settle > 0.5 || this.rollT > 7.5) this.endRoll();
    }
    if (this.state === 'result') {
      this.resultT -= dt;
      if (this.resultT <= 0) this.advance();
    }
    for (const p of this.pins) if (p.wob > 0) p.wob = Math.max(0, p.wob - dt * 2.5);
    // the camera rides along with the ball
    let target = -40;
    if (this.state === 'rolling' || this.state === 'result') target = clamp(this.ball.y - 60, -40, L - 95);
    this.camY += (target - this.camY) * Math.min(1, dt * (this.state === 'aim' ? 3 : 4.5));
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > 1.6) this.banner = null;
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  physics(dt) {
    const b = this.ball;
    if (b.rolling) {
      if (!b.gutter) b.vx += b.hook * HOOK * smooth(L * 0.4, L * 0.86, b.y) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (b.hook * 6 + b.vx * 0.02) * dt;
      if (!b.gutter && Math.abs(b.x) > LW - 0.6 && b.y < L - 10) {
        b.gutter = true;
        b.vx = 0;
        this.env.sfx.gutter();
      }
      if (b.gutter) b.x = Math.sign(b.x) * (LW + GUT / 2);
      if (Math.abs(b.x) > LW + GUT - BR) { b.x = Math.sign(b.x) * (LW + GUT - BR); b.vx *= -0.3; }
      if (b.y > DECK_END + 6) { b.pit = true; b.rolling = false; }
    }
    for (const p of this.pins) {
      if (!p.down || p.gone) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 0) {
        const k = Math.max(0, sp - 30 * dt) / sp * Math.exp(-2 * dt);
        p.vx *= k;
        p.vy *= k;
      }
      // kickbacks on the sides of the deck
      if (Math.abs(p.x) > LW + GUT - PR && p.y > L - 30) {
        p.x = Math.sign(p.x) * (LW + GUT - PR);
        p.vx *= -0.5;
      }
      if (p.y > DECK_END + 4) p.gone = true;
    }
    // ball against pins
    if (b.rolling && !b.gutter && b.y > L - 20) {
      for (const p of this.pins) {
        if (p.gone) continue;
        const j = this.collide(b, MB, BR, p, MP, PR, 0.82);
        if (j > 0) {
          if (!b.hit) {
            b.hit = true;
            this.env.sfx.pins(Math.min(10, Math.hypot(b.vx, b.vy) / 30));
            this.env.haptic('heavy');
            this.shake.add(2.5);
          }
          this.knock(p);
        }
      }
    }
    // pins against pins
    const ps = this.pins;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.gone) continue;
      for (let k = i + 1; k < ps.length; k++) {
        const c = ps[k];
        if (c.gone || (!a.down && !c.down)) continue;
        const j = this.collide(a, MP, PR, c, MP, PR, 0.7);
        if (j > 0) {
          this.knock(a);
          this.knock(c);
        }
      }
    }
  }

  // a two-body bounce; standing pins only go down when pushed hard enough
  collide(a, ma, ra, c, mc, rc, e) {
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const min = ra + rc;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) return 0;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    const fixA = a.down === false && a !== this.ball;
    const fixC = c.down === false;
    const ima = fixA ? 0.25 / ma : 1 / ma;
    const imc = fixC ? 0.25 / mc : 1 / mc;
    const over = min - d;
    a.x -= nx * over * (ima / (ima + imc));
    a.y -= ny * over * (ima / (ima + imc));
    c.x += nx * over * (imc / (ima + imc));
    c.y += ny * over * (imc / (ima + imc));
    const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
    if (rv > 0) return 0;
    const j = (-(1 + e) * rv) / (1 / ma + 1 / mc);
    a.vx -= (j * nx) / ma;
    a.vy -= (j * ny) / ma;
    c.vx += (j * nx) / mc;
    c.vy += (j * ny) / mc;
    return j;
  }

  knock(p, depth = 0) {
    if (p.down || p === this.ball) return;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > KNOCK) {
      p.down = true;
      p.fallA = Math.atan2(p.vy, p.vx) + (Math.random() - 0.5) * 0.5;
      p.fallT = 0;
      if (this.ball.hit) this.env.sfx.pins(1);
      // a falling pin sweeps over whatever stands where it lands
      if (depth < 6) {
        const ex = Math.cos(p.fallA);
        const ey = Math.sin(p.fallA);
        for (const q of this.pins) {
          if (q.down || q.gone) continue;
          const u = clamp((q.x - p.x) * ex + (q.y - p.y) * ey, 0, PH);
          const d = Math.hypot(q.x - (p.x + ex * u), q.y - (p.y + ey * u));
          if (u > 2 && d < PR + 2.2) {
            const push = Math.max(KNOCK + 4, sp * 0.6);
            q.vx = ex * push + (q.x - p.x - ex * u) * 2;
            q.vy = ey * push + (q.y - p.y - ey * u) * 2;
            this.knock(q, depth + 1);
          }
        }
      }
    } else {
      // a nudge: it wobbles but stays up, and drifts back toward its spot
      p.vx = 0;
      p.vy = 0;
      p.wob = 1;
    }
  }

  endRoll() {
    const knocked = this.standingAtStart - this.pins.filter((p) => !p.down).length;
    for (const p of this.pins) if (p.down) { p.vx = 0; p.vy = 0; p.fallT = 1; }
    this.rolls.push(knocked);
    const { sfx, haptic } = this.env;
    const first = this.ballInFrame === 0;
    const tenth = this.frameIdx === 9;
    const freshRack = this.standingAtStart === 10;
    let label;
    let reset = false;
    let nextFrame = false;
    let over = false;
    const strike = knocked === 10 && freshRack;
    const spare = !strike && !freshRack && this.pins.every((p) => p.down);
    if (strike) {
      label = 'STRIKE!';
      this.strikes++;
      sfx.strike();
      haptic('success');
      this.celebrate('#ffd166');
    } else if (spare) {
      label = 'SPARE!';
      this.spares++;
      sfx.win();
      haptic('success');
      this.celebrate('#7ab8ff');
    } else if (knocked === 0) {
      label = this.ball.gutter ? 'Gutter ball' : 'Missed';
    } else {
      label = knocked === 1 ? '1 pin' : `${knocked} pins`;
      if (knocked >= 7 && first) label += '!';
    }
    if (!tenth) {
      if (strike || !first) { nextFrame = true; reset = true; }
    } else {
      // the tenth frame gives bonus balls after a strike or spare
      const r = this.rolls.slice(this.tenthStart);
      if (r.length === 1) {
        if (strike) reset = true;
      } else if (r.length === 2) {
        if (r[0] === 10) { if (this.pins.every((p) => p.down)) reset = true; }
        else if (r[0] + r[1] === 10) reset = true;
        else over = true;
      } else over = true;
    }
    this.banner = { text: label, t: 0, big: strike || spare };
    this.state = 'result';
    this.next = { over, nextFrame, reset };
    this.resultT = 1.5;
    this.syncHud();
  }

  // after the result banner: the next ball, the next frame, or the end of the game
  advance() {
    const { over, nextFrame, reset } = this.next;
    if (over) { this.finish(); return; }
    if (nextFrame) {
      this.frameIdx++;
      this.ballInFrame = 0;
      if (this.frameIdx === 9) this.tenthStart = this.rolls.length;
    } else {
      this.ballInFrame++;
    }
    this.rackPins(reset);
    this.setupBall();
    this.syncHud();
    this.state = 'aim';
  }

  celebrate(color) {
    const [x, y] = this.proj(0, L + 12);
    this.fx.burst(x, y - 20, { count: 40, colors: [color, '#ffffff', '#ff8fb8'], speed: 320, life: 0.9, size: 5, gravity: 300, shape: 'square' });
  }

  finish() {
    const { store, sfx, overlay, hud } = this.env;
    this.state = 'over';
    const score = this.total;
    const best = store.get('best.bowl', null);
    const isBest = score > 0 && (!best || score > best.score);
    if (isBest) {
      store.set('best.bowl', { score, strikes: this.strikes });
      hud.update('best', score, true);
    }
    this.overTimer = setTimeout(() => {
      if (isBest) sfx.win();
      overlay.show({
        kicker: score === 300 ? 'A perfect game!' : 'Game over',
        title: isBest ? 'New record!' : `${score} points`,
        badge: isBest ? 'Personal best' : '',
        html: this.cardHtml(),
        stats: [
          ['Score', score],
          ['Strikes', this.strikes],
          ['Spares', this.spares],
          ['Best game', isBest ? score : best ? best.score : 0],
        ],
        buttons: [
          { label: 'New game', primary: true, action: () => { this.newGame(); this.state = 'aim'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 300);
  }

  cardHtml() {
    const marks = frameMarks(this.rolls);
    const scores = frameScores(this.rolls);
    let run = 0;
    const cells = marks.map((m, f) => {
      if (scores[f] !== null && scores[f] !== undefined) run += scores[f];
      return `<div class="bowl-f"><i>${m.filter(Boolean).join(' ') || '&nbsp;'}</i><b>${scores[f] !== null && scores[f] !== undefined ? run : ''}</b></div>`;
    });
    return `<div class="bowl-card">${cells.join('')}</div>`;
  }

  /* ---------- drawing ---------- */
  // world (x across, y down the lane) to screen: [x, y, pixels per inch]
  proj(x, y) {
    const depth = 1 + (y - this.camY) / D0;
    const k = 1 / Math.max(0.15, depth);
    return [this.cx + x * this.K * k, this.horizon + (this.nearY - this.horizon) * k, this.K * k];
  }

  quad(ctx, x0, x1, y0, y1) {
    const a = this.proj(x0, y0);
    const b = this.proj(x1, y0);
    const c = this.proj(x1, y1);
    const d = this.proj(x0, y1);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.closePath();
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    const fk = 1 / (1 + (FAR - this.camY) / D0);
    this.horizon = (this.farY - this.nearY * fk) / (1 - fk);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b0820');
    bg.addColorStop(1, '#1a1238');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    const yNear = this.camY - 30;

    // the lanes either side, dimmer
    for (const off of [-1, 1]) {
      const ox = off * (2 * (LW + GUT) + 6);
      ctx.fillStyle = '#5a3d26';
      this.quad(ctx, ox - LW, ox + LW, yNear, DECK_END);
      ctx.fill();
      ctx.fillStyle = '#1c1830';
      this.quad(ctx, ox - LW - GUT, ox - LW, yNear, DECK_END);
      ctx.fill();
      this.quad(ctx, ox + LW, ox + LW + GUT, yNear, DECK_END);
      ctx.fill();
    }
    // the masking unit over the pins
    const [, pitY, pk] = this.proj(0, FAR);
    const maskBot = pitY - 26 * pk * VERT;
    const mg = ctx.createLinearGradient(0, this.cardH, 0, maskBot);
    mg.addColorStop(0, '#2a1d5e');
    mg.addColorStop(1, '#3b2a80');
    ctx.fillStyle = mg;
    ctx.fillRect(0, this.cardH, w, maskBot - this.cardH);
    const band = Math.min(18, (maskBot - this.cardH) * 0.3);
    const lights = ['#ff5d8f', '#ffd166', '#5ee0a0', '#7ab8ff'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = lights[i];
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(this.t * 2 + i);
      ctx.fillRect(0, maskBot - band + (i * band) / 4, w, band / 4 - 1);
    }
    ctx.globalAlpha = 1;
    ctx.font = `900 ${Math.round(clamp((maskBot - this.cardH) * 0.28, 12, 22))}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('STRIKE LANE', w / 2, (this.cardH + maskBot - band) / 2);
    ctx.fillStyle = '#05030f';
    ctx.fillRect(0, maskBot, w, pitY - maskBot + 2);

    // gutters
    for (const sgn of [-1, 1]) {
      const gx0 = sgn < 0 ? -LW - GUT : LW;
      const gg = ctx.createLinearGradient(this.proj(gx0, 0)[0], 0, this.proj(gx0 + GUT, 0)[0], 0);
      gg.addColorStop(0, '#2a2640');
      gg.addColorStop(0.5, '#151226');
      gg.addColorStop(1, '#2a2640');
      ctx.fillStyle = gg;
      this.quad(ctx, gx0, gx0 + GUT, yNear, DECK_END);
      ctx.fill();
    }
    // lane surface: approach, lane, pin deck
    const lane = ctx.createLinearGradient(0, this.proj(0, yNear)[1], 0, this.proj(0, DECK_END)[1]);
    lane.addColorStop(0, '#e9b97a');
    lane.addColorStop(1, '#c98a4c');
    ctx.fillStyle = lane;
    this.quad(ctx, -LW, LW, yNear, DECK_END);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,215,0.22)';
    this.quad(ctx, -LW, LW, L - 8, DECK_END);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,200,0.18)';
    this.quad(ctx, -LW, LW, yNear, 0);
    ctx.fill();
    // boards
    ctx.strokeStyle = 'rgba(120,70,30,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 13; i++) {
      const x = -LW + (i * 2 * LW) / 13;
      const a = this.proj(x, yNear);
      const b = this.proj(x, DECK_END);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
    // a soft shine down the middle
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    this.quad(ctx, -6, 6, yNear, DECK_END);
    ctx.fill();
    // foul line, dots and arrows
    ctx.fillStyle = '#2a1a4a';
    this.quad(ctx, -LW, LW, -0.6, 0.6);
    ctx.fill();
    ctx.fillStyle = 'rgba(40,20,70,0.7)';
    for (let n = 1; n <= 7; n++) {
      const x = -LW + (n * 5 * 2 * LW) / 39;
      const [dx, dy, dk] = this.proj(x, 44);
      ctx.beginPath();
      ctx.ellipse(dx, dy, 0.6 * dk, 0.35 * dk, 0, 0, TAU);
      ctx.fill();
      const tip = this.proj(x, 128);
      const l = this.proj(x - 1.1, 118);
      const r = this.proj(x + 1.1, 118);
      ctx.beginPath();
      ctx.moveTo(tip[0], tip[1]);
      ctx.lineTo(r[0], r[1]);
      ctx.lineTo(l[0], l[1]);
      ctx.closePath();
      ctx.fill();
    }
    // pin spots
    ctx.fillStyle = 'rgba(60,30,20,0.3)';
    for (const [x, y] of PIN_SPOTS) {
      const [sx, sy, sk] = this.proj(x, y);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 1.2 * sk, 0.6 * sk, 0, 0, TAU);
      ctx.fill();
    }
    // the side boards of the deck
    for (const sgn of [-1, 1]) {
      const x = sgn * (LW + GUT);
      const a = this.proj(x, L - 30);
      const b = this.proj(x, DECK_END);
      ctx.fillStyle = '#2b2350';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(b[0], b[1] - 9 * b[2] * VERT);
      ctx.lineTo(a[0], a[1] - 9 * a[2] * VERT);
      ctx.closePath();
      ctx.fill();
    }

    // aiming guide while lining up
    const b = this.ball;
    if (this.state === 'aim') {
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      const a1 = this.proj(b.x, 10);
      const a2 = this.proj(b.x, L - 20);
      ctx.beginPath();
      ctx.moveTo(a1[0], a1[1]);
      ctx.lineTo(a2[0], a2[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // pins and ball, far ones first
    const items = this.pins.filter((p) => !p.gone).map((p) => ({ y: p.y, p }));
    if (!b.pit) items.push({ y: b.y, ball: true });
    items.sort((m, n) => n.y - m.y);
    for (const it of items) {
      if (it.ball) this.drawBall(b);
      else this.drawPin(it.p);
    }
    ctx.restore();

    this.drawCard();
    this.fx.draw(ctx);

    // result banner
    if (this.banner) {
      const k = this.banner.t;
      const s = easeOutCubic(clamp(k / 0.25, 0, 1));
      const fade = clamp((1.6 - k) / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(w / 2, h * 0.42);
      ctx.scale(0.6 + 0.4 * s, 0.6 + 0.4 * s);
      ctx.font = `900 ${this.banner.big ? 46 : 30}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(20,10,50,0.75)';
      ctx.strokeText(this.banner.text, 0, 0);
      ctx.fillStyle = this.banner.big ? '#ffd166' : '#ffffff';
      ctx.fillText(this.banner.text, 0, 0);
      ctx.restore();
    }
    if (this.state === 'aim' && this.rolls.length === 0) {
      ctx.font = `800 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.3 * Math.sin(this.t * 4)})`;
      ctx.fillText('Drag sideways to line up, then swipe up', w / 2, h * 0.58);
    }
  }

  drawPin(p) {
    const { ctx } = this;
    const [bx, by, k] = this.proj(p.x, p.y);
    const wpx = 4.8 * k;
    const hpx = PH * k * VERT;
    if (!p.down) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(bx + 1.5 * k, by, 2.6 * k, 1.1 * k, 0, 0, TAU);
      ctx.fill();
      const pop = clamp((this.t - p.born) / 0.3, 0, 1);
      const wob = Math.sin(this.t * 40) * p.wob * 0.12;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(wob);
      ctx.globalAlpha = pop;
      ctx.drawImage(this.sprite, -wpx / 2, -hpx * pop, wpx, hpx * pop);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    // falling or lying: stretch the sprite from its base toward where its head lands
    const hx = p.x + Math.cos(p.fallA) * PH * 0.9;
    const hy = p.y + Math.sin(p.fallA) * PH * 0.9;
    const [lx, ly] = this.proj(hx, hy);
    const t = easeOutCubic(p.fallT);
    const tx = lerp(bx, lx, t);
    const ty = lerp(by - hpx, ly, t);
    const len = Math.hypot(tx - bx, ty - by);
    if (len < 1) return;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(ty - by, tx - bx) + Math.PI / 2);
    ctx.drawImage(this.sprite, -wpx / 2, -len, wpx, len);
    ctx.restore();
  }

  drawBall(b) {
    const { ctx } = this;
    const [sx, sy, k] = this.proj(b.x, b.y);
    const r = BR * k;
    const cy = sy - r * (b.gutter ? 0.55 : 0.92);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.05, r * 0.4, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(sx - r * 0.35, cy - r * 0.4, r * 0.1, sx, cy, r);
    g.addColorStop(0, '#9fb6ff');
    g.addColorStop(0.5, '#4a5ee0');
    g.addColorStop(1, '#1f2477');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, cy, r, 0, TAU);
    ctx.fill();
    // a swirl and the finger holes, turning with the spin
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, cy, r, 0, TAU);
    ctx.clip();
    ctx.translate(sx, cy);
    ctx.rotate(b.spin);
    ctx.strokeStyle = 'rgba(255,120,200,0.45)';
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.arc(-r * 0.2, r * 0.1, r * 0.75, -0.4, 1.9);
    ctx.stroke();
    ctx.fillStyle = '#0c0a24';
    for (const [hx, hy, hr] of [[-0.22, -0.3, 0.13], [0.16, -0.32, 0.13], [-0.02, 0.18, 0.16]]) {
      ctx.beginPath();
      ctx.arc(hx * r, hy * r, hr * r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.35, cy - r * 0.45, r * 0.3, r * 0.16, -0.5, 0, TAU);
    ctx.fill();
  }

  // the scorecard strip along the top
  drawCard() {
    const { ctx } = this;
    const { w } = this.view;
    const marks = frameMarks(this.rolls);
    const scores = frameScores(this.rolls);
    const pad = 6;
    const unit = (w - pad * 2) / 10.7;
    let x = pad;
    let run = 0;
    ctx.fillStyle = 'rgba(8,5,25,0.85)';
    ctx.fillRect(0, 0, w, this.cardH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let f = 0; f < 10; f++) {
      const bw = f === 9 ? unit * 1.7 : unit;
      const cur = f === this.frameIdx && this.state !== 'over';
      ctx.fillStyle = cur ? 'rgba(122,184,255,0.28)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      roundRectPath(ctx, x + 1, 5, bw - 2, this.cardH - 10, 6);
      ctx.fill();
      if (cur) {
        ctx.strokeStyle = '#7ab8ff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.font = `800 8px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText(String(f + 1), x + bw / 2, 11);
      const m = marks[f];
      const slots = f === 9 ? 3 : 2;
      ctx.font = `900 11px ${FONT}`;
      for (let k = 0; k < slots; k++) {
        const v = m[k] ?? '';
        if (!v) continue;
        ctx.fillStyle = v === 'X' ? '#ffd166' : v === '/' ? '#7ab8ff' : '#ffffff';
        ctx.fillText(v, x + 1 + ((bw - 2) * (k + 0.5)) / slots, 23);
      }
      if (scores[f] !== null && scores[f] !== undefined) {
        run += scores[f];
        ctx.font = `900 12px ${FONT}`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(run), x + bw / 2, 38);
      }
      x += bw;
    }
  }
}
