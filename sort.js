// sort.js — Sort Rush
// Things drop down the chute one at a time. Swipe (or tap) left or right to throw each into the right bin before
// it reaches the bottom. The bins change every ten items, from fruit and veg to sky and sea to day and night,
// and the chute keeps speeding up. Three wrong throws and the rush is over.
import { Game, clamp, shuffle, fmt, easeOutBack } from './kit.js';

const SETS = [
  [['Fruit', '🍎🍌🍇🍓🍍🥝🍑🍒🍉🍋🍐🥭'], ['Veggie', '🥕🥦🌽🥒🍆🥔🧅🫑🥬🧄🫛']],
  [['Hot', '🔥☕🌶️🌋☀️🍲🫖♨️🍜🥵'], ['Cold', '❄️🧊🍦⛄🐧🥶🍧🏔️☃️🌨️']],
  [['Sky', '🦅🐦✈️🎈☁️🚁🪁🌙🦋🛸'], ['Sea', '🐟🐙🦀🐳🐬🦈🐚🦑🐠⚓']],
  [['Pet', '🐶🐱🐹🐰🐢🦜🐠🐕🐈🐇'], ['Wild', '🦁🐯🐻🦒🐘🦓🦍🐊🦏🐺']],
  [['Day', '☀️🌻🏖️🐓🌈😎🕶️⛱️🌞🐝'], ['Night', '🌙⭐🦉🌌🛌🦇🌃🔦🕯️😴']],
  [['Food', '🍕🍔🍟🌮🍩🍪🧁🥐🍿🥨'], ['Toy', '🧸🪀🎲🪁🎮🧩🪅🎯🛹🤖']],
  [['Round', '⚽🏀🌕🍩🎱🍊🪀🏐🥯🔵'], ['Pointy', '🔺🌵🦔✏️📌🎄🍕⛰️🦄📐']],
  [['Wheels', '🚗🚲🛴🚌🛵🚜🛹🚂🏎️🚑'], ['No wheels', '⛵🚀🛶🚁🛷🏄🪂🚤🎈🛸']],
];
// one entry per emoji, keeping joined and variant emoji whole
const splitEmoji = (str) => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter().segment(str)].map((s) => s.segment)
  : Array.from(str.replace(/\uFE0F/g, '')));
const SPAN = 300; // the chute, top to bottom of the fall
const TOP = 140;
const LIVES = 3;
const PER_SET = 10;

export default class SortGame extends Game {
  constructor(env) {
    super(env, { id: 'sort', bg: '#14202e' });
    this.flying = [];
    this.banner = 0;
    this.left = PER_SET;
  }

  init() {
    this.env.hud.set([['score', 'Score', 0], ['sorted', 'Sorted', 0], ['lives', 'Lives', '♥♥♥']]);
  }

  intro() {
    const b = this.best();
    this.showIntro({
      kicker: 'Reflex',
      title: 'Sort Rush',
      steps: [
        '<b>Swipe left or right</b>, or tap a side, to throw each item into the right bin.',
        'The bins change every 10 items. Watch the labels!',
        `Faster throws score more. Three mistakes and you’re out.${b ? ` Best: <b>${fmt(b.score)}</b>.` : ''}`,
      ],
      play: 'Start sorting',
    });
  }

  pauseNote() { return `${this.sorted} sorted`; }

  reset() {
    this.score = 0;
    this.sorted = 0;
    this.lives = LIVES;
    this.streak = 0;
    this.order = shuffle(SETS.map((_, i) => i));
    this.setIdx = -1;
    this.flying = [];
    this.item = null;
    this.nextSet();
    this.sync();
  }

  nextSet() {
    this.setIdx++;
    const set = SETS[this.order[this.setIdx % SETS.length]];
    this.bins = set.map(([name]) => name);
    const pool = [];
    set.forEach(([, items], side) => {
      for (const e of splitEmoji(items)) pool.push({ e, side });
    });
    this.pool = shuffle(pool);
    this.left = PER_SET;
    this.banner = 1.6;
    this.item = null;
    this.waitT = 1.3;
    if (this.setIdx > 0) this.sfx.whoosh();
  }

  fallTime() { return Math.max(1.15, 3 - this.sorted * 0.045); }

  newItem() {
    if (!this.pool.length) this.nextSet();
    const it = this.pool.pop();
    this.item = { ...it, y: 0, age: 0, wob: 0 };
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('sorted', this.sorted);
    hud.update('lives', this.lives > 0 ? '♥'.repeat(this.lives) : '–');
    hud.warn('lives', this.lives === 1);
  }

  throwTo(side) {
    const it = this.item;
    if (!it || this.state !== 'play' || this.banner > 0.3) return;
    this.item = null;
    const right = side === it.side;
    const y = TOP + it.y * SPAN;
    this.flying.push({ e: it.e, x: 180, y, vx: side ? 520 : -520, vy: -260, t: 0, ok: right, side });
    if (right) {
      this.sorted++;
      this.streak++;
      const speed = clamp(1 - it.age / this.fallTime(), 0, 1);
      const pts = 10 + Math.round(speed * 15) + Math.min(20, this.streak);
      this.score += pts;
      this.fx.text(`+${pts}`, side ? 270 : 90, 470, { color: '#7af0b0', size: 20 });
      this.sfx.good(Math.min(8, this.streak));
      this.env.haptic('light');
    } else {
      this.miss(`That goes in ${this.bins[it.side]}`);
    }
    this.left--;
    this.sync();
    if (this.state === 'play') {
      if (this.left <= 0) {
        this.nextSet();
      } else {
        this.waitT = 0.18;
      }
    }
  }

  miss(text) {
    this.lives--;
    this.streak = 0;
    this.shake.add(6);
    this.sfx.bad();
    this.env.haptic('error');
    this.msg = { text, t: 1.3 };
    this.sync();
    if (this.lives <= 0) {
      const isBest = this.saveBest({ score: this.score, sorted: this.sorted }, (o, n) => n.score > o.score);
      this.sfx.lose();
      this.gameOver({
        kicker: 'Out of lives',
        title: isBest ? 'New best!' : `${fmt(this.score)} points`,
        badge: isBest ? 'Personal best' : '',
        stats: [['Score', fmt(this.score)], ['Sorted', this.sorted], ['Bin sets seen', this.setIdx + 1]],
      }, 1);
    }
  }

  up(p, d, cancel) {
    if (cancel || this.state !== 'play') return;
    const dx = p.x - d.x0;
    if (Math.abs(dx) > 24) this.throwTo(dx > 0 ? 1 : 0);
    else this.throwTo(p.x > this.W / 2 ? 1 : 0);
  }

  key(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.throwTo(0);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.throwTo(1);
  }

  update(dt) {
    this.flying = this.flying.filter((f) => {
      f.t += dt;
      f.vy += 1300 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      return f.t < 0.6;
    });
    if (this.msg) {
      this.msg.t -= dt;
      if (this.msg.t <= 0) this.msg = null;
    }
    this.banner = Math.max(0, this.banner - dt);
    if (this.state !== 'play') return;
    if (!this.item) {
      this.waitT -= dt;
      if (this.waitT <= 0) this.newItem();
      return;
    }
    const it = this.item;
    it.age += dt;
    it.y = it.age / this.fallTime();
    if (it.y >= 1) {
      this.item = null;
      this.left--;
      this.miss('Too slow!');
      if (this.state === 'play') {
        if (this.left <= 0) this.nextSet();
        else this.waitT = 0.3;
      }
    }
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#1a2a40', '#14202e', '#101820']));
    // chute
    this.panel(130, TOP - 50, 100, SPAN + 70, 24, 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.1)');
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let y = TOP - 30; y < TOP + SPAN; y += 24) {
      const o = (this.t * 60) % 24;
      ctx.beginPath();
      ctx.moveTo(140, y + o);
      ctx.lineTo(220, y + o);
      ctx.stroke();
    }
    // danger line
    ctx.fillStyle = 'rgba(255,90,90,0.5)';
    ctx.fillRect(130, TOP + SPAN + 16, 100, 4);
    // bins
    const binY = 480;
    const binH = 120;
    for (let side = 0; side < 2; side++) {
      const x = side ? 192 : 14;
      const w = 154;
      const col = side ? '#5ab8ff' : '#ff9a5a';
      const g = ctx.createLinearGradient(0, binY, 0, binY + binH);
      g.addColorStop(0, col);
      g.addColorStop(1, side ? '#2a5a9a' : '#9a4a2a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, binY);
      ctx.lineTo(x + w, binY);
      ctx.lineTo(x + w - 10, binY + binH);
      ctx.lineTo(x + 10, binY + binH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, binY, w, 10);
      const pop = this.banner > 0 ? easeOutBack(clamp(1 - (this.banner - 0.8) / 0.8, 0, 1)) : 1;
      ctx.save();
      ctx.translate(x + w / 2, binY + 58);
      ctx.scale(pop, pop);
      this.text(this.bins ? this.bins[side] : '', 0, 0, { size: this.bins && this.bins[side].length > 7 ? 20 : 26 });
      ctx.restore();
      this.text(side ? '→' : '←', x + w / 2, binY + 94, { size: 18, color: 'rgba(255,255,255,0.7)' });
    }
    // the falling item
    if (this.item) {
      const it = this.item;
      const y = TOP + it.y * SPAN;
      const danger = it.y > 0.7;
      this.circle(180, y, 36, danger ? 'rgba(255,90,90,0.25)' : 'rgba(255,255,255,0.12)');
      ctx.save();
      ctx.translate(180, y);
      ctx.rotate(Math.sin(this.t * 6) * 0.08);
      this.text(it.e, 0, 2, { size: 44 });
      ctx.restore();
    }
    for (const f of this.flying) {
      ctx.save();
      ctx.globalAlpha = clamp(1 - f.t / 0.6, 0, 1);
      ctx.translate(f.x, f.y);
      ctx.rotate(f.t * (f.side ? 8 : -8));
      this.text(f.e, 0, 0, { size: 40 });
      ctx.restore();
      if (!f.ok && f.t < 0.3) this.text('✗', f.x, f.y - 30, { size: 26, color: '#ff6b6b' });
    }
    // set banner
    if (this.banner > 0 && this.bins) {
      const a = clamp(this.banner / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      this.panel(40, 200, 280, 90, 22, 'rgba(10,16,30,0.9)', 'rgba(255,255,255,0.2)');
      this.text(this.setIdx === 0 ? 'Sort these!' : 'New bins!', W / 2, 228, { size: 15, color: '#ffe58a' });
      this.text(`${this.bins[0]}  or  ${this.bins[1]}`, W / 2, 262, { size: 24 });
      ctx.restore();
    }
    if (this.msg) this.text(this.msg.text, W / 2, 110, { size: 18, color: '#ff8a8a', alpha: clamp(this.msg.t * 2, 0, 1) });
    // progress dots for the current set
    for (let i = 0; i < PER_SET; i++) {
      this.circle(W / 2 + (i - (PER_SET - 1) / 2) * 14, 622, 4, i < PER_SET - this.left ? '#ffe58a' : 'rgba(255,255,255,0.15)');
    }
  }
}
