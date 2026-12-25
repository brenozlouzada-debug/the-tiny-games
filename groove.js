// groove.js — Groove Copy
// The drummer plays a one-bar beat on three drums: BOOM, CLAP and TSS. After the count-in it's your turn to play
// it back on the pads, in time. Get every hit and the next beat is longer and faster. Fumble a beat and you lose
// a heart; three hearts and the set is over.
import { Game, clamp, roundRectPath, fmt } from './kit.js';

const INST = [
  { name: 'BOOM', drum: 'kick', color: '#ff6b8b', key: 'KeyA' },
  { name: 'CLAP', drum: 'clap', color: '#ffc94a', key: 'KeyS' },
  { name: 'TSS', drum: 'hat', color: '#5ad8ff', key: 'KeyD' },
];
const WINDOW = 0.16;
const PAD_Y = 430;
const PAD_H = 150;
const GRID_Y = 150;
const CELL = 36;

export default class GrooveGame extends Game {
  constructor(env) {
    super(env, { id: 'groove', bg: '#140c22' });
    this.flash = [0, 0, 0];
    this.phase = 'idle';
    this.pattern = [];
    this.taps = [];
  }

  init() {
    this.env.hud.set([['round', 'Beat', 1], ['score', 'Score', 0], ['lives', 'Lives', '♥♥♥']]);
  }

  intro() {
    this.showIntro({
      kicker: 'Music',
      title: 'Groove Copy',
      steps: [
        '<b>Listen</b> to the drummer play a beat on BOOM, CLAP and TSS.',
        'After the count of <b>4</b>, play it back on the pads, in time.',
        'Nail it and the next beat gets longer and faster. Miss and lose a heart. You have three.',
      ],
      play: 'Count me in',
    });
  }

  pauseNote() { return `Beat ${this.round}`; }

  reset() {
    this.round = 1;
    this.score = 0;
    this.lives = 3;
    this.newRound();
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('round', this.round);
    hud.update('score', fmt(this.score));
    hud.update('lives', this.lives > 0 ? '♥'.repeat(this.lives) : '–');
    hud.warn('lives', this.lives === 1);
  }

  newRound() {
    const r = this.round;
    this.bpm = Math.min(128, 92 + r * 3);
    this.step = 60 / this.bpm / 2;
    const hits = clamp(3 + Math.floor(r * 0.7), 3, 10);
    const cells = new Set(['0:0']);
    const weight = (inst, st) => {
      if (inst === 0) return st % 2 === 0 ? 3 : 1;
      if (inst === 1) return st === 2 || st === 6 ? 5 : st % 2 === 0 ? 1.2 : 0.6;
      return st % 2 === 1 ? 3 : 1;
    };
    let guard = 0;
    while (cells.size < hits && guard++ < 400) {
      const inst = Math.floor(Math.random() * 3);
      const st = Math.floor(Math.random() * 8);
      if (Math.random() * 5 > weight(inst, st)) continue;
      if (r < 5 && [0, 1, 2].some((k) => cells.has(`${k}:${st}`))) continue;
      cells.add(`${inst}:${st}`);
    }
    this.pattern = [...cells].map((c) => {
      const [inst, st] = c.split(':').map(Number);
      return { inst, st, played: false, got: false };
    }).sort((a, b) => a.st - b.st);
    this.taps = [];
    this.result = null;
    this.t0 = this.t + 0.6;
    this.clicks = [0, 2, 4, 6, 16, 18, 20, 22].map((st) => ({ st, done: false }));
    this.phase = 'count1';
  }

  // where we are in the round, counted in eighth notes from the first click
  pos() { return (this.t - this.t0) / this.step; }

  update(dt) {
    for (let i = 0; i < 3; i++) this.flash[i] = Math.max(0, this.flash[i] - dt * 5);
    if (this.state !== 'play') return;
    const p = this.pos();
    for (const c of this.clicks) {
      if (c.done || p < c.st) continue;
      c.done = true;
      const first = c.st === 0 || c.st === 16;
      this.sfx.note(first ? 1568 : 1175, { inst: 'chip', dur: 0.08, vol: 0.12 });
    }
    if (p >= 8 && p < 16) this.phase = 'demo';
    for (const e of this.pattern) {
      if (e.played || p < 8 + e.st) continue;
      e.played = true;
      this.sfx.drum(INST[e.inst].drum);
      this.flash[e.inst] = 1;
    }
    if (p >= 16 && p < 24) this.phase = 'count2';
    if (p >= 23.5 && p < 32.6) this.phase = 'yours';
    if (p >= 32.6 && this.phase === 'yours') this.judge();
  }

  hitPad(i) {
    if (this.state !== 'play') return;
    this.sfx.drum(INST[i].drum);
    this.flash[i] = 1;
    this.env.haptic('light');
    if (this.phase === 'yours') this.taps.push({ inst: i, time: this.t });
  }

  judge() {
    this.phase = 'judge';
    const start = this.t0 + 24 * this.step;
    const free = this.taps.map((tp) => ({ ...tp, used: false }));
    let points = 0;
    let missed = 0;
    for (const e of this.pattern) {
      const want = start + e.st * this.step;
      let best = null;
      for (const tp of free) {
        if (tp.used || tp.inst !== e.inst) continue;
        if (Math.abs(tp.time - want) <= WINDOW && (!best || Math.abs(tp.time - want) < Math.abs(best.time - want))) best = tp;
      }
      if (best) {
        best.used = true;
        e.got = true;
        points += Math.round(100 * (1 - (Math.abs(best.time - want) / WINDOW) * 0.5));
      } else missed++;
    }
    const extra = free.filter((tp) => !tp.used).length;
    this.mine = free.map((tp) => ({ inst: tp.inst, st: (tp.time - start) / this.step, ok: tp.used }));
    const pass = missed === 0 && extra <= 1;
    this.score += points + (pass ? 150 * this.round : 0);
    this.result = pass ? (extra === 0 ? 'Nailed it!' : 'Close enough!') : missed ? `Missed ${missed} hit${missed === 1 ? '' : 's'}` : 'Too many hits';
    if (pass) {
      this.sfx.good(this.round);
      this.env.haptic('success');
      this.fx.text(this.result, this.W / 2, 330, { color: '#fff3a0', size: 26, life: 1.2 });
      this.round++;
    } else {
      this.lives--;
      this.sfx.bad();
      this.env.haptic('error');
      this.shake.add(4);
      this.fx.text(this.result, this.W / 2, 330, { color: '#ffb3c0', size: 22, life: 1.2 });
    }
    this.sync();
    if (this.lives <= 0) {
      const isBest = this.saveBest({ round: this.round, score: this.score }, (o, n) => n.score > o.score);
      this.sfx.lose();
      this.gameOver({
        kicker: 'The set is over',
        title: isBest ? 'New best!' : 'Nice drumming',
        badge: isBest ? 'Personal best' : '',
        stats: [['Score', fmt(this.score)], ['Beats copied', this.round - 1], ['Top tempo', `${this.bpm} bpm`]],
      }, 1.4);
      return;
    }
    this.after(1.9, () => this.newRound());
  }

  key(e) {
    const i = INST.findIndex((x) => x.key === e.code);
    if (i >= 0) this.hitPad(i);
  }

  padRect(i) {
    const w = 104;
    return { x: 14 + i * (w + 9), y: PAD_Y, w, h: PAD_H };
  }

  down(p) {
    for (let i = 0; i < 3; i++) {
      const r = this.padRect(i);
      if (p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 30 && p.y <= r.y + r.h + 30) this.hitPad(i);
    }
  }

  draw(ctx) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#20123a', '#2a1238', '#120a1c']));
    // stage lights
    for (let i = 0; i < 3; i++) {
      const g = ctx.createRadialGradient(60 + i * 120, -20, 10, 60 + i * 120, -20, 260);
      g.addColorStop(0, `${INST[i].color}${this.flash[i] > 0 ? '44' : '18'}`);
      g.addColorStop(1, `${INST[i].color}00`);
      ctx.fillStyle = g;
      ctx.fillRect(-this.ex, -this.ey, this.W + 2 * this.ex, 400);
    }
    const msg = {
      count1: 'Listen…', demo: 'Listen…', count2: 'Your turn in…', yours: 'Your turn!', judge: this.result || '', idle: '',
    }[this.phase];
    if (this.state === 'play' || this.state === 'over') {
      this.text(msg, this.W / 2, 60, { size: 26, color: this.phase === 'yours' ? '#fff3a0' : '#ffffff' });
      this.text(`${this.bpm} bpm · ${this.pattern.length} hits`, this.W / 2, 92, { size: 13, color: 'rgba(255,255,255,0.5)', weight: 800 });
      const p = this.pos();
      if (this.phase === 'count2' || (this.phase === 'yours' && p < 24)) {
        const n = 4 - Math.floor(Math.max(0, p - 16) / 2);
        this.text(n > 0 ? String(n) : 'Go!', this.W / 2, 360, { size: 64, color: 'rgba(255,255,255,0.85)' });
      }
    }
    this.drawGrid(ctx);
    for (let i = 0; i < 3; i++) this.drawPad(ctx, i);
  }

  drawGrid(ctx) {
    const x0 = this.W / 2 - CELL * 4 + 18;
    const p = this.pos();
    const showPattern = this.phase === 'demo' || this.phase === 'judge' || (this.phase !== 'count1' && this.round <= 3);
    for (let r = 0; r < 3; r++) {
      const y = GRID_Y + r * (CELL + 6);
      this.text(INST[r].name, x0 - 4, y + CELL / 2, { size: 11, color: INST[r].color, align: 'right' });
      for (let c = 0; c < 8; c++) {
        const x = x0 + c * CELL;
        const now = (this.phase === 'demo' && Math.floor(p - 8) === c) || (this.phase === 'yours' && Math.floor(p - 24) === c);
        this.panel(x + 3, y, CELL - 6, CELL, 8, now ? 'rgba(255,255,255,0.18)' : c % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)');
      }
    }
    if (showPattern) {
      for (const e of this.pattern) {
        const x = x0 + e.st * CELL + CELL / 2;
        const y = GRID_Y + e.inst * (CELL + 6) + CELL / 2;
        const played = this.phase !== 'demo' || e.played;
        if (!played) continue;
        const faint = this.phase !== 'demo' && this.phase !== 'judge';
        if (this.phase === 'judge') this.circle(x, y, 11, e.got ? INST[e.inst].color : null, e.got ? null : '#ff8a8a', 2.5);
        else this.circle(x, y, 11, faint ? `${INST[e.inst].color}40` : INST[e.inst].color);
      }
    }
    if (this.phase === 'judge' && this.mine) {
      for (const m of this.mine) {
        if (m.st < -0.6 || m.st > 8.4) continue;
        const x = x0 + m.st * CELL + CELL / 2;
        const y = GRID_Y + m.inst * (CELL + 6) + CELL / 2;
        this.circle(x, y, 4, m.ok ? '#ffffff' : '#ff8a8a');
      }
    }
  }

  drawPad(ctx, i) {
    const r = this.padRect(i);
    const f = this.flash[i];
    const col = INST[i].color;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.scale(1 - f * 0.05, 1 - f * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    roundRectPath(ctx, -r.w / 2, -r.h / 2 + 6, r.w, r.h, 22);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -r.h / 2, 0, r.h / 2);
    g.addColorStop(0, f > 0 ? '#ffffff' : col);
    g.addColorStop(1, col);
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.85 + f * 0.15;
    ctx.beginPath();
    roundRectPath(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 22);
    ctx.fill();
    ctx.globalAlpha = 1;
    // drum head
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, -10, r.w * 0.34, r.w * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    this.text(INST[i].name, 0, r.h / 2 - 24, { size: 18, color: '#1a0a20' });
    ctx.restore();
  }
}
