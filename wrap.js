// wrap.js — Bubble Wrap
// A fresh sheet of bubble wrap. Tap the bubbles, or drag your finger across them, to pop them one by one.
// Some are stubborn and need a second press; now and then a golden one bursts into confetti. Clear the sheet
// and a new one slides in. Your total pops and fastest sheet are kept.
import { Game, TAU, rand, pick, fmt } from './kit.js';

const COLS = 6;
const ROWS = 9;
const R = 22;
const GAP = 54;
const X0 = 180 - ((COLS - 1) * GAP) / 2;
const Y0 = 100;
const TINTS = ['#bfe6ff', '#d8c8ff', '#c8ffd8', '#ffd8e8', '#fff0b8', '#c8f4ff', '#ffd8c0'];

export default class WrapGame extends Game {
  constructor(env) {
    super(env, { id: 'wrap', bg: '#2a3a5a', calm: true });
    this.total = this.load('total', 0);
    this.sheets = this.load('sheets', 0);
    this.fast = this.load('fast', 0);
    this.sheet = null;
    this.slide = 0;
  }

  init() {
    this.env.hud.set([['popped', 'Popped', fmt(this.total)], ['sheets', 'Sheets', this.sheets], ['fast', 'Fastest', this.fast ? `${this.fast.toFixed(1)}s` : '–']]);
  }

  intro() {
    this.showIntro({
      kicker: 'Relax',
      title: 'Bubble Wrap',
      steps: [
        '<b>Tap</b> a bubble to pop it, or <b>drag</b> across a row.',
        'Some bubbles are <b>stubborn</b> and need a second press. Golden ones burst into confetti.',
        'Pop the whole sheet and a new one slides in. Try to beat your fastest sheet!',
      ],
      play: 'Start popping',
    });
  }

  reset() {
    this.newSheet(true);
  }

  newSheet(first) {
    const tint = pick(TINTS.filter((t) => !this.sheet || t !== this.sheet.tint));
    const bubbles = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const shift = r % 2 ? GAP / 4 : -GAP / 4;
        const roll = Math.random();
        bubbles.push({
          x: X0 + c * GAP + shift, y: Y0 + r * GAP, popped: false, wob: 0, pop: 0,
          hard: roll < 0.1 ? 2 : 1, gold: roll > 0.975, shine: rand(0, TAU), crease: rand(0, TAU),
        });
      }
    }
    this.sheet = { tint, bubbles, left: bubbles.length, t0: null };
    this.slide = first ? 0 : 1;
    this.lastPop = null;
  }

  sync() {
    const { hud } = this.env;
    hud.update('popped', fmt(this.total));
    hud.update('sheets', this.sheets);
    hud.update('fast', this.fast ? `${this.fast.toFixed(1)}s` : '–');
  }

  hit(p) {
    if (!this.sheet || this.slide > 0.05) return;
    for (const b of this.sheet.bubbles) {
      if (b.popped) continue;
      if (Math.hypot(p.x - b.x, p.y - b.y) < R + 2) {
        if (this.lastPop === b) return;
        this.lastPop = b;
        this.press(b);
        return;
      }
    }
    this.lastPop = null;
  }

  press(b) {
    if (this.sheet.t0 === null) this.sheet.t0 = this.t;
    b.hard--;
    if (b.hard > 0) {
      b.wob = 1;
      this.sfx.squish();
      this.env.haptic('light');
      return;
    }
    b.popped = true;
    b.pop = 1;
    this.sheet.left--;
    this.total++;
    this.sfx.pop(Math.floor(rand(0, 8)));
    this.env.haptic('light');
    if (b.gold) {
      this.fx.burst(b.x, b.y, { count: 36, colors: ['#ffd34a', '#ff6b8b', '#5ab8ff', '#7af0b0', '#ffffff'], speed: 260, life: 1, size: 4 });
      this.sfx.coin(true);
      this.total += 4;
      this.env.toast('Golden bubble! +5');
    } else {
      this.fx.burst(b.x, b.y, { count: 6, colors: ['#ffffff', this.sheet.tint], speed: 90, life: 0.35, size: 2.5 });
    }
    if (this.total % 10 === 0) this.save('total', this.total);
    if (this.sheet.left === 0) this.cleared();
    this.sync();
  }

  cleared() {
    const time = this.t - this.sheet.t0;
    this.sheets++;
    const record = !this.fast || time < this.fast;
    if (record) this.fast = time;
    this.save('total', this.total);
    this.save('sheets', this.sheets);
    this.save('fast', this.fast);
    this.saveBest({ total: this.total, sheets: this.sheets, fast: this.fast }, () => true);
    this.sfx.cheer();
    this.env.toast(record ? `New fastest sheet: ${time.toFixed(1)}s!` : `Sheet cleared in ${time.toFixed(1)}s`);
    this.after(0.7, () => this.newSheet(false));
  }

  down(p) {
    if (this.state === 'play') this.hit(p);
  }

  move(p) {
    if (this.state === 'play') this.hit(p);
  }

  up() {
    this.lastPop = null;
  }

  update(dt) {
    this.slide = Math.max(0, this.slide - dt * 2.2);
    if (!this.sheet) return;
    for (const b of this.sheet.bubbles) {
      b.wob = Math.max(0, b.wob - dt * 3);
      b.pop = Math.max(0, b.pop - dt * 4);
      b.shine += dt * 0.5;
    }
  }

  draw(ctx) {
    const { W, H } = this;
    // a wooden table under the sheet
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#3a4a6a', '#2a3a5a', '#1e2a44']));
    if (!this.sheet) return;
    const sh = this.sheet;
    const off = (1 - Math.pow(1 - this.slide, 3)) * (H + 40);
    ctx.save();
    ctx.translate(0, off);
    // the plastic sheet
    const top = Y0 - GAP * 0.75;
    const bot = Y0 + (ROWS - 1) * GAP + GAP * 0.75;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(14, top + 8, W - 20, bot - top);
    ctx.fillStyle = sh.tint;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(8, top, W - 16, bot - top);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, top, W - 16, bot - top);
    for (const b of sh.bubbles) {
      if (b.popped) {
        // a flat, crinkled dimple
        this.circle(b.x, b.y, R * 0.9, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.22)', 1);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = b.crease + k * 2.1;
          ctx.moveTo(b.x + Math.cos(a) * R * 0.2, b.y + Math.sin(a) * R * 0.2);
          ctx.lineTo(b.x + Math.cos(a + 0.4) * R * 0.7, b.y + Math.sin(a + 0.4) * R * 0.7);
        }
        ctx.stroke();
        if (b.pop > 0) this.circle(b.x, b.y, R * (1 + (1 - b.pop) * 0.6), null, `rgba(255,255,255,${b.pop * 0.6})`, 2);
        continue;
      }
      const wob = Math.sin(b.wob * 20) * b.wob * 0.08;
      const r = R * (1 + wob);
      // shadow, body, highlight
      this.circle(b.x + 3, b.y + 5, r, 'rgba(0,0,0,0.18)');
      const g = ctx.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.1, b.x, b.y, r);
      if (b.gold) {
        g.addColorStop(0, '#fff8d0');
        g.addColorStop(0.6, '#ffd34a');
        g.addColorStop(1, '#c8902a');
      } else {
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.55, b.hard > 1 ? 'rgba(220,225,240,0.75)' : 'rgba(255,255,255,0.45)');
        g.addColorStop(1, b.hard > 1 ? 'rgba(160,170,200,0.7)' : 'rgba(200,220,255,0.35)');
      }
      this.circle(b.x, b.y, r, g, 'rgba(255,255,255,0.6)', 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(b.x - r * 0.35, b.y - r * 0.42, r * 0.28, r * 0.14, -0.6, 0, TAU);
      ctx.fill();
      if (b.gold) {
        const tw = (Math.sin(this.t * 4 + b.shine * 3) + 1) / 2;
        this.circle(b.x + r * 0.3, b.y - r * 0.2, 2 + tw * 2, `rgba(255,255,255,${0.5 + tw * 0.5})`);
      }
    }
    ctx.restore();
    const left = sh.left;
    if (this.state === 'play') {
      const tm = sh.t0 === null ? 0 : this.t - sh.t0;
      this.text(left ? `${left} left${sh.t0 !== null ? `  ·  ${tm.toFixed(1)}s` : ''}` : 'All popped!', W / 2, 30, { size: 14, color: 'rgba(255,255,255,0.75)' });
    }
  }
}
