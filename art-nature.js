// art-nature.js — the sky, space, weather, plants and places.
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, star, eye, blush, mouth, at, clip, clipCircle } from './artcore.js';

const pair = (fn) => {
  fn(1);
  fn(-1);
};
const cloud = (c, x, y, s, col = '#fbfcff', o = {}) => at(c, x, y, s, 0, () => shape(c, 'M-30 12C-42 12 -44 -4 -32 -6C-32 -20 -14 -24 -6 -14C0 -26 22 -26 24 -10C36 -12 42 2 34 10C32 12 30 12 28 12Z', col, { ol: '#8a9ab8', ...o }));

/* ---------- sky and space ---------- */

def('sun', '☀', (c) => {
  for (let i = 0; i < 12; i++) at(c, 50, 50, 1, (i / 12) * Math.PI * 2, () => shape(c, 'M-5 -32L0 -46L5 -32Z', '#ffb82a', { ol: '#c8700a', lw: 2 }));
  circle(c, 50, 50, 28, '#ffd23a', { ol: '#c8800a', g: 'r', hi: 0.5 });
  shine(c, 40, 40, 7, 4, -0.6, 0.5);
});

def('sunFace', '🌞', (c) => {
  for (let i = 0; i < 12; i++) at(c, 50, 50, 1, (i / 12) * Math.PI * 2, () => shape(c, 'M-5 -32L0 -46L5 -32Z', '#ffb82a', { ol: '#c8700a', lw: 2 }));
  circle(c, 50, 50, 30, '#ffd23a', { ol: '#c8800a', g: 'r', hi: 0.5 });
  pair((s) => line(c, `M${50 - s * 16} 46Q${50 - s * 11} 40 ${50 - s * 6} 46`, '#8a4a0a', 3));
  mouth(c, 38, 62, 58, 8, '#8a4a0a', 3);
  pair((s) => blush(c, 50 - s * 18, 58, 5, 'rgba(255,120,60,0.45)'));
});

def('star', ['⭐'], (c) => {
  star(c, 50, 54, 44, '#ffd23a', { ol: '#c8800a', lw: 3.5, hi: 0.4 }, 5, 0.48);
  shine(c, 40, 40, 5, 9, 0.6, 0.5);
});

def('glowStar', '🌟', (c) => {
  for (let i = 0; i < 8; i++) at(c, 50, 54, 1, (i / 8) * Math.PI * 2 + 0.4, () => line(c, 'M0 -40V-48', '#ffe680', 4));
  star(c, 50, 54, 36, '#ffe24a', { ol: '#c8800a', lw: 3.5, hi: 0.55, g: 'r' }, 5, 0.48);
  shine(c, 42, 44, 4, 8, 0.6, 0.6);
});

def('shootingStar', '🌠', (c) => {
  rrect(c, 4, 4, 92, 92, 16, '#2a2a6a', { ol: '#10103a', lw: 3 });
  shape(c, 'M62 22C44 40 26 62 10 90C34 70 56 52 78 38Z', 'rgba(255,200,90,0.55)', { ol: false, flat: true });
  shape(c, 'M64 28C48 44 34 60 22 78C40 64 56 52 74 40Z', 'rgba(255,245,200,0.85)', { ol: false, flat: true });
  star(c, 70, 30, 17, '#ffe24a', { ol: '#c8800a', lw: 2.5 }, 5, 0.48);
  for (const [x, y] of [[24, 20], [40, 14], [84, 70], [64, 82]]) dot(c, x, y, 1.6, '#ffffff');
});

def('comet', '☄', (c) => {
  shape(c, 'M60 30C40 40 20 66 6 94C30 80 54 64 70 46Z', 'rgba(255,150,60,0.6)', { ol: false, flat: true });
  shape(c, 'M56 38C44 50 30 66 18 84C34 74 50 62 64 48Z', 'rgba(255,220,120,0.7)', { ol: false, flat: true });
  circle(c, 68, 36, 18, '#a8907a', { ol: '#5a4a3a', g: 'r', hi: 0.35 });
  for (const [x, y, r] of [[62, 32, 4], [74, 42, 3], [72, 28, 2.5]]) dot(c, x, y, r, '#7a6a5a');
});

def('crescent', '🌙', (c) => {
  shape(c, 'M58 8C34 10 16 30 16 54C16 78 36 94 60 94C72 94 82 88 88 80C60 84 38 66 38 44C38 28 46 16 58 8Z', '#ffd84a', { ol: '#c8900a', hi: 0.35, lw: 3.5 });
  shine(c, 28, 50, 4, 14, 0.1, 0.45);
});

const moonFace = (c, col, dark) => {
  circle(c, 50, 50, 42, col, { ol: dark ? '#1a1a2a' : '#a8902a', g: 'r', hi: 0.3 });
  for (const [x, y, r] of [[34, 34, 8], [64, 30, 5], [62, 62, 10], [32, 66, 6], [46, 52, 4]]) circle(c, x, y, r, sh(col, -0.1), { ol: false });
};
def('fullMoon', '🌕', (c) => moonFace(c, '#ffe27a'));
def('newMoon', '🌑', (c) => moonFace(c, '#4a4a5e', true));

const globe = (c, americas) => {
  circle(c, 50, 50, 42, '#3a8ae8', { ol: '#123a7a', g: 'r', hi: 0.3 });
  clipCircle(c, 50, 50, 42, () => {
    if (americas) {
      shape(c, 'M22 14C34 10 44 18 42 28C40 36 30 36 28 44C34 48 38 54 44 54C52 58 56 66 52 76C50 86 44 92 40 96L36 96C38 86 32 76 28 68C22 58 12 52 12 40C12 28 16 18 22 14Z', '#5ac84a', { ol: '#2a6a2a', lw: 2 });
      shape(c, 'M66 10C74 10 80 16 76 22C72 26 64 22 66 10Z', '#5ac84a', { ol: '#2a6a2a', lw: 2 });
    } else {
      shape(c, 'M30 12C38 8 48 10 52 16C56 22 50 26 44 28C40 30 38 34 42 38C48 36 58 38 64 44C70 52 66 64 60 72C56 80 52 88 46 90C44 80 40 72 34 66C28 58 22 50 26 42C20 34 22 18 30 12Z', '#5ac84a', { ol: '#2a6a2a', lw: 2 });
      shape(c, 'M64 16C74 14 86 24 88 34C80 36 72 30 64 28Z', '#5ac84a', { ol: '#2a6a2a', lw: 2 });
    }
    oval(c, 50, 6, 30, 6, 'rgba(255,255,255,0.85)');
    oval(c, 50, 95, 30, 6, 'rgba(255,255,255,0.85)');
  });
  shine(c, 32, 30, 10, 6, -0.6, 0.35);
};
def('globeEurope', '🌍', (c) => globe(c, false));
def('globeAmericas', '🌎', (c) => globe(c, true));

def('milkyWay', '🌌', (c) => {
  rrect(c, 4, 4, 92, 92, 16, '#1a1a4a', { ol: '#0a0a24', lw: 3 });
  clip(c, 'M20 4H80C90 4 96 10 96 20V80C96 90 90 96 80 96H20C10 96 4 90 4 80V20C4 10 10 4 20 4Z', () => {
    shape(c, 'M-10 80C20 60 50 50 110 10L110 34C70 54 40 70 -10 100Z', 'rgba(160,120,255,0.45)', { ol: false, flat: true });
    shape(c, 'M-10 84C24 66 56 52 110 20L110 26C60 54 30 70 -10 92Z', 'rgba(255,220,255,0.55)', { ol: false, flat: true });
  });
  for (const [x, y, r] of [[20, 20, 2], [70, 76, 2.2], [84, 52, 1.5], [36, 40, 1.4], [60, 30, 1.8], [28, 70, 1.4], [78, 16, 1.4]]) dot(c, x, y, r, '#ffffff');
  star(c, 30, 26, 5, '#ffffff', { ol: false, flat: true }, 4, 0.3);
});

def('planet', '🪐', (c) => {
  ellipse(c, 50, 54, 46, 12, null, { ol: '#c8902a', lw: 6, rot: -0.35 });
  circle(c, 50, 50, 30, '#f0b45a', { ol: '#8a5a1a', g: 'r', hi: 0.3 });
  clipCircle(c, 50, 50, 30, () => {
    for (const y of [38, 50, 62]) oval(c, 50, y, 40, 3.5, 'rgba(200,110,40,0.4)', -0.35);
  });
  clip(c, 'M0 54L100 20V100H0Z', () => ellipse(c, 50, 54, 46, 12, null, { ol: '#e8b04a', lw: 6, rot: -0.35 }));
  shine(c, 40, 38, 6, 4, -0.6, 0.45);
});

/* ---------- weather ---------- */

def('cloud', '☁', (c) => cloud(c, 50, 54, 1.25));
def('sunCloud', '⛅', (c) => {
  for (let i = 0; i < 10; i++) at(c, 62, 38, 1, (i / 10) * Math.PI * 2, () => shape(c, 'M-4 -22L0 -32L4 -22Z', '#ffb82a', { ol: false }));
  circle(c, 62, 38, 20, '#ffd23a', { ol: '#c8800a', g: 'r', hi: 0.5 });
  cloud(c, 44, 62, 1.1);
});
def('snowCloud', '🌨', (c) => {
  cloud(c, 50, 38, 1.15, '#e8ecf4');
  for (const [x, y] of [[30, 74], [50, 82], [70, 74], [40, 92], [62, 94]]) star(c, x, y, 6, '#ffffff', { ol: '#6a8ab8', lw: 1.6 }, 6, 0.4);
});

def('snowflake', '❄', (c) => {
  for (let i = 0; i < 6; i++) at(c, 50, 50, 1, (i / 6) * Math.PI * 2, () => {
    line(c, 'M0 0V-42M0 -24L-10 -34M0 -24L10 -34M0 -36L-6 -42M0 -36L6 -42', '#3a7ac8', 9);
    line(c, 'M0 0V-42M0 -24L-10 -34M0 -24L10 -34M0 -36L-6 -42M0 -36L6 -42', '#d8f0ff', 5);
  });
  circle(c, 50, 50, 7, '#d8f0ff', { ol: '#3a7ac8', lw: 2.5 });
});

const snowman = (c, snowing) => {
  if (snowing) for (const [x, y] of [[14, 20], [86, 30], [20, 60], [82, 72], [12, 88]]) dot(c, x, y, 3, '#ffffff');
  circle(c, 50, 70, 26, '#fbfdff', { ol: '#7a8aa8', g: 'r', hi: 0.1 });
  circle(c, 50, 36, 18, '#fbfdff', { ol: '#7a8aa8', g: 'r', hi: 0.1 });
  rrect(c, 34, 14, 32, 6, 2, '#2a2a32');
  rrect(c, 39, 0, 22, 16, 2, '#2a2a32');
  rrect(c, 39, 10, 22, 4, 0, '#e8303a', { ol: false });
  eye(c, 44, 32, 2.6);
  eye(c, 56, 32, 2.6);
  shape(c, 'M50 38L66 41L50 43Z', '#ff8a2a', { ol: '#a04a0a', lw: 1.6 });
  rrect(c, 32, 50, 36, 7, 3, '#e8303a', { lw: 2 });
  for (const y of [64, 74, 84]) dot(c, 50, y, 2.6, '#2a2a32');
  line(c, 'M28 64L10 52M72 64L90 52', '#7a4a22', 3.5);
};
def('snowman', '⛄', (c) => snowman(c, false));
def('snowmanSnow', '☃', (c) => snowman(c, true));

def('rainbow', '🌈', (c) => {
  const cols = ['#ee3a3a', '#ff9a2a', '#ffd83a', '#4ac05a', '#3a8ae8', '#8a5ad8'];
  cols.forEach((col, i) => line(c, `M${10 + i * 6} 74A${40 - i * 6} ${40 - i * 6} 0 0 1 ${90 - i * 6} 74`, col, 6.5, { cap: 'butt' }));
  cloud(c, 18, 76, 0.55);
  cloud(c, 82, 76, 0.55);
});

def('droplet', '💧', (c) => {
  shape(c, 'M50 6C58 26 80 44 80 64C80 82 66 94 50 94C34 94 20 82 20 64C20 44 42 26 50 6Z', '#4ab0ff', { ol: '#0a4a9a', hi: 0.4 });
  shine(c, 36, 62, 5, 12, 0.2, 0.55);
});

def('wave', '🌊', (c) => {
  shape(c, 'M4 92V60C14 36 40 20 64 22C84 24 96 40 90 54C86 62 76 64 70 58C66 54 70 48 74 48C70 38 54 36 44 46C34 56 34 74 44 82C52 88 70 86 96 80V92Z', '#3a8ae8', { ol: '#0a3a7a', hi: 0.3 });
  line(c, 'M14 60C22 42 42 30 62 30C78 30 88 40 86 50', '#d8f0ff', 3.5);
  for (const [x, y] of [[80, 52], [72, 46], [86, 44]]) dot(c, x, y, 2.4, '#ffffff');
});

def('iceCube', '🧊', (c) => {
  shape(c, 'M14 34L52 18L88 32L52 48Z', '#e8f6ff', { ol: '#5a8ab8', lw: 3 });
  shape(c, 'M14 34L52 48V88L14 72Z', '#b8dcf8', { ol: '#5a8ab8', lw: 3 });
  shape(c, 'M52 48L88 32V72L52 88Z', '#9ac8f0', { ol: '#5a8ab8', lw: 3 });
  shine(c, 26, 50, 3, 10, 0, 0.7);
  shine(c, 44, 28, 10, 3, -0.3, 0.7);
});

/* ---------- places ---------- */

def('volcano', '🌋', (c) => {
  shape(c, 'M40 26C36 14 44 6 50 12C54 2 66 6 62 16C70 14 72 24 64 28Z', '#8a8a94', { ol: '#4a4a54', lw: 2.5 });
  shape(c, 'M4 92L36 36H64L96 92Z', '#8a5a3a', { hi: 0.25 });
  shape(c, 'M36 36H64L58 46C56 54 52 50 50 58C48 50 44 56 42 46Z', '#ff6a2a', { ol: '#a8300a', lw: 2.5, hi: 0.4 });
  shape(c, 'M46 46L50 58L54 46C54 62 58 70 52 82C50 70 48 66 44 60Z', '#ff8a2a', { ol: false });
});

const mountain = (c, snow) => {
  shape(c, 'M2 90L36 26L52 50L66 32L98 90Z', '#7a8aa8', { ol: '#3a4458', hi: 0.25 });
  if (snow) {
    shape(c, 'M28 40L36 26L46 42L40 40L34 46Z', '#ffffff', { ol: false });
    shape(c, 'M60 42L66 32L76 46L70 44L64 50Z', '#ffffff', { ol: false });
  }
  shape(c, 'M36 26L52 50L44 90H2Z', 'rgba(0,0,0,0.12)', { ol: false, flat: true });
};
def('mountain', '⛰', (c) => mountain(c, false));
def('snowMountain', '🏔', (c) => mountain(c, true));

def('island', '🏝', (c) => {
  shape(c, 'M2 84C20 76 80 76 98 84V94H2Z', '#3a8ae8', { ol: '#0a3a7a', lw: 2.5 });
  ellipse(c, 50, 80, 36, 10, '#f6d890', { ol: '#a8884a' });
  line(c, 'M48 78C46 60 50 44 58 32', '#8a5a2a', 6);
  for (const r of [-2.4, -1.6, -0.9, -0.2, 0.5]) at(c, 58, 32, 1, r, () => shape(c, 'M0 0C10 -8 26 -6 32 2C24 2 12 4 0 0Z', '#3ab84a', { lw: 2.5 }));
  circle(c, 56, 36, 4, '#8a5a2a', { lw: 1.6 });
});

def('beach', '🏖', (c) => {
  rrect(c, 2, 2, 96, 96, 14, '#8ad0ff', { ol: '#3a7ab8', lw: 3 });
  shape(c, 'M2 62C30 56 70 56 98 62V84C98 92 92 98 84 98H16C8 98 2 92 2 84Z', '#f6d890', { ol: false });
  shape(c, 'M2 56C30 50 70 50 98 56V62C70 58 30 58 2 62Z', '#3a8ae8', { ol: false });
  line(c, 'M54 82L46 30', '#8a5a2a', 3.5);
  shape(c, 'M18 34C28 14 62 10 76 26Z', '#ee3a4a', { ol: '#7a1018', lw: 2.5 });
  clip(c, 'M18 34C28 14 62 10 76 26Z', () => {
    for (const x of [34, 54]) line(c, `M${x} 0L${x + 4} 40`, '#ffffff', 7);
  });
  circle(c, 82, 18, 8, '#ffd23a', { ol: false });
});

def('umbrellaGround', '⛱', (c) => {
  line(c, 'M50 92L44 30', '#8a5a2a', 4);
  shape(c, 'M8 40C14 14 72 4 92 32Z', '#ee3a4a', { ol: '#7a1018', lw: 3 });
  clip(c, 'M8 40C14 14 72 4 92 32Z', () => {
    for (const x of [30, 56, 80]) line(c, `M${x} 0L${x - 6} 44`, '#ffffff', 8);
  });
  ellipse(c, 50, 92, 26, 5, '#f6d890', { ol: '#a8884a', lw: 2 });
});

def('nightCity', '🌃', (c) => {
  rrect(c, 4, 4, 92, 92, 16, '#1a2050', { ol: '#0a0a24', lw: 3 });
  clip(c, 'M20 4H80C90 4 96 10 96 20V80C96 90 90 96 80 96H20C10 96 4 90 4 80V20C4 10 10 4 20 4Z', () => {
    for (const [x, w, h, col] of [[6, 18, 40, '#3a3a6a'], [24, 16, 56, '#2e2e5a'], [40, 20, 34, '#3a3a6a'], [60, 14, 50, '#2e2e5a'], [74, 22, 42, '#3a3a6a']]) {
      rrect(c, x, 96 - h, w, h + 4, 0, col, { ol: false, flat: true });
      for (let y = 100 - h; y < 92; y += 8) for (let xx = x + 3; xx < x + w - 3; xx += 6) if ((xx + y) % 3) rrect(c, xx, y, 3, 4, 0, '#ffd870', { ol: false, flat: true });
    }
  });
  for (const [x, y] of [[20, 18], [44, 14], [70, 22], [84, 12], [56, 30]]) star(c, x, y, 4, '#ffffff', { ol: false, flat: true }, 4, 0.35);
  shape(c, 'M78 12C72 14 70 22 74 26C68 26 64 20 66 14C68 10 74 8 78 12Z', '#ffe27a', { ol: false });
});

/* ---------- plants ---------- */

const pine = (c, deco) => {
  rrect(c, 44, 78, 12, 16, 2, '#7a4a22');
  for (const [y, w] of [[62, 38], [44, 30], [26, 22]]) shape(c, `M50 ${y - 28}L${50 + w} ${y + 18}H${50 - w}Z`, '#2a9a4a', { ol: '#0e4a20', hi: 0.25 });
  if (deco) {
    for (const [x, y, col] of [[40, 70, '#ee3a3a'], [62, 66, '#ffd23a'], [46, 50, '#3a8ae8'], [58, 40, '#ee3a3a'], [50, 30, '#ffd23a'], [32, 76, '#ffd23a'], [70, 78, '#3a8ae8']]) circle(c, x, y, 3.5, col, { lw: 1.4 });
    star(c, 50, 8, 9, '#ffd23a', { ol: '#c8800a', lw: 2 });
  }
};
def('pineTree', '🌲', (c) => pine(c, false));
def('xmasTree', '🎄', (c) => pine(c, true));

def('cactus', '🌵', (c) => {
  line(c, 'M50 90V20', '#1e6a2a', 23);
  line(c, 'M50 90V20', '#4ab85a', 18);
  line(c, 'M50 56H30V36', '#1e6a2a', 15);
  line(c, 'M50 56H30V36', '#4ab85a', 10);
  line(c, 'M50 46H70V28', '#1e6a2a', 15);
  line(c, 'M50 46H70V28', '#4ab85a', 10);
  for (const [x, y] of [[46, 30], [54, 42], [46, 60], [54, 74], [30, 44], [70, 36]]) line(c, `M${x - 2} ${y}H${x + 2}`, '#e8f8d8', 1.6);
  shape(c, 'M50 6C54 6 58 10 56 14H44C42 10 46 6 50 6Z', '#ff7ab0', { lw: 2 });
  rrect(c, 28, 86, 44, 10, 3, '#c8703a');
});

def('herb', '🌿', (c) => {
  line(c, 'M30 92C40 66 52 40 74 10', '#3a8a2a', 4);
  for (const [x, y, r] of [[38, 74, -2.4], [46, 58, -2.3], [54, 44, -2.2], [62, 30, -2.1], [42, 68, -0.6], [50, 52, -0.7], [58, 38, -0.8], [68, 22, -0.9]]) at(c, x, y, 1, r, () => shape(c, 'M0 0C6 -9 20 -10 24 -4C18 3 8 4 0 0Z', '#4ab84a', { lw: 2 }));
});

def('seedling', '🌱', (c) => {
  shape(c, 'M16 92C16 80 30 74 50 74C70 74 84 80 84 92Z', '#8a5a32');
  line(c, 'M50 76C50 60 50 50 52 40', '#3a8a2a', 4.5);
  shape(c, 'M52 46C40 50 22 44 18 28C34 22 48 30 52 46Z', '#5ac84a', { lw: 2.5 });
  shape(c, 'M52 40C60 24 76 16 92 22C88 38 72 46 52 40Z', '#4ab83a', { lw: 2.5 });
});

def('clover', '🍀', (c) => {
  line(c, 'M50 52C54 70 52 84 42 94', '#2a8a2a', 5);
  for (let i = 0; i < 4; i++) at(c, 50, 50, 1, (i / 4) * Math.PI * 2 + Math.PI / 4, () => shape(c, 'M0 0C-14 -6 -20 -22 -10 -30C-4 -34 0 -28 0 -24C0 -28 4 -34 10 -30C20 -22 14 -6 0 0Z', '#3ab84a', { ol: '#1a5a1a', lw: 2.5, hi: 0.3 }));
  dot(c, 50, 50, 3, '#2a8a2a');
});

def('sunflower', '🌻', (c) => {
  line(c, 'M50 60V98', '#3a8a2a', 5);
  at(c, 50, 84, 1, 0.6, () => shape(c, 'M0 0C8 -10 22 -10 26 -4C18 4 8 4 0 0Z', '#4ab84a', { lw: 2 }));
  for (let i = 0; i < 14; i++) at(c, 50, 40, 1, (i / 14) * Math.PI * 2, () => ellipse(c, 0, -26, 6, 12, '#ffd23a', { ol: '#c8900a', lw: 1.8 }));
  circle(c, 50, 40, 17, '#7a4a1e', { ol: '#3a2008', g: 'r', hi: 0.25 });
  for (let i = 0; i < 9; i++) dot(c, 50 + Math.cos(i * 2.4) * (i * 1.4), 40 + Math.sin(i * 2.4) * (i * 1.4), 1.4, '#3a2008');
});

def('log', '🪵', (c) => {
  shape(c, 'M20 30H80C90 30 96 44 96 56C96 68 90 80 80 80H20Z', '#9a5a2a', { hi: 0.2 });
  for (const y of [42, 56, 68]) line(c, `M30 ${y}H86`, '#6a3a14', 2.5);
  ellipse(c, 20, 55, 14, 25, '#e8b878', { ol: '#6a3a14' });
  ellipse(c, 20, 55, 8, 15, null, { ol: '#b8864a', lw: 2 });
  ellipse(c, 20, 55, 3, 6, null, { ol: '#b8864a', lw: 2 });
});

def('rock', '🪨', (c) => {
  shape(c, 'M10 80C6 62 16 40 34 30C50 22 72 26 84 42C94 56 94 74 86 82C70 90 30 92 10 80Z', '#8a8a94', { ol: '#3a3a44', g: 'r', hi: 0.3 });
  line(c, 'M40 44L50 56L64 50', '#5a5a64', 2.5);
  shine(c, 40, 40, 10, 4, -0.4, 0.35);
});
