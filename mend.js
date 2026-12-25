// mend.js — Melody Mender
// A little tune has been broken into note tiles and shuffled. Listen to it, then drag the tiles back into the
// right order. Each tile shows its note as a dot (higher dot, higher note) and plays it when tapped. Checking marks
// the right ones; the wrong ones hop back to the tray. Fewer checks, more stars.
import { Game, TAU, clamp, seeded, shuffle, hz, roundRectPath } from './kit.js';

const LENS = [3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8, 8];
const LEVELS = LENS.length;
const STEPS = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
const HUES = ['#ff6b6b', '#ff9f43', '#ffd93d', '#6bd66b', '#3ee0c0', '#4fb0ff', '#8f7bff', '#ff7ac8', '#ffb3d9', '#b8f0ff'];
const SLOT_Y = 190;
const TRAY_Y = 360;
const TW = 44;
const TH = 92;
const BEAT = 0.42;

export default class MendGame extends Game {
  constructor(env) {
    super(env, { id: 'mend', bg: '#101430' });
    this.tw = TW;
    this.prog = this.load('progress', { stars: [] });
    this.tiles = [];
    this.slots = [];
    this.cursor = -1;
  }

  init() {
    this.env.hud.set([['level', 'Level', 1], ['checks', 'Checks', 0], ['stars', 'Stars', this.totalStars()]]);
    this.buttons = [
      { x: 14, y: 548, w: 104, h: 50, label: '♪ Listen', on: () => this.play(this.melody) },
      { x: 128, y: 548, w: 104, h: 50, label: '♪ Mine', on: () => this.play(this.slots.map((s) => (s.tile ? s.tile.deg : null))) },
      { x: 242, y: 548, w: 104, h: 50, label: 'Check', color: '#8f7bff', on: () => this.check() },
    ];
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Music',
      title: 'Melody Mender',
      steps: [
        'Tap <b>♪ Listen</b> to hear the tune.',
        '<b>Drag</b> the note tiles into the slots in the order you hear them. A higher dot is a higher note. Tap a tile to hear it.',
        'Tap <b>Check</b> when every slot is full. Fewer checks, more stars.',
      ],
      total: LEVELS,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
    });
  }

  pauseNote() { return `Level ${this.level + 1}`; }

  reset() {
    const n = LENS[this.level];
    const rnd = seeded(this.level * 7919 + 101);
    let deg = 3 + Math.floor(rnd() * 3);
    const mel = [deg];
    while (mel.length < n) {
      const moves = [-2, -1, 1, 2, 1, -1, 3, -3, 0];
      let mv = moves[Math.floor(rnd() * moves.length)];
      if (deg + mv < 0 || deg + mv > STEPS.length - 1) mv = -mv;
      deg = clamp(deg + mv, 0, STEPS.length - 1);
      mel.push(deg);
    }
    if (new Set(mel).size === 1) mel[mel.length - 1] = (mel[0] + 2) % STEPS.length;
    this.melody = mel;
    const gap = Math.min(TW + 10, (this.W - 16) / n);
    this.tw = Math.min(TW, gap - 8);
    const x0 = this.W / 2 - (gap * n) / 2 + gap / 2;
    this.slots = mel.map((d, i) => ({ x: x0 + i * gap, y: SLOT_Y, want: d, tile: null, state: null }));
    const order = shuffle(mel.map((d, i) => i));
    if (order.every((v, i) => mel[v] === mel[i]) && n > 1) order.push(order.shift());
    this.tiles = order.map((k) => ({ deg: mel[k], x: 0, y: 0, hx: 0, hy: 0, slot: null, locked: false, bounce: 0 }));
    this.layoutTray(true);
    this.checks = 0;
    this.cursor = -1;
    this.grab = null;
    this.env.hud.update('level', this.level + 1);
    this.env.hud.update('checks', 0);
    this.after(0.4, () => this.play(this.melody));
  }

  layoutTray(snap) {
    const free = this.tiles.filter((t) => !t.slot);
    const perRow = Math.min(free.length, 6);
    free.forEach((t, i) => {
      const row = Math.floor(i / 6);
      const inRow = row === Math.floor((free.length - 1) / 6) ? free.length - row * 6 : perRow;
      const gap = 56;
      const col = i % 6;
      t.hx = this.W / 2 - (gap * inRow) / 2 + gap / 2 + col * gap;
      t.hy = TRAY_Y + row * (TH + 14);
      if (snap) {
        t.x = t.hx;
        t.y = t.hy;
      }
    });
    for (const s of this.slots) {
      if (!s.tile) continue;
      s.tile.hx = s.x;
      s.tile.hy = s.y;
    }
  }

  play(seq) {
    if (this.state !== 'play') return;
    seq.forEach((d, i) => {
      if (d !== null) this.sfx.note(hz(STEPS[d]), { inst: 'marimba', dur: 0.5, vol: 0.2, delay: i * BEAT });
      this.after(i * BEAT, () => { this.cursor = i; });
    });
    this.after(seq.length * BEAT, () => { this.cursor = -1; });
  }

  tileAt(p) {
    for (let i = this.tiles.length - 1; i >= 0; i--) {
      const t = this.tiles[i];
      if (Math.abs(p.x - t.x) < this.tw / 2 + 4 && Math.abs(p.y - t.y) < TH / 2 + 4) return t;
    }
    return null;
  }

  down(p) {
    if (this.state !== 'play') return;
    const t = this.tileAt(p);
    if (!t) return;
    this.grab = { t, dx: t.x - p.x, dy: t.y - p.y };
    this.tiles = this.tiles.filter((x) => x !== t).concat(t);
  }

  move(p) {
    const g = this.grab;
    if (!g || g.t.locked) return;
    g.t.x = p.x + g.dx;
    g.t.y = p.y + g.dy;
  }

  up(p, d) {
    const g = this.grab;
    this.grab = null;
    if (!g) return;
    const t = g.t;
    if (d.moved < 8 || t.locked) {
      this.sfx.note(hz(STEPS[t.deg]), { inst: 'marimba', dur: 0.5, vol: 0.2 });
      t.bounce = 1;
      return;
    }
    let target = null;
    for (const s of this.slots) if (Math.hypot(t.x - s.x, t.y - s.y) < 46 && (!target || Math.hypot(t.x - s.x, t.y - s.y) < Math.hypot(t.x - target.x, t.y - target.y))) target = s;
    const from = t.slot;
    if (target && target.tile && target.tile.locked) target = null;
    if (target) {
      const other = target.tile;
      if (from) from.tile = null;
      if (other && other !== t) {
        other.slot = from;
        if (from) from.tile = other;
      }
      target.tile = t;
      t.slot = target;
      target.state = null;
      this.sfx.note(hz(STEPS[t.deg]), { inst: 'marimba', dur: 0.4, vol: 0.14 });
    } else if (from) {
      from.tile = null;
      t.slot = null;
    }
    this.layoutTray(false);
  }

  check() {
    if (this.state !== 'play') return;
    if (this.slots.some((s) => !s.tile)) {
      this.env.toast('Fill every slot first');
      this.sfx.nope();
      return;
    }
    this.checks++;
    this.env.hud.update('checks', this.checks);
    this.play(this.slots.map((s) => s.tile.deg));
    const n = this.slots.length;
    this.state = 'checking';
    this.slots.forEach((s, i) => this.after(i * BEAT + 0.05, () => {
      s.state = s.tile.deg === s.want ? 'ok' : 'bad';
      if (s.state === 'ok') s.tile.locked = true;
    }));
    this.after(n * BEAT + 0.5, () => {
      const wrong = this.slots.filter((s) => s.state === 'bad');
      if (!wrong.length) return this.win();
      this.sfx.miss();
      this.env.haptic('error');
      for (const s of wrong) {
        s.tile.slot = null;
        s.tile = null;
        s.state = null;
      }
      this.layoutTray(false);
      this.state = 'play';
      return undefined;
    });
  }

  win() {
    const stars = this.checks === 1 ? 3 : this.checks === 2 ? 2 : 1;
    this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: LEVELS }, () => true);
    this.env.hud.update('stars', this.totalStars());
    this.sfx.win();
    this.env.haptic('success');
    for (const s of this.slots) this.fx.burst(s.x, s.y, { count: 10, colors: ['#fff3a0', '#b8f0ff', '#ff7ac8'], speed: 170, life: 0.7, size: 4 });
    this.state = 'over';
    this.after(1.1, () => {
      const next = this.level + 1 < LEVELS;
      this.env.overlay.show({
        kicker: `Level ${this.level + 1} mended`,
        title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        text: stars === 3 ? 'Spot on, first try!' : `Fixed in ${this.checks} checks.`,
        buttons: [
          ...(next ? [{ label: 'Next tune', primary: true, action: () => { this.level++; this.begin(); } }] : []),
          { label: 'Play again', primary: !next, action: () => this.begin() },
          { label: 'All levels', action: () => this.intro() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    });
  }

  update(dt) {
    for (const t of this.tiles) {
      if (this.grab && this.grab.t === t && !t.locked) continue;
      t.x += (t.hx - t.x) * Math.min(1, dt * 14);
      t.y += (t.hy - t.y) * Math.min(1, dt * 14);
      t.bounce = Math.max(0, t.bounce - dt * 4);
    }
    const busy = this.state !== 'play';
    for (const b of this.buttons) b.off = busy;
  }

  draw(ctx) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#141a44', '#1e1650', '#120f2c']));
    // staff lines behind the slots
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(-this.ex, SLOT_Y - 36 + k * 18);
      ctx.lineTo(this.W + this.ex, SLOT_Y - 36 + k * 18);
      ctx.stroke();
    }
    if (this.state !== 'intro') {
      this.text(`Level ${this.level + 1}`, this.W / 2, 50, { size: 26 });
      this.text(`Put the ${this.slots.length} notes in order`, this.W / 2, 80, { size: 14, color: 'rgba(255,255,255,0.6)', weight: 800 });
    }
    this.slots.forEach((s, i) => {
      const lit = this.cursor === i;
      const col = s.state === 'ok' ? 'rgba(110,230,140,0.35)' : s.state === 'bad' ? 'rgba(255,110,110,0.35)' : lit ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)';
      this.panel(s.x - this.tw / 2 - 3, s.y - TH / 2 - 3, this.tw + 6, TH + 6, 10, col, lit ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.18)');
      this.text(String(i + 1), s.x, s.y + TH / 2 + 16, { size: 12, color: 'rgba(255,255,255,0.4)' });
    });
    this.text('Tiles', this.W / 2, TRAY_Y - TH / 2 - 18, { size: 12, color: 'rgba(255,255,255,0.35)', weight: 800 });
    for (const t of this.tiles) this.drawTile(ctx, t);
  }

  drawTile(ctx, t) {
    const tw = this.tw;
    const sc = 1 + t.bounce * 0.12 + (this.grab && this.grab.t === t ? 0.08 : 0);
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    roundRectPath(ctx, -tw / 2 + 2, -TH / 2 + 4, tw, TH, 10);
    ctx.fill();
    ctx.fillStyle = t.locked ? '#2c3d32' : '#f4f1ff';
    ctx.beginPath();
    roundRectPath(ctx, -tw / 2, -TH / 2, tw, TH, 10);
    ctx.fill();
    const y = TH / 2 - 14 - (t.deg / (STEPS.length - 1)) * (TH - 28);
    ctx.strokeStyle = t.locked ? 'rgba(255,255,255,0.15)' : 'rgba(30,20,80,0.12)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(-tw / 2 + 6, -TH / 2 + 18 + k * 18);
      ctx.lineTo(tw / 2 - 6, -TH / 2 + 18 + k * 18);
      ctx.stroke();
    }
    ctx.fillStyle = HUES[t.deg];
    ctx.beginPath();
    ctx.ellipse(0, y, 10, 8, -0.35, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = HUES[t.deg];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(8.5, y - 3);
    ctx.lineTo(8.5, y - 30);
    ctx.stroke();
    ctx.restore();
  }
}
