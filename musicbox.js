// musicbox.js — Music Box
// A little step sequencer. Tap squares to place notes on a sixteen-step loop; the top rows are a tune that
// always sounds nice together, the bottom two are drums. Pick an instrument, set the speed, and your songs are
// kept in three save slots. There's a Surprise button for when you need a spark.
import { Game, clamp, rand, pick, roundRectPath } from './kit.js';

const STEPS = 16;
const NOTE_ROWS = 8;
const ROWS = NOTE_ROWS + 2;
// a major pentatonic scale, top row highest
const SCALE = [84, 81, 79, 76, 74, 72, 69, 67];
const INSTS = [
  { id: 'piano', name: 'Piano', color: '#ffc94a' },
  { id: 'marimba', name: 'Marimba', color: '#ff9a5a' },
  { id: 'bell', name: 'Bells', color: '#7af0b0' },
  { id: 'chip', name: 'Chip', color: '#5ab8ff' },
  { id: 'pluck', name: 'Pluck', color: '#ff8fc8' },
];
const ROW_COLORS = ['#ff6b8b', '#ff9a5a', '#ffc94a', '#e6f06a', '#7af0b0', '#5ad8ff', '#5ab8ff', '#a08cff'];
const GX = 44;
const GY = 92;
const CW = 19;
const CH = 30;
const HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

const empty = () => ({ grid: Array.from({ length: ROWS }, () => Array(STEPS).fill(0)), inst: 0, bpm: 110 });

export default class MusicBoxGame extends Game {
  constructor(env) {
    super(env, { id: 'musicbox', bg: '#16122a', calm: true });
    const saved = this.load('songs', null);
    this.songs = Array.isArray(saved) && saved.length === 3 ? saved.map((s) => ({ ...empty(), ...s })) : [empty(), empty(), empty()];
    this.slot = this.load('slot', 0);
    this.playing = false;
    this.step = -1;
    this.flash = Array.from({ length: ROWS }, () => Array(STEPS).fill(0));
    this.paint = null;
  }

  get song() { return this.songs[this.slot]; }

  init() {
    this.env.hud.set([['slot', 'Song', this.slot + 1], ['bpm', 'Speed', this.song.bpm], ['notes', 'Notes', this.count()]]);
    this.makeButtons();
  }

  makeButtons() {
    const y1 = 410;
    const y2 = 466;
    const y3 = 530;
    this.playBtn = { x: 20, y: y1, w: 100, h: 46, label: '▶ Play', color: '#7af0b0', ink: '#04261a', on: () => this.toggle() };
    this.instBtn = { x: 128, y: y1, w: 112, h: 46, label: '', size: 14, on: () => this.nextInst() };
    this.surpriseBtn = { x: 248, y: y1, w: 92, h: 46, label: '✨ Surprise', size: 13, on: () => this.surprise() };
    this.slower = { x: 20, y: y2, w: 50, h: 46, label: '−', size: 24, on: () => this.tempo(-10) };
    this.faster = { x: 120, y: y2, w: 50, h: 46, label: '+', size: 24, on: () => this.tempo(10) };
    this.clearBtn = { x: 248, y: y2, w: 92, h: 46, label: 'Clear', on: () => this.clearSong() };
    this.slotBtns = [0, 1, 2].map((i) => ({ x: 20 + i * 110, y: y3, w: 100, h: 46, label: `Song ${i + 1}`, on: () => this.pickSlot(i) }));
    this.buttons = [this.playBtn, this.instBtn, this.surpriseBtn, this.slower, this.faster, this.clearBtn, ...this.slotBtns];
    this.refresh();
  }

  refresh() {
    const inst = INSTS[this.song.inst];
    this.instBtn.label = `♪ ${inst.name}`;
    this.instBtn.color = inst.color;
    this.instBtn.ink = '#16122a';
    this.playBtn.label = this.playing ? '■ Stop' : '▶ Play';
    this.playBtn.color = this.playing ? '#ff8a8a' : '#7af0b0';
    this.slotBtns.forEach((b, i) => {
      b.lit = i === this.slot;
      b.color = i === this.slot ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
      const n = this.count(this.songs[i]);
      b.label = n ? `Song ${i + 1} · ${n}` : `Song ${i + 1}`;
    });
    const { hud } = this.env;
    hud.update('slot', this.slot + 1);
    hud.update('bpm', this.song.bpm);
    hud.update('notes', this.count());
  }

  count(song = this.song) { return song.grid.reduce((a, r) => a + r.reduce((x, y) => x + y, 0), 0); }

  persist() {
    this.save('songs', this.songs);
    this.save('slot', this.slot);
    const n = this.songs.filter((s) => this.count(s) > 0).length;
    const notes = this.songs.reduce((a, s) => a + this.count(s), 0);
    this.saveBest({ songs: n, notes }, () => true);
  }

  intro() {
    this.showIntro({
      kicker: 'Create',
      title: 'Music Box',
      steps: [
        '<b>Tap or drag</b> across the grid to place notes. The bottom two rows are <b>drums</b>.',
        'Press <b>Play</b> to hear your loop. Change the instrument and speed any time.',
        'Your songs save by themselves in three slots. Stuck? Try <b>Surprise</b>.',
      ],
      play: 'Open the music box',
    });
  }

  reset() {
    this.refresh();
  }

  toggle() {
    this.playing = !this.playing;
    if (this.playing) {
      this.step = -1;
      this.nextT = this.t + 0.05;
    }
    this.refresh();
  }

  nextInst() {
    this.song.inst = (this.song.inst + 1) % INSTS.length;
    this.sfx.note(HZ(72), { inst: INSTS[this.song.inst].id, dur: 0.4, vol: 0.14 });
    this.persist();
    this.refresh();
  }

  tempo(d) {
    this.song.bpm = clamp(this.song.bpm + d, 60, 180);
    this.persist();
    this.refresh();
  }

  pickSlot(i) {
    this.slot = i;
    this.persist();
    this.refresh();
  }

  clearSong() {
    if (!this.count()) return;
    this.lastClear = this.song.grid.map((r) => r.slice());
    this.song.grid = Array.from({ length: ROWS }, () => Array(STEPS).fill(0));
    this.persist();
    this.refresh();
    this.env.toast('Cleared. Tap Undo to bring it back');
    this.clearBtn.label = 'Undo';
    this.clearBtn.on = () => this.undoClear();
  }

  undoClear() {
    if (this.lastClear && !this.count()) {
      this.song.grid = this.lastClear;
      this.persist();
    }
    this.lastClear = null;
    this.clearBtn.label = 'Clear';
    this.clearBtn.on = () => this.clearSong();
    this.refresh();
  }

  // a random tune that follows a simple shape, plus a beat
  surprise() {
    const g = Array.from({ length: ROWS }, () => Array(STEPS).fill(0));
    let row = Math.floor(rand(2, 6));
    for (let s = 0; s < STEPS; s++) {
      if (s % 2 === 0 || Math.random() < 0.3) {
        // bounce off the top and bottom so the tune doesn't stick to one edge
        row += pick([-2, -1, -1, 0, 1, 1, 2]);
        if (row < 0) row = -row;
        if (row > NOTE_ROWS - 1) row = 2 * (NOTE_ROWS - 1) - row;
        g[row][s] = 1;
        if (s % 4 === 0 && Math.random() < 0.5) g[clamp(row + 2, 0, NOTE_ROWS - 1)][s] = 1;
      }
    }
    for (let s = 0; s < STEPS; s++) {
      if (s % 4 === 0) g[NOTE_ROWS + 1][s] = 1;
      if (s % 8 === 4) g[NOTE_ROWS][s] = 1;
      if (s % 2 === 1 && Math.random() < 0.3) g[NOTE_ROWS][s] = 1;
    }
    this.song.grid = g;
    this.song.inst = Math.floor(rand(0, INSTS.length));
    this.persist();
    this.refresh();
    if (!this.playing) this.toggle();
    this.sfx.whoosh();
  }

  cellAt(p) {
    const c = Math.floor((p.x - GX) / CW);
    const r = Math.floor((p.y - GY) / CH);
    return c >= 0 && c < STEPS && r >= 0 && r < ROWS ? { r, c } : null;
  }

  down(p) {
    const cell = this.cellAt(p);
    if (!cell) return;
    const on = this.song.grid[cell.r][cell.c] ? 0 : 1;
    this.paint = { on, last: `${cell.r},${cell.c}` };
    this.setCell(cell, on);
  }

  move(p) {
    if (!this.paint) return;
    const cell = this.cellAt(p);
    if (!cell) return;
    const k = `${cell.r},${cell.c}`;
    if (k === this.paint.last) return;
    this.paint.last = k;
    this.setCell(cell, this.paint.on);
  }

  up() {
    if (this.paint) this.persist();
    this.paint = null;
  }

  setCell({ r, c }, on) {
    if (this.song.grid[r][c] === on) return;
    this.song.grid[r][c] = on;
    if (on) this.sound(r, 0);
    this.flash[r][c] = 1;
    if (this.lastClear) this.undoClear();
    this.refresh();
  }

  sound(r, delay) {
    if (r < NOTE_ROWS) this.sfx.note(HZ(SCALE[r]), { inst: INSTS[this.song.inst].id, dur: 0.45, vol: 0.12, delay });
    else if (r === NOTE_ROWS) this.sfx.drum('snare', { vol: 0.8, delay });
    else this.sfx.drum('kick', { vol: 1, delay });
  }

  key(e) {
    if (e.code === 'Space') this.toggle();
  }

  update(dt) {
    for (const row of this.flash) for (let c = 0; c < STEPS; c++) if (row[c] > 0) row[c] = Math.max(0, row[c] - dt * 3);
    if (!this.playing) return;
    const stepLen = 60 / this.song.bpm / 4;
    // schedule a little ahead so the beat stays steady
    while (this.nextT < this.t + 0.08) {
      this.step = (this.step + 1) % STEPS;
      const delay = Math.max(0, this.nextT - this.t);
      for (let r = 0; r < ROWS; r++) {
        if (this.song.grid[r][this.step]) {
          this.sound(r, delay);
          this.flash[r][this.step] = 1;
        }
      }
      if (this.step % 4 === 0 && !this.song.grid[NOTE_ROWS + 1][this.step]) this.sfx.drum('hat', { vol: 0.18, delay });
      this.nextT += stepLen;
    }
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#221a3e', '#16122a', '#100c1e']));
    // the box
    this.panel(10, GY - 14, W - 20, ROWS * CH + 28, 18, '#2a2048', 'rgba(255,255,255,0.08)');
    // a coloured key for each note row, drum names below
    for (let r = 0; r < NOTE_ROWS; r++) this.circle(28, GY + r * CH + CH / 2, 5, ROW_COLORS[r]);
    // beat columns
    for (let c = 0; c < STEPS; c += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(GX + c * CW, GY, CW * 2, ROWS * CH);
    }
    const playCol = this.playing ? (this.step + STEPS) % STEPS : -1;
    if (playCol >= 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(GX + playCol * CW, GY - 6, CW, ROWS * CH + 12);
    }
    // drum separator
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(GX, GY + NOTE_ROWS * CH - 1, STEPS * CW, 2);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < STEPS; c++) {
        const on = this.song.grid[r][c];
        const x = GX + c * CW + 2;
        const y = GY + r * CH + 3;
        const f = this.flash[r][c];
        const drum = r >= NOTE_ROWS;
        if (on) {
          const col = drum ? (r === NOTE_ROWS ? '#e6e6f0' : '#c8b8ff') : ROW_COLORS[r];
          if (f > 0) {
            ctx.globalAlpha = f * 0.5;
            this.circle(x + CW / 2 - 2, y + CH / 2 - 3, 14 + f * 4, col);
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          if (drum) {
            ctx.arc(x + CW / 2 - 2, y + CH / 2 - 3, 7 + f * 2, 0, Math.PI * 2);
          } else {
            roundRectPath(ctx, x, y, CW - 4, CH - 6, 5);
          }
          ctx.fill();
        } else {
          ctx.fillStyle = drum ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.07)';
          ctx.beginPath();
          if (drum) ctx.arc(x + CW / 2 - 2, y + CH / 2 - 3, 4, 0, Math.PI * 2);
          else roundRectPath(ctx, x + 4, y + 6, CW - 12, CH - 18, 3);
          ctx.fill();
        }
      }
    }
    this.text('snare', 28, GY + NOTE_ROWS * CH + CH / 2 - 2, { size: 9, color: 'rgba(255,255,255,0.5)' });
    this.text('kick', 28, GY + (NOTE_ROWS + 1) * CH + CH / 2 - 2, { size: 9, color: 'rgba(255,255,255,0.5)' });
    // tempo readout
    this.panel(76, 466, 38, 46, 12, 'rgba(255,255,255,0.06)');
    this.text(String(this.song.bpm), 95, 482, { size: 14 });
    this.text('bpm', 95, 499, { size: 9, color: 'rgba(255,255,255,0.5)' });
    this.text('Saved automatically', W / 2, 596, { size: 11, color: 'rgba(255,255,255,0.35)' });
  }
}
