// traffic.js — Traffic Cop
// You run the lights at a busy crossroads. Cars roll in from all four sides; tap a road to switch its light
// between red and green. Let two cars meet in the middle and it's a crash. Leave anyone waiting too long and
// they lose patience, and three angry drivers end your shift. Every car that gets through is a point.
import { Game, TAU, clamp, rand, pick, roundRectPath, fmt } from './kit.js';

const CX = 180;
const CY = 330;
const ROAD = 64; // road width
const LANE = 15; // lane offset from the centre line
const CAR_L = 30;
const CAR_W = 17;
const GAP = 8;
const SPEED = 120;
const PATIENCE = 9;
const HEARTS = 3;
const PALETTE = ['#ff6b6b', '#ffc94a', '#5ab8ff', '#7af0b0', '#ff9a5a', '#b08cff', '#f4f4f4', '#ff8fc8'];

// four approaches: N (heading down), S (up), W (right), E (left)
const DIRS = {
  N: { dx: 0, dy: 1, lx: CX - LANE, ly: null, stop: CY - ROAD / 2 - 6 },
  S: { dx: 0, dy: -1, lx: CX + LANE, ly: null, stop: CY + ROAD / 2 + 6 },
  W: { dx: 1, dy: 0, lx: null, ly: CY + LANE, stop: CX - ROAD / 2 - 6 },
  E: { dx: -1, dy: 0, lx: null, ly: CY - LANE, stop: CX + ROAD / 2 + 6 },
};

export default class TrafficGame extends Game {
  constructor(env) {
    super(env, { id: 'traffic', bg: '#2a3a2a' });
    this.cars = [];
    this.lights = { N: 'green', S: 'green', W: 'red', E: 'red' };
  }

  init() {
    this.env.hud.set([['score', 'Cars', 0], ['hearts', 'Patience', '♥♥♥'], ['best', 'Best', this.best() ? fmt(this.best().score) : '–']]);
  }

  intro() {
    this.showIntro({
      kicker: 'Reflex',
      title: 'Traffic Cop',
      steps: [
        '<b>Tap a road</b> to switch its light between <b>red</b> and <b>green</b>.',
        'Cars that meet in the middle <b>crash</b>, and that ends your shift.',
        'Drivers kept waiting too long get angry. <b>Three angry drivers</b> and you’re done. Ambulances are in a hurry!',
      ],
      play: 'Start the shift',
    });
  }

  pauseNote() { return `${this.score} cars through`; }

  reset() {
    this.cars = [];
    this.score = 0;
    this.hearts = HEARTS;
    this.time = 0;
    this.lights = { N: 'green', S: 'green', W: 'red', E: 'red' };
    this.spawnT = { N: 0.5, S: 1.6, W: 1, E: 2.2 };
    this.crash = null;
    this.sync();
  }

  sync() {
    const { hud } = this.env;
    hud.update('score', this.score);
    hud.update('hearts', this.hearts > 0 ? '♥'.repeat(this.hearts) : '–');
    hud.warn('hearts', this.hearts === 1);
  }

  // where a car is: s is the distance travelled from its spawn edge
  pos(c) {
    const d = DIRS[c.dir];
    const start = { N: -40 - this.ey, S: this.H + 40 + this.ey, W: -40 - this.ex, E: this.W + 40 + this.ex }[c.dir];
    if (d.dx === 0) return { x: d.lx, y: start + d.dy * c.s };
    return { x: start + d.dx * c.s, y: d.ly };
  }

  // distance from spawn to the stop line
  stopS(dir) {
    const d = DIRS[dir];
    const start = { N: -40 - this.ey, S: this.H + 40 + this.ey, W: -40 - this.ex, E: this.W + 40 + this.ex }[dir];
    return Math.abs(d.stop - start) - CAR_L / 2;
  }

  spawn(dir) {
    const queue = this.cars.filter((c) => c.dir === dir);
    if (queue.some((c) => c.s < CAR_L + GAP + 4)) return false;
    const amb = this.time > 25 && Math.random() < 0.07;
    this.cars.push({
      dir, s: 0, v: SPEED * rand(0.85, 1.1), max: SPEED * (amb ? 1.35 : rand(0.85, 1.15)),
      color: amb ? '#ffffff' : pick(PALETTE), wait: 0, amb, angry: 0, passed: false, honk: 0,
    });
    return true;
  }

  toggle(dir) {
    this.lights[dir] = this.lights[dir] === 'green' ? 'red' : 'green';
    this.sfx.toggle();
    this.env.haptic('light');
  }

  down(p) {
    if (this.state !== 'play') return;
    const dx = p.x - CX;
    const dy = p.y - CY;
    if (Math.hypot(dx, dy) < 26) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'W' : 'E') : (dy < 0 ? 'N' : 'S');
    this.toggle(dir);
  }

  key(e) {
    const m = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E' };
    if (m[e.code] && this.state === 'play') this.toggle(m[e.code]);
  }

  update(dt) {
    for (const c of this.cars) c.honk = Math.max(0, c.honk - dt);
    if (this.state !== 'play') return;
    this.time += dt;
    // spawning gets busier over time
    const rate = Math.min(1.6, 0.3 + this.time * 0.012);
    for (const dir of Object.keys(DIRS)) {
      this.spawnT[dir] -= dt;
      if (this.spawnT[dir] <= 0) {
        this.spawnT[dir] = this.spawn(dir) ? rand(2.2, 4.6) / rate : 0.5;
      }
    }
    // move cars: follow the car ahead, stop at red lights
    for (const dir of Object.keys(DIRS)) {
      const lane = this.cars.filter((c) => c.dir === dir).sort((a, b) => b.s - a.s);
      const stop = this.stopS(dir);
      lane.forEach((c, i) => {
        let limit = Infinity;
        if (i > 0) limit = lane[i - 1].s - CAR_L - GAP;
        if (!c.passed && this.lights[dir] === 'red' && c.s <= stop + 1) limit = Math.min(limit, stop);
        const want = Math.min(c.max, Math.max(0, (limit - c.s) * 4));
        c.v += clamp(want - c.v, -500 * dt, 260 * dt);
        c.s = Math.min(c.s + c.v * dt, limit === Infinity ? Infinity : Math.max(c.s, limit));
        if (c.s > stop + 2) c.passed = true;
        // patience
        if (c.v < 10 && !c.passed) {
          c.wait += dt * (c.amb ? 2.2 : 1);
          if (c.wait > PATIENCE * 0.55 && c.honk <= 0) {
            c.honk = 1.4;
            this.sfx.honk();
          }
          if (c.wait > PATIENCE) {
            c.wait = 0;
            c.angry = 1.2;
            this.hearts--;
            this.sfx.bad();
            this.env.haptic('error');
            const p = this.pos(c);
            this.fx.text('Grr!', p.x, p.y - 22, { color: '#ff6b6b', size: 20 });
            this.sync();
            if (this.hearts <= 0) this.end('Too many angry drivers');
          }
        } else if (c.passed) c.wait = Math.max(0, c.wait - dt * 2);
        c.angry = Math.max(0, c.angry - dt);
      });
    }
    if (this.state !== 'play') return;
    // collisions in the box
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      const pa = this.pos(a);
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j];
        const perp = (DIRS[a.dir].dx === 0) !== (DIRS[b.dir].dx === 0);
        if (!perp) continue;
        const pb = this.pos(b);
        const ha = DIRS[a.dir].dx === 0 ? [CAR_W / 2, CAR_L / 2] : [CAR_L / 2, CAR_W / 2];
        const hb = DIRS[b.dir].dx === 0 ? [CAR_W / 2, CAR_L / 2] : [CAR_L / 2, CAR_W / 2];
        if (Math.abs(pa.x - pb.x) < ha[0] + hb[0] - 2 && Math.abs(pa.y - pb.y) < ha[1] + hb[1] - 2) {
          this.boom((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, a, b);
          return;
        }
      }
    }
    // cars leaving the screen score
    this.cars = this.cars.filter((c) => {
      const p = this.pos(c);
      const out = p.x < -60 - this.ex || p.x > this.W + 60 + this.ex || p.y < -60 - this.ey || p.y > this.H + 60 + this.ey;
      if (out && c.s > 100) {
        this.score += c.amb ? 3 : 1;
        if (c.amb) this.fx.text('+3', clamp(p.x, 30, this.W - 30), clamp(p.y, 90, this.H - 30), { color: '#ffffff', size: 18 });
        this.sfx.coin();
        this.sync();
        return false;
      }
      return true;
    });
  }

  boom(x, y, a, b) {
    this.crash = { x, y, a, b };
    a.v = 0;
    b.v = 0;
    this.shake.add(14);
    this.sfx.crash();
    this.env.haptic('error');
    this.fx.burst(x, y, { count: 36, colors: ['#ffe58a', '#ff6b4a', '#ffffff', '#8a8a8a'], speed: 260, life: 0.8, size: 5 });
    this.end('Crash at the crossroads!');
  }

  end(why) {
    if (this.state !== 'play') return;
    const isBest = this.saveBest({ score: this.score }, (o, n) => n.score > o.score);
    this.env.hud.update('best', fmt(this.best().score));
    this.sfx.lose();
    this.gameOver({
      kicker: why,
      title: isBest ? 'New best!' : `${this.score} cars`,
      badge: isBest ? 'Personal best' : '',
      stats: [['Cars through', this.score], ['Shift length', `${Math.floor(this.time)} s`]],
    }, 1.2);
  }

  draw(ctx) {
    const { W, H } = this;
    const L = -this.ex;
    const R2 = W + this.ex;
    const T = -this.ey;
    const B = H + this.ey;
    // grass and blocks
    this.fillScreen('#4a7a4a');
    ctx.fillStyle = '#558a55';
    for (let i = 0; i < 40; i++) {
      const x = (i * 97) % (W + 60) - 30;
      const y = (i * 61) % (H + 60) - 30;
      ctx.beginPath();
      ctx.arc(x, y, 12 + (i % 3) * 5, 0, TAU);
      ctx.fill();
    }
    // sidewalks
    ctx.fillStyle = '#b8b8b0';
    ctx.fillRect(CX - ROAD / 2 - 10, T, ROAD + 20, B - T);
    ctx.fillRect(L, CY - ROAD / 2 - 10, R2 - L, ROAD + 20);
    // roads
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(CX - ROAD / 2, T, ROAD, B - T);
    ctx.fillRect(L, CY - ROAD / 2, R2 - L, ROAD);
    // centre lines
    ctx.strokeStyle = '#ffd93d';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(CX, T);
    ctx.lineTo(CX, CY - ROAD / 2);
    ctx.moveTo(CX, CY + ROAD / 2);
    ctx.lineTo(CX, B);
    ctx.moveTo(L, CY);
    ctx.lineTo(CX - ROAD / 2, CY);
    ctx.moveTo(CX + ROAD / 2, CY);
    ctx.lineTo(R2, CY);
    ctx.stroke();
    ctx.setLineDash([]);
    // zebra crossings
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let k = 0; k < 6; k++) {
      const o = -ROAD / 2 + 4 + k * 10.5;
      ctx.fillRect(CX + o, CY - ROAD / 2 - 14, 6, 10);
      ctx.fillRect(CX + o, CY + ROAD / 2 + 4, 6, 10);
      ctx.fillRect(CX - ROAD / 2 - 14, CY + o, 10, 6);
      ctx.fillRect(CX + ROAD / 2 + 4, CY + o, 10, 6);
    }
    // stop lines, lit in the light's colour
    for (const [dir, d] of Object.entries(DIRS)) {
      ctx.fillStyle = this.lights[dir] === 'green' ? 'rgba(90,230,140,0.85)' : 'rgba(255,80,80,0.85)';
      if (d.dx === 0) ctx.fillRect(d.lx - LANE + 1, d.stop - 2 + (d.dy > 0 ? -2 : 2), ROAD / 2 - 2, 4);
      else ctx.fillRect(d.stop - 2 + (d.dx > 0 ? -2 : 2), d.ly - LANE + 1, 4, ROAD / 2 - 2);
    }
    // cars
    for (const c of this.cars) this.drawCar(ctx, c);
    // the four lights
    const posts = { N: [CX - ROAD / 2 - 30, CY - ROAD / 2 - 64], S: [CX + ROAD / 2 + 30, CY + ROAD / 2 + 64], W: [CX - ROAD / 2 - 64, CY + ROAD / 2 + 30], E: [CX + ROAD / 2 + 64, CY - ROAD / 2 - 30] };
    for (const [dir, [x, y]] of Object.entries(posts)) {
      const on = this.lights[dir];
      this.panel(x - 14, y - 26, 28, 52, 9, '#1a1a22', 'rgba(255,255,255,0.25)');
      this.circle(x, y - 12, 9, on === 'red' ? '#ff4a4a' : '#4a1a1a');
      this.circle(x, y + 12, 9, on === 'green' ? '#4af08a' : '#1a3a24');
      if (on === 'red') this.circle(x, y - 12, 15, 'rgba(255,74,74,0.25)');
      else this.circle(x, y + 12, 15, 'rgba(74,240,138,0.25)');
    }
    if (this.state === 'play' && this.time < 4) {
      this.panel(60, 560, 240, 40, 14, 'rgba(0,0,0,0.5)');
      this.text('Tap a road to flip its light', W / 2, 580, { size: 14 });
    }
  }

  drawCar(ctx, c) {
    const p = this.pos(c);
    const d = DIRS[c.dir];
    const ang = Math.atan2(d.dy, d.dx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    roundRectPath(ctx, -CAR_L / 2 + 2, -CAR_W / 2 + 3, CAR_L, CAR_W, 5);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    roundRectPath(ctx, -CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.75)';
    ctx.fillRect(2, -CAR_W / 2 + 3, 7, CAR_W - 6);
    ctx.fillRect(-11, -CAR_W / 2 + 3, 5, CAR_W - 6);
    ctx.fillStyle = '#fff6c8';
    ctx.fillRect(CAR_L / 2 - 2, -CAR_W / 2 + 2, 2, 4);
    ctx.fillRect(CAR_L / 2 - 2, CAR_W / 2 - 6, 2, 4);
    if (c.amb) {
      ctx.fillStyle = '#ff4a4a';
      ctx.fillRect(-4, -3, 8, 6);
      const blink = Math.sin(this.t * 18) > 0;
      this.circle(-2, 0, 3, blink ? '#ff3a3a' : '#3a7aff');
    }
    ctx.restore();
    // patience bubble
    if (!c.passed && c.wait > 1.5) {
      const k = clamp(c.wait / PATIENCE, 0, 1);
      const bx = p.x + (d.dx === 0 ? 20 * (d.dy > 0 ? -1 : 1) : 0);
      const by = p.y + (d.dx !== 0 ? 20 * (d.dx > 0 ? 1 : -1) : 0);
      this.circle(bx, by, 9, 'rgba(0,0,0,0.55)');
      ctx.strokeStyle = k > 0.75 ? '#ff5a5a' : k > 0.5 ? '#ffc94a' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 6, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k));
      ctx.stroke();
    }
    if (c.honk > 1) this.text('beep!', p.x, p.y - 22, { size: 12, color: '#ffe58a' });
    if (c.angry > 0) this.text('💢', p.x + 10, p.y - 14, { size: 16 });
  }
}
