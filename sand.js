// sand.js — Sand Box
// A box of tiny grains that behave like the real thing. Pour sand into dunes, water into pools, build with stone,
// drop seeds that sprout when they get wet, and set the plants alight with fire (water puts it out).
import { Game, clamp } from './kit.js';

const GW = 120;
const GH = 172;
const CELL = 3;
const TOP = 0;
const EMPTY = 0;
const SAND = 1;
const WATER = 2;
const STONE = 3;
const PLANT = 4;
const FIRE = 5;
const SEED = 6;
const TOOLS = [
  { id: SAND, name: 'Sand', color: '#e8c070' },
  { id: WATER, name: 'Water', color: '#3a9aff' },
  { id: STONE, name: 'Stone', color: '#8a8a9a' },
  { id: SEED, name: 'Seed', color: '#a0d060' },
  { id: FIRE, name: 'Fire', color: '#ff6a2a' },
  { id: EMPTY, name: 'Erase', color: '#2a2a3a' },
];
const BASE = {
  [SAND]: [232, 192, 112],
  [WATER]: [58, 140, 255],
  [STONE]: [128, 128, 144],
  [PLANT]: [80, 180, 80],
  [SEED]: [160, 120, 60],
};

export default class SandGame extends Game {
  constructor(env) {
    super(env, { id: 'sand', bg: '#141420', calm: true });
    this.cells = new Uint8Array(GW * GH);
    this.life = new Uint8Array(GW * GH);
    this.shade = new Uint8Array(GW * GH);
    this.moved = new Uint8Array(GW * GH);
    for (let i = 0; i < this.shade.length; i++) this.shade[i] = Math.floor(Math.random() * 40);
    this.img = document.createElement('canvas');
    this.img.width = GW;
    this.img.height = GH;
    this.ictx = this.img.getContext('2d');
    this.data = this.ictx.createImageData(GW, GH);
    this.tool = 0;
    this.brush = 3;
    this.grains = this.load('grains', 0);
    this.frame = 0;
  }

  init() {
    this.env.hud.set([['tool', 'Tool', 'Sand'], ['brush', 'Brush', 'Medium'], ['grains', 'Grains', this.grains.toLocaleString('en-US')]]);
    const bw = 54;
    const gap = 4;
    const x0 = (this.W - (TOOLS.length * bw + (TOOLS.length - 1) * gap)) / 2;
    this.toolBtns = TOOLS.map((t, i) => ({
      x: x0 + i * (bw + gap), y: 536, w: bw, h: 46, label: t.name, size: 12, color: t.color, ink: i === 5 ? '#ffffff' : '#141420',
      quiet: true, on: () => this.pickTool(i),
    }));
    this.brushBtn = { x: 40, y: 590, w: 130, h: 38, label: '', size: 13, on: () => this.nextBrush() };
    this.clearBtn = { x: 190, y: 590, w: 130, h: 38, label: 'Empty the box', size: 13, on: () => this.clearAll() };
    this.buttons = [...this.toolBtns, this.brushBtn, this.clearBtn];
    this.refresh();
  }

  refresh() {
    this.toolBtns.forEach((b, i) => { b.lit = i === this.tool; });
    const names = { 2: 'Small', 3: 'Medium', 6: 'Big' };
    this.brushBtn.label = `● ${names[this.brush]}`;
    this.env.hud.update('tool', TOOLS[this.tool].name);
    this.env.hud.update('brush', names[this.brush]);
  }

  intro() {
    this.showIntro({
      kicker: 'Create',
      title: 'Sand Box',
      steps: [
        'Pick a material and <b>draw</b> in the box to pour it in.',
        '<b>Seeds</b> sprout into plants when water reaches them. <b>Fire</b> burns plants; water puts it out.',
        'Build with <b>stone</b>, which never moves. Just play!',
      ],
      play: 'Open the box',
    });
  }

  reset() {
    this.refresh();
  }

  pickTool(i) {
    this.tool = i;
    this.sfx.tap(i);
    this.refresh();
  }

  nextBrush() {
    this.brush = this.brush === 2 ? 3 : this.brush === 3 ? 6 : 2;
    this.refresh();
  }

  clearAll() {
    this.cells.fill(0);
    this.life.fill(0);
    this.sfx.whoosh();
  }

  pour(p) {
    const cx = Math.floor(p.x / CELL);
    const cy = Math.floor((p.y - TOP) / CELL);
    const id = TOOLS[this.tool].id;
    const r = this.brush;
    let added = 0;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
        const i = y * GW + x;
        // loose materials go in sparsely so they tumble naturally
        if (id === SAND || id === WATER || id === SEED) {
          if (this.cells[i] !== EMPTY || Math.random() > (id === SEED ? 0.08 : 0.45)) continue;
        } else if (id === FIRE) {
          if (this.cells[i] !== EMPTY && this.cells[i] !== PLANT && this.cells[i] !== SEED) continue;
          if (Math.random() > 0.5) continue;
          this.life[i] = 20 + Math.floor(Math.random() * 30);
        } else if (id === STONE && this.cells[i] === STONE) continue;
        this.cells[i] = id;
        if (id !== EMPTY) added++;
        if (id === SEED) this.life[i] = 0;
      }
    }
    if (added) {
      this.grains += added;
      if (Math.random() < 0.15) this.sfx.sand();
    }
  }

  down(p) {
    this.lastP = p;
    if (p.y < 530) this.pour(p);
  }

  move(p) {
    if (this.drag && p.y < 530) {
      // fill the gap between pointer samples
      const last = this.lastP || p;
      const steps = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / (CELL * 2)));
      for (let k = 1; k <= steps; k++) this.pour({ x: last.x + ((p.x - last.x) * k) / steps, y: last.y + ((p.y - last.y) * k) / steps });
      this.lastP = p;
    }
  }

  up() {
    this.lastP = null;
    this.save('grains', this.grains);
    this.saveBest({ grains: this.grains }, () => true);
  }

  swap(a, b) {
    const c = this.cells;
    const t = c[a];
    c[a] = c[b];
    c[b] = t;
    const l = this.life[a];
    this.life[a] = this.life[b];
    this.life[b] = l;
    this.moved[b] = 1;
  }

  step() {
    const c = this.cells;
    const life = this.life;
    const moved = this.moved;
    moved.fill(0);
    const flip = this.frame & 1;
    for (let y = GH - 1; y >= 0; y--) {
      for (let k = 0; k < GW; k++) {
        const x = flip ? k : GW - 1 - k;
        const i = y * GW + x;
        const t = c[i];
        if (t === EMPTY || t === STONE || moved[i]) continue;
        const below = y < GH - 1 ? i + GW : -1;
        const dir = Math.random() < 0.5 ? -1 : 1;
        if (t === SAND || t === SEED) {
          if (below >= 0 && (c[below] === EMPTY || c[below] === WATER)) {
            this.swap(i, below);
            continue;
          }
          if (below >= 0) {
            const d1 = x + dir;
            const d2 = x - dir;
            if (d1 >= 0 && d1 < GW && (c[below + dir] === EMPTY || c[below + dir] === WATER)) {
              this.swap(i, below + dir);
              continue;
            }
            if (d2 >= 0 && d2 < GW && (c[below - dir] === EMPTY || c[below - dir] === WATER)) {
              this.swap(i, below - dir);
              continue;
            }
          }
          if (t === SEED && this.touches(x, y, WATER)) {
            c[i] = PLANT;
            life[i] = 18 + Math.floor(Math.random() * 14);
          }
        } else if (t === WATER) {
          if (below >= 0 && c[below] === EMPTY) {
            this.swap(i, below);
            continue;
          }
          if (below >= 0) {
            const nx = x + dir;
            if (nx >= 0 && nx < GW && c[below + dir] === EMPTY) {
              this.swap(i, below + dir);
              continue;
            }
          }
          // spread sideways, a few cells at a time, so pools level out
          for (const dd of [dir, -dir]) {
            let to = -1;
            for (let k = 1; k <= 4; k++) {
              const nx = x + dd * k;
              if (nx < 0 || nx >= GW || c[i + dd * k] !== EMPTY) break;
              to = i + dd * k;
              if (y < GH - 1 && c[to + GW] === EMPTY) break;
            }
            if (to >= 0) {
              this.swap(i, to);
              break;
            }
          }
        } else if (t === PLANT) {
          // young plants grow upward and a little sideways, drinking nearby water
          if (life[i] > 0 && Math.random() < 0.08) {
            const ox = Math.random() < 0.7 ? 0 : dir;
            const up = i - GW + ox;
            if (y > 0 && x + ox >= 0 && x + ox < GW && (c[up] === EMPTY || c[up] === WATER)) {
              c[up] = PLANT;
              life[up] = life[i] - 1;
              moved[up] = 1;
              life[i] = Math.random() < 0.12 ? life[i] : 0;
            }
          }
          if (Math.random() < 0.01 && this.touches(x, y, WATER)) life[i] = Math.max(life[i], 4);
        } else if (t === FIRE) {
          if (this.touches(x, y, WATER)) {
            c[i] = EMPTY;
            this.douse(x, y);
            continue;
          }
          // spread to plants and seeds
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
            const j = ny * GW + nx;
            if ((c[j] === PLANT || c[j] === SEED) && Math.random() < 0.12) {
              c[j] = FIRE;
              life[j] = 25 + Math.floor(Math.random() * 25);
              moved[j] = 1;
            }
          }
          life[i] = life[i] > 0 ? life[i] - 1 : 0;
          if (!life[i]) {
            c[i] = EMPTY;
            continue;
          }
          // flames flicker upward
          if (y > 0 && Math.random() < 0.35) {
            const up = i - GW + (Math.random() < 0.5 ? dir : 0);
            if (up >= 0 && c[up] === EMPTY) this.swap(i, up);
          }
        }
      }
    }
  }

  touches(x, y, kind) {
    const c = this.cells;
    return (x > 0 && c[y * GW + x - 1] === kind) || (x < GW - 1 && c[y * GW + x + 1] === kind)
      || (y > 0 && c[(y - 1) * GW + x] === kind) || (y < GH - 1 && c[(y + 1) * GW + x] === kind);
  }

  douse(x, y) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx;
      if (this.cells[j] === WATER && Math.random() < 0.3) this.cells[j] = EMPTY;
    }
    if (Math.random() < 0.2) this.sfx.crackle();
  }

  update() {
    this.frame++;
    this.step();
    // keep pouring while a finger rests on the box
    if (this.drag && this.drag.y < 530) this.pour({ x: this.drag.x, y: this.drag.y });
    if (this.frame % 20 === 0) this.env.hud.update('grains', this.grains.toLocaleString('en-US'));
  }

  draw(ctx) {
    const { W } = this;
    this.fillScreen('#141420');
    const d = this.data.data;
    const c = this.cells;
    const t = this.frame;
    for (let i = 0; i < c.length; i++) {
      const k = i * 4;
      const type = c[i];
      const s = this.shade[i];
      if (type === EMPTY) {
        d[k] = 24;
        d[k + 1] = 24;
        d[k + 2] = 38;
      } else if (type === FIRE) {
        const f = (this.life[i] * 7 + t * 13 + s * 5) % 60;
        d[k] = 255;
        d[k + 1] = 90 + f * 2.4;
        d[k + 2] = 20 + (f > 50 ? 80 : 0);
      } else if (type === PLANT) {
        const young = this.life[i] > 0 ? 30 : 0;
        d[k] = 60 + s * 0.5 + young;
        d[k + 1] = 150 + s + young;
        d[k + 2] = 60;
      } else {
        const b = BASE[type];
        const v = type === WATER ? Math.sin((i % GW) * 0.3 + t * 0.15) * 10 : s - 20;
        d[k] = clamp(b[0] + v, 0, 255);
        d[k + 1] = clamp(b[1] + v, 0, 255);
        d[k + 2] = clamp(b[2] + v * 0.5, 0, 255);
      }
      d[k + 3] = 255;
    }
    this.ictx.putImageData(this.data, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.img, 0, TOP, GW * CELL, GH * CELL);
    ctx.imageSmoothingEnabled = true;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, TOP + 1, GW * CELL - 2, GH * CELL - 2);
    // brush ring
    if (this.drag && this.drag.y < 530) this.circle(this.drag.x, this.drag.y, this.brush * CELL + 2, null, 'rgba(255,255,255,0.5)', 1.5);
    if (this.state === 'play' && this.grains === 0) this.text('Draw here to pour', W / 2, 250, { size: 16, color: 'rgba(255,255,255,0.4)' });
  }
}
