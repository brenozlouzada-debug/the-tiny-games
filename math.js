// math.js — Math Dash
// An equation flashes up: is it right or wrong? Tap ✓ or ✗ before the clock runs out. Right answers add a little
// time, wrong ones cost three seconds. Every five right answers the sums get harder: adding, taking away,
// times tables, bigger numbers, then dividing.
import { TAU, clamp, lerp, FONT, createLoop, Particles, Shake, roundRectPath, easeOutBack, easeOutCubic } from './core.js';

const TIME_MAX = 10;
const START_TIME = 10;
const WRONG_COST = 3;
const PER_LEVEL = 5;

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const LEVEL_NAMES = ['Warm up', 'Adding & taking away', 'Times tables', 'Bigger numbers', 'Dividing', 'Mixed bag', 'Brain burner'];

// one problem for this level: the numbers, the true answer and the answer shown (which may be wrong)
function makeProblem(level) {
  const kinds = [];
  const add = (k, w) => { for (let i = 0; i < w; i++) kinds.push(k); };
  if (level === 1) add('add1', 1);
  else if (level === 2) { add('add2', 3); add('sub2', 3); }
  else if (level === 3) { add('mul5', 4); add('add2', 1); add('sub2', 1); }
  else if (level === 4) { add('add3', 2); add('sub3', 2); add('mul9', 3); }
  else if (level === 5) { add('div9', 4); add('add3', 1); add('sub3', 1); add('mul9', 1); }
  else { add('add4', 2); add('sub4', 2); add('mul12', 2); add('div12', 2); }
  const kind = pick(kinds);
  let a;
  let b;
  let op;
  let ans;
  switch (kind) {
    case 'add1': a = ri(1, 9); b = ri(1, 9); op = '+'; break;
    case 'add2': a = ri(3, 12); b = ri(2, 9); op = '+'; break;
    case 'sub2': a = ri(6, 18); b = ri(1, Math.min(9, a - 1)); op = '−'; break;
    case 'add3': a = ri(11, 49); b = ri(3, 9); op = '+'; break;
    case 'sub3': a = ri(13, 50); b = ri(3, 9); op = '−'; break;
    case 'add4': a = ri(12, 69); b = ri(11, 29); op = '+'; break;
    case 'sub4': a = ri(31, 89); b = ri(11, a - 10); op = '−'; break;
    case 'mul5': a = ri(2, 5); b = ri(1, 10); op = '×'; break;
    case 'mul9': a = ri(2, 9); b = ri(2, 9); op = '×'; break;
    case 'mul12': a = ri(3, 12); b = ri(3, 12); op = '×'; break;
    case 'div9': b = ri(2, 9); ans = ri(2, 9); a = b * ans; op = '÷'; break;
    case 'div12': b = ri(3, 12); ans = ri(3, 12); a = b * ans; op = '÷'; break;
    default: a = 1; b = 1; op = '+';
  }
  if (op === '×' && Math.random() < 0.5) [a, b] = [b, a];
  if (op === '+') ans = a + b;
  else if (op === '−') ans = a - b;
  else if (op === '×') ans = a * b;
  const truth = Math.random() < 0.5;
  let shown = ans;
  if (!truth) {
    // a believable mistake: nearly right, a tens slip, swapped digits or a neighbouring times-table answer
    const c = [ans + 1, ans - 1, ans + 2, ans - 2];
    if (ans >= 10) c.push(ans + 10, ans - 10);
    const s = String(ans);
    if (s.length === 2 && s[0] !== s[1] && s[1] !== '0') c.push(Number(s[1] + s[0]));
    if (op === '×') c.push(a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b);
    if (op === '÷') c.push(ans + 1, ans - 1, b);
    const ok = c.filter((v) => v >= 0 && v !== ans);
    shown = pick(ok);
  }
  return { a, b, op, ans, shown, truth: shown === ans };
}

export default class MathGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles();
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1 };
    this.layer = document.createElement('canvas');
    this.state = 'intro';
    this.t = 0;
    this.cards = [];
    this.symbols = Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.9, v: 0.01 + Math.random() * 0.02, r: Math.random() * TAU, c: pick(['+', '−', '×', '÷', '=', '7', '3', '9']) }));
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  start() {
    const { env } = this;
    const best = env.store.get('best.math', null);
    env.hud.set([['score', 'Score', 0], ['level', 'Level', 1], ['best', 'Best', best ? best.score : 0]]);
    const c = env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="ink-bar">
        <button class="math-btn no" data-v="0" aria-label="It's wrong"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></button>
        <button class="math-btn yes" data-v="1" aria-label="It's right"><svg viewBox="0 0 24 24" width="32" height="32"><path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div>`;
    this.btns = [...c.querySelectorAll('.math-btn')];
    for (const b of this.btns) {
      this.on(b, 'pointerdown', (e) => {
        e.preventDefault();
        this.answer(b.dataset.v === '1');
      });
    }
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowright' || k === 'j' || k === 'y') this.answer(true);
      else if (k === 'arrowleft' || k === 'f' || k === 'n') this.answer(false);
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
    if (this.state === 'playing') this.state = 'paused';
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `${this.score} right so far`,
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
    this.renderStatic();
  }

  /* ---------- flow ---------- */
  reset() {
    this.score = 0;
    this.wrong = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.level = 1;
    this.time = START_TIME;
    this.cards = [];
    this.note = null;
    this.fx.clear();
    this.deal();
    this.syncHud();
  }

  showIntro() {
    this.state = 'intro';
    this.env.overlay.show({
      kicker: 'Right or wrong?',
      title: 'Math Dash',
      steps: [
        'A sum flashes up. Tap <b>✓</b> if it’s right or <b>✗</b> if it’s wrong.',
        'Right answers add time. A wrong answer costs <b>3 seconds</b>.',
        'Every 5 right answers, the sums get <b>harder</b>. Keep going until the clock runs out!',
      ],
      buttons: [{ label: 'Start', primary: true, action: () => { this.state = 'playing'; } }],
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('score', this.score, true);
    hud.update('level', this.level);
  }

  deal() {
    this.cards.push({ p: makeProblem(this.level), born: this.t, out: null, outT: 0, res: null, shakeT: 0 });
  }

  get card() {
    for (let i = this.cards.length - 1; i >= 0; i--) if (!this.cards[i].out) return this.cards[i];
    return null;
  }

  answer(saysTrue) {
    if (this.state !== 'playing') return;
    const c = this.card;
    if (!c) return;
    const { sfx, haptic } = this.env;
    const right = saysTrue === c.p.truth;
    const btn = this.btns[saysTrue ? 1 : 0];
    if (btn) {
      btn.classList.remove('flash');
      void btn.offsetWidth;
      btn.classList.add('flash');
    }
    const { w } = this.view;
    if (right) {
      this.score++;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const bonus = 0.9 + Math.min(this.level, 7) * 0.12;
      this.time = Math.min(TIME_MAX, this.time + bonus);
      c.res = 'right';
      c.out = 'up';
      sfx.right(this.streak);
      haptic('light');
      this.fx.burst(w / 2, this.cardY(), { count: 14, colors: ['#5ee0a0', '#ffd23f', '#ffffff'], speed: 260, life: 0.6, size: 5, gravity: 300 });
      this.fx.text(`+${bonus.toFixed(1)}s`, w - 56, 52, { color: '#5ee0a0', size: 16, life: 0.8 });
      if (this.streak > 0 && this.streak % 10 === 0) {
        this.env.toast(`${this.streak} in a row!`);
        sfx.powerup();
      }
      const lv = 1 + Math.floor(this.score / PER_LEVEL);
      if (lv > this.level) {
        this.level = lv;
        this.levelT = this.t;
        sfx.unlock();
        haptic('success');
        this.env.toast(`Level ${lv}: ${LEVEL_NAMES[Math.min(lv, LEVEL_NAMES.length) - 1]}`);
      }
      this.note = null;
    } else {
      this.wrong++;
      this.streak = 0;
      this.time = Math.max(0, this.time - WRONG_COST);
      c.res = 'wrong';
      c.out = 'down';
      sfx.nope();
      haptic('heavy');
      this.shake.add(6);
      this.fx.text(`−${WRONG_COST}s`, w - 56, 52, { color: '#ff6b7a', size: 18, life: 0.9 });
      const { a, b, op, ans, truth } = c.p;
      this.note = { head: truth ? 'That one was right:' : 'The answer was', text: `${a} ${op} ${b} = ${ans}`, t: this.t };
    }
    c.outT = this.t;
    this.syncHud();
    if (this.time <= 0) this.gameOver();
    else this.deal();
  }

  gameOver() {
    if (this.state !== 'playing') return;
    const { store, sfx, overlay, hud } = this.env;
    this.state = 'over';
    this.time = 0;
    const best = store.get('best.math', null);
    const isBest = this.score > 0 && (!best || this.score > best.score);
    if (isBest) {
      store.set('best.math', { score: this.score, streak: this.bestStreak, level: this.level });
      hud.update('best', this.score, true);
    }
    sfx.buzzer();
    this.overTimer = setTimeout(() => {
      if (isBest) sfx.win();
      overlay.show({
        kicker: 'Time’s up',
        title: isBest ? 'New record!' : `${this.score} right`,
        badge: isBest ? 'Personal best' : '',
        stats: [
          ['Right answers', this.score],
          ['Wrong answers', this.wrong],
          ['Best streak', this.bestStreak],
          ['Level reached', `${this.level} · ${LEVEL_NAMES[Math.min(this.level, LEVEL_NAMES.length) - 1]}`],
        ],
        buttons: [
          { label: 'Play again', primary: true, action: () => { this.reset(); this.state = 'playing'; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }, 650);
  }

  /* ---------- loop ---------- */
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    if (this.state === 'playing') {
      this.time = Math.max(0, this.time - dt);
      if (this.time <= 0) this.gameOver();
    }
    this.cards = this.cards.filter((c) => !c.out || this.t - c.outT < 0.5);
    for (const s of this.symbols) {
      s.y -= s.v * dt;
      s.r += dt * 0.2;
      if (s.y < -0.1) { s.y = 1.1; s.x = Math.random(); }
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  cardY() { return this.view.h * 0.43; }

  // dark graph paper, drawn once per size
  renderStatic() {
    const { w, h, dpr } = this.view;
    const L = this.layer;
    L.width = Math.max(1, Math.round(w * dpr));
    L.height = Math.max(1, Math.round(h * dpr));
    const g = L.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#142456');
    bg.addColorStop(1, '#0c1638');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const step = 22;
    for (let x = (w / 2) % step, i = 0; x < w; x += step, i++) {
      g.fillStyle = Math.round((x - w / 2) / step) % 5 === 0 ? 'rgba(140,180,255,0.13)' : 'rgba(140,180,255,0.055)';
      g.fillRect(Math.round(x), 0, 1, h);
    }
    for (let y = 0, i = 0; y < h; y += step, i++) {
      g.fillStyle = i % 5 === 0 ? 'rgba(140,180,255,0.13)' : 'rgba(140,180,255,0.055)';
      g.fillRect(0, Math.round(y), w, 1);
    }
    const glow = g.createRadialGradient(w / 2, h * 0.43, 10, w / 2, h * 0.43, Math.max(w, h) * 0.6);
    glow.addColorStop(0, 'rgba(255,210,63,0.12)');
    glow.addColorStop(1, 'rgba(255,210,63,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.layer, 0, 0, w, h);

    // drifting symbols
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of this.symbols) {
      ctx.save();
      ctx.translate(s.x * w, s.y * h);
      ctx.rotate(Math.sin(s.r) * 0.4);
      ctx.font = `900 ${Math.round(34 * s.s)}px ${FONT}`;
      ctx.fillStyle = 'rgba(180,205,255,0.07)';
      ctx.fillText(s.c, 0, 0);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    this.drawTimeBar();

    // level label
    const cy = this.cardY();
    const cw = Math.min(w - 48, 340);
    const ch = Math.min(180, h * 0.26);
    const pop = this.levelT ? 1 + 0.25 * Math.max(0, 1 - (this.t - this.levelT) / 0.4) : 1;
    ctx.save();
    ctx.translate(w / 2, cy - ch / 2 - 30);
    ctx.scale(pop, pop);
    ctx.font = `900 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    ctx.fillText(`LEVEL ${this.level} · ${LEVEL_NAMES[Math.min(this.level, LEVEL_NAMES.length) - 1].toUpperCase()}`, 0, 0);
    ctx.restore();
    // progress pips toward the next level
    const into = this.score % PER_LEVEL;
    for (let i = 0; i < PER_LEVEL; i++) {
      ctx.fillStyle = i < into ? '#ffd23f' : 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(w / 2 + (i - (PER_LEVEL - 1) / 2) * 14, cy - ch / 2 - 13, 3.5, 0, TAU);
      ctx.fill();
    }

    // cards: the ones leaving first, then the current one
    for (const c of this.cards) this.drawCard(c, cw, ch, cy);

    // streak and the correction after a mistake
    if (this.note && this.t - this.note.t < 2.2) {
      const a = clamp((2.2 - (this.t - this.note.t)) / 0.4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `800 14px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText(this.note.head, w / 2, cy + ch / 2 + 32);
      ctx.font = `900 22px ${FONT}`;
      ctx.fillStyle = '#5ee0a0';
      ctx.fillText(this.note.text, w / 2, cy + ch / 2 + 56);
      ctx.globalAlpha = 1;
    } else if (this.streak >= 3) {
      const k = 1 + 0.06 * Math.sin(this.t * 8);
      ctx.save();
      ctx.translate(w / 2, cy + ch / 2 + 40);
      ctx.scale(k, k);
      ctx.font = `900 20px ${FONT}`;
      ctx.fillStyle = '#ffb02e';
      ctx.fillText(`🔥 ${this.streak} in a row`, 0, 0);
      ctx.restore();
    }
    if (this.state === 'playing' && this.score === 0 && this.wrong === 0) {
      ctx.font = `800 14px ${FONT}`;
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.3 * Math.sin(this.t * 4)})`;
      ctx.fillText('Is it right? Tap ✓ or ✗ below', w / 2, h - 34);
    }
    ctx.restore();
    this.fx.draw(ctx);
  }

  drawTimeBar() {
    const { ctx } = this;
    const { w } = this.view;
    const x = 20;
    const y = 18;
    const bw = w - 40;
    const bh = 14;
    const k = clamp(this.time / TIME_MAX, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    roundRectPath(ctx, x, y, bw, bh, bh / 2);
    ctx.fill();
    if (k > 0) {
      const low = this.time < 3;
      const g = ctx.createLinearGradient(x, 0, x + bw, 0);
      if (low) {
        g.addColorStop(0, '#ff4d5e');
        g.addColorStop(1, '#ff8a6a');
      } else {
        g.addColorStop(0, '#ffb02e');
        g.addColorStop(1, '#ffe066');
      }
      ctx.fillStyle = g;
      ctx.globalAlpha = low ? 0.75 + 0.25 * Math.sin(this.t * 14) : 1;
      ctx.beginPath();
      roundRectPath(ctx, x, y, Math.max(bh, bw * k), bh, bh / 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      roundRectPath(ctx, x + 4, y + 2.5, Math.max(0, bw * k - 8), 3, 1.5);
      ctx.fill();
    }
    ctx.font = `900 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`${this.time.toFixed(1)} s`, x + 2, y + bh + 14);
    ctx.textAlign = 'center';
  }

  drawCard(c, cw, ch, cy) {
    const { ctx } = this;
    const { w } = this.view;
    const age = this.t - c.born;
    let x = w / 2;
    let y = cy;
    let rot = 0;
    let alpha = 1;
    let scale = 1;
    if (c.out) {
      const k = clamp((this.t - c.outT) / 0.45, 0, 1);
      const e = easeOutCubic(k);
      if (c.out === 'up') {
        x -= e * w * 0.9;
        y -= e * 60;
        rot = -e * 0.35;
      } else {
        const sh = Math.sin(k * 40) * (1 - k) * 12;
        x += sh;
        y += e * 140;
        rot = e * 0.12;
      }
      alpha = 1 - k;
    } else {
      const k = clamp(age / 0.28, 0, 1);
      x += (1 - easeOutBack(k)) * w * 0.8;
      scale = lerp(0.9, 1, easeOutCubic(k));
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    // shadow, paper, top band
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, -cw / 2 + 4, -ch / 2 + 10, cw, ch, 24);
    ctx.fill();
    const tint = c.res === 'right' ? '#d8ffe9' : c.res === 'wrong' ? '#ffe0e4' : '#fffdf4';
    ctx.fillStyle = tint;
    ctx.beginPath();
    roundRectPath(ctx, -cw / 2, -ch / 2, cw, ch, 24);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(60,110,220,0.12)';
    ctx.lineWidth = 1;
    for (let ly = -ch / 2 + 34; ly < ch / 2; ly += 22) {
      ctx.beginPath();
      ctx.moveTo(-cw / 2, ly);
      ctx.lineTo(cw / 2, ly);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,90,110,0.35)';
    ctx.fillRect(-cw / 2 + 26, -ch / 2, 2, ch);
    ctx.restore();
    // the equation
    const { a, b, op, shown } = c.p;
    const text = `${a} ${op} ${b} = ${shown}`;
    let size = 56;
    ctx.font = `900 ${size}px ${FONT}`;
    const tw = ctx.measureText(text).width;
    if (tw > cw - 56) {
      size = Math.floor((size * (cw - 56)) / tw);
      ctx.font = `900 ${size}px ${FONT}`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1a2350';
    ctx.fillText(text, 6, 4);
    // a stamp once answered
    if (c.res) {
      ctx.save();
      ctx.translate(cw / 2 - 40, -ch / 2 + 34);
      ctx.rotate(-0.25);
      ctx.strokeStyle = c.res === 'right' ? '#20b866' : '#e83a50';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, TAU);
      ctx.stroke();
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText(c.res === 'right' ? '✓' : '✗', 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }
}
