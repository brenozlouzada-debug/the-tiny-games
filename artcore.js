// artcore.js — the arcade's own little pictures, drawn in code, used everywhere instead of emoji.
// Every picture is a function that draws into a 100 × 100 box. def() registers one under a name and the emoji it
// replaces; art.js then swaps those emoji for the drawings wherever a game writes them, on a canvas or on the page.

export const ICONS = new Map(); // name → draw(c)
export const MONO = new Set(); // pictures drawn in the colour of the text around them (hearts, arrows)
export const EMO = new Map(); // emoji (without U+FE0F) → name

const strip = (s) => s.replace(/️/g, '');

// def('apple', '🍎', (c) => { ... }), or several emoji at once: def('dog', ['🐶', '🐕'], fn)
export function def(name, keys, fn, mono = false) {
  if (ICONS.has(name)) console.warn(`art: two drawings are both called "${name}"`);
  ICONS.set(name, fn);
  if (mono) MONO.add(name);
  for (const k of [].concat(keys || [])) EMO.set(strip(k), name);
}

/* ---------- colours ---------- */

const hexRGB = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// lighter (k > 0) or darker (k < 0)
export function sh(hex, k) {
  if (typeof hex !== 'string' || hex[0] !== '#') return hex;
  const [r, g, b] = hexRGB(hex);
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function alpha(hex, a) {
  const [r, g, b] = hexRGB(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/* ---------- paths ---------- */

const paths = new Map();
function path2d(d) {
  let p = paths.get(d);
  if (!p) {
    p = { p: new Path2D(d), box: bbox(d) };
    paths.set(d, p);
  }
  return p;
}
// a rough box around an SVG path (absolute M L C Q S T H V A Z only, which is all these drawings use)
function bbox(d) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  let cmd = 'M';
  const nums = [];
  const add = (x, y) => {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  };
  let lx = 0, ly = 0;
  const flush = () => {
    if (cmd === 'A') {
      for (let i = 0; i + 6 < nums.length; i += 7) {
        lx = nums[i + 5];
        ly = nums[i + 6];
        add(lx, ly);
      }
    } else if (cmd === 'H') for (const v of nums) { lx = v; add(lx, ly); }
    else if (cmd === 'V') for (const v of nums) { ly = v; add(lx, ly); }
    else for (let i = 0; i + 1 < nums.length; i += 2) { lx = nums[i]; ly = nums[i + 1]; add(lx, ly); }
    nums.length = 0;
  };
  for (const t of tok) {
    if (/[a-zA-Z]/.test(t)) {
      flush();
      cmd = t;
    } else nums.push(parseFloat(t));
  }
  flush();
  if (x0 > x1) return [0, 0, 100, 100];
  return [x0, y0, x1, y1];
}

/* ---------- drawing helpers (all in the 100 × 100 box) ---------- */
// o: { ol: outline colour or false, lw: outline width, flat: no shading, g: 'r' for a round light,
//      hi: how much lighter the lit side is, lo: how much darker the shaded side is, rot (ellipses) }

const LW = 3.2;

function paint(c, p, col, box, o = {}) {
  if (col) {
    if (o.flat || typeof col !== 'string' || col[0] !== '#') c.fillStyle = col;
    else {
      const [x0, y0, x1, y1] = box;
      let g;
      if (o.g === 'r') {
        const r = Math.max(x1 - x0, y1 - y0) * 0.75;
        g = c.createRadialGradient(x0 + (x1 - x0) * 0.35, y0 + (y1 - y0) * 0.3, r * 0.05, x0 + (x1 - x0) * 0.5, y0 + (y1 - y0) * 0.5, r);
      } else g = c.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, sh(col, o.hi ?? 0.22));
      g.addColorStop(1, sh(col, -(o.lo ?? 0.14)));
      c.fillStyle = g;
    }
    c.fill(p);
  }
  if (o.ol !== false) {
    c.strokeStyle = o.ol || (typeof col === 'string' && col[0] === '#' ? sh(col, -0.55) : 'rgba(0,0,0,0.45)');
    c.lineWidth = o.lw ?? LW;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke(p);
  }
}

export function shape(c, d, col, o) {
  const { p, box } = path2d(d);
  paint(c, p, col, box, o);
}
export function circle(c, x, y, r, col, o) {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  paint(c, p, col, [x - r, y - r, x + r, y + r], o);
}
export function ellipse(c, x, y, rx, ry, col, o = {}) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, o.rot || 0, 0, Math.PI * 2);
  const r = Math.max(rx, ry);
  paint(c, p, col, o.rot ? [x - r, y - r, x + r, y + r] : [x - rx, y - ry, x + rx, y + ry], o);
}
export function rrect(c, x, y, w, h, r, col, o) {
  const p = new Path2D();
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  paint(c, p, col, [x, y, x + w, y + h], o);
}
export function poly(c, pts, col, o) {
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') + 'Z';
  shape(c, d, col, o);
}
// a stroke only (a line, a curl, a whisker)
export function line(c, d, col, lw = LW, o = {}) {
  const { p } = path2d(d);
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.lineCap = o.cap || 'round';
  c.lineJoin = 'round';
  c.stroke(p);
}
// a flat dot with no outline
export function dot(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
export function oval(c, x, y, rx, ry, col, rot = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}
// a shiny glint
export function shine(c, x, y, rx, ry, rot = -0.5, a = 0.55) {
  oval(c, x, y, rx, ry, `rgba(255,255,255,${a})`, rot);
}
// a cute eye: dark, with a white glint
export function eye(c, x, y, r = 4.5, col = '#1c1420') {
  dot(c, x, y, r, col);
  dot(c, x - r * 0.3, y - r * 0.35, r * 0.38, '#ffffff');
}
export function blush(c, x, y, r = 5, col = 'rgba(255,110,130,0.45)') {
  oval(c, x, y, r, r * 0.62, col);
}
// a smile or a frown: from (x0, y) to (x1, y), bending by k (positive: a smile)
export function mouth(c, x0, x1, y, k = 6, col = '#3a1a1a', lw = 2.6) {
  line(c, `M${x0} ${y}Q${(x0 + x1) / 2} ${y + k} ${x1} ${y}`, col, lw);
}
// draw something moved, turned and resized: at(c, x, y, scale, angle, () => { ... })
export function at(c, x, y, s, rot, fn) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  if (s !== 1) c.scale(s, s);
  fn();
  c.restore();
}
// the same drawing, flipped left to right around x = 50
export function flipX(c, fn) {
  c.save();
  c.translate(100, 0);
  c.scale(-1, 1);
  fn();
  c.restore();
}
// clip to a shape and draw inside it
export function clip(c, d, fn) {
  c.save();
  c.clip(path2d(d).p);
  fn();
  c.restore();
}
export function clipCircle(c, x, y, r, fn) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  fn();
  c.restore();
}
export function star(c, x, y, r, col, o, n = 5, inner = 0.45, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 ? r * inner : r;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  poly(c, pts, col, o);
}
export function heart(c, x, y, s, col, o) {
  // a heart about 2s wide, its middle at (x, y)
  const d = `M${x} ${y + s * 0.85}C${x - s * 1.25} ${y - s * 0.05} ${x - s * 0.95} ${y - s * 1.05} ${x} ${y - s * 0.45}C${x + s * 0.95} ${y - s * 1.05} ${x + s * 1.25} ${y - s * 0.05} ${x} ${y + s * 0.85}Z`;
  shape(c, d, col, o);
}

/* ---------- turning a drawing into pixels ---------- */

const cache = new Map();
const PAD = 6; // a little room round the box for outlines

// a canvas with the picture at px × px pixels (tint: the colour for one-colour pictures)
export function iconCanvas(name, px, tint) {
  px = Math.max(8, Math.min(512, Math.ceil(px / 4) * 4));
  const mono = MONO.has(name);
  const key = `${name}|${px}|${mono ? tint : ''}`;
  let cv = cache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const c = cv.getContext('2d');
  const k = px / (100 + PAD * 2);
  c.scale(k, k);
  c.translate(PAD, PAD);
  const fn = ICONS.get(name);
  try {
    if (fn) fn(c);
  } catch (e) {
    console.error('art', name, e);
  }
  if (mono) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = tint || '#ffffff';
    c.fillRect(0, 0, px, px);
  }
  if (cache.size > 1500) cache.clear();
  cache.set(key, cv);
  return cv;
}

// draw a picture on a canvas, centred on (x, y), size × size
export function drawIcon(ctx, name, x, y, size, tint) {
  const m = ctx.getTransform();
  const px = size * Math.hypot(m.a, m.b) * ((100 + PAD * 2) / 100);
  const cv = iconCanvas(name, px, tint);
  const s = size * ((100 + PAD * 2) / 100);
  ctx.drawImage(cv, x - s / 2, y - s / 2, s, s);
}

const urls = new Map();
// a picture as an image address, for the page (tinted pictures come out white, for a CSS mask)
export function iconURL(name) {
  let u = urls.get(name);
  if (!u) {
    u = iconCanvas(name, 128, '#ffffff').toDataURL('image/png');
    urls.set(name, u);
  }
  return u;
}
