// echo.js — Echo
// Six singing crystals sit in a ring. Watch and listen as they light up, then play the same sequence back.
// Every round adds one more note. A mistake costs a life and replays the round.
import { TAU, clamp, FONT, createLoop, Particles, Shake } from './core.js';

const PADS = [
  { color: '#ff5d73', hi: '#ffc2cb' },
  { color: '#ff9f43', hi: '#ffd9b0' },
  { color: '#ffd93d', hi: '#fff3b8' },
  { color: '#4ade80', hi: '#c4f7d8' },
  { color: '#38bdf8', hi: '#c0ecff' },
  { color: '#a78bfa', hi: '#e3d9ff' },
];
const LIVES = 3;
const hearts = (n) => '♥'.repeat(n) + '♡'.repeat(Math.max(0, LIVES - n));

export default class EchoGame {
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
    this.glow = PADS.map(() => 0);
    this.hold = PADS.map(() => 0);
    this.ripples = [];
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    const best = env.store.get('best.echo', null);
    env.hud.set([['round', 'Round', 1], ['lives', 'Lives', hearts(LIVES)], ['best', 'Best', best ? best.score : 0]]);
    this.on(env.stage, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const r = env.stage.getBoundingClientRect();
      const i = this.padAt(e.clientX - r.left, e.clientY - r.top);
      if (i >= 0) this.press(i);
    });
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open || e.repeat) return;
      const n = Number(e.key);
      if (n >= 1 && n <= PADS.length) this.press(n - 1);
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
    if (this.state === 'show' || this.state === 'input' || this.state === 'wait') {
      this.pausedFrom = this.state;
      this.state = 'paused';
    }
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `Round ${this.seq.length}`,
        title: 'Paused',
        buttons: [
          {
            label: 'Resume',
            primary: true,
            // between rounds: carry on; otherwise replay the round so it's fresh in your ears
            action: () => { if (this.pausedFrom === 'wait' && this.after) this.state = 'wait'; else this.beginShow(0.6); },
          },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    this.cx = w / 2;
    this.cy = h * 0.5;
    this.R = Math.max(70, Math.min(w * 0.34, h * 0.3));
    this.padR = this.R * 0.39;
    this.pos = PADS.map((_, i) => {
      const a = -Math.PI / 2 + (i / PADS.length) * TAU;
      return { x: this.cx + Math.cos(a) * this.R, y: this.cy + Math.sin(a) * this.R };
    });
  }

  /* ---------- flow ---------- */
  reset() {
    this.seq = [];
    this.lives = LIVES;
    this.score = 0;
    this.mistakes = 0;
    this.idx = 0;
    this.addNote();
    this.syncHud();
  }

  addNote() {
    let n;
    do {
      n = Math.floor(Math.random() * PADS.length);
    } while (this.seq.length >= 2 && n === this.seq[this.seq.length - 1] && n === this.seq[this.seq.length - 2]);
    this.seq.push(n);
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Watch, listen, repeat',
      title: 'Echo',
      steps: [
        'Watch the crystals light up and listen to their notes.',
        'Then tap them back <b>in the same order</b>.',
        'Each round adds one note. A slip costs a life and replays the round. Every 10 rounds wins a life back.',
      ],
      buttons: [{ label: 'Start', primary: true, action: () => this.beginShow(0.6) }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('round', this.seq.length, true);
    hud.update('lives', hearts(this.lives));
    hud.warn('lives', this.lives === 1);
  }

  timing() {
    const on = Math.max(0.2, 0.5 - this.seq.length * 0.018);
    return { on, gap: on * 0.5 };
  }

  beginShow(delay) {
    const { on, gap } = this.timing();
    this.state = 'show';
    this.idx = 0;
    this.clock = 0;
    this.events = this.seq.map((pad, i) => ({ at: delay + i * (on + gap), pad, done: false }));
    this.showEnd = delay + this.seq.length * (on + gap) - gap * 0.5;
    this.onTime = on;
    this.shown = 0;
  }

  light(i, hold) {
    this.glow[i] = 1;
    this.hold[i] = hold;
    const p = this.pos[i];
    this.ripples.push({ x: p.x, y: p.y, t: 0, color: PADS[i].color });
    this.env.sfx.echo(i);
  }

  padAt(x, y) {
    let best = -1;
    let bd = this.padR * 1.2;
    this.pos.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  press(i) {
    if (this.state !== 'input') return;
    const { sfx, haptic } = this.env;
    const want = this.seq[this.idx];
    if (i === want) {
      this.light(i, 0.16);
      haptic('light');
      this.idx++;
      if (this.idx === this.seq.length) this.roundDone();
      return;
    }
    // wrong crystal
    this.mistakes++;
    this.lives--;
    sfx.wrong();
    haptic('error');
    this.shake.add(9);
    this.wrongPad = { i, want, t: 0 };
    this.syncHud();
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    this.state = 'wait';
    this.after = { t: 1.2, then: () => { this.env.toast('Listen again…'); this.beginShow(0.3); } };
  }

  roundDone() {
    const { sfx, haptic } = this.env;
    this.score = this.seq.length;
    this.state = 'wait';
    haptic('success');
    const n = this.seq.length;
    this.fx.text(n % 5 === 0 ? `${n} in a row!` : 'Nice!', this.cx, this.cy - this.R * 1.55, { color: '#ffffff', size: 22 });
    this.fx.burst(this.cx, this.cy, { count: 24, colors: PADS.map((p) => p.hi), speed: 260, life: 0.7, size: 4, gravity: 0, shape: 'square' });
    if (n % 5 === 0) sfx.win();
    let bonus = false;
    if (n % 10 === 0 && this.lives < LIVES) {
      this.lives++;
      bonus = true;
    }
    this.after = {
      t: 0.9,
      then: () => {
        if (bonus) this.env.toast('Bonus life! ♥');
        this.addNote();
        this.syncHud();
        this.beginShow(0.35);
      },
    };
  }

  gameOver() {
    const { store, sfx, overlay } = this.env;
    this.state = 'over';
    const score = this.score;
    const best = store.get('best.echo', null);
    const isBest = score > 0 && (!best || score > best.score);
    if (isBest) {
      store.set('best.echo', { score });
      this.env.hud.update('best', score, true);
    }
    this.overTimer = setTimeout(() => {
      if (this.state !== 'over') return;
      if (isBest) sfx.win();
      else sfx.lose();
      overlay.show({
        kicker: `Round ${this.seq.length}`,
        title: isBest ? 'New record!' : 'Out of echoes',
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Longest sequence', `${score} notes`],
          ['Record', `${isBest ? score : best ? best.score : 0} notes`],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => { this.reset(); this.beginShow(0.5); } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 1100);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    if (this.state === 'show') {
      this.clock += dt;
      for (const ev of this.events) {
        if (!ev.done && this.clock >= ev.at) {
          ev.done = true;
          this.shown++;
          this.light(ev.pad, this.onTime);
          this.env.haptic('tick');
        }
      }
      if (this.clock >= this.showEnd) {
        this.state = 'input';
        this.idx = 0;
      }
    } else if (this.state === 'wait' && this.after) {
      this.after.t -= dt;
      if (this.after.t <= 0) {
        const fn = this.after.then;
        this.after = null;
        fn();
      }
    }
    for (let i = 0; i < PADS.length; i++) {
      if (this.hold[i] > 0) this.hold[i] -= dt;
      else this.glow[i] = Math.max(0, this.glow[i] - dt * 5);
    }
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 0.9);
    if (this.wrongPad) {
      this.wrongPad.t += dt;
      if (this.wrongPad.t > 1.1) this.wrongPad = null;
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    const { cx, cy, R, padR } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#2a1660');
    bg.addColorStop(0.55, '#150b35');
    bg.addColorStop(1, '#090518');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // twinkling stars and a slow dotted orbit around the crystals
    for (let i = 0; i < 70; i++) {
      const hx = Math.sin(i * 91.7) * 43758.5453;
      const hy = Math.sin(i * 47.3 + 7) * 23421.631;
      const sx = (hx - Math.floor(hx)) * w;
      const sy = (hy - Math.floor(hy)) * h;
      const tw = 0.25 + 0.55 * Math.abs(Math.sin(this.t * (0.6 + (i % 5) * 0.2) + i));
      ctx.fillStyle = `rgba(220,205,255,${tw * 0.7})`;
      const sz = i % 7 === 0 ? 2 : 1.2;
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.fillStyle = 'rgba(196,161,255,0.22)';
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * TAU + this.t * 0.05;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * R * 1.42, cy + Math.sin(a) * R * 1.42, 1.6, 0, TAU);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);

    // ripples
    for (const r of this.ripples) {
      const k = r.t / 0.9;
      ctx.globalAlpha = (1 - k) * 0.6;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, padR * (1 + k * 1.6), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // ring
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.stroke();

    // crystals, each sitting in a dark socket
    PADS.forEach((pad, i) => {
      const p = this.pos[i];
      const g = this.glow[i];
      const r = padR * (1 + g * 0.08);
      ctx.fillStyle = 'rgba(5,2,20,0.5)';
      this.gem(p.x, p.y + padR * 0.06, padR * 1.13, i);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (g > 0) {
        const halo = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 2);
        halo.addColorStop(0, this.alpha(pad.color, 0.55 * g));
        halo.addColorStop(1, this.alpha(pad.color, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(p.x - r * 2, p.y - r * 2, r * 4, r * 4);
      }
      const body = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
      body.addColorStop(0, g > 0.05 ? pad.hi : this.alpha(pad.hi, 0.55));
      body.addColorStop(1, g > 0.05 ? pad.color : this.alpha(pad.color, 0.38));
      ctx.fillStyle = body;
      this.gem(p.x, p.y, r, i);
      ctx.fill();
      ctx.strokeStyle = this.alpha('#ffffff', 0.2 + g * 0.6);
      ctx.lineWidth = 1.5 + g * 1.5;
      ctx.stroke();
      // cut facets: an inner hexagon joined to the outer corners
      const rot = (i / PADS.length) * TAU + Math.PI / 6;
      ctx.strokeStyle = `rgba(255,255,255,${0.1 + g * 0.3})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = rot + (k / 6) * TAU;
        const ix = p.x + Math.cos(a) * r * 0.5;
        const iy = p.y + Math.sin(a) * r * 0.5;
        if (k) ctx.lineTo(ix, iy);
        else ctx.moveTo(ix, iy);
      }
      ctx.closePath();
      for (let k = 0; k < 6; k++) {
        const a = rot + (k / 6) * TAU;
        const rr = r * (k % 2 ? 0.94 : 1);
        ctx.moveTo(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.5);
        ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
      }
      ctx.stroke();
      // facet shine
      ctx.fillStyle = `rgba(255,255,255,${0.12 + g * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.28, p.y - r * 0.32, r * 0.28, r * 0.14, -0.6, 0, TAU);
      ctx.fill();
    });

    // a wrong tap shows which crystal was right
    if (this.wrongPad) {
      const k = this.wrongPad.t;
      const blink = Math.floor(k * 6) % 2 === 0;
      const p = this.pos[this.wrongPad.want];
      if (blink) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, padR * 1.22, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const q = this.pos[this.wrongPad.i];
      ctx.strokeStyle = `rgba(255,90,110,${1 - k / 1.1})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(q.x - padR * 0.35, q.y - padR * 0.35);
      ctx.lineTo(q.x + padR * 0.35, q.y + padR * 0.35);
      ctx.moveTo(q.x + padR * 0.35, q.y - padR * 0.35);
      ctx.lineTo(q.x - padR * 0.35, q.y + padR * 0.35);
      ctx.stroke();
    }

    // centre: round number, status and progress ring
    const cr = R * 0.46;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, TAU);
    ctx.fill();
    const n = this.seq.length;
    const done = this.state === 'show' ? this.shown : this.state === 'input' ? this.idx : this.state === 'wait' && !this.wrongPad ? n : this.idx;
    const segGap = n > 1 ? Math.min(0.12, TAU / n * 0.3) : 0;
    ctx.lineWidth = Math.max(4, cr * 0.1);
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + (i / n) * TAU + segGap / 2;
      const a1 = -Math.PI / 2 + ((i + 1) / n) * TAU - segGap / 2;
      ctx.strokeStyle = i < done ? (this.state === 'show' ? '#ffffff' : '#c4a1ff') : 'rgba(255,255,255,0.13)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr - ctx.lineWidth, a0, Math.max(a0 + 0.001, a1));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(cr * 0.62)}px ${FONT}`;
    ctx.fillText(String(n), cx, cy - cr * 0.1);
    const label = this.state === 'show' ? 'Watch' : this.state === 'input' ? 'Your turn' : this.state === 'wait' ? (this.wrongPad ? 'Oops' : 'Nice!') : this.state === 'over' ? 'Game over' : 'Ready';
    ctx.font = `800 ${Math.round(clamp(cr * 0.2, 11, 16))}px ${FONT}`;
    ctx.fillStyle = this.state === 'input' ? '#c4a1ff' : 'rgba(255,255,255,0.65)';
    ctx.fillText(label.toUpperCase(), cx, cy + cr * 0.38);
    ctx.restore();

    this.fx.draw(ctx);
  }

  // a six-sided crystal
  gem(x, y, r, i) {
    const { ctx } = this;
    const rot = (i / PADS.length) * TAU;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = rot + (k / 6) * TAU + Math.PI / 6;
      const rr = r * (k % 2 ? 0.94 : 1);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (k) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }

  alpha(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
}
