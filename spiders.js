// spiders.js — Spider Desk: 45 real spiders in 3D at their real size, standing side by side on a long desk in a
// living room, from the biggest leg span (left) to the smallest (right). Drag to look around, pinch or scroll to zoom,
// tap a spider to fly to it and read about it: where it lives, how it survives, fun facts, and its size in centimetres
// and millimetres. A tape measure runs along the desk. "Life size" shows the chosen spider from above at its true size
// on the screen (a bank card checks the screen size). The 3D is drawn by the small WebGL2 engine in spider3d.js.
import { Game, clamp, lerp, FONT, roundRectPath } from './kit.js';
import { SPIDERS, DANGER } from './spiderdata.js';
import {
  TAU, DEG, STRIDE, RX, RZ, RH, norm, M4, mIdent, mMul, mPersp, mOrtho, mLook, mPose, mAxisAt, xf4, hash,
  buildSpider, buildRoom, noiseCanvas, woodCanvas, floorCanvas, rugCanvas, outsideCanvas, artCanvas, digitsCanvas,
  VS, FS, VSD, FSD,
} from './spider3d.js';

const FOV = 40 * DEG;
const SHADOW = 2048;
const TOP = 76; // the desk top is 76 cm above the floor
const SUN = norm([-0.52, 0.74, 0.42]); // toward the daylight from the window
const WIN = norm([-1, 0.3, -0.25]); // toward the window, for reflections in shiny things
const CARD_W = 85.6, CARD_H = 53.98; // a bank card, in mm
const SHORT = {
  huntsman: 'Giant huntsman', goliath: 'Goliath birdeater', wandering: 'Wandering spider', redknee: 'Red-knee tarantula',
  goldensilk: 'Golden silk orb-weaver', wolf: 'Wolf spider', house: 'House spider', pholcus: 'Daddy long-legs',
  funnelweb: 'Funnel-web', sandspider: 'Sand spider', widow: 'Black widow', garden: 'Garden spider',
  divingbell: 'Diving bell spider', regal: 'Regal jumper', recluse: 'Brown recluse', crab: 'Crab spider',
  spitting: 'Spitting spider', zebra: 'Zebra jumper', antmimic: 'Ant-mimic', peacock: 'Peacock spider',
  money: 'Money spider', patu: 'Patu digua', greenbottle: 'Greenbottle blue', ogre: 'Ogre-faced spider',
  fishing: 'Fishing spider', wasp: 'Wasp spider', mouse: 'Mouse spider', woodlouse: 'Woodlouse hunter',
  ladybird: 'Ladybird spider', spiny: 'Spiny orb-weaver', happyface: 'Happy face spider', bagheera: 'Vegetarian jumper',
  mirror: 'Mirror spider', pinktoe: 'Pink-toed tarantula', darwin: 'Darwin’s bark spider', wheel: 'Golden wheel spider',
  trapdoor: 'Trapdoor spider', nursery: 'Nursery web spider', lynx: 'Green lynx spider', cavewolf: 'Cave wolf spider',
  longjaw: 'Long-jawed spider', bolas: 'Bolas spider', pelican: 'Pelican spider', featherleg: 'Feather-legged spider',
  decoy: 'Decoy spider',
};

const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fmtNum = (x) => String(Number(x.toPrecision(3)));
const fmtSpan = (cm) => (cm >= 1 ? `${fmtNum(cm)} cm` : `${fmtNum(cm * 10)} mm`);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// how many CSS pixels make a millimetre on this screen, as a first guess (the bank card check fixes it)
function guessPxPerMm() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height);
  const mac = /Mac/.test(navigator.platform || navigator.userAgent);
  if (coarse && small < 500) return 6.1; // phones
  if (coarse || (mac && navigator.maxTouchPoints > 1)) return 5.2; // tablets
  if (mac) return 4.9;
  return 3.78; // 96 pixels to the inch
}

// a smooth fly-over: zooms out, glides across and zooms back in, so where it is going never leaves the picture
// (the "smooth and efficient zooming and panning" path by van Wijk and Nuij). w is how wide the view is.
function zoomPan(t0, w0, t1, w1) {
  const rho = Math.SQRT2, r2 = 2, r4 = 4;
  const dx = t1[0] - t0[0], dy = t1[1] - t0[1], dz = t1[2] - t0[2], d2 = dx * dx + dy * dy + dz * dz;
  let S, f;
  if (d2 < 1e-12) {
    S = Math.log(w1 / w0) / rho;
    f = (s) => ({ u: s, w: w0 * Math.exp(rho * s * S) });
  } else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + r4 * d2) / (2 * w0 * r2 * d1), b1 = (w1 * w1 - w0 * w0 - r4 * d2) / (2 * w1 * r2 * d1);
    const q0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), q1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (q1 - q0) / rho;
    const c0 = Math.cosh(q0);
    f = (s) => {
      const x = s * S;
      return { u: (w0 / (r2 * d1)) * (c0 * Math.tanh(rho * x + q0) - Math.sinh(q0)), w: (w0 * c0) / Math.cosh(rho * x + q0) };
    };
  }
  return {
    S: Math.abs(S),
    at: (s) => {
      const r = f(s);
      return { t: [t0[0] + r.u * dx, t0[1] + r.u * dy, t0[2] + r.u * dz], w: r.w };
    },
  };
}
// how far the camera can back away from t along dir before it would leave the room
function roomLimit(t, dir) {
  const lo = [-RX + 6, 4, -RZ + 6], hi = [RX - 6, RH - 6, RZ - 6];
  let s = 1e9;
  for (let k = 0; k < 3; k++) {
    if (dir[k] > 1e-9) s = Math.min(s, (hi[k] - t[k]) / dir[k]);
    else if (dir[k] < -1e-9) s = Math.min(s, (lo[k] - t[k]) / dir[k]);
  }
  return Math.max(0.01, s);
}
function wrapText(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export default class SpidersGame extends Game {
  constructor(env) {
    super(env, { id: 'spiders', bg: '#141018', calm: true });
    this.sel = -1;
    this.life = false;
    this.calib = false;
    this.open = false;
    this.ptrs = new Map();
    this.gest = null;
    this.fly = null;
    this.cam = null;
    this.dGoal = 0;
    this.V = M4(); this.P = M4(); this.VP = M4();
    this.LV = M4(); this.LP = M4(); this.LVP = M4();
    this.I = mIdent(M4()); this.t1 = M4(); this.t2 = M4();
    this.f16 = new Float32Array(16);
    this.f9 = new Float32Array(9);
    this.eye = [0, 0, 0];
    this.items = [];
    this.room = [];
    this.meshes = [];
    this.labelHits = [];
    this.sheetH = 0;
    this.sheetW = 0;
    this.shH = 0;
    this.shW = 0;
    this.side = false;
    this.sideShut = false;
    this.topH = 56;
    this.camDist = 200;
    this.focal = 800;
    this.gdpr = 1;
    this.lifeC = [0, 0];
  }

  /* ---------- setting up ---------- */
  init() {
    this.seen = new Set(this.load('seen', []));
    this.pxmm = this.load('pxmm', 0) || guessPxPerMm();
    this.initGL();
    this.makeSheet();
    this.env.hud.set([['n', 'Spider', 'All'], ['body', 'Body', '–'], ['span', 'Leg span', '–']]);
    this.on(window, 'pointermove', (e) => this.pmove(e));
    this.on(window, 'pointerup', (e) => this.pup(e, false));
    this.on(window, 'pointercancel', (e) => this.pup(e, true));
    this.on(this.env.stage, 'wheel', (e) => this.wheel(e), { passive: false });
    if (this.gl) {
      this.buildWorld();
      this.overview(false);
    }
    this.resized();
    this.afterSelect();
  }

  intro() {
    if (!this.gl) {
      this.env.overlay.show({
        kicker: 'Spider Desk',
        title: 'No 3D here',
        text: 'This browser can’t draw 3D (it needs WebGL 2). Try Safari or Chrome on a newer phone, tablet or computer.',
        buttons: [{ label: 'Back to menu', primary: true, action: () => this.env.exit() }],
      });
      return;
    }
    this.showIntro({
      kicker: 'Spider Desk',
      title: '45 real spiders, true to size',
      text: 'They stand on a desk from the biggest leg span to the smallest. The tape measure shows centimetres and millimetres.',
      steps: [
        'Drag to look around. Pinch or scroll to zoom.',
        'Tap a spider to fly to it and read about it.',
        'Tap it again to see what it does.',
        'Life size shows it at its real size on your screen.',
      ],
      play: 'Explore',
    });
  }

  initGL() {
    const c = document.createElement('canvas');
    c.className = 'sp-gl';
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
      this.lost = false;
      this.meshes = [];
      this.setupGL();
      this.buildWorld();
    });
    this.setupGL();
  }

  setupGL() {
    const gl = this.gl;
    const prog = (vs, fs) => {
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
      return p;
    };
    this.pM = prog(VS, FS);
    this.pD = prog(VSD, FSD);
    this.u = {};
    for (const n of ['uMV', 'uP', 'uLM', 'uNW', 'uNOff', 'uMode', 'uTex', 'uUseTex', 'uUVS', 'uNoise', 'uDetail', 'uDetS', 'uShadow', 'uShTexel', 'uDigits',
      'uSunV', 'uSunCol', 'uSky', 'uGround', 'uWinW', 'uCamW', 'uSheen', 'uAlpha', 'uEmit', 'uLogF', 'uExpo', 'uOrtho']) {
      this.u[n] = gl.getUniformLocation(this.pM, n);
    }
    this.uD = gl.getUniformLocation(this.pD, 'uLM');
    gl.useProgram(this.pM);
    gl.uniform1i(this.u.uTex, 0);
    gl.uniform1i(this.u.uNoise, 1);
    gl.uniform1i(this.u.uShadow, 2);
    gl.uniform1i(this.u.uDigits, 3);
    // the shadow map: how far the daylight gets before something blocks it
    this.shTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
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
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.tex = {
      noise: this.texture(noiseCanvas(), false, true),
      digits: this.texture(digitsCanvas(FONT), false, false),
      wood: this.texture(woodCanvas()),
      floor: this.texture(floorCanvas()),
      rug: this.texture(rugCanvas(), true, false),
      outside: this.texture(outsideCanvas(), true, false),
      art0: this.texture(artCanvas(0), true, false),
      art1: this.texture(artCanvas(1), true, false),
    };
  }

  texture(canvas, srgb = true, repeat = true) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }

  mesh(geo, mat = {}) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, geo.f.subarray(0, geo.n * STRIDE), gl.STATIC_DRAW);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.ix.subarray(0, geo.ni), gl.STATIC_DRAW);
    const S = STRIDE * 4;
    const attr = (i, n, off) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, S, off * 4);
    };
    attr(0, 3, 0);
    attr(1, 3, 3);
    attr(2, 4, 6);
    attr(3, 2, 10);
    attr(4, 2, 12);
    gl.bindVertexArray(null);
    const m = {
      vao, vb, ib, count: geo.ni, prim: geo.lines ? gl.LINES : gl.TRIANGLES, cast: mat.cast !== false,
      mat: { mode: 0, tex: null, uvs: [1, 1], detail: 0, detS: [0.3, 3], sheen: 0, alpha: 1, emit: 1, ...mat },
    };
    if (typeof m.mat.tex === 'string') m.mat.tex = this.tex[m.mat.tex];
    this.meshes.push(m);
    return m;
  }

  // build every spider, lay them out from the biggest to the smallest, then build the room around them
  buildWorld() {
    const gl = this.gl;
    for (const m of this.meshes) {
      gl.deleteVertexArray(m.vao);
      gl.deleteBuffer(m.vb);
      gl.deleteBuffer(m.ib);
    }
    this.meshes = [];
    const built = SPIDERS.map((sp, i) => ({ sp, i, ...buildSpider(sp, i) }));
    let x = 0;
    const centers = built.map((b) => {
      const w = Math.max(b.rad * 2, 2.6) + clamp(b.rad * 0.36, 1.4, 4.5);
      const c = x + w / 2;
      x += w;
      return c;
    });
    const rowLen = x;
    const lay = { top: TOP, deskL: Math.ceil(rowLen + 44), deskZ0: -262, deskZ1: -192, rowX0: -rowLen / 2, rowLen, tapeZ: -192 - 3.8 };
    this.lay = lay;
    this.items = built.map((b, k) => {
      const yaw0 = -Math.PI / 2 + (hash(k, 3, 7) - 0.5) * 0.5;
      const sheen = b.sp.model.hair * 0.45;
      const it = {
        sp: b.sp, i: b.i, rad: b.rad, top: b.top, L: b.L, watch: b.watch, face: b.face,
        x: lay.rowX0 + centers[k], z: lay.tapeZ - 0.8 - b.rad,
        yaw0, yaw: yaw0, goalYaw: yaw0, tw: 0, dance: 0, react: null, M: M4(),
        vis: true, rpx: 0, sx: 0, sy: 0, pxcm: 1,
        mesh: this.mesh(b.g, { sheen }),
        hairMesh: b.hair.ni ? this.mesh(b.hair, { mode: 2 }) : null,
        parts: b.parts.map((p) => ({ pivot: p.pivot, axis: p.axis, amp: p.amp, freq: p.freq, phase: p.phase, mesh: this.mesh(p.geo, { sheen }), M: M4(), L: M4(), ang: 0 })),
      };
      mPose(it.M, it.x, TOP, it.z, yaw0);
      for (const p of it.parts) mMul(it.M, mIdent(p.L), p.M);
      return it;
    });
    this.room = buildRoom(lay).map((r) => this.mesh(r.geo, r.mat));
    this.rowZ = lay.tapeZ - 8;
  }

  /* ---------- choosing what to look at ---------- */
  overview(flyIt = true) {
    this.sel = -1;
    this.life = false;
    this.calib = false;
    this.afterSelect();
    const portrait = this.view.w < this.view.h;
    // Back away far enough to see the whole row. These views were fitted by eye to rows of 2.4, 3.2 and 4 m (22, 33
    // and 45 spiders); a longer row needs a camera further back and lower, to stay under the ceiling.
    // [row length, portrait: x, pitch, distance, landscape: pitch, distance]
    const FIT = [[237, 12, 0.8, 228, 0.8, 226], [317, 42, 0.62, 300, 0.5, 330], [404, 72, 0.52, 360, 0.45, 420]];
    const len = clamp(this.lay.rowLen, FIT[0][0], FIT[FIT.length - 1][0]);
    let j = 0;
    while (j < FIT.length - 2 && len > FIT[j + 1][0]) j++;
    const A = FIT[j], B = FIT[j + 1], f = (len - A[0]) / (B[0] - A[0]), mix = (k) => A[k] + (B[k] - A[k]) * f;
    const goal = portrait
      ? { t: [mix(1), TOP, this.rowZ - 2], yaw: 1.2, pitch: mix(2), d: mix(3) }
      : { t: [0, TOP, this.rowZ - 8], yaw: 0.1, pitch: mix(4), d: mix(5) };
    if (flyIt && this.cam) this.flyTo(goal);
    else {
      this.cam = { t: goal.t.slice(), yaw: goal.yaw, pitch: goal.pitch, d: goal.d };
      this.dGoal = goal.d;
    }
  }

  focus(i) {
    const it = this.items[i];
    if (!it) return;
    const was = this.sel;
    this.sel = i;
    if (was < 0) this.open = false;
    this.afterSelect();
    this.measure();
    if (this.life) this.lifeC = [it.x, it.z];
    else {
      const yaw = clamp(wrapA(this.cam.yaw), -1.1, 1.1);
      this.flyTo({ t: [it.x, TOP + it.top * 0.42, it.z], yaw, pitch: clamp(this.cam.pitch, 0.38, 0.8), d: this.fitDist(it) });
    }
    if (!this.seen.has(it.sp.id)) {
      this.seen.add(it.sp.id);
      this.save('seen', [...this.seen]);
      this.saveBest({ seen: this.seen.size, total: SPIDERS.length }, (p, r) => r.seen > p.seen);
      if (this.seen.size === SPIDERS.length) this.env.toast(`You’ve met all ${SPIDERS.length} spiders!`);
    }
  }

  step(d) {
    if (this.calib) return;
    const n = this.items.length;
    this.sfx.ui();
    this.focus(this.sel < 0 ? (d > 0 ? 0 : n - 1) : (this.sel + d + n) % n);
  }

  // how far back to stand so the whole spider fits in the space above the info card
  fitDist(it) {
    const { w, h } = this.view;
    const freeH = Math.max(120, h - this.sheetH - this.topH), freeW = Math.max(160, w - this.sheetW);
    const need = Math.max(it.rad, it.L * 0.8) * 1.18;
    const tn = Math.tan(FOV / 2);
    return Math.max(need / ((tn * freeH) / h), need / ((tn * freeW) / h));
  }

  flyTo(goal) {
    const c = this.cam;
    const zp = zoomPan(c.t, c.d * 0.73, goal.t, goal.d * 0.73);
    this.fly = { t: 0, dur: clamp(zp.S * 0.42, 0.55, 2.4), zp, yaw0: c.yaw, yaw1: c.yaw + wrapA(goal.yaw - c.yaw), p0: c.pitch, p1: goal.pitch, d1: goal.d };
  }

  startLife() {
    if (this.sel < 0) {
      let best = 0, bd = 1e9;
      for (const it of this.items) {
        const d = Math.hypot(it.sx - this.view.w / 2, it.sy - this.view.h / 2);
        if (it.vis && d < bd) { bd = d; best = it.i; }
      }
      this.focus(best);
    }
    const it = this.items[this.sel];
    this.life = true;
    this.lifeC = [it.x, it.z];
    this.afterSelect();
  }
  endLife() {
    this.life = false;
    this.calib = false;
    this.afterSelect();
  }
  startCal() {
    this.calib = true;
    this.afterSelect();
  }
  nudgeCal(d) {
    this.pxmm = clamp(this.pxmm * (d > 0 ? 1.015 : 1 / 1.015), 2, 14);
  }
  endCal() {
    this.calib = false;
    this.save('pxmm', this.pxmm);
    this.afterSelect();
    this.env.toast('Life size is set for this screen');
  }

  afterSelect() {
    this.showSheet();
    this.layoutButtons();
    const hud = this.env.hud;
    if (this.sel < 0) {
      hud.update('n', 'All');
      hud.update('body', '–');
      hud.update('span', '–');
    } else {
      const it = this.items[this.sel], M = it.sp.model;
      hud.update('n', `${it.i + 1}/${this.items.length}`);
      hud.update('body', `${fmtNum(M.body)} mm`);
      hud.update('span', fmtSpan(M.span));
    }
  }

  layoutButtons() {
    const L = -this.ex + 8, R = this.W + this.ex - 8, y = -this.ey + 8, bh = 40, mid = this.W / 2;
    this.topH = (y + this.ey + bh + 8) * this.view.s;
    if (!this.gl) {
      this.buttons = [];
      return;
    }
    const mk = (x, w, label, on, extra = {}) => ({ x, y, w, h: bh, label, on, color: 'rgba(18,14,30,0.8)', size: 14, ...extra });
    const gold = { color: 'rgba(232,176,74,0.95)', ink: '#2a1a04' };
    if (this.calib) {
      this.buttons = [
        mk(L, 54, '−', () => this.nudgeCal(-1), { size: 26 }),
        mk(mid - 60, 120, 'Done', () => this.endCal(), gold),
        mk(R - 54, 54, '+', () => this.nudgeCal(1), { size: 26 }),
      ];
      return;
    }
    this.buttons = [
      mk(L, 46, '‹', () => this.step(-1), { size: 26 }),
      mk(mid - 106, 104, this.life ? '3D view' : 'Whole desk', () => (this.life ? this.endLife() : this.overview(true))),
      mk(mid + 2, 104, this.life ? 'Check size' : 'Life size', () => (this.life ? this.startCal() : this.startLife()), this.life ? {} : gold),
      mk(R - 46, 46, '›', () => this.step(1), { size: 26 }),
    ];
  }

  /* ---------- the info card ---------- */
  makeSheet() {
    const el = document.createElement('div');
    el.className = 'sp-sheet';
    (this.env.stage.parentElement || this.env.stage).appendChild(el);
    this.sheet = el;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sp]');
      if (b) {
        this.sfx.ui();
        this.focus(Number(b.dataset.sp));
        return;
      }
      if (e.target.closest('.sp-toggle')) {
        if (this.side) this.sideShut = !this.sideShut;
        else this.open = !this.open;
        this.sfx.tap();
        this.showSheet();
        // the card changed size: glide back so the whole spider fits in the space that's left
        this.measure();
        if (this.sel >= 0 && !this.life && !this.fly) this.dGoal = this.fitDist(this.items[this.sel]);
      }
    });
  }

  showSheet() {
    const el = this.sheet;
    if (!el) return;
    if (!this.gl || this.calib) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    // on a wide screen the card sits down the right-hand side, and starts open
    const { w, h } = this.view;
    this.side = this.sel >= 0 && w >= 720 && w > h * 1.1;
    if (this.side) {
      const st = this.env.stage.getBoundingClientRect(), pl = el.parentElement.getBoundingClientRect();
      el.style.setProperty('--sp-top', `${Math.round(st.top - pl.top + this.topH)}px`);
    }
    if (this.sel < 0) {
      el.className = 'sp-sheet list';
      el.innerHTML = `<div class="sp-name">${SPIDERS.length} real spiders, true to size</div>
        <div class="sp-sub">From the biggest leg span (left) to the smallest (right). Tap one on the desk, or pick one:</div>
        <div class="sp-list">${this.items.map((it) => `<button class="sp-chip${this.seen.has(it.sp.id) ? ' seen' : ''}" data-sp="${it.i}"><b>${it.i + 1}</b>${SHORT[it.sp.id]}</button>`).join('')}</div>`;
      return;
    }
    const sp = SPIDERS[this.sel], dg = DANGER[sp.danger], open = this.side ? !this.sideShut : this.open;
    el.className = `sp-sheet${open ? ' open' : ''}${this.side ? ' side' : ''}`;
    el.innerHTML = `
      <button class="sp-toggle" aria-expanded="${open}">
        <span class="sp-top"><span class="sp-num">${this.sel + 1} of ${SPIDERS.length}</span><span class="sp-danger d${sp.danger}">${dg.label}</span><span class="sp-more">${open ? 'Less' : 'More'}<i></i></span></span>
        <span class="sp-name">${sp.name}</span>
        <span class="sp-sci">${sp.sci}</span>
      </button>
      <div class="sp-sizes"><div><span>Body length</span><b>${sp.bodyText}</b></div><div><span>Leg span</span><b>${sp.spanText}</b></div></div>
      <div class="sp-body">
        <h4>Where it lives</h4><p>${sp.where}</p>
        <h4>How it survives</h4><p>${sp.survive}</p>
        <h4>Fun facts</h4><ul>${sp.facts.map((f) => `<li>${f}</li>`).join('')}</ul>
        <h4>Is it dangerous?</h4><p><b class="sp-dtext d${sp.danger}">${dg.label}:</b> ${sp.bite}</p>
        <h4>How big is that?</h4><p>${sp.like}</p>
      </div>`;
  }

  // how much of the stage the card covers: its height at the bottom, or its width down the side
  measure() {
    const el = this.sheet;
    this.sheetH = 0;
    this.sheetW = 0;
    if (!el || el.hidden) return;
    const st = this.env.stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (this.side) this.sheetW = clamp(st.right - r.left + 8, 0, st.width * 0.6);
    else this.sheetH = clamp(st.bottom - r.top, 0, st.height * 0.8);
  }

  /* ---------- input ---------- */
  down(p, e) {
    if (!this.gl) return;
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    this.tapOK = this.ptrs.size === 1;
    this.gest = null;
    if (this.fly) {
      this.fly = null;
      this.dGoal = this.cam.d;
    }
  }

  pmove(e) {
    const q = this.ptrs.get(e.pointerId);
    if (!q) return;
    const px = q.x, py = q.y;
    q.x = e.clientX;
    q.y = e.clientY;
    if (Math.hypot(q.x - q.sx, q.y - q.sy) > 9) this.tapOK = false;
    if (this.calib) return;
    if (this.ptrs.size === 1) {
      const dx = q.x - px, dy = q.y - py;
      if (this.life) {
        const pxcm = this.pxmm * 10;
        this.lifeC[0] -= dx / pxcm;
        this.lifeC[1] -= dy / pxcm;
      } else if (e.shiftKey) this.pan(dx, dy);
      else this.orbit(dx, dy);
    } else if (this.ptrs.size === 2 && !this.life) {
      const [a, b] = [...this.ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (this.gest) {
        this.zoomBy(this.gest.d / Math.max(d, 1), true);
        this.pan(mx - this.gest.mx, my - this.gest.my);
      }
      this.gest = { d, mx, my };
    }
  }

  pup(e, cancel) {
    const q = this.ptrs.get(e.pointerId);
    if (!q) return;
    this.ptrs.delete(e.pointerId);
    this.gest = null;
    if (!cancel && this.tapOK && this.ptrs.size === 0 && performance.now() - q.t < 600) {
      const r = this.env.stage.getBoundingClientRect();
      this.tap(e.clientX - r.left, e.clientY - r.top);
    }
  }

  wheel(e) {
    e.preventDefault();
    if (!this.gl || this.env.overlay.open || this.calib || this.life) return;
    if (this.fly) {
      this.fly = null;
      this.dGoal = this.cam.d;
    }
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this.zoomBy(Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0015)), false);
  }

  key(e) {
    if (!this.gl) return;
    if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
    else if (e.key === 'Home') this.overview(true);
  }

  orbit(dx, dy) {
    this.cam.yaw -= dx * 0.0065;
    this.cam.pitch = clamp(this.cam.pitch + dy * 0.005, 0.04, 1.5);
  }

  // slide along the desk (only when no spider is chosen)
  pan(dx, dy) {
    if (this.sel >= 0) return;
    const k = (2 * this.camDist * Math.tan(FOV / 2)) / this.view.h;
    const c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw), t = this.cam.t;
    t[0] += -dx * k * c - dy * k * s;
    t[2] += dx * k * s - dy * k * c;
    t[0] = clamp(t[0], -this.lay.deskL / 2, this.lay.deskL / 2);
    t[2] = clamp(t[2], this.lay.deskZ0, this.lay.deskZ1 + 40);
  }

  zoomBy(k, direct) {
    const lo = this.sel >= 0 ? this.items[this.sel].L * 0.35 : 0.5;
    const d = clamp((direct ? this.cam.d : this.dGoal || this.cam.d) * k, lo, 560);
    this.dGoal = d;
    if (direct) this.cam.d = d;
  }

  tap(x, y) {
    if (this.calib || this.life || this.state !== 'play') return;
    for (const lb of this.labelHits) {
      const [bx, by, bw, bh] = lb.box;
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
        this.pick(lb.i);
        return;
      }
    }
    let best = -1, bs = 1e9;
    for (const it of this.items) {
      if (!it.vis) continue;
      const d = Math.hypot(x - it.sx, y - it.sy), lim = Math.max(it.rpx * 0.85, 22);
      if (d < lim && d / lim < bs) {
        bs = d / lim;
        best = it.i;
      }
    }
    if (best >= 0) this.pick(best);
  }

  pick(i) {
    if (i === this.sel && !this.fly) {
      this.poke(this.items[i]);
      return;
    }
    this.sfx.ui();
    this.focus(i);
  }

  // tap a spider you're already looking at, and it does what it does
  poke(it) {
    const type = it.sp.id === 'pholcus' ? 'whirl' : it.watch ? 'hop' : 'flinch';
    it.react = { type, t: 0 };
    this.env.haptic('light');
    if (type === 'whirl') this.env.toast('It whirls so fast it turns into a blur!');
    else if (type === 'hop') this.env.toast('Boing! Jumping spiders pounce on their food.');
  }

  /* ---------- every frame ---------- */
  update(dt) {
    if (!this.gl || !this.cam) return;
    this.measure();
    // the view slides smoothly when the card grows, shrinks or moves
    const ka = 1 - Math.exp(-dt * 10);
    this.shH += (this.sheetH - this.shH) * ka;
    this.shW += (this.sheetW - this.shW) * ka;
    if (this.fly) {
      const f = this.fly;
      f.t += dt;
      const k = clamp(f.t / f.dur, 0, 1), e = ease(k), z = f.zp.at(e);
      this.cam.t = z.t;
      this.cam.d = z.w / 0.73;
      this.cam.yaw = lerp(f.yaw0, f.yaw1, e);
      this.cam.pitch = lerp(f.p0, f.p1, e);
      if (k >= 1) {
        this.fly = null;
        this.cam.d = f.d1;
      }
      this.dGoal = this.cam.d;
    } else if (this.dGoal) {
      const a = 1 - Math.exp(-dt * 14);
      this.cam.d = Math.exp(lerp(Math.log(this.cam.d), Math.log(this.dGoal), a));
    }
    for (const it of this.items) this.animate(it, dt);
  }

  animate(it, dt) {
    const chosen = this.sel === it.i && !this.life;
    // jumping spiders turn, in quick little steps, to keep an eye on you
    if (it.watch && chosen && this.camDist < it.rad * 14) {
      it.tw -= dt;
      if (it.tw <= 0) {
        const want = Math.atan2(-(this.eye[2] - it.z), this.eye[0] - it.x);
        it.goalYaw = it.yaw0 + clamp(wrapA(want - it.yaw0), -1.2, 1.2);
        it.tw = 0.45 + Math.random() * 0.9;
      }
    } else it.goalYaw = it.yaw0;
    it.yaw += wrapA(it.goalYaw - it.yaw) * (1 - Math.exp(-dt * 9));
    it.dance += ((chosen ? 1 : 0) - it.dance) * (1 - Math.exp(-dt * 3));
    let ox = 0, oy = 0, oz = 0;
    const r = it.react;
    if (r) {
      r.t += dt;
      if (r.type === 'whirl') {
        const A = 0.14 * it.L * Math.max(0, 1 - r.t / 1.4);
        ox = A * Math.cos(r.t * TAU * 7);
        oz = A * Math.sin(r.t * TAU * 7);
        if (r.t > 1.4) it.react = null;
      } else if (r.type === 'hop') {
        const k = r.t / 0.38;
        oy = 3.6 * it.L * k * (1 - k);
        if (k >= 1) it.react = null;
      } else {
        const k = r.t / 0.45, back = -0.14 * it.L * Math.sin(Math.PI * Math.min(1, k));
        ox = Math.cos(it.yaw) * back;
        oz = -Math.sin(it.yaw) * back;
        if (k >= 1) it.react = null;
      }
    }
    mPose(it.M, it.x + ox, TOP + Math.max(0, oy), it.z + oz, it.yaw);
    for (const p of it.parts) {
      const busy = it.react && it.react.type === 'hop' ? 1.6 : 1;
      p.ang = p.amp * (0.25 + 0.75 * it.dance) * busy * Math.sin(this.t * TAU * p.freq * (0.6 + 0.4 * it.dance) + p.phase);
      mAxisAt(p.L, p.axis, p.ang, p.pivot);
      mMul(it.M, p.L, p.M);
    }
  }

  resized() {
    if (this.glc) {
      const { w, h } = this.view, dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (this.glc.width !== cw || this.glc.height !== ch) {
        this.glc.width = cw;
        this.glc.height = ch;
      }
      this.gdpr = dpr;
    }
    this.layoutButtons();
    const wasSide = this.side;
    if (this.sheet && this.items.length) {
      this.showSheet();
      if (wasSide !== this.side) this.measure();
    }
  }

  /* ---------- drawing the 3D ---------- */
  setCamera() {
    const { w, h } = this.view;
    const sy = (this.shH - this.topH) / h, sx = this.shW / w;
    this.focal = h / 2 / Math.tan(FOV / 2);
    if (this.life) {
      const c = this.lifeC, pxcm = this.pxmm * 10;
      const eye = [c[0], TOP + 60, c[1]];
      // seen from above with the back of the desk at the top, so the tape measure reads the right way up
      mLook(this.V, eye, [c[0], TOP, c[1]], [0, 0, -1]);
      const hw = w / 2 / pxcm, hh = h / 2 / pxcm;
      mOrtho(this.P, -hw * (1 - sx), hw * (1 + sx), -hh * (1 + sy), hh * (1 - sy), 1, 200);
      this.eye = eye;
      this.ortho = true;
      this.camDist = 60;
    } else {
      const c = this.cam, cp = Math.cos(c.pitch);
      const dir = [cp * Math.sin(c.yaw), Math.sin(c.pitch), cp * Math.cos(c.yaw)];
      const d = Math.min(c.d, roomLimit(c.t, dir));
      const eye = [c.t[0] + dir[0] * d, c.t[1] + dir[1] * d, c.t[2] + dir[2] * d];
      mLook(this.V, eye, c.t, [0, 1, 0]);
      mPersp(this.P, FOV, w / h, Math.max(1e-5, d * 0.003), 5000, sy, sx);
      this.eye = eye;
      this.ortho = false;
      this.camDist = d;
    }
    mMul(this.P, this.V, this.VP);
  }

  // the sun's view, fitted round what the camera looks at, so shadows stay sharp at every zoom
  setShadow() {
    const tgt = this.life ? [this.lifeC[0], TOP, this.lifeC[1]] : this.cam.t;
    let hs = this.life ? (Math.max(this.view.w, this.view.h) / (this.pxmm * 10)) * 0.75 : this.camDist * Math.tan(FOV / 2) * 1.6;
    hs = clamp(hs, 0.02, 240);
    const Dl = hs * 6 + 1;
    mLook(this.LV, [tgt[0] + SUN[0] * Dl, tgt[1] + SUN[1] * Dl, tgt[2] + SUN[2] * Dl], tgt, [0, 1, 0]);
    mOrtho(this.LP, -hs, hs, -hs, hs, 0, Dl * 2);
    mMul(this.LP, this.LV, this.LVP);
    this.shHS = hs;
    this.shTgt = tgt;
    this.shWorld = (2 * hs) / SHADOW;
  }

  project(p) {
    const c = xf4(this.VP, p), ww = this.ortho ? 1 : c[3];
    if (ww <= 1e-6) return null;
    return { x: ((c[0] / ww) * 0.5 + 0.5) * this.view.w, y: (0.5 - (c[1] / ww) * 0.5) * this.view.h, w: ww };
  }

  // which spiders are on screen, and how big they look
  cull() {
    const { w, h } = this.view;
    for (const it of this.items) {
      const r = Math.hypot(it.rad, it.top * 0.5) * 1.1;
      const p = xf4(this.VP, [it.x, TOP + it.top * 0.5, it.z]);
      const ww = this.ortho ? 1 : p[3];
      if (!this.ortho && ww < -r) {
        it.vis = false;
        it.rpx = 0;
        continue;
      }
      const wq = Math.max(ww, 1e-6);
      it.pxcm = this.ortho ? this.pxmm * 10 : this.focal / wq;
      it.rpx = r * it.pxcm;
      it.sx = ((p[0] / wq) * 0.5 + 0.5) * w;
      it.sy = (0.5 - (p[1] / wq) * 0.5) * h;
      it.vis = (!this.ortho && ww < r) || (it.rpx > 0.3 && it.sx > -it.rpx && it.sx < w + it.rpx && it.sy > -it.rpx && it.sy < h + it.rpx);
    }
  }

  m4(loc, m) {
    const f = this.f16;
    for (let i = 0; i < 16; i++) f[i] = m[i];
    this.gl.uniformMatrix4fv(loc, false, f);
  }

  drawD(m, M) {
    const gl = this.gl;
    mMul(this.LVP, M, this.t2);
    this.m4(this.uD, this.t2);
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }

  drawM(m, M, alpha) {
    const gl = this.gl, u = this.u, mt = m.mat;
    mMul(this.V, M, this.t1);
    this.m4(u.uMV, this.t1);
    mMul(this.LVP, M, this.t2);
    this.m4(u.uLM, this.t2);
    const f9 = this.f9;
    f9[0] = M[0]; f9[1] = M[1]; f9[2] = M[2]; f9[3] = M[4]; f9[4] = M[5]; f9[5] = M[6]; f9[6] = M[8]; f9[7] = M[9]; f9[8] = M[10];
    gl.uniformMatrix3fv(u.uNW, false, f9);
    gl.uniform1i(u.uMode, mt.mode);
    if (mt.tex) {
      gl.bindTexture(gl.TEXTURE_2D, mt.tex);
      gl.uniform1i(u.uUseTex, 1);
      gl.uniform2f(u.uUVS, mt.uvs[0], mt.uvs[1]);
    } else gl.uniform1i(u.uUseTex, 0);
    gl.uniform1f(u.uDetail, mt.detail);
    gl.uniform2f(u.uDetS, mt.detS[0], mt.detS[1]);
    gl.uniform1f(u.uSheen, mt.sheen);
    gl.uniform1f(u.uAlpha, alpha === undefined ? mt.alpha : alpha);
    gl.uniform1f(u.uEmit, mt.emit);
    gl.bindVertexArray(m.vao);
    gl.drawElements(m.prim, m.count, gl.UNSIGNED_INT, 0);
  }

  renderGL() {
    const gl = this.gl;
    if (!gl || this.lost || !this.items.length || !this.cam) return;
    this.setCamera();
    this.setShadow();
    this.cull();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    // 1. the shadow map, seen from the sun
    if (this.shOK) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.pD);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      for (const m of this.room) if (m.cast) this.drawD(m, this.I);
      const reach = this.shHS * 2.2;
      for (const it of this.items) {
        if (Math.abs(it.x - this.shTgt[0]) > reach + it.rad || Math.abs(it.z - this.shTgt[2]) > reach + it.rad) continue;
        this.drawD(it.mesh, it.M);
        for (const p of it.parts) this.drawD(p.mesh, p.M);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2. the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.glc.width, this.glc.height);
    gl.clearColor(0.08, 0.07, 0.09, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pM);
    const u = this.u, V = this.V;
    this.m4(u.uP, this.P);
    const sv = norm([V[0] * SUN[0] + V[4] * SUN[1] + V[8] * SUN[2], V[1] * SUN[0] + V[5] * SUN[1] + V[9] * SUN[2], V[2] * SUN[0] + V[6] * SUN[1] + V[10] * SUN[2]]);
    gl.uniform3f(u.uSunV, sv[0], sv[1], sv[2]);
    gl.uniform3f(u.uSunCol, 2.45, 2.3, 2.05);
    gl.uniform3f(u.uSky, 0.36, 0.4, 0.47);
    gl.uniform3f(u.uGround, 0.17, 0.135, 0.1);
    gl.uniform3f(u.uWinW, WIN[0], WIN[1], WIN[2]);
    gl.uniformMatrix3fv(u.uCamW, false, new Float32Array([V[0], V[4], V[8], V[1], V[5], V[9], V[2], V[6], V[10]]));
    gl.uniform1f(u.uLogF, 1 / Math.log2(5001));
    gl.uniform1f(u.uExpo, 1.05);
    gl.uniform1i(u.uOrtho, this.ortho ? 1 : 0);
    gl.uniform1f(u.uShTexel, 1 / SHADOW);
    gl.uniform1f(u.uNOff, this.shWorld * 1.5);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.noise);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.digits);
    gl.activeTexture(gl.TEXTURE0);
    for (const m of this.room) this.drawM(m, this.I);
    for (const it of this.items) {
      if (!it.vis) continue;
      this.drawM(it.mesh, it.M);
      for (const p of it.parts) this.drawM(p.mesh, p.M);
    }
    // the hairs last, softly blended: the closer you are, the clearer each one gets
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const it of this.items) {
      if (!it.vis || !it.hairMesh) continue;
      const hairW = 0.0025 + it.L * 0.0008;
      this.drawM(it.hairMesh, it.M, clamp(hairW * it.pxcm * this.gdpr, 0.12, 0.85));
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  /* ---------- drawing the labels and buttons on top ---------- */
  render() {
    this.renderGL();
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    if (this.gl && this.cam && this.items.length) {
      if (this.calib) this.drawCard(ctx);
      else {
        this.drawLabels(ctx);
        this.drawScale(ctx);
        if (this.life) this.drawLifeNote(ctx);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    this.drawButtons(ctx);
  }

  pill(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    roundRectPath(ctx, x, y, w, h, h / 2);
    ctx.fill();
  }

  drawLabels(ctx) {
    this.labelHits = [];
    if (this.life) return;
    const { h } = this.view, w = this.view.w - this.sheetW, top = this.topH, bottom = h - this.sheetH;
    const list = [];
    for (const it of this.items) {
      if (!it.vis && it.rpx === 0) continue;
      const a = this.project([it.x, TOP + it.top + Math.max(it.rad * 0.12, 0.01), it.z]);
      if (a) list.push({ it, a });
    }
    list.sort((p, q) => (q.it.i === this.sel) - (p.it.i === this.sel) || q.it.rpx - p.it.rpx);
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const placed = [];
    for (const { it, a } of list) {
      if (placed.length >= 16) break;
      const sel = it.i === this.sel;
      if (!sel && it.rpx > Math.min(w, h) * 0.8) continue;
      const txt = `${it.i + 1}  ${SHORT[it.sp.id]}`;
      const tw = ctx.measureText(txt).width + 18, th = 22, tiny = it.rpx < 7;
      // just above the spider as it looks on screen, so the tag never sits on its face
      const lx = clamp(a.x, tw / 2 + 4, w - tw / 2 - 4), ly = Math.min(a.y, it.sy - it.rpx * 0.62) - (tiny ? 30 : 16);
      if (ly < top + th / 2 || ly > bottom - th / 2 || a.x < -20 || a.x > w + 20) continue;
      const box = [lx - tw / 2, ly - th / 2, tw, th];
      if (placed.some((b) => box[0] < b[0] + b[2] + 3 && box[0] + box[2] + 3 > b[0] && box[1] < b[1] + b[3] + 2 && box[1] + box[3] + 2 > b[1])) continue;
      placed.push(box);
      if (tiny) {
        ctx.strokeStyle = sel ? 'rgba(255,216,144,0.95)' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, ly + th / 2);
        ctx.lineTo(it.sx, it.sy - 7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(it.sx, it.sy, 6, 0, TAU);
        ctx.stroke();
      }
      this.pill(ctx, box[0], box[1], tw, th, sel ? 'rgba(232,176,74,0.95)' : 'rgba(18,14,30,0.78)');
      ctx.fillStyle = sel ? '#2a1a04' : '#fff';
      ctx.fillText(txt, lx, ly + 1);
      this.labelHits.push({ i: it.i, box });
    }
  }

  // a scale bar: how long a centimetre or a millimetre is, where the camera is looking
  drawScale(ctx) {
    const { h } = this.view;
    const cmPx = this.ortho ? 1 / (this.pxmm * 10) : (2 * this.camDist * Math.tan(FOV / 2)) / h;
    const NICE = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
    let v = NICE[NICE.length - 1];
    for (const n of NICE) {
      if (n / cmPx <= 120) {
        v = n;
        break;
      }
    }
    const len = v / cmPx, x = 14, y = h - this.sheetH - 18;
    if (y < this.topH + 40) return;
    const label = v >= 1 ? `${v} cm` : `${fmtNum(v * 10)} mm`;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lw = ctx.measureText(label).width;
    this.pill(ctx, x - 8, y - 16, Math.max(len, lw) + 16, 26, 'rgba(18,14,30,0.6)');
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
    ctx.moveTo(x, y); ctx.lineTo(x + len, y);
    ctx.moveTo(x + len, y - 4); ctx.lineTo(x + len, y + 4);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, x, y - 9);
  }

  drawLifeNote(ctx) {
    const w = this.view.w - this.sheetW;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const t = 'Real size on your screen, seen from above. Drag to look round.';
    const tw = Math.min(w - 20, ctx.measureText(t).width + 20);
    this.pill(ctx, w / 2 - tw / 2, this.topH + 2, tw, 24, 'rgba(18,14,30,0.75)');
    ctx.fillStyle = '#ffd890';
    ctx.fillText(t, w / 2, this.topH + 15, w - 30);
  }

  // a bank-card outline to match against a real card, so life size is right on this screen
  drawCard(ctx) {
    const { w, h } = this.view, k = this.pxmm, port = w < h;
    const cw = (port ? CARD_H : CARD_W) * k, ch = (port ? CARD_W : CARD_H) * k;
    const cx = w / 2, cy = this.topH + (h - this.topH) / 2 + 24;
    ctx.fillStyle = 'rgba(10,8,20,0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,216,144,0.12)';
    ctx.strokeStyle = '#ffd890';
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRectPath(ctx, cx - cw / 2, cy - ch / 2, cw, ch, 3.2 * k);
    ctx.fill();
    ctx.stroke();
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    const lines = wrapText(ctx, 'Hold a bank card flat on the screen over this outline. Tap − or + until the outline is exactly the size of the card.', Math.min(w - 40, 420));
    lines.forEach((l, i) => ctx.fillText(l, cx, this.topH + 18 + i * 19));
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = '#ffd890';
    ctx.fillText(`1 cm = ${fmtNum(k * 10)} pixels`, cx, cy);
  }

  destroy() {
    super.destroy();
    if (this.sheet) this.sheet.remove();
    if (this.gl) {
      const ext = this.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
    if (this.glc) this.glc.remove();
    this.gl = null;
  }
}
