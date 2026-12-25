// duel.js — Rope Duel
// A tug-of-war played with animal cards. You and your rival each hold the same seven animals, 1 to 7. Each round
// you both pick one in secret; the bigger animal pulls the rope one step, or two if it is much bigger. But the
// tiny mouse scares the mighty elephant. Pull the knot over your line, or have it on your side after seven rounds.
// Beat six rivals in a row, each with their own habits.
import { Game, clamp, pick, roundRectPath, easeOutBack } from './kit.js';

const ANIMALS = [
  { v: 1, name: 'Mouse', e: '🐭' },
  { v: 2, name: 'Frog', e: '🐸' },
  { v: 3, name: 'Fox', e: '🦊' },
  { v: 4, name: 'Wolf', e: '🐺' },
  { v: 5, name: 'Bear', e: '🐻' },
  { v: 6, name: 'Rhino', e: '🦏' },
  { v: 7, name: 'Elephant', e: '🐘' },
];
const WIN = 5;
const RIVALS = [
  { name: 'Pip', e: '🐥', tip: 'Picks at random.', style: 'random' },
  { name: 'Bruno', e: '🐗', tip: 'Loves his big animals and plays them early.', style: 'big' },
  { name: 'Mina', e: '🐼', tip: 'Saves her best animals for last.', style: 'small' },
  { name: 'Sly', e: '🦝', tip: 'Waits for your elephant with her mouse.', style: 'sneaky' },
  { name: 'Odo', e: '🦉', tip: 'Counts your cards and plays just enough.', style: 'counter' },
  { name: 'Queen Tilly', e: '🐯', tip: 'Thinks a round ahead. Good luck!', style: 'smart' },
];

// how many steps the round winner pulls, from the player's side: positive pulls toward you
function outcome(mine, theirs) {
  if (mine === theirs) return 0;
  if (mine === 1 && theirs === 7) return 3;
  if (mine === 7 && theirs === 1) return -3;
  const d = mine - theirs;
  return Math.sign(d) * (Math.abs(d) >= 4 ? 2 : 1);
}

export default class DuelGame extends Game {
  constructor(env) {
    super(env, { id: 'duel', bg: '#1a2a1a' });
    this.ladder = this.load('ladder', { beaten: 0 });
    this.knot = 0;
    this.shown = 0;
    this.hand = [];
    this.theirs = [];
  }

  init() {
    this.env.hud.set([['rival', 'Rival', '1/6'], ['round', 'Round', '1/7'], ['beaten', 'Beaten', this.ladder.beaten]]);
  }

  intro() {
    const html = `<div class="duel-ladder">${RIVALS.map((r, i) => `<span class="${i < this.ladder.beaten ? 'won' : i === this.ladder.beaten ? 'next' : ''}">${r.e}</span>`).join('')}</div>`;
    this.showIntro({
      kicker: 'Tactics',
      title: 'Rope Duel',
      steps: [
        'You both hold animals <b>1 to 7</b>. Each round, pick one. The <b>bigger animal</b> pulls the rope one step, or <b>two</b> if it beats by 4 or more.',
        'The <b>mouse</b> scares the <b>elephant</b> and pulls 3!',
        `Get the knot to <b>${WIN}</b> on your side, or ahead after seven rounds. Beat all six rivals.`,
      ],
      html,
      play: this.ladder.beaten >= RIVALS.length ? 'Play the champions again' : `Duel ${RIVALS[this.ladder.beaten].name}`,
    });
  }

  pauseNote() { return `Round ${this.round + 1} vs ${this.rival.name}`; }

  reset() {
    this.ri = this.ladder.beaten % RIVALS.length;
    this.rival = RIVALS[this.ri];
    this.hand = ANIMALS.map((a) => ({ ...a, used: false, x: 0, y: 0, lift: 0 }));
    this.theirs = ANIMALS.map((a) => ({ ...a, used: false }));
    this.knot = 0;
    this.shown = 0;
    this.round = 0;
    this.history = [];
    this.reveal = null;
    this.busy = false;
    this.env.hud.update('rival', `${this.ri + 1}/6`);
    this.env.hud.update('beaten', this.ladder.beaten);
    this.env.hud.update('round', '1/7');
    this.env.toast(`${this.rival.e} ${this.rival.name}: ${this.rival.tip}`);
  }

  // the rival's choice depends on their style
  choose() {
    const left = this.theirs.filter((c) => !c.used).map((c) => c.v);
    const mine = this.hand.filter((c) => !c.used).map((c) => c.v);
    const s = this.rival.style;
    if (left.length === 1) return left[0];
    if (s === 'random') return pick(left);
    if (s === 'big') return Math.random() < 0.75 ? Math.max(...left) : pick(left);
    if (s === 'small') {
      const notMouse = left.filter((v) => v !== 1);
      return Math.random() < 0.75 && notMouse.length ? Math.min(...notMouse) : pick(left);
    }
    if (s === 'sneaky') {
      if (left.includes(1) && mine.includes(7) && Math.random() < 0.45) return 1;
      return pick(left.filter((v) => v !== 1)) || 1;
    }
    // counter and smart read your habits: do you tend to play big or small animals?
    const guess = this.predict();
    if (s === 'smart' && guess === 7 && left.includes(1) && Math.random() < 0.7) return 1;
    const beat = left.filter((v) => outcome(guess, v) < 0).sort((a, b) => a - b);
    if (beat.length && Math.random() < (s === 'smart' ? 0.85 : 0.65)) return beat[0];
    const spare = left.filter((v) => !(v === 1 && mine.includes(7)));
    const pool = spare.length ? spare : left;
    return s === 'smart' ? Math.min(...pool) : pick(pool);
  }

  // where in your remaining hand you usually play, from 0 (smallest) to 1 (biggest)
  predict() {
    const mine = this.hand.filter((c) => !c.used).map((c) => c.v).sort((a, b) => a - b);
    if (!this.history.length) return mine[Math.floor(mine.length / 2)];
    const avg = this.history.reduce((a, h) => a + h.rank, 0) / this.history.length;
    return mine[Math.round(avg * (mine.length - 1))];
  }

  play(card) {
    if (this.state !== 'play' || this.busy || card.used) return;
    this.busy = true;
    const order = this.hand.filter((c) => !c.used).map((c) => c.v).sort((a, b) => a - b);
    const rank = order.length > 1 ? order.indexOf(card.v) / (order.length - 1) : 0.5;
    const their = this.choose();
    card.used = true;
    this.theirs.find((c) => c.v === their).used = true;
    const pull = outcome(card.v, their);
    this.reveal = { mine: card, theirs: ANIMALS[their - 1], pull, t: 0 };
    this.sfx.flip();
    this.after(0.7, () => {
      this.knot = clamp(this.knot + pull, -WIN, WIN);
      this.history.push({ mine: card.v, theirs: their, pull, rank });
      if (pull > 0) {
        this.sfx.good(pull + 2);
        this.env.haptic('success');
      } else if (pull < 0) {
        this.sfx.bad();
        this.env.haptic('error');
        this.shake.add(4);
      } else this.sfx.thud();
      if (card.v === 1 && their === 7) this.env.toast('The mouse scared the elephant!');
      if (card.v === 7 && their === 1) this.env.toast('Eek! Their mouse scared your elephant');
    });
    this.after(1.8, () => {
      this.reveal = null;
      this.round++;
      this.busy = false;
      this.env.hud.update('round', `${Math.min(7, this.round + 1)}/7`);
      if (Math.abs(this.knot) >= WIN || this.round >= 7) this.end();
    });
  }

  end() {
    let k = this.knot;
    if (k === 0) {
      // level knot: whoever won more rounds edges it
      const won = this.history.filter((h) => h.pull > 0).length;
      const lost = this.history.filter((h) => h.pull < 0).length;
      k = Math.sign(won - lost);
      if (k) this.env.toast(`Knot in the middle: ${won > lost ? 'you' : 'they'} won more rounds`);
    }
    if (k === 0) {
      this.state = 'over';
      this.sfx.miss();
      this.env.overlay.show({
        kicker: 'Dead even',
        title: 'A tie!',
        text: 'The knot sits right in the middle. Go again?',
        buttons: [
          { label: 'Rematch', primary: true, action: () => this.begin() },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
      return;
    }
    const won = k > 0;
    if (won && this.ladder.beaten === this.ri) {
      this.ladder.beaten = Math.min(RIVALS.length, this.ladder.beaten + 1);
      this.save('ladder', this.ladder);
    }
    const best = this.best();
    if (!best || this.ladder.beaten > best.beaten) this.saveBest({ beaten: this.ladder.beaten }, () => true);
    this.sfx[won ? 'win' : 'lose']();
    const champ = won && this.ladder.beaten >= RIVALS.length && this.ri === RIVALS.length - 1;
    this.state = 'over';
    this.after(0.4, () => this.env.overlay.show({
      kicker: won ? `${this.rival.name} is pulled over` : `${this.rival.name} wins the pull`,
      title: champ ? 'Rope champion!' : won ? 'You win!' : 'So close',
      badge: champ ? 'All six rivals beaten' : '',
      stats: [['Knot', `${this.knot > 0 ? '+' : ''}${this.knot}`], ['Rounds', this.round], ['Rivals beaten', `${this.ladder.beaten}/6`]],
      buttons: [
        { label: won && !champ ? 'Next rival' : 'Rematch', primary: true, action: () => this.begin() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  cardRect(i) {
    const w = 46;
    const gap = 4;
    const total = 7 * w + 6 * gap;
    return { x: (this.W - total) / 2 + i * (w + gap), y: 520, w, h: 74 };
  }

  down(p) {
    if (this.state !== 'play' || this.busy) return;
    this.hand.forEach((c, i) => {
      const r = this.cardRect(i);
      if (!c.used && p.x > r.x && p.x < r.x + r.w && p.y > r.y - 10 && p.y < r.y + r.h) this.play(c);
    });
  }

  key(e) {
    const n = Number(e.key);
    if (n >= 1 && n <= 7) this.play(this.hand[n - 1]);
  }

  update(dt) {
    this.shown += (this.knot - this.shown) * Math.min(1, dt * 5);
    if (this.reveal) this.reveal.t += dt;
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#8fd0ff', '#c8ecff', '#7ac070']));
    // field
    ctx.fillStyle = '#6ab060';
    ctx.fillRect(-this.ex, 300, W + this.ex * 2, H + this.ey - 300);
    ctx.fillStyle = '#5aa050';
    for (let x = -this.ex; x < W + this.ex; x += 40) ctx.fillRect(x, 300, 20, H + this.ey - 300);
    // mud pit in the middle
    ctx.fillStyle = '#7a5a3a';
    ctx.beginPath();
    ctx.ellipse(W / 2, 340, 54, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // win lines
    const step = 24;
    const cx = W / 2;
    for (const s of [-1, 1]) {
      ctx.fillStyle = s < 0 ? '#5ab8ff' : '#ff6b6b';
      ctx.fillRect(cx + s * WIN * step - 2, 300, 4, 80);
    }
    // the rope; positive knot pulls toward the player on the left
    const kx = cx - this.shown * step;
    ctx.strokeStyle = '#c8a070';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-this.ex, 320);
    ctx.quadraticCurveTo(kx, 332, W + this.ex, 320);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,80,40,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    this.circle(kx, 330, 10, '#ff4a6a', '#ffffff', 3);
    for (let i = -WIN; i <= WIN; i++) this.circle(cx - i * step, 372, i === 0 ? 3 : 2, 'rgba(255,255,255,0.6)');
    // pullers
    this.text('🧒', 40 - this.shown * 2, 300, { size: 46 });
    this.text(this.rival ? this.rival.e : '🐥', W - 40 - this.shown * 2, 300, { size: 46 });
    this.text('You', 40, 250, { size: 13, color: '#1a3a5a' });
    this.text(this.rival ? this.rival.name : '', W - 40, 250, { size: 13, color: '#5a1a1a' });
    // rival's cards left
    if (this.theirs.length) {
      this.text('Their animals left', W / 2, 92, { size: 12, color: 'rgba(20,40,60,0.7)' });
      this.theirs.forEach((c, i) => {
        const x = W / 2 + (i - 3) * 40;
        ctx.globalAlpha = c.used ? 0.25 : 1;
        this.panel(x - 17, 104, 34, 40, 8, 'rgba(255,255,255,0.75)');
        this.text(c.e, x, 120, { size: 18 });
        this.text(String(c.v), x, 137, { size: 10, color: '#3a4a5a' });
        ctx.globalAlpha = 1;
      });
    }
    // the face-off
    if (this.reveal) {
      const r = this.reveal;
      const pop = easeOutBack(clamp(r.t / 0.35, 0, 1));
      this.drawCard(ctx, W / 2 - 60, 200, r.mine, pop, r.pull > 0);
      this.drawCard(ctx, W / 2 + 60, 200, r.theirs, r.t > 0.25 ? easeOutBack(clamp((r.t - 0.25) / 0.35, 0, 1)) : 0, r.pull < 0);
      if (r.t > 0.6) {
        const txt = r.pull > 0 ? `You pull ${r.pull}!` : r.pull < 0 ? `They pull ${-r.pull}` : 'A stand-off';
        this.panel(W / 2 - 80, 400, 160, 36, 14, 'rgba(10,30,20,0.7)');
        this.text(txt, W / 2, 418, { size: 16, color: r.pull > 0 ? '#7af0b0' : r.pull < 0 ? '#ff9a9a' : '#ffffff' });
      }
    } else if (this.state === 'play') {
      this.panel(W / 2 - 110, 400, 220, 36, 14, 'rgba(10,30,20,0.55)');
      this.text('Pick an animal to play', W / 2, 418, { size: 15 });
    }
    // your hand
    this.hand.forEach((c, i) => {
      const r = this.cardRect(i);
      ctx.globalAlpha = c.used ? 0.2 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      roundRectPath(ctx, r.x + 1, r.y + 4, r.w, r.h, 10);
      ctx.fill();
      this.panel(r.x, r.y, r.w, r.h, 10, '#fffaf0', '#c8b890');
      this.text(c.e, r.x + r.w / 2, r.y + 30, { size: 26 });
      this.text(String(c.v), r.x + r.w / 2, r.y + 60, { size: 16, color: '#3a2a1a' });
      ctx.globalAlpha = 1;
    });
  }

  drawCard(ctx, x, y, card, s, win) {
    if (s <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    this.panel(-42, -56, 84, 112, 14, '#fffaf0', win ? '#ffd34a' : '#c8b890');
    if (win) {
      ctx.strokeStyle = '#ffd34a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      roundRectPath(ctx, -42, -56, 84, 112, 14);
      ctx.stroke();
    }
    this.text(card.e, 0, -10, { size: 44 });
    this.text(`${card.v} · ${card.name}`, 0, 36, { size: 12, color: '#3a2a1a' });
    ctx.restore();
  }
}
