// kaleido.js — Kaleido
// Draw with one finger and every line is mirrored around the middle, like looking down a kaleidoscope.
// Choose how many slices, pick colours (or let the rainbow pick for you), change the brush, undo a stroke,
// and keep your favourites in a gallery.
import { Game, TAU, clamp } from './kit.js';

const CX = 180;
const CY = 280;
const R = 165;
const RES = 2;
const SLICES = [4, 6, 8, 12];
const COLORS = ['rainbow', '#ffffff', '#ff4a8a', '#ffb43a', '#ffe94a', '#4ae0a0', '#3ab8ff', '#a07aff'];
const SIZES = [2, 4, 8];
const MAX_GALLERY = 9;

export default class KaleidoGame extends Game {
  constructor(env) {
    super(env, { id: 'kaleido', bg: '#0c0a18', calm: true });
    this.paper = document.createElement('canvas');
    this.paper.width = this.paper.height = R * 2 * RES;
    this.pctx = this.paper.getContext('2d');
    this.strokes = [];
    this.cur = null;
    this.sliceI = 1;
    this.color = 0;
    this.sizeI = 1;
    this.hue = 0;
    this.gallery = this.load('gallery', []);
  }

  init() {
    this.env.hud.set([['slices', 'Slices', SLICES[this.sliceI]], ['strokes', 'Strokes', 0], ['saved', 'Gallery', this.gallery.length]]);
    const y = 534;
    this.sliceBtn = { x: 10, y, w: 78, h: 42, label: '', size: 13, on: () => this.nextSlices() };
    this.sizeBtn = { x: 94, y, w: 78, h: 42, label: '', size: 13, on: () => this.nextSize() };
    this.undoBtn = { x: 178, y, w: 78, h: 42, label: 'Undo', size: 13, on: () => this.undo() };
    this.clearBtn = { x: 262, y, w: 88, h: 42, label: 'Clear', size: 13, on: () => this.clearAll() };
    this.saveBtn = { x: 60, y: 588, w: 116, h: 40, label: '♥ Save', size: 14, color: '#ff4a8a', ink: '#2a0414', on: () => this.saveArt() };
    this.galBtn = { x: 184, y: 588, w: 116, h: 40, label: 'Gallery', size: 14, on: () => this.showGallery() };
    this.buttons = [this.sliceBtn, this.sizeBtn, this.undoBtn, this.clearBtn, this.saveBtn, this.galBtn];
    this.redraw();
    this.refresh();
  }

  refresh() {
    this.sliceBtn.label = `✳ ${SLICES[this.sliceI]}`;
    this.sizeBtn.label = ['Thin', 'Medium', 'Thick'][this.sizeI];
    this.env.hud.update('slices', SLICES[this.sliceI]);
    this.env.hud.update('strokes', this.strokes.length);
    this.env.hud.update('saved', this.gallery.length);
  }

  intro() {
    this.showIntro({
      kicker: 'Create',
      title: 'Kaleido',
      steps: [
        '<b>Draw</b> inside the circle. Every line is mirrored into all the slices.',
        'Change the number of <b>slices</b>, the <b>brush</b> and the <b>colour</b>. Rainbow changes as you draw.',
        '<b>Save</b> your favourites to the gallery.',
      ],
      play: 'Start drawing',
    });
  }

  reset() {
    this.refresh();
  }

  nextSlices() {
    this.sliceI = (this.sliceI + 1) % SLICES.length;
    this.refresh();
  }

  nextSize() {
    this.sizeI = (this.sizeI + 1) % SIZES.length;
    this.refresh();
  }

  undo() {
    if (!this.strokes.length) return;
    this.strokes.pop();
    this.redraw();
    this.refresh();
    this.sfx.back();
  }

  clearAll() {
    if (!this.strokes.length) return;
    this.strokes = [];
    this.redraw();
    this.refresh();
    this.sfx.whoosh();
  }

  redraw() {
    const c = this.pctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#0c0a18';
    c.fillRect(0, 0, this.paper.width, this.paper.height);
    for (const s of this.strokes) this.paintStroke(s, 0);
  }

  // draws a stroke's points from index `from` onward, in every slice and its mirror
  paintStroke(s, from) {
    const c = this.pctx;
    const n = s.slices;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = s.size * RES;
    for (let k = 0; k < n; k++) {
      for (const mirror of [1, -1]) {
        c.setTransform(RES, 0, 0, RES, R * RES, R * RES);
        c.rotate((k / n) * TAU);
        c.scale(1, mirror);
        for (let i = Math.max(1, from); i < s.pts.length; i++) {
          const a = s.pts[i - 1];
          const b = s.pts[i];
          c.strokeStyle = b.c;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        }
        if (s.pts.length === 1 && from === 0) {
          c.fillStyle = s.pts[0].c;
          c.beginPath();
          c.arc(s.pts[0].x, s.pts[0].y, s.size / 2, 0, TAU);
          c.fill();
        }
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  colorNow() {
    const c = COLORS[this.color];
    if (c !== 'rainbow') return c;
    this.hue = (this.hue + 2) % 360;
    return `hsl(${this.hue},95%,62%)`;
  }

  swatchAt(p) {
    const n = COLORS.length;
    const w = 38;
    const x0 = (this.W - n * w) / 2;
    if (p.y < 474 || p.y > 518) return -1;
    const i = Math.floor((p.x - x0) / w);
    return i >= 0 && i < n ? i : -1;
  }

  down(p) {
    const sw = this.swatchAt(p);
    if (sw >= 0) {
      this.color = sw;
      this.sfx.tap(sw);
      return;
    }
    if (Math.hypot(p.x - CX, p.y - CY) > R) return;
    this.cur = { slices: SLICES[this.sliceI], size: SIZES[this.sizeI], pts: [{ x: p.x - CX, y: p.y - CY, c: this.colorNow() }] };
    this.strokes.push(this.cur);
    this.paintStroke(this.cur, 0);
  }

  move(p) {
    const s = this.cur;
    if (!s) return;
    const last = s.pts[s.pts.length - 1];
    const x = clamp(p.x - CX, -R, R);
    const y = clamp(p.y - CY, -R, R);
    if (Math.hypot(x - last.x, y - last.y) < 2) return;
    s.pts.push({ x, y, c: this.colorNow() });
    this.paintStroke(s, s.pts.length - 1);
  }

  up() {
    if (this.cur) {
      this.refresh();
      this.sfx.tap(2);
    }
    this.cur = null;
  }

  snapshot() {
    const s = 150;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const x = c.getContext('2d');
    x.fillStyle = '#0c0a18';
    x.fillRect(0, 0, s, s);
    x.save();
    x.beginPath();
    x.arc(s / 2, s / 2, s / 2 - 2, 0, TAU);
    x.clip();
    x.drawImage(this.paper, 0, 0, s, s);
    x.restore();
    return c.toDataURL('image/jpeg', 0.75);
  }

  saveArt() {
    if (!this.strokes.length) {
      this.env.toast('Draw something first');
      return;
    }
    this.gallery.unshift(this.snapshot());
    if (this.gallery.length > MAX_GALLERY) this.gallery.length = MAX_GALLERY;
    try {
      this.save('gallery', this.gallery);
    } catch {
      this.gallery.pop();
    }
    this.saveBest({ saved: this.gallery.length }, () => true);
    this.refresh();
    this.sfx.cheer();
    this.env.toast('Saved to your gallery');
  }

  showGallery() {
    if (!this.gallery.length) {
      this.env.toast('Your gallery is empty. Save a picture first');
      return;
    }
    this.env.overlay.show({
      kicker: 'Kaleido',
      title: 'Your gallery',
      text: `${this.gallery.length} of ${MAX_GALLERY} spots used. The oldest is replaced when it’s full.`,
      html: `<div class="gal round">${this.gallery.map((src) => `<img src="${src}" alt="">`).join('')}</div>`,
      buttons: [{ label: 'Back to drawing', primary: true, action: () => {} }],
    });
  }

  update() {}

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#1a1430', '#0c0a18', '#08060f']));
    // the eyepiece
    this.circle(CX, CY, R + 14, '#2a2440', 'rgba(255,255,255,0.12)', 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.clip();
    ctx.drawImage(this.paper, CX - R, CY - R, R * 2, R * 2);
    // faint slice guides
    const n = SLICES[this.sliceI];
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let k = 0; k < n * 2; k++) {
      const a = (k / (n * 2)) * TAU;
      ctx.beginPath();
      ctx.moveTo(CX, CY);
      ctx.lineTo(CX + Math.cos(a) * R, CY + Math.sin(a) * R);
      ctx.stroke();
    }
    ctx.restore();
    if (!this.strokes.length && this.state === 'play') this.text('Draw anywhere in the circle', W / 2, CY, { size: 15, color: 'rgba(255,255,255,0.45)' });
    // colours
    const w = 38;
    const x0 = (W - COLORS.length * w) / 2;
    COLORS.forEach((c, i) => {
      const x = x0 + i * w + w / 2;
      const sel = i === this.color;
      if (c === 'rainbow') {
        const g = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
        ['#ff4a8a', '#ffe94a', '#4ae0a0', '#3ab8ff', '#a07aff'].forEach((cc, k) => g.addColorStop(k / 4, cc));
        this.circle(x, 496, sel ? 15 : 12, g);
      } else this.circle(x, 496, sel ? 15 : 12, c);
      if (sel) this.circle(x, 496, 18, null, '#ffffff', 2.5);
    });
  }
}
