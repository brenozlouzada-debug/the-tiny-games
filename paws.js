// paws.js — Fast Paws
// A cat waits by a mouse hole. When the mouse peeks out, swat. Ten rounds, and your score is your average
// reaction time. Tap too soon and the mouse hides; swat a sock or a toy fish by mistake and it costs you.
import { Game, TAU, clamp, rand, pick, roundRectPath } from './kit.js';

const ROUNDS = 10;
const PENALTY = 300;
const MISS_MS = 1000;
const HOLE = { x: 180, y: 330 };
const DECOYS = ['sock', 'fish', 'ball'];

export default class PawsGame extends Game {
  constructor(env) {
    super(env, { id: 'paws', bg: '#2a1a14' });
    this.paw = 0;
    this.pawHit = 0;
    this.peek = 0;
    this.who = null;
    this.times = [];
    this.round = 0;
    this.extra = 0;
  }

  init() {
    this.env.hud.set([['round', 'Round', `1/${ROUNDS}`], ['last', 'Last', '–'], ['avg', 'Average', '–']]);
  }

  intro() {
    const b = this.best();
    this.showIntro({
      kicker: 'Reflex',
      title: 'Fast Paws',
      steps: [
        'Wait for the <b>mouse</b> to peek out of the hole, then <b>tap anywhere</b> as fast as you can.',
        'Tap too soon, or swat a <b>sock</b>, <b>toy fish</b> or <b>yarn ball</b>, and you lose 0.3 s.',
        `Ten rounds. Your score is your <b>average time</b>. Lower is better.${b ? ` Best: <b>${b.ms} ms</b>.` : ''}`,
      ],
      play: 'Ready, paws',
    });
  }

  pauseNote() { return `Round ${Math.min(ROUNDS, this.round + 1)} of ${ROUNDS}`; }

  reset() {
    this.round = 0;
    this.times = [];
    this.extra = 0;
    this.msg = null;
    this.paw = 0;
    this.sync();
    this.wait();
  }

  // hidden: the hole is empty; the next visitor arrives after a random wait
  wait() {
    this.phase = 'wait';
    this.who = null;
    this.peek = 0;
    this.waitT = rand(1.1, 3.4);
    this.decoyNext = this.round >= 2 && Math.random() < 0.35;
  }

  appear(kind) {
    this.phase = kind === 'mouse' ? 'mouse' : 'decoy';
    this.who = kind;
    this.shownAt = performance.now();
    this.showT = 0;
    if (kind === 'mouse') this.sfx.note(1760, { inst: 'glass', dur: 0.12, vol: 0.08 });
  }

  sync() {
    const { hud } = this.env;
    hud.update('round', `${Math.min(ROUNDS, this.round + 1)}/${ROUNDS}`);
    const last = this.times[this.times.length - 1];
    hud.update('last', last ? `${last} ms` : '–');
    hud.update('avg', this.times.length ? `${this.avg()} ms` : '–');
  }

  avg() {
    const sum = this.times.reduce((a, b) => a + b, 0) + this.extra;
    return Math.round(sum / Math.max(1, this.times.length));
  }

  say(text, color, t = 1) { this.msg = { text, color, t }; }

  swat() {
    if (this.state !== 'play') return;
    this.paw = 1;
    if (this.phase === 'wait') {
      this.extra += PENALTY;
      this.say('Too soon! +0.3 s', '#ff8a8a');
      this.sfx.bad();
      this.env.haptic('error');
      this.shake.add(4);
      this.wait();
      this.sync();
    } else if (this.phase === 'decoy') {
      this.extra += PENALTY;
      this.pawHit = 1;
      this.say(`That's a ${this.who === 'ball' ? 'yarn ball' : this.who === 'fish' ? 'toy fish' : 'sock'}! +0.3 s`, '#ffb86b');
      this.sfx.squish();
      this.env.haptic('error');
      this.wait();
      this.sync();
    } else if (this.phase === 'mouse') {
      const ms = Math.round(performance.now() - this.shownAt);
      this.caught(ms, true);
    }
  }

  caught(ms, got) {
    this.times.push(Math.min(ms, MISS_MS));
    this.round++;
    this.pawHit = got ? 1 : 0;
    this.phase = 'between';
    if (got) {
      const word = ms < 220 ? 'Lightning!' : ms < 300 ? 'Pounce!' : ms < 400 ? 'Got it!' : 'Gotcha';
      this.say(`${word} ${ms} ms`, '#ffe58a');
      this.sfx.good(Math.max(1, 8 - Math.floor(ms / 60)));
      this.env.haptic('success');
      this.fx.burst(HOLE.x, HOLE.y + 10, { count: 16, colors: ['#ffe58a', '#ffffff', '#ffb0c8'], speed: 180, life: 0.6, size: 4 });
    } else {
      this.say('Too slow, it got away', '#ff8a8a');
      this.sfx.miss();
    }
    this.sync();
    if (this.round >= ROUNDS) {
      this.after(1, () => this.finish());
    } else {
      this.after(0.9, () => this.wait());
    }
  }

  finish() {
    const ms = this.avg();
    const fastest = Math.min(...this.times);
    const isBest = this.saveBest({ ms, fastest }, (o, n) => n.ms < o.ms);
    const rank = ms < 260 ? 'Lightning paws' : ms < 330 ? 'Quick cat' : ms < 420 ? 'Nimble kitten' : 'Sleepy cat';
    this.sfx.win();
    this.gameOver({
      kicker: rank,
      title: `${ms} ms`,
      badge: isBest ? 'New best' : '',
      stats: [['Average', `${ms} ms`], ['Fastest swat', `${fastest} ms`], ['Penalties', `${Math.round(this.extra / PENALTY)}`]],
    }, 0.2);
  }

  down() { this.swat(); }

  key(e) {
    if (e.code === 'Space' || e.code === 'Enter') this.swat();
  }

  update(dt) {
    this.paw = Math.max(0, this.paw - dt * 5);
    this.pawHit = Math.max(0, this.pawHit - dt * 1.4);
    if (this.msg) {
      this.msg.t -= dt * 0.8;
      if (this.msg.t <= 0) this.msg = null;
    }
    const target = this.phase === 'mouse' || this.phase === 'decoy' ? 1 : 0;
    this.peek += (target - this.peek) * Math.min(1, dt * 22);
    if (this.state !== 'play') return;
    if (this.phase === 'wait') {
      this.waitT -= dt;
      if (this.waitT <= 0) {
        if (this.decoyNext) {
          this.decoyNext = false;
          this.appear(pick(DECOYS));
        } else this.appear('mouse');
      }
    } else if (this.phase === 'decoy') {
      this.showT += dt;
      if (this.showT > 0.85) {
        this.phase = 'wait';
        this.waitT = rand(0.5, 1.6);
      }
    } else if (this.phase === 'mouse') {
      this.showT += dt;
      if (this.showT * 1000 > MISS_MS) this.caught(MISS_MS, false);
    }
  }

  draw(ctx) {
    const { W, H } = this;
    // wallpaper
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#5a3a6a', '#7a4a6a', '#8a5060']));
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -this.ex; x < W + this.ex; x += 34) ctx.fillRect(x, -this.ey, 14, H + this.ey * 2);
    // floor
    const fy = 380;
    ctx.fillStyle = '#6a4228';
    ctx.fillRect(-this.ex, fy, W + this.ex * 2, H + this.ey - fy);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = -this.ex - 40; x < W + this.ex; x += 70) ctx.fillRect(x, fy, 3, H + this.ey - fy);
    ctx.fillStyle = '#f4e6d0';
    ctx.fillRect(-this.ex, fy - 22, W + this.ex * 2, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(-this.ex, fy - 2, W + this.ex * 2, 4);
    // the hole
    const { x, y } = HOLE;
    ctx.fillStyle = '#140a08';
    ctx.beginPath();
    ctx.moveTo(x - 44, fy);
    ctx.lineTo(x - 44, y);
    ctx.arc(x, y, 44, Math.PI, TAU);
    ctx.lineTo(x + 44, fy);
    ctx.fill();
    // whoever is peeking
    if (this.peek > 0.02 && this.who) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - 44, fy);
      ctx.lineTo(x - 44, y);
      ctx.arc(x, y, 44, Math.PI, TAU);
      ctx.lineTo(x + 44, fy);
      ctx.clip();
      ctx.translate(x, fy + 10 - this.peek * 52);
      this.drawVisitor(ctx, this.who);
      ctx.restore();
    }
    // waiting tension: little "..." above the hole
    if (this.state === 'play' && this.phase === 'wait') {
      const k = Math.floor(this.t * 3) % 4;
      this.text('.'.repeat(k), x, y - 70, { size: 26, color: 'rgba(255,255,255,0.4)' });
    }
    // the round dots
    for (let i = 0; i < ROUNDS; i++) {
      const dx = W / 2 + (i - (ROUNDS - 1) / 2) * 26;
      const t = this.times[i];
      const col = t === undefined ? 'rgba(255,255,255,0.15)' : t >= MISS_MS ? '#ff6b6b' : t < 300 ? '#7af0b0' : t < 420 ? '#ffe58a' : '#ffb86b';
      this.circle(dx, 120, 9, col);
      if (i === this.round && this.state === 'play') this.circle(dx, 120, 12, null, '#ffffff', 2);
    }
    if (this.times.length) this.text(`${this.times[this.times.length - 1]} ms`, W / 2, 150, { size: 13, color: 'rgba(255,255,255,0.6)' });
    // the cat's paw
    this.drawPaw(ctx);
    if (this.msg) this.text(this.msg.text, W / 2, 230, { size: 24, color: this.msg.color, alpha: clamp(this.msg.t * 2, 0, 1) });
    if (this.state === 'play' && this.phase === 'mouse') this.text('NOW!', W / 2, 230, { size: 34, color: '#7af0b0' });
  }

  drawVisitor(ctx, who) {
    if (who === 'mouse') {
      this.circle(-20, -30, 13, '#a8a8b8');
      this.circle(20, -30, 13, '#a8a8b8');
      this.circle(-20, -30, 7, '#ffb0c8');
      this.circle(20, -30, 7, '#ffb0c8');
      ctx.fillStyle = '#b8b8c8';
      ctx.beginPath();
      ctx.ellipse(0, -6, 26, 24, 0, 0, TAU);
      ctx.fill();
      this.circle(-9, -10, 4, '#140a08');
      this.circle(9, -10, 4, '#140a08');
      this.circle(-8, -11.5, 1.3, '#ffffff');
      this.circle(10, -11.5, 1.3, '#ffffff');
      this.circle(0, 2, 4, '#ff7aa8');
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 6, 3);
        ctx.lineTo(s * 26, -2);
        ctx.moveTo(s * 6, 5);
        ctx.lineTo(s * 26, 7);
      }
      ctx.stroke();
    } else if (who === 'sock') {
      ctx.fillStyle = '#ff6b8b';
      ctx.beginPath();
      roundRectPath(ctx, -14, -46, 28, 60, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-14, -40, 28, 6);
      ctx.fillRect(-14, -26, 28, 6);
      ctx.fillStyle = '#ff6b8b';
      ctx.beginPath();
      ctx.ellipse(10, 10, 20, 12, 0, 0, TAU);
      ctx.fill();
    } else if (who === 'fish') {
      ctx.fillStyle = '#5ab8ff';
      ctx.beginPath();
      ctx.ellipse(0, -14, 28, 15, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, -14);
      ctx.lineTo(40, -28);
      ctx.lineTo(40, 0);
      ctx.fill();
      this.circle(-14, -17, 4, '#ffffff');
      this.circle(-14, -17, 2, '#140a08');
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, -26);
      ctx.lineTo(-2, -2);
      ctx.moveTo(8, -26);
      ctx.lineTo(8, -2);
      ctx.stroke();
    } else {
      this.circle(0, -14, 24, '#7a6aff');
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.ellipse(0, -14, 24, Math.abs(k) * 6 + 3, k * 0.5, 0, TAU);
        ctx.stroke();
      }
    }
  }

  drawPaw(ctx) {
    const reach = Math.sin(this.paw * Math.PI * 0.5);
    const baseY = 640 + this.ey;
    const tipY = 520 - reach * 170;
    ctx.save();
    ctx.translate(180, 0);
    ctx.fillStyle = '#ff9a4a';
    ctx.beginPath();
    roundRectPath(ctx, -34, tipY, 68, baseY - tipY + 20, 34);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,100,40,0.5)';
    for (let k = 0; k < 4; k++) ctx.fillRect(-34, tipY + 60 + k * 30, 68, 8);
    this.circle(0, tipY + 30, 34, '#ffb070');
    this.circle(0, tipY + 38, 14, '#ff9ab8');
    for (const [dx, dy] of [[-20, 14], [-7, 6], [7, 6], [20, 14]]) this.circle(dx, tipY + dy, 7, '#ff9ab8');
    ctx.restore();
  }
}
