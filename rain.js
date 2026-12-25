// rain.js — Note Rain
// Raindrops fall into four puddles, and every drop is a note of the tune. Tap a puddle as its drop lands to play
// the note. The song is made up as you go: the chords loop C, G, A minor, F, so whatever lane a drop falls in
// sounds right, and it gets faster and busier every few bars. Miss five drops and the rain stops.
import { Game, TAU, clamp, rand, pick, hz, fmt } from './kit.js';

const LANES = 4;
const LW = 90;
const HIT_Y = 548;
const COLORS = ['#4fe3d0', '#5ab8ff', '#b48cff', '#ff7ac0'];
// chord tones for each lane, low to high (C, G, A minor, F)
const CHORDS = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]];
const PERFECT = 0.07;
const GOOD = 0.14;
const LIVES = 5;

export default class RainGame extends Game {
  constructor(env) {
    super(env, { id: 'rain', bg: '#070b1e' });
    this.streaks = Array.from({ length: 46 }, () => ({ x: rand(-40, 400), y: rand(-40, 680), v: rand(420, 640), l: rand(10, 24) }));
    this.ripples = [];
    this.glow = [0, 0, 0, 0];
    this.notes = [];
  }

  init() {
    const b = this.best();
    this.env.hud.set([['score', 'Score', 0], ['combo', 'Combo', 0], ['lives', 'Lives', `♥ ${LIVES}`]]);
    this.bestScore = b ? b.score : 0;
  }

  intro() {
    this.showIntro({
      kicker: 'Music',
      title: 'Note Rain',
      steps: [
        'Every raindrop is a <b>note</b>. Tap its puddle just as it lands.',
        'Land drops in a row to build a <b>combo</b> for more points. A tap with no drop breaks it.',
        'The rain speeds up as the song goes on. Miss <b>5 drops</b> and it stops.',
      ],
      play: 'Let it rain',
    });
  }

  pauseNote() { return `Score ${fmt(this.score)}`; }

  reset() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.lives = LIVES;
    this.hits = 0;
    this.perfects = 0;
    this.bpm = 84;
    this.songT = -1.2;
    this.nextBar = 0;
    this.bar = 0;
    this.lane = 1;
    this.notes = [];
    this.backing = [];
    this.ripples = [];
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', fmt(this.score));
    hud.update('combo', this.combo);
    hud.update('lives', `♥ ${Math.max(0, this.lives)}`);
    hud.warn('lives', this.lives <= 2);
  }

  // write the next bar of the song: drops for the player plus a little drum and bass backing
  genBar() {
    const bar = this.bar++;
    const level = Math.floor(bar / 4);
    this.bpm = Math.min(150, 84 + level * 5);
    const travel = clamp(2.1 - level * 0.08, 1.25, 2.1);
    const step = 60 / this.bpm / 2;
    const t0 = this.nextBar;
    const chord = CHORDS[Math.floor(bar / 2) % 4];
    for (let st = 0; st < 8; st++) {
      const onBeat = st % 2 === 0;
      if (bar < 2 && st % 4 !== 0) continue;
      const p = onBeat ? Math.min(0.92, 0.64 + level * 0.06) : Math.min(0.45, level >= 1 ? 0.04 + level * 0.06 : 0);
      if (Math.random() >= p) continue;
      this.lane = clamp(this.lane + pick([-1, 1, -1, 1, 0, 2, -2]), 0, LANES - 1);
      const t = t0 + st * step;
      this.notes.push({ t, lane: this.lane, midi: chord[this.lane] + 12, travel, hit: false, miss: false });
      if (level >= 3 && onBeat && Math.random() < 0.14) {
        const other = (this.lane + 2) % LANES;
        this.notes.push({ t, lane: other, midi: chord[other] + 12, travel, hit: false, miss: false });
      }
    }
    this.backing.push({ t: t0, kind: 'bass', midi: chord[0] - 12 });
    this.backing.push({ t: t0, kind: 'kick' }, { t: t0 + 4 * step, kind: 'kick' });
    if (level >= 1) this.backing.push({ t: t0 + 2 * step, kind: 'clap' }, { t: t0 + 6 * step, kind: 'clap' });
    if (level >= 2) for (let st = 1; st < 8; st += 2) this.backing.push({ t: t0 + st * step, kind: 'hat' });
    this.nextBar = t0 + 8 * step;
  }

  update(dt) {
    for (const s of this.streaks) {
      s.y += s.v * dt;
      s.x -= s.v * 0.12 * dt;
      if (s.y > 680) {
        s.y = -30;
        s.x = rand(-20, 420);
      }
    }
    for (let i = 0; i < LANES; i++) this.glow[i] = Math.max(0, this.glow[i] - dt * 4);
    this.ripples = this.ripples.filter((r) => (r.t += dt) < r.life);
    if (this.state !== 'play') return;
    this.songT += dt;
    while (this.nextBar < this.songT + 4) this.genBar();
    const { sfx } = this;
    for (const b of this.backing) {
      if (b.done || b.t > this.songT) continue;
      b.done = true;
      if (b.kind === 'bass') sfx.note(hz(b.midi), { inst: 'bass', dur: 0.5, vol: 0.12 });
      else sfx.drum(b.kind, { vol: b.kind === 'kick' ? 0.7 : 0.5 });
    }
    this.backing = this.backing.filter((b) => !b.done);
    for (const n of this.notes) {
      if (n.hit || n.miss || this.songT <= n.t + GOOD) continue;
      n.miss = true;
      this.missed(n);
      if (this.state !== 'play') return;
    }
    this.notes = this.notes.filter((n) => this.songT < n.t + 0.6);
  }

  missed(n) {
    this.combo = 0;
    this.lives--;
    this.env.haptic('error');
    this.sfx.bad();
    this.fx.text('miss', LW * n.lane + LW / 2, HIT_Y - 40, { color: '#ff8fa8', size: 18 });
    this.shake.add(3);
    this.sync();
    if (this.lives <= 0) this.finish();
  }

  finish() {
    const rec = { score: this.score, combo: this.maxCombo };
    const isBest = this.score > 0 && this.saveBest(rec, (o, n) => n.score > o.score);
    this.sfx.lose();
    this.gameOver({
      kicker: 'The rain has stopped',
      title: isBest ? 'New best!' : 'Song over',
      badge: isBest ? 'Personal best' : '',
      stats: [['Score', fmt(this.score)], ['Best combo', this.maxCombo], ['Drops landed', this.hits], ['Fastest tempo', `${this.bpm} bpm`]],
    });
  }

  key(e) {
    const i = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'].indexOf(e.code);
    if (i >= 0) this.tapLane(i);
  }

  down(p) {
    if (this.state !== 'play') return;
    this.tapLane(clamp(Math.floor(p.x / LW), 0, LANES - 1));
  }

  tapLane(lane) {
    if (this.state !== 'play') return;
    let best = null;
    for (const n of this.notes) {
      if (n.lane !== lane || n.hit || n.miss) continue;
      if (!best || Math.abs(n.t - this.songT) < Math.abs(best.t - this.songT)) best = n;
    }
    const x = LW * lane + LW / 2;
    this.glow[lane] = 1;
    if (!best || Math.abs(best.t - this.songT) > GOOD) {
      if (this.combo > 0) this.fx.text('oops', x, HIT_Y - 40, { color: '#c8d0ff', size: 15 });
      this.combo = 0;
      this.sfx.tap(lane);
      this.sync();
      return;
    }
    const off = Math.abs(best.t - this.songT);
    const perfect = off <= PERFECT;
    best.hit = true;
    this.hits++;
    if (perfect) this.perfects++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const mult = Math.min(4, 1 + Math.floor(this.combo / 10));
    this.score += (perfect ? 30 : 10) * mult;
    if (this.combo % 30 === 0 && this.lives < LIVES) {
      this.lives++;
      this.fx.text('+♥', x, HIT_Y - 80, { color: '#ff7ac0', size: 22 });
    }
    this.sfx.note(hz(best.midi), { inst: 'piano', dur: 0.6, vol: 0.17 });
    this.env.haptic('light');
    this.ripples.push({ x, t: 0, life: 0.7, color: COLORS[lane] });
    this.fx.burst(x, HIT_Y, { count: perfect ? 10 : 6, color: COLORS[lane], speed: 150, angle: -Math.PI / 2, spread: 1.6, life: 0.45, size: 4, gravity: 600 });
    this.fx.text(perfect ? 'Perfect' : 'Good', x, HIT_Y - 44, { color: perfect ? '#fff3a0' : '#d8f4ff', size: perfect ? 18 : 15 });
    this.sync();
  }

  draw(ctx) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#0b1030', '#141a48', '#1d1440']));
    // far city lights
    ctx.fillStyle = 'rgba(10,12,34,0.9)';
    for (let i = 0; i < 12; i++) {
      const bw = 26 + ((i * 37) % 30);
      const bh = 60 + ((i * 53) % 90);
      ctx.fillRect(i * 32 - 10, HIT_Y + 40 - bh - 40, bw, bh + 200);
    }
    ctx.fillStyle = 'rgba(255,214,120,0.18)';
    for (let i = 0; i < 40; i++) ctx.fillRect(((i * 47) % 380) - 6, HIT_Y - 120 + ((i * 29) % 90), 3, 4);
    // lanes
    for (let i = 0; i < LANES; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
      ctx.fillRect(i * LW, -this.ey, LW, this.H + 2 * this.ey);
      if (this.glow[i] > 0) {
        const g = ctx.createLinearGradient(0, HIT_Y - 260, 0, HIT_Y);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, `${COLORS[i]}55`);
        ctx.globalAlpha = this.glow[i];
        ctx.fillStyle = g;
        ctx.fillRect(i * LW, HIT_Y - 260, LW, 260);
        ctx.globalAlpha = 1;
      }
    }
    // rain
    ctx.strokeStyle = 'rgba(190,210,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const s of this.streaks) {
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.l * 0.12, s.y - s.l);
    }
    ctx.stroke();
    // puddles
    for (let i = 0; i < LANES; i++) {
      const x = i * LW + LW / 2;
      ctx.fillStyle = `${COLORS[i]}30`;
      ctx.beginPath();
      ctx.ellipse(x, HIT_Y, 38, 11, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `${COLORS[i]}aa`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const r of this.ripples) {
      const k = r.t / r.life;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 2.5;
      for (const m of [1, 0.6]) {
        ctx.beginPath();
        ctx.ellipse(r.x, HIT_Y, 20 + 50 * k * m, 6 + 14 * k * m, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // drops
    for (const n of this.notes) {
      if (n.hit) continue;
      const y = HIT_Y - ((n.t - this.songT) / n.travel) * (HIT_Y + 40);
      if (y < -40 - this.ey || y > HIT_Y + 60) continue;
      const x = n.lane * LW + LW / 2;
      ctx.globalAlpha = n.miss ? 0.3 : 1;
      this.circle(x, y, 20, `${COLORS[n.lane]}26`);
      ctx.fillStyle = COLORS[n.lane];
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.bezierCurveTo(x + 4, y - 12, x + 13, y - 4, x + 13, y + 4);
      ctx.arc(x, y + 4, 13, 0, Math.PI);
      ctx.bezierCurveTo(x - 13, y - 4, x - 4, y - 12, x, y - 22);
      ctx.fill();
      this.circle(x - 4, y + 1, 3.5, 'rgba(255,255,255,0.6)');
      ctx.globalAlpha = 1;
    }
    if (this.state === 'play' && this.combo >= 5) {
      this.text(`${this.combo}`, this.W / 2, 150, { size: 54, color: 'rgba(255,255,255,0.13)' });
      this.text(`combo ×${Math.min(4, 1 + Math.floor(this.combo / 10))}`, this.W / 2, 188, { size: 14, color: 'rgba(255,255,255,0.3)' });
    }
    if (this.state === 'play' && this.songT < 0) this.text('Get ready…', this.W / 2, 300, { size: 22, alpha: 0.8 });
  }
}
