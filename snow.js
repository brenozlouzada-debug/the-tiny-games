// snow.js — Snowball Fort
// A turn-based snowball fight. Each turn, pick one of your kids and either move up to two squares or throw a
// snowball along a straight line. Snow forts block throws, but two hits knock a block down. Knock every rival
// out of the game before they get yours. Eight yards to win, each a little tougher.
import { Game, rand, roundRectPath } from './kit.js';

const COLS = 7;
const ROWS = 9;
const CELL = 46;
const BX = (360 - COLS * CELL) / 2;
const BY = 92;
const HP = 2;
const MOVE = 2;
// # = snow fort, e = rival, p = your kid
const MAPS = [
  ['.e.e.e.', '.......', '..#.#..', '.......', '.#...#.', '.......', '..#.#..', '.......', '.p.p.p.'],
  ['..e.e..', '.#...#.', '.......', '...#...', '.#...#.', '...#...', '.......', '.#...#.', '.p.p.p.'],
  ['.e.e.e.', '##...##', '.......', '..###..', '.......', '..###..', '.......', '##...##', '.p.p.p.'],
  ['e..e..e', '.#.#.#.', '.......', '#.....#', '...#...', '#.....#', '.......', '.#.#.#.', '.p.p.p.'],
  ['.e.e.e.', '.......', '.#####.', '.......', '...#...', '.......', '.#####.', '.......', '.p.p.p.'],
  ['ee...ee', '.#...#.', '...#...', '.#...#.', '.......', '.#...#.', '...#...', '.#...#.', '.p.p.p.'],
  ['.eeeee.', '.......', '#.#.#.#', '.......', '.#.#.#.', '.......', '#.#.#.#', '.......', '.p.p.p.'],
  ['e.e.e.e', '.#.#.#.', '.......', '##.#.##', '.......', '##.#.##', '.......', '.#.#.#.', '.p.p.p.'],
];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export default class SnowGame extends Game {
  constructor(env) {
    super(env, { id: 'snow', bg: '#dfeefa' });
    this.prog = this.load('progress', { stars: [] });
    this.kids = [];
    this.walls = new Map();
    this.shots = [];
    this.flakes = Array.from({ length: 40 }, () => ({ x: rand(0, 360), y: rand(0, 640), r: rand(1, 2.6), v: rand(14, 34) }));
  }

  init() {
    this.env.hud.set([['level', 'Yard', 1], ['turn', 'Turn', 'Yours'], ['stars', 'Stars', this.totalStars()]]);
  }

  totalStars() { return this.prog.stars.reduce((a, b) => a + (b || 0), 0); }

  intro() {
    this.showLevels({
      kicker: 'Tactics',
      title: 'Snowball Fort',
      steps: [
        '<b>Tap one of your kids</b> (blue hats), then tap a <b>blue square</b> to move or a <b>glowing target</b> to throw.',
        'Throws fly in straight lines. Forts block them, but two hits knock a block down.',
        'Each kid can take two hits. Keep everyone in the game for three stars.',
      ],
      total: MAPS.length,
      stars: this.prog.stars,
      onPick: (i) => {
        this.level = i;
        this.begin();
      },
    });
  }

  pauseNote() { return `Yard ${this.level + 1}`; }

  reset() {
    const map = MAPS[this.level];
    this.kids = [];
    this.walls = new Map();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const ch = map[y][x];
        if (ch === '#') this.walls.set(y * COLS + x, 2);
        if (ch === 'e' || ch === 'p') this.kids.push({ x, y, team: ch === 'p' ? 0 : 1, hp: HP, dx: x, dy: y, hit: 0, out: 0 });
      }
    }
    this.sel = null;
    this.turn = 0;
    this.shots = [];
    this.busy = false;
    this.turns = 0;
    this.env.hud.update('level', this.level + 1);
    this.env.hud.update('turn', 'Yours');
  }

  at(x, y) { return this.kids.find((k) => k.hp > 0 && k.x === x && k.y === y) || null; }
  wall(x, y) { return this.walls.get(y * COLS + x) || 0; }
  inside(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
  free(x, y) { return this.inside(x, y) && !this.wall(x, y) && !this.at(x, y); }

  moves(k) {
    const out = [];
    const seen = new Set([k.y * COLS + k.x]);
    let q = [[k.x, k.y]];
    for (let s = 0; s < MOVE; s++) {
      const next = [];
      for (const [x, y] of q) {
        for (const [dx, dy] of DIRS) {
          const nx = x + dx;
          const ny = y + dy;
          const key = ny * COLS + nx;
          if (seen.has(key) || !this.free(nx, ny)) continue;
          seen.add(key);
          out.push({ x: nx, y: ny });
          next.push([nx, ny]);
        }
      }
      q = next;
    }
    return out;
  }

  // the first thing a throw from (x, y) in each direction would hit: a kid or a fort block
  targets(x, y, team) {
    const out = [];
    for (const [dx, dy] of DIRS) {
      let cx = x + dx;
      let cy = y + dy;
      while (this.inside(cx, cy)) {
        if (this.wall(cx, cy)) {
          out.push({ kind: 'wall', x: cx, y: cy });
          break;
        }
        const k = this.at(cx, cy);
        if (k) {
          if (k.team !== team) out.push({ kind: 'kid', x: cx, y: cy, kid: k });
          break;
        }
        cx += dx;
        cy += dy;
      }
    }
    return out;
  }

  cellAt(p) {
    const x = Math.floor((p.x - BX) / CELL);
    const y = Math.floor((p.y - BY) / CELL);
    return this.inside(x, y) ? { x, y } : null;
  }

  down(p) {
    if (this.state !== 'play' || this.busy || this.turn !== 0) return;
    const c = this.cellAt(p);
    if (!c) return;
    const k = this.at(c.x, c.y);
    if (k && k.team === 0) {
      this.sel = this.sel === k ? null : k;
      this.sfx.tap(1);
      return;
    }
    if (!this.sel) return;
    const tg = this.targets(this.sel.x, this.sel.y, 0).find((t) => t.x === c.x && t.y === c.y);
    if (tg) {
      this.throwAt(this.sel, tg);
      this.sel = null;
      return;
    }
    const mv = this.moves(this.sel).find((m) => m.x === c.x && m.y === c.y);
    if (mv) {
      this.moveKid(this.sel, mv);
      this.sel = null;
    }
  }

  moveKid(k, m) {
    k.x = m.x;
    k.y = m.y;
    this.sfx.place(2);
    this.endTurn(0.35);
  }

  throwAt(k, tg) {
    this.busy = true;
    const from = this.center(k.x, k.y);
    const to = this.center(tg.x, tg.y);
    this.shots.push({ from, to, t: 0, dur: 0.12 + Math.hypot(to.x - from.x, to.y - from.y) / 900, tg });
    this.sfx.whoosh();
  }

  impact(s) {
    const tg = s.tg;
    this.fx.burst(s.to.x, s.to.y, { count: 16, colors: ['#ffffff', '#dff2ff', '#bfe0ff'], speed: 160, life: 0.5, size: 4 });
    if (tg.kind === 'wall') {
      const key = tg.y * COLS + tg.x;
      const hp = this.walls.get(key) - 1;
      if (hp <= 0) {
        this.walls.delete(key);
        this.sfx.smash();
      } else {
        this.walls.set(key, hp);
        this.sfx.thud();
      }
    } else {
      const kid = tg.kid;
      kid.hp--;
      kid.hit = 1;
      this.shake.add(4);
      this.sfx[kid.team === 0 ? 'bad' : 'good'](4);
      this.env.haptic(kid.team === 0 ? 'error' : 'light');
      if (kid.hp <= 0) {
        kid.out = 0.001;
        this.fx.text('Out!', s.to.x, s.to.y - 20, { color: kid.team === 0 ? '#ff6b6b' : '#2a6aff', size: 20 });
      }
    }
    this.endTurn(0.25);
  }

  endTurn(delay) {
    this.busy = true;
    this.after(delay, () => {
      this.busy = false;
      const mine = this.kids.filter((k) => k.team === 0 && k.hp > 0).length;
      const theirs = this.kids.filter((k) => k.team === 1 && k.hp > 0).length;
      if (!theirs || !mine) {
        this.finish(!theirs, mine);
        return;
      }
      this.turn = 1 - this.turn;
      this.turns++;
      this.env.hud.update('turn', this.turn === 0 ? 'Yours' : 'Theirs');
      if (this.turn === 1) {
        this.busy = true;
        this.after(0.45, () => {
          this.busy = false;
          this.aiMove();
        });
      }
    });
  }

  // the rival team picks the best-looking action for one of its kids
  aiMove() {
    const mine = this.kids.filter((k) => k.team === 1 && k.hp > 0);
    const foes = this.kids.filter((k) => k.team === 0 && k.hp > 0);
    const noise = Math.max(0.5, 4 - this.level * 0.45);
    const exposure = (x, y, self) => {
      // how many of the player's kids could hit (x, y) next turn
      let n = 0;
      const save = [self.x, self.y];
      self.x = x;
      self.y = y;
      for (const f of foes) if (this.targets(f.x, f.y, 0).some((t) => t.kind === 'kid' && t.kid === self)) n++;
      self.x = save[0];
      self.y = save[1];
      return n;
    };
    let best = null;
    for (const k of mine) {
      for (const t of this.targets(k.x, k.y, 1)) {
        let v = 0;
        if (t.kind === 'kid') v = 12 + (t.kid.hp === 1 ? 8 : 0);
        else {
          // knocking a block down only helps if a player kid hides behind it
          const dx = Math.sign(t.x - k.x);
          const dy = Math.sign(t.y - k.y);
          const behind = this.inside(t.x + dx, t.y + dy) && this.at(t.x + dx, t.y + dy);
          v = behind && behind.team === 0 ? 4 : -2;
        }
        v += rand(0, noise);
        if (!best || v > best.v) best = { v, k, act: 'throw', t };
      }
      const here = exposure(k.x, k.y, k);
      for (const m of this.moves(k)) {
        const save = [k.x, k.y];
        k.x = m.x;
        k.y = m.y;
        const canHit = this.targets(m.x, m.y, 1).some((t) => t.kind === 'kid');
        k.x = save[0];
        k.y = save[1];
        const exp = exposure(m.x, m.y, k);
        const near = Math.min(...foes.map((f) => Math.abs(f.x - m.x) + Math.abs(f.y - m.y)));
        let v = (canHit ? 5 : 0) - exp * 6 + here * 3 - near * 0.35;
        if (canHit && exp === 0) v += 4;
        v += rand(0, noise);
        if (!best || v > best.v) best = { v, k, act: 'move', m };
      }
    }
    if (!best) {
      this.endTurn(0.1);
      return;
    }
    if (best.act === 'throw') this.throwAt(best.k, best.t);
    else this.moveKid(best.k, best.m);
  }

  finish(won, left) {
    this.state = 'over';
    const stars = won ? left : 0;
    if (won) {
      this.prog.stars[this.level] = Math.max(this.prog.stars[this.level] || 0, stars);
      this.save('progress', this.prog);
      this.saveBest({ stars: this.totalStars(), levels: this.prog.stars.filter(Boolean).length, total: MAPS.length }, () => true);
      this.env.hud.update('stars', this.totalStars());
    }
    this.sfx[won ? 'win' : 'lose']();
    const next = won && this.level + 1 < MAPS.length;
    this.after(0.8, () => this.env.overlay.show({
      kicker: won ? `Yard ${this.level + 1} won` : 'Snowed under',
      title: won ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'They got you all',
      text: won ? `${left} of your kids still standing, in ${Math.ceil(this.turns / 2)} turns.` : 'Hide behind the forts and line up your throws.',
      buttons: [
        ...(next ? [{ label: 'Next yard', primary: true, action: () => { this.level++; this.begin(); } }] : []),
        { label: won ? 'Play again' : 'Try again', primary: !next, action: () => this.begin() },
        { label: 'All yards', action: () => this.intro() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  update(dt) {
    for (const f of this.flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(this.t + f.r * 3) * 8 * dt;
      if (f.y > 660) {
        f.y = -10;
        f.x = rand(0, 360);
      }
    }
    for (const k of this.kids) {
      k.dx += (k.x - k.dx) * Math.min(1, dt * 12);
      k.dy += (k.y - k.dy) * Math.min(1, dt * 12);
      k.hit = Math.max(0, k.hit - dt * 3);
      if (k.out > 0) k.out = Math.min(1, k.out + dt * 1.5);
    }
    this.shots = this.shots.filter((s) => {
      s.t += dt;
      if (s.t >= s.dur) {
        this.impact(s);
        return false;
      }
      return true;
    });
  }

  center(x, y) { return { x: BX + (x + 0.5) * CELL, y: BY + (y + 0.5) * CELL }; }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#c8e2f8', '#eef6ff', '#ffffff']));
    // the yard
    this.panel(BX - 6, BY - 6, COLS * CELL + 12, ROWS * CELL + 12, 16, '#f6fbff', 'rgba(90,140,200,0.25)');
    ctx.fillStyle = 'rgba(90,140,200,0.12)';
    ctx.fillRect(BX, BY + 4 * CELL + CELL / 2 - 1, COLS * CELL, 2);
    // highlights
    if (this.sel && this.turn === 0 && !this.busy) {
      for (const m of this.moves(this.sel)) {
        ctx.fillStyle = 'rgba(90,170,255,0.25)';
        ctx.beginPath();
        roundRectPath(ctx, BX + m.x * CELL + 4, BY + m.y * CELL + 4, CELL - 8, CELL - 8, 10);
        ctx.fill();
      }
      for (const t of this.targets(this.sel.x, this.sel.y, 0)) {
        const c = this.center(t.x, t.y);
        const pulse = 1 + Math.sin(this.t * 8) * 0.08;
        this.circle(c.x, c.y, (CELL / 2 - 3) * pulse, null, t.kind === 'kid' ? '#ff5a7a' : '#ffa04a', 3);
      }
    }
    // forts
    for (const [key, hp] of this.walls) {
      const x = key % COLS;
      const y = Math.floor(key / COLS);
      const px = BX + x * CELL;
      const py = BY + y * CELL;
      ctx.fillStyle = 'rgba(90,140,200,0.25)';
      ctx.beginPath();
      roundRectPath(ctx, px + 3, py + 8, CELL - 6, CELL - 6, 10);
      ctx.fill();
      ctx.fillStyle = hp === 2 ? '#ffffff' : '#e6f0fa';
      ctx.beginPath();
      roundRectPath(ctx, px + 3, py + 3, CELL - 6, CELL - 8, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,170,220,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 6, py + CELL / 2);
      ctx.lineTo(px + CELL - 6, py + CELL / 2);
      ctx.moveTo(px + CELL / 2, py + 6);
      ctx.lineTo(px + CELL / 2, py + CELL / 2);
      ctx.stroke();
      if (hp === 1) {
        ctx.strokeStyle = 'rgba(90,120,160,0.6)';
        ctx.beginPath();
        ctx.moveTo(px + 12, py + 8);
        ctx.lineTo(px + 20, py + 20);
        ctx.lineTo(px + 16, py + 30);
        ctx.stroke();
      }
    }
    for (const k of this.kids) this.drawKid(ctx, k);
    for (const s of this.shots) {
      const e = s.t / s.dur;
      const x = s.from.x + (s.to.x - s.from.x) * e;
      const y = s.from.y + (s.to.y - s.from.y) * e - Math.sin(e * Math.PI) * 18;
      this.circle(x, y + 6, 4, 'rgba(90,140,200,0.2)');
      this.circle(x, y, 6, '#ffffff', '#a8c8e8', 1.5);
    }
    // turn banner
    const mineTurn = this.turn === 0 && this.state === 'play';
    this.panel(W / 2 - 110, 528, 220, 40, 16, mineTurn ? '#2a6aff' : '#ff5a7a');
    this.text(this.state !== 'play' ? '' : mineTurn ? (this.sel ? 'Move or throw' : 'Your turn: pick a kid') : 'They’re aiming…', W / 2, 548, { size: 15 });
    // falling snow
    for (const f of this.flakes) this.circle(f.x, f.y, f.r, 'rgba(255,255,255,0.9)');
  }

  drawKid(ctx, k) {
    if (k.out >= 1) return;
    const c = this.center(k.dx, k.dy);
    const blue = k.team === 0;
    ctx.save();
    ctx.translate(c.x + (k.hit ? Math.sin(this.t * 60) * 3 : 0), c.y);
    if (k.out > 0) {
      ctx.globalAlpha = 1 - k.out;
      ctx.rotate(k.out * 1.2);
    }
    if (this.sel === k) this.circle(0, 0, CELL / 2 - 2, 'rgba(42,106,255,0.2)', '#2a6aff', 2.5);
    this.circle(0, 12, 14, 'rgba(90,140,200,0.18)');
    // coat and scarf
    ctx.fillStyle = blue ? '#3a7aff' : '#ff5a7a';
    ctx.beginPath();
    roundRectPath(ctx, -12, 0, 24, 18, 8);
    ctx.fill();
    ctx.fillStyle = blue ? '#ffd34a' : '#7af0b0';
    ctx.fillRect(-11, -1, 22, 5);
    // face
    this.circle(0, -8, 11, '#ffd8b8');
    this.circle(-4, -9, 1.8, '#2a2a3a');
    this.circle(4, -9, 1.8, '#2a2a3a');
    this.circle(-6, -5, 2.2, 'rgba(255,120,140,0.5)');
    this.circle(6, -5, 2.2, 'rgba(255,120,140,0.5)');
    // hat
    ctx.fillStyle = blue ? '#2a5adf' : '#df3a5a';
    ctx.beginPath();
    ctx.arc(0, -12, 11, Math.PI, 0);
    ctx.fill();
    this.circle(0, -24, 4, '#ffffff');
    ctx.restore();
    // hearts
    if (k.out <= 0) {
      for (let i = 0; i < HP; i++) {
        this.circle(c.x - 5 + i * 10, c.y + 21, 3.5, i < k.hp ? (blue ? '#2a6aff' : '#ff5a7a') : 'rgba(0,0,0,0.12)');
      }
    }
  }
}
