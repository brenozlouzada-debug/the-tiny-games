// colorsnap.js — Color Snap
// A colour word appears, painted in a different colour. Sometimes you must tap the colour of the INK, sometimes
// the colour the WORD names, and the rule can flip at any moment. You have 60 seconds. Mistakes cost time, and a
// streak of right answers earns bonus points. It gets trickier as you go: the buttons turn into words, more
// colours join in, and eventually the buttons move around.
import { Game, clamp, shuffle, roundRectPath } from './kit.js';

const TIME = 60;
const COLORS = [
  { name: 'RED', c: '#ff4a5a' },
  { name: 'BLUE', c: '#3a8aff' },
  { name: 'GREEN', c: '#3ad06a' },
  { name: 'YELLOW', c: '#ffd02a' },
  { name: 'PURPLE', c: '#a05aff' },
  { name: 'ORANGE', c: '#ff8a2a' },
];

export default class ColorSnapGame extends Game {
  constructor(env) {
    super(env, { id: 'colorsnap', bg: '#141428' });
    this.score = 0;
    this.time = TIME;
    this.streak = 0;
    this.q = null;
    this.order = [0, 1, 2, 3];
    this.flash = 0;
    this.pop = 0;
    this.ruleFlip = 0;
  }

  init() {
    this.env.hud.set([['score', 'Score', 0], ['time', 'Time', TIME], ['streak', 'Streak', 0]]);
  }

  intro() {
    this.showIntro({
      kicker: 'Brain',
      title: 'Color Snap',
      steps: [
        'A colour word appears in a different colour of paint.',
        'If it says <b>INK</b>, tap the colour of the paint. If it says <b>WORD</b>, tap the colour the word names.',
        'The rule can flip at any time! Wrong answers cost 3 seconds. Streaks earn bonus points.',
      ],
      play: 'Start (60 seconds)',
    });
  }

  reset() {
    this.score = 0;
    this.time = TIME;
    this.streak = 0;
    this.right = 0;
    this.wrong = 0;
    this.best5 = 0;
    this.rule = 'ink';
    this.newQ(true);
    this.sync();
  }

  // how hard things are right now
  stage() {
    const r = this.right;
    return { words: r >= 8, six: r >= 16, move: r >= 26 };
  }

  newQ(first) {
    const st = this.stage();
    const n = st.six ? 6 : 4;
    const word = Math.floor(Math.random() * n);
    let ink = Math.floor(Math.random() * n);
    while (ink === word) ink = Math.floor(Math.random() * n);
    const oldRule = this.rule;
    if (!first && Math.random() < 0.35) this.rule = this.rule === 'ink' ? 'word' : 'ink';
    if (this.rule !== oldRule) {
      this.ruleFlip = 1;
      this.sfx.whoosh();
    }
    if (!this.q || this.q.n !== n || st.move) this.order = st.move ? shuffle([...Array(n).keys()]) : [...Array(n).keys()];
    // when buttons show words, each word gets painted in some other colour to confuse you
    const paint = this.order.map((i) => {
      let k = Math.floor(Math.random() * n);
      while (k === i) k = Math.floor(Math.random() * n);
      return k;
    });
    this.q = { word, ink, n, paint, answer: this.rule === 'ink' ? ink : word, t: 0 };
    this.pop = 1;
    this.layout();
  }

  layout() {
    const n = this.q.n;
    const cols = n === 6 ? 3 : 2;
    const bw = n === 6 ? 100 : 150;
    const bh = 78;
    const gap = 12;
    const x0 = (this.W - (cols * bw + (cols - 1) * gap)) / 2;
    const y0 = 380;
    this.slots = this.order.map((ci, k) => ({ ci, x: x0 + (k % cols) * (bw + gap), y: y0 + Math.floor(k / cols) * (bh + gap), w: bw, h: bh, hit: 0, k }));
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', this.score);
    hud.update('time', Math.ceil(this.time));
    hud.update('streak', this.streak);
  }

  down(p) {
    if (this.state !== 'play') return;
    const s = this.slots.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (s) this.choose(s);
  }

  key(e) {
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(e.code);
    if (i >= 0 && this.slots[i] && this.state === 'play') this.choose(this.slots[i]);
  }

  choose(s) {
    s.hit = 1;
    if (s.ci === this.q.answer) {
      this.right++;
      this.streak++;
      this.best5 = Math.max(this.best5, this.streak);
      const bonus = this.streak >= 10 ? 3 : this.streak >= 5 ? 2 : 1;
      this.score += bonus;
      this.sfx.good(Math.min(this.streak, 10));
      this.env.haptic('light');
      this.fx.burst(s.x + s.w / 2, s.y + s.h / 2, { count: 10 + bonus * 4, colors: [COLORS[s.ci].c, '#ffffff'], speed: 160, life: 0.5, size: 3 });
      this.newQ();
    } else {
      this.wrong++;
      this.streak = 0;
      this.time = Math.max(0, this.time - 3);
      this.flash = 1;
      this.sfx.wrong();
      this.env.haptic('error');
      this.shake.add(5);
      this.newQ();
    }
    this.sync();
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 3);
    this.pop = Math.max(0, this.pop - dt * 6);
    this.ruleFlip = Math.max(0, this.ruleFlip - dt * 2);
    if (this.slots) for (const s of this.slots) s.hit = Math.max(0, s.hit - dt * 5);
    if (this.state !== 'play') return;
    const before = Math.ceil(this.time);
    this.time -= dt;
    if (Math.ceil(this.time) !== before) {
      this.env.hud.update('time', Math.max(0, Math.ceil(this.time)));
      if (this.time <= 5 && this.time > 0) this.sfx.tick(false);
    }
    if (this.time <= 0) this.finish();
  }

  finish() {
    this.state = 'over';
    this.sfx.buzzer();
    const isBest = this.saveBest({ score: this.score, right: this.right }, (o, n) => n.score > o.score);
    const acc = this.right + this.wrong ? Math.round((this.right / (this.right + this.wrong)) * 100) : 0;
    this.gameOver({
      kicker: 'Time’s up',
      title: isBest ? 'New best!' : `${this.score} points`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Score', this.score], ['Right', `${this.right} (${acc}%)`], ['Best streak', this.best5]],
    }, 0.5);
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#1e1a3a', '#141428', '#0e0e1e']));
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,60,80,${this.flash * 0.25})`;
      ctx.fillRect(-this.ex, -this.ey, W + this.ex * 2, H + this.ey * 2);
    }
    if (!this.q) return;
    // time bar
    const frac = clamp(this.time / TIME, 0, 1);
    this.panel(30, 40, W - 60, 10, 5, 'rgba(255,255,255,0.1)');
    this.panel(30, 40, (W - 60) * frac, 10, 5, frac < 0.2 ? '#ff6b6b' : '#7af0b0');
    // the rule
    const ink = this.rule === 'ink';
    const rs = 1 + this.ruleFlip * 0.25;
    ctx.save();
    ctx.translate(W / 2, 100);
    ctx.scale(rs, rs);
    this.panel(-92, -24, 184, 48, 24, ink ? '#ffffff' : '#ffe58a');
    this.text(ink ? '🖌  INK colour' : '📖  WORD says', 0, 1, { size: 19, color: '#141428' });
    ctx.restore();
    if (this.ruleFlip > 0.3) this.text('The rule flipped!', W / 2, 142, { size: 13, color: `rgba(255,229,138,${this.ruleFlip})` });
    // the word
    const q = this.q;
    const s = 1 + this.pop * 0.15;
    ctx.save();
    ctx.translate(W / 2, 250);
    ctx.scale(s, s);
    this.panel(-150, -64, 300, 128, 26, 'rgba(255,255,255,0.06)');
    this.text(COLORS[q.word].name, 0, 2, { size: COLORS[q.word].name.length > 5 ? 52 : 60, color: COLORS[q.ink].c });
    ctx.restore();
    // buttons
    const st = this.stage();
    for (const b of this.slots) {
      const col = COLORS[b.ci];
      const press = 1 - b.hit * 0.06;
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(press, press);
      ctx.beginPath();
      roundRectPath(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 20);
      if (st.words) {
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        ctx.stroke();
        const paint = COLORS[q.paint[b.k] ?? b.ci].c;
        this.text(col.name, 0, 1, { size: b.w < 120 ? 17 : 22, color: paint });
      } else {
        ctx.fillStyle = col.c;
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        roundRectPath(ctx, -b.w / 2 + 6, -b.h / 2 + 5, b.w - 12, b.h * 0.35, 14);
        ctx.fill();
      }
      ctx.restore();
    }
    if (st.words && this.right === 8) this.text('Now the buttons are words. Read carefully!', W / 2, 360, { size: 12, color: 'rgba(255,255,255,0.6)' });
    if (this.streak >= 5) this.text(`🔥 Streak ${this.streak}  ·  +${this.streak >= 10 ? 3 : 2} each`, W / 2, 600, { size: 14, color: '#ffb46a' });
  }
}
