// bottle.js — Bottle Band
// Tune glass bottles by ear. Each level hums a little tune; drag the water in each bottle up or down until the
// bottle sings the same note (more water, higher note), then check. Miss twice and faint lines show where the
// water should be. Finish a level and the bottles play you a song.
import { Game, clamp, seeded, hz } from './kit.js';

const SCALE = [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
const COUNTS = [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5];
const LEVELS = COUNTS.length;
const SHELF = 470;
const BH = 230; // bottle height
const NECK = 70;
const LOW = 196; // pitch of an empty bottle (G3)
const SPAN = 2.2; // octaves from empty to full
const GOOD = 30; // cents
const WATER = ['#5ad0ff', '#7af0c0', '#ffb86b', '#ff8fc8', '#b49cff'];

const pitchOf = (L) => LOW * Math.pow(2, L * SPAN);
const levelOf = (f) => Math.log2(f / LOW) / SPAN;
const cents = (f, g) => 1200 * Math.log2(f / g);

export default class BottleGame extends Game {
  constructor(env) {
    super(env, { id: 'bottle', bg: '#1a1020' });
    this.bottles = [];
    this.prog = this.load('progress', { stars: [] });
  }

  init() {
    this.env.hud.set([['level', 'Level', 1], ['checks', 'Checks', 0], ['stars', 'Stars', this.totalStars()]]);
    this.buttons = [
      { x: 14, y: 540, w: 104, h: 50, label: '♪ Tune', color: 'rgba(255,255,255,0.14)', on: () => this.playTune(true) },
      { x: 128, y: 540, w: 104, h: 50, label: '♪ Mine', color: 'rgba(255,255,255,0.14)', on: () => this.playTune(false) },
      { x: 242, y: 540, w: 104, h: 50, label: 'Check', color: '#ffb86b', ink: '#2b1500', on: () => this.check() },
    ];
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Music',
      title: 'Bottle Band',
      steps: [
        'Tap <b>♪ Tune</b> to hear the notes the bottles should sing, left to right.',
        '<b>Drag</b> the water in a bottle up or down. More water, higher note. Tap a bottle to hear it.',
        'Sounds right? Tap <b>Check</b>. Fewer checks, more stars.',
      ],
      total: LEVELS,
      stars: this.prog.stars,
      onPick: (i) => this.startLevel(i),
    });
  }

  pauseNote() { return `Level ${this.level + 1}`; }

  startLevel(i) {
    this.level = i;
    this.begin();
  }

  reset() {
    const n = COUNTS[this.level];
    const rnd = seeded(this.level * 977 + 13);
    const pool = SCALE.slice();
    const picks = [];
    while (picks.length < n) picks.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    if (this.level < 8) picks.sort((a, b) => a - b);
    const gap = this.W / n;
    this.bottles = picks.map((m, i) => {
      const target = levelOf(hz(m));
      let L = rnd() * 0.85 + 0.05;
      if (Math.abs(L - target) < 0.15) L = clamp(target + (L > 0.5 ? -0.3 : 0.3), 0.05, 0.92);
      return { x: gap * i + gap / 2, w: Math.min(70, gap - 14), L, shownL: L, target, midi: m, mark: null, wob: 0 };
    });
    this.checks = 0;
    this.solved = false;
    this.playing = [];
    this.env.hud.update('level', this.level + 1);
    this.env.hud.update('checks', 0);
    this.after(0.4, () => this.playTune(true));
  }

  bottleAt(p) {
    return this.bottles.find((b) => Math.abs(p.x - b.x) < b.w / 2 + 8 && p.y > SHELF - BH - 20 && p.y < SHELF + 10);
  }

  sing(b, delay = 0, len = 0.6) {
    this.sfx.note(pitchOf(b.L), { inst: 'glass', dur: len, vol: 0.17, delay });
    this.after(delay, () => { b.wob = 1; });
  }

  playTune(target) {
    if (this.state !== 'play') return;
    this.bottles.forEach((b, i) => {
      if (target) {
        this.sfx.note(hz(b.midi), { inst: 'glass', dur: 0.6, vol: 0.17, delay: i * 0.5 });
        this.after(i * 0.5, () => { b.ping = 1; });
      } else this.sing(b, i * 0.5);
    });
  }

  down(p) {
    if (this.state !== 'play' || this.solved) return;
    const b = this.bottleAt(p);
    if (!b) return;
    this.grab = { b, y0: p.y, L0: b.L, lastF: pitchOf(b.L), lastT: this.t };
  }

  move(p) {
    const g = this.grab;
    if (!g) return;
    const inner = BH - NECK - 24;
    g.b.L = clamp(g.L0 + (g.y0 - p.y) / inner, 0.02, 0.95);
    g.b.mark = null;
    const f = pitchOf(g.b.L);
    if (Math.abs(cents(f, g.lastF)) > 40 && this.t - g.lastT > 0.09) {
      g.lastF = f;
      g.lastT = this.t;
      this.sfx.note(f, { inst: 'glass', dur: 0.25, vol: 0.1 });
    }
  }

  up(p, d) {
    const g = this.grab;
    this.grab = null;
    if (!g) return;
    if (d.moved < 8) this.sing(g.b);
    else this.sing(g.b, 0, 0.45);
  }

  check() {
    if (this.state !== 'play' || this.solved) return;
    this.checks++;
    this.env.hud.update('checks', this.checks);
    let ok = true;
    let worst = 0;
    for (const b of this.bottles) {
      const c = cents(pitchOf(b.L), hz(b.midi));
      worst = Math.max(worst, Math.abs(c));
      b.mark = Math.abs(c) <= GOOD ? 'ok' : c < 0 ? 'up' : 'down';
      if (b.mark !== 'ok') ok = false;
    }
    if (!ok) {
      this.sfx.nope();
      this.env.haptic('error');
      this.env.toast(this.checks >= 2 ? 'Follow the arrows and the faint lines' : 'Not quite. Follow the arrows');
      return;
    }
    this.solved = true;
    const stars = this.checks === 1 ? 3 : this.checks === 2 ? 2 : 1;
    const prev = this.prog.stars[this.level] || 0;
    this.prog.stars[this.level] = Math.max(prev, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS }, () => true);
    this.env.hud.update('stars', this.totalStars());
    this.env.haptic('success');
    // a little victory song on the bottles
    const order = [0, 1, 2, 1, 0, 2, 3, 4, 3, 2, 1, 0].map((k) => this.bottles[k % this.bottles.length]);
    order.forEach((b, i) => this.sing(b, 0.3 + i * 0.22, 0.4));
    for (const b of this.bottles) this.fx.burst(b.x, SHELF - BH / 2, { count: 14, colors: ['#fff3a0', '#ffffff', '#ffb86b'], speed: 200, life: 0.8, size: 4 });
    this.state = 'over';
    const done = 0.4 + order.length * 0.22;
    this.after(done, () => {
      this.sfx.win();
      const next = this.level + 1 < LEVELS;
      this.env.overlay.show({
        kicker: `Level ${this.level + 1} tuned`,
        title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        text: stars === 3 ? 'Perfect pitch on the first try!' : `Tuned in ${this.checks} checks.`,
        buttons: [
          ...(next ? [{ label: 'Next level', primary: true, action: () => this.startLevel(this.level + 1) }] : []),
          { label: 'Play again', primary: !next, action: () => this.startLevel(this.level) },
          { label: 'All levels', action: () => this.intro() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    });
  }

  update(dt) {
    for (const b of this.bottles) {
      b.shownL += (b.L - b.shownL) * Math.min(1, dt * 14);
      b.wob = Math.max(0, b.wob - dt * 2.5);
      b.ping = Math.max(0, (b.ping || 0) - dt * 2);
    }
    const busy = this.state !== 'play' || this.solved;
    for (const btn of this.buttons) btn.off = busy;
  }

  draw(ctx) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#2a1830', '#3a2238', '#24141e']));
    // window light and wallpaper stripes
    ctx.fillStyle = 'rgba(255,220,170,0.05)';
    for (let x = -this.ex; x < this.W + this.ex; x += 36) ctx.fillRect(x, -this.ey, 14, SHELF + this.ey);
    // shelf
    ctx.fillStyle = '#7a4a2a';
    ctx.fillRect(-this.ex, SHELF, this.W + 2 * this.ex, 16);
    ctx.fillStyle = '#4f2f1a';
    ctx.fillRect(-this.ex, SHELF + 16, this.W + 2 * this.ex, this.H + this.ey - SHELF);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(-this.ex, SHELF, this.W + 2 * this.ex, 3);
    if (this.state === 'play' || this.state === 'over') {
      this.text(`Level ${this.level + 1}`, this.W / 2, 44, { size: 26 });
      this.text(this.bottles.length === 1 ? 'Tune the bottle' : `Tune ${this.bottles.length} bottles, left to right`, this.W / 2, 74, { size: 14, color: 'rgba(255,255,255,0.65)', weight: 800 });
    }
    this.bottles.forEach((b, i) => this.drawBottle(ctx, b, i));
  }

  drawBottle(ctx, b, i) {
    const w = b.w;
    const x0 = b.x - w / 2;
    const top = SHELF - BH;
    const bodyTop = top + NECK;
    const nw = w * 0.34;
    const wob = Math.sin(this.t * 40) * b.wob * 2;
    ctx.save();
    ctx.translate(wob, 0);
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(b.x - nw / 2, top);
      ctx.lineTo(b.x - nw / 2, bodyTop - 18);
      ctx.quadraticCurveTo(x0, bodyTop - 8, x0, bodyTop + 14);
      ctx.lineTo(x0, SHELF - 10);
      ctx.quadraticCurveTo(x0, SHELF, x0 + 10, SHELF);
      ctx.lineTo(x0 + w - 10, SHELF);
      ctx.quadraticCurveTo(x0 + w, SHELF, x0 + w, SHELF - 10);
      ctx.lineTo(x0 + w, bodyTop + 14);
      ctx.quadraticCurveTo(x0 + w, bodyTop - 8, b.x + nw / 2, bodyTop - 18);
      ctx.lineTo(b.x + nw / 2, top);
      ctx.closePath();
    };
    shape();
    ctx.fillStyle = 'rgba(190,240,255,0.1)';
    ctx.fill();
    // water
    const inner = BH - NECK - 24;
    const wy = SHELF - 6 - b.shownL * inner;
    ctx.save();
    shape();
    ctx.clip();
    const col = WATER[i % WATER.length];
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(x0 - 4, SHELF + 4);
    for (let x = x0 - 4; x <= x0 + w + 4; x += 6) ctx.lineTo(x, wy + Math.sin(x * 0.2 + this.t * 3) * 1.6 * (1 + b.wob * 2));
    ctx.lineTo(x0 + w + 4, SHELF + 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    shape();
    ctx.strokeStyle = b.ping > 0 ? `rgba(255,243,160,${0.5 + b.ping * 0.5})` : 'rgba(220,245,255,0.6)';
    ctx.lineWidth = b.ping > 0 ? 3 : 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x0 + 7, bodyTop + 18, 5, BH - NECK - 44);
    ctx.fillStyle = '#c98a4a';
    ctx.fillRect(b.x - nw / 2 - 2, top - 6, nw + 4, 9);
    // help after two misses: where the water should be
    if (this.checks >= 2 && b.mark && b.mark !== 'ok') {
      const ty = SHELF - 6 - b.target * inner;
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 - 6, ty);
      ctx.lineTo(x0 + w + 6, ty);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    if (b.mark) {
      const y = top - 30;
      if (b.mark === 'ok') this.text('✓', b.x, y, { size: 26, color: '#7af0a0' });
      else this.text(b.mark === 'up' ? '▲' : '▼', b.x, y, { size: 22, color: '#ffb86b' });
      if (b.mark !== 'ok') this.text(b.mark === 'up' ? 'more' : 'less', b.x, y + 20, { size: 11, color: '#ffd8b0', weight: 800 });
    }
  }
}
