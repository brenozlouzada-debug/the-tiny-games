// hex.js — Hex Drop. Four round floors of hexagon tiles hang over a glowing goo. Every tile anyone stands on
// flashes, shakes and drops away, so keep moving! Fall through a hole and you land on the floor below; miss the
// last floor and you splash into the goo. Three computer players run and jump with you: be the last one standing.
// Drawn in real 3D with plain WebGL 2 and no libraries: one tile shape drawn hundreds of times, a shadow map from
// the sun, a sky with drifting clouds, and the 2D canvas on top for the labels, the joystick and the Jump button.
import { Game, TAU, clamp, lerp, rand } from './kit.js';
import { Stick, keyVec } from './sim.js';

const S3 = Math.sqrt(3);
const RAD = 10.4; // the floors are round: every hexagon whose middle is this close to the centre
const FLOORS = 4;
const GAP = 5.2; // how far apart the floors are
const TOPY = (f) => -f * GAP; // the top of floor f (0 is the highest)
const GOO = TOPY(FLOORS - 1) - 6;
const THICK = 0.42;
const WARN = 0.6; // a touched tile flashes this long, then drops
const G = 32; // gravity
const JUMP = 11.4;
const RUN = 6;
const FOOT = 0.24; // how far from a player's middle their feet still hold them up
const BUMP = 0.36; // players bump into each other at twice this
const FLOOR_RGB = ['#22d3ee', '#f040b8', '#ffd02a', '#86e62e']; // cyan, magenta, yellow, lime
const PLAYERS = [
  { name: 'You', rgb: '#ff8a1e' },
  { name: 'Bo', rgb: '#3d6bff', react: 0.15, err: 0.22, slip: 0.015, speed: 0.96 },
  { name: 'Vi', rgb: '#a05cff', react: 0.2, err: 0.42, slip: 0.035, speed: 0.93 },
  { name: 'Rio', rgb: '#ff4d6a', react: 0.27, err: 0.65, slip: 0.06, speed: 0.9 },
];
const NQ = 12, SPAN = NQ * 2 + 1;
const cell = (q, r) => (q + NQ) * SPAN + (r + NQ);
const SH = 1024; // shadow map size
const SUN = (() => {
  const l = Math.hypot(0.42, 1, 0.3);
  return [0.42 / l, 1 / l, 0.3 / l];
})();
const HOR = [0.8, 0.9, 1.0]; // the colour of the sky at the horizon, which the far distance fades into

const lin = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2));
};
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ORD = ['1st', '2nd', '3rd', '4th'];

// the hexagon (q, r) a point on a floor is in (tiles have a point at the front and back)
function hexAt(x, z) {
  const qf = (S3 / 3) * x - z / 3, rf = (2 / 3) * z, sf = -qf - rf;
  let q = Math.round(qf), r = Math.round(rf);
  const s = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return [q, r];
}
const RING = Array.from({ length: 6 }, (_, k) => [Math.cos(k * TAU / 6 + 0.52), Math.sin(k * TAU / 6 + 0.52)]);

/* ---------- small matrix helpers (column-major, like WebGL) ---------- */
const M4 = () => new Float32Array(16);
function persp(o, fy, asp, n, f) {
  const t = 1 / Math.tan(fy / 2);
  o.fill(0);
  o[0] = t / asp;
  o[5] = t;
  o[10] = (f + n) / (n - f);
  o[11] = -1;
  o[14] = (2 * f * n) / (n - f);
  return o;
}
function ortho(o, l, r, b, t, n, f) {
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
function look(o, e, a) {
  let zx = e[0] - a[0], zy = e[1] - a[1], zz = e[2] - a[2];
  let l = Math.hypot(zx, zy, zz) || 1;
  zx /= l; zy /= l; zz /= l;
  let xx = zz, xy = 0, xz = -zx; // up × z with up = (0, 1, 0)
  l = Math.hypot(xx, xz) || 1;
  xx /= l; xz /= l;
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
function mul(a, b, o) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return o;
}
// turned by yaw (round the up axis), then leaned forward by pitch, then stretched by sx, sy, sz
function place(o, x, y, z, yaw, pitch, sx, sy, sz) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  o[0] = c * sx; o[1] = 0; o[2] = -s * sx; o[3] = 0;
  o[4] = s * sp * sy; o[5] = cp * sy; o[6] = c * sp * sy; o[7] = 0;
  o[8] = s * cp * sz; o[9] = -sp * sz; o[10] = c * cp * sz; o[11] = 0;
  o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
  return o;
}

/* ---------- the shapes ---------- */
// one tile: a flat top with a thin dark line round it, a bevel, the sides and the bottom. 8 floats a corner:
// position, normal, how light the part is, and how far across the top it is (for the line round the edge)
function tileGeo() {
  const v = [], ix = [];
  const K1 = 0.86, K2 = 0.955, B = 0.09;
  const ang = (j) => Math.PI / 6 + (j % 6) * Math.PI / 3;
  const add = (x, y, z, nx, ny, nz, sh, e) => {
    v.push(x, y, z, nx, ny, nz, sh, e);
    return v.length / 8 - 1;
  };
  const c = add(0, 0, 0, 0, 1, 0, 1, 0);
  const top = [];
  for (let j = 0; j < 6; j++) top.push(add(Math.cos(ang(j)) * K1, 0, Math.sin(ang(j)) * K1, 0, 1, 0, 1, 1));
  for (let j = 0; j < 6; j++) ix.push(c, top[(j + 1) % 6], top[j]);
  const bl = Math.hypot(B, (K2 - K1) * 0.866), bh = B / bl, bv = ((K2 - K1) * 0.866) / bl;
  for (let j = 0; j < 6; j++) {
    const a0 = ang(j), a1 = ang(j + 1), m = (a0 + a1) / 2, nx = Math.cos(m), nz = Math.sin(m);
    // bevel
    const p0 = add(Math.cos(a0) * K1, 0, Math.sin(a0) * K1, nx * bh, bv, nz * bh, 0.84, -1);
    const p1 = add(Math.cos(a1) * K1, 0, Math.sin(a1) * K1, nx * bh, bv, nz * bh, 0.84, -1);
    const p2 = add(Math.cos(a1) * K2, -B, Math.sin(a1) * K2, nx * bh, bv, nz * bh, 0.84, -1);
    const p3 = add(Math.cos(a0) * K2, -B, Math.sin(a0) * K2, nx * bh, bv, nz * bh, 0.84, -1);
    ix.push(p0, p1, p2, p0, p2, p3);
    // side
    const s0 = add(Math.cos(a0) * K2, -B, Math.sin(a0) * K2, nx, 0, nz, 0.68, -1);
    const s1 = add(Math.cos(a1) * K2, -B, Math.sin(a1) * K2, nx, 0, nz, 0.68, -1);
    const s2 = add(Math.cos(a1) * K2, -THICK, Math.sin(a1) * K2, nx, 0, nz, 0.68, -1);
    const s3 = add(Math.cos(a0) * K2, -THICK, Math.sin(a0) * K2, nx, 0, nz, 0.68, -1);
    ix.push(s0, s1, s2, s0, s2, s3);
  }
  const bc = add(0, -THICK, 0, 0, -1, 0, 0.55, -1);
  const bot = [];
  for (let j = 0; j < 6; j++) bot.push(add(Math.cos(ang(j)) * K2, -THICK, Math.sin(ang(j)) * K2, 0, -1, 0, 0.55, -1));
  for (let j = 0; j < 6; j++) ix.push(bc, bot[j], bot[(j + 1) % 6]);
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}

// a shape made of egg-like blobs. 10 floats a corner: position, normal, colour and whether it takes the player's colour
function blobs(parts) {
  const v = [], ix = [];
  for (const [cx, cy, cz, rx, ry, rz, col, tint, seg = 16, rings = 11] of parts) {
    const base = v.length / 10;
    for (let i = 0; i <= rings; i++) {
      const th = (i / rings) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= seg; j++) {
        const ph = (j / seg) * TAU, x = st * Math.sin(ph), y = ct, z = st * Math.cos(ph);
        const nx = x / rx, ny = y / ry, nz = z / rz, nl = Math.hypot(nx, ny, nz) || 1;
        v.push(cx + x * rx, cy + y * ry, cz + z * rz, nx / nl, ny / nl, nz / nl, col[0], col[1], col[2], tint);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < seg; j++) {
        const a = base + i * (seg + 1) + j, b = a + seg + 1;
        ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}

// a ring of light lying round the goo
function torus(R, r, col, seg = 96, sides = 10) {
  const v = [], ix = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j <= sides; j++) {
      const b = (j / sides) * TAU, cb = Math.cos(b), sb = Math.sin(b);
      v.push((R + r * cb) * ca, r * sb, (R + r * cb) * sa, cb * ca, sb, cb * sa, col[0], col[1], col[2], 0);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j, b = a + sides + 1;
      ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}

/* ---------- shaders ---------- */
const VS_TILE = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec2 aInfo;
layout(location=3) in vec3 iPos;
layout(location=4) in vec3 iCol;
layout(location=5) in vec4 iFx;
uniform mat4 uVP, uLVP;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec2 vInfo; out float vFlash; out vec4 vL;
void main() {
  float cx = cos(iFx.y), sx = sin(iFx.y), cz = cos(iFx.z), sz = sin(iFx.z);
  vec3 p = aPos * iFx.w, n = aNrm;
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  n = vec3(n.x, n.y * cx - n.z * sx, n.y * sx + n.z * cx);
  p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
  n = vec3(n.x * cz - n.y * sz, n.x * sz + n.y * cz, n.z);
  vec3 w = p + iPos;
  vW = w; vN = n; vCol = iCol; vInfo = aInfo; vFlash = iFx.x;
  vL = uLVP * vec4(w, 1.0);
  gl_Position = uVP * vec4(w, 1.0);
}`;

const VS_OBJ = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 aCol;
uniform mat4 uVP, uLVP, uM;
uniform vec3 uTint;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec2 vInfo; out float vFlash; out vec4 vL;
void main() {
  vec4 w = uM * vec4(aPos, 1.0);
  vW = w.xyz; vN = mat3(uM) * aNrm; vCol = mix(aCol.rgb, aCol.rgb * uTint, aCol.a);
  vInfo = vec2(1.0, -1.0); vFlash = 0.0;
  vL = uLVP * w;
  gl_Position = uVP * w;
}`;

const FS_LIT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec3 vCol; in vec2 vInfo; in float vFlash; in vec4 vL;
uniform sampler2DShadow uSh;
uniform vec3 uSun, uEye, uFog;
uniform vec4 uCut;
uniform float uCutOn, uSpec, uEmit, uTexel, uShMin;
out vec4 o;
void main() {
  // tiles on the floors above you are cut away between the camera and you, so they never hide you
  if (uCutOn > 0.5 && vW.y > uCut.w) {
    vec3 ab = uCut.xyz - uEye;
    float t = clamp(dot(vW - uEye, ab) / dot(ab, ab), 0.0, 1.0);
    if (length(vW - (uEye + ab * t)) < 2.7) discard;
  }
  vec3 n = normalize(vN);
  vec3 c3 = vL.xyz / vL.w * 0.5 + 0.5;
  float sh = 1.0;
  if (uTexel > 0.0 && c3.x > 0.0 && c3.x < 1.0 && c3.y > 0.0 && c3.y < 1.0 && c3.z < 1.0) {
    float k = uTexel * 0.85, z = c3.z - 0.0012;
    sh = 0.25 * (texture(uSh, vec3(c3.xy + vec2(k, k), z)) + texture(uSh, vec3(c3.xy + vec2(-k, k), z))
      + texture(uSh, vec3(c3.xy + vec2(k, -k), z)) + texture(uSh, vec3(c3.xy + vec2(-k, -k), z)));
  }
  float dif = max(dot(n, uSun), 0.0);
  vec3 amb = mix(vec3(0.40, 0.30, 0.55), vec3(0.55, 0.70, 1.0), n.y * 0.5 + 0.5) * 0.62;
  vec3 base = vCol * vInfo.x;
  if (vInfo.y >= 0.0) base *= 1.0 - 0.5 * smoothstep(0.82, 0.97, vInfo.y);
  vec3 col = base * (amb + vec3(1.0, 0.95, 0.86) * dif * mix(uShMin, 1.0, sh));
  vec3 v = normalize(uEye - vW);
  col += vec3(1.0) * pow(max(dot(n, normalize(uSun + v)), 0.0), 40.0) * uSpec * (0.3 + 0.7 * sh);
  col += base * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.3;
  col += vCol * uEmit;
  col = mix(col, vec3(1.0, 1.0, 0.93), vFlash);
  col = mix(col, uFog, smoothstep(32.0, 120.0, length(uEye - vW)));
  o = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
}`;

const FS_DEPTH = `#version 300 es
precision mediump float;
void main() {}`;

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const VS_SKY = `#version 300 es
out vec2 vP;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vP = p;
  gl_Position = vec4(p, 1.0, 1.0);
}`;

const FS_SKY = `#version 300 es
precision highp float;
in vec2 vP;
uniform vec3 uR, uU, uF, uSun;
uniform vec2 uTan;
uniform float uTime;
out vec4 o;
${NOISE}
void main() {
  vec3 d = normalize(uF + uR * vP.x * uTan.x + uU * vP.y * uTan.y);
  float y = d.y;
  vec3 hor = vec3(${HOR.join(', ')});
  vec3 c = y > 0.0 ? mix(hor, vec3(0.22, 0.47, 0.96), pow(clamp(y, 0.0, 1.0), 0.55))
                   : mix(hor, vec3(0.62, 0.52, 0.9), pow(clamp(-y, 0.0, 1.0), 0.4));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 3.0 + pow(s, 14.0) * 0.22);
  if (y > 0.0) {
    vec2 q = d.xz / (y + 0.12) * 1.5 + vec2(uTime * 0.02, uTime * 0.012);
    float n = vnoise(q) * 0.55 + vnoise(q * 2.1 + 3.1) * 0.3 + vnoise(q * 4.3 + 7.0) * 0.15;
    c = mix(c, vec3(1.0), smoothstep(0.5, 0.78, n) * smoothstep(0.0, 0.2, y) * 0.85);
  }
  o = vec4(c, 1.0);
}`;

const VS_GOO = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP;
out vec3 vW;
void main() { vW = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;

const FS_GOO = `#version 300 es
precision highp float;
in vec3 vW;
uniform vec3 uEye;
uniform float uTime;
uniform vec4 uSpl[4];
out vec4 o;
${NOISE}
void main() {
  vec2 p = vW.xz;
  float r = length(p);
  float n = vnoise(p * 0.35 + vec2(uTime * 0.15, uTime * 0.1)) * 0.6 + vnoise(p * 0.9 - vec2(uTime * 0.25, -uTime * 0.2)) * 0.4;
  vec3 c = mix(vec3(0.22, 0.05, 0.40), vec3(0.70, 0.20, 0.92), smoothstep(0.35, 0.85, n));
  c += vec3(1.0, 0.55, 1.0) * smoothstep(0.025, 0.0, abs(n - 0.6)) * 0.35;
  c += vec3(0.5, 0.2, 0.6) * smoothstep(${(RAD + 5).toFixed(1)}, 0.0, r) * 0.35;
  float rr = (r - ${(RAD + 1).toFixed(1)}) * 0.9;
  c += vec3(1.0, 0.45, 0.85) * exp(-rr * rr) * 0.5;
  for (int i = 0; i < 4; i++) {
    vec4 s = uSpl[i];
    if (s.w > 0.0) {
      float a = uTime - s.z, d = (length(p - s.xy) - a * 4.0) * 2.5;
      c += vec3(1.0, 0.85, 1.0) * exp(-d * d) * max(0.0, 1.0 - a / 1.6);
    }
  }
  c = mix(c, vec3(${HOR.join(', ')}), smoothstep(30.0, 130.0, length(uEye - vW)));
  o = vec4(c, 1.0);
}`;

/* ---------- the game ---------- */
export default class HexGame extends Game {
  constructor(env) {
    super(env, { id: 'hex', bg: '#7fa8f0' });
    this.keys = new Set();
    this.stick = new Stick(56);
    this.ptrs = new Map();
    this.stickId = null;
    this.touchUI = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.VP = M4();
    this.V = M4();
    this.P = M4();
    this.LVP = M4();
    this.MM = M4();
    this.cam = { x: 0, y: 1, z: 6, yaw: 0, pitch: 0.6, d: 9 };
    this.eye = [0, 6, 14];
    this.splash = [];
    this.banner = null;
    this.count = 0;
    this.lookIdle = 9;
    this.clock = 0;
    this.broken = 0;
    this.dprCap = 2; // the most screen pixels per point we draw the 3D at (lowered on slow phones)
    this.slow = 0;
    this.lastFrame = 0;
  }

  init() {
    this.initGL();
    this.buildArena();
    this.makeChars();
    this.env.hud.set([['floor', 'Floor', '4'], ['time', 'Time', '0.0'], ['tiles', 'Tiles', '0']]);
    this.jumpBtn = {
      x: 0, y: 0, w: 92, h: 92, r: 46, quiet: true, hidden: true, color: 'rgba(255,255,255,0.22)',
      paint: (ctx) => this.paintJump(ctx),
      on: () => { this.jumpReq = 0.14; },
    };
    this.buttons = [this.jumpBtn];
    this.on(window, 'keydown', (e) => {
      if (this.env.overlay.open) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space' && !e.repeat) this.jumpReq = 0.14;
      this.keys.add(e.code);
    });
    this.on(window, 'keyup', (e) => this.keys.delete(e.code));
    this.on(window, 'blur', () => this.keys.clear());
    this.on(this.env.stage, 'pointerdown', (e) => this.pdown(e));
    this.on(window, 'pointermove', (e) => this.pmove(e));
    this.on(window, 'pointerup', (e) => this.pup(e));
    this.on(window, 'pointercancel', (e) => this.pup(e));
    this.resized();
  }

  intro() {
    if (!this.gl) {
      this.env.overlay.show({
        kicker: 'Hex Drop',
        title: 'No 3D here',
        text: 'This browser can’t draw 3D (it needs WebGL 2). Try Safari or Chrome on a newer phone, tablet or computer.',
        buttons: [{ label: 'Back to menu', primary: true, action: () => this.env.exit() }],
      });
      return;
    }
    this.showIntro({
      kicker: 'Hex Drop',
      title: 'Keep moving!',
      text: 'Four floors of hexagon tiles hang over the goo. Every tile anyone stands on flashes, shakes and drops away.',
      steps: [
        'Fall through a hole and you land on the floor below.',
        'Miss the last floor and you splash into the goo.',
        'Be the last one standing to win!',
        'Phone: drag on the left to run, tap Jump, drag on the right to look round.',
        'Keyboard: WASD or arrows to run, Space to jump, Q and E to turn.',
      ],
    });
  }

  pauseNote() { return `${this.clock.toFixed(1)} s on the tiles`; }

  /* ---------- the world ---------- */
  buildArena() {
    this.tiles = [];
    this.grid = [];
    for (let f = 0; f < FLOORS; f++) {
      const g = new Int16Array(SPAN * SPAN).fill(-1);
      const col = lin(FLOOR_RGB[f]);
      for (let q = -NQ; q <= NQ; q++) {
        for (let r = -NQ; r <= NQ; r++) {
          const x = S3 * (q + r / 2), z = 1.5 * r;
          if (Math.hypot(x, z) > RAD) continue;
          g[cell(q, r)] = this.tiles.length;
          const k = 0.92 + 0.1 * Math.random();
          this.tiles.push({ f, x, z, col: col.map((c) => c * k), st: 0, t: 0, y: 0, vy: 0, rx: 0, rz: 0, wx: rand(-1, 1), wz: rand(-1, 1) });
        }
      }
      this.grid.push(g);
    }
    this.inst = new Float32Array(this.tiles.length * 10);
  }

  resetTiles() {
    for (const t of this.tiles) {
      t.st = 0;
      t.t = 0;
      t.y = 0;
      t.vy = 0;
      t.rx = 0;
      t.rz = 0;
    }
  }

  makeChars() {
    this.chars = PLAYERS.map((P, i) => {
      const a = Math.PI / 2 + (i * TAU) / 4, x = Math.cos(a) * 3.6, z = Math.sin(a) * 3.6;
      return {
        i, name: P.name, rgb: P.rgb, tint: lin(P.rgb), x, z, y: 0, vx: 0, vz: 0, vy: 0, ground: true, floor: 0, air: 0,
        jumped: false, jumpBuf: 0, face: Math.atan2(-x, -z), walk: Math.random() * TAU, squash: 0, sv: 0, out: false, outT: 0,
        ai: P.react ? { react: P.react, err: P.err, slip: P.slip, speed: P.speed, t: rand(0, 0.3), dir: Math.atan2(-x, -z) + rand(-1.6, 1.6) } : null,
      };
    });
  }

  tileAt(f, x, z) {
    const [q, r] = hexAt(x, z);
    if (q < -NQ || q > NQ || r < -NQ || r > NQ) return -1;
    return this.grid[f][cell(q, r)];
  }

  solidAt(f, x, z) {
    const i = this.tileAt(f, x, z);
    return i >= 0 && this.tiles[i].st < 2 ? i : -1;
  }

  // the tile holding up feet at (x, z) on floor f, or -1: the one under the middle, or else one the edge of the
  // feet is still on. That tile starts to flash when trig is set
  support(f, x, z, trig, who) {
    let found = this.solidAt(f, x, z);
    if (found < 0) {
      let far = 1;
      for (const [a, b] of RING) {
        const i = this.solidAt(f, x + a * FOOT, z + b * FOOT);
        if (i < 0) continue;
        // the tile whose middle is nearest
        const t = this.tiles[i], d = Math.hypot(t.x - x, t.z - z);
        if (found < 0 || d < far) {
          found = i;
          far = d;
        }
      }
    }
    if (found >= 0 && trig) this.touch(found, who);
    return found;
  }

  touch(i, who) {
    const t = this.tiles[i];
    if (t.st !== 0) return;
    t.st = 1;
    t.t = 0;
    if (who === 0 && !this.chars[0].out) {
      this.broken++;
      this.sfx.tick(false);
    }
  }

  // the highest floor at or below a height
  floorUnder(y) {
    for (let f = 0; f < FLOORS; f++) if (TOPY(f) <= y + 0.001) return f;
    return -1;
  }

  /* ---------- a round ---------- */
  reset() {
    this.resetTiles();
    this.makeChars();
    this.count = 3.4;
    this.lastCount = 4;
    this.clock = 0;
    this.broken = 0;
    this.splash = [];
    this.banner = null;
    this.floorShown = 4;
    this.done = false;
    this.jumpReq = 0;
    this.keys.clear();
    this.stick.up();
    this.stickId = null;
    this.ptrs.clear();
    const p = this.chars[0];
    Object.assign(this.cam, { x: p.x, y: p.y + 0.9, z: p.z, yaw: Math.atan2(p.x, p.z) });
    this.lookIdle = 9;
    this.env.hud.update('floor', 4);
    this.env.hud.update('time', '0.0');
    this.env.hud.update('tiles', 0);
  }

  get live() {
    return (this.state === 'play' || this.state === 'over') && this.count <= 0;
  }

  update(dt) {
    dt = Math.min(dt, 1 / 30);
    this.jumpBtn.hidden = !(this.touchUI && this.state === 'play');
    if (this.state === 'play' && this.count > -1) {
      this.count -= dt;
      const n = Math.ceil(this.count);
      if (n !== this.lastCount) {
        this.lastCount = n;
        if (n > 0) this.sfx.warn();
        else if (n === 0) {
          this.sfx.launch();
          this.env.haptic('medium');
        }
      }
    }
    const steps = dt > 1 / 70 ? 2 : 1, h = dt / steps;
    for (let k = 0; k < steps; k++) this.step(h);
    this.updateCam(dt);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    this.jumpReq = Math.max(0, this.jumpReq - dt);
    if (this.state === 'play' && this.live && !this.chars[0].out) {
      this.clock += dt;
      this.env.hud.update('time', this.clock.toFixed(1));
      this.env.hud.update('tiles', this.broken);
    }
  }

  step(dt) {
    const live = this.live;
    // tiles
    for (const t of this.tiles) {
      if (t.st === 1) {
        t.t += dt;
        if (t.t >= WARN) {
          t.st = 2;
          t.t = 0;
          t.vy = 0;
        }
      } else if (t.st === 2) {
        t.t += dt;
        t.vy -= 15 * dt;
        t.y += t.vy * dt;
        t.rx += t.wx * dt * 1.3;
        t.rz += t.wz * dt * 1.3;
        if (t.t > 0.9) t.st = 3;
      }
    }
    // players
    const me = this.chars[0];
    for (const c of this.chars) {
      if (c.out) {
        if (c.y > GOO - 3) {
          c.vy -= G * 0.25 * dt;
          c.y += c.vy * dt * 0.3;
        }
        continue;
      }
      let mx = 0, mz = 0, mag = 0, jump = false;
      if (live) {
        if (c.ai) [mx, mz, mag, jump] = this.think(c, dt);
        else if (this.state === 'play') {
          const v = this.stick.vec() || keyVec(this.keys);
          if (v) {
            const s = Math.sin(this.cam.yaw), co = Math.cos(this.cam.yaw);
            // right is (cos, -sin), forward is (-sin, -cos)
            mx = co * v.x - s * -v.y;
            mz = -s * v.x - co * -v.y;
            mag = v.mag;
          }
          jump = this.jumpReq > 0;
          if (jump && (c.ground || (c.air < 0.09 && !c.jumped))) this.jumpReq = 0;
        }
      }
      this.move(c, dt, mx, mz, mag, jump, live);
    }
    // bumping into each other
    for (let a = 0; a < 4; a++) {
      const A = this.chars[a];
      if (A.out) continue;
      for (let b = a + 1; b < 4; b++) {
        const B = this.chars[b];
        if (B.out || Math.abs(A.y - B.y) > 1.1) continue;
        const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
        if (d >= BUMP * 2 || d < 1e-4) continue;
        const push = (BUMP * 2 - d) / 2, nx = dx / d, nz = dz / d;
        A.x -= nx * push; A.z -= nz * push;
        B.x += nx * push; B.z += nz * push;
        const rel = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
        if (rel < 0) {
          A.vx += nx * rel * 0.6; A.vz += nz * rel * 0.6;
          B.vx -= nx * rel * 0.6; B.vz -= nz * rel * 0.6;
        }
      }
    }
    // into the goo
    for (const c of this.chars) {
      if (c.out || c.y > GOO + 0.3) continue;
      c.out = true;
      c.outT = this.clock;
      c.vy = -2;
      this.splash.push({ x: c.x, z: c.z, t: this.t });
      if (this.splash.length > 4) this.splash.shift();
      this.sfx.splash();
      if (c === me) {
        if (this.state === 'play') this.finish(false);
      } else {
        if (this.state === 'play') this.env.toast(`${c.name} splashed into the goo!`);
        if (this.state === 'play' && !me.out && this.chars.every((o) => o === me || o.out)) this.finish(true);
      }
    }
    // the floor you're on
    if (this.state === 'play' && !me.out) {
      const f = me.ground ? me.floor : this.floorUnder(me.y);
      const shown = f < 0 ? 0 : FLOORS - f;
      if (shown !== this.floorShown && shown > 0 && me.ground) {
        this.floorShown = shown;
        this.env.hud.update('floor', shown, true);
        this.banner = { text: `Floor ${shown}`, sub: shown === 1 ? 'The last one!' : '', t: 1.4, col: FLOOR_RGB[FLOORS - shown] };
        this.env.haptic('medium');
      }
    }
  }

  move(c, dt, mx, mz, mag, jump, live) {
    const sp = RUN * (c.ai ? c.ai.speed : 1) * mag;
    const acc = (c.ground ? 55 : 24) * dt;
    let dvx = mx * sp - c.vx, dvz = mz * sp - c.vz;
    const dl = Math.hypot(dvx, dvz);
    if (dl > acc) {
      dvx *= acc / dl;
      dvz *= acc / dl;
    }
    c.vx += dvx;
    c.vz += dvz;
    if (c.ground) c.air = 0;
    else c.air += dt;
    if (jump) c.jumpBuf = 0.14;
    c.jumpBuf -= dt;
    if (c.jumpBuf > 0 && (c.ground || (c.air < 0.09 && !c.jumped))) {
      c.vy = JUMP;
      c.ground = false;
      c.jumped = true;
      c.jumpBuf = 0;
      c.sv -= 3.5;
      if (c.i === 0) this.sfx.hop();
    }
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    if (c.ground && this.support(c.floor, c.x, c.z, live, c.i) < 0) {
      c.ground = false;
      c.vy = 0;
      c.jumped = false;
    }
    if (!c.ground) {
      const y0 = c.y;
      c.vy = Math.max(c.vy - G * dt, -28);
      c.y += c.vy * dt;
      if (c.vy <= 0) {
        for (let f = 0; f < FLOORS; f++) {
          const top = TOPY(f);
          if (y0 >= top - 0.001 && c.y <= top && this.support(f, c.x, c.z, live, c.i) >= 0) {
            const hit = -c.vy;
            c.y = top;
            c.vy = 0;
            c.ground = true;
            c.jumped = false;
            c.sv += Math.min(5, hit * 0.35);
            if (c.i === 0) {
              this.sfx.land();
              if (f !== c.floor) this.shake.add(Math.min(5, hit * 0.3));
            }
            c.floor = f;
            break;
          }
        }
      }
    }
    if (c.ground) c.y = TOPY(c.floor);
    // squash and stretch on a little spring
    c.sv += (-c.squash * 120 - c.sv * 12) * dt;
    c.squash += c.sv * dt;
    const s = Math.hypot(c.vx, c.vz);
    if (s > 0.4) {
      const want = Math.atan2(c.vx, c.vz);
      c.face += wrapA(want - c.face) * Math.min(1, dt * 14);
    }
    c.walk += s * dt * 2.3;
  }

  // a computer player: every so often pick the way with the most tiles ahead, and jump over the holes
  think(c, dt) {
    const A = c.ai;
    const f = c.ground ? c.floor : Math.max(0, this.floorUnder(c.y));
    A.t -= dt;
    if (A.t <= 0) {
      A.t = A.react * rand(0.7, 1.3);
      // now and then a computer player doesn't look where it's going
      if (Math.random() < A.slip) A.dir += rand(-1.2, 1.2);
      else A.dir = this.pickDir(c, f, A);
    }
    const ux = Math.sin(A.dir), uz = Math.cos(A.dir);
    let jump = false;
    if (c.ground) {
      const near = this.solidAt(f, c.x + ux * 0.8, c.z + uz * 0.8) >= 0;
      if (!near) {
        const sp = Math.max(2, Math.hypot(c.vx, c.vz)), far = sp * 0.7;
        const land = this.solidAt(f, c.x + ux * far, c.z + uz * far) >= 0 || this.solidAt(f, c.x + ux * (far - 0.7), c.z + uz * (far - 0.7)) >= 0;
        if (land) {
          if (Math.random() < dt / (A.react * 0.4)) jump = true;
        } else if (A.t > A.react * 0.3) A.t = A.react * 0.3; // a hole ahead and nowhere to land: look again soon
      }
      const u = this.tileAt(f, c.x, c.z);
      if (u >= 0 && this.tiles[u].st === 1 && this.tiles[u].t > WARN * 0.6 && !near && Math.random() < dt * 8) jump = true;
    }
    return [ux, uz, 1, jump];
  }

  pickDir(c, f, A) {
    const D = [0.6, 1.2, 1.9, 2.6, 3.4], W = [1.6, 1.2, 0.8, 0.6, 0.45], sp = RUN * A.speed;
    let best = -1e9, bd = A.dir;
    for (let k = 0; k < 16; k++) {
      const a = A.dir + (k / 16) * TAU, ux = Math.sin(a), uz = Math.cos(a);
      let s = 0;
      for (let j = 0; j < 5; j++) {
        const i = this.tileAt(f, c.x + ux * D[j], c.z + uz * D[j]);
        const t = i >= 0 ? this.tiles[i] : null;
        let v = 1;
        if (!t || t.st >= 2) v = -1;
        // a flashing tile is only worth it if it will still be there when we get to it
        else if (t.st === 1) v = WARN - t.t > D[j] / sp + 0.12 ? 0.25 : -0.8;
        s += W[j] * v;
      }
      s -= Math.max(0, Math.hypot(c.x + ux * 2, c.z + uz * 2) - (RAD - 2.5)) * 0.8;
      s += Math.cos(a - A.dir) * 0.6;
      for (const o of this.chars) {
        if (o === c || o.out || Math.abs(o.y - c.y) > 1.5) continue;
        const d = Math.hypot(c.x + ux * 1.2 - o.x, c.z + uz * 1.2 - o.z);
        if (d < 1.2) s -= (1.2 - d) * 1.2;
      }
      s += rand(-1, 1) * A.err;
      if (s > best) {
        best = s;
        bd = a;
      }
    }
    return bd;
  }

  finish(won) {
    const me = this.chars[0];
    const left = this.chars.filter((o) => o !== me && !o.out).length;
    const place = won ? 1 : 1 + left;
    const time = Math.round(this.clock * 10) / 10;
    const prev = this.best() || { time: 0, wins: 0, played: 0, tiles: 0 };
    const rec = { time: Math.max(prev.time, time), wins: prev.wins + (won ? 1 : 0), played: prev.played + 1, tiles: Math.max(prev.tiles || 0, this.broken) };
    const longest = time > prev.time && prev.played > 0;
    this.saveBest(rec, () => true);
    if (won) {
      this.sfx.win();
      this.env.haptic('success');
      this.fx.burst(this.W / 2, this.H * 0.4, { count: 60, colors: ['#ffd02a', '#22d3ee', '#f040b8', '#86e62e', '#ffffff'], speed: 320, life: 1.3, size: 5 });
    } else {
      this.sfx.lose();
      this.env.haptic('medium');
    }
    this.gameOver({
      kicker: won ? 'Last one standing' : `${ORD[place - 1]} place`,
      title: won ? 'You win!' : 'Splash!',
      badge: longest ? 'Longest time yet' : '',
      stats: [['Time', `${time.toFixed(1)} s`], ['Tiles broken', this.broken], ['Place', `${ORD[place - 1]} of 4`], ['Wins', `${rec.wins} of ${rec.played}`]],
    }, won ? 1.2 : 1.1);
  }

  /* ---------- the camera ---------- */
  updateCam(dt) {
    const c = this.cam, me = this.chars[0];
    if (this.state === 'intro' || !this.chars) {
      c.yaw += dt * 0.12;
      c.x = lerp(c.x, 0, 1 - Math.exp(-dt * 2));
      c.z = lerp(c.z, 0, 1 - Math.exp(-dt * 2));
      c.y = lerp(c.y, -5, 1 - Math.exp(-dt * 2));
      c.d = lerp(c.d, 27, 1 - Math.exp(-dt * 2));
      c.pitch = lerp(c.pitch, 0.5, 1 - Math.exp(-dt * 2));
      return;
    }
    const k = 1 - Math.exp(-dt * 10), ky = 1 - Math.exp(-dt * 5);
    c.x += (me.x - c.x) * k;
    c.z += (me.z - c.z) * k;
    c.y += (Math.max(me.y, GOO + 2) + 0.9 - c.y) * ky;
    const portrait = this.view.h > this.view.w;
    c.d = lerp(c.d, portrait ? 9 : 8.4, ky);
    c.pitch = lerp(c.pitch, 0.62, ky);
    let turn = 0;
    if (this.keys.has('KeyQ')) turn += 1;
    if (this.keys.has('KeyE')) turn -= 1;
    if (turn) {
      c.yaw += turn * 2.2 * dt;
      this.lookIdle = 0;
    }
    this.lookIdle += dt;
    // turn slowly to stay behind you while you run away from the camera
    const s = Math.hypot(me.vx, me.vz);
    if (!me.out && s > 1.5 && this.lookIdle > 0.8) {
      const diff = wrapA(Math.atan2(-me.vx, -me.vz) - c.yaw);
      if (Math.abs(diff) < 1.2) c.yaw += diff * Math.min(1, dt * 0.6) * (s / RUN);
    }
  }

  setCamera() {
    const { w, h } = this.view, c = this.cam, asp = w / h;
    const cp = Math.cos(c.pitch);
    const eye = [c.x + Math.sin(c.yaw) * cp * c.d, c.y + Math.sin(c.pitch) * c.d, c.z + Math.cos(c.yaw) * cp * c.d];
    this.eye = eye;
    this.fovy = clamp(2 * Math.atan(Math.tan(0.47) / asp), 0.9, 1.25);
    look(this.V, eye, [c.x, c.y, c.z]);
    persp(this.P, this.fovy, asp, 0.1, 320);
    mul(this.P, this.V, this.VP);
  }

  // a point in the world on the 2D canvas, in game units, or null when it's behind the camera
  toScreen(x, y, z) {
    const m = this.VP;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw < 0.1) return null;
    const { w, h, s, ox, oy } = this.view;
    return [((cx / cw * 0.5 + 0.5) * w - ox) / s, ((0.5 - cy / cw * 0.5) * h - oy) / s];
  }

  /* ---------- input ---------- */
  inJump(p) {
    const b = this.jumpBtn;
    return !b.hidden && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  }

  pdown(e) {
    if (this.env.overlay.open) return;
    if (e.pointerType === 'touch' && !this.touchUI) this.touchUI = true;
    if (this.state !== 'play') return;
    const p = this.toWorld(e);
    if (this.inJump(p)) return;
    if (e.pointerType !== 'mouse' && p.x < this.W / 2 && this.stickId === null) {
      this.stickId = e.pointerId;
      this.stick.down(p);
      return;
    }
    this.ptrs.set(e.pointerId, { x: e.clientX });
  }

  pmove(e) {
    if (e.pointerId === this.stickId) {
      this.stick.move(this.toWorld(e));
      return;
    }
    const q = this.ptrs.get(e.pointerId);
    if (!q) return;
    this.cam.yaw -= (e.clientX - q.x) * 0.009;
    q.x = e.clientX;
    this.lookIdle = 0;
  }

  pup(e) {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.stick.up();
    }
    this.ptrs.delete(e.pointerId);
  }

  resized() {
    if (this.glc) {
      const { w, h } = this.view, dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
      const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (this.glc.width !== cw || this.glc.height !== ch) {
        this.glc.width = cw;
        this.glc.height = ch;
      }
    }
    if (this.jumpBtn) {
      this.jumpBtn.x = this.W + this.ex - 112;
      this.jumpBtn.y = this.H + this.ey - 122;
    }
  }

  /* ---------- WebGL ---------- */
  initGL() {
    const c = document.createElement('canvas');
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    this.env.stage.insertBefore(c, this.env.canvas);
    this.glc = c;
    let gl = null;
    try {
      gl = c.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
    } catch {
      gl = null;
    }
    if (!gl) return;
    this.gl = gl;
    this.on(c, 'webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    this.on(c, 'webglcontextrestored', () => {
      try {
        this.setupGL();
        this.lost = false;
      } catch (err) {
        console.warn('Hex Drop: could not rebuild the 3D', err);
      }
    });
    try {
      this.setupGL();
    } catch (err) {
      // a graphics chip that can't build our shaders: show the "No 3D here" card instead of a blank screen
      console.warn('Hex Drop: 3D setup failed', err);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      this.gl = null;
    }
  }

  setupGL() {
    const gl = this.gl;
    const prog = (vs, fs, names) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (const n of names) u[n] = gl.getUniformLocation(p, n);
      return { p, u };
    };
    const LIT = ['uVP', 'uLVP', 'uSh', 'uSun', 'uEye', 'uFog', 'uCut', 'uCutOn', 'uSpec', 'uEmit', 'uTexel', 'uShMin', 'uM', 'uTint'];
    this.pTile = prog(VS_TILE, FS_LIT, LIT);
    this.pObj = prog(VS_OBJ, FS_LIT, LIT);
    this.pTileD = prog(VS_TILE, FS_DEPTH, ['uVP']);
    this.pObjD = prog(VS_OBJ, FS_DEPTH, ['uVP', 'uM']);
    this.pSky = prog(VS_SKY, FS_SKY, ['uR', 'uU', 'uF', 'uSun', 'uTan', 'uTime']);
    this.pGoo = prog(VS_GOO, FS_GOO, ['uVP', 'uEye', 'uTime', 'uSpl']);

    // the shadow map
    this.shTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shFB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    this.shOK = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // the sun's view of the floors, for the shadows
    const ctr = [0, -7.8, 0], L = SUN, lv = M4(), lp = M4();
    look(lv, [ctr[0] + L[0] * 40, ctr[1] + L[1] * 40, ctr[2] + L[2] * 40], ctr);
    ortho(lp, -15, 15, -15, 15, 8, 75);
    mul(lp, lv, this.LVP);

    // tiles: one shape, drawn once for every tile still there
    const tg = tileGeo();
    this.tileVao = gl.createVertexArray();
    gl.bindVertexArray(this.tileVao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, tg.v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 4 * 10 * 600, gl.DYNAMIC_DRAW);
    for (const [loc, n, off] of [[3, 3, 0], [4, 3, 12], [5, 4, 24]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 40, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tg.ix, gl.STATIC_DRAW);
    this.tileCount = tg.ix.length;
    gl.bindVertexArray(null);

    // the players: a body (with the face and the antenna), a foot and a hand, each drawn in the player's colour
    const W = [1, 1, 1], white = [0.92, 0.92, 0.9], black = [0.012, 0.01, 0.02], cream = lin('#fff0d6'), pink = lin('#ff8aa0'), gold = lin('#ffd24a');
    this.mBody = this.objMesh(blobs([
      [0, 0.62, 0, 0.4, 0.52, 0.38, W, 1, 22, 14],
      [0, 0.5, 0.09, 0.29, 0.32, 0.3, cream, 0, 18, 10],
      [-0.14, 0.83, 0.3, 0.105, 0.135, 0.08, white, 0],
      [0.14, 0.83, 0.3, 0.105, 0.135, 0.08, white, 0],
      [-0.135, 0.84, 0.368, 0.058, 0.074, 0.03, black, 0, 12, 8],
      [0.135, 0.84, 0.368, 0.058, 0.074, 0.03, black, 0, 12, 8],
      [-0.115, 0.875, 0.395, 0.02, 0.02, 0.01, W, 0, 8, 6],
      [0.155, 0.875, 0.395, 0.02, 0.02, 0.01, W, 0, 8, 6],
      [-0.25, 0.68, 0.28, 0.06, 0.04, 0.035, pink, 0, 10, 6],
      [0.25, 0.68, 0.28, 0.06, 0.04, 0.035, pink, 0, 10, 6],
      [0, 0.665, 0.37, 0.055, 0.022, 0.02, black, 0, 10, 6],
      [0, 1.19, 0, 0.026, 0.1, 0.026, [0.6, 0.6, 0.6], 1, 8, 6],
      [0, 1.31, 0, 0.085, 0.085, 0.085, gold, 0, 12, 8],
    ]));
    this.mFoot = this.objMesh(blobs([[0, 0.07, 0.02, 0.13, 0.075, 0.17, [0.62, 0.62, 0.62], 1, 12, 8]]));
    this.mHand = this.objMesh(blobs([[0, 0, 0, 0.09, 0.09, 0.09, [0.9, 0.9, 0.9], 1, 10, 8]]));
    this.mRing = this.objMesh(torus(RAD + 1, 0.16, lin('#ff7ad0')));

    // the goo: one big square far below
    this.gooVao = gl.createVertexArray();
    gl.bindVertexArray(this.gooVao);
    const gb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gb);
    const E = 400;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-E, GOO, -E, E, GOO, -E, E, GOO, E, -E, GOO, -E, E, GOO, E, -E, GOO, E]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindVertexArray(null);
    this.skyVao = gl.createVertexArray();
  }

  objMesh(geo) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, geo.v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.ix, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: geo.ix.length };
  }

  // fill in where every tile is this frame; returns how many to draw
  fillTiles() {
    const a = this.inst;
    let n = 0;
    for (const t of this.tiles) {
      if (t.st === 3) continue;
      let x = t.x, z = t.z, y = TOPY(t.f) + t.y, flash = 0, sc = 1;
      if (t.st === 1) {
        const k = t.t / WARN;
        flash = 0.12 + 0.5 * (0.5 - 0.5 * Math.cos(t.t * TAU * 3.4)) * (0.5 + 0.5 * k);
        const j = 0.035 + 0.05 * k;
        x += Math.sin(t.t * 71 + t.wx * 9) * j;
        z += Math.cos(t.t * 63 + t.wz * 9) * j;
        y -= 0.05 * k;
      } else if (t.st === 2) {
        flash = Math.max(0, 0.3 - t.t);
        sc = 1 - clamp((t.t - 0.3) / 0.6, 0, 1);
        sc = sc * sc * (3 - 2 * sc);
      }
      const o = n * 10;
      a[o] = x; a[o + 1] = y; a[o + 2] = z;
      a[o + 3] = t.col[0]; a[o + 4] = t.col[1]; a[o + 5] = t.col[2];
      a[o + 6] = flash; a[o + 7] = t.rx; a[o + 8] = t.rz; a[o + 9] = sc;
      n++;
    }
    return n;
  }

  // draw the players with whichever program is in use (u: its uniforms)
  drawChars(u, lit) {
    const gl = this.gl, M = this.MM;
    for (const c of this.chars) {
      if (c.out && c.y < GOO - 2.5) continue;
      const sp = Math.hypot(c.vx, c.vz), k = c.ground ? clamp(sp / RUN, 0, 1) : 0, air = c.ground ? 0 : 1;
      const yaw = c.face, co = Math.cos(yaw), si = Math.sin(yaw);
      const sw = Math.sin(c.walk) * 0.2 * k, bob = Math.abs(Math.sin(c.walk)) * 0.05 * k;
      const sq = clamp(c.squash, -0.3, 0.3);
      if (lit) gl.uniform3fv(u.uTint, c.tint);
      const at = (lx, ly, lz) => [c.x + lx * co + lz * si, c.y + ly, c.z - lx * si + lz * co];
      // body
      place(M, c.x, c.y + bob, c.z, yaw, 0.16 * k + (air ? -0.08 : 0), 1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      gl.uniformMatrix4fv(u.uM, false, M);
      gl.bindVertexArray(this.mBody.vao);
      gl.drawElements(gl.TRIANGLES, this.mBody.n, gl.UNSIGNED_SHORT, 0);
      // feet
      gl.bindVertexArray(this.mFoot.vao);
      for (const side of [-1, 1]) {
        const s = sw * side, lift = Math.max(0, Math.cos(c.walk + (side > 0 ? Math.PI : 0))) * 0.08 * k;
        const p = at(0.16 * side, lift + (air ? -0.04 : 0), s + (air ? -0.06 : 0));
        place(M, p[0], p[1], p[2], yaw, -s * 1.2, 1, 1, 1);
        gl.uniformMatrix4fv(u.uM, false, M);
        gl.drawElements(gl.TRIANGLES, this.mFoot.n, gl.UNSIGNED_SHORT, 0);
      }
      // hands: swinging while running, up in the air while jumping
      gl.bindVertexArray(this.mHand.vao);
      for (const side of [-1, 1]) {
        const p = at(side * lerp(0.41, 0.46, air), lerp(0.56, 0.98, air) + bob, -sw * side * 0.7);
        place(M, p[0], p[1], p[2], yaw, 0, 1, 1, 1);
        gl.uniformMatrix4fv(u.uM, false, M);
        gl.drawElements(gl.TRIANGLES, this.mHand.n, gl.UNSIGNED_SHORT, 0);
      }
    }
  }

  renderGL() {
    const gl = this.gl;
    const W = this.glc.width, H = this.glc.height;
    this.setCamera();
    const n = this.fillTiles();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, n * 10);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    // 1. the shadow map: what the sun can see
    if (this.shOK) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB);
      gl.viewport(0, 0, SH, SH);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2, 3);
      gl.useProgram(this.pTileD.p);
      gl.uniformMatrix4fv(this.pTileD.u.uVP, false, this.LVP);
      gl.bindVertexArray(this.tileVao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.tileCount, gl.UNSIGNED_SHORT, 0, n);
      gl.useProgram(this.pObjD.p);
      gl.uniformMatrix4fv(this.pObjD.u.uVP, false, this.LVP);
      this.drawChars(this.pObjD.u, false);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // 2. the picture
    gl.viewport(0, 0, W, H);
    gl.clearColor(HOR[0], HOR[1], HOR[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    const me = this.chars[0];
    const fog = HOR.map((c) => Math.pow(c, 2.2));
    const cutY = this.state === 'intro' ? 99 : (me.ground ? TOPY(me.floor) : me.y) + 1.2;
    const lit = (P, spec, cut, shMin) => {
      gl.useProgram(P.p);
      const u = P.u;
      gl.uniformMatrix4fv(u.uVP, false, this.VP);
      gl.uniformMatrix4fv(u.uLVP, false, this.LVP);
      gl.uniform1i(u.uSh, 0);
      gl.uniform3fv(u.uSun, SUN);
      gl.uniform3fv(u.uEye, this.eye);
      gl.uniform3fv(u.uFog, fog);
      gl.uniform4f(u.uCut, me.x, me.y + 0.6, me.z, cutY);
      gl.uniform1f(u.uCutOn, cut ? 1 : 0);
      gl.uniform1f(u.uSpec, spec);
      gl.uniform1f(u.uEmit, 0);
      gl.uniform1f(u.uTexel, this.shOK ? 1 / SH : 0);
      gl.uniform1f(u.uShMin, shMin);
      return u;
    };
    lit(this.pTile, 0.12, true, 0.38);
    gl.bindVertexArray(this.tileVao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.tileCount, gl.UNSIGNED_SHORT, 0, n);
    const u = lit(this.pObj, 0.45, false, 0.7);
    this.drawChars(u, true);
    // the ring of light round the goo
    gl.uniform3fv(u.uTint, [1, 1, 1]);
    gl.uniform1f(u.uEmit, 1.6 + 0.3 * Math.sin(this.t * 3));
    place(this.MM, 0, GOO + 0.12, 0, this.t * 0.1, 0, 1, 1, 1);
    gl.uniformMatrix4fv(u.uM, false, this.MM);
    gl.bindVertexArray(this.mRing.vao);
    gl.drawElements(gl.TRIANGLES, this.mRing.n, gl.UNSIGNED_SHORT, 0);
    // the goo
    gl.useProgram(this.pGoo.p);
    gl.uniformMatrix4fv(this.pGoo.u.uVP, false, this.VP);
    gl.uniform3fv(this.pGoo.u.uEye, this.eye);
    gl.uniform1f(this.pGoo.u.uTime, this.t);
    const spl = new Float32Array(16);
    this.splash.forEach((s, i) => spl.set([s.x, s.z, s.t, 1], i * 4));
    gl.uniform4fv(this.pGoo.u.uSpl, spl);
    gl.bindVertexArray(this.gooVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // the sky, last, only where nothing else was drawn
    const V = this.V, tanY = Math.tan(this.fovy / 2);
    gl.useProgram(this.pSky.p);
    gl.uniform3f(this.pSky.u.uR, V[0], V[4], V[8]);
    gl.uniform3f(this.pSky.u.uU, V[1], V[5], V[9]);
    gl.uniform3f(this.pSky.u.uF, -V[2], -V[6], -V[10]);
    gl.uniform3fv(this.pSky.u.uSun, SUN);
    gl.uniform2f(this.pSky.u.uTan, tanY * (W / H), tanY);
    gl.uniform1f(this.pSky.u.uTime, this.t);
    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /* ---------- the 2D layer on top ---------- */
  // on a slow phone, draw the 3D at fewer pixels so it stays smooth
  watchSpeed() {
    const now = performance.now(), ft = this.lastFrame ? now - this.lastFrame : 16;
    this.lastFrame = now;
    if (this.state !== 'play' || this.count > 0 || ft > 100 || this.dprCap <= 1) {
      this.slow = 0;
      return;
    }
    this.slow = ft > 26 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 120) {
      this.slow = 0;
      this.dprCap = Math.max(1, Math.min(this.dprCap, window.devicePixelRatio || 1) - 0.5);
      this.resized();
    }
  }

  render() {
    if (this.gl && !this.lost) {
      this.watchSpeed();
      this.renderGL();
    }
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    if (!this.gl) {
      ctx.fillStyle = this.bg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    this.draw(ctx);
    this.fx.draw(ctx);
    this.drawButtons(ctx);
  }

  draw(ctx) {
    if (!this.gl || this.state === 'intro') return;
    const top = -this.ey;
    // names over the heads
    for (const c of this.chars) {
      if (c.out) continue;
      const p = this.toScreen(c.x, c.y + 1.75, c.z);
      if (!p) continue;
      if (c.i === 0) {
        const b = Math.sin(this.t * 5) * 3;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(30,20,60,0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p[0] - 9, p[1] - 14 + b);
        ctx.lineTo(p[0] + 9, p[1] - 14 + b);
        ctx.lineTo(p[0], p[1] - 2 + b);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      } else {
        this.text(c.name, p[0], p[1] - 6, { size: 13, color: '#fff', stroke: 'rgba(20,14,40,0.6)', lw: 3.5, alpha: 0.9 });
      }
    }
    // who is still in
    const x0 = this.W / 2 - 1.5 * 34;
    for (const c of this.chars) {
      const x = x0 + c.i * 34, y = top + 26;
      ctx.globalAlpha = c.out ? 0.35 : 1;
      this.circle(x, y, 12, c.rgb, 'rgba(255,255,255,0.85)', 2);
      this.circle(x - 4, y - 2, 3.2, '#fff');
      this.circle(x + 4, y - 2, 3.2, '#fff');
      this.circle(x - 4, y - 1.6, 1.6, '#111');
      this.circle(x + 4, y - 1.6, 1.6, '#111');
      ctx.globalAlpha = 1;
      if (c.out) {
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 8);
        ctx.lineTo(x + 8, y + 8);
        ctx.moveTo(x + 8, y - 8);
        ctx.lineTo(x - 8, y + 8);
        ctx.stroke();
      }
      if (c.i === 0) this.text('You', x, y + 22, { size: 11, color: '#fff', stroke: 'rgba(20,14,40,0.5)', lw: 3 });
    }
    // 3, 2, 1, Go!
    if (this.state === 'play' && this.count > -0.6) {
      const n = Math.ceil(this.count), f = this.count - Math.floor(this.count);
      const txt = n > 0 ? String(n) : 'Go!';
      const sc = n > 0 ? 0.8 + f * 0.5 : 1 + (-this.count) * 0.6;
      ctx.save();
      ctx.translate(this.W / 2, this.H * 0.36);
      ctx.scale(sc, sc);
      this.text(txt, 0, 0, { size: 72, color: n > 0 ? '#fff' : '#ffd02a', stroke: 'rgba(30,16,70,0.7)', lw: 8, alpha: n > 0 ? 1 : clamp(1 + this.count / 0.6, 0, 1) });
      ctx.restore();
    }
    // a new floor
    if (this.banner) {
      const b = this.banner, a = clamp(b.t / 0.4, 0, 1) * clamp((1.4 - b.t) / 0.15, 0, 1);
      this.text(b.text, this.W / 2, this.H * 0.24, { size: 40, color: b.col, stroke: 'rgba(30,16,70,0.75)', lw: 7, alpha: a });
      if (b.sub) this.text(b.sub, this.W / 2, this.H * 0.24 + 36, { size: 18, color: '#fff', stroke: 'rgba(30,16,70,0.7)', lw: 5, alpha: a });
    }
    if (this.state === 'play') this.stick.draw(this, 'rgba(255,255,255,0.6)');
  }

  paintJump(ctx) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(17, -5);
    ctx.lineTo(7, -5);
    ctx.lineTo(7, 8);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-7, -5);
    ctx.lineTo(-17, -5);
    ctx.closePath();
    ctx.fill();
    this.text('Jump', 0, 23, { size: 13, color: '#fff' });
  }

  destroy() {
    super.destroy();
    if (this.gl) {
      const ext = this.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
    if (this.glc) this.glc.remove();
    this.gl = null;
  }
}
