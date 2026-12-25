// spin.js — Spin Art
// A card spins on a turntable. Hold your finger over it to drip paint, and watch the drops fling outward into
// curly streaks. Change colours, change the spin, and save the ones you like to your gallery.
import { Game, TAU, clamp, rand } from './kit.js';

const CX = 180;
const CY = 290;
const R = 150;
const RES = 2; // paper pixels per world unit
const SPINS = [{ name: 'Slow', v: 2.2 }, { name: 'Fast', v: 5 }, { name: 'Wild', v: 9 }];
const COLORS = ['#ff4a6a', '#ff9a3a', '#ffd34a', '#5ad06a', '#3ab8ff', '#7a5aff', '#ff6ad0', '#1a1a2a', 'rainbow'];
const MAX_GALLERY = 9;

export default class SpinGame extends Game {
  constructor(env) {
    super(env, { id: 'spin', bg: '#1a1424', calm: true });
    this.paper = document.createElement('canvas');
    this.paper.width = this.paper.height = R * 2 * RES;
    this.pctx = this.paper.getContext('2d');
    this.rot = 0;
    this.spinI = 1;
    this.color = 0;
    this.drops = [];
    this.hue = 0;
    this.gallery = this.load('gallery', []);
    this.clearPaper();
  }

  init() {
    this.env.hud.set([['spin', 'Spin', SPINS[this.spinI].name], ['drops', 'Drops', 0], ['saved', 'Gallery', this.gallery.length]]);
    const y = 540;
    this.spinBtn = { x: 14, y, w: 104, h: 44, label: '', size: 14, on: () => this.nextSpin() };
    this.newBtn = { x: 128, y, w: 104, h: 44, label: 'New card', size: 14, on: () => this.newCard() };
    this.saveBtn = { x: 242, y, w: 104, h: 44, label: '♥ Save', size: 14, color: '#ff6ad0', ink: '#2a0a20', on: () => this.saveArt() };
    this.galBtn = { x: 120, y: 592, w: 120, h: 36, label: 'Gallery', size: 13, on: () => this.showGallery() };
    this.buttons = [this.spinBtn, this.newBtn, this.saveBtn, this.galBtn];
    this.refresh();
  }

  refresh() {
    this.spinBtn.label = `↻ ${SPINS[this.spinI].name}`;
    this.env.hud.update('spin', SPINS[this.spinI].name);
    this.env.hud.update('saved', this.gallery.length);
  }

  intro() {
    this.showIntro({
      kicker: 'Create',
      title: 'Spin Art',
      steps: [
        '<b>Hold your finger</b> over the spinning card to drip paint. Move it around for swirls.',
        'Tap a <b>colour</b> below, or the rainbow. Change the <b>spin</b> for wilder streaks.',
        'Tap <b>Save</b> to keep a picture in your gallery.',
      ],
      play: 'Start spinning',
    });
  }

  reset() {
    this.refresh();
  }

  clearPaper() {
    const c = this.pctx;
    c.fillStyle = '#fbf7ef';
    c.fillRect(0, 0, this.paper.width, this.paper.height);
    this.count = 0;
  }

  nextSpin() {
    this.spinI = (this.spinI + 1) % SPINS.length;
    this.refresh();
  }

  newCard() {
    this.clearPaper();
    this.drops = [];
    this.sfx.whoosh();
    this.env.hud.update('drops', 0);
  }

  // a round picture, small enough to keep a few in storage
  snapshot() {
    const s = 150;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const x = c.getContext('2d');
    x.fillStyle = '#1a1424';
    x.fillRect(0, 0, s, s);
    x.save();
    x.beginPath();
    x.arc(s / 2, s / 2, s / 2 - 2, 0, TAU);
    x.clip();
    x.translate(s / 2, s / 2);
    x.rotate(this.rot);
    x.drawImage(this.paper, -s / 2, -s / 2, s, s);
    x.restore();
    return c.toDataURL('image/jpeg', 0.72);
  }

  saveArt() {
    if (this.count < 20) {
      this.env.toast('Add a bit more paint first');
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
    this.fx.burst(CX, CY, { count: 30, colors: ['#ff6ad0', '#ffd34a', '#5ab8ff'], speed: 260, life: 0.8, size: 4 });
  }

  showGallery() {
    if (!this.gallery.length) {
      this.env.toast('Your gallery is empty. Save a picture first');
      return;
    }
    const html = `<div class="gal round">${this.gallery.map((src) => `<img src="${src}" alt="">`).join('')}</div>`;
    this.env.overlay.show({
      kicker: 'Spin Art',
      title: 'Your gallery',
      text: `${this.gallery.length} of ${MAX_GALLERY} spots used. The oldest is replaced when it’s full.`,
      html,
      buttons: [{ label: 'Back to spinning', primary: true, action: () => {} }],
    });
  }

  swatchAt(p) {
    const n = COLORS.length;
    const w = 34;
    const x0 = (this.W - n * w) / 2;
    if (p.y < 480 || p.y > 524) return -1;
    const i = Math.floor((p.x - x0) / w);
    return i >= 0 && i < n ? i : -1;
  }

  down(p) {
    const sw = this.swatchAt(p);
    if (sw >= 0) {
      this.color = sw;
      this.sfx.tap(sw);
      this.drag = null;
      return;
    }
    this.dripT = 0;
  }

  colorNow() {
    const c = COLORS[this.color];
    if (c !== 'rainbow') return c;
    this.hue = (this.hue + 3) % 360;
    return `hsl(${this.hue},90%,58%)`;
  }

  update(dt) {
    const spin = SPINS[this.spinI].v;
    this.rot += spin * dt;
    const d = this.drag;
    if (d && Math.hypot(d.x - CX, d.y - CY) < R + 10) {
      this.dripT -= dt;
      if (this.dripT <= 0) {
        this.dripT = 0.025;
        const dx = d.x - CX + rand(-3, 3);
        const dy = d.y - CY + rand(-3, 3);
        const r = Math.min(R - 2, Math.hypot(dx, dy));
        const a = Math.atan2(dy, dx) - this.rot;
        this.drops.push({ r, a, vr: 0, size: rand(3.5, 6), ink: rand(0.9, 1.4), color: this.colorNow() });
        this.count++;
        if (this.count % 6 === 0) this.env.hud.update('drops', this.count);
        if (this.count % 3 === 0) this.sfx.bubble(rand(0.2, 0.8));
      }
    }
    const c = this.pctx;
    for (const p of this.drops) {
      // spin flings the paint outward; it trails behind the turning card
      p.vr += (spin * spin * (p.r + 8) * 0.12 - p.vr * 0.8) * dt;
      const steps = Math.max(1, Math.ceil((p.vr * dt) / 1.5));
      for (let k = 0; k < steps; k++) {
        p.r += (p.vr * dt) / steps;
        p.a -= ((p.vr * dt) / steps) * 0.0035 * spin;
        p.ink -= (p.vr * dt) / steps / 260 + 0.0006;
        if (p.r > R || p.ink <= 0) break;
        const sz = Math.max(0.6, p.size * clamp(p.ink, 0.15, 1));
        c.fillStyle = p.color;
        c.beginPath();
        c.arc((R + Math.cos(p.a) * p.r) * RES, (R + Math.sin(p.a) * p.r) * RES, sz * RES, 0, TAU);
        c.fill();
      }
      p.ink -= dt * 0.25;
    }
    this.drops = this.drops.filter((p) => p.r <= R && p.ink > 0);
  }

  draw(ctx) {
    const { W, H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#2a1e3a', '#1a1424', '#120e1a']));
    // turntable
    this.circle(CX, CY + 10, R + 22, 'rgba(0,0,0,0.35)');
    this.circle(CX, CY, R + 18, '#3a3a4a', '#5a5a6a', 3);
    for (let k = 0; k < 24; k++) {
      const a = this.rot + (k / 24) * TAU;
      this.circle(CX + Math.cos(a) * (R + 10), CY + Math.sin(a) * (R + 10), 2, 'rgba(255,255,255,0.25)');
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.clip();
    ctx.translate(CX, CY);
    ctx.rotate(this.rot);
    ctx.drawImage(this.paper, -R, -R, R * 2, R * 2);
    ctx.restore();
    // a soft shine that stays still while the card turns
    const g = ctx.createLinearGradient(CX - R, CY - R, CX + R, CY + R);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    this.circle(CX, CY, R, g);
    this.circle(CX, CY, 7, '#c8c8d8', '#5a5a6a', 2);
    // the dripping nozzle
    const d = this.drag;
    if (d && Math.hypot(d.x - CX, d.y - CY) < R + 10) {
      const col = COLORS[this.color] === 'rainbow' ? `hsl(${this.hue},90%,58%)` : COLORS[this.color];
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(d.x - 9, d.y - 46);
      ctx.lineTo(d.x + 9, d.y - 46);
      ctx.lineTo(d.x + 3, d.y - 18);
      ctx.lineTo(d.x - 3, d.y - 18);
      ctx.fill();
      this.circle(d.x, d.y - 52, 12, col, '#ffffff', 2);
      this.circle(d.x, d.y - 10 + ((this.t * 60) % 10), 3, col);
    }
    // colour swatches
    const n = COLORS.length;
    const w = 34;
    const x0 = (W - n * w) / 2;
    COLORS.forEach((c, i) => {
      const x = x0 + i * w + w / 2;
      const sel = i === this.color;
      if (c === 'rainbow') {
        const rg = ctx.createConicGradient ? ctx.createConicGradient(0, x, 502) : null;
        if (rg) {
          ['#ff4a6a', '#ffd34a', '#5ad06a', '#3ab8ff', '#7a5aff', '#ff4a6a'].forEach((cc, k) => rg.addColorStop(k / 5, cc));
          this.circle(x, 502, sel ? 15 : 12, rg);
        } else this.circle(x, 502, sel ? 15 : 12, '#ff9a3a');
      } else this.circle(x, 502, sel ? 15 : 12, c, c === '#1a1a2a' ? 'rgba(255,255,255,0.4)' : null, 1.5);
      if (sel) this.circle(x, 502, 18, null, '#ffffff', 2.5);
    });
    if (!this.count && this.state === 'play') this.text('Hold a finger on the card', W / 2, 90, { size: 15, color: 'rgba(255,255,255,0.6)' });
  }
}
