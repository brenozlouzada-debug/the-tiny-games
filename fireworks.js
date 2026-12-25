// fireworks.js — Sky Show
// Tap the night sky to send a firework to that spot. Pick the kind of burst along the bottom: peony, willow,
// ring, heart, crackle or a surprise. Press record to capture a show of your own, then play it back whenever
// you like. The Finale button lights up the whole sky.
import { Game, TAU, clamp, rand, pick } from './kit.js';

const GROUND = 500;
const PALETTES = [
  ['#ff4a6a', '#ffb0c0'], ['#ffd34a', '#fff2b0'], ['#4ac8ff', '#c0ecff'], ['#7af06a', '#d8ffc8'],
  ['#b07aff', '#e4d0ff'], ['#ff8a3a', '#ffd0a8'], ['#ffffff', '#e8f0ff'],
];
const KINDS = [
  { id: 'peony', icon: '✺', name: 'Peony' },
  { id: 'willow', icon: '❦', name: 'Willow' },
  { id: 'ring', icon: '◯', name: 'Ring' },
  { id: 'heart', icon: '♥', name: 'Heart' },
  { id: 'crackle', icon: '✦', name: 'Crackle' },
  { id: 'mix', icon: '?', name: 'Surprise' },
];
const MAX_SPARKS = 1600;
const MAX_SHOW = 240;

export default class FireworksGame extends Game {
  constructor(env) {
    super(env, { id: 'fireworks', bg: '#05060f', calm: true });
    this.shells = [];
    this.sparks = [];
    this.kind = 0;
    this.stars = Array.from({ length: 70 }, () => ({ x: rand(-40, 400), y: rand(-60, GROUND - 60), r: rand(0.4, 1.4), tw: rand(0, TAU) }));
    this.show = this.load('show', []);
    this.total = this.load('total', 0);
    this.rec = null;
    this.play = null;
    this.flash = 0;
  }

  init() {
    this.env.hud.set([['kind', 'Burst', KINDS[0].name], ['total', 'Launched', this.total.toLocaleString('en-US')], ['show', 'Show', this.show.length ? `${this.show.length} shots` : 'None']]);
    const n = KINDS.length;
    const bw = 52;
    const gap = 5;
    const x0 = (this.W - (n * bw + (n - 1) * gap)) / 2;
    this.kindBtns = KINDS.map((k, i) => ({ x: x0 + i * (bw + gap), y: 532, w: bw, h: 44, label: k.icon, size: 20, quiet: true, on: () => this.pickKind(i) }));
    this.recBtn = { x: 14, y: 588, w: 104, h: 40, label: '● Record', size: 13, on: () => this.toggleRec() };
    this.playBtn = { x: 128, y: 588, w: 104, h: 40, label: '▶ My show', size: 13, on: () => this.togglePlay() };
    this.finaleBtn = { x: 242, y: 588, w: 104, h: 40, label: '🎆 Finale', size: 13, color: '#ffd34a', ink: '#2b1d00', on: () => this.finale() };
    this.buttons = [...this.kindBtns, this.recBtn, this.playBtn, this.finaleBtn];
    this.refresh();
  }

  refresh() {
    this.kindBtns.forEach((b, i) => {
      b.lit = i === this.kind;
      b.color = i === this.kind ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.1)';
    });
    this.recBtn.label = this.rec ? '■ Stop' : '● Record';
    this.recBtn.color = this.rec ? '#ff4a6a' : 'rgba(255,255,255,0.14)';
    this.playBtn.label = this.play ? '■ Stop' : '▶ My show';
    this.playBtn.off = !this.show.length && !this.play;
    const { hud } = this.env;
    hud.update('kind', KINDS[this.kind].name);
    hud.update('show', this.rec ? `● ${this.rec.list.length}` : this.show.length ? `${this.show.length} shots` : 'None');
  }

  intro() {
    this.showIntro({
      kicker: 'Create',
      title: 'Sky Show',
      steps: [
        '<b>Tap the sky</b> to launch a firework to that spot.',
        'Choose the <b>burst</b> along the bottom: peony, willow, ring, heart, crackle or surprise.',
        'Press <b>Record</b>, put on a show, then play it back with <b>My show</b>.',
      ],
      play: 'Light the sky',
    });
  }

  reset() {
    this.refresh();
  }

  pickKind(i) {
    this.kind = i;
    this.sfx.tap(i);
    this.refresh();
  }

  toggleRec() {
    if (this.play) this.togglePlay();
    if (this.rec) {
      if (this.rec.list.length) {
        this.show = this.rec.list;
        this.save('show', this.show);
        this.env.toast(`Show saved: ${this.show.length} fireworks`);
      } else this.env.toast('Nothing recorded');
      this.rec = null;
    } else {
      this.rec = { t0: this.t, list: [] };
      this.env.toast('Recording… tap the sky, then press Stop');
    }
    this.refresh();
  }

  togglePlay() {
    if (this.play) {
      this.play = null;
    } else if (this.show.length) {
      if (this.rec) this.toggleRec();
      this.play = { t0: this.t, i: 0 };
    }
    this.refresh();
  }

  finale() {
    for (let i = 0; i < 18; i++) {
      this.after(i * 0.12 + rand(0, 0.08), () => this.launch(rand(40, 320), rand(70, 280), pick(['peony', 'willow', 'ring', 'crackle', 'peony']), Math.floor(rand(0, PALETTES.length)), true));
    }
  }

  down(p) {
    if (p.y > GROUND + 10 || this.play) return;
    const kind = KINDS[this.kind].id;
    const k = kind === 'mix' ? pick(['peony', 'willow', 'ring', 'heart', 'crackle']) : kind;
    const pal = Math.floor(rand(0, PALETTES.length));
    const y = Math.max(40, p.y);
    this.launch(p.x, y, k, pal);
    if (this.rec && this.rec.list.length < MAX_SHOW) {
      this.rec.list.push({ t: Math.round((this.t - this.rec.t0) * 100) / 100, x: Math.round(p.x), y: Math.round(y), k, pal });
      this.refresh();
    }
  }

  launch(x, y, kind, pal, quiet) {
    const sx = clamp(x + rand(-30, 30), 20, this.W - 20);
    this.shells.push({ x: sx, y: GROUND, tx: x, ty: y, t: 0, dur: 0.6 + (GROUND - y) / 900, kind, pal });
    if (!quiet || Math.random() < 0.3) this.sfx.launch();
    this.total++;
    if (this.total % 5 === 0) {
      this.save('total', this.total);
      this.saveBest({ launched: this.total }, () => true);
    }
    this.env.hud.update('total', this.total.toLocaleString('en-US'));
  }

  spark(o) {
    if (this.sparks.length < MAX_SPARKS) this.sparks.push(o);
  }

  burst(s) {
    const [c1, c2] = PALETTES[s.pal];
    const { tx: x, ty: y } = s;
    this.flash = Math.min(1, this.flash + 0.5);
    this.sfx.boom(s.kind === 'willow' ? 0.7 : 1);
    this.env.haptic('light');
    if (s.kind === 'peony') {
      for (let i = 0; i < 90; i++) {
        const a = rand(0, TAU);
        const v = rand(60, 170);
        this.spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1, 1.6), max: 1.6, c: Math.random() < 0.7 ? c1 : c2, drag: 1.6, g: 60, size: 1.8, tw: 0 });
      }
    } else if (s.kind === 'willow') {
      for (let i = 0; i < 70; i++) {
        const a = rand(0, TAU);
        const v = rand(40, 120);
        this.spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: rand(2.2, 3), max: 3, c: '#ffcf6a', drag: 1.2, g: 40, size: 1.5, trail: true, tw: 0 });
      }
    } else if (s.kind === 'ring') {
      const tilt = rand(0.35, 1);
      const rot = rand(0, TAU);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        const v = 130;
        const ex = Math.cos(a) * v;
        const ey = Math.sin(a) * v * tilt;
        this.spark({ x, y, vx: ex * Math.cos(rot) - ey * Math.sin(rot), vy: ex * Math.sin(rot) + ey * Math.cos(rot), life: 1.3, max: 1.3, c: c1, drag: 1.5, g: 30, size: 2, tw: 0 });
      }
      for (let i = 0; i < 16; i++) {
        const a = rand(0, TAU);
        this.spark({ x, y, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, life: 1, max: 1, c: c2, drag: 1.5, g: 30, size: 1.6, tw: 0 });
      }
    } else if (s.kind === 'heart') {
      for (let i = 0; i < 70; i++) {
        const t = (i / 70) * TAU;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        this.spark({ x, y, vx: hx * 8, vy: hy * 8, life: 1.4, max: 1.4, c: i % 3 ? '#ff4a8a' : '#ffc0d8', drag: 1.6, g: 25, size: 2, tw: 0 });
      }
    } else {
      for (let i = 0; i < 50; i++) {
        const a = rand(0, TAU);
        const v = rand(50, 140);
        this.spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.7, 1.1), max: 1.1, c: '#fff6d8', drag: 1.8, g: 50, size: 1.6, crackle: true, tw: 0 });
      }
      this.after(0.75, () => this.sfx.crackle());
    }
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 2.5);
    // play back a saved show
    if (this.play) {
      const el = this.t - this.play.t0;
      while (this.play.i < this.show.length && this.show[this.play.i].t <= el) {
        const s = this.show[this.play.i++];
        this.launch(s.x, s.y, s.k, s.pal);
      }
      if (this.play.i >= this.show.length && el > (this.show[this.show.length - 1].t + 3)) {
        this.play = null;
        this.refresh();
      }
    }
    for (const s of this.shells) {
      s.t += dt;
      if (s.t >= s.dur) this.burst(s);
    }
    this.shells = this.shells.filter((s) => s.t < s.dur);
    const out = [];
    for (const p of this.sparks) {
      p.px = p.x;
      p.py = p.y;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.crackle && p.life < 0.25 && !p.popped) {
        p.popped = true;
        for (let i = 0; i < 3; i++) {
          const a = rand(0, TAU);
          out.push({ x: p.x, y: p.y, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.25, max: 0.25, c: '#ffffff', drag: 2, g: 0, size: 1.4, tw: 0 });
        }
      }
      if (p.life > 0) out.push(p);
    }
    this.sparks = out.slice(0, MAX_SPARKS);
    for (const st of this.stars) st.tw += dt * 2;
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, GROUND, ['#020310', '#0a0c26', '#1a1840']));
    for (const st of this.stars) this.circle(st.x, st.y, st.r, `rgba(255,255,255,${0.35 + Math.sin(st.tw) * 0.25})`);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(120,110,200,${this.flash * 0.12})`;
      ctx.fillRect(-this.ex, -this.ey, W + this.ex * 2, GROUND + this.ey);
    }
    // shells rising
    for (const s of this.shells) {
      const e = s.t / s.dur;
      const x = s.x + (s.tx - s.x) * e;
      const y = s.y + (s.ty - s.y) * (1 - (1 - e) * (1 - e));
      this.circle(x, y, 2.2, '#fff4d0');
      this.circle(x, y + 8, 1.5, 'rgba(255,200,120,0.5)');
      this.circle(x, y + 16, 1, 'rgba(255,200,120,0.25)');
    }
    // sparks, glowing
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.sparks) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.trail) {
        ctx.strokeStyle = `rgba(255,190,90,${a * 0.6})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.px ?? p.x, (p.py ?? p.y) - 3);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.6), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // the town below
    const roofs = [[0, 452], [34, 430], [70, 464], [104, 418], [140, 446], [172, 400], [204, 440], [236, 424], [268, 456], [300, 410], [332, 444]];
    ctx.fillStyle = '#0a0a18';
    ctx.beginPath();
    ctx.moveTo(-this.ex, H + this.ey);
    ctx.lineTo(-this.ex, 452);
    for (const [x, y] of roofs) {
      ctx.lineTo(x, y);
      ctx.lineTo(x + 32, y);
    }
    ctx.lineTo(W + this.ex, 444);
    ctx.lineTo(W + this.ex, H + this.ey);
    ctx.fill();
    roofs.forEach(([x, y], i) => {
      for (let k = 0; k < 3; k++) {
        const lit = (i * 7 + k * 3) % 5 < 2;
        if (lit) {
          ctx.fillStyle = 'rgba(255,214,120,0.7)';
          ctx.fillRect(x + 6 + k * 8, y + 10, 4, 6);
        }
      }
    });
    ctx.fillStyle = '#05050c';
    ctx.fillRect(-this.ex, GROUND + 18, W + this.ex * 2, H + this.ey - GROUND);
    if (this.rec) {
      const on = Math.sin(this.t * 6) > 0;
      this.circle(26, 26, 7, on ? '#ff4a6a' : 'rgba(255,74,106,0.3)');
      this.text('REC', 52, 26, { size: 12, color: '#ff8aa0' });
    }
    if (this.play) this.text('▶ Playing your show', W / 2, 26, { size: 13, color: '#ffe58a' });
    if (this.total === 0 && this.state === 'play') this.text('Tap the sky!', W / 2, 220, { size: 20, color: 'rgba(255,255,255,0.6)' });
  }
}
