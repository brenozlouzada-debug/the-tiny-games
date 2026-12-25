// pitch.js — Pitch Climb
// Two notes play. Was the second one higher, lower, or the same? Every right answer moves your climber up the
// mountain, and the notes creep closer together as you go, until they are only a sliver apart. Three slips and
// the climb is over.
import { Game, TAU, rand, roundRectPath } from './kit.js';

const HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

export default class PitchGame extends Game {
  constructor(env) {
    super(env, { id: 'pitch', bg: '#0e1a30' });
    this.clouds = Array.from({ length: 6 }, (_, i) => ({ x: rand(-40, 380), y: 60 + i * 50, s: rand(0.6, 1.2), v: rand(6, 14) }));
    this.climb = 0;
    this.shown = 0;
    this.slip = 0;
  }

  init() {
    this.env.hud.set([['score', 'Height', '0 m'], ['gap', 'Gap', '–'], ['lives', 'Lives', '♥♥♥']]);
    const mk = (x, label, color, ans) => ({ x, y: 520, w: 104, h: 74, label, color, ink: '#10142a', size: 17, on: () => this.answer(ans) });
    this.btnUp = mk(14, '▲ Higher', '#7af0b0', 1);
    this.btnSame = mk(128, '= Same', '#ffe58a', 0);
    this.btnDown = mk(242, '▼ Lower', '#7ab8ff', -1);
    this.btnAgain = { x: 120, y: 440, w: 120, h: 44, label: '↻ Hear again', size: 14, on: () => this.playPair() };
    this.buttons = [this.btnUp, this.btnSame, this.btnDown, this.btnAgain];
  }

  intro() {
    this.showIntro({
      kicker: 'Music',
      title: 'Pitch Climb',
      steps: [
        'Two notes play. Was the <b>second</b> one <b>higher</b>, <b>lower</b> or the <b>same</b>?',
        'Each right answer climbs 10 m, and the notes get closer together.',
        'You can hear a pair again as often as you like. Three wrong answers and you slide home.',
      ],
      play: 'Start climbing',
    });
  }

  pauseNote() { return `${this.score * 10} m up`; }

  reset() {
    this.score = 0;
    this.lives = 3;
    this.climb = 0;
    this.slip = 0;
    this.minGap = 0;
    this.feedback = null;
    this.next();
    this.sync();
  }

  // the gap between the notes, in hundredths of a note: big at first, tiny later
  gapNow() {
    const s = this.score;
    if (s < 4) return 700;
    if (s < 8) return 500;
    if (s < 12) return 300;
    if (s < 17) return 200;
    if (s < 23) return 100;
    if (s < 30) return 60;
    if (s < 40) return 35;
    return 20;
  }

  next() {
    const gap = this.gapNow();
    const r = Math.random();
    this.dir = this.score >= 3 && r < 0.18 ? 0 : r < 0.59 ? 1 : -1;
    this.a = rand(57, 76);
    this.b = this.a + (this.dir * gap) / 100;
    this.gap = gap;
    this.waiting = false;
    this.after(0.5, () => this.playPair());
  }

  playPair() {
    if (this.state !== 'play') return;
    this.sfx.note(HZ(this.a), { inst: 'organ', dur: 0.55, vol: 0.16 });
    this.sfx.note(HZ(this.b), { inst: 'organ', dur: 0.55, vol: 0.16, delay: 0.7 });
    this.playing = 1.4;
    this.waiting = true;
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', `${this.score * 10} m`);
    hud.update('gap', this.gap >= 100 ? `${this.gap / 100} note${this.gap === 100 ? '' : 's'}` : `${this.gap}%`);
    hud.update('lives', this.lives > 0 ? '♥'.repeat(this.lives) : '–');
    hud.warn('lives', this.lives === 1);
  }

  answer(ans) {
    if (this.state !== 'play' || !this.waiting || this.feedback) return;
    const right = ans === this.dir;
    const said = ['lower', 'the same', 'higher'][this.dir + 1];
    if (right) {
      this.minGap = Math.min(this.minGap || 9999, this.gap);
      this.score++;
      this.climb = this.score;
      this.sfx.good(this.score);
      this.env.haptic('success');
      this.feedback = { ok: true, text: 'Right!', t: 0 };
      this.fx.burst(180, 300, { count: 12, colors: ['#fff3a0', '#7af0b0'], speed: 160, life: 0.6, size: 4 });
    } else {
      this.lives--;
      this.slip = 1;
      this.sfx.bad();
      this.env.haptic('error');
      this.shake.add(5);
      this.feedback = { ok: false, text: `It was ${said}`, t: 0 };
    }
    this.sync();
    if (this.lives <= 0) {
      const isBest = this.saveBest({ score: this.score }, (o, n) => n.score > o.score);
      this.sfx.lose();
      this.gameOver({
        kicker: 'Slid back down',
        title: isBest ? 'New best!' : 'What a climb',
        badge: isBest ? 'Personal best' : '',
        stats: [['Height', `${this.score * 10} m`], ['Right answers', this.score], ['Closest gap heard', this.closest()]],
      }, 1.2);
      return;
    }
    this.after(1.1, () => {
      this.feedback = null;
      this.next();
      this.sync();
    });
  }

  closest() {
    const g = this.minGap;
    if (!g) return 'none yet';
    return g >= 100 ? `${g / 100} note${g === 100 ? '' : 's'}` : `${g}% of a note`;
  }

  key(e) {
    if (e.code === 'ArrowUp') this.answer(1);
    else if (e.code === 'ArrowDown') this.answer(-1);
    else if (e.code === 'Equal' || e.code === 'Space') this.answer(0);
    else if (e.code === 'KeyR') this.playPair();
  }

  update(dt) {
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > 420) c.x = -80;
    }
    this.shown += (this.climb - this.shown) * Math.min(1, dt * 3);
    this.slip = Math.max(0, this.slip - dt * 1.5);
    if (this.playing) this.playing = Math.max(0, this.playing - dt);
    if (this.feedback) this.feedback.t += dt;
    const busy = this.state !== 'play' || !this.waiting || !!this.feedback;
    this.btnUp.off = busy;
    this.btnDown.off = busy;
    this.btnSame.off = busy;
    this.btnSame.hidden = this.score < 3 && this.state === 'play';
    this.btnAgain.off = this.state !== 'play' || !!this.feedback;
  }

  draw(ctx) {
    this.fillScreen(this.vgrad(-this.ey, this.H + this.ey, ['#3a78c8', '#8ec4f0', '#d8eefc']));
    for (const c of this.clouds) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const [dx, dy, r] of [[0, 0, 16], [16, -6, 20], [34, 0, 15]]) {
        ctx.beginPath();
        ctx.arc(c.x + dx * c.s, c.y + dy * c.s, r * c.s, 0, TAU);
        ctx.fill();
      }
    }
    // the cliff scrolls down as you climb, so the climber stays in view
    const up = this.shown * 26;
    const cam = Math.max(0, up - 150);
    const GROUND = 420;
    const yOf = (u) => GROUND - u + cam;
    const ridge = (u) => 150 + Math.sin(u / 120) * 34 + Math.sin(u / 41) * 12;
    const top = -this.ey - 10;
    const bot = this.H + this.ey + 10;
    const right = this.W + this.ex + 10;
    const face = (dx, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(right, top);
      for (let y = top; y <= Math.min(bot, yOf(0)); y += 8) ctx.lineTo(ridge(GROUND + cam - y) + dx, y);
      ctx.lineTo(ridge(0) + dx, yOf(0));
      ctx.lineTo(right, yOf(0));
      ctx.fill();
    };
    face(0, '#7a8aa8');
    face(70, '#5c6a88');
    // ledges
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 3;
    for (let u = 60; u < 1800; u += 95) {
      const y = yOf(u);
      if (y < top || y > bot) continue;
      ctx.beginPath();
      ctx.moveTo(ridge(u) + 4, y);
      ctx.lineTo(ridge(u) + 34, y + 6);
      ctx.stroke();
    }
    // the meadow at the foot
    if (yOf(0) < bot) {
      ctx.fillStyle = '#6cc070';
      ctx.fillRect(-this.ex - 10, yOf(0), this.W + this.ex * 2 + 20, bot - yOf(0));
      ctx.fillStyle = '#58a85c';
      ctx.fillRect(-this.ex - 10, yOf(0), this.W + this.ex * 2 + 20, 8);
    }
    // a flag every 50 m
    for (let m = 5; m < 80; m += 5) {
      const u = m * 26;
      const y = yOf(u);
      if (y < top - 20 || y > bot) continue;
      const x = ridge(u) - 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 18, 2, 18);
      ctx.fillStyle = m % 10 === 0 ? '#ff6b8b' : '#ffd93d';
      ctx.beginPath();
      ctx.moveTo(x - 1, y - 18);
      ctx.lineTo(x - 15, y - 13);
      ctx.lineTo(x - 1, y - 8);
      ctx.fill();
      this.text(`${m * 10} m`, x - 20, y - 12, { size: 10, color: 'rgba(14,26,48,0.65)', align: 'right' });
    }
    // climber on the cliff face, with a rope down to the meadow
    const cu = Math.max(0, up - this.slip * 30);
    const cy = yOf(cu);
    const cx = ridge(cu) - 6;
    ctx.strokeStyle = 'rgba(255,217,61,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    for (let u = cu; u >= 0; u -= 20) ctx.lineTo(ridge(u) - 3, yOf(u));
    ctx.stroke();
    this.drawClimber(ctx, cx, cy);
    // notes playing
    if (this.playing > 0 && this.state === 'play') {
      const second = this.playing < 0.7;
      this.panel(60, 70, 240, 70, 20, 'rgba(10,20,50,0.75)');
      this.text('♪', second ? 220 : 140, 105, { size: 34, color: second ? '#ffe58a' : '#ffffff' });
      this.text('1', 140, 128, { size: 10, color: 'rgba(255,255,255,0.5)' });
      this.text('2', 220, 128, { size: 10, color: 'rgba(255,255,255,0.5)' });
    } else if (this.state === 'play' && !this.feedback) {
      this.panel(40, 82, 280, 44, 16, 'rgba(10,20,50,0.6)');
      this.text(this.score >= 3 ? 'Note 2: higher, same or lower?' : 'Was note 2 higher or lower?', this.W / 2, 104, { size: 16 });
    }
    if (this.feedback) {
      const f = this.feedback;
      this.panel(70, 80, 220, 56, 18, f.ok ? 'rgba(40,160,90,0.9)' : 'rgba(200,60,80,0.9)');
      this.text(f.text, this.W / 2, 108, { size: 20 });
    }
  }

  drawClimber(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    const k = Math.sin(this.t * 6) * 0.15;
    ctx.strokeStyle = '#2a2a40';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-7 + k * 10, 6);
    ctx.moveTo(0, -10);
    ctx.lineTo(7 - k * 10, 6);
    ctx.moveTo(0, -24);
    ctx.lineTo(10, -34 + k * 10);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    roundRectPath(ctx, -7, -30, 14, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#ffcf9a';
    this.circle(0, -36, 7, '#ffcf9a');
    ctx.fillStyle = '#3a6aff';
    ctx.beginPath();
    ctx.arc(0, -38, 7.5, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd93d';
    ctx.fillRect(-11, -28, 5, 14);
    ctx.restore();
  }
}
