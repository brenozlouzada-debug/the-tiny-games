// spiders.js — Spider Desk: 63 real spiders (and a spider cousin, the tailless whip spider) in 3D at their real size, standing side by side on a long desk in a
// living room, from the biggest leg span (left) to the smallest (right). Drag to look around, pinch or scroll to zoom,
// tap a spider to fly to it and read about it: where it lives, how it survives, fun facts, and its size in centimetres
// and millimetres. A tape measure runs along the desk. "Life size" shows the chosen spider from above at its true size
// on the screen (a bank card checks the screen size). The 3D is drawn by the small WebGL2 engine in spider3d.js.
import { Game, clamp, lerp, FONT, roundRectPath } from './kit.js';
import { SPIDERS, DANGER } from './spiderdata.js';
import {
  TAU, DEG, STRIDE, RX, RZ, RH, NB, BABD, BFAN, BJAW, C, norm, cross, M4, mIdent, mMul, mPersp, mOrtho, mLook, mPose, mAxisAt, xf4, hash,
  buildSpider, buildRoom, buildProps, noiseCanvas, woodCanvas, floorCanvas, rugCanvas, outsideCanvas, artCanvas, digitsCanvas,
  VS, FS, VSD, FSD, VSQ, FSQ1, FSQ2, FSQ3,
} from './spider3d.js';

const FOV = 40 * DEG;
const SHADOW = 2048;
const TOP = 76; // the desk top is 76 cm above the floor
const SUN = norm([-0.52, 0.74, 0.42]); // toward the daylight from the window
const WIN = norm([-1, 0.3, -0.25]); // toward the window, for reflections in shiny things
const CARD_W = 85.6, CARD_H = 53.98; // a bank card, in mm
// Close up, the camera blurs what's in front of and behind the spider, like a macro photo: how many screen pixels
// across something far behind gets, and the most any point is blurred (half-size pixels)
const BLUR = 60, BLUR_MAX = 12;
const ONE3 = [1, 1, 1];
const SILK = C('#f4f2ee', 0.35);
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
  decoy: 'Decoy spider', delena: 'Social huntsman', cobalt: 'Cobalt blue tarantula', rosehair: 'Chilean rose tarantula',
  standrew: 'St Andrew’s cross spider', redback: 'Redback', scorpion: 'Scorpion-tailed spider', birddrop: 'Bird-dropping spider',
  portia: 'Portia', orchard: 'Orchard orb weaver', dewdrop: 'Dewdrop spider',
  whip: 'Tailless whip spider', cavespider: 'Tasmanian cave spider', sapphire: 'Gooty sapphire tarantula',
  segmented: 'Segmented trapdoor spider', lichen: 'Lichen huntsman', twotail: 'Two-tailed spider',
  falsewidow: 'Noble false widow', longhorn: 'Long-horned orb weaver', arrow: 'Arrow-shaped micrathena',
};

const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fmtNum = (x) => String(Number(x.toPrecision(3)));
// how many true spiders there are (the tailless whip spider is a spider cousin)
const NREAL = SPIDERS.filter((sp) => !sp.notSpider).length;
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

/* ---------- what each spider does when you tap it again ---------- */
// Each act moves the spider for a few seconds and then leaves it back where it started. It writes into a pose:
//   x, z    where the body has moved to (cm, in the spider's own frame: x forward, z to its left... as it first stood)
//   y       how far the body is raised (cm); h how far it has turned (radians); pitch (nose up) and roll
//   pc      the point the body tips round (the middle of the body unless an act says otherwise)
//   plant   1 keeps the feet on the desk while the body moves; 0 lets them leave it (jumping, hanging)
//   sw, up  for each leg and feeler: how far it swings forward and lifts (radians)
//   abd     how far the back of the abdomen lifts; abdY turns it sideways; fan, jaw: the peacock's flap and the jaws
//   tint    a colour change; props: silk and other things drawn with it
const sm = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const win = (t, a, b, e) => sm(a, a + e, t) * (1 - sm(b - e, b, t));
const easeIO = (u) => (1 - Math.cos(Math.PI * clamp(u, 0, 1))) / 2;
// which part of a list of durations t falls in, and how far through it (0..1)
function phase(t, durs) {
  for (let i = 0; i < durs.length; i++) {
    if (t < durs[i]) return [i, t / durs[i]];
    t -= durs[i];
  }
  return [durs.length, 1];
}
const total = (durs) => durs.reduce((a, b) => a + b, 0);

function newPose() {
  return { x: 0, y: 0, z: 0, h: 0, pitch: 0, roll: 0, pc: null, plant: 1, sw: new Float64Array(NB), up: new Float64Array(NB), abd: 0, abdY: 0, fan: 0, jaw: 0, tint: null, props: [] };
}
function resetPose(P) {
  P.x = P.y = P.z = P.h = P.pitch = P.roll = P.abd = P.abdY = P.fan = P.jaw = 0;
  P.pc = null;
  P.plant = 1;
  P.sw.fill(0);
  P.up.fill(0);
  P.tint = null;
  P.props.length = 0;
}
// walking: the legs step in two alternating sets of four (front and third on one side with second and back on the
// other), each lifting as it swings forward and pushing back while it's down
function gait(it, P, ph, amp, lift) {
  for (const l of it.rig.legs) {
    if (l.up) continue;
    const f = ph * TAU + (((l.k + (l.s > 0 ? 1 : 0)) & 1) ? Math.PI : 0);
    P.sw[l.b] += -amp * Math.cos(f);
    P.up[l.b] += Math.max(0, Math.sin(f)) * lift;
  }
  P.y += Math.abs(Math.sin(ph * TAU)) * 0.03 * it.rig.yc;
}
const legsOf = (it, k) => it.rig.legs.filter((l) => l.k === k);
const addLegs = (it, P, k, sw, up) => {
  for (const l of legsOf(it, k)) {
    P.sw[l.b] += typeof sw === 'function' ? sw(l) : sw;
    P.up[l.b] += typeof up === 'function' ? up(l) : up;
  }
};
const addPalps = (it, P, sw, up) => {
  for (const p of it.rig.palps) {
    P.sw[p.b] += sw;
    P.up[p.b] += up;
  }
};
// the soonest point of the body that's lowest at the back: for rearing up round the back end
const rearPt = (it) => [it.rig.foot[0], it.rig.yc * 0.3, 0];
// where the body faces after turning by h, and the heading that faces along direction a (both in the spider's frame)
const headFor = (a) => -a;
// keep a heading continuous as it goes round
function unwrap(prev, a) {
  while (a - prev > Math.PI) a -= TAU;
  while (a - prev < -Math.PI) a += TAU;
  return a;
}

// a loop out behind the spider and back: out along one side, round, and back along the other, arriving facing
// forward. zig adds an ant's zigzag.
function makeLoop(D, W, zig, zigN) {
  const N = 300, pts = [], len = [0];
  for (let i = 0; i <= N; i++) {
    const u = i / N, f = u * TAU;
    const x = (-D * (1 - Math.cos(f))) / 2;
    let z = (W * Math.sin(f) * (1 - Math.cos(f))) / 2;
    if (zig) z += zig * Math.sin(u * TAU * zigN) * Math.sin(Math.PI * u);
    pts.push([x, z]);
    if (i) len.push(len[i - 1] + Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]));
  }
  return { pts, len, S: len[N] };
}
function along(path, s) {
  const { pts, len } = path, n = pts.length - 1;
  s = clamp(s, 0, len[n]);
  let lo = 0, hi = n;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (len[m] <= s) lo = m;
    else hi = m;
  }
  const k = (s - len[lo]) / Math.max(1e-9, len[hi] - len[lo]);
  const a = pts[lo], b = pts[hi];
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

// run (or walk) a loop out behind and back. o: speed in body lengths a second, D and W the loop's size in leg
// reaches, crab to go sideways, zig for an ant's zigzag, feel to sweep the front legs ahead
function actRun(it, P, r, dt, o) {
  const st = r.st, R = it.rig;
  if (!st.path) {
    st.path = makeLoop(o.D * it.rad, o.W * it.rad, (o.zig || 0) * it.rad, o.zigN || 6);
    st.v = o.speed * it.L;
    st.off = o.crab ? Math.PI / 2 : 0;
    const a0 = along(st.path, 0.001 * st.path.S).a;
    st.h0 = headFor(a0) + st.off;
    st.durs = [0.5, (st.path.S / st.v) * 1.3, 0.45];
    st.ph = 0;
    st.reach = R.legs.reduce((s, l) => s + l.reach, 0) / R.legs.length;
    st.a = a0;
  }
  const [i, u] = phase(r.t, st.durs);
  if (i >= 3) return true;
  const amp = 0.26;
  let speed = 0, h;
  if (i === 0) {
    h = st.h0 * easeIO(u);
    st.ph += dt * 3;
  } else if (i === 1) {
    let k = u;
    if (o.zig) k = u + 0.018 * Math.sin(u * TAU * 7); // an ant's stop-start
    const s = easeIO(k) * st.path.S, p = along(st.path, s);
    st.a = unwrap(st.a, p.a);
    P.x = p.x;
    P.z = p.z;
    h = headFor(st.a) + st.off;
    speed = ((Math.PI / 2) * st.path.S * Math.sin(Math.PI * k)) / st.durs[1];
    st.ph += dt * clamp(speed / (4 * amp * st.reach), 2, 11);
  } else {
    const h1 = headFor(st.a) + st.off, end = -TAU * Math.round(-h1 / TAU + 0.25);
    h = h1 + (end - h1) * easeIO(u);
    st.ph += dt * 3 * (1 - u);
  }
  P.h = h;
  const busy = i === 2 ? 1 - u : 1;
  gait(it, P, st.ph, amp * busy, 0.28 * busy);
  P.pitch += (-0.04 * speed) / Math.max(1, st.v) * 0.5;
  if (o.zig) {
    // the ant-mimic waves its front legs like an ant's feelers as it goes, and bobs its "ant waist"
    for (const l of legsOf(it, 0)) {
      P.up[l.b] += 0.22 * Math.sin(r.t * 13 + l.s);
      P.sw[l.b] += 0.18 * Math.sin(r.t * 9.5 + l.s * 2);
    }
    P.abd += 0.08 * Math.sin(r.t * 11);
  }
  if (o.feel) {
    for (const l of legsOf(it, 0)) {
      P.up[l.b] += 0.32 * busy;
      P.sw[l.b] += 0.35 * busy * Math.sin(r.t * TAU * 1.3 + (l.s > 0 ? Math.PI : 0));
    }
    addPalps(it, P, 0, 0.25 * Math.max(0, Math.sin(r.t * TAU * 2.2)));
  }
  return false;
}

// jump away, tied on with a silk safety line, then turn round and jump back
function actHop(it, P, r, dt) {
  const st = r.st, R = it.rig;
  if (!st.durs) {
    st.a = Math.PI - 0.38;
    st.J = Math.min(7 * it.L, 5 * it.rad);
    st.durs = [0.45, 0.22, 0.36, 0.22, 0.4, 0.55, 0.22, 0.36, 0.22, 0.45];
    st.ph = 0;
    st.lines = [];
  }
  const [i, u] = phase(r.t, st.durs);
  if (i >= st.durs.length) return true;
  const a = st.a, J = st.J, H = 0.3 * J;
  const P1 = [J * Math.cos(a), J * Math.sin(a)];
  const h1 = headFor(a), h2 = headFor(a - Math.PI) - TAU, h3 = -TAU;
  const crouch = 0.28 * (R.yc - R.ch * 0.5);
  const fly = (from, to, k) => {
    P.x = from[0] + (to[0] - from[0]) * k;
    P.z = from[1] + (to[1] - from[1]) * k;
    P.y = 4 * H * k * (1 - k);
    P.plant = 0;
    P.pitch += 0.4 * (0.5 - k);
    addLegs(it, P, 0, 0.3, 0.5);
    addLegs(it, P, 1, 0.2, 0.3);
    addLegs(it, P, 2, -0.3, -0.05);
    addLegs(it, P, 3, -0.45, -0.1);
  };
  const steps = (rate) => {
    st.ph += dt * rate;
    gait(it, P, st.ph, 0.18, 0.2);
  };
  switch (i) {
    case 0: P.h = h1 * easeIO(u); steps(3.5); break;
    case 1: P.h = h1; P.y = -crouch * easeIO(u); break;
    case 2: P.h = h1; fly([0, 0], P1, u); if (!st.lines[0]) st.lines[0] = 1; break;
    case 3: P.h = h1; P.x = P1[0]; P.z = P1[1]; P.y = -crouch * Math.sin(Math.PI * u); break;
    case 4: P.h = h1; P.x = P1[0]; P.z = P1[1]; break;
    case 5: P.h = h1 + (h2 - h1) * easeIO(u); P.x = P1[0]; P.z = P1[1]; steps(3.5); break;
    case 6: P.h = h2; P.x = P1[0]; P.z = P1[1]; P.y = -crouch * easeIO(u); break;
    case 7: P.h = h2; fly(P1, [0, 0], u); if (!st.lines[1]) st.lines[1] = 1; break;
    case 8: P.h = h2; P.y = -crouch * Math.sin(Math.PI * u); break;
    default: P.h = h2 + (h3 - h2) * easeIO(u); steps(3.5);
  }
  // the safety lines: from where it took off to its spinnerets
  const fade = 1 - sm(total(st.durs) - 0.5, total(st.durs), r.t);
  if (st.lines[0]) P.props.push({ kind: 'line', a: home(it, 0, 0, 0), b: { bone: BABD, p: R.spin }, alpha: 0.6 * fade, end: i <= 2 });
  if (st.lines[1]) P.props.push({ kind: 'line', a: home(it, P1[0], 0, P1[1]), b: { bone: BABD, p: R.spin }, alpha: 0.6 * fade });
  return false;
}
// a point in the spider's home frame, on the desk (y up from the desk top)
const home = (it, x, y, z) => ({ home: [x, y, z] });

function actWhirl(it, P, r) {
  const A = 0.16 * it.L * Math.max(0, 1 - r.t / 1.6);
  P.x = A * Math.cos(r.t * TAU * 7);
  P.z = A * Math.sin(r.t * TAU * 7);
  P.plant = 0.5;
  return r.t > 1.6;
}

// rear up: front legs high, fangs out; o.sway sways side to side, o.drops shows venom on the fangs
function actRear(it, P, r, dt, o) {
  const T = 3, e = win(r.t, 0, T, 0.4), R = it.rig;
  P.pc = rearPt(it);
  P.pitch += 0.4 * e;
  addLegs(it, P, 0, 0.22 * e, 1.05 * e);
  addLegs(it, P, 1, 0.08 * e, 0.55 * e);
  addPalps(it, P, 0.2 * e, 0.7 * e);
  P.jaw += 0.55 * e;
  if (o.sway) {
    const s = Math.sin(r.t * TAU * 1.1) * e;
    P.z += 0.12 * it.L * s;
    P.roll += 0.07 * s;
  }
  if (o.drops) {
    const d = sm(0.5, 0.9, r.t) * (1 - sm(T - 0.4, T, r.t));
    if (d > 0.01) for (const f of R.fangs) P.props.push({ kind: 'ball', at: { bone: BJAW, p: [f[0], f[1] - 0.012 * it.L, f[2]] }, r: 0.02 * it.L * d, tint: [1, 0.96, 0.82] });
  }
  return r.t > T;
}

// turn round and kick itchy hairs off the abdomen with the back legs
function actFlick(it, P, r, dt) {
  const st = r.st, R = it.rig;
  if (!st.puffs) st.puffs = [];
  const T = 3.6;
  const turn = easeIO(r.t / 0.6), back = easeIO((r.t - (T - 0.7)) / 0.6);
  P.h = -Math.PI * turn - Math.PI * back;
  if (r.t < 0.6 || r.t > T - 0.7) {
    st.ph = (st.ph || 0) + dt * 3;
    gait(it, P, st.ph, 0.2, 0.22);
  }
  const fe = win(r.t, 0.6, T - 0.7, 0.2);
  P.abd += 0.22 * fe;
  for (const l of legsOf(it, 3)) {
    const w = Math.sin(r.t * TAU * 4.5 + (l.s > 0 ? Math.PI : 0));
    P.up[l.b] += fe * (0.45 + 0.35 * Math.max(0, w));
    P.sw[l.b] += fe * 0.35 * w;
  }
  for (const k of [0.9, 1.4, 1.9, 2.4]) if (r.t >= k && st.puffs.length < [0.9, 1.4, 1.9, 2.4].indexOf(k) + 1) st.puffs.push({ t0: k, at: it.world(BABD, R.abdTop) });
  for (const p of st.puffs) {
    const a = r.t - p.t0;
    if (a > 1.6) continue;
    const k = a / 1.6;
    const drift = it.towardCam(0.9 * it.L * k);
    P.props.push({ kind: 'puff', at: [p.at[0] + drift[0], p.at[1] + drift[1] + 0.5 * it.L * k, p.at[2] + drift[2]], r: it.L * (0.25 + 0.6 * k), alpha: 0.85 * (1 - k), tint: it.hairTint });
  }
  return r.t > T;
}

// shake the web: bob up and down fast, so it's a blur
function actShake(it, P, r) {
  const T = 1.8, d = sm(0, 0.08, r.t) * (1 - sm(0.3, T, r.t)), f = 7.5, R = it.rig;
  const A = 0.45 * (R.yc - R.ch * 0.4);
  P.y -= A * 0.5 * (1 - Math.cos(r.t * TAU * f)) * d;
  P.x += 0.06 * it.L * Math.sin(r.t * TAU * f) * d;
  return r.t > T;
}

// play dead: drop flat, pull the legs in, keep still, then come back to life
function actDead(it, P, r) {
  const T = 3.8, e = sm(0, 0.25, r.t) * (1 - sm(T - 0.6, T, r.t)), R = it.rig;
  P.plant = 0;
  P.y -= (R.yc - R.ch * 0.55) * e;
  P.roll += 0.2 * e;
  P.pitch -= 0.05 * e;
  addLegs(it, P, 0, -0.5 * e, 0.75 * e);
  addLegs(it, P, 1, -0.3 * e, 0.8 * e);
  addLegs(it, P, 2, 0.3 * e, 0.8 * e);
  addLegs(it, P, 3, 0.45 * e, 0.7 * e);
  addPalps(it, P, -0.3 * e, -0.2 * e);
  // a twitch as it wakes up
  const w = win(r.t, T - 0.9, T - 0.5, 0.1);
  if (w > 0) for (const l of R.legs) P.up[l.b] += 0.1 * w * Math.sin(r.t * 40 + l.b);
  return r.t > T;
}

// the golden wheel spider: turn side-on, then cartwheel away and back
function actWheel(it, P, r) {
  const R = it.rig, durs = [0.45, 1.5, 1.5, 0.45], [i, u] = phase(r.t, durs);
  if (i >= 4) return true;
  const Rw = 0.87 * it.rad, turns = 1.5 * TAU; // as far out as its longest leg-spokes reach
  let rho = 0, h = -Math.PI / 2;
  if (i === 0) h *= easeIO(u);
  else if (i === 1) rho = turns * easeIO(u);
  else if (i === 2) rho = turns * (1 - easeIO(u));
  else h *= 1 - easeIO(u);
  const f = sm(0, 1.1, rho);
  P.h = h;
  P.roll = rho;
  P.y = (Rw - R.cen[1]) * f;
  P.plant = 1 - f;
  // the legs spread out round the body like the spokes of a wheel
  for (const l of R.legs) P.up[l.b] += [1.05, 0.35, -0.35, -1.05][l.k] * f;
  const zl = Rw * rho;
  P.x = zl * Math.sin(h);
  P.z = zl * Math.cos(h);
  if (i === 0 || i === 3) {
    r.st.ph = (r.st.ph || 0) + 0.05;
    gait(it, P, r.st.ph, 0.2, 0.2);
  }
  return false;
}

// spit two zigzag lines of glue over the prey in front
function actSpit(it, P, r) {
  const T = 2.6, e = win(r.t, 0, T, 0.25), R = it.rig;
  P.pc = rearPt(it);
  P.pitch += 0.1 * e;
  if (r.t > 0.4 && r.t < 0.6) P.h += 0.1 * Math.sin((r.t - 0.4) * TAU * 15);
  if (r.t > 0.4) {
    const x0 = R.foot[1] + 0.05 * it.L;
    P.props.push({ kind: 'zig', base: true, at: [x0, 0.012 * it.L, 0], sx: 2 * it.rad, sz: 1.1 * it.rad, cut: sm(0.4, 0.5, r.t), alpha: 0.95 * (1 - sm(T - 0.6, T, r.t)) });
  }
  return r.t > T;
}

// the ogre-faced spider: hold up the net, then lunge and throw it over something below
function actNet(it, P, r) {
  const T = 3.4, e1 = sm(0, 0.5, r.t) * (1 - sm(T - 0.5, T, r.t)), e2 = win(r.t, 1.2, 2.6, 0.18);
  P.pc = rearPt(it);
  P.pitch -= 0.4 * e2;
  P.x += 0.12 * it.L * e2;
  addLegs(it, P, 0, 0.35 * e1 - 0.6 * e2, 0.85 * e1 - 0.75 * e2);
  addLegs(it, P, 1, 0.15 * e1 - 0.7 * e2, 0.55 * e1 - 0.4 * e2);
  const L0 = legsOf(it, 0), L1 = legsOf(it, 1);
  if (e1 > 0.02) {
    const left = (ls) => ls.find((l) => l.s < 0), right = (ls) => ls.find((l) => l.s > 0);
    P.props.push({ kind: 'net', c00: { bone: left(L0).b, p: left(L0).tip }, c10: { bone: right(L0).b, p: right(L0).tip }, c01: { bone: left(L1).b, p: left(L1).tip }, alpha: 0.85 * e1 });
  }
  return r.t > T;
}

// the bolas spider: lift a leg and swing a sticky ball on a line
function actBolas(it, P, r) {
  const T = 4, e = win(r.t, 0, T, 0.4), l = it.rig.legs.find((q) => q.k === 1 && q.s > 0);
  P.up[l.b] += 1.0 * e;
  P.sw[l.b] -= 0.25 * e;
  const grow = sm(0.3, 0.9, r.t) * (1 - sm(T - 0.5, T, r.t));
  if (grow > 0.01) {
    const len = 1.4 * it.L * grow, th = 0.7 * Math.sin((r.t - 0.3) * TAU * 1.1) * grow;
    P.props.push({ kind: 'swing', from: { bone: l.b, p: l.tip }, len, th, ball: 0.1 * it.L * grow, tint: [1, 0.86, 0.5], alpha: 0.7 });
  }
  return r.t > T;
}

// the diving bell spider: a bubble of air round it
function actBubble(it, P, r) {
  const T = 4.2, R = it.rig;
  const g = sm(0.2, 1, r.t), pop = sm(T - 0.6, T, r.t);
  const wob = 1 + 0.04 * Math.sin(r.t * TAU * 2.6) * (1 - pop);
  P.props.push({ kind: 'bubble', at: { bone: 0, p: [R.cen[0], R.cen[1] * 0.6, 0] }, r: [0.66 * it.rad * g * wob * (1 + 0.2 * pop), (R.yc + R.ch) * 1.2 * g / wob * (1 + 0.2 * pop), 0.66 * it.rad * g * wob * (1 + 0.2 * pop)], alpha: 0.3 * (1 - pop) });
  addLegs(it, P, 3, 0, 0.12 * Math.max(0, Math.sin(r.t * TAU * 2)) * win(r.t, 0, T, 0.3));
  return r.t > T;
}

// the money spider: tiptoe, let out silk threads, and float away on the air
function actBalloon(it, P, r) {
  const T = 5.4, R = it.rig;
  const tip = sm(0, 0.5, r.t) * (1 - sm(T - 0.8, T - 0.3, r.t));
  const fly = sm(1.6, 2.8, r.t) * (1 - sm(3.6, T - 0.7, r.t));
  P.y += 0.3 * R.yc * tip + fly * 3.5 * it.rad;
  P.abd += 0.5 * tip;
  P.z += fly * 0.8 * it.rad * Math.sin(r.t * 1.4);
  P.plant = 1 - fly;
  for (const l of R.legs) P.up[l.b] -= 0.2 * fly;
  const th = sm(0.5, 1.6, r.t) * (1 - sm(T - 0.6, T, r.t));
  if (th > 0.01) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.4, wv = Math.sin(r.t * 2.3 + k * 1.7) * 0.25;
      P.props.push({ kind: 'thread', from: { bone: BABD, p: R.spin }, dir: [Math.cos(a) * 0.3 + wv, 1, Math.sin(a) * 0.3 - wv * 0.5], len: 9 * it.L * th, alpha: 0.5 * th });
    }
  }
  return r.t > T;
}

// the fishing spider: feel the ripples with its front legs, then dash out and grab. Portia does the same on another
// spider's web, plucking the silk to fake a trapped insect, then lunging.
function actTap(it, P, r, dt) {
  const T = 2.8, tap = win(r.t, 0.05, 1.4, 0.15), go = win(r.t, 1.5, 2.7, 0.2);
  if (it.sp.id === 'portia') {
    const a = sm(0, 0.3, r.t) * (1 - sm(T - 0.5, T, r.t));
    P.props.push({ kind: 'web', base0: true, at: [it.rig.foot[1] + 1.1 * it.rad, 0.03 * it.L, 0], r: 1.2 * it.rad, cut: 2, alpha: 0.85 * a });
  }
  for (const l of legsOf(it, 0)) P.up[l.b] += tap * 0.22 * Math.max(0, Math.sin(r.t * TAU * 3 + (l.s > 0 ? Math.PI : 0)));
  addPalps(it, P, 0, tap * 0.15 * Math.max(0, Math.sin(r.t * TAU * 3)));
  P.x += 0.7 * it.L * go;
  addLegs(it, P, 0, 0.3 * go, 0.4 * go);
  if (go > 0.05 && go < 0.98) {
    r.st.ph = (r.st.ph || 0) + dt * 7;
    gait(it, P, r.st.ph, 0.18, 0.2);
  }
  return r.t > T;
}

// the peacock spider's dance
function actDance(it, P, r, dt) {
  const T = 4.4, e = win(r.t, 0, T, 0.35);
  P.z += 0.5 * it.L * Math.sin(r.t * TAU * 0.9) * e;
  r.st.ph = (r.st.ph || 0) + dt * 3.6;
  gait(it, P, r.st.ph, 0.1 * e, 0.12 * e);
  for (const l of it.rig.legs) if (l.up) {
    P.up[l.b] += e * (0.1 + 0.2 * Math.sin(r.t * TAU * 3 + l.s * 0.6));
    P.sw[l.b] += e * 0.22 * Math.sin(r.t * TAU * 1.5 + l.s);
  }
  P.fan += e * 0.35 * Math.sin(r.t * TAU * 4) * (Math.sin(r.t * TAU * 0.5) > 0 ? 1 : 0.35);
  P.abd += e * (0.12 + 0.06 * Math.sin(r.t * TAU * 4));
  return r.t > T;
}

// the six-eyed sand spider: wriggle down and flick sand over itself
function actBury(it, P, r) {
  const T = 4.6, R = it.rig;
  const down = sm(0, 0.8, r.t) * (1 - sm(3.6, 4.2, r.t));
  P.y -= 0.4 * (R.yc - R.ch * 0.5) * down;
  P.roll += 0.08 * Math.sin(r.t * TAU * 7) * (win(r.t, 0, 1.1, 0.1) + win(r.t, 3.7, T, 0.1));
  for (const l of R.legs) P.sw[l.b] += 0.1 * Math.sin(r.t * TAU * 6 + l.b) * win(r.t, 0, 1.1, 0.1);
  const m = sm(0.25, 1.2, r.t) * (1 - sm(3.1, 3.9, r.t));
  if (m > 0.01) P.props.push({ kind: 'mound', base: true, at: [R.cen[0], 0, 0], sx: 0.62 * it.rad * (0.6 + 0.4 * m), sy: (R.yc + R.ch * 0.8) * 1.05 * m, sz: 0.55 * it.rad * (0.6 + 0.4 * m) });
  return r.t > T;
}

// lunge out and grab (o.jaws: strike with the fangs)
function actStrike(it, P, r, dt, o) {
  const T = 1.9, R = it.rig;
  const c = win(r.t, 0, 0.5, 0.15), l = win(r.t, 0.32, 1.2, 0.12), g = win(r.t, 0.55, 1.3, 0.12);
  P.y -= 0.22 * (R.yc - R.ch * 0.5) * c;
  P.x += 0.45 * it.L * l;
  addLegs(it, P, 0, 0.25 * l + 0.3 * g, 0.6 * l - 0.35 * g);
  addLegs(it, P, 1, 0.1 * l + 0.2 * g, 0.3 * l - 0.2 * g);
  addPalps(it, P, 0.1 * l, 0.4 * l);
  P.jaw += 0.6 * l;
  return r.t > T;
}
// the crab spider: snap its open front legs shut, and change colour (white, then back to yellow)
function actGrab(it, P, r) {
  const T = 4.6, w = win(r.t, 0.35, 1.5, 0.1);
  addLegs(it, P, 0, 0.55 * w, 0.18 * w);
  addLegs(it, P, 1, 0.5 * w, 0.15 * w);
  const c = sm(1.4, 2.4, r.t) * (1 - sm(3.4, 4.4, r.t));
  P.tint = [1, 1 + 0.16 * c, 1 + 3 * c];
  return r.t > T;
}
// the pelican spider: dip the neck and stab forward with the long jaws
function actPeck(it, P, r) {
  const T = 2, c = win(r.t, 0.2, 1.3, 0.15);
  P.pc = rearPt(it);
  P.pitch -= 0.28 * c;
  P.jaw += 0.9 * c;
  P.x += 0.25 * it.L * c;
  addPalps(it, P, 0.2 * c, 0.2 * c);
  return r.t > T;
}
// the long-jawed orb-weaver: stretch out flat along a stem
function actStretch(it, P, r) {
  const T = 3.6, e = win(r.t, 0, T, 0.5), R = it.rig;
  P.y -= 0.65 * (R.yc - R.ch * 0.5) * e;
  addLegs(it, P, 0, 0.36 * e, -0.06 * e);
  addLegs(it, P, 1, 0.95 * e, -0.1 * e);
  addLegs(it, P, 2, -0.9 * e, -0.1 * e);
  addLegs(it, P, 3, -0.42 * e, -0.06 * e);
  return r.t > T;
}
// climb up its silk and hang there upside down
function actHang(it, P, r) {
  const T = 5.2, R = it.rig;
  const rise = sm(0.1, 1.1, r.t) * (1 - sm(T - 1.4, T - 0.3, r.t));
  const flip = sm(0.4, 1.3, r.t) * (1 - sm(T - 1.6, T - 0.7, r.t));
  P.y += rise * (1.3 * it.rad + R.cen[1]);
  P.roll += Math.PI * flip;
  P.z += 0.12 * it.rad * Math.sin(r.t * TAU * 0.5) * rise;
  P.h += 0.35 * Math.sin(r.t * TAU * 0.22) * rise;
  P.plant = 1 - rise;
  const a = sm(0, 0.4, r.t) * (1 - sm(T - 0.4, T, r.t));
  if (a > 0.01) P.props.push({ kind: 'thread', from: { bone: BABD, p: R.spin }, dir: [0, 1, 0], len: 16 * it.rad, alpha: 0.6 * a });
  return r.t > T;
}
// Darwin's bark spider: lift the abdomen and let a silk line float off on the breeze
function actBridge(it, P, r) {
  const T = 4.8, e = win(r.t, 0, T, 0.5);
  P.abd += 0.6 * e;
  P.y += 0.12 * it.rig.yc * e;
  const len = 10 * it.rad * sm(0.5, 3.2, r.t), a = 1 - sm(3.6, 4.6, r.t);
  if (len > 0.01 && a > 0.01) P.props.push({ kind: 'wave', from: { bone: BABD, p: it.rig.spin }, len, t: r.t, alpha: 0.65 * a });
  return r.t > T;
}
// the feather-legged lace weaver: wrap its prey in silk, turning it round and round
function actWrap(it, P, r) {
  const T = 4.2, e = win(r.t, 0, T, 0.35), R = it.rig;
  for (const l of legsOf(it, 3)) {
    const w = Math.sin(r.t * TAU * 3 + (l.s > 0 ? Math.PI : 0));
    P.sw[l.b] += 0.35 * w * e;
    P.up[l.b] += 0.3 * Math.max(0, w) * e;
  }
  addLegs(it, P, 0, 0.1 * e, 0.2 * e);
  P.abd -= 0.08 * e;
  const sz = 0.9 + 0.2 * sm(0, T, r.t);
  const at = [R.foot[1] + 0.32 * it.L, 0.17 * it.L * sz, 0];
  P.props.push({ kind: 'wrap', base: true, at, sx: 0.22 * it.L * sz * e, sy: 0.16 * it.L * sz * e, sz: 0.3 * it.L * sz * e, spin: r.t * TAU * 1.5 });
  P.props.push({ kind: 'line', a: { bone: BABD, p: R.spin }, b: { base: [at[0], at[1], 0.1 * it.L] }, alpha: 0.4 * e });
  return r.t > T;
}
// the scorpion-tailed spider: curl the long tail up over the back like a scorpion
function actTail(it, P, r) {
  const T = 3.6, e = win(r.t, 0, T, 0.55);
  P.abd += (1.2 + 0.1 * Math.sin(r.t * TAU * 1.3)) * e;
  P.pitch -= 0.06 * e;
  addLegs(it, P, 0, 0.12 * e, 0.3 * e);
  addPalps(it, P, 0.1 * e, 0.25 * e);
  return r.t > T;
}
// the St Andrew's cross spider: legs held together in pairs along the arms of a silk X, then shake the web
const CROSS_SW = [-0.26, 0.36, -0.55, 0.16];
function actCross(it, P, r) {
  const T = 4.6, e = win(r.t, 0, T, 0.45), R = it.rig;
  for (let k = 0; k < 4; k++) addLegs(it, P, k, CROSS_SW[k] * e, k < 2 ? 0.04 * e : 0);
  // the zigzag bands of silk, laid out one arm after another from the middle of the head (the hub of the web),
  // each one under a pair of legs
  const a = 1 - sm(T - 0.5, T, r.t);
  if (!r.st.arms) {
    let hx = 0;
    for (const l of R.legs) hx += l.root[0] / R.legs.length;
    r.st.arms = [];
    for (const grp of [[0, 1], [2, 3]]) for (const sd of [1, -1]) {
      // where the pair's feet end up: each leg swung forward round its root by its turn in CROSS_SW
      let tx = 0, tz = 0;
      const ls = R.legs.filter((l) => grp.includes(l.k) && Math.sign(l.tip[2] - l.root[2]) === sd);
      for (const l of ls) {
        const dx = l.tip[0] - l.root[0], dz = l.tip[2] - l.root[2], ph = Math.atan2(dz, dx) - CROSS_SW[l.k] * sd;
        const rr = Math.hypot(dx, dz);
        tx += (l.root[0] + rr * Math.cos(ph)) / ls.length;
        tz += (l.root[2] + rr * Math.sin(ph)) / ls.length;
      }
      const vx = tx - hx, vz = tz, len = Math.hypot(vx, vz);
      r.st.arms.push({ hx, d: [vx / len, vz / len], len });
    }
  }
  r.st.arms.forEach((arm, k) => {
    const grow = sm(0.3 + k * 0.3, 0.9 + k * 0.3, r.t), r0 = 0.12 * arm.len, r1 = r0 + 0.88 * arm.len * grow;
    const N = Math.max(2, Math.round(60 * grow));
    if (grow < 0.02 || a < 0.01) return;
    const [dx, dz] = arm.d;
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const f = i / N, rr = r0 + (r1 - r0) * f, z = (i % 2 ? 1 : -1) * 0.06 * arm.len * (0.45 + 0.55 * f);
      const p = [arm.hx + dx * rr - dz * z, 0.02 * it.L, dz * rr + dx * z];
      if (prev) P.props.push({ kind: 'line', a: { base: prev }, b: { base: p }, alpha: a });
      prev = p;
    }
  });
  // then the shake, so fast it's a blur
  const sk = win(r.t, 2.1, 3.7, 0.1), A = 0.45 * (R.yc - R.ch * 0.4), f = 7.5;
  P.y -= A * 0.5 * (1 - Math.cos(r.t * TAU * f)) * sk;
  P.x += 0.06 * it.L * Math.sin(r.t * TAU * f) * sk;
  return r.t > T;
}
// the tailless whip spider: sweep the long whip legs round to feel for prey, then lunge and snap the spiny arms
// shut on it
function actWhip(it, P, r) {
  const T = 3.8, R = it.rig;
  const feel = win(r.t, 0, 2.3, 0.35), open = win(r.t, 1.9, 2.5, 0.2), snap = win(r.t, 2.35, 3.3, 0.06);
  for (const l of legsOf(it, 0)) {
    P.sw[l.b] += 0.45 * Math.sin(r.t * TAU * 0.85 + (l.s > 0 ? 0 : 1.6)) * feel + 0.25 * snap;
    P.up[l.b] += 0.1 * Math.sin(r.t * TAU * 1.9 + l.s) * feel;
  }
  P.x += 0.3 * it.L * snap;
  P.y -= 0.15 * R.yc * snap;
  for (const p of R.palps) {
    P.sw[p.b] += -0.45 * open + 0.3 * snap;
    P.up[p.b] += 0.35 * open - 0.1 * snap;
  }
  return r.t > T;
}
// the two-tailed spider: run round and round an insect, holding its long spinnerets over it and throwing silk on it
function actCircle(it, P, r, dt) {
  const T = 4.8, R = it.rig, st = r.st;
  const e = win(r.t, 0, T, 0.45), k = sm(0.5, T - 0.7, r.t);
  // it turns round a point just behind the tips of its spinnerets, where the insect is
  const px = R.spin[0] - 0.12 * it.L, h = -TAU * 2 * k;
  P.h = h;
  P.x = px * (1 - Math.cos(h));
  P.z = px * Math.sin(h);
  st.ph = (st.ph || 0) + dt * 9 * e;
  gait(it, P, st.ph, 0.22 * e, 0.22 * e);
  P.abd += 0.25 * e;
  const g = sm(0.6, T - 0.8, r.t), fade = 1 - sm(T - 0.5, T, r.t);
  if (g > 0.01 && fade > 0.01) {
    // (the insect stays where it is on the desk while the spider goes round it)
    const at = [px, 0.12 * it.L, 0];
    P.props.push({ kind: 'wrap', home: true, at, sx: 0.12 * it.L * g * fade, sy: 0.09 * it.L * g * fade, sz: 0.2 * it.L * g * fade, spin: 0.3 * Math.sin(r.t * 3) });
    if (Math.sin(r.t * 40) > -0.3) P.props.push({ kind: 'line', a: { bone: BABD, p: R.spin }, b: { home: at }, alpha: 0.5 * fade * e });
  }
  return r.t > T;
}
// patu: build a tiny flat orb web round itself, turning as it goes
function actWeb(it, P, r, dt) {
  const T = 5.4, k = sm(0.2, 4, r.t);
  P.h = -TAU * k;
  r.st.ph = (r.st.ph || 0) + dt * 3 * (k > 0 && k < 1 ? 1 : 0);
  gait(it, P, r.st.ph, 0.15, 0.15);
  P.props.push({ kind: 'web', base0: true, at: [0, 0.03 * it.L, 0], r: 3.2 * it.rad, cut: 0.02 + k, alpha: 0.75 * (1 - sm(T - 0.6, T, r.t)) });
  return r.t > T;
}

const ACTS = {
  run: (it, P, r, dt) => actRun(it, P, r, dt, RUN[it.sp.id] || { speed: 6, D: 2.5, W: 0.6 }),
  ant: (it, P, r, dt) => actRun(it, P, r, dt, { speed: 3.5, D: 3.6, W: 0.5, zig: 0.32, zigN: 7 }),
  feel: (it, P, r, dt) => actRun(it, P, r, dt, { speed: 1.5, D: 1.8, W: 0.45, feel: true }),
  hop: actHop,
  whirl: actWhirl,
  rear: (it, P, r, dt) => actRear(it, P, r, dt, { sway: it.sp.id === 'wandering', drops: it.sp.id === 'funnelweb' }),
  flick: actFlick,
  shake: actShake,
  dead: actDead,
  wheel: actWheel,
  spit: actSpit,
  net: actNet,
  bolas: actBolas,
  bubble: actBubble,
  balloon: actBalloon,
  tap: actTap,
  dance: actDance,
  bury: actBury,
  strike: actStrike,
  grab: actGrab,
  peck: actPeck,
  stretch: actStretch,
  hang: actHang,
  bridge: actBridge,
  wrap: actWrap,
  web: actWeb,
  tail: actTail,
  cross: actCross,
  whip: actWhip,
  circle: actCircle,
};
// how fast and far each runner goes: speed in body lengths a second, the loop's length and width in leg reaches
const RUN = {
  huntsman: { speed: 4, D: 1.4, W: 0.5, crab: true },
  delena: { speed: 5, D: 1.6, W: 0.5, crab: true },
  pinktoe: { speed: 6, D: 2, W: 0.5 },
  wolf: { speed: 8, D: 2.4, W: 0.6 },
  house: { speed: 12, D: 2.8, W: 0.6 },
  recluse: { speed: 6, D: 2.8, W: 0.6 },
  ladybird: { speed: 2.5, D: 2.6, W: 0.7 },
  sapphire: { speed: 7, D: 2, W: 0.55 },
};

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
    this.tA = M4(); this.tB = M4(); this.tC = M4(); this.tD = M4();
    this.IB = new Float32Array(NB * 16);
    for (let b = 0; b < NB; b++) this.IB[b * 16] = this.IB[b * 16 + 5] = this.IB[b * 16 + 10] = this.IB[b * 16 + 15] = 1;
    this.camOff = [0, 0, 0];
    this.caption = null;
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
      title: `${NREAL} real spiders, true to size`,
      text: 'They stand on a desk from the biggest leg span to the smallest, with a spider cousin, the tailless whip spider, among them. The tape measure shows centimetres and millimetres.',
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
      'uSunV', 'uSunCol', 'uSky', 'uGround', 'uWinW', 'uCamW', 'uSheen', 'uAlpha', 'uEmit', 'uLogF', 'uExpo', 'uOrtho', 'uB', 'uAO', 'uTint', 'uCut', 'uFur', 'uFurS']) {
      this.u[n] = gl.getUniformLocation(this.pM, n);
    }
    this.uD = gl.getUniformLocation(this.pD, 'uLM');
    this.uBD = gl.getUniformLocation(this.pD, 'uB');
    // the close-up blur: three small passes
    this.pq = [FSQ1, FSQ2, FSQ3].map((fs) => {
      const p = prog(VSQ, fs), un = {};
      for (const n of ['uCol', 'uDep', 'uHalf', 'uBlur', 'uPx', 'uLogF', 'uFocus', 'uAmt', 'uMaxC', 'uFull', 'uVig', 'uSharp']) un[n] = gl.getUniformLocation(p, n);
      return { p, u: un };
    });
    this.pp = null;
    this.postBad = false;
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
    attr(5, 1, 14);
    gl.bindVertexArray(null);
    const m = {
      vao, vb, ib, count: geo.ni, prim: geo.lines ? gl.LINES : gl.TRIANGLES, cast: mat.cast !== false,
      mat: { mode: 0, tex: null, uvs: [1, 1], detail: 0, detS: [0.3, 3], sheen: 0, alpha: 1, emit: 1, ao: false, ...mat },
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
      const rig = b.rig;
      for (const p of rig.palps) p.dir = norm([p.tip[0] - p.root[0], 0, p.tip[2] - p.root[2]]);
      const hc = C(b.sp.model.look.hairCol || b.sp.model.look.base), pc = C('#efe6d6');
      const it = {
        sp: b.sp, i: b.i, rad: b.rad, top: b.top, L: b.L, watch: b.watch, face: b.face, rig,
        x: lay.rowX0 + centers[k], z: lay.tapeZ - 0.8 - b.rad,
        yaw0, yaw: yaw0, goalYaw: yaw0, tw: 0, dance: 0, react: null,
        M: M4(), M0: M4(), MH: M4(), body: M4(), bm: Array.from({ length: NB }, () => mIdent(M4())), B: new Float32Array(NB * 16),
        P: newPose(), wx: 0, wz: 0, twT: 1 + hash(k, 9, 2) * 4, twL: null, twS: 0,
        hairTint: [hc[0] / pc[0], hc[1] / pc[1], hc[2] / pc[2]],
        vis: true, rpx: 0, sx: 0, sy: 0, pxcm: 1,
        // (detail: the fine bumpy grain on its skin, smaller on glossy spiders; see skinH in the shader)
        // (fur: how hairy it is, and how fine its hairs are: finer on small spiders, but never finer than a big
        // spider's in real life)
        mesh: this.mesh(b.g, { sheen, ao: true, detail: 1, detS: [5 / b.L, 0.0045 * b.L * (1 - 0.6 * b.sp.model.hair)], fur: Math.min(1, b.sp.model.hair * 1.1), furS: clamp(150 / b.L, 26, 420) }),
        hairMesh: b.hair.ni ? this.mesh(b.hair, { mode: 2, ao: true }) : null,
      };
      it.world = (bone, p) => xf4(it.M, xf4(it.bm[bone], p));
      it.towardCam = (d) => {
        const dx = this.eye[0] - it.wx, dz = this.eye[2] - it.wz, l = Math.hypot(dx, dz) || 1;
        return [(dx / l) * d, 0, (dz / l) * d];
      };
      mPose(it.MH, it.x, TOP, it.z, yaw0);
      this.pose(it);
      return it;
    });
    const pg = buildProps();
    this.pg = pg;
    this.props = {};
    for (const [k, geo] of Object.entries(pg)) if (!geo.lines) this.props[k] = this.mesh(geo, k === 'shade' ? { mode: 4 } : { sheen: 0.1 });
    this.makeRib();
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
    // Back away far enough to see the whole row. These views were fitted by eye to rows of 2.4, 3.2, 4, 4.9 and 6.1 m
    // (22, 33, 45, 55 and 64 spiders); a longer row needs a camera further back and lower, to stay under the ceiling.
    // [row length, portrait: x, pitch, distance, landscape: pitch, distance]
    const FIT = [[237, 12, 0.8, 228, 0.8, 226], [317, 42, 0.62, 300, 0.5, 330], [404, 72, 0.52, 360, 0.45, 420], [493, 60, 0.55, 440, 0.41, 530], [610, 0, 0.42, 440, 0.33, 540]];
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
      if (this.seen.size === SPIDERS.length) this.env.toast(`You’ve met all ${SPIDERS.length}, spiders and whip spider!`);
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
      hud.update('span', fmtSpan(M.fullSpan || M.span)); // (the whip spider: with its whip legs)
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
      el.innerHTML = `<div class="sp-name">${NREAL} real spiders and a whip spider, true to size</div>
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
        <h4>What it does</h4><p>${sp.does} <i>Tap the spider to watch it.</i></p>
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

  // tap a spider you're already looking at, and it does what it really does
  poke(it) {
    if (it.react) return;
    it.react = { type: it.sp.act, t: 0, st: {} };
    this.env.haptic('light');
    this.caption = { text: it.sp.does, t0: this.t, dur: clamp(it.sp.does.length * 0.065, 5.5, 9), i: it.i };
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
    // while the chosen spider runs, jumps or floats off, the camera follows it
    const s = this.sel >= 0 && !this.life ? this.items[this.sel] : null;
    const want = s && s.react ? [s.wx - s.x, Math.max(0, s.P.y) * 0.85, s.wz - s.z] : [0, 0, 0];
    const kf = 1 - Math.exp(-dt * 5);
    for (let k = 0; k < 3; k++) this.camOff[k] += (want[k] - this.camOff[k]) * kf;
  }

  animate(it, dt) {
    const chosen = this.sel === it.i && !this.life;
    it.dance += ((chosen ? 1 : 0) - it.dance) * (1 - Math.exp(-dt * 3));
    // jumping spiders turn, in quick little steps, to keep an eye on you
    if (it.watch && chosen && !it.react && this.camDist < it.rad * 14) {
      it.tw -= dt;
      if (it.tw <= 0) {
        const want = Math.atan2(-(this.eye[2] - it.z), this.eye[0] - it.x);
        it.goalYaw = it.yaw0 + clamp(wrapA(want - it.yaw0), -1.2, 1.2);
        it.tw = 0.45 + Math.random() * 0.9;
      }
    } else it.goalYaw = it.yaw0;
    it.yaw += wrapA(it.goalYaw - it.yaw) * (1 - Math.exp(-dt * 9));
    if (!it.vis && !it.react) return;
    const P = it.P;
    resetPose(P);
    this.idle(it, P, dt);
    if (it.react) {
      const r = it.react;
      r.t += dt;
      const act = ACTS[r.type];
      if (!act || act(it, P, r, dt)) {
        it.react = null;
        resetPose(P);
        this.idle(it, P, 0);
      }
    }
    this.pose(it);
  }

  // the little movements of a living spider: breathing, feelers moving, now and then a leg shifting its grip
  idle(it, P, dt) {
    const R = it.rig, t = this.t + it.i * 1.7;
    P.abd += 0.012 * Math.sin(t * 1.9);
    for (const p of R.palps) {
      P.up[p.b] += 0.05 * Math.sin(t * 1.3 + p.s);
      // jumping spiders flick their feelers up and down
      if (it.watch && Math.sin(t * 0.7) > 0.3) P.up[p.b] += 0.16 * Math.max(0, Math.sin(t * 11 + p.s * 1.5));
    }
    it.twT -= dt;
    if (it.twT <= 0) {
      const ls = R.legs.filter((l) => !l.up);
      it.twL = ls[Math.floor(Math.random() * ls.length)] || null;
      it.twS = 0;
      it.twT = 2.5 + Math.random() * 5;
    }
    if (it.twL) {
      it.twS += dt;
      const k = it.twS / 0.4;
      if (k < 1) {
        P.up[it.twL.b] += 0.09 * Math.sin(Math.PI * k);
        P.sw[it.twL.b] += 0.05 * Math.sin(Math.PI * k);
      } else it.twL = null;
    }
    for (const l of R.legs) {
      if (!l.up) continue;
      if (l.whip) {
        // the whip spider's feelers never stop slowly sweeping, one and then the other
        P.sw[l.b] += 0.14 * Math.sin(t * 1.3 + l.s * 1.9);
        P.up[l.b] += 0.05 * Math.sin(t * 2.1 + l.s);
      } else if (it.sp.id === 'antmimic') {
        // its front legs, held up like an ant's feelers, never stop waving
        P.up[l.b] += 0.12 * Math.sin(t * 7 + l.s * 1.3);
        P.sw[l.b] += 0.1 * Math.sin(t * 5.3 + l.s);
      } else if (it.sp.id === 'peacock') P.up[l.b] += it.dance * 0.12 * Math.sin(t * TAU * 1.3 + l.s * 0.5);
      else P.up[l.b] += 0.04 * Math.sin(t * 1.1 + l.s);
    }
    if (R.fan) P.fan += it.dance * 0.08 * Math.sin(t * TAU * 1.3 + 0.6);
  }

  // turn a pose into the spider's place in the world and the turn of each of its bones
  pose(it) {
    const P = it.P, R = it.rig, yaw = it.yaw + P.h;
    const c0 = Math.cos(it.yaw0), s0 = Math.sin(it.yaw0);
    it.wx = it.x + P.x * c0 + P.z * s0;
    it.wz = it.z - P.x * s0 + P.z * c0;
    mPose(it.M0, it.wx, TOP, it.wz, yaw);
    // the body: raised by y, tipped nose-up by pitch (round pc) and rolled round its middle
    const T = this.tA, U = this.tB, body = it.body;
    mAxisAt(T, [0, 0, 1], P.pitch, P.pc || R.cen);
    mAxisAt(U, [1, 0, 0], P.roll, R.cen);
    mMul(T, U, body);
    body[13] += P.y;
    mMul(it.M0, body, it.M);
    // keep the feet on the desk: lift or lower each leg by however much the body moved its tip up or down
    if (P.plant > 0) {
      for (const l of R.legs) {
        if (l.up) continue;
        const ty = xf4(body, l.tip)[1] - l.tip[1];
        P.up[l.b] -= Math.asin(clamp(ty / l.reach, -0.95, 0.95)) * P.plant;
      }
    }
    const bm = it.bm;
    const limb = (o, root, dir, ps, lift) => {
      mAxisAt(T, [0, 1, 0], ps, root);
      const c = Math.cos(ps), s = Math.sin(ps);
      const dx = dir[0] * c + dir[2] * s, dz = -dir[0] * s + dir[2] * c;
      mAxisAt(U, [-dz, 0, dx], lift, root);
      mMul(U, T, o);
    };
    for (const l of R.legs) limb(bm[l.b], l.root, l.dir, P.sw[l.b] * l.s, P.up[l.b]);
    // and never through it: a foot that a lunge or a stretch pushed below the desk is lifted back onto it
    if (body[5] > 0.3) {
      for (const l of R.legs) {
        for (let n = 0; n < 3; n++) {
          const y = xf4(body, xf4(bm[l.b], l.tip))[1];
          if (y >= 0) break;
          P.up[l.b] += Math.asin(clamp(-y / l.reach, 0, 0.95));
          limb(bm[l.b], l.root, l.dir, P.sw[l.b] * l.s, P.up[l.b]);
        }
      }
    }
    for (const p of R.palps) limb(bm[p.b], p.root, p.dir, -P.sw[p.b] * p.s, P.up[p.b]);
    mAxisAt(T, [0, 0, 1], -P.abd, R.abd);
    mAxisAt(U, [0, 1, 0], P.abdY, R.abd);
    mMul(T, U, bm[BABD]);
    if (R.fan) {
      mAxisAt(T, [0, 1, 0], P.fan, R.fan);
      mMul(bm[BABD], T, bm[BFAN]);
    }
    mAxisAt(bm[BJAW], [0, 0, 1], P.jaw, R.jaw);
    const B = it.B;
    for (let b = 0; b < NB; b++) {
      const m = bm[b], o = b * 16;
      for (let i = 0; i < 16; i++) B[o + i] = m[i];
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
      const c = this.cam, cp = Math.cos(c.pitch), o = this.camOff;
      const tg = [c.t[0] + o[0], c.t[1] + o[1], c.t[2] + o[2]];
      const dir = [cp * Math.sin(c.yaw), Math.sin(c.pitch), cp * Math.cos(c.yaw)];
      const d = Math.min(c.d, roomLimit(tg, dir));
      const eye = [tg[0] + dir[0] * d, tg[1] + dir[1] * d, tg[2] + dir[2] * d];
      mLook(this.V, eye, tg, [0, 1, 0]);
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

  drawD(m, M, B = this.IB) {
    const gl = this.gl;
    mMul(this.LVP, M, this.t2);
    this.m4(this.uD, this.t2);
    gl.uniformMatrix4fv(this.uBD, false, B);
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }

  // draw a mesh: M places it, B are its bones, tint changes its colour, cut is how much of its silk is laid down
  drawM(m, M, alpha, B = this.IB, tint = null, cut = 2) {
    const gl = this.gl, u = this.u, mt = m.mat;
    if (B !== this.lastB) {
      gl.uniformMatrix4fv(u.uB, false, B);
      this.lastB = B;
    }
    const tn = tint || ONE3;
    if (tn !== this.lastTint) {
      gl.uniform3f(u.uTint, tn[0], tn[1], tn[2]);
      this.lastTint = tn;
    }
    gl.uniform1i(u.uAO, mt.ao ? 1 : 0);
    gl.uniform1f(u.uCut, cut);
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
    gl.uniform1f(u.uFur, mt.fur || 0);
    gl.uniform1f(u.uFurS, mt.furS || 1);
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
        if (Math.abs(it.wx - this.shTgt[0]) > reach + it.rad * 3 || Math.abs(it.wz - this.shTgt[2]) > reach + it.rad * 3) continue;
        this.drawD(it.mesh, it.M, it.B);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2. the picture: straight to the screen, or close up into a picture of its own that then gets its blur
    const cw = this.glc.width, ch = this.glc.height, blur = this.blurAmount();
    const post = blur > 0.4 && this.ensurePost(cw, ch);
    gl.bindFramebuffer(gl.FRAMEBUFFER, post ? this.pp.ms : null);
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0.08, 0.07, 0.09, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pM);
    this.lastB = null;
    this.lastTint = null;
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
      this.drawM(it.mesh, it.M, undefined, it.B, it.P.tint);
      if (it.P.props.length) this.drawProps(it, false);
    }
    // then everything see-through, softly blended: the shade under each spider, its hairs (the closer you are, the
    // clearer each one gets), silk and bubbles
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const it of this.items) {
      if (!it.vis) continue;
      const R = it.rig, up = clamp(1 - Math.max(0, it.P.y) / (R.yc * 3 + 0.01), 0, 1);
      if (up <= 0.02 || it.rpx < 4) continue;
      const S = this.tA, T = this.tB;
      mIdent(S);
      S[0] = (R.foot[1] - R.foot[0]) * 0.75;
      S[10] = R.foot[2] * 1.9;
      S[12] = (R.foot[0] + R.foot[1]) / 2;
      S[13] = 0.004 * it.L;
      mMul(it.M0, S, T);
      this.drawM(this.props.shade, T, 0.42 * up);
    }
    for (const it of this.items) {
      if (!it.vis || !it.hairMesh) continue;
      const hairW = 0.0025 + it.L * 0.0008;
      this.drawM(it.hairMesh, it.M, clamp(hairW * it.pxcm * this.gdpr, 0.12, 0.85), it.B, it.P.tint);
    }
    // silk and bubbles write their depth, so the close-up blur knows they're near the spider and keeps them sharp
    gl.depthMask(true);
    for (const it of this.items) if (it.vis && it.P.props.length) this.drawProps(it, true);
    this.ribDraw();
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    if (post) this.postFX(blur);
  }

  // Silk threads are rebuilt every frame as thin strips turned to face the camera, a couple of pixels wide.
  makeRib() {
    const gl = this.gl, m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), count: 0, prim: gl.TRIANGLES, mat: { mode: 5, tex: null, uvs: [1, 1], detail: 0, detS: [1, 1], sheen: 0, alpha: 1, emit: 1, ao: false } };
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    const S = STRIDE * 4;
    for (const [i, n, off] of [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 2, 10], [4, 2, 12], [5, 1, 14]]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, S, off * 4);
    }
    gl.bindVertexArray(null);
    this.meshes.push(m);
    this.rib = { m, f: new Float32Array(4096 * STRIDE), q: 0, qcap: 1024, icap: 0 };
  }
  ribSeg(a, b, alpha, col, px = 2.8) {
    const R = this.rib, e = this.eye;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
    if (l < 1e-7 || alpha < 0.005) return;
    const d = [dx / l, dy / l, dz / l];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2;
    const te = this.ortho ? [0, 1, 0] : [e[0] - mx, e[1] - my, e[2] - mz], dist = Math.hypot(te[0], te[1], te[2]) || 1;
    const sd = norm(cross(d, te));
    const w = ((px / this.gdpr) * (this.ortho ? 1 / (this.pxmm * 10) : dist / this.focal)) / 2;
    if (R.q * 4 + 4 > R.f.length / STRIDE) {
      const f = new Float32Array(R.f.length * 2);
      f.set(R.f);
      R.f = f;
    }
    const f = R.f;
    let o = R.q * 4 * STRIDE;
    for (const [p, k] of [[a, -1], [a, 1], [b, 1], [b, -1]]) {
      f[o] = p[0] + sd[0] * w * k; f[o + 1] = p[1] + sd[1] * w * k; f[o + 2] = p[2] + sd[2] * w * k;
      f[o + 3] = d[0]; f[o + 4] = d[1]; f[o + 5] = d[2];
      f[o + 6] = col[0]; f[o + 7] = col[1]; f[o + 8] = col[2]; f[o + 9] = col[3];
      f[o + 10] = 0; f[o + 11] = k; f[o + 12] = 0; f[o + 13] = alpha; f[o + 14] = 0;
      o += STRIDE;
    }
    R.q++;
  }
  ribDraw() {
    const R = this.rib, gl = this.gl, m = R.m;
    if (!R.q) return;
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    gl.bufferData(gl.ARRAY_BUFFER, R.f.subarray(0, R.q * 4 * STRIDE), gl.DYNAMIC_DRAW);
    if (R.q > R.icap) {
      R.icap = Math.max(R.q, R.icap * 2, 1024);
      const ix = new Uint32Array(R.icap * 6);
      for (let q = 0; q < R.icap; q++) ix.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    }
    m.count = R.q * 6;
    this.drawM(m, this.I, 1);
    R.q = 0;
  }
  // a unit shape made of silk lines (net, zigzag glue, web, puff of hairs), placed by M; cut is how much is laid down
  ribGeo(geo, M, alpha, px, tint = null, cut = 2) {
    const f = geo.f, ix = geo.ix;
    for (let i = 0; i < geo.ni; i += 2) {
      const oa = ix[i] * STRIDE, ob = ix[i + 1] * STRIDE, ua = f[oa + 10], ub = f[ob + 10];
      if (ua > cut) continue;
      const a = xf4(M, [f[oa], f[oa + 1], f[oa + 2]]);
      let b = xf4(M, [f[ob], f[ob + 1], f[ob + 2]]);
      if (ub > cut) {
        const k = (cut - ua) / Math.max(1e-6, ub - ua);
        b = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      }
      const c = tint ? [f[oa + 6] * tint[0], f[oa + 7] * tint[1], f[oa + 8] * tint[2], f[oa + 9]] : [f[oa + 6], f[oa + 7], f[oa + 8], f[oa + 9]];
      this.ribSeg(a, b, alpha, c, px);
    }
  }

  // the silk and other things a spider makes while it shows what it does (see the acts above)
  drawProps(it, clear) {
    const g = this.props, B = this.tB, Cm = this.tC, D = this.tD;
    // a point given as [x, y, z] in the world, { bone, p } on the spider, { home } where it first stood, or { base }
    // where it stands now (both on the desk)
    const at = (q) => (Array.isArray(q) ? q : q.home ? xf4(it.MH, q.home) : q.base ? xf4(it.M0, q.base) : it.world(q.bone, q.p));
    const silk = SILK;
    // place a unit shape: in frame F, moved to t, turned by r round z, scaled by sx, sy, sz
    const place = (F, t, sx, sy, sz, r = 0) => {
      mIdent(B);
      const c = Math.cos(r), s = Math.sin(r);
      B[0] = c * sx; B[1] = s * sx; B[4] = -s * sy; B[5] = c * sy; B[10] = sz;
      B[12] = t[0]; B[13] = t[1]; B[14] = t[2];
      mMul(F, B, Cm);
      return Cm;
    };
    const world = mIdent(D);
    for (const q of it.P.props) {
      const k = q.kind;
      if (!clear) {
        if (k === 'ball') this.drawM(g.ball, place(world, at(q.at), q.r, q.r, q.r), 1, undefined, q.tint);
        else if (k === 'swing') {
          const a = at(q.from), p = [a[0] + Math.sin(q.th) * q.len, a[1] - Math.cos(q.th) * q.len, a[2]];
          this.drawM(g.ball, place(world, p, q.ball, q.ball, q.ball), 1, undefined, q.tint);
        } else if (k === 'mound') this.drawM(g.mound, place(it.M0, q.at, q.sx, q.sy, q.sz));
        else if (k === 'wrap') this.drawM(g.wrap, place(q.home ? it.MH : it.M0, q.at, q.sx, q.sy, q.sz, q.spin));
        continue;
      }
      if (k === 'line') this.ribSeg(at(q.a), at(q.b), q.alpha, silk);
      else if (k === 'thread') {
        const a = at(q.from), d = norm(q.dir);
        this.ribSeg(a, [a[0] + d[0] * q.len, a[1] + d[1] * q.len, a[2] + d[2] * q.len], q.alpha, silk);
      } else if (k === 'swing') {
        const a = at(q.from);
        this.ribSeg(a, [a[0] + Math.sin(q.th) * q.len, a[1] - Math.cos(q.th) * q.len, a[2]], q.alpha, silk);
      } else if (k === 'wave') {
        // a long thread drifting off on the breeze, rippling as it goes
        const a = at(q.from), w = norm([0.85, 0.3, 0.25]), side = norm(cross(w, [0, 1, 0])), N = 24;
        let prev = a;
        for (let i = 1; i <= N; i++) {
          const f = i / N, wob = Math.sin(f * TAU * 1.5 - q.t * 4) * f * q.len * 0.07;
          const p = [a[0] + w[0] * q.len * f + side[0] * wob, a[1] + w[1] * q.len * f + wob * 0.6 - f * f * q.len * 0.08, a[2] + w[2] * q.len * f + side[2] * wob];
          this.ribSeg(prev, p, q.alpha, silk);
          prev = p;
        }
      } else if (k === 'net') {
        const c0 = at(q.c00), c1 = at(q.c10), c2 = at(q.c01), A = this.tA;
        mIdent(A);
        for (let i = 0; i < 3; i++) {
          A[i] = c1[i] - c0[i];
          A[8 + i] = c2[i] - c0[i];
          A[12 + i] = c0[i];
        }
        this.ribGeo(this.pg.net, A, q.alpha, 2.2);
      } else if (k === 'puff') this.ribGeo(this.pg.puff, place(world, q.at, q.r, q.r, q.r), q.alpha, 1.7, q.tint);
      else if (k === 'zig') this.ribGeo(this.pg.zig, place(it.M0, q.at, q.sx, 1, q.sz), q.alpha, 3, null, q.cut);
      else if (k === 'web') this.ribGeo(this.pg.web, place(it.MH, q.at, q.r, 1, q.r), q.alpha, 2, null, q.cut);
      else if (k === 'bubble') {
        const c = at(q.at);
        mIdent(Cm);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Cm[i * 4 + j] = it.M0[i * 4 + j] * q.r[i];
        Cm[12] = c[0]; Cm[13] = c[1]; Cm[14] = c[2];
        this.drawM(g.ball, Cm, q.alpha, undefined, [0.85, 0.92, 1]);
      }
    }
  }

  // how much the close-up camera blurs what's far behind the spider (in half-size pixels); none from far away
  blurAmount() {
    if (this.life || this.postBad || this.sel < 0) return 0;
    return ((BLUR * this.gdpr) / 2) * clamp((90 - this.camDist) / 60, 0, 1);
  }

  // the pictures the blur needs: the scene (smoothed edges), its colour and depth, and two half-size pictures
  ensurePost(w, h) {
    if (this.postBad) return false;
    const gl = this.gl;
    if (this.pp && this.pp.w === w && this.pp.h === h) return true;
    this.freePost();
    try {
      const tex = (fmt, filt, tw, th) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, tw, th);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      const fb = (col, dep) => {
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        if (col) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0);
        if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0);
        return f;
      };
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
      const pp = { w, h, hw: Math.ceil(w / 2), hh: Math.ceil(h / 2), rbs: [], texs: [], fbs: [] };
      pp.ms = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, pp.ms);
      for (const [fmt, att] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
        const rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, rb);
        pp.rbs.push(rb);
      }
      const ok = () => gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      let good = ok();
      pp.col = tex(gl.RGBA8, gl.LINEAR, w, h);
      pp.dep = tex(gl.DEPTH_COMPONENT24, gl.NEAREST, w, h);
      pp.rs = fb(pp.col, pp.dep);
      good = good && ok();
      pp.ta = tex(gl.RGBA8, gl.LINEAR, pp.hw, pp.hh);
      pp.fa = fb(pp.ta);
      good = good && ok();
      pp.tb = tex(gl.RGBA8, gl.LINEAR, pp.hw, pp.hh);
      pp.fb = fb(pp.tb);
      good = good && ok();
      pp.texs.push(pp.col, pp.dep, pp.ta, pp.tb);
      pp.fbs.push(pp.ms, pp.rs, pp.fa, pp.fb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.pp = pp;
      if (!good) throw new Error('incomplete');
      return true;
    } catch {
      this.freePost();
      this.postBad = true;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return false;
    }
  }
  freePost() {
    const gl = this.gl, pp = this.pp;
    if (!pp) return;
    for (const r of pp.rbs) gl.deleteRenderbuffer(r);
    for (const t of pp.texs) gl.deleteTexture(t);
    for (const f of pp.fbs) gl.deleteFramebuffer(f);
    this.pp = null;
  }

  postFX(amt) {
    const gl = this.gl, pp = this.pp, [q1, q2, q3] = this.pq;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pp.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pp.rs);
    gl.blitFramebuffer(0, 0, pp.w, pp.h, 0, 0, pp.w, pp.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    const it = this.items[this.sel], c = xf4(it.M, it.rig.cen), e = this.eye;
    const focus = Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]), logF = 1 / Math.log2(5001), sharp = it.rad * 1.1;
    const bind = (unit, t) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    };
    const common = (q) => {
      gl.uniform1i(q.u.uDep, 1);
      gl.uniform1f(q.u.uLogF, logF);
      gl.uniform1f(q.u.uFocus, focus);
      gl.uniform1f(q.u.uAmt, amt);
      gl.uniform1f(q.u.uMaxC, BLUR_MAX);
      gl.uniform1f(q.u.uSharp, sharp);
    };
    // half size, with how blurred each point is
    gl.bindFramebuffer(gl.FRAMEBUFFER, pp.fa);
    gl.viewport(0, 0, pp.hw, pp.hh);
    gl.useProgram(q1.p);
    bind(0, pp.col);
    bind(1, pp.dep);
    gl.uniform1i(q1.u.uCol, 0);
    gl.uniform2f(q1.u.uPx, 1 / pp.w, 1 / pp.h);
    common(q1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the blur
    gl.bindFramebuffer(gl.FRAMEBUFFER, pp.fb);
    gl.useProgram(q2.p);
    bind(0, pp.ta);
    gl.uniform1i(q2.u.uHalf, 0);
    gl.uniform2f(q2.u.uPx, 1 / pp.hw, 1 / pp.hh);
    gl.uniform1f(q2.u.uMaxC, BLUR_MAX);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // onto the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pp.w, pp.h);
    gl.useProgram(q3.p);
    bind(0, pp.col);
    bind(1, pp.dep);
    bind(2, pp.tb);
    gl.uniform1i(q3.u.uCol, 0);
    gl.uniform1i(q3.u.uBlur, 2);
    common(q3);
    gl.uniform1f(q3.u.uFull, 2);
    gl.uniform1f(q3.u.uVig, 0.22);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST);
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
        this.drawCaption(ctx);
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

  // what the spider is doing, and why, while it does it
  drawCaption(ctx) {
    const c = this.caption;
    if (!c) return;
    const age = this.t - c.t0;
    if (age > c.dur || c.i !== this.sel) {
      this.caption = null;
      return;
    }
    const a = Math.min(1, age / 0.25, (c.dur - age) / 0.5);
    const w = this.view.w - this.sheetW, maxW = Math.min(520, w - 28);
    ctx.font = `600 14px ${FONT}`;
    const lines = wrapText(ctx, c.text, maxW - 28);
    const lh = 19, bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 28), bh = lines.length * lh + 18;
    const x = (w - bw) / 2, y = this.topH + 4;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(16,12,26,0.86)';
    ctx.beginPath();
    roundRectPath(ctx, x, y, bw, bh, 14);
    ctx.fill();
    ctx.fillStyle = '#f4efe6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, k) => ctx.fillText(l, w / 2, y + 9 + lh * (k + 0.5)));
    ctx.globalAlpha = 1;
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
