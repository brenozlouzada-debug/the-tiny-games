// core.js — shared helpers for The Tiny Games
// Storage, settings, Web Audio sound effects, haptics, game loop, particles.

/* ---------- math ---------- */
export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
export const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/* ---------- platform ---------- */
export const isIOS =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone =
  navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
export const isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/* ---------- storage ---------- */
const PREFIX = 'tinygames.';
export const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* private mode / full */ }
  },
  remove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  },
};

export const settings = Object.assign({ sound: true, haptics: true }, store.get('settings', {}));
export const saveSettings = () => store.set('settings', settings);

/* ---------- sound (Web Audio, fully synthesized) ---------- */
let ac = null;
let out = null;
let noiseBuffer = null;

// Must run inside a user gesture at least once (iOS keeps audio locked until then).
export function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ac) {
    try { ac = new AC(); } catch { return; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    out = ac.createGain();
    out.gain.value = 0.6;
    out.connect(comp);
    comp.connect(ac.destination);
    noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') {
    if (ac.resume) ac.resume();
    const s = ac.createBufferSource();
    s.buffer = ac.createBuffer(1, 1, 22050);
    s.connect(ac.destination);
    s.start(0);
  }
}

function tone(freq, dur, { type = 'sine', vol = 0.2, to = 0, delay = 0, attack = 0.004 } = {}) {
  if (!ac || !settings.sound) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, type = 'lowpass', f = 1200, to = 0, q = 0.8, delay = 0, attack = 0.003 } = {}) {
  if (!ac || !settings.sound) return;
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource();
  s.buffer = noiseBuffer;
  s.loop = true;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.setValueAtTime(f, t);
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
  fl.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl);
  fl.connect(g);
  g.connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

const PENTA = [0, 2, 4, 7, 9];
const note = (i, base = 523.25) => base * Math.pow(2, (PENTA[i % 5] + 12 * Math.floor(i / 5)) / 12);

export const sfx = {
  // UI
  ui() { tone(740, 0.08, { type: 'triangle', vol: 0.14, to: 990 }); },
  back() { tone(620, 0.09, { type: 'triangle', vol: 0.12, to: 380 }); },
  toggle(on) { tone(on ? 660 : 440, 0.1, { type: 'triangle', vol: 0.15, to: on ? 990 : 300 }); },

  // Marble Golf
  shoot(p = 0.5) {
    noise(0.14, { vol: 0.1 + p * 0.25, type: 'bandpass', f: 2400, to: 500, q: 1.2 });
    tone(220, 0.12, { vol: 0.2, to: 90 });
  },
  wall(v = 300) {
    const k = Math.min(1, v / 900);
    tone(1000 + Math.random() * 300, 0.045, { type: 'triangle', vol: 0.04 + 0.18 * k });
    noise(0.04, { vol: 0.05 + 0.12 * k, type: 'highpass', f: 1800 });
  },
  bumper() {
    tone(520, 0.14, { type: 'square', vol: 0.06, to: 1040 });
    tone(1040, 0.18, { vol: 0.12, to: 1560, delay: 0.02 });
  },
  boost() {
    tone(260, 0.3, { type: 'sawtooth', vol: 0.05, to: 1300 });
    noise(0.25, { vol: 0.08, type: 'bandpass', f: 600, to: 3000 });
  },
  sand() { noise(0.22, { vol: 0.16, type: 'lowpass', f: 900, to: 300 }); },
  splash() {
    noise(0.55, { vol: 0.3, type: 'lowpass', f: 2200, to: 200 });
    tone(380, 0.3, { vol: 0.12, to: 110, delay: 0.03 });
  },
  sink() {
    tone(320, 0.16, { vol: 0.28, to: 140 });
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.12, delay: 0.18 + i * 0.08 }));
  },

  // Rhythm Lockpicker
  tick(major) { tone(major ? 2600 : 2000, 0.018, { type: 'square', vol: major ? 0.03 : 0.018, attack: 0.001 }); },
  crack(combo, perfect) {
    const f = 440 * Math.pow(2, Math.min(combo, 16) / 12);
    tone(f, 0.12, { type: 'square', vol: 0.07 });
    tone(f * 2, 0.16, { type: 'triangle', vol: 0.12, delay: 0.015 });
    noise(0.05, { vol: 0.18, type: 'highpass', f: 3000 });
    if (perfect) tone(f * 3, 0.22, { vol: 0.07, delay: 0.05 });
  },
  wrong() {
    tone(150, 0.25, { type: 'sawtooth', vol: 0.14, to: 70 });
    noise(0.15, { vol: 0.1, f: 500 });
  },
  slip() { tone(300, 0.12, { type: 'triangle', vol: 0.07, to: 200 }); },
  warn() { tone(880, 0.07, { type: 'square', vol: 0.04 }); },
  unlock() {
    noise(0.12, { vol: 0.28, type: 'lowpass', f: 700 });
    tone(110, 0.25, { type: 'square', vol: 0.1, to: 55 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.11, delay: 0.15 + i * 0.07 }));
  },

  // Color-Chain Pop
  link(i = 0) { tone(note(i), 0.14, { type: 'triangle', vol: 0.13 }); },
  unlink() { tone(330, 0.06, { type: 'triangle', vol: 0.07 }); },
  charge() { tone(880, 0.2, { type: 'sine', vol: 0.1, to: 1760 }); },
  pop(i = 0) {
    const f = note(i, 392);
    tone(f, 0.09, { vol: 0.11, to: f * 1.5 });
    noise(0.05, { vol: 0.06, type: 'bandpass', f: 2500 });
  },
  line() {
    noise(0.35, { vol: 0.2, type: 'bandpass', f: 400, to: 4000, q: 2 });
    tone(300, 0.3, { type: 'sawtooth', vol: 0.05, to: 1200 });
  },
  bomb() {
    noise(0.6, { vol: 0.38, type: 'lowpass', f: 900, to: 60 });
    tone(130, 0.45, { vol: 0.28, to: 40 });
  },
  land() { tone(170, 0.04, { type: 'triangle', vol: 0.035 }); },
  shuffle() { [400, 500, 600, 800].forEach((f, i) => tone(f, 0.08, { type: 'triangle', vol: 0.08, delay: i * 0.05 })); },

  // Ink Path
  scribble() { noise(0.05, { vol: 0.035, type: 'bandpass', f: 2600 + Math.random() * 1400, q: 3 }); },
  release() {
    tone(660, 0.1, { type: 'triangle', vol: 0.12, to: 330 });
    noise(0.06, { vol: 0.08, type: 'highpass', f: 2500, delay: 0.02 });
  },
  spiked() {
    noise(0.3, { vol: 0.3, type: 'highpass', f: 1500, to: 400 });
    tone(240, 0.3, { type: 'sawtooth', vol: 0.1, to: 60 });
  },
  fall() { tone(700, 0.55, { type: 'triangle', vol: 0.12, to: 110 }); },

  // Trick Shot
  cannon() {
    noise(0.4, { vol: 0.34, type: 'lowpass', f: 1400, to: 90 });
    tone(130, 0.28, { vol: 0.3, to: 42 });
    noise(0.06, { vol: 0.16, type: 'highpass', f: 2500 });
  },
  boing(i = 0) {
    const f = 260 * Math.pow(2, Math.min(i, 12) / 12);
    tone(f, 0.2, { vol: 0.18, to: f * 2.2 });
    tone(f * 3, 0.08, { type: 'triangle', vol: 0.05, delay: 0.01 });
  },

  // Sky Stack
  place(i = 0, perfect = false) {
    const f = note(i % 15, 392);
    tone(f, 0.16, { type: 'triangle', vol: 0.14 });
    noise(0.06, { vol: 0.09, type: 'lowpass', f: 900 });
    if (perfect) {
      tone(f * 2, 0.24, { vol: 0.09, delay: 0.03 });
      tone(f * 3, 0.2, { type: 'triangle', vol: 0.05, delay: 0.08 });
    }
  },
  chop() {
    noise(0.13, { vol: 0.14, type: 'bandpass', f: 1900, to: 500, q: 1.4 });
    tone(210, 0.09, { type: 'triangle', vol: 0.06, to: 120 });
  },

  // Wall Hop
  hop() {
    tone(380, 0.11, { type: 'triangle', vol: 0.1, to: 860 });
    noise(0.07, { vol: 0.05, type: 'highpass', f: 3200 });
  },
  grip() { noise(0.045, { vol: 0.07, type: 'lowpass', f: 800 }); },
  gem(i = 0) {
    const f = note(5 + (i % 7), 523.25);
    tone(f, 0.12, { type: 'triangle', vol: 0.12 });
    tone(f * 1.5, 0.18, { vol: 0.07, delay: 0.05 });
  },

  // Echo
  echo(i = 0) {
    const f = [523.25, 587.33, 659.25, 783.99, 880, 1046.5][i % 6];
    tone(f, 0.55, { vol: 0.17, attack: 0.008 });
    tone(f * 2, 0.3, { type: 'triangle', vol: 0.04 });
  },

  // Brick Bounce
  paddle() { tone(300, 0.07, { type: 'square', vol: 0.05, to: 440 }); },
  brick(row = 0, broke = false) {
    const f = note(14 - Math.min(row, 14), 330);
    tone(f, broke ? 0.12 : 0.06, { type: broke ? 'triangle' : 'square', vol: broke ? 0.13 : 0.045 });
    if (broke) noise(0.06, { vol: 0.07, type: 'bandpass', f: 3000 });
  },
  powerup() { [660, 880, 1320].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.1, delay: i * 0.05 })); },

  // Mine Field
  dig(n = 0) {
    tone(250 + Math.min(n, 30) * 14, 0.07, { type: 'triangle', vol: 0.09 });
    noise(0.05, { vol: 0.06, type: 'lowpass', f: 1300 });
  },
  flag(on) { tone(on ? 880 : 520, 0.08, { type: 'triangle', vol: 0.1, to: on ? 1180 : 360 }); },

  // Dirt Rich
  scoop() {
    noise(0.09, { vol: 0.13, type: 'lowpass', f: 700, to: 250 });
    tone(140 + Math.random() * 40, 0.06, { type: 'triangle', vol: 0.05 });
  },
  squish() {
    noise(0.14, { vol: 0.12, type: 'bandpass', f: 500, to: 1400, q: 2 });
    tone(260, 0.1, { vol: 0.07, to: 180 });
  },
  rub() { noise(0.06, { vol: 0.05, type: 'bandpass', f: 3500 + Math.random() * 1500, q: 4 }); },
  coin(big) {
    tone(1318, 0.07, { type: 'square', vol: 0.04 });
    tone(1760, 0.2, { type: 'triangle', vol: 0.09, delay: 0.05 });
    if (big) tone(2637, 0.25, { vol: 0.05, delay: 0.11 });
  },
  buy() {
    tone(523, 0.08, { type: 'triangle', vol: 0.1 });
    tone(784, 0.14, { type: 'triangle', vol: 0.1, delay: 0.07 });
  },
  rare(t = 0) { [0, 1, 2, 3].forEach((k) => tone(note(3 + t + k * 2, 392), 0.3, { type: 'triangle', vol: 0.11, delay: k * 0.07 })); },


  // Candy Works
  plop(i = 0) { const f = note(5 + (i % 5), 392); tone(f, 0.1, { vol: 0.1, to: f * 0.65 }); },
  press() { tone(170, 0.07, { type: 'square', vol: 0.05, to: 120 }); noise(0.05, { vol: 0.08, f: 900 }); },

  // Speed Rush
  speedup() { tone(1175, 0.05, { type: 'triangle', vol: 0.04, to: 1400 }); },
  smash(big) {
    noise(0.28, { vol: big ? 0.26 : 0.18, type: 'lowpass', f: 2600, to: 260 });
    tone(big ? 200 : 280, 0.18, { type: 'square', vol: 0.05, to: 80 });
  },
  crash() {
    noise(0.45, { vol: 0.32, type: 'lowpass', f: 1200, to: 110 });
    tone(150, 0.4, { type: 'sawtooth', vol: 0.07, to: 45 });
  },
  trophy() { tone(1047, 0.06, { type: 'triangle', vol: 0.09 }); tone(1568, 0.14, { type: 'triangle', vol: 0.09, delay: 0.05 }); },
  stumble() { tone(260, 0.16, { type: 'square', vol: 0.06, to: 110 }); noise(0.1, { vol: 0.08, f: 700 }); },

  // Block Fit
  snap() { tone(330, 0.06, { type: 'triangle', vol: 0.11, to: 280 }); noise(0.04, { vol: 0.06, type: 'bandpass', f: 1800 }); },
  clear(n = 1) {
    for (let k = 0; k < Math.min(n + 2, 7); k++) tone(note(4 + k * 2), 0.18, { type: 'triangle', vol: 0.09, delay: k * 0.05 });
    noise(0.25, { vol: 0.06, type: 'highpass', f: 3000 });
  },

  // Reel In
  cast() { noise(0.32, { vol: 0.09, type: 'bandpass', f: 1600, to: 500, q: 1.4 }); },
  plunk() { tone(520, 0.12, { vol: 0.12, to: 170 }); noise(0.18, { vol: 0.08, type: 'lowpass', f: 900, to: 200 }); },
  bite() { tone(988, 0.07, { type: 'square', vol: 0.06 }); tone(1319, 0.1, { type: 'square', vol: 0.06, delay: 0.08 }); },
  reel() { noise(0.03, { vol: 0.035, type: 'bandpass', f: 2600, q: 5 }); },
  thrash() { noise(0.25, { vol: 0.12, type: 'lowpass', f: 1500, to: 300 }); },
  lineSnap() { noise(0.14, { vol: 0.2, type: 'highpass', f: 3000 }); tone(1300, 0.22, { vol: 0.06, to: 260 }); },
  landed(rare) {
    tone(392, 0.12, { vol: 0.1, to: 520 });
    [523, 659, 784].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.1, delay: 0.1 + i * 0.07 }));
    if (rare) tone(1568, 0.4, { type: 'triangle', vol: 0.08, delay: 0.34 });
  },
  // Buzzer Beater
  flick(p = 0.5) { noise(0.12, { vol: 0.05 + p * 0.1, type: 'bandpass', f: 1400, to: 700, q: 1.1 }); },
  rim(v = 300) {
    const k = Math.min(1, v / 700);
    tone(560 + Math.random() * 90, 0.16, { type: 'triangle', vol: 0.05 + 0.12 * k, to: 420 });
    tone(1180, 0.05, { type: 'square', vol: 0.02 + 0.04 * k });
  },
  board(v = 300) { noise(0.08, { vol: 0.06 + 0.14 * Math.min(1, v / 700), type: 'lowpass', f: 700, to: 250 }); },
  dribble(v = 300) { tone(150, 0.08, { vol: 0.05 + 0.12 * Math.min(1, v / 600), to: 70 }); },
  swish() { noise(0.28, { vol: 0.12, type: 'highpass', f: 2600, to: 5200, attack: 0.02 }); },
  buzzer() { tone(196, 0.9, { type: 'square', vol: 0.06 }); tone(198, 0.9, { type: 'sawtooth', vol: 0.04 }); },

  // Strike Lane
  roll(p = 0.5) { noise(1.4, { vol: 0.07 + p * 0.05, type: 'lowpass', f: 260, to: 160, attack: 0.08 }); },
  pins(n = 5) {
    const k = Math.min(1, n / 10);
    noise(0.35 + k * 0.3, { vol: 0.08 + k * 0.16, type: 'bandpass', f: 1800, to: 700, q: 0.9 });
    for (let i = 0; i < Math.min(5, n); i++) tone(900 + Math.random() * 700, 0.07, { type: 'triangle', vol: 0.05, delay: i * 0.035 });
  },
  gutter() { noise(0.5, { vol: 0.08, type: 'lowpass', f: 400, to: 180 }); tone(240, 0.3, { type: 'triangle', vol: 0.05, to: 150 }); },
  strike() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.11, delay: i * 0.06 })); },

  // Math Dash
  right(i = 0) { const f = note(5 + (i % 10)); tone(f, 0.1, { type: 'triangle', vol: 0.13 }); tone(f * 1.5, 0.12, { type: 'triangle', vol: 0.07, delay: 0.05 }); },
  nope() { tone(220, 0.18, { type: 'square', vol: 0.06, to: 150 }); },

  // Hidden Words
  letter(i = 0) { tone(note(4 + i), 0.05, { type: 'triangle', vol: 0.06 }); },
  found(i = 0) { [0, 2, 4].forEach((k, j) => tone(note(5 + k + (i % 3)), 0.16, { type: 'triangle', vol: 0.1, delay: j * 0.06 })); },

  // Pair Up
  flip() { noise(0.05, { vol: 0.06, type: 'bandpass', f: 2200, q: 2 }); tone(640, 0.04, { type: 'triangle', vol: 0.04 }); },
  match(i = 0) { const f = note(6 + (i % 8)); tone(f, 0.14, { type: 'triangle', vol: 0.12 }); tone(f * 2, 0.16, { vol: 0.05, delay: 0.06 }); },
  miss() { tone(330, 0.1, { type: 'triangle', vol: 0.07, to: 250 }); tone(262, 0.12, { type: 'triangle', vol: 0.06, delay: 0.08, to: 200 }); },

  // instruments for the music games and toys
  // note(freq, { inst, dur, vol, delay }): inst is 'piano', 'bell', 'marimba', 'pluck', 'organ', 'bass', 'glass' or 'chip'
  note(freq, { inst = 'piano', dur = 0.5, vol = 0.16, delay = 0 } = {}) {
    if (inst === 'bell') {
      tone(freq, dur * 2.2, { vol: vol * 0.9, delay });
      tone(freq * 2.76, dur * 0.9, { vol: vol * 0.25, delay });
      tone(freq * 5.4, dur * 0.4, { vol: vol * 0.1, delay });
    } else if (inst === 'marimba') {
      tone(freq, dur * 0.7, { vol, delay, attack: 0.002 });
      tone(freq * 4, dur * 0.15, { vol: vol * 0.3, delay, attack: 0.002 });
    } else if (inst === 'pluck') {
      tone(freq, dur * 0.8, { type: 'triangle', vol, delay, attack: 0.002 });
      tone(freq * 2, dur * 0.25, { type: 'sawtooth', vol: vol * 0.12, delay, attack: 0.002 });
    } else if (inst === 'organ') {
      tone(freq, dur, { type: 'sine', vol: vol * 0.8, delay, attack: 0.03 });
      tone(freq * 2, dur, { type: 'sine', vol: vol * 0.35, delay, attack: 0.03 });
      tone(freq * 3, dur, { type: 'sine', vol: vol * 0.15, delay, attack: 0.03 });
    } else if (inst === 'bass') {
      tone(freq, dur, { type: 'triangle', vol: vol * 1.3, delay, attack: 0.005 });
      tone(freq * 2, dur * 0.5, { type: 'square', vol: vol * 0.08, delay });
    } else if (inst === 'glass') {
      tone(freq, dur * 1.6, { vol: vol * 0.8, delay, attack: 0.03 });
      tone(freq * 2.01, dur * 1.2, { vol: vol * 0.18, delay, attack: 0.04 });
    } else if (inst === 'chip') {
      tone(freq, dur * 0.6, { type: 'square', vol: vol * 0.45, delay, attack: 0.002 });
    } else {
      tone(freq, dur, { type: 'triangle', vol, delay, attack: 0.003 });
      tone(freq * 2, dur * 0.6, { vol: vol * 0.3, delay, attack: 0.003 });
      tone(freq * 3, dur * 0.3, { vol: vol * 0.08, delay, attack: 0.003 });
    }
  },
  // drum(kind, { vol, delay }): kick, snare, hat, clap, tom, shaker
  drum(kind, { vol = 1, delay = 0 } = {}) {
    if (kind === 'kick') {
      tone(150, 0.32, { vol: 0.5 * vol, to: 42, delay, attack: 0.002 });
      noise(0.03, { vol: 0.1 * vol, type: 'lowpass', f: 900, delay });
    } else if (kind === 'snare') {
      noise(0.18, { vol: 0.24 * vol, type: 'bandpass', f: 1800, q: 0.7, delay });
      tone(190, 0.1, { type: 'triangle', vol: 0.18 * vol, to: 140, delay });
    } else if (kind === 'hat') {
      noise(0.05, { vol: 0.12 * vol, type: 'highpass', f: 7000, delay });
    } else if (kind === 'clap') {
      for (let i = 0; i < 3; i++) noise(0.06 + i * 0.04, { vol: 0.16 * vol, type: 'bandpass', f: 1400, q: 1.2, delay: delay + i * 0.012 });
    } else if (kind === 'tom') {
      tone(210, 0.28, { vol: 0.32 * vol, to: 110, delay });
    } else if (kind === 'shaker') {
      noise(0.08, { vol: 0.08 * vol, type: 'highpass', f: 4500, delay, attack: 0.02 });
    }
  },
  good(i = 0) { const f = note(5 + (i % 10)); tone(f, 0.12, { type: 'triangle', vol: 0.12 }); tone(f * 1.5, 0.14, { vol: 0.05, delay: 0.05 }); },
  bad() { tone(220, 0.16, { type: 'square', vol: 0.05, to: 140 }); noise(0.08, { vol: 0.06, type: 'lowpass', f: 600 }); },
  tap(i = 0) { tone(880 + (i % 6) * 60, 0.04, { type: 'triangle', vol: 0.08 }); },
  whoosh() { noise(0.25, { vol: 0.12, type: 'bandpass', f: 600, to: 2400, q: 1 }); },
  zap() { tone(1400, 0.16, { type: 'sawtooth', vol: 0.05, to: 300 }); noise(0.12, { vol: 0.05, type: 'highpass', f: 3000 }); },
  launch() { noise(0.5, { vol: 0.08, type: 'bandpass', f: 900, to: 3200, q: 2 }); },
  boom(big = 1) {
    noise(0.7 * big, { vol: 0.25, type: 'lowpass', f: 900, to: 120 });
    tone(90, 0.4, { vol: 0.25, to: 40 });
    noise(0.5, { vol: 0.05, type: 'highpass', f: 5000, delay: 0.08 });
  },
  crackle() { for (let i = 0; i < 6; i++) noise(0.03, { vol: 0.07, type: 'highpass', f: 4000, delay: 0.25 + Math.random() * 0.5 }); },
  bubble(p = 0.5) {
    const f = 500 + p * 700;
    noise(0.03, { vol: 0.16, type: 'bandpass', f: f * 2, q: 2 });
    tone(f, 0.05, { vol: 0.08, to: f * 1.8 });
  },
  honk() { tone(370, 0.22, { type: 'square', vol: 0.05 }); tone(466, 0.22, { type: 'square', vol: 0.04 }); },
  thud() { tone(110, 0.14, { vol: 0.3, to: 60 }); noise(0.06, { vol: 0.1, type: 'lowpass', f: 500 }); },
  slurp() { tone(300, 0.12, { vol: 0.08, to: 700 }); },
  whistle() { tone(2200, 0.35, { vol: 0.06, to: 2350 }); },
  cheer() { noise(1.1, { vol: 0.09, type: 'bandpass', f: 1500, q: 0.4, attack: 0.15 }); },

  // snug pups
  arf(i = 0) {
    const f = 520 + (i % 5) * 60;
    tone(f, 0.09, { type: 'triangle', vol: 0.1, to: f * 0.62 });
    noise(0.06, { vol: 0.05, type: 'bandpass', f: 1300, q: 1.5 });
  },
  squeak() { tone(1400, 0.07, { type: 'square', vol: 0.04, to: 2100 }); tone(2100, 0.09, { type: 'square', vol: 0.035, to: 1500, delay: 0.07 }); },
  snore() {
    noise(0.7, { vol: 0.06, type: 'bandpass', f: 260, to: 420, q: 2, attack: 0.3 });
    noise(0.6, { vol: 0.04, type: 'bandpass', f: 380, to: 200, q: 2, attack: 0.2, delay: 0.8 });
  },

  // shared
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.13, delay: i * 0.09 }));
    tone(1568, 0.5, { vol: 0.07, delay: 0.36 });
  },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.12, delay: i * 0.12 })); },
};

/* ---------- haptics ---------- */
// Android & most browsers: navigator.vibrate(). iOS Safari has no vibrate(), but on iOS 18+
// toggling a native <input switch> produces a system haptic tick, so we use that as a fallback.
const canVibrate = typeof navigator.vibrate === 'function';
const PATTERNS = { tick: 5, light: 10, medium: 18, heavy: 32, success: [14, 50, 14, 50, 28], error: [36, 40, 36] };
let iosSwitch = null;
let lastIosTick = 0;

function iosHaptic() {
  const now = performance.now();
  if (now - lastIosTick < 45) return;
  lastIosTick = now;
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function haptic(kind = 'light') {
  if (!settings.haptics) return;
  if (canVibrate) {
    // browsers only allow vibration after the user has tapped the page at least once
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(PATTERNS[kind] ?? 10); } catch { /* ignore */ }
  } else if (isIOS) {
    iosHaptic();
  }
}

/* ---------- game loop ---------- */
export function createLoop(step) {
  let raf = 0;
  let last = 0;
  let running = false;
  const frame = (t) => {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    step(dt);
    raf = requestAnimationFrame(frame);
  };
  return {
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    get running() { return running; },
  };
}

/* ---------- canvas helpers ---------- */
export function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- particles & floating text ---------- */
export class Particles {
  constructor(max = 700) {
    this.items = [];
    this.texts = [];
    this.max = max;
  }

  burst(x, y, o = {}) {
    const {
      count = 12, color = '#fff', colors = null, speed = 180, angle = 0, spread = TAU,
      life = 0.7, size = 4, gravity = 260, drag = 2.2, shape = 'circle',
    } = o;
    for (let i = 0; i < count && this.items.length < this.max; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.35 + Math.random() * 0.85);
      const l = life * (0.6 + Math.random() * 0.7);
      this.items.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors ? colors[(Math.random() * colors.length) | 0] : color,
        gravity, drag, shape, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  text(str, x, y, o = {}) {
    const life = o.life ?? 0.9;
    this.texts.push({ str, x, y, vy: o.vy ?? -70, life, max: life, color: o.color ?? '#fff', size: o.size ?? 22 });
  }

  update(dt) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const p = it[i];
      p.life -= dt;
      if (p.life <= 0) {
        it[i] = it[it.length - 1];
        it.pop();
        continue;
      }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.5 * dt);
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const p of this.items) {
      const k = p.life / p.max;
      ctx.globalAlpha = k < 0.35 ? k / 0.35 : 1;
      ctx.fillStyle = p.color;
      const s = p.size * (0.55 + 0.45 * k);
      if (p.shape === 'square') {
        const c = Math.cos(p.rot) * s * 0.5;
        const n = Math.sin(p.rot) * s * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x + c - n * 0.6, p.y + n + c * 0.6);
        ctx.lineTo(p.x - c - n * 0.6, p.y - n + c * 0.6);
        ctx.lineTo(p.x - c + n * 0.6, p.y - n - c * 0.6);
        ctx.lineTo(p.x + c + n * 0.6, p.y + n - c * 0.6);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, s / 2, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (!this.texts.length) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const t of this.texts) {
      const k = t.life / t.max;
      const pop = k > 0.85 ? 1 + (k - 0.85) * 2.5 : 1;
      ctx.globalAlpha = Math.min(1, k * 3);
      ctx.font = `900 ${Math.round(t.size * pop)}px ${FONT}`;
      ctx.lineWidth = Math.max(3, t.size * 0.2);
      ctx.strokeStyle = 'rgba(10, 6, 30, 0.75)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    this.items.length = 0;
    this.texts.length = 0;
  }
}

export class Shake {
  constructor() { this.amt = 0; this.x = 0; this.y = 0; }
  add(a) { this.amt = Math.min(22, this.amt + a); }
  update(dt) {
    this.amt *= Math.exp(-dt * 9);
    if (this.amt < 0.15) this.amt = 0;
    this.x = (Math.random() * 2 - 1) * this.amt;
    this.y = (Math.random() * 2 - 1) * this.amt;
  }
}
