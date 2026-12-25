// toast.js — Toast Pop
// Nine toasters, one hungry café. Slices pop up pale and brown as you watch: tap them when they're golden.
// Too early wastes the slice, too late and it burns and sets off the smoke alarm. Bagels are worth more and
// brown faster. Sixty seconds on the clock, three alarms and the café closes early.
import { Game, TAU, clamp, rand, roundRectPath, fmt } from './kit.js';

const COLS = 3;
const ROWS = 3;
const TW = 96;
const TH = 92;
const GAP_X = 14;
const GAP_Y = 30;
const TOP = 150;
const LIVES = 3;
const TIME = 60;

// browning: 0 pale → 1 golden starts → GOLD_END burnt → SMOKE ruined
const GOLD_END = 1.55;
const SMOKE = 2.2;

const lerpC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const toastColor = (b) => {
  const pale = [250, 236, 200];
  const gold = [226, 160, 70];
  const burnt = [70, 40, 26];
  const c = b < 1 ? lerpC(pale, gold, b) : lerpC(gold, burnt, clamp((b - 1) / (SMOKE - 1), 0, 1));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

export default class ToastGame extends Game {
  constructor(env) {
    super(env, { id: 'toast', bg: '#2a1a1a' });
    this.slots = [];
  }

  init() {
    this.env.hud.set([['score', 'Score', 0], ['time', 'Time', TIME], ['lives', 'Alarms', '○○○']]);
    this.slots = [];
    const x0 = (this.W - (COLS * TW + (COLS - 1) * GAP_X)) / 2;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.slots.push({ x: x0 + c * (TW + GAP_X), y: TOP + r * (TH + GAP_Y), item: null, lever: 0, flash: 0 });
      }
    }
  }

  intro() {
    const b = this.best();
    this.showIntro({
      kicker: 'Reflex',
      title: 'Toast Pop',
      steps: [
        'Slices pop up pale and slowly brown. <b>Tap them when golden</b>, when the ring turns green.',
        'Too early wastes the slice. Leave it too long and it <b>burns</b>: three alarms and you’re done.',
        `<b>Bagels</b> are worth triple. Golden taps in a row build a <b>combo</b>.${b ? ` Best: <b>${fmt(b.score)}</b>.` : ''}`,
      ],
      play: 'Open the café',
    });
  }

  pauseNote() { return `${fmt(this.score)} points`; }

  reset() {
    this.score = 0;
    this.lives = LIVES;
    this.time = TIME;
    this.combo = 0;
    this.served = 0;
    this.burnt = 0;
    this.spawnT = 0.6;
    for (const s of this.slots) {
      s.item = null;
      s.lever = 0;
      s.flash = 0;
    }
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('time', Math.ceil(this.time));
    hud.update('lives', '●'.repeat(LIVES - this.lives) + '○'.repeat(Math.max(0, this.lives)));
    hud.warn('time', this.time < 10);
    hud.warn('lives', this.lives === 1);
  }

  spawn() {
    const free = this.slots.filter((s) => !s.item && s.lever <= 0);
    if (!free.length) return;
    const s = free[(Math.random() * free.length) | 0];
    const elapsed = TIME - this.time;
    const bagel = elapsed > 8 && Math.random() < 0.2;
    const speed = (bagel ? 1.5 : 1) * (0.55 + elapsed * 0.012) * rand(0.85, 1.15);
    s.item = { kind: bagel ? 'bagel' : 'toast', b: 0, speed, pop: 0, gone: 0 };
    s.lever = 0;
    this.sfx.boing();
  }

  tap(s) {
    const it = s.item;
    if (!it || it.gone) return;
    const cx = s.x + TW / 2;
    const cy = s.y + 10;
    if (it.b < 1) {
      this.combo = 0;
      it.gone = 1;
      this.fx.text('Too pale', cx, cy - 20, { color: '#ffe6b0', size: 18 });
      this.sfx.nope();
      this.env.haptic('light');
    } else if (it.b < GOLD_END) {
      this.combo++;
      this.served++;
      const perfect = it.b > 1.15 && it.b < 1.4;
      const pts = (it.kind === 'bagel' ? 30 : 10) * Math.min(5, 1 + Math.floor(this.combo / 5)) + (perfect ? 5 : 0);
      this.score += pts;
      it.gone = 1;
      this.fx.text(`+${pts}${perfect ? ' perfect' : ''}`, cx, cy - 20, { color: '#ffe58a', size: 20 });
      this.fx.burst(cx, cy, { count: 12, colors: ['#ffd27a', '#fff2c8', '#e6a040'], speed: 170, life: 0.5, size: 3.5 });
      this.sfx.good(Math.min(8, this.combo));
      this.env.haptic('light');
    } else {
      this.combo = 0;
      it.gone = 1;
      this.fx.text('Saved it… barely', cx, cy - 20, { color: '#c8a088', size: 16 });
      this.fx.burst(cx, cy, { count: 8, colors: ['#3a2a22', '#6a5a52'], speed: 80, life: 0.8, size: 5, gravity: -60 });
      this.sfx.thud();
    }
    this.sync();
  }

  burn(s) {
    s.item.gone = 1;
    s.flash = 1;
    this.lives--;
    this.burnt++;
    this.combo = 0;
    this.shake.add(7);
    this.sfx.buzzer();
    this.env.haptic('error');
    this.fx.burst(s.x + TW / 2, s.y, { count: 22, colors: ['#4a4a4a', '#7a7a7a', '#2a2a2a'], speed: 90, life: 1.2, size: 7, gravity: -90 });
    this.sync();
    if (this.lives <= 0) this.end('The smoke alarm closed the café');
  }

  end(why) {
    if (this.state !== 'play') return;
    const isBest = this.saveBest({ score: this.score, served: this.served }, (o, n) => n.score > o.score);
    this.sfx[this.lives > 0 ? 'win' : 'lose']();
    this.gameOver({
      kicker: why,
      title: isBest ? 'New best!' : `${fmt(this.score)} points`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Score', fmt(this.score)], ['Golden slices', this.served], ['Burnt', this.burnt]],
    }, 1);
  }

  slotAt(p) {
    return this.slots.find((s) => p.x > s.x - 4 && p.x < s.x + TW + 4 && p.y > s.y - 60 && p.y < s.y + TH + 6) || null;
  }

  down(p) {
    if (this.state !== 'play') return;
    const s = this.slotAt(p);
    if (s) this.tap(s);
  }

  key(e) {
    const map = { Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8 };
    const qwe = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8 };
    const i = map[e.code] ?? qwe[e.code];
    if (i !== undefined && this.state === 'play') this.tap(this.slots[i]);
  }

  update(dt) {
    for (const s of this.slots) {
      s.flash = Math.max(0, s.flash - dt * 2);
      s.lever = Math.max(0, s.lever - dt);
      const it = s.item;
      if (!it) continue;
      it.pop = Math.min(1, it.pop + dt * 6);
      if (it.gone) {
        it.gone += dt * 4;
        if (it.gone > 2) {
          s.item = null;
          s.lever = 0.35;
        }
        continue;
      }
      if (this.state !== 'play') continue;
      it.b += it.speed * dt;
      if (it.b >= SMOKE) this.burn(s);
    }
    if (this.state !== 'play') return;
    this.time -= dt;
    if (Math.ceil(this.time) !== Math.ceil(this.time + dt)) this.sync();
    if (this.time <= 0) {
      this.time = 0;
      this.sync();
      this.end('Time’s up, café closed');
      return;
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      const elapsed = TIME - this.time;
      this.spawnT = Math.max(0.35, 1.25 - elapsed * 0.016) * rand(0.7, 1.3);
      this.spawn();
    }
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#3a2420', '#4a2a24', '#2a1814']));
    // tiles behind the counter
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let y = -this.ey; y < 520; y += 30) {
      ctx.beginPath();
      ctx.moveTo(-this.ex, y);
      ctx.lineTo(W + this.ex, y);
      ctx.stroke();
    }
    // shelves
    for (let r = 0; r < ROWS; r++) {
      const y = TOP + r * (TH + GAP_Y) + TH;
      ctx.fillStyle = '#7a4a2a';
      ctx.fillRect(-this.ex, y, W + this.ex * 2, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-this.ex, y + 10, W + this.ex * 2, 6);
    }
    for (const s of this.slots) this.drawToaster(ctx, s);
    // combo
    if (this.combo >= 3 && this.state === 'play') {
      this.text(`Combo ×${Math.min(5, 1 + Math.floor(this.combo / 5))} · ${this.combo} in a row`, W / 2, 545, { size: 16, color: '#ffe58a' });
    }
    // the clock bar
    const w = (W - 40) * clamp(this.time / TIME, 0, 1);
    this.panel(20, 570, W - 40, 12, 6, 'rgba(255,255,255,0.1)');
    if (w > 0) this.panel(20, 570, Math.max(12, w), 12, 6, this.time < 10 ? '#ff6b6b' : '#ffc94a');
  }

  drawToaster(ctx, s) {
    const it = s.item;
    // the slice, drawn first so the toaster hides its bottom
    if (it) {
      const rise = it.gone ? 1 - Math.min(1, it.gone - 1) : it.pop;
      const lift = it.gone ? Math.min(1, it.gone) * 30 : 0;
      const sy = s.y + 26 - rise * 44 - lift;
      const alpha = it.gone ? clamp(2 - it.gone, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      const col = toastColor(it.b);
      if (it.kind === 'bagel') {
        this.circle(s.x + TW / 2, sy + 18, 30, col);
        this.circle(s.x + TW / 2, sy + 18, 10, '#2a1a14');
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x + TW / 2, sy + 18, 22, Math.PI * 1.1, Math.PI * 1.6);
        ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(s.x + 18, sy + 50);
        ctx.lineTo(s.x + 18, sy + 6);
        ctx.quadraticCurveTo(s.x + 14, sy - 14, s.x + 34, sy - 14);
        ctx.lineTo(s.x + TW - 34, sy - 14);
        ctx.quadraticCurveTo(s.x + TW - 14, sy - 14, s.x + TW - 18, sy + 6);
        ctx.lineTo(s.x + TW - 18, sy + 50);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,70,30,0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      // the doneness ring
      if (!it.gone) {
        const k = clamp(it.b / GOLD_END, 0, 1);
        const ringCol = it.b < 1 ? '#ffffff' : it.b < GOLD_END ? '#7af0b0' : '#ff5a5a';
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(s.x + TW / 2, sy + 14, 14, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(s.x + TW / 2, sy + 14, 14, -Math.PI / 2, -Math.PI / 2 + TAU * k);
        ctx.stroke();
        if (it.b >= GOLD_END) {
          for (let k2 = 0; k2 < 3; k2++) {
            const ph = (this.t * 1.5 + k2 / 3) % 1;
            this.circle(s.x + TW / 2 + Math.sin(ph * 9 + k2) * 8, sy - 20 - ph * 40, 5 + ph * 7, `rgba(80,80,80,${0.5 * (1 - ph)})`);
          }
        }
      }
      ctx.restore();
    }
    // the toaster body
    const g = ctx.createLinearGradient(s.x, s.y, s.x + TW, s.y);
    g.addColorStop(0, '#c8d0dc');
    g.addColorStop(0.5, '#f4f8ff');
    g.addColorStop(1, '#a8b0bc');
    ctx.fillStyle = g;
    ctx.beginPath();
    roundRectPath(ctx, s.x, s.y + 20, TW, TH - 20, 18);
    ctx.fill();
    ctx.fillStyle = '#2a2a34';
    ctx.beginPath();
    roundRectPath(ctx, s.x + 16, s.y + 16, TW - 32, 10, 5);
    ctx.fill();
    if (s.flash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${s.flash * 0.5})`;
      ctx.beginPath();
      roundRectPath(ctx, s.x, s.y + 20, TW, TH - 20, 18);
      ctx.fill();
    }
    // lever and dial
    const lever = it && !it.gone ? 0 : 1;
    ctx.fillStyle = '#3a3a48';
    ctx.fillRect(s.x + TW - 8, s.y + 34 + lever * 26, 12, 8);
    this.circle(s.x + 22, s.y + TH - 18, 7, '#ff6b4a');
    this.circle(s.x + 22, s.y + TH - 18, 2.5, '#ffffff');
  }
}
