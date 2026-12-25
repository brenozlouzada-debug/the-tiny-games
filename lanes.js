// lanes.js — Lane Clash
// Three lanes, six turns, one card a turn. You and your rival play at the same time, then both cards flip.
// Each animal has a power and a trick that depends on where it stands. After six turns, the side with more power
// in a lane wins it; win two lanes to win the match. Build a streak against tougher and tougher rivals.
import { Game, clamp, rand, shuffle, roundRectPath, easeOutBack } from './kit.js';

const CARDS = [
  { id: 'bee', e: '🐝', p: 1, name: 'Bee', tip: '+1 to your other cards in this lane' },
  { id: 'hog', e: '🦔', p: 2, name: 'Hedgehog', tip: '−1 to each rival card in this lane' },
  { id: 'ele', e: '🐘', p: 5, name: 'Elephant', tip: 'Just very big' },
  { id: 'mouse', e: '🐭', p: 1, name: 'Mouse', tip: '+4 if the rival has more cards in this lane' },
  { id: 'owl', e: '🦉', p: 2, name: 'Owl', tip: '+2 in the middle lane' },
  { id: 'wolf', e: '🐺', p: 2, name: 'Wolf', tip: '+1 for each of your other cards in this lane' },
  { id: 'frog', e: '🐸', p: 2, name: 'Frog', tip: '+3 if no rival card is in this lane' },
  { id: 'fox', e: '🦊', p: 2, name: 'Fox', tip: '−2 to the strongest rival card in this lane' },
  { id: 'bear', e: '🐻', p: 4, name: 'Bear', tip: 'Strong and steady' },
  { id: 'gir', e: '🦒', p: 2, name: 'Giraffe', tip: '+1 to your cards in the lanes next door' },
  { id: 'oct', e: '🐙', p: 1, name: 'Octopus', tip: '+1 for each lane you have a card in' },
  { id: 'turtle', e: '🐢', p: 3, name: 'Turtle', tip: 'Rival tricks can’t lower it' },
];
const TURNS = 6;
const SLOTS = 3;
const LX = [8, 125, 242];
const LW = 110;
const NAMES = ['Pebble', 'Juniper', 'Mo', 'Captain Crumb', 'Wren', 'Biscuit', 'Professor Plum', 'Dot', 'Big Ollie', 'Saffron'];

// power of every card on the board, with all the tricks applied
function evaluate(board) {
  const out = [[[], [], []], [[], [], []]];
  for (let s = 0; s < 2; s++) {
    for (let l = 0; l < 3; l++) for (const c of board[s][l]) out[s][l].push({ c, p: c.p });
  }
  for (let s = 0; s < 2; s++) {
    const o = 1 - s;
    for (let l = 0; l < 3; l++) {
      const mine = out[s][l];
      const theirs = out[o][l];
      for (const m of mine) {
        const id = m.c.id;
        if (id === 'bee') for (const f of mine) if (f !== m) f.p += 1;
        if (id === 'mouse' && board[o][l].length > board[s][l].length) m.p += 4;
        if (id === 'owl' && l === 1) m.p += 2;
        if (id === 'wolf') m.p += mine.length - 1;
        if (id === 'frog' && !board[o][l].length) m.p += 3;
        if (id === 'gir') for (const nl of [l - 1, l + 1]) if (nl >= 0 && nl < 3) for (const f of out[s][nl]) f.p += 1;
        if (id === 'oct') m.p += board[s].filter((lane) => lane.length).length;
      }
      for (const m of mine) {
        const id = m.c.id;
        if (id === 'hog') for (const t of theirs) if (t.c.id !== 'turtle') t.p -= 1;
        if (id === 'fox') {
          const tgt = theirs.filter((t) => t.c.id !== 'turtle').sort((a, b) => b.p - a.p)[0];
          if (tgt) tgt.p -= 2;
        }
      }
    }
  }
  const totals = out.map((side) => side.map((lane) => lane.reduce((a, x) => a + Math.max(0, x.p), 0)));
  return { cards: out, totals };
}

function result(totals) {
  let me = 0;
  let them = 0;
  for (let l = 0; l < 3; l++) {
    if (totals[0][l] > totals[1][l]) me++;
    else if (totals[1][l] > totals[0][l]) them++;
  }
  if (me === them) {
    const a = totals[0].reduce((x, y) => x + y, 0);
    const b = totals[1].reduce((x, y) => x + y, 0);
    return a > b ? 1 : a < b ? -1 : 0;
  }
  return me > them ? 1 : -1;
}

export default class LanesGame extends Game {
  constructor(env) {
    super(env, { id: 'lanes', bg: '#1a1a2e' });
    this.board = [[[], [], []], [[], [], []]];
    this.hand = [];
    this.streak = 0;
    this.pickIdx = -1;
  }

  init() {
    this.env.hud.set([['turn', 'Turn', `1/${TURNS}`], ['streak', 'Streak', 0], ['best', 'Best', (this.best() && this.best().streak) || 0]]);
  }

  intro() {
    this.showIntro({
      kicker: 'Tactics',
      title: 'Lane Clash',
      steps: [
        '<b>Drag a card</b> into one of the three lanes, or tap a card then tap a lane. Your rival plays at the same time.',
        'Every animal has a <b>trick</b>; tap a card to read it. Powers update live.',
        'After six turns, win <b>two lanes</b> to win the match. Each win makes the next rival smarter.',
      ],
      play: 'Deal the cards',
    });
  }

  pauseNote() { return `Turn ${this.turn + 1} of ${TURNS}`; }

  reset() {
    this.board = [[[], [], []], [[], [], []]];
    this.decks = [shuffle(CARDS.map((c) => ({ ...c }))), shuffle(CARDS.map((c) => ({ ...c })))];
    this.hand = this.decks[0].splice(0, 3);
    this.aiHand = this.decks[1].splice(0, 3);
    this.turn = 0;
    this.pickIdx = -1;
    this.drag = null;
    this.grab = null;
    this.reveal = null;
    this.rival = NAMES[(this.streak + Math.floor(rand(0, 3))) % NAMES.length];
    this.draw1();
    this.sync();
  }

  draw1() {
    if (this.decks[0].length) this.hand.push(this.decks[0].shift());
    if (this.decks[1].length) this.aiHand.push(this.decks[1].shift());
  }

  sync() {
    this.env.hud.update('turn', `${Math.min(TURNS, this.turn + 1)}/${TURNS}`);
    this.env.hud.update('streak', this.streak);
  }

  // the rival scores every card and lane by how the board would look, a little blind to your play this turn
  aiPick() {
    const skill = clamp(0.35 + this.streak * 0.12, 0.35, 0.95);
    let best = null;
    for (const c of this.aiHand) {
      for (let l = 0; l < 3; l++) {
        if (this.board[1][l].length >= SLOTS) continue;
        this.board[1][l].push(c);
        const t = evaluate(this.board).totals;
        this.board[1][l].pop();
        let v = 0;
        for (let k = 0; k < 3; k++) v += clamp(t[1][k] - t[0][k], -5, 5) + (t[1][k] > t[0][k] ? 3 : 0);
        // keep big cards for later turns a little
        v -= this.turn < 3 && c.p >= 4 ? 1 : 0;
        v = v * skill + rand(0, 6) * (1 - skill);
        if (!best || v > best.v) best = { v, c, l };
      }
    }
    return best;
  }

  play(idx, lane) {
    if (this.state !== 'play' || this.reveal) return;
    const card = this.hand[idx];
    if (!card || this.board[0][lane].length >= SLOTS) {
      this.sfx.nope();
      return;
    }
    const ai = this.aiPick();
    this.hand.splice(idx, 1);
    this.pickIdx = -1;
    this.board[0][lane].push(card);
    if (ai) {
      this.aiHand.splice(this.aiHand.indexOf(ai.c), 1);
      this.board[1][ai.l].push(ai.c);
    }
    this.reveal = { mine: card, theirs: ai && ai.c, t: 0 };
    this.sfx.flip();
    this.env.haptic('light');
    this.after(0.9, () => {
      this.reveal = null;
      this.turn++;
      this.sync();
      if (this.turn >= TURNS) this.finish();
      else this.draw1();
    });
  }

  finish() {
    const { totals } = evaluate(this.board);
    const r = result(totals);
    this.state = 'over';
    if (r > 0) this.streak++;
    else if (r < 0) this.streak = 0;
    const isBest = r > 0 && this.saveBest({ streak: this.streak }, (o, n) => n.streak > o.streak);
    this.env.hud.update('best', (this.best() && this.best().streak) || 0);
    this.sync();
    this.sfx[r > 0 ? 'win' : r < 0 ? 'lose' : 'miss']();
    const lanes = [0, 1, 2].map((l) => `${totals[0][l]}–${totals[1][l]}`).join(' · ');
    this.after(0.8, () => this.env.overlay.show({
      kicker: `vs ${this.rival}`,
      title: r > 0 ? 'You win!' : r < 0 ? 'Rival wins' : 'A draw',
      badge: isBest ? `Best streak: ${this.streak}` : '',
      text: `Lanes ${lanes}`,
      stats: [['Win streak', this.streak]],
      buttons: [
        { label: r > 0 ? 'Next rival' : 'Play again', primary: true, action: () => this.begin() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  handRect(i) {
    const n = Math.max(1, this.hand.length);
    const w = 76;
    const gap = 8;
    const total = n * w + (n - 1) * gap;
    return { x: (this.W - total) / 2 + i * (w + gap), y: 502, w, h: 100 };
  }

  laneAt(p) {
    for (let l = 0; l < 3; l++) if (p.x > LX[l] - 4 && p.x < LX[l] + LW + 4 && p.y > 70 && p.y < 480) return l;
    return -1;
  }

  down(p) {
    if (this.state !== 'play' || this.reveal) return;
    for (let i = 0; i < this.hand.length; i++) {
      const r = this.handRect(i);
      if (p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) {
        this.grab = { i, x: p.x, y: p.y, ox: p.x - r.x, oy: p.y - r.y };
        return;
      }
    }
    const l = this.laneAt(p);
    if (l >= 0 && this.pickIdx >= 0) this.play(this.pickIdx, l);
  }

  move(p) {
    if (this.grab) {
      this.grab.x = p.x;
      this.grab.y = p.y;
    }
  }

  up(p, d) {
    const g = this.grab;
    this.grab = null;
    if (!g) return;
    if (d.moved < 10) {
      this.pickIdx = this.pickIdx === g.i ? -1 : g.i;
      this.sfx.tap(1);
      return;
    }
    const l = this.laneAt(p);
    if (l >= 0) this.play(g.i, l);
  }

  key(e) {
    const n = Number(e.key);
    if (n >= 1 && n <= 4) this.pickIdx = n - 1 < this.hand.length ? n - 1 : -1;
    const lane = { KeyA: 0, KeyS: 1, KeyD: 2 }[e.code];
    if (lane !== undefined && this.pickIdx >= 0) this.play(this.pickIdx, lane);
  }

  update(dt) {
    if (this.reveal) this.reveal.t += dt;
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#2a1a3e', '#1a1a2e', '#101828']));
    const ev = evaluate(this.board);
    const hidden = this.reveal && this.reveal.t < 0.35 ? this.reveal.theirs : null;
    for (let l = 0; l < 3; l++) {
      const x = LX[l];
      const lit = (this.grab && this.grab.y < 480 && this.laneAt(this.grab) === l) || (this.pickIdx >= 0 && !this.grab);
      this.panel(x, 74, LW, 400, 16, l === 1 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.05)', lit && this.board[0][l].length < SLOTS ? 'rgba(122,240,176,0.6)' : 'rgba(255,255,255,0.1)');
      if (l === 1) this.text('middle', x + LW / 2, 474 - 10, { size: 10, color: 'rgba(255,255,255,0.25)' });
      // rival cards, top
      ev.cards[1][l].forEach((m, i) => {
        if (m.c === hidden) return;
        this.drawMini(ctx, x + 8, 82 + i * 50, m, '#ff6b8b');
      });
      // totals band
      const a = ev.totals[0][l];
      const b = ev.totals[1][l];
      const y = 250;
      this.panel(x + 8, y, LW - 16, 52, 14, 'rgba(0,0,0,0.35)');
      this.text(String(b), x + LW / 2, y + 15, { size: 18, color: b > a ? '#ff8fa8' : 'rgba(255,143,168,0.55)' });
      this.text(String(a), x + LW / 2, y + 38, { size: 18, color: a > b ? '#7af0b0' : 'rgba(122,240,176,0.55)' });
      if (a !== b) this.text(a > b ? '▼' : '▲', x + LW - 22, y + 26, { size: 12, color: a > b ? '#7af0b0' : '#ff8fa8' });
      // your cards
      ev.cards[0][l].forEach((m, i) => this.drawMini(ctx, x + 8, 312 + i * 50, m, '#7af0b0'));
    }
    this.text(this.rival || '', W / 2, 62, { size: 12, color: 'rgba(255,143,168,0.8)' });
    // hand
    this.hand.forEach((c, i) => {
      if (this.grab && this.grab.i === i && this.grab.y < 490) return;
      const r = this.handRect(i);
      this.drawCard(ctx, r.x, r.y - (this.pickIdx === i ? 10 : 0), c, this.pickIdx === i);
    });
    if (this.grab && this.grab.y < 490) {
      const c = this.hand[this.grab.i];
      if (c) this.drawCard(ctx, this.grab.x - this.grab.ox, this.grab.y - this.grab.oy, c, true);
    }
    // tip line
    const tipCard = this.grab ? this.hand[this.grab.i] : this.hand[this.pickIdx];
    if (tipCard && this.state === 'play') this.text(`${tipCard.name}: ${tipCard.tip}`, W / 2, 488, { size: 12, color: '#ffe58a' });
    else if (this.state === 'play' && !this.reveal) this.text('Drag a card into a lane', W / 2, 488, { size: 12, color: 'rgba(255,255,255,0.5)' });
    // the rival's flip
    if (this.reveal && this.reveal.theirs) {
      const t = this.reveal.t;
      const s = easeOutBack(clamp(t / 0.3, 0, 1));
      if (t < 0.7) {
        ctx.save();
        ctx.translate(W / 2, 200);
        ctx.scale(s, s);
        ctx.globalAlpha = clamp((0.7 - t) / 0.2, 0, 1);
        this.panel(-90, -22, 180, 44, 14, 'rgba(40,10,30,0.9)', '#ff6b8b');
        this.text(`Rival plays ${this.reveal.theirs.e} ${this.reveal.theirs.name}`, 0, 0, { size: 14 });
        ctx.restore();
      }
    }
  }

  drawMini(ctx, x, y, m, edge) {
    const w = LW - 16;
    this.panel(x, y, w, 44, 10, 'rgba(255,255,255,0.92)', edge);
    this.text(m.c.e, x + 22, y + 23, { size: 22 });
    const diff = m.p - m.c.p;
    this.text(String(Math.max(0, m.p)), x + w - 20, y + 22, { size: 18, color: diff > 0 ? '#1a9a5a' : diff < 0 ? '#d03a5a' : '#1a1a2e' });
  }

  drawCard(ctx, x, y, c, lit) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, x + 2, y + 5, 76, 100, 12);
    ctx.fill();
    this.panel(x, y, 76, 100, 12, '#fff8ec', lit ? '#ffd34a' : '#c8b8a0');
    if (lit) {
      ctx.strokeStyle = '#ffd34a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      roundRectPath(ctx, x, y, 76, 100, 12);
      ctx.stroke();
    }
    this.circle(x + 16, y + 16, 12, '#2a1a3e');
    this.text(String(c.p), x + 16, y + 17, { size: 14 });
    this.text(c.e, x + 38, y + 50, { size: 34 });
    this.text(c.name, x + 38, y + 86, { size: 11, color: '#3a2a1a' });
  }
}
