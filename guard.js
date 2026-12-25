// guard.js — Garden Guard
// Bugs crawl down the garden path toward your vegetable patch. Tap the empty flower pots to plant helpers:
// frogs snap single bugs with their tongues, sprinklers slow everything nearby, and bee hives send bees that sting
// a whole bunch at once. Squashed bugs drop coins for more helpers and upgrades. Hold out for fifteen waves.
import { Game, TAU, clamp, dist, fmt } from './kit.js';

const PATH = [[40, -30], [40, 130], [300, 130], [300, 262], [60, 262], [60, 396], [300, 396], [300, 520], [110, 520]];
const PADS = [[120, 76], [220, 76], [110, 196], [190, 196], [250, 200], [140, 330], [230, 330], [110, 458], [190, 458], [250, 458], [200, 572]];
const WAVES = 15;
const HP_CURVE = 0.026;
const CLEAR_BONUS = (w) => 8 + w * 2;
const LIVES = 10;
const TOWERS = {
  frog: { e: '🐸', name: 'Frog', cost: 30, range: 74, rate: 0.8, dmg: 6, color: '#6bd66b' },
  sprink: { e: '💧', name: 'Sprinkler', cost: 40, range: 64, rate: 0.5, dmg: 1, slow: 0.5, color: '#5ab8ff' },
  hive: { e: '🐝', name: 'Bee hive', cost: 50, range: 96, rate: 1.5, dmg: 9, splash: 40, color: '#ffc94a' },
};
const BUGS = {
  slug: { e: '🐛', hp: 18, speed: 26, coin: 2, size: 15 },
  lady: { e: '🐞', hp: 10, speed: 50, coin: 2, size: 14 },
  beetle: { e: '🪲', hp: 46, speed: 20, coin: 4, size: 17 },
  snail: { e: '🐌', hp: 260, speed: 13, coin: 20, size: 26 },
};

// total length and a point a given distance along the path
const SEGS = PATH.slice(1).map((p, i) => ({ a: PATH[i], b: p, len: Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]) }));
const TOTAL = SEGS.reduce((a, s) => a + s.len, 0);
function along(d) {
  for (const s of SEGS) {
    if (d <= s.len) {
      const k = d / s.len;
      return { x: s.a[0] + (s.b[0] - s.a[0]) * k, y: s.a[1] + (s.b[1] - s.a[1]) * k, dx: Math.sign(s.b[0] - s.a[0]) };
    }
    d -= s.len;
  }
  const last = PATH[PATH.length - 1];
  return { x: last[0], y: last[1], dx: -1 };
}

function waveList(n) {
  const list = [];
  const add = (kind, count, gap) => {
    for (let i = 0; i < count; i++) list.push({ kind, gap });
  };
  add('slug', 5 + Math.round(n * 1.4), Math.max(0.45, 1.1 - n * 0.045));
  if (n >= 3) add('lady', 2 + n, 0.45);
  if (n >= 5) add('beetle', Math.floor(n / 2), 1.1);
  if (n % 5 === 0) add('snail', Math.floor(n / 5), 2.5);
  if (n >= 8) add('lady', n - 4, 0.3);
  return list;
}

export default class GuardGame extends Game {
  constructor(env) {
    super(env, { id: 'guard', bg: '#4a7a3a' });
    this.pads = PADS.map(([x, y]) => ({ x, y, tower: null }));
    this.bugs = [];
    this.shots = [];
    this.menu = null;
    this.queue = [];
    this.wave = 0;
  }

  init() {
    this.env.hud.set([['wave', 'Wave', `0/${WAVES}`], ['coins', 'Coins', 0], ['lives', 'Veggies', LIVES]]);
    this.makeButtons();
  }

  intro() {
    const b = this.best();
    this.showIntro({
      kicker: 'Tactics',
      title: 'Garden Guard',
      steps: [
        '<b>Tap a flower pot</b> to plant a helper: 🐸 frog, 💧 sprinkler or 🐝 bee hive.',
        'Tap a helper to <b>upgrade</b> or sell it. Squashed bugs drop coins.',
        `Don’t let bugs reach the veggies. Survive <b>${WAVES} waves</b>!${b ? ` Best: wave ${b.wave}${b.won ? ` won with ${b.lives} veggies` : ''}.` : ''}`,
      ],
      play: 'Guard the garden',
    });
  }

  pauseNote() { return `Wave ${this.wave} of ${WAVES}`; }

  reset() {
    this.pads.forEach((p) => { p.tower = null; });
    this.bugs = [];
    this.shots = [];
    this.coins = 80;
    this.lives = LIVES;
    this.wave = 0;
    this.queue = [];
    this.spawnT = 0;
    this.menu = null;
    this.betweenT = 0;
    this.makeButtons();
    this.sync();
  }

  makeButtons() {
    this.waveBtn = { x: 216, y: 596, w: 132, h: 38, label: 'Start wave 1', size: 14, color: '#ffc94a', ink: '#2b1d00', on: () => this.nextWave() };
    this.buttons = [this.waveBtn];
  }

  sync() {
    const { hud } = this.env;
    hud.update('wave', `${this.wave}/${WAVES}`);
    hud.update('coins', fmt(this.coins));
    hud.update('lives', this.lives);
    hud.warn('lives', this.lives <= 3);
  }

  nextWave() {
    if (this.state !== 'play' || this.wave >= WAVES || this.queue.length) return;
    this.wave++;
    this.queue = waveList(this.wave);
    this.waveLive = true;
    this.spawnT = 0.3;
    if (this.bugs.length) {
      const bonus = 5 + this.wave;
      this.coins += bonus;
      this.fx.text(`Early bonus +${bonus}`, 282, 580, { color: '#ffe58a', size: 14 });
    }
    this.sfx.whistle();
    this.sync();
  }

  openMenu(pad) {
    this.sfx.tap(1);
    if (!pad.tower) {
      const opts = Object.entries(TOWERS).map(([k, t], i) => ({ kind: k, t, x: pad.x + (i - 1) * 62, y: pad.y - 60 }));
      this.menu = { pad, build: opts };
    } else {
      const t = pad.tower;
      const up = t.lvl < 3 ? Math.round(TOWERS[t.kind].cost * 1.25 * t.lvl) : 0;
      this.menu = { pad, up, sell: Math.round(t.spent * 0.6) };
    }
  }

  tapMenu(p) {
    const m = this.menu;
    if (!m) return false;
    if (m.build) {
      for (const o of m.build) {
        if (dist(p.x, p.y, o.x, o.y) < 28) {
          if (this.coins < o.t.cost) {
            this.env.toast(`Need ${o.t.cost} coins`);
            this.sfx.nope();
            return true;
          }
          this.coins -= o.t.cost;
          m.pad.tower = { kind: o.kind, lvl: 1, cd: 0, spent: o.t.cost, ang: 0, bump: 0 };
          this.sfx.place(3, true);
          this.fx.burst(m.pad.x, m.pad.y, { count: 12, colors: [o.t.color, '#ffffff'], speed: 120, life: 0.5, size: 3 });
          this.menu = null;
          this.sync();
          return true;
        }
      }
    } else {
      const pad = m.pad;
      if (m.up && dist(p.x, p.y, pad.x - 40, pad.y - 56) < 28) {
        if (this.coins < m.up) {
          this.env.toast(`Need ${m.up} coins`);
          this.sfx.nope();
          return true;
        }
        this.coins -= m.up;
        pad.tower.lvl++;
        pad.tower.spent += m.up;
        this.sfx.powerup();
        this.fx.burst(pad.x, pad.y, { count: 16, colors: ['#ffe58a', '#ffffff'], speed: 140, life: 0.5, size: 3 });
        this.menu = null;
        this.sync();
        return true;
      }
      if (dist(p.x, p.y, pad.x + 40, pad.y - 56) < 28) {
        this.coins += m.sell;
        pad.tower = null;
        this.sfx.coin();
        this.menu = null;
        this.sync();
        return true;
      }
    }
    return false;
  }

  down(p) {
    if (this.state !== 'play') return;
    if (this.tapMenu(p)) return;
    const pad = this.pads.find((q) => dist(p.x, p.y, q.x, q.y) < 26);
    if (pad && (!this.menu || this.menu.pad !== pad)) this.openMenu(pad);
    else this.menu = null;
  }

  key(e) {
    if (e.code === 'Space' || e.code === 'Enter') this.nextWave();
  }

  stat(t) {
    const base = TOWERS[t.kind];
    const k = t.lvl;
    return { range: base.range * (1 + (k - 1) * 0.12), dmg: base.dmg * (1 + (k - 1) * 0.7), rate: base.rate * (1 - (k - 1) * 0.12), slow: base.slow ? base.slow - (k - 1) * 0.08 : 1, splash: base.splash };
  }

  spawn(kind) {
    const b = BUGS[kind];
    const w = this.wave - 1;
    const hp = b.hp * (1 + w * 0.12 + w * w * HP_CURVE);
    this.bugs.push({ kind, d: 0, hp, max: hp, speed: b.speed, slowT: 0, hitT: 0, wig: Math.random() * TAU });
  }

  update(dt) {
    for (const s of this.shots) s.t += dt;
    this.shots = this.shots.filter((s) => s.t < s.dur);
    const busy = this.queue.length > 0;
    this.waveBtn.off = busy || this.wave >= WAVES;
    this.waveBtn.label = this.wave >= WAVES ? 'Last wave!' : busy ? `Wave ${this.wave}…` : this.bugs.length ? `Call wave ${this.wave + 1} early` : `Start wave ${this.wave + 1}`;
    this.waveBtn.size = this.bugs.length && !busy ? 12 : 14;
    if (this.state !== 'play') return;
    // spawning
    if (this.queue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        const next = this.queue.shift();
        this.spawn(next.kind);
        this.spawnT = next.gap;
      }
    }
    // bugs crawl
    for (const b of this.bugs) {
      b.hitT = Math.max(0, b.hitT - dt);
      const slow = b.slowT > 0 ? b.slowF : 1;
      b.slowT = Math.max(0, b.slowT - dt);
      b.d += b.speed * slow * dt;
      b.wig += dt * 8;
      if (b.d >= TOTAL) {
        b.hp = 0;
        b.ate = true;
        this.lives -= b.kind === 'snail' ? 3 : 1;
        this.shake.add(6);
        this.sfx.slurp();
        this.env.haptic('error');
        const end = along(TOTAL);
        this.fx.text('Munch!', end.x, end.y - 20, { color: '#ff8a8a', size: 18 });
        this.sync();
      }
    }
    // helpers act
    for (const pad of this.pads) {
      const t = pad.tower;
      if (!t) continue;
      t.cd -= dt;
      t.bump = Math.max(0, t.bump - dt * 4);
      const s = this.stat(t);
      const inRange = this.bugs.filter((b) => b.hp > 0 && (() => { const q = along(b.d); return dist(q.x, q.y, pad.x, pad.y) < s.range; })());
      if (t.kind === 'sprink') {
        for (const b of inRange) {
          b.slowF = b.slowT > 0 ? Math.min(b.slowF, s.slow) : s.slow;
          b.slowT = 0.3;
        }
        if (t.cd <= 0 && inRange.length) {
          t.cd = s.rate;
          for (const b of inRange) this.hurt(b, s.dmg);
        }
        continue;
      }
      if (t.cd > 0 || !inRange.length) continue;
      // aim at the bug furthest along
      const target = inRange.reduce((a, b) => (b.d > a.d ? b : a));
      const q = along(target.d);
      t.cd = s.rate;
      t.bump = 1;
      t.ang = Math.atan2(q.y - pad.y, q.x - pad.x);
      if (t.kind === 'frog') {
        this.shots.push({ kind: 'tongue', x: pad.x, y: pad.y, tx: q.x, ty: q.y, t: 0, dur: 0.14 });
        this.hurt(target, s.dmg);
        this.sfx.slurp();
      } else {
        this.shots.push({ kind: 'bee', x: pad.x, y: pad.y, tx: q.x, ty: q.y, t: 0, dur: 0.35 });
        this.after(0.35, () => {
          for (const b of this.bugs) {
            if (b.hp <= 0) continue;
            const p2 = along(b.d);
            if (dist(p2.x, p2.y, q.x, q.y) < s.splash) this.hurt(b, s.dmg);
          }
          this.fx.burst(q.x, q.y, { count: 10, colors: ['#ffc94a', '#2a2a2a'], speed: 110, life: 0.4, size: 2.5, gravity: 0 });
        });
      }
    }
    // squashed bugs pay out
    this.bugs = this.bugs.filter((b) => {
      if (b.hp > 0) return true;
      if (!b.ate) {
        const coin = BUGS[b.kind].coin;
        this.coins += coin;
        const q = along(b.d);
        this.fx.text(`+${coin}`, q.x, q.y - 14, { color: '#ffe58a', size: 13, life: 0.7 });
        this.fx.burst(q.x, q.y, { count: 8, colors: ['#8ad06a', '#ffe58a'], speed: 90, life: 0.4, size: 3 });
        this.sfx.squish();
        this.sync();
      }
      return false;
    });
    if (this.lives <= 0) {
      this.lives = 0;
      this.end(false);
      return;
    }
    if (this.waveLive && !this.queue.length && !this.bugs.length) {
      this.waveLive = false;
      if (this.wave < WAVES) {
        const bonus = CLEAR_BONUS(this.wave);
        this.coins += bonus;
        this.fx.text(`Wave cleared +${bonus}`, 180, 300, { color: '#ffe58a', size: 18 });
        this.sfx.coin(true);
        this.sync();
      }
    }
    if (this.wave >= WAVES && !this.queue.length && !this.bugs.length) this.end(true);
  }

  hurt(b, dmg) {
    if (b.hp <= 0) return;
    b.hp -= dmg;
    b.hitT = 0.12;
  }

  end(won) {
    if (this.state !== 'play') return;
    this.state = 'over';
    this.menu = null;
    const stars = won ? (this.lives >= LIVES ? 3 : this.lives >= 6 ? 2 : 1) : 0;
    const rec = { wave: this.wave, lives: this.lives, won };
    const isBest = this.saveBest(rec, (o, n) => (n.won && !o.won) || (n.won === o.won && (n.wave > o.wave || (n.wave === o.wave && n.lives > o.lives))));
    this.sfx[won ? 'win' : 'lose']();
    this.gameOver({
      kicker: won ? 'The garden is safe' : `The bugs got the veggies in wave ${this.wave}`,
      title: won ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'Garden lost',
      badge: isBest ? 'New best' : '',
      stats: [['Waves', `${this.wave}/${WAVES}`], ['Veggies left', this.lives], ['Helpers', this.pads.filter((p) => p.tower).length]],
    }, 1);
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#5a8a42', '#4a7a3a', '#3e6a30']));
    // mown stripes
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = -this.ey; y < H + this.ey; y += 40) ctx.fillRect(-this.ex, y, W + this.ex * 2, 20);
    // the path
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 38;
    ctx.beginPath();
    PATH.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.strokeStyle = '#b08a5a';
    ctx.lineWidth = 30;
    ctx.stroke();
    ctx.setLineDash([2, 14]);
    ctx.strokeStyle = 'rgba(120,90,50,0.6)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
    // veggie patch
    const end = PATH[PATH.length - 1];
    this.panel(end[0] - 92, end[1] - 30, 70, 60, 12, '#6a4a2a');
    ['🥕', '🥬', '🍅', '🥕', '🥦', '🍅'].forEach((v, i) => {
      if (i < Math.ceil((this.lives / LIVES) * 6)) this.text(v, end[0] - 78 + (i % 3) * 21, end[1] - 13 + Math.floor(i / 3) * 26, { size: 17 });
    });
    // range of the selected helper
    if (this.menu && this.menu.pad.tower) {
      const pad = this.menu.pad;
      const s = this.stat(pad.tower);
      this.circle(pad.x, pad.y, s.range, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.5)', 2);
    }
    // pots and helpers
    for (const pad of this.pads) {
      this.circle(pad.x, pad.y + 4, 20, 'rgba(0,0,0,0.2)');
      this.circle(pad.x, pad.y, 20, '#c86a3a', '#8a4220', 3);
      if (!pad.tower) {
        this.circle(pad.x, pad.y, 13, '#6a3a1a');
        this.text('+', pad.x, pad.y + 1, { size: 16, color: 'rgba(255,255,255,0.5)' });
        continue;
      }
      const t = pad.tower;
      const def = TOWERS[t.kind];
      if (t.kind === 'sprink') {
        const ph = (this.t * 1.2) % 1;
        this.circle(pad.x, pad.y, this.stat(t).range * ph, null, `rgba(140,200,255,${0.35 * (1 - ph)})`, 3);
      }
      ctx.save();
      ctx.translate(pad.x, pad.y - t.bump * 3);
      this.text(def.e, 0, 0, { size: 24 });
      ctx.restore();
      for (let i = 0; i < t.lvl; i++) this.circle(pad.x - 8 + i * 8, pad.y + 17, 3, '#ffe58a', '#8a4220', 1);
    }
    // bugs
    for (const b of this.bugs) {
      const q = along(b.d);
      const def = BUGS[b.kind];
      ctx.save();
      ctx.translate(q.x, q.y + Math.sin(b.wig) * 1.5);
      if (q.dx > 0) ctx.scale(-1, 1);
      if (b.hitT > 0) ctx.globalAlpha = 0.6;
      this.text(def.e, 0, 0, { size: def.size * 1.4 });
      ctx.restore();
      if (b.slowT > 0) this.circle(q.x, q.y, def.size, null, 'rgba(120,190,255,0.7)', 2);
      if (b.hp < b.max) {
        const w = def.size * 1.6;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(q.x - w / 2, q.y - def.size - 6, w, 4);
        ctx.fillStyle = '#7af06a';
        ctx.fillRect(q.x - w / 2, q.y - def.size - 6, w * clamp(b.hp / b.max, 0, 1), 4);
      }
    }
    // tongues and bees
    for (const s of this.shots) {
      const k = s.t / s.dur;
      if (s.kind === 'tongue') {
        const e = k < 0.5 ? k * 2 : 2 - k * 2;
        ctx.strokeStyle = '#ff7aa0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + (s.tx - s.x) * e, s.y + (s.ty - s.y) * e);
        ctx.stroke();
      } else {
        const x = s.x + (s.tx - s.x) * k;
        const y = s.y + (s.ty - s.y) * k - Math.sin(k * Math.PI) * 30;
        this.text('🐝', x, y, { size: 12 });
      }
    }
    // the bottom bar
    this.panel(10, 596, 196, 38, 14, 'rgba(0,0,0,0.35)');
    this.text(`🪙 ${fmt(this.coins || 0)}`, 60, 615, { size: 16, color: '#ffe58a' });
    this.text(`Wave ${this.wave || 0}/${WAVES}`, 150, 615, { size: 13, color: 'rgba(255,255,255,0.75)' });
  }

  drawTop() {
    const m = this.menu;
    if (!m || this.state !== 'play') return;
    const pad = m.pad;
    if (m.build) {
      for (const o of m.build) {
        const ok = this.coins >= o.t.cost;
        this.circle(o.x, o.y, 27, ok ? 'rgba(20,30,20,0.92)' : 'rgba(60,30,30,0.92)', ok ? o.t.color : 'rgba(255,255,255,0.2)', 2.5);
        this.text(o.t.e, o.x, o.y - 5, { size: 20, alpha: ok ? 1 : 0.5 });
        this.text(`${o.t.cost}`, o.x, o.y + 15, { size: 11, color: ok ? '#ffe58a' : '#ff9a9a' });
      }
      this.text(m.build.map((o) => o.t.name).join(' · '), pad.x, pad.y - 100, { size: 11, color: '#ffffff', stroke: 'rgba(0,0,0,0.6)', lw: 3 });
    } else {
      if (m.up) {
        const ok = this.coins >= m.up;
        this.circle(pad.x - 40, pad.y - 56, 27, 'rgba(20,30,20,0.92)', ok ? '#7af0b0' : 'rgba(255,255,255,0.2)', 2.5);
        this.text('⬆', pad.x - 40, pad.y - 62, { size: 16, color: ok ? '#7af0b0' : '#888' });
        this.text(`${m.up}`, pad.x - 40, pad.y - 42, { size: 11, color: ok ? '#ffe58a' : '#ff9a9a' });
      } else {
        this.circle(pad.x - 40, pad.y - 56, 27, 'rgba(20,30,20,0.92)', 'rgba(255,255,255,0.2)', 2.5);
        this.text('MAX', pad.x - 40, pad.y - 56, { size: 12, color: '#ffe58a' });
      }
      this.circle(pad.x + 40, pad.y - 56, 27, 'rgba(40,20,20,0.92)', '#ff8a8a', 2.5);
      this.text('Sell', pad.x + 40, pad.y - 62, { size: 12, color: '#ff8a8a' });
      this.text(`+${m.sell}`, pad.x + 40, pad.y - 42, { size: 11, color: '#ffe58a' });
    }
  }
}
