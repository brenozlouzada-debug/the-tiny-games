// ants.js — Ant Hills
// Your orange ants and the purple colony both want the whole meadow. Drag from one of your hills to any other
// hill to send half its ants marching there. Ants that reach an enemy or empty hill fight its guards, and if more
// arrive than are guarding it, the hill is yours. Bigger hills hatch ants faster. Take every hill to win.
import { Game, TAU, clamp, rand, seeded, fmt } from './kit.js';

const MAPS = 10;
const SPEED = 42;
const CAP = 99;
const BOOST_AT = 30; // tap one of your hills once it has this many ants...
const BOOST_TO = 1000; // ...and it instantly has this many
const COLORS = { 0: '#ff9a3a', 1: '#a070ff', [-1]: '#9a9a8a' };
const DARK = { 0: '#a85a10', 1: '#5a30b0', [-1]: '#5a5a4a' };

// a mirrored meadow, so neither colony starts with an edge
function makeMap(n) {
  const rnd = seeded(777 + n * 97);
  const hills = [];
  const pairs = 3 + Math.min(4, Math.floor(n / 2));
  const tooClose = (x, y, r) => hills.some((h) => Math.hypot(h.x - x, h.y - y) < h.r + r + 26);
  hills.push({ x: 180, y: 540, r: 26, owner: 0, ants: 20 });
  hills.push({ x: 180, y: 130, r: 26, owner: 1, ants: 20 });
  let tries = 0;
  while (hills.length < 2 + pairs * 2 && tries++ < 500) {
    const r = [16, 20, 24][Math.floor(rnd() * 3)];
    const x = 30 + r + rnd() * (300 - r * 2);
    const y = 345 + r * 0.5 + rnd() * (180 - r);
    if (tooClose(x, y, r) || tooClose(360 - x, 670 - y, r)) continue;
    const ants = Math.round(2 + rnd() * 7 + r * 0.2 + n * 0.5);
    hills.push({ x, y, r, owner: -1, ants });
    hills.push({ x: 360 - x, y: 670 - y, r, owner: -1, ants });
  }
  if (n % 2 === 1) hills.push({ x: 180, y: 335, r: 22, owner: -1, ants: 10 + n });
  return hills.map((h, i) => ({ ...h, id: i, grow: 0, pulse: 0 }));
}

export default class AntsGame extends Game {
  constructor(env) {
    super(env, { id: 'ants', bg: '#6a9a4a' });
    this.prog = this.load('progress', { stars: [] });
    this.hills = [];
    this.squads = [];
    this.grass = Array.from({ length: 60 }, () => ({ x: rand(0, 360), y: rand(0, 640), s: rand(0.6, 1.3) }));
  }

  init() {
    this.env.hud.set([['level', 'Meadow', 1], ['hills', 'Hills', '1 v 1'], ['time', 'Time', '0:00']]);
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Tactics',
      title: 'Ant Hills',
      steps: [
        '<b>Drag</b> from one of your <b>orange</b> hills to another hill to send half its ants.',
        'Send more ants than a hill has guards to <b>take it</b>. Bigger hills hatch ants faster.',
        'Take every purple hill to win. Win quickly for more stars.',
      ],
      total: MAPS,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
    });
  }

  pauseNote() { return `Meadow ${this.level + 1}`; }

  reset() {
    this.hills = makeMap(this.level);
    this.squads = [];
    this.time = 0;
    this.aiT = 3;
    this.sel = null;
    this.aim = null;
    this.env.hud.update('level', this.level + 1);
    this.sync();
  }

  sync() {
    const mine = this.hills.filter((h) => h.owner === 0).length;
    const theirs = this.hills.filter((h) => h.owner === 1).length;
    this.env.hud.update('hills', `${mine} v ${theirs}`);
    const s = Math.floor(this.time);
    this.env.hud.update('time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  }

  hillAt(p, slack = 14) {
    let best = null;
    let bd = 1e9;
    for (const h of this.hills) {
      const d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d < h.r + slack && d < bd) {
        best = h;
        bd = d;
      }
    }
    return best;
  }

  send(from, to, owner) {
    const n = Math.floor(from.ants / 2);
    if (n < 1 || from === to) return false;
    from.ants -= n;
    const d = Math.hypot(to.x - from.x, to.y - from.y) - from.r - to.r;
    this.squads.push({ from, to, owner, n, done: 0, t: 0, len: Math.max(10, d), wob: rand(0, TAU) });
    if (owner === 0) this.sfx.scoop();
    return true;
  }

  down(p) {
    if (this.state !== 'play') return;
    const h = this.hillAt(p);
    if (this.sel && h && h !== this.sel) {
      if (this.send(this.sel, h, 0)) this.env.haptic('light');
      this.sel = null;
      return;
    }
    if (h && h.owner === 0) {
      if (h.ants >= BOOST_AT && h.ants < BOOST_TO) this.boost(h);
      this.sel = h;
      this.aim = { x: p.x, y: p.y };
    } else this.sel = null;
  }

  move(p) {
    if (this.sel) this.aim = { x: p.x, y: p.y };
  }

  boost(h) {
    h.ants = BOOST_TO;
    h.pulse = 1;
    this.fx.burst(h.x, h.y, { count: 40, colors: ['#ffd84a', COLORS[0], '#ffffff'], speed: 220, life: 0.8, size: 3.5 });
    this.sfx.powerup();
    this.env.haptic('success');
  }

  up(p, d) {
    if (!this.sel) return;
    const h = this.hillAt(p, 20);
    if (d.moved > 16) {
      if (h && h !== this.sel) {
        if (this.send(this.sel, h, 0)) this.env.haptic('light');
      }
      this.sel = null;
    }
    this.aim = null;
  }

  // the purple colony: attack the weakest hill it can beat, otherwise gather its ants
  aiThink() {
    const mine = this.hills.filter((h) => h.owner === 1);
    if (!mine.length) return;
    const level = this.level;
    let best = null;
    for (const from of mine) {
      const n = Math.floor(from.ants / 2);
      if (n < 4) continue;
      for (const to of this.hills) {
        if (to === from) continue;
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        const travel = dist / SPEED;
        let guard = to.ants + (to.owner === 0 ? travel * this.rate(to) : 0);
        // ants already marching there
        for (const s of this.squads) if (s.to === to) guard += (s.owner === 1 ? -1 : 1) * (s.n - s.done);
        if (to.owner === 1) {
          // reinforce a hill under threat
          const threat = this.squads.filter((s) => s.to === to && s.owner === 0).reduce((a, s) => a + s.n - s.done, 0);
          if (threat > to.ants) {
            const v = 5 + threat - to.ants - dist * 0.02;
            if (!best || v > best.v) best = { v, from, to };
          }
          continue;
        }
        if (n <= guard + 1) continue;
        const v = to.r * 0.6 - guard * 0.8 - dist * 0.03 + (to.owner === 0 ? 4 + level * 0.4 : 0) + rand(0, 3);
        if (!best || v > best.v) best = { v, from, to };
      }
    }
    if (best) this.send(best.from, best.to, 1);
  }

  rate(h) { return h.owner === -1 ? 0 : (h.r / 26) * 1.15; }

  arrive(s) {
    const h = s.to;
    if (h.owner === s.owner) {
      h.ants += 1;
    } else {
      h.ants -= 1;
      if (h.ants < 0) {
        h.ants = 1;
        const was = h.owner;
        h.owner = s.owner;
        h.pulse = 1;
        this.fx.burst(h.x, h.y, { count: 18, colors: [COLORS[s.owner], '#ffffff'], speed: 140, life: 0.6, size: 3 });
        if (s.owner === 0) {
          this.sfx.good(5);
          this.env.haptic('success');
        } else if (was === 0) {
          this.sfx.bad();
          this.env.haptic('error');
        }
        this.sync();
      }
    }
  }

  update(dt) {
    for (const h of this.hills) h.pulse = Math.max(0, h.pulse - dt * 2);
    if (this.state !== 'play') return;
    this.time += dt;
    if (Math.floor(this.time) !== Math.floor(this.time - dt)) this.sync();
    for (const h of this.hills) {
      if (h.owner === -1 || h.ants >= CAP) continue;
      h.grow += this.rate(h) * dt;
      while (h.grow >= 1) {
        h.grow -= 1;
        h.ants = Math.min(CAP, h.ants + 1);
      }
    }
    for (const s of this.squads) {
      s.t += SPEED * dt;
      // each ant walks 5px behind the one in front
      while (s.done < s.n && s.t - s.done * 5 >= s.len) {
        s.done++;
        this.arrive(s);
      }
    }
    this.squads = this.squads.filter((s) => s.done < s.n);
    this.aiT -= dt;
    if (this.aiT <= 0) {
      this.aiThink();
      this.aiT = Math.max(1.2, 3.4 - this.level * 0.2) * rand(0.8, 1.2);
    }
    const alive = (o) => this.hills.some((h) => h.owner === o) || this.squads.some((s) => s.owner === o);
    if (!alive(1)) this.finish(true);
    else if (!alive(0)) this.finish(false);
  }

  finish(won) {
    this.state = 'over';
    this.sel = null;
    const secs = Math.floor(this.time);
    const stars = won ? (secs <= 90 ? 3 : secs <= 160 ? 2 : 1) : 0;
    if (won) {
      this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
      this.save('progress', this.prog);
      this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: MAPS }, () => true);
    }
    this.sfx[won ? 'win' : 'lose']();
    const next = won && this.level + 1 < MAPS;
    this.after(0.8, () => this.env.overlay.show({
      kicker: won ? `Meadow ${this.level + 1} is yours` : 'The purple ants took over',
      title: won ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'Colony lost',
      text: won ? `Every hill taken in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}.` : 'Grab the empty hills early, and don’t send ants you can’t spare.',
      buttons: [
        ...(next ? [{ label: 'Next meadow', primary: true, action: () => { this.level++; this.begin(); } }] : []),
        { label: won ? 'Play again' : 'Try again', primary: !next, action: () => this.begin() },
        { label: 'All meadows', action: () => this.intro() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#7aaa52', '#6a9a4a', '#5a8a40']));
    ctx.strokeStyle = 'rgba(40,80,20,0.35)';
    ctx.lineWidth = 2;
    for (const g of this.grass) {
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x - 3 * g.s, g.y - 8 * g.s);
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x + 3 * g.s, g.y - 7 * g.s);
      ctx.stroke();
    }
    // trails
    for (const s of this.squads) {
      ctx.strokeStyle = 'rgba(80,50,20,0.18)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.from.x, s.from.y);
      ctx.lineTo(s.to.x, s.to.y);
      ctx.stroke();
    }
    // the aim line
    if (this.sel && this.aim && this.state === 'play') {
      const tgt = this.hillAt(this.aim, 20);
      const end = tgt && tgt !== this.sel ? tgt : this.aim;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.sel.x, this.sel.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (tgt && tgt !== this.sel) this.circle(tgt.x, tgt.y, tgt.r + 8, null, '#ffffff', 3);
      this.text(`${Math.floor(this.sel.ants / 2)}`, (this.sel.x + end.x) / 2, (this.sel.y + end.y) / 2 - 12, { size: 14, stroke: 'rgba(0,0,0,0.5)' });
    }
    for (const h of this.hills) this.drawHill(ctx, h);
    // marching ants
    for (const s of this.squads) {
      const dx = s.to.x - s.from.x;
      const dy = s.to.y - s.from.y;
      const d = Math.hypot(dx, dy);
      const ux = dx / d;
      const uy = dy / d;
      const col = COLORS[s.owner];
      for (let i = s.done; i < s.n; i++) {
        const along = s.t - i * 5;
        if (along < 0) break;
        const px = s.from.x + ux * (s.from.r + along) + -uy * Math.sin(along * 0.3 + i) * 2.5;
        const py = s.from.y + uy * (s.from.r + along) + ux * Math.sin(along * 0.3 + i) * 2.5;
        this.circle(px, py, 2.6, DARK[s.owner]);
        this.circle(px + ux * 2.5, py + uy * 2.5, 2, col);
      }
    }
  }

  drawHill(ctx, h) {
    const col = COLORS[h.owner];
    const r = h.r * (1 + h.pulse * 0.15);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + r * 0.5, r * 1.1, r * 0.5, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(h.x - r * 0.3, h.y - r * 0.4, 2, h.x, h.y, r);
    g.addColorStop(0, '#c8946a');
    g.addColorStop(1, '#8a5a34');
    this.circle(h.x, h.y, r, g);
    this.circle(h.x, h.y, r, null, col, this.sel === h ? 5 : 3.5);
    this.circle(h.x, h.y - r * 0.2, r * 0.22, '#3a2210');
    this.text(fmt(h.ants), h.x, h.y + r * 0.28, { size: clamp(r * 0.62, 11, 17), color: '#ffffff', stroke: DARK[h.owner], lw: 4 });
    if (h.owner !== -1) {
      // a little flag
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(h.x + r * 0.55, h.y - r - 10, 2, 14);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(h.x + r * 0.55 + 2, h.y - r - 10);
      ctx.lineTo(h.x + r * 0.55 + 12, h.y - r - 6);
      ctx.lineTo(h.x + r * 0.55 + 2, h.y - r - 2);
      ctx.fill();
    }
  }
}
