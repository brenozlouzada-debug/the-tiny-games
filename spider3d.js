// spider3d.js — the 3D parts of Spider Desk: small math helpers, a mesh builder, the shapes the room and the spiders
// are made from, the pictures (wood, floor boards, rug, the garden outside) drawn in code, and the shaders.
// Every size is in centimetres. Each spider is built at its real size from its settings in spiderdata.js.
import { seeded } from './kit.js';

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const STRIDE = 15; // floats per vertex: position 3, normal 3, colour + gloss 4, uv 2, detail uv 2, bone 1
// A spider's bones: each vertex follows one of them. 0 the body, 1-8 the legs, 9-10 the feelers, 11 the abdomen,
// 12 the peacock spider's fan, 13 the jaws.
export const NB = 14;
export const BLEG = (k, s) => 1 + k * 2 + (s > 0 ? 1 : 0);
export const BPALP = (s) => (s > 0 ? 10 : 9);
export const BABD = 11, BFAN = 12, BJAW = 13;
export const RX = 410, RZ = 300, RH = 270; // the room: 8.2 m wide, 6 m deep, 2.7 m high
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const spow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
export function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ---------- matrices (column-major, like WebGL) ---------- */
export const M4 = () => new Float64Array(16);
export function mIdent(o) {
  o.fill(0);
  o[0] = o[5] = o[10] = o[15] = 1;
  return o;
}
// o = a·b (o must not be a or b)
export function mMul(a, b, o) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return o;
}
// sy moves the middle of the picture up the screen (in -1..1 screen units), so it sits above the info card
export function mPersp(o, fovy, asp, n, f, sy = 0, sx = 0) {
  const t = 1 / Math.tan(fovy / 2);
  o.fill(0);
  o[0] = t / asp;
  o[5] = t;
  o[8] = sx;
  o[9] = -sy;
  o[10] = (f + n) / (n - f);
  o[11] = -1;
  o[14] = (2 * f * n) / (n - f);
  return o;
}
export function mOrtho(o, l, r, b, t, n, f) {
  o.fill(0);
  o[0] = 2 / (r - l);
  o[5] = 2 / (t - b);
  o[10] = -2 / (f - n);
  o[12] = -(r + l) / (r - l);
  o[13] = -(t + b) / (t - b);
  o[14] = -(f + n) / (f - n);
  o[15] = 1;
  return o;
}
export function mLook(o, e, a, up) {
  let zx = e[0] - a[0], zy = e[1] - a[1], zz = e[2] - a[2];
  let l = Math.hypot(zx, zy, zz) || 1;
  zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1;
  xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
  o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
  o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
  o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
  o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
  o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
  o[15] = 1;
  return o;
}
// stand something at x, y, z, turned by yaw round the up axis (yaw 0 faces +x)
export function mPose(o, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  o.fill(0);
  o[0] = c; o[2] = -s; o[5] = 1; o[8] = s; o[10] = c;
  o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
  return o;
}
// turn by ang round the axis ax through the point p
export function mAxisAt(o, ax, ang, p) {
  const [x, y, z] = ax, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
  o.fill(0);
  o[0] = t * x * x + c; o[1] = t * x * y + s * z; o[2] = t * x * z - s * y;
  o[4] = t * x * y - s * z; o[5] = t * y * y + c; o[6] = t * y * z + s * x;
  o[8] = t * x * z + s * y; o[9] = t * y * z - s * x; o[10] = t * z * z + c;
  o[12] = p[0] - (o[0] * p[0] + o[4] * p[1] + o[8] * p[2]);
  o[13] = p[1] - (o[1] * p[0] + o[5] * p[1] + o[9] * p[2]);
  o[14] = p[2] - (o[2] * p[0] + o[6] * p[1] + o[10] * p[2]);
  o[15] = 1;
  return o;
}
export function xf4(m, p) {
  const x = p[0], y = p[1], z = p[2];
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
    m[3] * x + m[7] * y + m[11] * z + m[15],
  ];
}

/* ---------- colours ---------- */
// colours are kept in linear light (what the lighting works in); the 4th number is how glossy the surface is (0..1)
const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const C = (hex, g = 0.08) => {
  const n = parseInt(hex.slice(1), 16);
  return [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255), g];
};
export const cmix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
export const cmul = (a, k) => [a[0] * k, a[1] * k, a[2] * k, a[3]];
export const cgl = (a, g) => [a[0], a[1], a[2], g];

/* ---------- noise ---------- */
export function hash(x, y, z) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const h = (a, b, c) => hash(ix + a, iy + b, iz + c);
  const x00 = lerp(h(0, 0, 0), h(1, 0, 0), fx), x10 = lerp(h(0, 1, 0), h(1, 1, 0), fx);
  const x01 = lerp(h(0, 0, 1), h(1, 0, 1), fx), x11 = lerp(h(0, 1, 1), h(1, 1, 1), fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}
// value noise that repeats every px cells across and py cells down
function tnoise(x, y, px, py, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const wx = (v) => ((v % px) + px) % px, wy = (v) => ((v % py) + py) % py;
  const a = hash(wx(ix), wy(iy), seed), b = hash(wx(ix + 1), wy(iy), seed);
  const c = hash(wx(ix), wy(iy + 1), seed), d = hash(wx(ix + 1), wy(iy + 1), seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
// a 256 × 256 table of soft noise that tiles; ns() reads it smoothly and wraps round
let NT = null;
export function noiseTable() {
  if (NT) return NT;
  NT = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      let s = 0, a = 0.5, n = 0, f = 8;
      for (let o = 0; o < 5; o++) {
        s += a * tnoise((x / 256) * f, (y / 256) * f, f, f, 11 + o);
        n += a;
        a *= 0.5;
        f *= 2;
      }
      NT[y * 256 + x] = s / n;
    }
  }
  let lo = 1, hi = 0;
  for (const v of NT) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < NT.length; i++) NT[i] = (NT[i] - lo) / (hi - lo);
  return NT;
}
export function ns(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const x0 = ix & 255, y0 = iy & 255, x1 = (x0 + 1) & 255, y1 = (y0 + 1) & 255;
  const a = NT[y0 * 256 + x0], b = NT[y0 * 256 + x1], c = NT[y1 * 256 + x0], d = NT[y1 * 256 + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/* ---------- the mesh builder ---------- */
export class Geo {
  constructor(lines = false) {
    this.lines = lines;
    this.cap = 1024;
    this.f = new Float32Array(this.cap * STRIDE);
    this.n = 0;
    this.icap = 2048;
    this.ix = new Uint32Array(this.icap);
    this.ni = 0;
    this.bone = 0; // the bone every new vertex follows
    // which way the hairs lie on the next vertices, for the fur drawn in the shader: null (no fur), 'back' (lying
    // back toward the rear, on the body) or a direction [x, y, z] (along a leg, toward its tip)
    this.fur = null;
  }
  v(x, y, z, nx, ny, nz, c, u = 0, w = 0, u2 = u, w2 = w) {
    if (this.fur && u === 0 && w === 0 && w2 === 0) {
      // (the second uv's y is -1 for hairs lying back, or -2 with the direction folded into the uv)
      if (this.fur === 'back') w2 = -1;
      else {
        const d = this.fur, l = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) || 1;
        let ox = d[0] / l, oy = d[2] / l;
        if (d[1] < 0) [ox, oy] = [(1 - Math.abs(oy)) * Math.sign(ox || 1), (1 - Math.abs(ox)) * Math.sign(oy || 1)];
        u = ox; w = oy; w2 = -2;
      }
    }
    if (this.n === this.cap) {
      this.cap *= 2;
      const f = new Float32Array(this.cap * STRIDE);
      f.set(this.f);
      this.f = f;
    }
    const o = this.n * STRIDE, f = this.f;
    f[o] = x; f[o + 1] = y; f[o + 2] = z;
    f[o + 3] = nx; f[o + 4] = ny; f[o + 5] = nz;
    f[o + 6] = c[0]; f[o + 7] = c[1]; f[o + 8] = c[2]; f[o + 9] = c[3] === undefined ? 0.08 : c[3];
    f[o + 10] = u; f[o + 11] = w; f[o + 12] = u2; f[o + 13] = w2; f[o + 14] = this.bone;
    return this.n++;
  }
  room(k) {
    if (this.ni + k <= this.icap) return;
    while (this.ni + k > this.icap) this.icap *= 2;
    const a = new Uint32Array(this.icap);
    a.set(this.ix);
    this.ix = a;
  }
  line(a, b) {
    this.room(2);
    this.ix[this.ni++] = a;
    this.ix[this.ni++] = b;
  }
  // a triangle, turned so its front faces the way its vertex normals point
  tri(a, b, c) {
    this.room(3);
    const f = this.f, A = a * STRIDE, B = b * STRIDE, Q = c * STRIDE;
    const e1x = f[B] - f[A], e1y = f[B + 1] - f[A + 1], e1z = f[B + 2] - f[A + 2];
    const e2x = f[Q] - f[A], e2y = f[Q + 1] - f[A + 1], e2z = f[Q + 2] - f[A + 2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const sx = f[A + 3] + f[B + 3] + f[Q + 3], sy = f[A + 4] + f[B + 4] + f[Q + 4], sz = f[A + 5] + f[B + 5] + f[Q + 5];
    const ix = this.ix;
    if (nx * sx + ny * sy + nz * sz < 0) {
      ix[this.ni++] = a; ix[this.ni++] = c; ix[this.ni++] = b;
    } else {
      ix[this.ni++] = a; ix[this.ni++] = b; ix[this.ni++] = c;
    }
  }
  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
}

/* ---------- shapes ---------- */
// a flat four-cornered face; uv (and the detail uv, uv2) per corner, in cm
export function face(g, p, n, c, uv, uv2 = uv) {
  const i = p.map((q, k) => g.v(q[0], q[1], q[2], n[0], n[1], n[2], c, uv[k][0], uv[k][1], uv2[k][0], uv2[k][1]));
  g.quad(i[0], i[1], i[2], i[3]);
}
export function box(g, x0, y0, z0, x1, y1, z1, c, skip = '') {
  if (!skip.includes('t')) face(g, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], c, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  if (!skip.includes('b')) face(g, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], c, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  if (!skip.includes('f')) face(g, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  if (!skip.includes('k')) face(g, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  if (!skip.includes('r')) face(g, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], c, [[z0, y0], [z0, y1], [z1, y1], [z1, y0]]);
  if (!skip.includes('l')) face(g, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], c, [[z0, y0], [z0, y1], [z1, y1], [z1, y0]]);
}
function faceNormals(P, T) {
  const N = new Float64Array(P.length * 3);
  for (let t = 0; t < T.length; t += 3) {
    const a = P[T[t]], b = P[T[t + 1]], c = P[T[t + 2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let q = 0; q < 3; q++) {
      const k = T[t + q] * 3;
      N[k] += nx; N[k + 1] += ny; N[k + 2] += nz;
    }
  }
  for (let k = 0; k < P.length; k++) {
    const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1;
    N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l;
  }
  return N;
}
// a closed rounded shape: shape(x, y, z) turns a point on a unit ball (x is the long axis) into a place;
// color(x, y, z, place) gives each point its colour
export function blob(g, nT, nP, shape, color) {
  const P = [], Dd = [];
  const add = (x, y, z) => {
    P.push(shape(x, y, z));
    Dd.push([x, y, z]);
  };
  add(1, 0, 0);
  for (let i = 1; i < nT; i++) {
    const th = (Math.PI * i) / nT, s = Math.sin(th), cx = Math.cos(th);
    for (let j = 0; j < nP; j++) {
      const ph = (TAU * j) / nP;
      add(cx, s * Math.cos(ph), s * Math.sin(ph));
    }
  }
  add(-1, 0, 0);
  const last = P.length - 1;
  const id = (i, j) => 1 + (i - 1) * nP + (((j % nP) + nP) % nP);
  const T = [];
  for (let j = 0; j < nP; j++) T.push(0, id(1, j + 1), id(1, j));
  for (let i = 1; i < nT - 1; i++) {
    for (let j = 0; j < nP; j++) {
      const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j + 1), d = id(i + 1, j);
      T.push(a, b, c, a, c, d);
    }
  }
  for (let j = 0; j < nP; j++) T.push(last, id(nT - 1, j), id(nT - 1, j + 1));
  const N = faceNormals(P, T);
  let mx = 0, my = 0, mz = 0;
  for (const p of P) { mx += p[0]; my += p[1]; mz += p[2]; }
  mx /= P.length; my /= P.length; mz /= P.length;
  let s = 0;
  for (let k = 0; k < P.length; k++) s += N[k * 3] * (P[k][0] - mx) + N[k * 3 + 1] * (P[k][1] - my) + N[k * 3 + 2] * (P[k][2] - mz);
  const f = s < 0 ? -1 : 1;
  const base = g.n;
  for (let k = 0; k < P.length; k++) {
    const p = P[k], d = Dd[k];
    g.v(p[0], p[1], p[2], N[k * 3] * f, N[k * 3 + 1] * f, N[k * 3 + 2] * f, color(d[0], d[1], d[2], p));
  }
  for (let t = 0; t < T.length; t += 3) g.tri(base + T[t], base + T[t + 1], base + T[t + 2]);
}
export function ball(g, c, r, col, n = 6) {
  blob(g, n, n * 2, (x, y, z) => [c[0] + x * r, c[1] + y * r, c[2] + z * r], () => col);
}
// a rounded box: the smaller p is, the squarer
export function rbox(g, cx, cy, cz, hx, hy, hz, c, p = 0.3, n = 10) {
  blob(g, n, n * 2, (x, y, z) => [cx + spow(x, p) * hx, cy + spow(y, p) * hy, cz + spow(z, p) * hz], typeof c === 'function' ? c : () => c);
}
// a bendy sheet: pos(u, v) for u, v in 0..1
export function grid(g, nu, nv, pos, color) {
  const P = [], UV = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      P.push(pos(i / nu, j / nv));
      UV.push([i / nu, j / nv]);
    }
  }
  const id = (i, j) => j * (nu + 1) + i, T = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) T.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
  const N = faceNormals(P, T), base = g.n;
  for (let k = 0; k < P.length; k++) g.v(P[k][0], P[k][1], P[k][2], N[k * 3], N[k * 3 + 1], N[k * 3 + 2], color(UV[k][0], UV[k][1]), UV[k][0], UV[k][1]);
  for (let t = 0; t < T.length; t += 3) g.tri(base + T[t], base + T[t + 1], base + T[t + 2]);
}
export function frameOf(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]) || 1e-9;
  const k = [d[0] / len, d[1] / len, d[2] / len];
  const h = Math.abs(k[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(k, h));
  const w = cross(k, u);
  return { k, u, w, len };
}
// a tapering tube from a to b; ts are where the rings go along it (0..1), colF(t) colours each ring, and shape(t)
// (if given) swells or narrows it along the way
export function tube(g, a, b, ra, rb, sides, ts, colF, shape) {
  const f = frameOf(a, b), slope = (ra - rb) / f.len, base = g.n;
  for (const t of ts) {
    const r = (ra + (rb - ra) * t) * (shape ? shape(t) : 1), c = colF(t);
    const px = a[0] + f.k[0] * f.len * t, py = a[1] + f.k[1] * f.len * t, pz = a[2] + f.k[2] * f.len * t;
    for (let j = 0; j < sides; j++) {
      const an = (TAU * j) / sides, co = Math.cos(an), si = Math.sin(an);
      const rx = f.u[0] * co + f.w[0] * si, ry = f.u[1] * co + f.w[1] * si, rz = f.u[2] * co + f.w[2] * si;
      const n = norm([rx + f.k[0] * slope, ry + f.k[1] * slope, rz + f.k[2] * slope]);
      g.v(px + rx * r, py + ry * r, pz + rz * r, n[0], n[1], n[2], c);
    }
  }
  for (let i = 0; i < ts.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const j2 = (j + 1) % sides;
      g.quad(base + i * sides + j, base + i * sides + j2, base + (i + 1) * sides + j2, base + (i + 1) * sides + j);
    }
  }
}
// a flat round disc at c facing n
export function disc(g, c, n, r, col, sides = 24) {
  const h = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(n, h)), w = cross(n, u);
  const ci = g.v(c[0], c[1], c[2], n[0], n[1], n[2], col), st = g.n;
  for (let j = 0; j < sides; j++) {
    const a = (TAU * j) / sides, co = Math.cos(a) * r, si = Math.sin(a) * r;
    g.v(c[0] + u[0] * co + w[0] * si, c[1] + u[1] * co + w[1] * si, c[2] + u[2] * co + w[2] * si, n[0], n[1], n[2], col);
  }
  for (let j = 0; j < sides; j++) g.tri(ci, st + j, st + ((j + 1) % sides));
}
// an upright cylinder (or cone) standing on y0
export function cylY(g, x, y0, z, r0, r1, h, sides, c, caps = true) {
  tube(g, [x, y0, z], [x, y0 + h, z], r0, r1, sides, [0, 1], () => c);
  if (caps) {
    disc(g, [x, y0 + h, z], [0, 1, 0], r1, c, sides);
    disc(g, [x, y0, z], [0, -1, 0], r0, c, sides);
  }
}
// a square table leg, thinner at the bottom
function taperLeg(g, cx, cz, yTop, yBot, wTop, wBot, c) {
  const a = wTop / 2, b = wBot / 2;
  const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (const [sx, sz] of sides) {
    const tx = -sz, tz = sx; // along the face
    const p = [
      [cx + sx * a + tx * a, yTop, cz + sz * a + tz * a],
      [cx + sx * a - tx * a, yTop, cz + sz * a - tz * a],
      [cx + sx * b - tx * b, yBot, cz + sz * b - tz * b],
      [cx + sx * b + tx * b, yBot, cz + sz * b + tz * b],
    ];
    const n = norm([sx, (a - b) / (yTop - yBot), sz]);
    face(g, p, n, c, [[0, 0], [wTop, 0], [wBot, yTop - yBot], [0, yTop - yBot]].map(([u, v]) => [u + cx, v]));
  }
  face(g, [[cx - b, yBot, cz - b], [cx + b, yBot, cz - b], [cx + b, yBot, cz + b], [cx - b, yBot, cz + b]], [0, -1, 0], c, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/* ---------- pictures drawn in code ---------- */
function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function pixels(w, h, fn) {
  const c = cv(w, h), x = c.getContext('2d'), img = x.createImageData(w, h), d = img.data, out = [0, 0, 0];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      fn(i, j, out);
      const o = (j * w + i) * 4;
      d[o] = out[0]; d[o + 1] = out[1]; d[o + 2] = out[2]; d[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
function shade(t, a, b, c, k, o) {
  for (let q = 0; q < 3; q++) o[q] = (t < 0.5 ? lerp(a[q], b[q], t * 2) : lerp(b[q], c[q], t * 2 - 1)) * k;
}
export function noiseCanvas() {
  noiseTable();
  return pixels(256, 256, (i, j, o) => {
    o[0] = o[1] = o[2] = NT[j * 256 + i] * 255;
  });
}
// the desk top: four maple boards along the desk, 124 cm of it (it repeats along the length)
export function woodCanvas() {
  noiseTable();
  const lite = [228, 201, 160], mid = [210, 176, 130], deep = [176, 136, 92];
  return pixels(1024, 512, (i, j, o) => {
    const u = i / 1024, Y = (j / 512) * 70, b = Math.floor(Y / 17.5), by = Y - b * 17.5;
    const tone = (hash(b, 4, 2) - 0.5) * 0.12;
    // growth rings run along the board in long, gentle waves (whole waves per picture, so it tiles)
    const warp = Math.sin(u * TAU * 2 + b * 2.1 + by * 0.06) * 1.1 + Math.sin(u * TAU * 5 + b * 0.7) * 0.35 + (ns(u * 256, Y * 3.66 + b * 57) - 0.5) * 0.35;
    const ring = by * 0.5 + warp;
    const g = 0.5 + 0.5 * Math.cos(ring * TAU);
    // fibres: long thin streaks along the board
    const fine = ns(u * 256, Y * 18.29) * 0.6 + ns(u * 512 + 30, Y * 36.57) * 0.4;
    const t = clamp(0.68 - sstep(0.55, 1, g) * 0.3 + (fine - 0.5) * 0.22 + tone, 0, 1);
    shade(t, deep, mid, lite, Math.min(by, 17.5 - by) < 0.07 ? 0.62 : 1, o);
  });
}
// oak floor boards, 200 cm square (it repeats)
export function floorCanvas() {
  noiseTable();
  const lite = [194, 148, 100], mid = [166, 121, 79], deep = [124, 85, 53];
  return pixels(512, 512, (i, j, o) => {
    const u = i / 512, Y = (j / 512) * 200, row = Math.floor(Y / 20), ry = Y - row * 20;
    const X = u * 200, off = hash(row, 1, 5) * 200, xr = (X + off) % 200, piece = xr < 100 ? 0 : 1, px = xr % 100;
    const tone = (hash(row, piece, 8) - 0.5) * 0.28;
    const warp = Math.sin(u * TAU * 3 + row * 1.7 + piece * 2.3) * 0.9 + (ns(u * 256 + piece * 91, Y * 2.56) - 0.5) * 0.4;
    const g = 0.5 + 0.5 * Math.cos((ry * 0.45 + warp + Math.sin(u * TAU + row) * 0.6) * TAU);
    const fine = ns(u * 256, Y * 10.24) * 0.6 + ns(u * 512 + 17, Y * 20.48) * 0.4;
    const t = clamp(0.6 - sstep(0.62, 1, g) * 0.38 + (fine - 0.5) * 0.22 + tone, 0, 1);
    const gap = Math.min(ry, 20 - ry) < 0.2 || Math.min(px, 100 - px) < 0.2 ? 0.45 : 1;
    shade(t, deep, mid, lite, gap, o);
  });
}
export function rugCanvas() {
  noiseTable();
  const W = 512, H = 356, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#dcd1bb';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#2f405e';
  x.lineWidth = 18;
  x.strokeRect(18, 18, W - 36, H - 36);
  x.strokeStyle = '#b8613c';
  x.lineWidth = 5;
  x.strokeRect(38, 38, W - 76, H - 76);
  x.save();
  x.beginPath();
  x.rect(46, 46, W - 92, H - 92);
  x.clip();
  x.strokeStyle = 'rgba(47,64,94,0.7)';
  x.lineWidth = 3;
  for (let k = -12; k < 26; k++) {
    x.beginPath(); x.moveTo(k * 40, 0); x.lineTo(k * 40 + H, H); x.stroke();
    x.beginPath(); x.moveTo(k * 40, H); x.lineTo(k * 40 + H, 0); x.stroke();
  }
  x.fillStyle = '#b8613c';
  for (let a = -14; a <= 14; a++) {
    for (let b = -10; b <= 10; b++) {
      if ((a + b) % 2) continue;
      const px = W / 2 + a * 20 + (H / 2 - W / 2) * 0, py = H / 2 + b * 20;
      x.beginPath(); x.moveTo(px, py - 5); x.lineTo(px + 5, py); x.lineTo(px, py + 5); x.lineTo(px - 5, py); x.fill();
    }
  }
  const dia = (w, h, col) => {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(W / 2, H / 2 - h); x.lineTo(W / 2 + w, H / 2); x.lineTo(W / 2, H / 2 + h); x.lineTo(W / 2 - w, H / 2); x.fill();
  };
  dia(104, 72, '#2f405e');
  dia(90, 60, '#b8613c');
  dia(56, 38, '#dcd1bb');
  dia(30, 20, '#2f405e');
  x.restore();
  const img = x.getImageData(0, 0, W, H), d = img.data;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const o = (j * W + i) * 4, k = 0.84 + 0.22 * ns(i * 1.7, j * 1.7) + 0.1 * (hash(i, j, 3) - 0.5);
      d[o] *= k; d[o + 1] *= k; d[o + 2] *= k;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
// the garden seen through the window
export function outsideCanvas() {
  const W = 1024, H = 512, c = cv(W, H), x = c.getContext('2d'), rnd = seeded(77);
  let g = x.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#6aa2da');
  g.addColorStop(1, '#d8e9f3');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  for (let k = 0; k < 9; k++) {
    const cx = rnd() * W, cy = 40 + rnd() * 140, s = 26 + rnd() * 40;
    x.fillStyle = 'rgba(255,255,255,0.5)';
    for (let q = 0; q < 8; q++) {
      x.beginPath();
      x.ellipse(cx + (rnd() - 0.5) * s * 3, cy + (rnd() - 0.5) * s * 0.5, s * (0.6 + rnd() * 0.6), s * (0.3 + rnd() * 0.3), 0, 0, TAU);
      x.fill();
    }
  }
  const hz = 300;
  const trees = (n, y, r0, r1, col) => {
    x.fillStyle = col;
    for (let k = 0; k < n; k++) {
      const tx = (k / n) * W + rnd() * 30, r = r0 + rnd() * (r1 - r0);
      x.beginPath();
      x.arc(tx, y - r * 0.4 + rnd() * 8, r, 0, TAU);
      x.fill();
    }
  };
  trees(70, hz, 14, 30, '#86a77c');
  trees(40, hz + 6, 22, 44, '#5d8a55');
  g = x.createLinearGradient(0, hz, 0, H);
  g.addColorStop(0, '#8db866');
  g.addColorStop(1, '#5c8c42');
  x.fillStyle = g;
  x.fillRect(0, hz, W, H - hz);
  x.fillStyle = '#3f6e38';
  x.fillRect(0, hz + 36, W, 34);
  for (let k = 0; k < 64; k++) {
    x.beginPath();
    x.arc(k * 16 + rnd() * 6, hz + 38, 10 + rnd() * 6, 0, TAU);
    x.fill();
  }
  x.fillStyle = '#f1eee6';
  for (let k = 0; k < 40; k++) x.fillRect(k * 26, hz + 52, 6, 44);
  x.fillRect(0, hz + 60, W, 5);
  x.fillRect(0, hz + 82, W, 5);
  x.fillStyle = '#5a4434';
  x.fillRect(760, 150, 18, 160);
  x.fillStyle = '#4c7f45';
  for (let q = 0; q < 16; q++) {
    x.beginPath();
    x.arc(769 + (rnd() - 0.5) * 150, 140 + (rnd() - 0.5) * 110, 34 + rnd() * 30, 0, TAU);
    x.fill();
  }
  return c;
}
// two paintings for the wall
export function artCanvas(kind) {
  const c = cv(256, 192), x = c.getContext('2d'), rnd = seeded(5 + kind);
  if (kind === 0) {
    const g = x.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, '#f2c89a');
    g.addColorStop(1, '#e89070');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 192);
    x.fillStyle = '#fbe9c8';
    x.beginPath(); x.arc(176, 70, 30, 0, TAU); x.fill();
    const hill = (y, a, col) => {
      x.fillStyle = col;
      x.beginPath();
      x.moveTo(0, 192);
      for (let i = 0; i <= 256; i += 8) x.lineTo(i, y + Math.sin(i * 0.02 + a) * 16 + Math.sin(i * 0.05 + a * 2) * 6);
      x.lineTo(256, 192);
      x.fill();
    };
    hill(110, 1, '#c86a5a');
    hill(130, 3, '#7a4a5a');
    hill(152, 5, '#3e3450');
  } else {
    x.fillStyle = '#1f3a2e';
    x.fillRect(0, 0, 256, 192);
    for (let k = 0; k < 14; k++) {
      x.save();
      x.translate(30 + rnd() * 196, 30 + rnd() * 132);
      x.rotate(rnd() * TAU);
      x.fillStyle = ['#5f9a62', '#8cc07a', '#3f7a4a', '#c8d89a'][k % 4];
      x.beginPath();
      x.ellipse(0, 0, 40 + rnd() * 20, 12 + rnd() * 6, 0, 0, TAU);
      x.fill();
      x.strokeStyle = 'rgba(20,40,30,0.5)';
      x.lineWidth = 2;
      x.beginPath(); x.moveTo(-40, 0); x.lineTo(40, 0); x.stroke();
      x.restore();
    }
  }
  return c;
}
// 0 to 9, white on clear, for the numbers on the tape measure
export function digitsCanvas(font) {
  const c = cv(640, 128), x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.font = `700 96px ${font}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (let d = 0; d < 10; d++) x.fillText(String(d), d * 64 + 32, 68);
  return c;
}

/* ---------- shaders ---------- */
export const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 aCol;
layout(location=3) in vec2 aUV;
layout(location=4) in vec2 aUV2;
layout(location=5) in float aBone;
uniform mat4 uMV, uP, uLM;
uniform mat4 uB[14];
uniform mat3 uNW;
uniform float uNOff;
out vec3 vPos; out vec3 vN; out vec3 vNW; out vec4 vCol; out vec2 vUV; out vec2 vUV2; out vec3 vSh; out float vW;
out vec3 vOP; out vec3 vON;
void main() {
  mat4 B = uB[int(aBone + 0.5)];
  vOP = aPos; vON = aNrm;
  vec4 lp = B * vec4(aPos, 1.0);
  vec3 ln = mat3(B) * aNrm;
  vec4 p = uMV * lp;
  vPos = p.xyz;
  vN = mat3(uMV) * ln;
  vNW = uNW * ln;
  vCol = aCol; vUV = aUV; vUV2 = aUV2;
  vec4 s = uLM * vec4(lp.xyz + ln * uNOff, 1.0);
  vSh = s.xyz * 0.5 + 0.5;
  gl_Position = uP * p;
  vW = 1.0 + gl_Position.w;
}`;

export const FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos; in vec3 vN; in vec3 vNW; in vec4 vCol; in vec2 vUV; in vec2 vUV2; in vec3 vSh; in float vW;
in vec3 vOP; in vec3 vON;
uniform int uMode;            // 0 lit, 1 tape measure, 2 hairs, 3 glowing, 4 soft shadow under a spider, 5 silk threads
uniform int uAO;              // 1: the detail uv holds how much of the sky each point can see (spiders), and its y
                              // marks the eyes (see eyeShade)
uniform vec3 uTint;
uniform float uCut;           // silk drawn so far: lines whose uv.x is past this aren't there yet
uniform sampler2D uTex; uniform int uUseTex; uniform vec2 uUVS;
uniform sampler2D uNoise; uniform float uDetail; uniform vec2 uDetS;
uniform sampler2DShadow uShadow; uniform float uShTexel;
uniform sampler2D uDigits;
uniform vec3 uSunV, uSunCol, uSky, uGround, uWinW;
uniform mat3 uCamW;
uniform float uSheen, uAlpha, uEmit, uLogF, uExpo;
uniform float uFur, uFurS;    // how hairy a spider is (0 to 1), and how many strands of its fur to a centimetre
uniform int uOrtho;
out vec4 outC;

float shadowAt() {
  vec3 s = vSh;
  if (s.x <= 0.0 || s.x >= 1.0 || s.y <= 0.0 || s.y >= 1.0 || s.z >= 1.0) return 1.0;
  float k = 0.0;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++)
      k += texture(uShadow, vec3(s.xy + vec2(float(i), float(j)) * uShTexel, s.z));
  return k / 9.0;
}
// a thin line at every whole number of x, smoothed so it never flickers when it is far away
float tick(float x, float hw) {
  float w = fwidth(x);
  float d = abs(fract(x + 0.5) - 0.5);
  float a = 1.0 - smoothstep(hw - w * 0.5, hw + w * 0.5, d);
  return mix(a, 2.0 * hw, smoothstep(0.3, 1.0, w));
}
vec3 tapeCol(vec2 uv, vec3 col) {
  float x = uv.x, y = uv.y;
  float t = 0.0;
  t = max(t, tick(x * 10.0, 0.07) * step(y, 0.32));
  t = max(t, tick(x * 2.0, 0.018) * step(y, 0.5));
  t = max(t, tick(x, 0.011) * step(y, 0.78));
  float yf = 2.5 - y;
  t = max(t, tick(x * 10.0, 0.07) * step(yf, 0.22));
  t = max(t, tick(x * 2.0, 0.018) * step(yf, 0.34));
  t = max(t, tick(x, 0.011) * step(yf, 0.48));
  col = mix(col, vec3(0.006), t);
  float m = floor(x + 0.5);
  float dx = x - m;
  float k = m < 9.5 ? 1.0 : (m < 99.5 ? 2.0 : 3.0);
  float gw = k > 2.5 ? 0.25 : 0.34, gh = 0.8, gy = 0.72;
  float tx = dx + k * gw * 0.5;
  float gv = (y - gy) / gh;
  vec2 gx = vec2(dFdx(x) / gw / 10.0, dFdx(y) / gh);
  vec2 gyy = vec2(dFdy(x) / gw / 10.0, dFdy(y) / gh);
  if (tx >= 0.0 && tx < k * gw && gv >= 0.0 && gv <= 1.0) {
    float j = floor(tx / gw);
    float p = j < 0.5 ? (k > 2.5 ? 100.0 : (k > 1.5 ? 10.0 : 1.0)) : (j < 1.5 ? (k > 2.5 ? 10.0 : 1.0) : 1.0);
    float dg = mod(floor((m + 0.5) / p), 10.0);
    float gu = fract(tx / gw);
    float a = textureGrad(uDigits, vec2((dg + gu) / 10.0, gv), gx, gyy).a;
    vec3 ink = mod(m + 0.5, 10.0) < 1.0 ? vec3(0.55, 0.012, 0.01) : vec3(0.006);
    col = mix(col, ink, a);
  }
  return col;
}
// fine grain that shows up as you get closer: wood fibres, plaster, wool
float detail(vec2 p) {
  float w = length(fwidth(p));
  float f = 0.0;
  f += (texture(uNoise, p * uDetS).r - 0.5) * 0.16 * (1.0 - smoothstep(0.03, 0.12, w));
  f += (texture(uNoise, p * uDetS * 10.0).r - 0.5) * 0.14 * (1.0 - smoothstep(0.003, 0.012, w));
  f += (texture(uNoise, p * uDetS * 100.0).r - 0.5) * 0.12 * (1.0 - smoothstep(0.0003, 0.0012, w));
  return 1.0 + f * uDetail;
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

// A spider's skin isn't smooth plastic: a fine bumpy grain, in the model's own space so it stays put as it moves.
// Two sizes of bumps (uDetS.x is how many noise pictures to a centimetre; uDetS.y is how high they are, in cm), faded
// out when they'd be smaller than a pixel.
float skinH(vec3 p, vec3 w) {
  return texture(uNoise, p.yz).r * w.x + texture(uNoise, p.zx + 0.37).r * w.y + texture(uNoise, p.xy + 0.71).r * w.z;
}
vec3 bumped(vec3 N, float h) {
  vec3 dpx = dFdx(vPos), dpy = dFdy(vPos);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - grad);
}

// An eye: a clear, glassy lens, and what you see through it, deeper inside. The uv is where on the eye a point is
// (-1 to 1 across) and the second uv's y says which kind of eye it is:
//   1 a main eye: almost all dark, with a faint warm glow round the edge deep inside
//   2 a night hunter's side eye: a mirror-like layer at the back (a tapetum). In daylight it's dark with a faint
//     sheen; it shines out (eyeshine) only when the light comes from behind you, as with a torch at night
//   3 a jumping spider's big main eye: a long tube, so the dark retina sits deep and the amber-brown lens shows as
//     a thin glowing rim that shifts as you move
//   4 a side eye without the mirror: dark glass
// Real spider eyes have no iris or pupil like ours: they look like black glass beads, with the room reflected in
// them. What's inside is seen through the curved front, so it slides about as you look from different sides.
vec3 eyeShade(vec3 N, vec3 NW, vec3 V, float sh, float ao) {
  float type = floor(vUV2.y + 0.5);
  vec2 q = vUV;
  float rq = length(q);
  // which way across the screen q runs, so the view can be turned into the eye's own frame
  vec3 dp1 = dFdx(vPos), dp2 = dFdy(vPos);
  vec2 dq1 = dFdx(q), dq2 = dFdy(q);
  vec3 c1 = cross(dp2, N), c2 = cross(N, dp1);
  vec3 T = c1 * dq1.x + c2 * dq2.x, B = c1 * dq1.y + c2 * dq2.y;
  float im = inversesqrt(max(1e-12, max(dot(T, T), dot(B, B))));
  T *= im; B *= im;
  vec3 Rf = refract(-V, N, 1.0 / 1.35);
  vec3 rt = vec3(dot(Rf, T), dot(Rf, B), dot(Rf, N));
  float depth = (type > 2.5 ? 1.5 : 0.55) + 0.5 * sqrt(max(0.0, 1.0 - rq * rq));
  vec2 h = q + rt.xy / max(0.25, -rt.z) * depth;
  float rh = length(h);
  vec3 lens = vCol.rgb;
  vec3 amb = mix(uGround, uSky, NW.y * 0.5 + 0.5) * ao;
  vec3 light = amb * 0.35 + uSunCol * sh * 0.12;
  vec3 inner;
  if (type < 1.5 || type > 2.5) {
    // a dark retina filling nearly all of it, and the lens's warm colour only round the very edge, deep inside
    float big = type > 2.5 ? 1.0 : 0.0;
    float core = mix(0.8, 0.76, big);
    vec3 halo = lens * mix(0.18, 0.3, big) * smoothstep(core, 1.05, rh) * (1.0 - smoothstep(1.05, 1.35, rh));
    inner = vec3(0.0035) + halo;
    inner *= light;
    // a jumping spider's big lens glows amber-brown at its rim where light passes through it
    inner += lens * 0.16 * big * smoothstep(0.7, 0.96, rq) * (1.0 - smoothstep(0.96, 1.0, rq)) * light;
  } else if (type < 2.5) {
    // the shining layer: a faint sheen by day, with a dark streak down the middle like a boat's keel; it glows
    // when the light is behind you, shining straight back
    float keel = smoothstep(0.06, 0.22, abs(h.x * 0.8 + h.y * 0.6));
    float glow = smoothstep(1.05, 0.2, rh) * mix(0.3, 1.0, keel);
    float back = pow(max(dot(V, uSunV), 0.0), 30.0);
    inner = lens * glow * (0.12 * light + uSunCol * sh * back * 0.5);
  } else {
    // dark glass, with a hint of the lens's colour round the edge
    inner = mix(vec3(0.004), lens * 0.3, smoothstep(0.6, 1.0, rh)) * light;
  }
  // the very edge of the lens is darker, where it meets the head, and the bit below that edge reflects nothing
  inner *= mix(1.0, 0.25, smoothstep(0.82, 1.0, rq));
  float edge = 1.0 - smoothstep(0.99, 1.06, rq);
  // the glassy front: a sharp sparkle from the sun, the window reflected, and the room round the edge
  vec3 H = normalize(uSunV + V);
  float nl = dot(N, uSunV);
  float spec = pow(max(dot(N, H), 0.0), 1400.0) * 90.0 * smoothstep(0.0, 0.1, nl);
  float nv = max(dot(N, V), 0.0);
  float fres = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
  vec3 Vw = uCamW * V;
  vec3 R = reflect(-Vw, NW);
  float win = pow(max(dot(R, uWinW), 0.0), 300.0);
  vec3 env = mix(uGround * 0.55, uSky * 1.15, smoothstep(-0.4, 0.6, R.y)) * ao + vec3(1.0, 0.97, 0.92) * win * 7.0;
  return inner * (1.0 - fres) + (env * fres + uSunCol * spec * sh) * edge;
}
vec4 finish(vec3 c, float a) { return vec4(pow(aces(c * uExpo), vec3(1.0 / 2.2)), a); }

// Fur: a hairy spider's skin is hidden under a coat of fine hairs, all lying the same way. Drawn as streaky noise,
// stretched along the hairs, in the model's own space so it stays put as the spider moves.
float h3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// which way the hairs lie here (see Geo.v): back toward the rear (and down, on the front and back ends, where
// "back" would point straight out of the skin), or a direction folded into the uv
vec3 furDir(vec3 Nm) {
  if (vUV2.y > -1.5) return vec3(-1.0, -1.4 * Nm.x * Nm.x, 0.0);
  vec2 e = vUV;
  vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}

void main() {
  gl_FragDepth = uOrtho == 1 ? gl_FragCoord.z : log2(vW) * uLogF;
  if (uMode == 4) {
    // a soft dark patch on the desk under a spider: the sky can't reach in there
    vec2 q = vUV * 2.0 - 1.0;
    float r2 = dot(q, q);
    outC = vec4(0.0, 0.0, 0.0, exp(-r2 * 2.6) * (1.0 - smoothstep(0.6, 1.0, r2)) * uAlpha);
    return;
  }
  if (uMode == 2 && vUV.x > uCut) discard;
  vec3 base = vCol.rgb * uTint;
  float gloss = vCol.a;
  float ao = uAO == 1 ? vUV2.x : 1.0;
  if (uUseTex == 1) base *= texture(uTex, vUV * uUVS).rgb;
  if (uDetail > 0.0 && uAO == 0) base *= detail(vUV2);
  if (uMode == 1) base = tapeCol(vUV, base);
  if (uMode == 3) { outC = finish(base * uEmit, 1.0); return; }
  vec3 V = normalize(-vPos);
  float sh = shadowAt();
  if (uMode == 2 || uMode == 5) {
    vec3 T = normalize(vN);
    float tl = dot(T, uSunV);
    float diff = sqrt(max(0.0, 1.0 - tl * tl));
    vec3 H = normalize(uSunV + V);
    float th = dot(T, H);
    float spec = pow(sqrt(max(0.0, 1.0 - th * th)), 60.0) * 0.35;
    vec3 c = base * (mix(uGround, uSky, 0.6) * 0.95 * ao + uSunCol * diff * 0.7 * sh) + uSunCol * spec * sh * (base + 0.04);
    float a = uAlpha;
    if (uMode == 5) {
      // a silk thread: a thin flat strip turned to face you, bright in the middle with a faint dark edge, so it
      // shows up against a light background as well as a dark one
      float e = abs(vUV.y);
      c = mix(c, c * 0.12, smoothstep(0.15, 0.6, e));
      a *= vUV2.y * (1.0 - smoothstep(0.75, 1.0, e)) * mix(1.0, 0.85, smoothstep(0.15, 0.6, e));
    }
    outC = finish(c, a);
    return;
  }
  vec3 N = normalize(vN), NW = normalize(vNW);
  if (!gl_FrontFacing) { N = -N; NW = -NW; }
  if (uAO == 1 && vUV2.y > 0.5) {
    outC = finish(eyeShade(N, NW, V, sh, ao), uAlpha);
    return;
  }
  // the fur: streaks of light and dark hairs, softly bumped, that fade to their average colour when they'd be
  // thinner than a pixel. Fur isn't shiny like bare skin.
  // (shiny, hard parts are bare: the glossy black head and legs of a funnel-web, say)
  float fur = uFur * (1.0 - smoothstep(0.35, 0.8, gloss));
  if (uAO == 1 && fur > 0.0 && vUV2.y < -0.5) {
    // (a leg's hairs are finer and shorter than the body's, and less streaky)
    bool leg = vUV2.y < -1.5;
    vec3 Nm = normalize(vON), D = furDir(Nm);
    vec3 Dt = D - Nm * dot(D, Nm);
    Dt = dot(Dt, Dt) > 1e-6 ? normalize(Dt) : vec3(0.0);
    vec3 p = vOP * uFurS * (leg ? 1.6 : 1.0);
    // (turned, so the noise's grid doesn't line up with anything)
    vec3 q = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * (p - Dt * dot(p, Dt) * (leg ? 0.7 : 0.86));
    float vis = 1.0 - smoothstep(0.3, 0.85, length(fwidth(q)));
    float st = vnoise(q) * 0.6 + vnoise(q * 2.7 + 7.1) * 0.4;
    float strand = smoothstep(0.22, 0.78, st);
    base *= mix(1.0, mix(0.9, leg ? 0.7 + 0.42 * strand : 0.58 + 0.62 * strand, vis), fur);
    N = bumped(N, (strand - 0.5) * vis * fur * 0.4 / uFurS);
    gloss *= 1.0 - 0.75 * fur;
  }
  if (uAO == 1 && uDetail > 0.0) {
    vec3 an = abs(normalize(vON));
    an /= an.x + an.y + an.z;
    vec3 p = vOP * uDetS.x;
    float w1 = length(fwidth(p)) * 32.0, w2 = w1 * 3.7; // (the noise's bumps are 8 to 128 across)
    float f1 = 1.0 - smoothstep(0.25, 0.8, w1), f2 = 1.0 - smoothstep(0.25, 0.8, w2);
    float h1 = skinH(p, an) - 0.5, h2 = skinH(p * 3.7, an) - 0.5;
    float hh = (h1 * f1 + h2 * f2 * 0.45) * uDetS.y * (1.0 - 0.85 * gloss);
    N = bumped(N, hh);
    base *= 1.0 + (h1 * f1 * 0.3 + h2 * f2 * 0.15) * uDetail;
  }
  float ndl = max(dot(N, uSunV), 0.0);
  vec3 amb = mix(uGround, uSky, NW.y * 0.5 + 0.5) * ao;
  float shin = mix(8.0, 420.0, gloss * gloss);
  vec3 H = normalize(uSunV + V);
  float spec = pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / 30.0 * mix(0.015, 0.9, gloss) * smoothstep(0.0, 0.12, ndl);
  float nv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - nv, 5.0);
  vec3 Vw = uCamW * V;
  vec3 R = reflect(-Vw, NW);
  float win = pow(max(dot(R, uWinW), 0.0), mix(3.0, 160.0, gloss));
  vec3 env = mix(uGround * 0.7, uSky * 1.2, R.y * 0.5 + 0.5) + vec3(1.0, 0.97, 0.9) * win * 3.0 * gloss;
  vec3 c = base * (amb + uSunCol * ndl * sh);
  c += uSunCol * spec * sh;
  c += env * (0.04 + 0.96 * fres) * gloss * gloss * mix(1.0, ao, 0.7);
  c += uSheen * pow(1.0 - nv, 2.0) * base * (amb * 1.5 + uSunCol * 0.25 * sh);
  outC = finish(c, uAlpha);
}`;

export const VSD = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=5) in float aBone;
uniform mat4 uLM;
uniform mat4 uB[14];
void main() { gl_Position = uLM * (uB[int(aBone + 0.5)] * vec4(aPos, 1.0)); }`;
export const FSD = `#version 300 es
precision mediump float;
void main() {}`;

/* ---------- the close-up camera: a soft, out-of-focus background, like a macro photo ---------- */
// one triangle that covers the whole screen
export const VSQ = `#version 300 es
out vec2 vUV;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUV = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
// how blurred each point is (its "circle of confusion"), from how far it is in front of or behind the focus. The
// whole spider stays sharp (uSharp is how deep that is); only what's further in front or behind blurs.
const COC = `
uniform sampler2D uDep;
uniform float uLogF, uFocus, uAmt, uMaxC, uSharp;
float cocAt(vec2 uv) {
  float w = exp2(texture(uDep, uv).r / uLogF) - 1.0;
  float d = w - uFocus, e = max(abs(d) - uSharp, 0.0);
  return clamp(sign(d) * uAmt * e / max(w, 1e-4), -uMaxC, uMaxC);
}`;
// 1. half size: the colour, with the blur size in alpha (negative in front of the focus, positive behind)
export const FSQ1 = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uCol;
uniform vec2 uPx;
${COC}
out vec4 outC;
void main() {
  vec2 o = uPx * 0.5;
  vec3 c = (texture(uCol, vUV + vec2(-o.x, -o.y)).rgb + texture(uCol, vUV + vec2(o.x, -o.y)).rgb
          + texture(uCol, vUV + vec2(-o.x, o.y)).rgb + texture(uCol, vUV + vec2(o.x, o.y)).rgb) * 0.25;
  float k = cocAt(vUV);
  outC = vec4(c, k / uMaxC * 0.5 + 0.5);
}`;
// 2. the blur: points spread out in a disc as big as their circle of confusion. Things behind the focus never
// spread over things in front of it.
export const FSQ2 = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uHalf;
uniform vec2 uPx;
uniform float uMaxC;
out vec4 outC;
void main() {
  vec4 c0 = texture(uHalf, vUV);
  float cc = (c0.a * 2.0 - 1.0) * uMaxC;
  vec3 sum = c0.rgb;
  float wsum = 1.0, cover = abs(cc);
  float rot = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
  for (int i = 0; i < 40; i++) {
    float fi = float(i) + 0.5;
    float r = sqrt(fi / 40.0) * uMaxC, a = fi * 2.39996 + rot;
    vec4 s = texture(uHalf, vUV + vec2(cos(a), sin(a)) * r * uPx);
    float cs = (s.a * 2.0 - 1.0) * uMaxC;
    float reach = cs > cc ? min(abs(cs), abs(cc)) : abs(cs);
    float w = smoothstep(r - 1.0, r + 0.5, reach);
    sum += s.rgb * w;
    wsum += w;
    if (cs < cc) cover = max(cover, abs(cs) * w);
  }
  outC = vec4(sum / wsum, cover / uMaxC);
}`;
// 3. full size: sharp where it's in focus, blurred where it isn't, and a little darker at the corners
export const FSQ3 = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uCol, uBlur;
uniform float uFull, uVig;
${COC}
out vec4 outC;
void main() {
  vec3 sharp = texture(uCol, vUV).rgb;
  vec4 b = texture(uBlur, vUV);
  float k = max(abs(cocAt(vUV)) * uFull, b.a * uMaxC * uFull);
  vec3 c = mix(sharp, b.rgb, smoothstep(0.7, 2.2, k));
  vec2 q = vUV - 0.5;
  c *= 1.0 - uVig * pow(dot(q, q) * 2.0, 1.6);
  outC = vec4(c, 1.0);
}`;

/* ---------- the spiders ---------- */
// leg parts as shares of the whole leg: coxa + trochanter, femur, patella, tibia, metatarsus, tarsus
const LEG = [0.1, 0.26, 0.11, 0.22, 0.19, 0.12];
const LEGK = [0, 0, 0.55, 1, 1.45, 1.25]; // how much each part bends down as the leg folds
const LEGR = [[1.05, 1], [1, 0.86], [0.88, 0.8], [0.8, 0.66], [0.62, 0.48], [0.46, 0.34]]; // thickness, start → end
// the feelers (pedipalps): coxa, femur, patella, tibia, tarsus
const PALP = [0.12, 0.38, 0.16, 0.2, 0.14];
const PALPK = [0, 0, 0.6, 1.1, 1];
// legs held up: angles of each part above level, in degrees
const RAISED = {
  threat: [6, 50, 72, 64, 52, 40], // the wandering spider's warning pose
  antenna: [4, 24, 12, 6, 2, -2], // the ant-mimic's front legs, held out like an ant's feelers
  dance: [10, 62, 80, 86, 84, 76], // the peacock spider's dancing third legs
};
// eyes, one of each per side: [angle round from the front, angle up, radius as a share of the body length, which eye]
// Which eye: 0 the front middle pair (the main eyes, always dark), 1 front side, 2 back middle, 3 back side.
// Sizes are close to real ones (a spider's eyes are small: most are well under a millimetre across), a little bigger
// on the smallest eyes so you can still see them.
const EYES = {
  // most spiders: two rows of four small eyes, the middle four in a little square, the side ones in pairs
  eight: [[8, 23, 0.0115, 0], [27, 18, 0.0105, 1], [9, 35, 0.0105, 2], [29, 28, 0.0105, 3]],
  // jumping spiders: two huge main eyes facing forward, a smaller pair beside them, and the rest far back on top
  jumper: [[12, 10, 0.058, 0], [36, 15, 0.025, 1], [45, 40, 0.009, 2], [42, 62, 0.022, 3]],
  // wolf spiders: a row of four tiny eyes low on the face, two big eyes above them looking ahead, and two more on
  // top looking up and back
  wolf: [[4, 17, 0.0085, 0], [11, 16, 0.0075, 1], [9, 31, 0.02, 2], [20, 50, 0.017, 3]],
  six: [[12, 28, 0.017, 1], [27, 24, 0.016, 1], [22, 38, 0.016, 3]],
  // the net-casting spider: two enormous back-middle eyes that stare straight ahead
  ogre: [[6, 40, 0.009, 0], [38, 12, 0.01, 1], [20, 21, 0.028, 2], [40, 44, 0.01, 3]],
  // mouse spiders: eyes spread right across the front of the head
  mouse: [[9, 32, 0.012, 0], [42, 22, 0.013, 1], [16, 40, 0.011, 2], [46, 30, 0.012, 3]],
  // spiders that live in total darkness and have lost their eyes
  none: [],
  // the tailless whip spider: two middle eyes on a bump at the front, and a cluster of three on each front corner
  whip: [[5, 40, 0.012, 0], [44, 10, 0.008, 1], [50, 17, 0.007, 3], [46, 24, 0.006, 3]],
};
// the tailless whip spider's whip legs: angles of each part above level (degrees), held out just off the ground
const WHIP = [6, 16, 2, -4, -8, -12];
// a tarantula's eyes are tiny, close together on a little mound near the front of its head (the mound's radius is
// MOUND_R of the body length): [forward, up, sideways] on the mound, radius, which eye
const MOUND_R = 0.022;
const MOUND = [[0.8, 0.55, 0.3, 0.0064, 0], [0.6, 0.38, 0.72, 0.0058, 1], [0.1, 0.8, 0.56, 0.0052, 2], [-0.12, 0.58, 0.8, 0.0056, 3]];

// cell pattern: the distances to the nearest and second-nearest of a scatter of points, and a number for the nearest
function hash3(i, j, k, s) {
  let h = (i * 374761393 + j * 668265263 + k * 1442695041 + s * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function cells(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let f1 = 9, f2 = 9, id = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const i = xi + a, j = yi + b, k = zi + c;
        const d = Math.hypot(i + hash3(i, j, k, 1) - x, j + hash3(i, j, k, 2) - y, k + hash3(i, j, k, 3) - z);
        if (d < f1) (f2 = f1), (f1 = d), (id = hash3(i, j, k, 4));
        else if (d < f2) f2 = d;
      }
  return [f1, f2, id];
}

// find how far the leg bends so its tip comes down to the desk (target is the tip's height)
function legAngles(y0, len, fr, K, lift, target) {
  const ang = (b) => fr.map((_, k) => Math.max(-86, k === 0 ? 6 : lift - b * K[k]) * DEG);
  const tipY = (b) => {
    const a = ang(b);
    let y = y0;
    for (let k = 0; k < fr.length; k++) y += len * fr[k] * Math.sin(a[k]);
    return y - target;
  };
  let lo = 0, hi = 260;
  if (tipY(hi) > 0) return ang(hi);
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (tipY(mid) > 0) lo = mid;
    else hi = mid;
  }
  return ang(hi);
}
function chain(root, dir, len, fr, ang) {
  const pts = [root.slice()];
  let p = root;
  for (let k = 0; k < fr.length; k++) {
    const l = len * fr[k], c = Math.cos(ang[k]), s = Math.sin(ang[k]);
    p = [p[0] + dir[0] * c * l, p[1] + s * l, p[2] + dir[2] * c * l];
    pts.push(p);
  }
  return pts;
}
function hairLine(h, p, d, len, c) {
  const a = h.v(p[0], p[1], p[2], d[0], d[1], d[2], c);
  const tip = cmix(c, [1, 1, 1, c[3]], 0.12);
  const b = h.v(p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len, d[0], d[1], d[2], tip);
  h.line(a, b);
}

// Build one spider, standing on y = 0 and facing +x, at its real size in cm.
// Returns its body mesh, its hairs (lines), its skeleton (where each bone turns), how far it reaches and how tall it is.
export function buildSpider(sp, idx) {
  const M = sp.model, lk = M.look, L = M.body / 10;
  const rnd = seeded(7 + idx * 7919);
  const r1 = () => rnd() * 2 - 1;
  const g = new Geo(), hair = new Geo(true);
  const bone = (b) => { g.bone = b; hair.bone = b; };
  const sh = M.shine, jumper = M.eyes === 'jumper', tara = M.eyes === 'tarantula';
  const base = C(lk.base, sh), dark = C(lk.dark, sh);
  const legC = C(lk.leg || lk.base, sh * 0.85);
  const hairC = C(lk.hairCol || lk.base, 0.05);
  const N = (a, b, c) => noise3(a + idx * 31.7, b + idx * 7.3, c);
  const pale = (c, k) => cmix(c, [1, 1, 1, c[3]], k);

  // the two body parts: the head part (cephalothorax) in front, the abdomen behind, joined by a thin waist
  const cl = M.ceph[0] * L, cw = M.ceph[1] * L, ch = M.ceph[2] * L;
  const al = M.abd[0] * L, aw = M.abd[1] * L, ah = M.abd[2] * L;
  const ped = (M.ant ? 0.06 : 0.025) * L;
  const cx = (L + ped) / 2 - cl / 2, ax = -(L + ped) / 2 + al / 2;
  const gk = 0.04 + 0.9 * Math.pow(Math.max(0, M.lift - 20) / 70, 2); // long-legged spiders stand higher
  // stand high enough that the jaws and fangs (which hang below the front of the head) clear the desk
  const yc = Math.max(ch / 2 + L * gk, 0.1 * ch + 0.17 * L * (M.chel || 1) + 0.015 * L);
  const ay = Math.max(yc + (ah - ch) * 0.3, ah / 2 + L * 0.02);
  const narrow = jumper ? 0.04 : 0.26;
  const cephAt = (x, y, z) => {
    let X = x, Y = y, Z = z;
    if (jumper) { X = spow(x, 0.7); Y = spow(y, 0.75); Z = spow(z, 0.7); }
    const hp = jumper ? 1 - 0.12 * Math.max(0, -X) : 1 - 0.3 * Math.pow(Math.max(0, -X), 2);
    let wp = 1 - narrow * Math.pow(Math.max(0, X), 2);
    if (M.ant) wp *= 1 - 0.42 * Math.exp(-Math.pow((X + 0.05) / 0.2, 2));
    const yy = Y < 0 ? Y * 0.55 : Y * hp;
    const p = [cx + (X * cl) / 2, yc + (yy * ch) / 2, ((Z * cw) / 2) * wp];
    if (M.neck) {
      // the pelican spider: the front of the head rises on a long "neck", carrying the eyes and jaws up with it
      const k = sstep(0.3, 0.95, X) * (1 - sstep(0.35, 0.6, Math.abs(Z)));
      p[0] += M.neck * L * 0.12 * k;
      p[1] += M.neck * L * k;
    }
    return p;
  };
  const longAbd = sp.id === 'goldensilk' || !!M.longAbd;
  const abdAt = (x, y, z) => {
    if (M.spines) {
      // a flat, squarish shell: push the outline out towards a rounded box (a superellipse)
      const r = Math.hypot(x, z);
      if (r > 1e-6) {
        const k = Math.pow(Math.pow(Math.abs(x / r), 4) + Math.pow(Math.abs(z / r), 4), -0.25);
        x *= k;
        z *= k;
      }
    }
    const Y = longAbd ? spow(y, 0.85) : y, Z = longAbd ? spow(z, 0.85) : z;
    let wp = 1 - 0.22 * Math.pow(Math.max(0, x), 2.2);
    if (M.ant) wp *= 1 - 0.45 * Math.exp(-Math.pow((x - 0.9) / 0.25, 2));
    // the arrow-shaped micrathena: narrow at the front, widest at the back
    if (M.arrow) wp *= 1 - M.arrow * sstep(-0.9, 0.9, x);
    // the scorpion-tailed spider: the back half narrows to a tail that turns up a little at the tip
    let lift = 0;
    if (M.tail) {
      const t = Math.max(0, -x);
      wp *= 1 - M.tail * Math.pow(t, 1.3);
      lift = M.tail * 0.35 * ah * t * t * t;
    }
    return [ax + (x * al) / 2, ay + ((Y * ah) / 2) * wp * (Y < 0 ? 0.9 : 1) + lift, ((Z * aw) / 2) * wp];
  };
  const cephN = (p) => norm([(p[0] - cx) / (cl * cl), (p[1] - yc) / (ch * ch), p[2] / (cw * cw)]);
  const abdN = (p) => norm([(p[0] - ax) / (al * al), (p[1] - ay) / (ah * ah), p[2] / (aw * aw)]);

  // where the eyes are (worked out first, so the head can be darker round them)
  const eyes = [];
  // (the mound's ball sits up a little out of the head, on a low hill: see the eyes below)
  const mc0 = cephAt(Math.cos(48 * DEG), Math.sin(48 * DEG), 0), mr = MOUND_R * L, mcn = cephN(mc0);
  const mc = [mc0[0] + mcn[0] * 0.3 * mr, mc0[1] + mcn[1] * 0.3 * mr, mc0[2]];
  if (tara) {
    for (const [fx, fy, fz, rf, kind] of MOUND) {
      for (const s of [-1, 1]) {
        const n = norm([fx, fy, fz * s]);
        eyes.push({ p: [mc[0] + n[0] * mr, mc[1] + n[1] * mr, mc[2] + n[2] * mr], n, r: rf * L, kind });
      }
    }
  } else {
    for (const [az, el, rf, kind] of EYES[M.eyes]) {
      for (const s of [-1, 1]) {
        const a = az * DEG, e = el * DEG;
        const p = cephAt(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e) * s);
        eyes.push({ p, n: cephN(p), r: rf * L * (M.eyeScale || 1), kind });
      }
    }
  }
  // Most spiders' eyes sit in dark skin: a black patch round each eye (or round the whole group of them), like the
  // black eye area of a wolf spider. eyeArea in the look says how dark (0 for none).
  const eyeDark = lk.eyeArea === undefined ? 0.6 : lk.eyeArea;
  const eyePatch = (p) => {
    let k = 0;
    for (const e of eyes) {
      const R0 = Math.max(e.r * 2.4, 0.045 * L), d = Math.hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]);
      k = Math.max(k, sstep(R0, R0 * 0.45, d));
    }
    return k * eyeDark;
  };

  // lichen (the lichen huntsman): blotches of pale grey-green, moss green and brown, with tiny pale flecks
  const lichen = (u, up, w, c0) => {
    const a = N(u * 7 + 2, up * 7, w * 7), b = N(u * 13 - 5, up * 13, w * 13);
    let c = cmix(cmix(c0, C(lk.moss, sh), sstep(0.42, 0.7, a)), dark, sstep(0.56, 0.8, b) * 0.8);
    if (N(u * 25, up * 25, w * 25) > 0.8) c = C('#c8ccb4', sh);
    return c;
  };
  // colours and markings of the head part: u runs back (-1) to front (+1), w across, up is up (and p is the point)
  const cephCol = (u, up, w, p) => {
    let c = cephCol0(u, up, w);
    // the fovea: a little dent in the middle of the back of the head, where the muscles that work the stomach are
    // fixed on the inside, with faint grooves running out from it toward the legs
    if (up > 0.15 && !M.ant && !M.neck) {
      const fu = u + 0.22, rr = Math.hypot(fu, w);
      // (a tarantula's fovea runs across its head; most other spiders' run along it)
      const fov = tara ? sstep(0.3, 0.06, Math.hypot(fu * 5, w * 2.6)) : sstep(0.3, 0.06, Math.hypot(fu * 2.4, w * 5));
      const grooves = sstep(0.88, 0.99, Math.cos(Math.atan2(w, fu) * 8)) * sstep(0.14, 0.3, rr) * (1 - sstep(0.5, 0.8, rr)) * 0.35;
      c = cmix(c, cmul(c, 0.55), Math.max(fov * 0.65, grooves) * (jumper ? 0.35 : 1) * sstep(0.15, 0.4, up));
    }
    return p && !tara ? cmix(c, cmul(dark, 0.4), eyePatch(p)) : c;
  };
  const cephCol0 = (u, up, w) => {
    let c = base;
    const n = N(u * 3, up * 3, w * 3);
    const aw_ = Math.abs(w);
    switch (lk.cara) {
      case 'stripe': {
        const band = sstep(0.34, 0.16, aw_);
        c = cmix(cmul(dark, 1.1), pale(base, 0.22), band * 0.85 + 0.1);
        c = cmix(c, cmul(c, 0.8), n * 0.4);
        break;
      }
      case 'radial': {
        const a = Math.atan2(w, u + 0.15);
        const line = sstep(0.8, 0.98, Math.cos(a * 8)) * sstep(0.12, 0.35, Math.hypot(u + 0.15, w));
        c = cmix(base, cmul(dark, 0.8), line * 0.7);
        c = cmix(c, pale(base, 0.22), sstep(0.7, 0.95, Math.hypot(u, w)) * 0.6);
        break;
      }
      case 'rim': {
        const r = Math.hypot(u * 0.9, w);
        c = cmix(base, C(lk.rim, sh), sstep(0.62, 0.86, r));
        const a = Math.atan2(w, u + 0.1);
        c = cmix(c, cmul(c, 0.6), sstep(0.85, 0.99, Math.cos(a * 8)) * 0.5);
        break;
      }
      case 'silver': c = cmix(C('#dadcd6', 0.55), C('#9a9c96', 0.5), n * 0.6); break;
      case 'glossy': c = cmix(base, cmul(base, 1.7), n * 0.3); break;
      case 'violin': {
        const vi = aw_ < 0.07 + 0.22 * sstep(0.25, 0.75, u) && u > -0.35 && up > 0;
        c = vi ? dark : base;
        c = cmix(c, cmul(c, 0.85), n * 0.4);
        break;
      }
      case 'zebra': c = Math.sin(u * 9 + aw_ * 3) > 0.55 || aw_ > 0.78 ? C(lk.bands, 0.2) : base; break;
      case 'peacock': {
        const side = sstep(0.5, 0.62, aw_) * sstep(-0.35, -0.1, up) * (1 - sstep(0.45, 0.6, up));
        c = cmix(dark, C('#f2eee6', 0.25), side);
        if (u > 0.55 && up > 0.2) c = cmix(c, C('#c8642a', 0.3), 0.6);
        break;
      }
      case 'leopard': c = N(u * 4, 0, aw_ * 4) > 0.6 ? dark : base; break;
      case 'sand': c = cmix(base, pale(base, 0.3), N(u * 9, up * 9, w * 9)); break;
      case 'spot': c = cmix(base, C('#6a645c', sh), sstep(0.32, 0.18, Math.hypot(u + 0.1, w)) * 0.8); break;
      case 'lichen': c = lichen(u, up, w, base); break;
      case 'speckle': {
        // the whip spider: dark, with grooves running out from the middle and little pale speckles
        const a = Math.atan2(w, u + 0.1);
        c = cmix(base, cmul(dark, 0.8), sstep(0.85, 0.99, Math.cos(a * 7)) * sstep(0.15, 0.4, Math.hypot(u + 0.1, w)) * 0.6);
        c = cmix(c, C(lk.speck, sh), sstep(0.6, 0.72, N(u * 11, up * 11, w * 11)) * 0.75);
        break;
      }
      default: c = cmix(base, cmul(base, 0.75), n * 0.5);
    }
    if (!jumper && (!lk.cara || lk.cara === 'stripe' || lk.cara === 'radial') && up > 0.2) {
      // the dent in the middle of the back of the head, where the muscles of the stomach join on inside, and the
      // faint grooves that run out from it
      const fu = u + 0.28, fd = Math.hypot(fu * 1.4, w * 3.2);
      c = cmix(c, cmul(dark, 0.7), sstep(0.16, 0.06, fd) * 0.75);
      const ga = Math.atan2(w, fu), gr = Math.hypot(fu, w);
      c = cmix(c, cmul(c, 0.78), sstep(0.86, 0.98, Math.cos(ga * 8)) * sstep(0.15, 0.3, gr) * (1 - sstep(0.6, 0.85, gr)) * 0.5);
    }
    if (up < -0.2) c = cmix(c, cmul(dark, 1.2), 0.5);
    return c;
  };
  // the abdomen: u runs from the waist (+1) to the back end (-1)
  const abdCol = (u, up, w) => {
    const top = up > -0.15;
    const n = N(u * 4 + 9, up * 4, w * 4);
    const aw_ = Math.abs(w);
    let c = lk.abd ? C(lk.abd, sh) : base;
    switch (lk.pattern) {
      case 'mottled': c = cmix(c, dark, sstep(0.45, 0.65, N(u * 5, up * 5, aw_ * 5)) * 0.8); break;
      case 'pairspots': {
        c = cmix(c, dark, 0.3);
        for (let k = 0; k < 4; k++) if (top && Math.hypot(u - (0.55 - k * 0.36), aw_ - (0.24 - k * 0.03)) < 0.1) c = C('#c8b49a', sh);
        break;
      }
      case 'goldspots': {
        c = cmix(C('#c9a23e', sh), C('#8c8c52', sh), sstep(0.2, 0.8, -u * 0.5 + 0.5));
        for (let k = 0; k < 6; k++) if (top && Math.hypot(u - (0.75 - k * 0.3), aw_ - 0.42) < 0.07) c = C('#f2eedc', sh);
        break;
      }
      case 'heart': {
        const hw = 0.14 * sstep(-0.1, 0.5, u) * (1 - sstep(0.7, 1, u)) + 0.04;
        if (top && aw_ < hw && u > -0.1) c = dark;
        else if (top && u < -0.1 && aw_ < 0.4 && Math.sin((u + aw_ * 0.8) * 12) > 0.6) c = dark;
        else c = cmix(c, pale(c, 0.2), n * 0.4);
        break;
      }
      case 'chevrons': {
        if (top && aw_ < 0.3 * (0.6 + 0.4 * sstep(-1, 0.6, u))) {
          c = dark;
          if (Math.sin(u * 16) > 0.7 && aw_ > 0.08 && aw_ < 0.24) c = pale(base, 0.3);
        }
        c = cmix(c, cmul(c, 0.8), n * 0.4);
        break;
      }
      case 'velvet': c = cgl(cmix(c, cmul(c, 1.4), n * 0.4), 0.22); break;
      case 'sand': c = cmix(base, pale(base, 0.3), N(u * 9, up * 9, w * 9)); break;
      case 'hourglass': {
        c = cmix(base, cmul(base, 1.6), n * 0.2);
        const uu = u - 0.05;
        if (up < -0.5 && Math.abs(uu) < 0.42 && aw_ < 0.04 + 0.45 * Math.abs(uu)) c = C(lk.red, 0.7);
        if (top && Math.hypot(u + 0.78, aw_) < 0.1) c = C(lk.red, 0.7);
        break;
      }
      case 'cross': {
        c = cmix(c, dark, sstep(0.4, 0.7, N(u * 6, 0, aw_ * 6)) * 0.6);
        if (top && aw_ < 0.32 * (0.5 + 0.5 * Math.cos((u + 1) * 2.2)) + 0.1) c = cmix(c, cmul(dark, 0.9), 0.5);
        const dots = [[0.82, 0], [0.68, 0], [0.54, 0], [0.4, 0], [0.26, 0], [0.54, 0.12], [0.54, 0.24]];
        for (const [du, dw] of dots) if (top && Math.hypot(u - du, aw_ - dw) < 0.045) c = C('#f2ece0', 0.2);
        break;
      }
      case 'bubble': c = cmix(C(lk.silver, 1), C('#a8b4c0', 1), n * 0.5); break;
      case 'jumpspots': {
        if (top) {
          if (u > 0.78 || (u > 0.62 && aw_ > 0.55)) c = C(lk.bands, 0.25);
          if (Math.hypot(u - 0.38, aw_ * 1.2) < 0.13) c = C('#e88a3a', 0.25);
          for (const [su, sw] of [[-0.1, 0.27], [-0.48, 0.2]]) if (Math.hypot(u - su, aw_ - sw) < 0.08) c = C(lk.bands, 0.25);
        }
        break;
      }
      case 'wasp': {
        // the wasp spider: a pale front, then wavy black bands on yellow, each with a thin white edge
        if (up < -0.6) c = cmix(C(lk.bands, sh), c, 0.4);
        else if (u > 0.62) c = C('#f2eedc', sh);
        else {
          const b = ((((0.62 - u + 0.035 * Math.sin(aw_ * 16) + aw_ * aw_ * 0.18) * 3.6) % 1) + 1) % 1;
          c = b < 0.3 ? C(lk.bands, sh) : b < 0.4 ? C('#f6f2e2', sh) : c;
        }
        break;
      }
      case 'ladybird': {
        c = cmix(c, cmul(c, 0.85), n * 0.4);
        for (const [su, sw, sr] of [[0.4, 0.33, 0.16], [-0.32, 0.29, 0.13]]) if (top && Math.hypot(u - su, aw_ - sw) < sr) c = C('#141010', 0.3);
        if (u > 0.82) c = C('#141010', 0.3);
        break;
      }
      case 'smiley': {
        // the happy face spider: two dark eyes and a red smile on a see-through yellow back
        c = cmix(c, pale(c, 0.3), n * 0.5);
        if (top) {
          const red = C(lk.red, sh);
          c = cmix(c, C('#1e0806', sh), sstep(0.17, 0.13, Math.hypot(u - 0.3, aw_ - 0.25)));
          const d = Math.hypot(u - 0.45, w);
          if (Math.abs(d - 0.66) < 0.09 && u < 0.12) c = red;
        }
        break;
      }
      case 'mirror': {
        // the mirror spider: silver plates of different sizes, with thin dark gaps between them
        const [f1, f2, id] = cells(u * 2, up * 2, w * 2);
        c = cmix(C('#4a3e22', 0.4), cmix(C('#e8eef2', 1), C('#7c8894', 1), id * 0.8), sstep(0.05, 0.11, f2 - f1));
        break;
      }
      case 'spiny': {
        // the spiny orb-weaver's shell: pale, with rows of little black dents
        c = cmix(c, cmul(c, 0.9), n * 0.3);
        const dots = [[0.55, 0.1], [0.5, 0.36], [0.42, 0.62], [0.05, 0.2], [0.02, 0.52], [-0.45, 0.14], [-0.42, 0.4], [-0.34, 0.66], [-0.78, 0.22]];
        const wr = M.abd[1] / M.abd[0]; // the shell is much wider than it is long
        if (top) for (const [du, dw] of dots) c = cmix(c, C('#141010', 0.4), sstep(0.18, 0.13, Math.hypot(u - du, (aw_ - dw) * wr)));
        break;
      }
      case 'redsides': {
        if (aw_ > 0.5 && aw_ < 0.72 && up > -0.3 && up < 0.6) c = cmix(c, C(lk.red, 0.3), 0.85);
        c = cmix(c, pale(c, 0.3), n * 0.3);
        break;
      }
      case 'leopard': c = N(u * 5, 2, aw_ * 5) > 0.58 || (Math.sin(u * 11) > 0.75 && aw_ < 0.5) ? dark : base; break;
      case 'redback': {
        // the redback: glossy black, a red stripe down the back (with a ragged edge) and a red hourglass underneath
        c = cmix(base, cmul(base, 1.6), n * 0.2);
        const sw = 0.13 + 0.04 * Math.sin(u * 7 + 1) + 0.04 * N(u * 9, 0, 1);
        if (up > 0.2 && aw_ < sw * (1 - 0.4 * sstep(-0.4, -0.9, u)) && u > -0.92 && u < 0.85) c = C(lk.red, 0.7);
        const uu = u - 0.05;
        if (up < -0.5 && Math.abs(uu) < 0.42 && aw_ < 0.04 + 0.45 * Math.abs(uu)) c = C(lk.red, 0.7);
        break;
      }
      case 'orchard': {
        // the orchard orb weaver: silver on top with dark lines along it, green sides, a red spot at the back end
        // and yellow and red underneath
        const silv = cmix(C(lk.abd, 0.9), C('#b8c4c0', 0.9), n * 0.6);
        c = cmix(C('#4e9a3a', 0.6), silv, sstep(0.52, 0.42, aw_) * sstep(-0.1, 0.25, up));
        if (up > 0.1 && (Math.abs(aw_ - 0.02) < 0.035 || Math.abs(aw_ - 0.2 - 0.04 * Math.sin(u * 6)) < 0.03) && u > -0.7) c = C('#2a3420', 0.5);
        if (up > 0.1 && Math.abs(Math.sin(u * 9 + 0.5)) < 0.12 && aw_ < 0.38 && aw_ > 0.06 && u < 0.4) c = cmix(c, C('#2a3420', 0.5), 0.7);
        if (Math.hypot(u + 0.86, up * 0.8) < 0.22) c = C('#e8a020', 0.5);
        if (Math.hypot(u + 0.9, up * 0.8 + 0.05) < 0.11) c = C(lk.red, 0.5);
        if (up < -0.45) c = cmix(C('#d8b030', 0.4), C(lk.red, 0.4), sstep(0.2, -0.4, u) * 0.6);
        break;
      }
      case 'dropping': {
        // the bird-dropping spider: chalky white, smudged with grey-brown and spots of black, and a few wet-looking
        // glossy patches
        const m = N(u * 6 + 3, up * 6, aw_ * 6), k = N(u * 4 - 7, up * 4, w * 4);
        c = cmix(C(lk.abd, 0.15), C('#8a7a68', 0.3), sstep(0.45, 0.8, m) * 0.75);
        c = cmix(c, C('#2a241e', 0.6), sstep(0.66, 0.8, k) * 0.9);
        if (N(u * 3 + 11, up * 3, w * 3) > 0.62) c = cgl(c, 0.8);
        break;
      }
      case 'dewdrop': {
        // the dewdrop spider: a tall, shiny silver drop, with a dark tip at the back
        c = cmix(C(lk.abd, 1), C('#9aa4ae', 1), n * 0.5);
        c = cmix(c, C('#2a1e14', 0.7), Math.max(sstep(-0.55, -0.85, u) * sstep(-0.2, 0.3, up), sstep(0.8, 0.9, up)));
        break;
      }
      case 'zebra': {
        const s = ((((u + aw_ * 0.6) * 2.4) % 1) + 1) % 1 < 0.22;
        c = s && top ? C(lk.bands, 0.2) : base;
        break;
      }
      case 'segments': {
        // hard plates across the back, one on each segment, with darker soft grooves between them (the segmented
        // trapdoor spiders, and the tailless whip spider's flat, ringed abdomen)
        const segN = M.segs || 9, f = ((((1 - u) / 2) * segN) % 1 + 1) % 1;
        c = cmix(c, cmul(c, 0.82), n * 0.35);
        if (up > -0.35) {
          c = cmix(c, cmul(c, 1.3), sstep(0.3, 0.55, f) * (1 - sstep(0.7, 0.9, f)) * 0.45);
          c = cmix(c, cmul(dark, 0.85), sstep(0.13, 0.03, Math.min(f, 1 - f)) * 0.9);
        }
        break;
      }
      case 'skull': {
        // the noble false widow: glossy brown, with a pale band round the front and a pale "skull" down the middle
        c = cmix(c, cmul(c, 1.35), n * 0.25);
        if (top) {
          const cream = C(lk.cream, sh);
          if (u > 0.7 && u < 0.86 && aw_ < 0.72) c = cream;
          const sw = 0.04 + 0.2 * sstep(-0.55, 0.4, u) - 0.06 * Math.max(0, Math.sin(u * 20));
          if (u > -0.6 && u < 0.66 && aw_ < sw) c = cmix(c, cream, 0.85);
          if (Math.hypot(u - 0.36, aw_ - 0.1) < 0.065) c = cmul(dark, 1.1);
        }
        break;
      }
      case 'lichen': c = lichen(u * 1.1, up, w, C(lk.abd || lk.base, sh)); break;
      case 'fractal': {
        // the ornamental tarantula: a dark band down the middle with a pale, branching edge, on shimmering blue
        c = cmix(c, cmul(c, 1.3), n * 0.35);
        if (top) {
          const edge = 0.2 + 0.05 * Math.sin(u * 15) + 0.06 * N(u * 9, 1, aw_ * 9);
          if (aw_ < edge) c = cmix(dark, c, 0.15);
          else if (aw_ < edge + 0.07) c = C(lk.pale, sh);
          else if (Math.sin(u * 11 + aw_ * 7) > 0.78 && aw_ < 0.75) c = cmix(c, dark, 0.75);
        }
        break;
      }
      case 'micrathena': {
        // the arrow-shaped micrathena: yellow on top with rows of little black dents; red and black underneath
        c = cmix(c, cmul(c, 0.9), n * 0.3);
        if (top) for (const [du, dw] of [[0.55, 0.16], [0.25, 0.33], [0.05, 0.12], [-0.25, 0.42], [-0.45, 0.16], [-0.7, 0.55]]) {
          c = cmix(c, C('#141010', 0.4), sstep(0.085, 0.05, Math.hypot(u - du, aw_ - dw)));
        }
        if (up < -0.3) c = cmix(C(lk.red, sh), C('#141010', sh), sstep(0.45, 0.62, N(u * 5, up * 5, aw_ * 5)));
        break;
      }
      default: c = cmix(c, cmul(c, 0.8), n * 0.4);
    }
    if (up < -0.45 && !['hourglass', 'bubble', 'redback', 'orchard', 'micrathena'].includes(lk.pattern)) c = cmix(c, cmul(dark, 1.1), 0.45);
    return c;
  };
  // (a hairy spider's body is covered in fine hairs, lying back toward the rear: see the fur in the shader)
  g.fur = M.hair > 0 ? 'back' : null;
  blob(g, 44, 56, cephAt, (x, y, z, p) => cephCol(x, y, z, p));
  bone(BABD);
  const fine = ['wasp', 'smiley', 'mirror', 'spiny', 'ladybird', 'redback', 'orchard', 'dropping', 'segments', 'skull', 'fractal', 'micrathena', 'lichen'].includes(lk.pattern) || !!M.tail || !!M.arrow;
  blob(g, fine ? 80 : 36, M.spines ? 180 : fine ? 96 : 44, abdAt, (x, y, z) => abdCol(x, y, z));
  // knobbly humps on the abdomen (bark spiders, bolas spiders): [forward, sideways, size], one each side
  for (const [u, w, r] of M.humps || []) {
    for (const s of w ? [-1, 1] : [1]) {
      const d = norm([u, Math.sqrt(Math.max(0.05, 1 - u * u - w * w)), w * s]);
      // a short, blunt cone standing out of the skin
      const q = abdAt(d[0], d[1], d[2]), n = abdN(q), hc = abdCol(d[0], d[1], d[2]);
      const dir = norm([n[0] * 0.8, n[1] + 0.35, n[2] * 0.8]), R = r * L;
      const a0 = [q[0] - dir[0] * R * 0.5, q[1] - dir[1] * R * 0.5, q[2] - dir[2] * R * 0.5];
      const a1 = [q[0] + dir[0] * R * 0.9, q[1] + dir[1] * R * 0.9, q[2] + dir[2] * R * 0.9];
      // (or, on the bird-dropping spider, a soft round lump)
      if (M.lumps) ball(g, [q[0] - dir[0] * R * 0.45, q[1] - dir[1] * R * 0.45, q[2] - dir[2] * R * 0.45], R, hc, 8);
      else {
        tube(g, a0, a1, R * 0.75, R * 0.3, 12, [0, 0.5, 1], () => hc);
        ball(g, a1, R * 0.3, hc, 6);
      }
    }
  }

  // the waist (pedicel) and the silk spinnerets at the back
  g.fur = null;
  bone(0);
  tube(g, [cx - cl * 0.45, yc - ch * 0.1, 0], [ax + al * 0.45, ay - ah * 0.15, 0], (M.ant ? 0.04 : 0.07) * L, (M.ant ? 0.04 : 0.07) * L, 8, [0, 1], () => dark);
  bone(BABD);
  const spl = (M.spinners || 0.04) * L, sb = abdAt(-0.97, -0.2, 0);
  let spin = sb;
  // (the tailless whip spider makes no silk at all; the segmented spiders' spinnerets are hidden under the middle
  // of the belly)
  if (M.spinMid) spin = abdAt(0, -0.95, 0);
  for (const s of M.noSilk || M.spinMid ? [] : [-1, 1]) {
    const spread = (M.spinners || 0) > 0.3 ? 0.12 * spl : 0.01 * L; // (the two-tailed spider's long ones splay apart)
    const a0 = [sb[0] + 0.01 * L, sb[1], 0.025 * L * s];
    const a1 = [a0[0] - spl * 0.6, a0[1] - spl * 0.05, a0[2] + spread * s];
    const a2 = [a1[0] - spl * 0.45, a1[1] + spl * 0.25, a1[2] + spread * s];
    const sc = cmul(dark, 0.9);
    tube(g, a0, a1, 0.03 * L, 0.022 * L, 6, [0, 1], () => sc);
    ball(g, a1, 0.022 * L, sc, 4);
    tube(g, a1, a2, 0.022 * L, 0.012 * L, 6, [0, 1], () => sc);
    ball(g, a2, 0.012 * L, sc, 4);
    spin = [a2[0], a2[1], 0];
  }
  bone(0);

  // the middle of the face, between the front eyes (the camera can look here)
  const face = cephAt(0.92, 0.3, 0);
  // Eyes: glassy domes set into the head, each kind in its own pattern, with a dark rim round each one. The main
  // (front middle) eyes are dark with a brown or amber lens; the others can have a paler shine, from the mirror-like
  // layer that helps many spiders see at night. A jumping spider has a ring of hairs round its two big eyes.
  // (the colours here are what the eye shader shows inside each lens: see eyeShade)
  const mainLens = C(lk.lens || (jumper ? '#9a6428' : '#7a5230'), 1);
  const sideLens = C(M.eyeTint || '#3a362e', 1);
  // night hunters' side eyes have a mirror-like layer behind them that shines silvery green
  const tapC = M.eyeTint ? cmix(C(M.eyeTint, 1), C('#d4dcc4', 1), 0.7) : null;
  const rimC = cgl(cmul(dark, 0.22), 0.0);
  const ringC = C(lk.ring || lk.hairCol || lk.base, 0.05);
  // (a tarantula's eye mound is a low dark bump rising out of its head, with the eyes all round its top)
  if (tara) {
    const cn = mcn, t1 = norm(cross(cn, [0, 0, 1]));
    g.fur = M.hair > 0 ? 'back' : null;
    // (a smooth hill: its top half rises gently out of the head, its bottom half is hidden inside it)
    blob(g, 12, 24, (x, y, z) => {
      const rho = Math.min(1, Math.hypot(y, z)), k = rho > 1e-6 ? 1 / rho : 0;
      const a = x > 0 ? 1.15 * mr * Math.pow(1 - rho * rho, 2) - 0.45 * mr : -0.7 * mr;
      const b = y * k * rho * 2.4 * mr, c = z * k * rho * 2.4 * mr;
      return [mc0[0] + cn[0] * a + t1[0] * b, mc0[1] + cn[1] * a + t1[1] * b, mc0[2] + cn[2] * a + c];
    }, (x, y, z, p) => {
      // (round its foot it's the colour of the head there)
      const q = norm([(p[0] - cx) / (cl / 2), (p[1] - yc) / (ch / 2), p[2] / (cw / 2)]);
      return cmix(cephCol0(q[0], q[1], q[2]), cmul(dark, 0.7), Math.pow(1 - Math.min(1, Math.hypot(y, z)), 0.6));
    });
    g.fur = null;
    ball(g, mc, mr, cmul(dark, 0.7), 10);
  }
  for (const { p, n, r, kind } of eyes) {
    const big = jumper && kind === 0, bulge = big || (M.eyes === 'ogre' && kind === 2);
    const h = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(n, h)), w = cross(n, u);
    const at = (c, a, b, k) => [c[0] + n[0] * a + u[0] * b + w[0] * k, c[1] + n[1] * a + u[1] * b + w[1] * k, c[2] + n[2] * a + u[2] * b + w[2] * k];
    // the dark rim: a thin ring of dark skin round the lens, nearly flush with the head
    blob(g, 8, 20, (x, y, z) => at(p, x * r * 0.1 - r * 0.11, y * r * 1.07, z * r * 1.07), () => rimC);
    // the lens: a clear dome set into the head (the big eyes of a jumping spider bulge out more). Each point's uv says
    // where on the eye it is and its second uv's y which kind of eye, for the shader to draw what's inside.
    const type = kind === 0 ? (big ? 3 : 1) : tapC ? 2 : 4;
    const col = kind === 0 ? mainLens : tapC || sideLens;
    const hc = r * (bulge ? 0.74 : 0.42), base0 = -r * 0.1, Rs = (r * r + hc * hc) / (2 * hc);
    const ctr = at(p, base0 + hc - Rs, 0, 0);
    const nR = r > 0.04 * L ? 10 : 6, nS = r > 0.04 * L ? 32 : 18;
    const vtx = (rho, ph, down) => {
      const x = rho * Math.cos(ph) * (down ? 1.08 : 1), y = rho * Math.sin(ph) * (down ? 1.08 : 1);
      const hz = down ? base0 - r * 0.35 : base0 + Math.sqrt(Math.max(0, Rs * Rs - rho * rho * r * r)) - (Rs - hc);
      const q = at(p, hz, x * r, y * r);
      const nn = down ? norm([q[0] - ctr[0], q[1] - ctr[1], q[2] - ctr[2]]) : norm([q[0] - ctr[0], q[1] - ctr[1], q[2] - ctr[2]]);
      return g.v(q[0], q[1], q[2], nn[0], nn[1], nn[2], col, x, y, 0, type);
    };
    const c0 = vtx(0, 0, false), ring = [];
    for (let i = 1; i <= nR + 1; i++) {
      const row = [];
      for (let j = 0; j < nS; j++) row.push(vtx(Math.min(1, i / nR), (j / nS) * TAU, i > nR));
      ring.push(row);
    }
    for (let j = 0; j < nS; j++) g.tri(c0, ring[0][j], ring[0][(j + 1) % nS]);
    for (let i = 0; i < nR; i++) for (let j = 0; j < nS; j++) g.quad(ring[i][j], ring[i][(j + 1) % nS], ring[i + 1][(j + 1) % nS], ring[i + 1][j]);
    if (big && M.hair > 0) {
      // the hairs round a jumping spider's big front eyes, like eyelashes
      const nh = Math.round(18 + M.hair * 30);
      for (let i = 0; i < nh; i++) {
        const an = (i / nh) * TAU + rnd() * 0.2, rx = Math.cos(an), ry = Math.sin(an);
        const b = at(p, r * (0.05 + rnd() * 0.1), rx * r * 1.12, ry * r * 1.12);
        const d = norm([n[0] * 0.55 + (u[0] * rx + w[0] * ry) * 0.85, n[1] * 0.55 + (u[1] * rx + w[1] * ry) * 0.85, n[2] * 0.55 + (u[2] * rx + w[2] * ry) * 0.85]);
        hairLine(hair, b, d, r * (0.35 + rnd() * 0.35), ringC);
      }
    }
  }

  // jaws (chelicerae) with their fangs
  const chS = M.chel || 1, chC = M.chelCol ? C(M.chelCol, 0.95) : cgl(cmul(dark, 0.85), Math.min(1, sh * 0.6 + 0.06));
  // (chelLen makes them longer without making them fatter; chelTilt swings them forward from hanging straight down)
  const tl = (M.chelTilt || 0) * DEG, ct = Math.cos(tl), st = Math.sin(tl);
  const rot = (x, y) => [x * ct - y * st, x * st + y * ct];
  const jawPivot = cephAt(0.97, -0.25, 0), fangs = [];
  bone(BJAW);
  for (const s of [-1, 1]) {
    const p = cephAt(0.97, -0.25, 0.17 * s);
    const a = 0.055 * L * chS, b = 0.05 * L * chS, c = 0.09 * L * chS * (M.chelLen || 1);
    const o = rot(0, -c * 0.55), cc = [p[0] + a * (tara ? 0.6 : 0.2) + o[0], p[1] + o[1], p[2] * 0.9];
    // (fur on the jaws, lying down toward the fangs, unless they're bare and shiny)
    g.fur = M.hair > 0 && !M.chelCol ? norm([...rot(0.3, -1), 0]) : null;
    blob(g, 10, M.chelLen ? 20 : 14, (x, y, z) => {
      const r = rot(x * a, y * c);
      return [cc[0] + r[0], cc[1] + r[1], cc[2] + z * b];
    }, () => chC);
    g.fur = null;
    const fo = rot(a * 0.35, -c * 0.85), f0 = [cc[0] + fo[0], cc[1] + fo[1], cc[2]];
    const fd = rot(0.015 * L * chS, -0.035 * L * chS);
    const f1 = [f0[0] + fd[0], f0[1] + fd[1], f0[2] - 0.035 * L * chS * s];
    tube(g, f0, f1, 0.016 * L * chS, 0.003 * L * chS, 6, [0, 1], () => C('#1a0b06', 0.8));
    fangs.push(f1);
    // the jaws are hairy on the front, like the rest of the spider (not the bright metallic jaws of some jumpers)
    if (M.hair > 0 && !M.chelCol) {
      const nh = Math.round(40 + M.hair * 420 * chS);
      for (let i = 0; i < nh; i++) {
        const x = 0.2 + 0.8 * rnd(), y = r1() * 0.8, z = r1();
        const rr = rot(x * a, y * c), q = [cc[0] + rr[0], cc[1] + rr[1], cc[2] + z * b * 0.9];
        if (rr[0] < a * 0.15) continue;
        const d = norm([0.7 + rnd() * 0.3, -0.55 + r1() * 0.3, z * 0.4 + r1() * 0.2]);
        hairLine(hair, q, d, L * (tara ? 0.035 : 0.022) * (0.5 + rnd()), cmix(chC, hairC, 0.6));
      }
    }
  }
  bone(0);

  // the legs: eight of them, each in six parts, bent so the feet stand on the desk
  const crab = !!M.crab, raise = M.raise || [];
  const rootAz = crab ? [40, 70, 104, 136] : [36, 66, 104, 134];
  const dirAz = crab ? [50, 80, 108, 136] : [24, 56, 118, 152];
  const pose = sp.id === 'antmimic' ? 'antenna' : sp.id === 'peacock' ? 'dance' : 'threat';
  const isWhip = (k) => !!M.whips && k === 0;
  const legR = (k) => ((M.thick * L) / 2) * (0.85 + 0.15 * M.legs[k]) * (isWhip(k) ? 0.5 : 1);
  const rootOf = (k, s) => {
    const a = rootAz[k] * DEG, e = -6 * DEG;
    const p = cephAt(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e) * s);
    return [cx + (p[0] - cx) * 0.88, yc + (p[1] - yc) * 0.88, p[2] * 0.88];
  };
  const legPts = (k, s, S) => {
    // (the tailless whip spider's front legs are long, thin feelers, held out just off the ground)
    const whip = isWhip(k), root = rootOf(k, s), len = S * M.legs[k] * (whip ? M.whips : 1), up = raise.includes(k);
    const az = (whip ? 50 : up && pose === 'antenna' ? 12 : up && pose === 'dance' ? 96 : dirAz[k]) * DEG;
    const dir = [Math.cos(az), 0, Math.sin(az) * s];
    const ang = whip ? WHIP.map((a) => a * DEG) : up ? RAISED[pose].map((a) => a * DEG) : legAngles(root[1], len, LEG, LEGK, M.lift, legR(k) * LEGR[5][1]);
    return chain(root, dir, len, LEG, ang);
  };
  // make the legs just long enough that the spread from tip to tip is the real leg span
  let S = M.span / 2.2;
  for (let it = 0; it < 10; it++) {
    const feet = [];
    for (let k = 0; k < 4; k++) {
      if (raise.includes(k) || isWhip(k)) continue;
      for (const s of [-1, 1]) {
        const p = legPts(k, s, S);
        feet.push(p[p.length - 1]);
      }
    }
    let span = 0;
    for (let a = 0; a < feet.length; a++) for (let b = a + 1; b < feet.length; b++) span = Math.max(span, Math.hypot(feet[a][0] - feet[b][0], feet[a][2] - feet[b][2]));
    S *= M.span / span;
  }
  const bandC = lk.bands ? C(lk.bands, sh * 0.8) : null, kneeC = lk.knee ? C(lk.knee, sh * 0.8) : null;
  const tuftC = lk.tufts ? C(lk.tufts, 0.05) : null, toeC = lk.toes ? C(lk.toes, 0.1) : null;
  const spineC = lk.spines ? C(lk.spines, 0.3) : cmul(dark, 0.6);
  const legCol = (k, q, t) => {
    let c = legC;
    if (kneeC && q === 2) c = kneeC;
    if (kneeC && q === 3 && t < 0.25) c = cmix(kneeC, legC, t / 0.25);
    if (bandC) {
      if (sp.id === 'spitting') { if (q >= 1 && Math.abs(t - 0.5) < 0.12) c = bandC; }
      else if (sp.id === 'goldensilk') { if ((q === 3 || q === 4) && t < 0.25) c = bandC; }
      else if (q >= 1 && q <= 4 && t > 0.8) c = bandC;
    }
    if (sp.id === 'peacock' && k === 2 && q >= 4) c = C('#f2eee6', 0.2);
    if (toeC && (q === 5 || (q === 4 && t > 0.7))) c = toeC; // the pink-toed tarantula's bright feet
    // the lichen huntsman's legs are blotched with moss green and dark brown, like the rest of it
    if (lk.moss && k >= 0) c = cmix(cmix(c, C(lk.moss, 0.2), sstep(0.45, 0.68, N(k * 5.3 + q * 2.1, t * 3, 1.7))), dark, sstep(0.6, 0.8, N(k * 3.1 - q, t * 5, 4.2)) * 0.7);
    if (q === 5) c = cmul(c, 0.85);
    return c;
  };
  const sides = 12; // every spider is seen close up, so even the tiny ones need round legs
  const TS = [0, 0.05, 0.2, 0.4, 0.6, 0.79, 0.81, 0.95, 1];
  const legHair = (k, q, a, b, ra, rb) => {
    if (q === 0) return;
    const f = frameOf(a, b);
    const put = (t, an, tilt, hl, c) => {
      const r = lerp(ra, rb, t), co = Math.cos(an), si = Math.sin(an);
      const rx = f.u[0] * co + f.w[0] * si, ry = f.u[1] * co + f.w[1] * si, rz = f.u[2] * co + f.w[2] * si;
      const p = [a[0] + f.k[0] * f.len * t + rx * r * 0.95, a[1] + f.k[1] * f.len * t + ry * r * 0.95, a[2] + f.k[2] * f.len * t + rz * r * 0.95];
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      hairLine(hair, p, norm([rx * ct + f.k[0] * st, ry * ct + f.k[1] * st, rz * ct + f.k[2] * st]), hl, c);
    };
    const nh = Math.round(M.hair * 440 * LEG[q] * (tara ? 1.6 : 1));
    for (let i = 0; i < nh; i++) {
      const t = rnd(), r = lerp(ra, rb, t);
      put(t, rnd() * TAU, (58 + 18 * r1()) * DEG, r * (tara ? 1.1 + rnd() * 0.9 : 0.5 + rnd() * 0.6), cmix(legCol(k, q, t), hairC, 0.55));
    }
    // spines (stiff bristles) grow in rows, not just anywhere: one row along the top of the thigh (femur), pairs
    // underneath the shin (tibia) and the foot (metatarsus) with one or two on top, all slanting toward the tip
    if (M.hair >= 0.3 && !tara && !jumper && (q === 1 || q === 3 || q === 4)) {
      // (spiders with lots of spines, like the lynx spiders, hold them out more and in more rows)
      const upA = Math.atan2(f.w[1], f.u[1]), n = M.legSpines || 4, erect = n >= 10;
      const sp = (t, an) => put(t, an + r1() * 0.12, ((erect ? 32 : 48) + 8 * r1()) * DEG, lerp(ra, rb, t) * (2.4 + 0.6 * rnd()), spineC);
      if (q === 1) for (let i = 0; i < n - 1; i++) sp(0.2 + (0.62 * i) / Math.max(1, n - 2), upA + (erect ? ((i % 3) - 1) * 0.8 : i % 2 ? 0.5 : 0));
      else {
        const np = q === 3 ? Math.ceil(n / 2) : Math.max(2, Math.floor(n / 2));
        for (let i = 0; i < np; i++) for (const sd of [-1, 1]) sp(0.16 + (0.68 * (i + 0.5)) / np, upA + Math.PI + sd * 0.65);
        if (q === 3) for (const t of n > 4 ? [0.3, 0.68] : [0.45]) sp(t, upA);
      }
    }
    if (tuftC && q === 3 && (M.tuftLegs ? M.tuftLegs.includes(k) : k !== 2)) {
      for (let i = 0; i < 150; i++) {
        const t = 0.2 + 0.75 * rnd();
        put(t, rnd() * TAU, (15 + 15 * rnd()) * DEG, lerp(ra, rb, t) * (1.4 + rnd() * 0.8), tuftC);
      }
    }
  };
  // each segment swells a little in the middle and narrows at the joints, like a real leg
  const swell = (t) => 1 + 0.07 * Math.sin(Math.PI * t) - 0.05 * (sstep(0.12, 0, t) + sstep(0.88, 1, t));
  // the whip legs are made of many tiny segments: a dark ring at each joint
  const ringTS = (n) => {
    const ts = [];
    for (let i = 0; i < n; i++) ts.push(i / n, (i + 0.25) / n, (i + 0.8) / n);
    ts.push(1);
    return ts;
  };
  const legs = [];
  for (let k = 0; k < 4; k++) {
    for (const s of [-1, 1]) {
      bone(BLEG(k, s));
      const pts = legPts(k, s, S), r = legR(k), whip = isWhip(k), up = raise.includes(k) || whip;
      ball(g, pts[0], r * 1.08, legCol(k, 0, 0), 5);
      for (let q = 0; q < 6; q++) {
        const ra = r * LEGR[q][0], rb = r * LEGR[q][1] * (tara && q === 5 ? 1.35 : 1);
        if (whip && q >= 3) {
          const nr = q === 3 ? 10 : 18;
          tube(g, pts[q], pts[q + 1], ra, rb, 8, ringTS(nr), (t) => ((t * nr) % 1 < 0.2 ? cmul(legCol(k, q, t), 0.6) : legCol(k, q, t)), null);
          ball(g, pts[q + 1], rb, legCol(k, q, 1), 4);
          continue;
        }
        // (the soft skin at each joint is a little darker than the hard leg; the fur on a leg lies toward its tip)
        g.fur = M.hair > 0 ? norm([pts[q + 1][0] - pts[q][0], pts[q + 1][1] - pts[q][1], pts[q + 1][2] - pts[q][2]]) : null;
        tube(g, pts[q], pts[q + 1], ra, rb, sides, TS, (t) => (t < 0.02 || t > 0.98) && q < 5 ? cmul(legCol(k, q, t), 0.78) : legCol(k, q, t), q > 0 && q < 5 ? swell : null);
        ball(g, pts[q + 1], rb * (q === 5 ? 1 : 0.93), q === 5 ? legCol(k, q, 1) : cmul(legCol(k, q, 1), 0.78), q === 5 ? 4 : 6);
        legHair(k, q, pts[q], pts[q + 1], ra, rb);
        g.fur = null;
      }
      const tip = pts[6], dx = tip[0] - pts[0][0], dz = tip[2] - pts[0][2];
      legs.push({ b: BLEG(k, s), k, s, root: pts[0], tip, knee: pts[2], up, whip, dir: norm([dx, 0, dz]), reach: Math.max(1e-4, Math.hypot(dx, dz)) });
    }
  }

  // the tailless whip spider's pedipalps: big, spiny catching arms, folded in front of its face like a praying
  // mantis's front legs. Each part: [share of the length, angle out from straight ahead, angle up] (degrees)
  const RAPTOR = [[0.12, 26, 12], [0.4, 30, 18], [0.08, -10, 4], [0.3, -62, -6], [0.1, -120, -25]];
  const raptorPalp = (root, s) => {
    const RL = M.raptor * L, pr = legR(1) * 1.5, pts = [root];
    let p = root;
    for (const [f, az, el] of RAPTOR) {
      const a = az * DEG, e = el * DEG;
      p = [p[0] + Math.cos(a) * Math.cos(e) * f * RL, p[1] + Math.sin(e) * f * RL, p[2] + Math.sin(a) * Math.cos(e) * f * RL * s];
      pts.push(p);
    }
    const spC = cmul(dark, 0.7);
    for (let q = 0; q < 5; q++) {
      const ra = pr * [1, 1, 0.8, 0.75, 0.5][q], rb = pr * [1, 0.85, 0.75, 0.55, 0.15][q];
      tube(g, pts[q], pts[q + 1], ra, rb, sides, [0, 0.5, 1], (t) => legCol(-1, q + 1, t));
      ball(g, pts[q + 1], rb, legCol(-1, q + 1, 1), 5);
      // rows of sharp spines along the inner side of the long parts, for holding on to prey
      if (q === 1 || q === 3) {
        const f = frameOf(pts[q], pts[q + 1]);
        for (let i = 0; i < 6; i++) {
          const t = 0.18 + 0.7 * (i / 5), r = lerp(ra, rb, t);
          const c = [pts[q][0] + f.k[0] * f.len * t, pts[q][1] + f.k[1] * f.len * t, pts[q][2] + f.k[2] * f.len * t];
          const d = norm([0.25, 0.55, -0.8 * s]);
          const a0 = [c[0] + d[0] * r * 0.6, c[1] + d[1] * r * 0.6, c[2] + d[2] * r * 0.6];
          const a1 = [c[0] + d[0] * r * (2.6 + (i % 2) * 0.8), c[1] + d[1] * r * (2.6 + (i % 2) * 0.8), c[2] + d[2] * r * (2.6 + (i % 2) * 0.8)];
          tube(g, a0, a1, r * 0.32, r * 0.04, 6, [0, 1], () => spC);
        }
      }
    }
    return { b: BPALP(s), s, root, tip: pts[5], reach: Math.max(1e-4, Math.hypot(pts[5][0] - root[0], pts[5][2] - root[2])) };
  };
  // the feelers (pedipalps) beside the jaws
  const PL = Math.min(M.palp * S * Math.max(...M.legs), 0.75 * L);
  const palps = [];
  for (const s of [-1, 1]) {
    bone(BPALP(s));
    const a = 26 * DEG;
    const p0 = cephAt(Math.cos(a) * 0.95, -0.3, Math.sin(a) * s * 0.95);
    const root = [cx + (p0[0] - cx) * 0.95, yc + (p0[1] - yc) * 0.9, p0[2] * 0.95];
    if (M.raptor) {
      palps.push(raptorPalp(root, s));
      continue;
    }
    const dir = [Math.cos(14 * DEG), 0, Math.sin(14 * DEG) * s];
    const pr = legR(0) * 0.7;
    const pts = chain(root, dir, PL, PALP, legAngles(root[1], PL, PALP, PALPK, 34, pr * 0.4));
    for (let q = 0; q < 5; q++) {
      const qq = q === 4 ? 5 : q, ra = pr * LEGR[qq][0], rb = pr * LEGR[qq][1] * (q === 4 ? 1.2 : 1);
      g.fur = M.hair > 0 ? norm([pts[q + 1][0] - pts[q][0], pts[q + 1][1] - pts[q][1], pts[q + 1][2] - pts[q][2]]) : null;
      tube(g, pts[q], pts[q + 1], ra, rb, sides, [0, 0.5, 1], (t) => legCol(-1, qq, t));
      ball(g, pts[q + 1], rb, legCol(-1, qq, 1), 4);
      g.fur = null;
      if (q > 0) legHair(-1, qq, pts[q], pts[q + 1], ra, rb);
    }
    palps.push({ b: BPALP(s), s, root, tip: pts[5], reach: Math.max(1e-4, Math.hypot(pts[5][0] - root[0], pts[5][2] - root[2])) });
  }
  bone(0);

  // hairs on the body, lying back toward the rear
  const bodyHair = (count, at, nf, len, colF, hc = hairC) => {
    let made = 0, tries = 0;
    while (made < count && tries < count * 4) {
      tries++;
      let x = r1(), y = r1(), z = r1();
      const l = Math.hypot(x, y, z);
      if (l > 1 || l < 0.05) continue;
      x /= l; y /= l; z /= l;
      if (y < -0.4) continue;
      const p = at(x, y, z), n = nf(p);
      if (at === cephAt && eyes.some((e) => Math.hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]) < e.r * 1.7)) continue;
      const d = norm([n[0] * 0.55 - 0.75 + r1() * 0.25, n[1] * 0.55 + r1() * 0.2, n[2] * 0.55 + r1() * 0.25]);
      hairLine(hair, p, d, len * (0.5 + rnd()), cmix(colF(x, y, z), hc, 0.5));
      made++;
    }
  };
  if (M.hair > 0) {
    const hl = L * (tara ? 0.045 : 0.028), k = tara ? 1.5 : 1;
    bodyHair(Math.round(M.hair * 600 * k), cephAt, cephN, hl * 0.8, cephCol);
    bone(BABD);
    bodyHair(Math.round(M.hair * 1800 * k), abdAt, abdN, hl, abdCol, lk.abdHair ? C(lk.abdHair, 0.05) : hairC);
    bone(0);
  }

  // the spiny orb-weaver's six red spines, round the edge of its shell (or a spider's own list of spines:
  // [forward, sideways, length, how much they point up], each one on both sides)
  if (M.spines || M.spineList) {
    bone(BABD);
    const spC = C(M.spines || M.spineCol, 0.55), tipC = M.spineTip ? C(M.spineTip, 0.6) : spC;
    for (const [u, wv, len, lift = 0.18] of M.spineList || [[0.6, 0.8, 0.12], [0.02, 1, 0.2], [-0.72, 0.62, 0.14]]) {
      for (const s of [-1, 1]) {
        const d0 = norm([u, 0.12, wv * s]);
        const q = abdAt(d0[0], d0[1], d0[2]), n = abdN(q);
        const dir = norm([n[0], n[1] * 0.3 + lift, n[2]]);
        const a = [q[0] - dir[0] * 0.02 * L, q[1] - dir[1] * 0.02 * L, q[2] - dir[2] * 0.02 * L];
        const b = [q[0] + dir[0] * len * L, q[1] + dir[1] * len * L, q[2] + dir[2] * len * L];
        const r0 = 0.045 * L * Math.max(1, len / 0.2);
        tube(g, a, b, r0, 0.006 * L, 8, [0, 0.4, 0.7, 1], (t) => cmix(spC, tipC, sstep(0.35, 0.75, t)));
        ball(g, b, 0.006 * L, tipC, 4);
      }
    }
    bone(0);
  }
  // the long-horned orb weaver's two great horns: out of the sides of its shell, up and out, then curving back in
  // towards each other
  if (M.horns) {
    bone(BABD);
    const hc = C(lk.horn, 0.8), hc2 = C(lk.hornTip, 0.95), Lh = M.horns * L, HN = 16;
    for (const s of [-1, 1]) {
      const d0 = norm([0.05, 0.3, s]), q = abdAt(d0[0], d0[1], d0[2]);
      let p = [q[0], q[1], q[2] - 0.04 * L * s];
      const pts = [p];
      for (let i = 1; i <= HN; i++) {
        const th = (64 - 104 * (i / HN)) * DEG, st = Lh / HN;
        p = [p[0] - 0.14 * st, p[1] + Math.cos(th) * st, p[2] + Math.sin(th) * st * s];
        pts.push(p);
      }
      const rr = (i) => lerp(0.08, 0.012, i / HN) * L, hcol = (i) => cmix(hc, hc2, 0.7 * (i / HN));
      ball(g, pts[0], rr(0) * 1.1, hcol(0), 6);
      for (let i = 0; i < HN; i++) {
        tube(g, pts[i], pts[i + 1], rr(i), rr(i + 1), 10, [0, 1], (t) => hcol(i + t));
        ball(g, pts[i + 1], rr(i + 1), hcol(i + 1), 5);
      }
    }
    bone(0);
  }

  // the peacock spider's fan: a bright flap he raises and waves while he dances
  let fanPivot = null;
  if (M.fan) {
    bone(BFAN);
    const fg = g;
    const pv = abdAt(0.55, 0.65, 0);
    fanPivot = pv;
    const W = aw * 0.95, H = al * 1.05, tilt = 18 * DEG;
    const upv = [-Math.sin(tilt), Math.cos(tilt), 0], fw = [Math.cos(tilt), Math.sin(tilt), 0];
    const fanCol = (u, v) => {
      const t = (u - 0.5) * Math.PI, r = v;
      if (r > 0.93) return C('#f4f1ea', 0.3);
      if (r > 0.89) return C('#141010', 0.4);
      const band = (r * 3.1 + 0.12 * Math.cos(t * 2)) % 1;
      if (r > 0.18 && band < 0.3) return C('#2f86e8', 0.85);
      if (Math.abs(t) < 0.3 && r > 0.25 && r < 0.75) return C('#f29a3a', 0.5);
      return C('#d8431c', 0.55);
    };
    grid(fg, 30, 26, (u, v) => {
      const t = (u - 0.5) * Math.PI, r = v;
      const lat = Math.sin(t) * W * r * 1.25, vert = Math.cos(t) * H * r;
      const cup = 0.12 * H * (1 - r * r) + 0.05 * H * Math.cos(t) * r;
      return [pv[0] + upv[0] * vert + fw[0] * cup, pv[1] + upv[1] * vert + fw[1] * cup, lat];
    }, fanCol);
    bone(0);
  }

  // lift it if anything (a leg tip's rounded end) dips below the desk
  let minY = 0;
  for (let i = 0; i < g.n; i++) minY = Math.min(minY, g.f[i * STRIDE + 1]);
  const dy = Math.max(0, -minY);
  if (dy > 0) {
    const up = (G) => { for (let i = 0; i < G.n; i++) G.f[i * STRIDE + 1] += dy; };
    up(g);
    up(hair);
  }
  const lift = (p) => (p ? [p[0], p[1] + dy, p[2]] : null);

  // How much of the sky each point can see, baked in: less under the body, where the legs join it, between the
  // head and the abdomen, and close to the desk. The light from the sky is dimmed by this; the sunlight isn't.
  const blobs = [[cx, yc + dy, 0, cl / 2, ch / 2, cw / 2], [ax, ay + dy, 0, al / 2, ah / 2, aw / 2]];
  const bake = (G) => {
    for (let i = 0; i < G.n; i++) {
      const o = i * STRIDE, f = G.f;
      const x = f[o], y = f[o + 1], z = f[o + 2], nx = f[o + 3], ny = f[o + 4], nz = f[o + 5];
      let occ = 0;
      for (const [bx, by, bz, rx, ry, rz] of blobs) {
        const qx = (x - bx) / rx, qy = (y - by) / ry, qz = (z - bz) / rz, d = Math.hypot(qx, qy, qz);
        if (d < 1.03) continue;
        const wx = bx - x, wy = by - y, wz = bz - z, wl = Math.hypot(wx, wy, wz) || 1;
        occ += Math.max(0, (nx * wx + ny * wy + nz * wz) / wl) / (d * d);
      }
      const desk = 1 - 0.5 * Math.exp(-y / (0.1 * L)) * (0.6 + 0.4 * Math.max(0, -ny));
      f[o + 12] = clamp((1 - Math.min(0.75, occ * 0.85)) * desk, 0.2, 1);
    }
  };
  bake(g);
  bake(hair);

  // how far it reaches from its middle, and how tall it stands
  let rad = 0, top = 0;
  const scan = (G) => {
    for (let i = 0; i < G.n; i++) {
      const o = i * STRIDE;
      rad = Math.max(rad, Math.hypot(G.f[o], G.f[o + 2]));
      top = Math.max(top, G.f[o + 1]);
    }
  };
  scan(g);
  const rig = {
    legs: legs.map((l) => ({ ...l, root: lift(l.root), tip: lift(l.tip), knee: lift(l.knee) })),
    palps: palps.map((p) => ({ ...p, root: lift(p.root), tip: lift(p.tip) })),
    abd: lift([ax + al * 0.5, ay - ah * 0.1, 0]),
    abdTop: lift([ax, ay + ah * 0.5, 0]),
    spin: lift(spin),
    fan: lift(fanPivot),
    jaw: lift(jawPivot),
    fangs: fangs.map(lift),
    cen: lift([(cx + cl / 2 + ax - al / 2) / 2, (yc + ay) / 2, 0]),
    yc: yc + dy, ch, cw, aw, foot: [ax - al * 0.5, cx + cl * 0.5, Math.max(cw, aw) * 0.5],
  };
  return { g, hair, rig, rad, top, L, watch: jumper, face: lift(face) };
}

/* ---------- things the spiders make and use when they show what they do ---------- */
// All are drawn at unit size and placed by a matrix: silk lines, a sticky ball, a drop, an air bubble, the spitting
// spider's zigzag glue, the ogre-faced spider's net, a puff of itchy hairs, a heap of sand, a wrapped-up insect,
// a tiny flat orb web and the soft shadow under a spider. On the silk lines, uv.x is the order they're laid down in.
export function buildProps() {
  const rnd = seeded(4242);
  const silk = C('#f3f1ec', 0.3);
  const line = new Geo(true);
  line.line(line.v(0, 0, 0, 1, 0, 0, silk, 0), line.v(1, 0, 0, 1, 0, 0, silk, 0));
  const ballG = new Geo();
  blob(ballG, 14, 28, (x, y, z) => [x, y, z], () => C('#ffffff', 1));
  const wrapG = new Geo();
  blob(wrapG, 14, 28, (x, y, z) => [x, y, z], (x, y, z) => cmix(C('#f4f1ea', 0.2), C('#cfc8b8', 0.15), noise3(x * 5, y * 5, z * 9) * 0.7));
  const seg = (G, a, b, ua, ub, c = silk) => {
    const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    G.line(G.v(a[0], a[1], a[2], d[0], d[1], d[2], c, ua), G.v(b[0], b[1], b[2], d[0], d[1], d[2], c, ub));
  };
  // two strands of glue, zigzagging wider as they go (x is away from the spider)
  const zig = new Geo(true);
  for (const j of [-1, 1]) {
    let prev = null;
    for (let i = 0; i <= 18; i++) {
      const x = i / 18, z = (i % 2 ? 0.5 : -0.5) * (0.35 + 0.65 * x) + j * 0.05;
      const p = [x, 0, z];
      if (prev) seg(zig, prev, p, (i - 1) / 18, i / 18, C('#f6f2e6', 0.5));
      prev = p;
    }
  }
  // a stretchy net, as a grid of woolly silk
  const net = new Geo(true);
  for (let i = 0; i <= 8; i++) seg(net, [i / 8, 0, 0], [i / 8, 0, 1], 0, 0, C('#e8eef4', 0.3));
  for (let j = 0; j <= 6; j++) seg(net, [0, 0, j / 6], [1, 0, j / 6], 0, 0, C('#e8eef4', 0.3));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) seg(net, [i / 8, 0, j / 6], [(i + 1) / 8, 0, (j + 1) / 6], 0, 0, C('#dfe6ee', 0.3));
  // a cloud of tiny hairs
  const puff = new Geo(true);
  for (let i = 0; i < 320; i++) {
    let x, y, z;
    do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
    const d = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), l = 0.04 + rnd() * 0.08;
    seg(puff, [x, y, z], [x + d[0] * l, y + d[1] * l, z + d[2] * l], 0, 0, C('#efe6d6', 0.1));
  }
  // a low heap of sand, flat underneath
  const mound = new Geo();
  blob(mound, 20, 40, (x, y, z) => {
    const r = Math.hypot(x, z), bump = 1 + 0.08 * (noise3(x * 4, 1, z * 4) - 0.5);
    return [x * bump, y > 0 ? y * (1 - 0.15 * r) * bump : y * 0.03, z * bump];
  }, (x, y, z) => cmix(C('#d6b483', 0.04), C('#a98552', 0.04), noise3(x * 30, y * 30, z * 30)));
  // a small flat orb web: the spokes first, then the spiral, laid down in that order
  const web = new Geo(true), NS = 22;
  for (let i = 0; i < NS; i++) {
    const a = (i / NS) * TAU + (rnd() - 0.5) * 0.08;
    seg(web, [Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04], [Math.cos(a), 0, Math.sin(a)], (i / NS) * 0.3, (i / NS) * 0.3);
  }
  const turns = 14, steps = turns * NS;
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const a = (i / NS) * TAU, r = 0.94 - (i / steps) * 0.78;
    const p = [Math.cos(a) * r, 0, Math.sin(a) * r];
    if (prev) seg(web, prev, p, 0.3 + ((i - 1) / steps) * 0.7, 0.3 + (i / steps) * 0.7);
    prev = p;
  }
  // the soft shadow: a square on the desk; the shader makes it a soft round patch
  const shade = new Geo();
  face(shade, [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, 1, 0], [0, 0, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  return { line, ball: ballG, wrap: wrapG, zig, net, puff, mound, web, shade };
}

/* ---------- the living room ---------- */
// lay: { top, deskL, deskZ0, deskZ1, rowX0, rowLen, tapeZ }
export function buildRoom(lay) {
  const out = [];
  const add = (mat = {}) => {
    const geo = new Geo();
    out.push({ geo, mat });
    return geo;
  };
  const fur = add({ detail: 0.3, detS: [0.8, 0.8] });
  const trim = add({ detail: 0.25, detS: [0.8, 0.8], cast: false });
  const walls = add({ detail: 0.55, detS: [0.5, 0.5], cast: false });
  const floor = add({ tex: 'floor', uvs: [1 / 200, 1 / 200], detail: 0.6, detS: [0.3, 3], cast: false });
  const rug = add({ tex: 'rug', detail: 0.9, detS: [1, 1], cast: false });
  const wood = add({ tex: 'wood', uvs: [1 / 124, 1 / 70], detail: 1, detS: [0.3, 3] });
  const view = add({ mode: 3, tex: 'outside', emit: 1.35, cast: false });
  const glow = add({ mode: 3, emit: 1.6, cast: false });
  const art0 = add({ tex: 'art0', cast: false }), art1 = add({ tex: 'art1', cast: false });
  const tape = add({ mode: 1, cast: false });
  const T = lay.top, x0 = -lay.deskL / 2, x1 = lay.deskL / 2, z0 = lay.deskZ0, z1 = lay.deskZ1;
  const white = C('#ffffff', 0.3);

  // floor, walls, ceiling
  face(floor, [[-RX, 0, -RZ], [RX, 0, -RZ], [RX, 0, RZ], [-RX, 0, RZ]], [0, 1, 0], white, [[-RX, -RZ], [RX, -RZ], [RX, RZ], [-RX, RZ]]);
  const wb = C('#b3bfa9', 0.03), ws = C('#e7e0d3', 0.03), wf = C('#ded6c7', 0.03), ceil = C('#f2f0ea', 0.02);
  face(walls, [[-RX, 0, -RZ], [RX, 0, -RZ], [RX, RH, -RZ], [-RX, RH, -RZ]], [0, 0, 1], wb, [[-RX, 0], [RX, 0], [RX, RH], [-RX, RH]]);
  face(walls, [[-RX, 0, RZ], [RX, 0, RZ], [RX, RH, RZ], [-RX, RH, RZ]], [0, 0, -1], wf, [[-RX, 0], [RX, 0], [RX, RH], [-RX, RH]]);
  face(walls, [[RX, 0, -RZ], [RX, 0, RZ], [RX, RH, RZ], [RX, RH, -RZ]], [-1, 0, 0], ws, [[-RZ, 0], [RZ, 0], [RZ, RH], [-RZ, RH]]);
  face(walls, [[-RX, RH, -RZ], [RX, RH, -RZ], [RX, RH, RZ], [-RX, RH, RZ]], [0, -1, 0], ceil, [[-RX, -RZ], [RX, -RZ], [RX, RZ], [-RX, RZ]]);
  // the left wall has a big window in it
  const WZ0 = -150, WZ1 = 40, WY0 = 86, WY1 = 226, RD = 18;
  const lw = (za, zb, ya, yb) => face(walls, [[-RX, ya, za], [-RX, ya, zb], [-RX, yb, zb], [-RX, yb, za]], [1, 0, 0], ws, [[za, ya], [zb, ya], [zb, yb], [za, yb]]);
  lw(-RZ, RZ, 0, WY0);
  lw(-RZ, RZ, WY1, RH);
  lw(-RZ, WZ0, WY0, WY1);
  lw(WZ1, RZ, WY0, WY1);
  face(walls, [[-RX - RD, WY1, WZ0], [-RX, WY1, WZ0], [-RX, WY1, WZ1], [-RX - RD, WY1, WZ1]], [0, -1, 0], ws, [[0, WZ0], [RD, WZ0], [RD, WZ1], [0, WZ1]]);
  face(walls, [[-RX - RD, WY0, WZ0], [-RX, WY0, WZ0], [-RX, WY1, WZ0], [-RX - RD, WY1, WZ0]], [0, 0, 1], ws, [[0, WY0], [RD, WY0], [RD, WY1], [0, WY1]]);
  face(walls, [[-RX - RD, WY0, WZ1], [-RX, WY0, WZ1], [-RX, WY1, WZ1], [-RX - RD, WY1, WZ1]], [0, 0, -1], ws, [[0, WY0], [RD, WY0], [RD, WY1], [0, WY1]]);
  face(view, [[-RX - 90, -40, RZ + 100], [-RX - 90, -40, -RZ - 140], [-RX - 90, 340, -RZ - 140], [-RX - 90, 340, RZ + 100]], [1, 0, 0], C('#ffffff'), [[0, 1], [1, 1], [1, 0], [0, 0]]);
  const frameC = C('#f5f3ee', 0.25), fx0 = -RX - 12, fx1 = -RX - 7, zm = (WZ0 + WZ1) / 2;
  box(trim, fx0, WY0, WZ0, fx1, WY0 + 6, WZ1, frameC);
  box(trim, fx0, WY1 - 6, WZ0, fx1, WY1, WZ1, frameC);
  box(trim, fx0, WY0, WZ0, fx1, WY1, WZ0 + 6, frameC);
  box(trim, fx0, WY0, WZ1 - 6, fx1, WY1, WZ1, frameC);
  box(trim, fx0, WY0, zm - 3, fx1, WY1, zm + 3, frameC);
  box(trim, fx0, 176, WZ0, fx1, 181, WZ1, frameC);
  box(trim, -RX - RD, WY0 - 4, WZ0 - 8, -RX + 7, WY0, WZ1 + 8, frameC);
  const curtainC = C('#6a8e88', 0.04);
  const curtain = (za, zb) => grid(trim, 36, 12, (u, v) => [-RX + 9 + 3.2 * Math.sin(u * TAU * 3) + v * 1.5, lerp(237, 12, v), lerp(za, zb, u)], () => curtainC);
  curtain(WZ0 - 54, WZ0 - 6);
  curtain(WZ1 + 6, WZ1 + 54);
  tube(trim, [-RX + 9, 241, WZ0 - 64], [-RX + 9, 241, WZ1 + 64], 1.2, 1.2, 8, [0, 1], () => C('#3a3430', 0.5));
  // skirting boards
  const sk = C('#f4f2ec', 0.2);
  box(trim, -RX, 0, -RZ, RX, 10, -RZ + 1.5, sk);
  box(trim, -RX, 0, RZ - 1.5, RX, 10, RZ, sk);
  box(trim, RX - 1.5, 0, -RZ, RX, 10, RZ, sk);
  box(trim, -RX, 0, -RZ, -RX + 1.5, 10, WZ0, sk);
  box(trim, -RX, 0, WZ0, -RX + 1.5, 10, RZ, sk);
  // a lamp hanging from the ceiling over the back of the sofa (out of the way of the view of the whole desk)
  const hz = 262;
  tube(trim, [0, RH, hz], [0, 224, hz], 0.4, 0.4, 6, [0, 1], () => C('#2a2622', 0.3));
  tube(trim, [0, 224, hz], [0, 206, hz], 8, 23, 28, [0, 0.5, 1], () => C('#e8e0cf', 0.25));
  disc(glow, [0, 207, hz], [0, -1, 0], 21, C('#fff2d6'), 28);

  // the desk: a long maple top on tapered legs
  const dt = 3.6, top0 = T - dt, wc = C('#ffffff', 0.32);
  for (let x = x0; x < x1 - 1e-6; x += 10) {
    for (let z = z0; z < z1 - 1e-6; z += 10) {
      const xe = Math.min(x + 10, x1), ze = Math.min(z + 10, z1);
      const ids = [[x, z], [xe, z], [xe, ze], [x, ze]].map(([px, pz]) => wood.v(px, T, pz, 0, 1, 0, wc, px - x0, pz - z0, px - x, pz - z));
      wood.quad(ids[0], ids[1], ids[2], ids[3]);
    }
  }
  const dl = x1 - x0;
  face(wood, [[x0, top0, z1], [x1, top0, z1], [x1, T, z1], [x0, T, z1]], [0, 0, 1], wc, [[0, 70 - dt], [dl, 70 - dt], [dl, 70], [0, 70]]);
  face(wood, [[x0, top0, z0], [x1, top0, z0], [x1, T, z0], [x0, T, z0]], [0, 0, -1], wc, [[0, dt], [dl, dt], [dl, 0], [0, 0]]);
  face(wood, [[x0, top0, z0], [x0, top0, z1], [x0, T, z1], [x0, T, z0]], [-1, 0, 0], wc, [[0, 0], [70, 0], [70, dt], [0, dt]]);
  face(wood, [[x1, top0, z0], [x1, top0, z1], [x1, T, z1], [x1, T, z0]], [1, 0, 0], wc, [[0, 0], [70, 0], [70, dt], [0, dt]]);
  face(wood, [[x0, top0, z0], [x1, top0, z0], [x1, top0, z1], [x0, top0, z1]], [0, -1, 0], wc, [[0, 0], [dl, 0], [dl, 70], [0, 70]]);
  const ai = 5, ay0 = top0 - 9;
  box(wood, x0 + ai, ay0, z1 - ai - 2, x1 - ai, top0, z1 - ai, wc);
  box(wood, x0 + ai, ay0, z0 + ai, x1 - ai, top0, z0 + ai + 2, wc);
  box(wood, x0 + ai, ay0, z0 + ai, x0 + ai + 2, top0, z1 - ai, wc);
  box(wood, x1 - ai - 2, ay0, z0 + ai, x1 - ai, top0, z1 - ai, wc);
  for (const lx of [x0 + ai + 3, 0, x1 - ai - 3]) for (const lz of [z0 + ai + 3, z1 - ai - 3]) taperLeg(wood, lx, lz, top0, 0, 5.5, 3.2, wc);

  // the tape measure along the front of the desk, with its metal hook at 0 and its case at the far end
  const tz = lay.tapeZ, tx0 = lay.rowX0, tx1 = lay.rowX0 + lay.rowLen, ty = T + 0.012, tc = C('#f2c21a', 0.45);
  for (let x = tx0; x < tx1 - 1e-6; x += 5) {
    const xe = Math.min(x + 5, tx1);
    const ids = [[x, tz], [xe, tz], [xe, tz + 2.5], [x, tz + 2.5]].map(([px, pz]) => tape.v(px, ty, pz, 0, 1, 0, tc, px - tx0, pz - tz));
    tape.quad(ids[0], ids[1], ids[2], ids[3]);
  }
  const metal = C('#bdbdb5', 0.85), blackC = C('#1c1c1e', 0.3);
  box(fur, tx0 - 0.08, T, tz - 0.05, tx0, T + 0.85, tz + 2.55, metal);
  box(fur, tx0, ty, tz + 0.2, tx0 + 1.6, ty + 0.025, tz + 2.3, metal);
  rbox(fur, tx1 + 3.9, T + 3.6, tz + 1.25, 3.9, 3.6, 2.0, (x, y, z) => (Math.abs(z) > 0.72 ? blackC : C('#f0b41c', 0.45)), 0.35, 12);
  box(fur, tx1 + 2.2, T + 7.05, tz + 0.7, tx1 + 4.4, T + 7.6, tz + 1.8, blackC);

  // things on the desk: books and a mug of pencils at the back left, a lamp at the back right
  const book = (bx, by, bz, w, h, d, col) => {
    box(fur, bx, by, bz, bx + w, by + 0.25, bz + d, col);
    box(fur, bx, by + h - 0.25, bz, bx + w, by + h, bz + d, col);
    box(fur, bx + 0.2, by + 0.25, bz + 0.2, bx + w - 0.2, by + h - 0.25, bz + d, C('#efe8d6', 0.05));
    box(fur, bx, by, bz, bx + w, by + h, bz + 0.25, col);
  };
  book(x0 + 8, T, z0 + 5, 24, 3, 17, C('#2f4f6e', 0.15));
  book(x0 + 9.5, T + 3, z0 + 6, 21, 2.4, 15, C('#a8442e', 0.15));
  const mx = x0 + 46, mz = z0 + 14, mugC = C('#e9e5dc', 0.6);
  tube(fur, [mx, T, mz], [mx, T + 9.5, mz], 4.2, 4.2, 28, [0, 1], () => mugC);
  tube(fur, [mx, T + 9.5, mz], [mx, T + 0.8, mz], 3.8, 3.8, 28, [0, 1], () => cmul(mugC, 0.8));
  disc(fur, [mx, T + 0.8, mz], [0, 1, 0], 3.8, cmul(mugC, 0.6), 28);
  const handle = (k) => {
    const a = (k / 8) * Math.PI - Math.PI / 2;
    return [mx + 4 + Math.cos(a) * 2.4, T + 4.75 + Math.sin(a) * 2.9, mz];
  };
  for (let k = 0; k < 8; k++) tube(fur, handle(k), handle(k + 1), 0.55, 0.55, 8, [0, 1], () => mugC);
  for (const [dx, dz, col, tilt] of [[-1.2, -0.8, '#e8b830', 0.18], [1, 0.6, '#3a7ac8', -0.14], [0.2, 1.3, '#c83a3a', 0.08]]) {
    const a = [mx + dx, T + 1, mz + dz], b = [mx + dx + tilt * 16, T + 17, mz + dz + tilt * 6];
    tube(fur, a, b, 0.38, 0.38, 6, [0, 1], () => C(col, 0.4));
    tube(fur, b, [b[0] + tilt * 1.6, b[1] + 1.6, b[2] + tilt * 0.6], 0.38, 0.05, 6, [0, 1], () => C('#e0c49a', 0.1));
  }
  const lx = x1 - 22, lz = z0 + 12, lampC = C('#2f4a40', 0.55);
  cylY(fur, lx, T, lz, 8.5, 8, 2, 28, lampC);
  const j1 = [lx + 2, T + 30, lz + 4], j2 = [lx - 14, T + 36, lz + 16];
  tube(fur, [lx, T + 2, lz], j1, 0.9, 0.9, 10, [0, 1], () => metal);
  ball(fur, j1, 1.4, lampC, 6);
  tube(fur, j1, j2, 0.9, 0.9, 10, [0, 1], () => metal);
  tube(fur, j2, [j2[0] - 1.5, j2[1] - 11, j2[2] + 1.5], 2.5, 8, 24, [0, 0.4, 1], () => lampC);

  // the sofa against the front wall, facing the desk
  const sofa = C('#56698a', 0.05), sofa2 = C('#5e7396', 0.05), legW = C('#3a2a1e', 0.3);
  const sx0 = -105, sx1 = 105, sz0 = 196, sz1 = 290;
  box(fur, sx0 + 2, 12, sz0 + 2, sx1 - 2, 40, sz1 - 2, sofa);
  for (const [px, pz] of [[sx0 + 8, sz0 + 8], [sx1 - 8, sz0 + 8], [sx0 + 8, sz1 - 8], [sx1 - 8, sz1 - 8]]) cylY(fur, px, 0, pz, 2.2, 2.8, 12, 10, legW);
  for (let k = 0; k < 3; k++) rbox(fur, sx0 + 20 + 56.7 * (k + 0.5), 46, (sz0 + 4 + sz1 - 26) / 2, 27.6, 7.5, (sz1 - 26 - sz0 - 4) / 2, sofa2, 0.32, 12);
  for (let k = 0; k < 3; k++) rbox(fur, sx0 + 20 + 56.7 * (k + 0.5), 70, sz1 - 15, 27.2, 19, 9, sofa2, 0.4, 12);
  box(fur, sx0 + 2, 40, sz1 - 8, sx1 - 2, 88, sz1 - 2, sofa);
  rbox(fur, sx0 + 10, 42, (sz0 + sz1) / 2, 10, 30, (sz1 - sz0) / 2, sofa, 0.3, 12);
  rbox(fur, sx1 - 10, 42, (sz0 + sz1) / 2, 10, 30, (sz1 - sz0) / 2, sofa, 0.3, 12);
  rbox(fur, sx0 + 38, 66, sz1 - 30, 15, 15, 5, C('#d6a23c', 0.05), 0.55, 10);
  rbox(fur, sx1 - 40, 64, sz1 - 30, 14, 14, 5, C('#b45a3a', 0.05), 0.55, 10);
  // a rug and a low table
  face(rug, [[-130, 0.4, -40], [130, 0.4, -40], [130, 0.4, 140], [-130, 0.4, 140]], [0, 1, 0], C('#ffffff', 0.02), [[0, 0], [1, 0], [1, 1], [0, 1]], [[-130, -40], [130, -40], [130, 140], [-130, 140]]);
  const tw = C('#6b4a32', 0.35);
  box(fur, -55, 38, 40, 55, 42, 98, tw);
  for (const [px, pz] of [[-50, 45], [50, 45], [-50, 93], [50, 93]]) cylY(fur, px, 0, pz, 1.6, 2.2, 38, 10, tw);
  book(-30, 42, 55, 22, 2.2, 16, C('#3f6b4a', 0.15));
  tube(fur, [22, 42, 70], [22, 51, 70], 4, 4, 24, [0, 1], () => C('#c8643a', 0.6));
  // an armchair on the right
  const arm = C('#b0643e', 0.05), ax0 = 205, ax1 = 280, az0 = 10, az1 = 90;
  box(fur, ax0 + 4, 10, az0 + 4, ax1 - 4, 38, az1 - 4, arm);
  for (const [px, pz] of [[ax0 + 8, az0 + 8], [ax1 - 8, az0 + 8], [ax0 + 8, az1 - 8], [ax1 - 8, az1 - 8]]) cylY(fur, px, 0, pz, 2, 2.5, 10, 10, legW);
  rbox(fur, (ax0 + ax1) / 2 - 6, 44, (az0 + az1) / 2, 28, 7, 28, cmul(arm, 1.08), 0.32, 12);
  rbox(fur, ax1 - 9, 66, (az0 + az1) / 2, 9, 30, 38, arm, 0.35, 12);
  rbox(fur, (ax0 + ax1) / 2, 44, az0 + 7, 36, 20, 7, arm, 0.35, 12);
  rbox(fur, (ax0 + ax1) / 2, 44, az1 - 7, 36, 20, 7, arm, 0.35, 12);
  // a bookshelf on the right wall, past the armchair (out of the way of the view of the whole desk)
  const shelfC = C('#ece7dc', 0.15), sxa = RX - 44, sxb = RX - 8, sza = 100, szb = 240;
  box(fur, sxa, 0, sza, sxb, 200, sza + 2, shelfC);
  box(fur, sxa, 0, szb - 2, sxb, 200, szb, shelfC);
  box(fur, sxb - 1.5, 0, sza, sxb, 200, szb, shelfC);
  const brnd = seeded(91), bookCols = ['#8a3a32', '#2f4f6e', '#d9b25a', '#3f6b4a', '#c8c0b0', '#6a4a7a', '#b8643a', '#2a2a2e', '#e0d6c0', '#5a7a8a'];
  for (let s = 0; s < 5; s++) {
    const sy = 4 + s * 39;
    box(fur, sxa, sy - 2, sza, sxb, sy, szb, shelfC);
    let z = sza + 3;
    while (z < szb - 8 && s < 4) {
      const bw = 2 + brnd() * 3.5, bh = 20 + brnd() * 12, bd = 20 + brnd() * 8;
      if (brnd() < 0.12) { z += 6; continue; }
      box(fur, sxb - 2 - bd, sy, z, sxb - 2, sy + bh, z + bw, C(bookCols[(brnd() * bookCols.length) | 0], 0.12));
      z += bw + 0.3;
    }
  }
  cylY(fur, RX - 26, 160, 170, 6, 7, 14, 20, C('#3a6a7a', 0.6));
  // a big plant in the back left corner
  const pot = C('#c07a50', 0.2), PX = -RX + 38;
  cylY(fur, PX, 0, -258, 19, 24, 42, 28, pot);
  disc(fur, [PX, 41.5, -258], [0, 1, 0], 22.5, C('#3a2a1e', 0.02), 28);
  const prnd = seeded(13);
  for (let k = 0; k < 16; k++) {
    const a = prnd() * TAU, h = 70 + prnd() * 80, lean = 10 + prnd() * 30;
    const base = [PX, 40, -258], tip = [PX + Math.cos(a) * lean, 40 + h, -258 + Math.sin(a) * lean];
    tube(fur, base, tip, 0.6, 0.4, 6, [0, 1], () => C('#4f6a3a', 0.1));
    const lc = C(['#3e7a3c', '#2f6a32', '#4f8a44'][k % 3], 0.35), out = [Math.cos(a), 0, Math.sin(a)];
    grid(fur, 6, 10, (u, v) => {
      const wdt = Math.sin(v * Math.PI) * 11 * (u - 0.5) * 2;
      const len = v * 32, droop = v * v * 10;
      return [tip[0] + out[0] * len - out[2] * wdt, tip[1] + v * 8 - droop + Math.abs(wdt) * 0.15, tip[2] + out[2] * len + out[0] * wdt];
    }, (u) => (Math.abs(u - 0.5) < 0.06 ? cmul(lc, 1.4) : lc));
  }
  // a floor lamp by the sofa
  const lampW = C('#2a2a2a', 0.4);
  cylY(fur, 150, 0, 262, 15, 15, 2.5, 24, lampW);
  tube(fur, [150, 2.5, 262], [150, 160, 262], 1.3, 1.3, 10, [0, 1], () => lampW);
  tube(fur, [150, 158, 262], [150, 188, 262], 22, 15, 32, [0, 0.5, 1], () => C('#efe6d2', 0.05));
  disc(glow, [150, 160, 262], [0, -1, 0], 20, C('#fff0d0'), 28);
  // two paintings over the desk and a clock on the right wall
  const frame = C('#2a2420', 0.3), mat = C('#f2efe8', 0.05);
  const picture = (g, cx0, cy0, w, h) => {
    const zw = -RZ;
    box(trim, cx0 - w / 2 - 3, cy0 - h / 2 - 3, zw, cx0 + w / 2 + 3, cy0 + h / 2 + 3, zw + 2.5, frame);
    face(trim, [[cx0 - w / 2, cy0 - h / 2, zw + 2.6], [cx0 + w / 2, cy0 - h / 2, zw + 2.6], [cx0 + w / 2, cy0 + h / 2, zw + 2.6], [cx0 - w / 2, cy0 + h / 2, zw + 2.6]], [0, 0, 1], mat, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const m = 5;
    face(g, [[cx0 - w / 2 + m, cy0 - h / 2 + m, zw + 2.7], [cx0 + w / 2 - m, cy0 - h / 2 + m, zw + 2.7], [cx0 + w / 2 - m, cy0 + h / 2 - m, zw + 2.7], [cx0 - w / 2 + m, cy0 + h / 2 - m, zw + 2.7]], [0, 0, 1], C('#ffffff', 0.1), [[0, 1], [1, 1], [1, 0], [0, 0]]);
  };
  picture(art0, -70, 168, 76, 56);
  picture(art1, 60, 164, 56, 70);
  tube(trim, [RX, 190, 60], [RX - 3, 190, 60], 17, 17, 32, [0, 1], () => C('#2a2a2a', 0.4));
  disc(trim, [RX - 3, 190, 60], [-1, 0, 0], 15.5, C('#f6f4ee', 0.3), 32);
  box(trim, RX - 3.6, 189.4, 52, RX - 3.2, 190.6, 60, C('#1a1a1a', 0.3));
  box(trim, RX - 3.8, 190, 59.5, RX - 3.4, 201, 60.5, C('#1a1a1a', 0.3));
  return out;
}
