// art-things.js — household things, toys, music, treasure and tools.
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, star, heart, eye, blush, mouth, at, clip, clipCircle } from './artcore.js';

const pair = (fn) => {
  fn(1);
  fn(-1);
};
const tube = (c, d, col, w) => {
  line(c, d, sh(col, -0.55), w + 3.5);
  line(c, d, col, w);
};

/* ---------- spooky house things ---------- */

def('pumpkin', '🎃', (c) => {
  line(c, 'M50 24C50 16 54 10 60 8', '#3a6a2a', 6);
  for (const [x, rx] of [[30, 20], [70, 20], [42, 18], [58, 18], [50, 16]]) ellipse(c, x, 58, rx, 34, '#ff8a1a', { ol: '#8a3a0a', hi: 0.3 });
  pair((s) => shape(c, `M${50 - s * 18} 50L${50 - s * 10} 40L${50 - s * 4} 52Z`, '#3a1a08', { ol: false }));
  shape(c, 'M28 64C36 80 64 80 72 64L64 68L58 64L50 70L42 64L36 68Z', '#3a1a08', { ol: false });
  shape(c, 'M32 56C34 48 40 46 46 44', null, { ol: 'rgba(255,255,255,0.35)', lw: 3 });
});

def('topHat', '🎩', (c) => {
  ellipse(c, 50, 78, 44, 12, '#2a2a34', { ol: '#0a0a10' });
  shape(c, 'M24 78V22C24 14 76 14 76 22V78C76 84 24 84 24 78Z', '#34343e', { ol: '#0a0a10', hi: 0.25 });
  ellipse(c, 50, 20, 26, 7, '#44444e', { ol: '#0a0a10' });
  shape(c, 'M24 62C34 66 66 66 76 62V72C66 76 34 76 24 72Z', '#c8202a', { ol: false });
  shine(c, 34, 42, 3, 14, 0, 0.3);
});

def('masks', '🎭', (c) => {
  at(c, 36, 44, 1, -0.25, () => {
    shape(c, 'M-26 -30C-10 -36 10 -36 26 -30C28 0 18 30 0 34C-18 30 -28 0 -26 -30Z', '#ffd84a', { ol: '#8a6a0a', hi: 0.3 });
    pair((s) => shape(c, `M${-s * 12} -12C${-s * 16} -18 ${-s * 6} -20 ${-s * 4} -12C${-s * 6} -8 ${-s * 12} -8 ${-s * 12} -12Z`, '#3a2a10', { ol: false }));
    shape(c, 'M-12 8C-6 18 6 18 12 8C6 12 -6 12 -12 8Z', '#3a2a10', { ol: '#3a2a10', lw: 2 });
  });
  at(c, 64, 58, 1, 0.25, () => {
    shape(c, 'M-26 -30C-10 -36 10 -36 26 -30C28 0 18 30 0 34C-18 30 -28 0 -26 -30Z', '#5aa8ff', { ol: '#123a7a', hi: 0.3 });
    pair((s) => shape(c, `M${-s * 12} -10C${-s * 16} -16 ${-s * 6} -18 ${-s * 4} -10C${-s * 6} -14 ${-s * 12} -14 ${-s * 12} -10Z`, '#0a1a3a', { ol: '#0a1a3a', lw: 2 }));
    shape(c, 'M-12 16C-6 6 6 6 12 16C6 12 -6 12 -12 16Z', '#0a1a3a', { ol: '#0a1a3a', lw: 2 });
  });
});

def('urn', '⚱', (c) => {
  shape(c, 'M36 14H64L60 24C78 32 80 56 66 72L70 86H30L34 72C20 56 22 32 40 24Z', '#5a7a9a', { ol: '#1a2a3a', hi: 0.3 });
  rrect(c, 32, 10, 36, 8, 3, '#7a9aba', { ol: '#1a2a3a' });
  rrect(c, 26, 84, 48, 10, 3, '#4a6a8a', { ol: '#1a2a3a' });
  line(c, 'M28 44C38 48 62 48 72 44', '#c8b06a', 3);
  shine(c, 38, 50, 4, 12, 0.2, 0.35);
});

def('amphora', '🏺', (c) => {
  tube(c, 'M36 26C22 24 20 42 32 46', '#c8743a', 4);
  tube(c, 'M64 26C78 24 80 42 68 46', '#c8743a', 4);
  shape(c, 'M38 12H62L60 26C80 36 82 62 64 82L58 92H42L36 82C18 62 20 36 40 26Z', '#d8844a', { ol: '#6a2a0a', hi: 0.3 });
  rrect(c, 34, 8, 32, 8, 3, '#e8945a', { ol: '#6a2a0a' });
  line(c, 'M26 50H74M28 62H72', '#3a1a08', 3);
  for (let x = 32; x < 70; x += 8) shape(c, `M${x} 52L${x + 4} 60L${x + 8} 52`, null, { ol: '#3a1a08', lw: 2 });
});

def('lantern', '🏮', (c) => {
  line(c, 'M50 2V12', '#3a2a1a', 3);
  rrect(c, 36, 10, 28, 8, 3, '#2a2a2a');
  ellipse(c, 50, 50, 34, 32, '#e8302a', { hi: 0.35, g: 'r' });
  for (const rx of [12, 24]) ellipse(c, 50, 50, rx, 32, null, { ol: '#a8180a', lw: 2 });
  rrect(c, 36, 80, 28, 8, 3, '#2a2a2a');
  line(c, 'M44 88V98M50 88V98M56 88V98', '#ffcc2a', 2.5);
  oval(c, 50, 48, 12, 14, 'rgba(255,220,120,0.4)');
});

def('candle', '🕯', (c) => {
  oval(c, 50, 22, 14, 16, 'rgba(255,210,90,0.35)');
  shape(c, 'M50 6C56 16 58 24 50 30C42 24 44 16 50 6Z', '#ffb82a', { ol: '#c8600a', lw: 2 });
  shape(c, 'M50 16C53 22 53 26 50 28C47 26 47 22 50 16Z', '#fff4c0', { ol: false });
  line(c, 'M50 30V36', '#2a2a2a', 2.5);
  rrect(c, 34, 36, 32, 54, 5, '#fff2e0', { ol: '#a8987a', hi: 0.1 });
  shape(c, 'M34 42C40 46 42 56 46 52C48 46 56 46 66 42V40H34Z', '#ffffff', { ol: false });
  ellipse(c, 50, 92, 26, 6, '#b8a88a', { ol: '#6a5a3a' });
});

def('mantelClock', '🕰', (c) => {
  shape(c, 'M14 88V50C14 24 30 10 50 10C70 10 86 24 86 50V88Z', '#a8682a', { ol: '#4a2a0a', hi: 0.3 });
  rrect(c, 8, 84, 84, 10, 3, '#8a5220', { ol: '#4a2a0a' });
  circle(c, 50, 48, 26, '#fff8e8', { ol: '#c8a03a', lw: 4 });
  for (let i = 0; i < 12; i++) at(c, 50, 48, 1, (i / 12) * Math.PI * 2, () => line(c, 'M0 -21V-18', '#5a4a3a', 2));
  line(c, 'M50 48V32M50 48L62 54', '#2a2a2a', 3);
  dot(c, 50, 48, 2.6, '#2a2a2a');
});

def('framedPicture', '🖼', (c) => {
  rrect(c, 6, 14, 88, 72, 6, '#d8a83a', { ol: '#6a4a0a', hi: 0.35 });
  rrect(c, 16, 24, 68, 52, 2, '#8ad0ff', { ol: '#6a4a0a', lw: 2.5 });
  clip(c, 'M16 24H84V76H16Z', () => {
    shape(c, 'M10 80L36 46L50 62L64 44L92 80Z', '#4ab85a', { ol: false });
    circle(c, 68, 36, 7, '#ffd23a', { ol: false });
  });
});

def('fileCabinet', '🗄', (c) => {
  rrect(c, 18, 6, 64, 88, 5, '#8a9ab0', { ol: '#2a3448', hi: 0.25 });
  for (const y of [12, 40, 68]) {
    rrect(c, 24, y, 52, 22, 3, '#a8b8cc', { ol: '#2a3448', lw: 2.5 });
    rrect(c, 40, y + 8, 20, 6, 3, '#5a6a80', { ol: false });
  }
});

def('crystalBall', '🔮', (c) => {
  shape(c, 'M26 78H74L80 94H20Z', '#8a5a2a', { ol: '#3a1a08', hi: 0.3 });
  circle(c, 50, 44, 34, '#a87ae8', { ol: '#3a1a6a', g: 'r', hi: 0.5 });
  clipCircle(c, 50, 44, 34, () => {
    oval(c, 56, 52, 18, 10, 'rgba(255,140,255,0.45)', -0.4);
    oval(c, 44, 40, 12, 7, 'rgba(140,220,255,0.45)', 0.6);
  });
  star(c, 62, 32, 4, '#ffffff', { ol: false, flat: true }, 4, 0.35);
  shine(c, 36, 30, 8, 5, -0.6, 0.6);
});

def('radio', '📻', (c) => {
  line(c, 'M30 26L70 6', '#5a5a64', 3);
  dot(c, 70, 6, 3.4, '#5a5a64');
  rrect(c, 6, 26, 88, 62, 10, '#e8743a', { ol: '#6a2a0a', hi: 0.3 });
  circle(c, 34, 58, 18, '#5a3a2a', { ol: '#2a1a10' });
  for (const r of [6, 12]) circle(c, 34, 58, r, null, { ol: '#7a5a4a', lw: 2 });
  rrect(c, 58, 38, 28, 14, 3, '#fff4c8', { ol: '#6a2a0a', lw: 2 });
  line(c, 'M66 40V50', '#e8302a', 2);
  for (const x of [64, 80]) circle(c, x, 70, 6, '#3a3a44', { lw: 2 });
});

def('gameController', '🎮', (c) => {
  shape(c, 'M22 30H78C92 30 98 50 96 66C94 80 84 84 76 76L66 66H34L24 76C16 84 6 80 4 66C2 50 8 30 22 30Z', '#4a4e5e', { ol: '#14161e', hi: 0.3 });
  rrect(c, 18, 44, 20, 6, 2, '#1a1c24', { ol: false });
  rrect(c, 25, 37, 6, 20, 2, '#1a1c24', { ol: false });
  for (const [x, y, col] of [[72, 40, '#ffd23a'], [82, 48, '#e8302a'], [62, 48, '#3a8ae8'], [72, 56, '#4ab84a']]) circle(c, x, y, 4.5, col, { lw: 1.6 });
  rrect(c, 44, 40, 5, 3, 1.5, '#8a8e9a', { ol: false });
  rrect(c, 52, 40, 5, 3, 1.5, '#8a8e9a', { ol: false });
});

def('guitar', '🎸', (c) => at(c, 50, 50, 1, 0.75, () => {
  rrect(c, -4, -48, 8, 50, 2, '#7a4a22', { ol: '#3a1a08' });
  rrect(c, -7, -52, 14, 12, 3, '#3a2a1a');
  shape(c, 'M0 0C-16 -2 -22 8 -18 16C-26 22 -26 40 -10 46C-4 48 4 48 10 46C26 40 26 22 18 16C22 8 16 -2 0 0Z', '#e8402a', { ol: '#6a1008', hi: 0.3 });
  circle(c, 0, 18, 6, '#2a1a10', { ol: false });
  rrect(c, -8, 32, 16, 4, 1, '#2a1a10', { ol: false });
  for (const x of [-1.5, 1.5]) line(c, `M${x} -46V34`, '#e8e8e8', 1);
}));

def('keyboard', '🎹', (c) => {
  rrect(c, 4, 26, 92, 52, 6, '#2a2a34', { ol: '#0a0a10' });
  rrect(c, 10, 40, 80, 32, 2, '#fbfbfb', { ol: '#5a5a64', lw: 2 });
  for (let i = 1; i < 8; i++) line(c, `M${10 + i * 10} 40V72`, '#9a9aa4', 1.5);
  for (const i of [1, 2, 4, 5, 6]) rrect(c, 6 + i * 10, 40, 7, 19, 1, '#1a1a22', { ol: false });
  for (const x of [20, 30]) dot(c, x, 33, 2.4, '#e8302a');
  rrect(c, 54, 30, 30, 6, 2, '#5ad8a8', { ol: false });
});

def('violin', '🎻', (c) => {
  at(c, 46, 54, 1, 0.6, () => {
    rrect(c, -3, -46, 6, 30, 2, '#2a1a10');
    shape(c, 'M-4 -50C-8 -56 0 -60 4 -54Z', '#5a3a1a', { lw: 2 });
    shape(c, 'M0 -18C-14 -18 -18 -6 -12 2C-20 8 -20 28 -6 32C-2 34 2 34 6 32C20 28 20 8 12 2C18 -6 14 -18 0 -18Z', '#c8642a', { ol: '#5a2a0a', hi: 0.3 });
    pair((s) => line(c, `M${s * 7} 2C${s * 4} 8 ${s * 9} 12 ${s * 6} 18`, '#3a1a08', 2));
    rrect(c, -6, 22, 12, 3, 1, '#2a1a10', { ol: false });
  });
  line(c, 'M14 86L90 14', '#8a5a2a', 3);
  line(c, 'M18 88L92 18', '#f4eedc', 1.5);
});

/* ---------- treasure ---------- */

def('crown', '👑', (c) => {
  shape(c, 'M12 76L8 28L30 50L50 18L70 50L92 28L88 76Z', '#ffcc2a', { ol: '#8a5a0a', hi: 0.4 });
  rrect(c, 10, 72, 80, 14, 4, '#f0b81a', { ol: '#8a5a0a' });
  for (const [x, y, col] of [[30, 79, '#e8302a'], [50, 79, '#3a8ae8'], [70, 79, '#4ab84a']]) circle(c, x, y, 4.5, col, { lw: 1.6 });
  for (const [x, y] of [[8, 28], [50, 18], [92, 28]]) circle(c, x, y, 5, '#ffffff', { ol: '#8a5a0a', lw: 2 });
});

def('ring', '💍', (c) => {
  circle(c, 50, 64, 26, null, { ol: '#8a5a0a', lw: 12 });
  circle(c, 50, 64, 26, null, { ol: '#ffcc3a', lw: 7 });
  shape(c, 'M36 28L42 16H58L64 28L50 44Z', '#a8e8ff', { ol: '#2a6a9a', hi: 0.4 });
  line(c, 'M36 28H64M42 16L46 28L50 44M58 16L54 28', '#2a6a9a', 1.6);
  star(c, 66, 14, 5, '#ffffff', { ol: false, flat: true }, 4, 0.3);
});

def('gem', '💎', (c) => {
  shape(c, 'M22 16H78L94 38L50 92L6 38Z', '#5ad0ff', { ol: '#0a4a8a', hi: 0.4 });
  shape(c, 'M6 38H94', null, { ol: '#0a4a8a', lw: 2.5 });
  shape(c, 'M22 16L34 38L50 16L66 38L78 16', null, { ol: '#0a4a8a', lw: 2 });
  shape(c, 'M34 38L50 92L66 38', null, { ol: '#0a4a8a', lw: 2 });
  shape(c, 'M22 16L34 38H6Z', 'rgba(255,255,255,0.45)', { ol: false, flat: true });
  shape(c, 'M34 38L50 92L6 38Z', 'rgba(255,255,255,0.18)', { ol: false, flat: true });
});

def('box', '📦', (c) => {
  shape(c, 'M10 32L50 16L90 32L50 48Z', '#e8b870', { ol: '#6a4a1a', lw: 3 });
  shape(c, 'M10 32L50 48V92L10 76Z', '#d8a058', { ol: '#6a4a1a', lw: 3 });
  shape(c, 'M50 48L90 32V76L50 92Z', '#c88a42', { ol: '#6a4a1a', lw: 3 });
  shape(c, 'M28 25L68 41V54L60 57V44L20 28Z', '#f4d8a8', { ol: '#6a4a1a', lw: 2 });
});

/* ---------- clothes and odds and ends ---------- */

def('bone', '🦴', (c) => at(c, 50, 50, 1, -0.6, () => {
  shape(c, 'M-30 -6H30C34 -20 50 -16 46 -4C54 0 54 6 46 8C50 20 34 22 30 8H-30C-34 22 -50 20 -46 8C-54 4 -54 -2 -46 -4C-50 -16 -34 -20 -30 -6Z', '#fbf4e4', { ol: '#8a7a5a', hi: 0.1 });
  shine(c, -10, -2, 16, 2, 0, 0.6);
}));

def('scarf', '🧣', (c) => {
  shape(c, 'M14 30C30 20 70 20 86 30L80 48C64 40 36 40 20 48Z', '#e8302a', { ol: '#6a0a08', hi: 0.3 });
  shape(c, 'M60 42L76 46L70 90L54 88Z', '#e8302a', { ol: '#6a0a08', hi: 0.3 });
  for (const y of [56, 72]) line(c, `M${58 - (y - 56) * 0.05} ${y}L${73 - (y - 56) * 0.1} ${y + 3}`, '#ffffff', 5);
  for (const x of [56, 61, 66, 71]) line(c, `M${x} 90V97`, '#c8202a', 2.5);
  line(c, 'M30 28L34 42M50 24V38M70 28L66 42', 'rgba(255,255,255,0.8)', 4);
});

def('socks', '🧦', (c) => {
  for (const [dx, col] of [[16, '#3a8ae8'], [-4, '#e8402a']]) at(c, dx, 0, 1, 0, () => {
    shape(c, 'M38 8H60V58C60 66 64 74 58 82C52 92 34 92 28 84C22 76 28 66 38 62Z', col, { ol: sh(col, -0.55), hi: 0.3 });
    rrect(c, 36, 6, 26, 12, 3, '#ffffff', { ol: sh(col, -0.55) });
    line(c, 'M38 36H60M38 48H60', '#ffffff', 4);
  });
});

def('flipFlop', '🩴', (c) => at(c, 50, 50, 1, 0.4, () => {
  shape(c, 'M0 -44C16 -44 20 -28 18 -10C16 8 20 24 16 36C12 46 -12 46 -16 36C-20 24 -16 8 -18 -10C-20 -28 -16 -44 0 -44Z', '#3ab8e8', { ol: '#0a4a7a', hi: 0.3 });
  line(c, 'M-17 -4C-10 -16 -4 -24 0 -28C4 -24 10 -16 17 -4', '#ffcc2a', 5);
  dot(c, 0, -28, 3.6, '#e8902a');
}));

def('toiletRoll', '🧻', (c) => {
  shape(c, 'M20 30H80V78H20Z', '#fbfbfb', { ol: '#8a8a90' });
  shape(c, 'M20 78H58V94H20Z', '#fbfbfb', { ol: '#8a8a90' });
  ellipse(c, 20, 54, 12, 24, '#f0f0f4', { ol: '#8a8a90' });
  ellipse(c, 80, 54, 12, 24, '#f4f4f8', { ol: '#8a8a90' });
  ellipse(c, 80, 54, 5, 10, '#c8a878', { ol: '#6a4a2a', lw: 2 });
  for (const y of [84, 90]) dot(c, 40, y, 1.4, '#c8c8d0');
});

def('sunglasses', '🕶', (c) => {
  line(c, 'M8 40L4 34M92 40L96 34', '#1a1a22', 4);
  line(c, 'M8 40H92', '#1a1a22', 5);
  pair((s) => shape(c, `M${50 - s * 6} 40H${50 - s * 42}C${50 - s * 42} 58 ${50 - s * 36} 66 ${50 - s * 24} 66C${50 - s * 12} 66 ${50 - s * 6} 56 ${50 - s * 6} 40Z`, '#2a2a3a', { ol: '#0a0a10', hi: 0.4 }));
  shine(c, 22, 48, 6, 3, -0.4, 0.4);
  shine(c, 66, 48, 6, 3, -0.4, 0.4);
});

def('mirror', '🪞', (c) => {
  rrect(c, 46, 74, 8, 20, 3, '#a8682a', { ol: '#4a2a0a' });
  ellipse(c, 50, 44, 30, 38, '#d8a83a', { ol: '#6a4a0a', hi: 0.35 });
  ellipse(c, 50, 44, 22, 30, '#c8e8ff', { ol: '#6a4a0a', lw: 2.5, g: 'r', hi: 0.4 });
  line(c, 'M36 38L50 22M38 52L60 28', 'rgba(255,255,255,0.8)', 4);
});

def('feather', '🪶', (c) => at(c, 50, 50, 1, 0.6, () => {
  shape(c, 'M0 -46C18 -34 20 0 6 30C4 34 -4 34 -6 30C-20 0 -18 -34 0 -46Z', '#5ac8b8', { ol: '#0a4a4a', hi: 0.3 });
  for (let y = -30; y < 22; y += 9) {
    line(c, `M0 ${y}L10 ${y - 6}`, '#2a8a80', 1.6);
    line(c, `M0 ${y}L-10 ${y - 6}`, '#2a8a80', 1.6);
  }
  line(c, 'M0 -40V48', '#e8e0c8', 2.5);
}));

def('testTube', '🧪', (c) => at(c, 50, 50, 1, 0.45, () => {
  shape(c, 'M-12 -40H12V30C12 40 6 46 0 46C-6 46 -12 40 -12 30Z', '#e8f6ff', { ol: '#4a6a8a', hi: 0.05 });
  shape(c, 'M-12 0H12V30C12 40 6 46 0 46C-6 46 -12 40 -12 30Z', '#5ae86a', { ol: '#4a6a8a', hi: 0.3 });
  rrect(c, -16, -46, 32, 8, 3, '#c8d8e8', { ol: '#4a6a8a' });
  for (const [x, y, r] of [[-4, 20, 3], [4, 10, 2], [0, 32, 2.4]]) circle(c, x, y, r, 'rgba(255,255,255,0.65)', { ol: false, flat: true });
  shine(c, -6, -18, 2, 12, 0, 0.6);
}));

def('teddy', '🧸', (c) => {
  pair((s) => circle(c, 50 - s * 22, 20, 10, '#c8844a', { ol: '#5a2a0a' }));
  pair((s) => dot(c, 50 - s * 22, 20, 5, '#e8b48a'));
  pair((s) => ellipse(c, 50 - s * 30, 62, 10, 14, '#c8844a', { ol: '#5a2a0a', rot: s * 0.6 }));
  pair((s) => ellipse(c, 50 - s * 18, 86, 13, 10, '#c8844a', { ol: '#5a2a0a' }));
  ellipse(c, 50, 66, 22, 24, '#c8844a', { ol: '#5a2a0a', g: 'r', hi: 0.3 });
  ellipse(c, 50, 70, 13, 14, '#e8b48a', { ol: false });
  circle(c, 50, 36, 22, '#c8844a', { ol: '#5a2a0a', g: 'r', hi: 0.3 });
  ellipse(c, 50, 44, 11, 8, '#e8b48a', { ol: false });
  dot(c, 50, 41, 3.4, '#2a1a10');
  mouth(c, 46, 54, 47, 3, '#2a1a10', 2);
  eye(c, 41, 32, 3.2);
  eye(c, 59, 32, 3.2);
  shape(c, 'M38 56L50 62L62 56L58 66L50 62L42 66Z', '#e8302a', { lw: 2 });
});

def('yoyo', '🪀', (c) => {
  line(c, 'M50 4C52 20 46 30 50 40', '#5a5a64', 2);
  circle(c, 50, 64, 30, '#e8302a', { ol: '#6a0a08', g: 'r', hi: 0.35 });
  circle(c, 50, 64, 16, '#ffd23a', { ol: '#8a5a0a', g: 'r', hi: 0.35 });
  dot(c, 50, 64, 4, '#8a5a0a');
  shine(c, 36, 50, 6, 4, -0.6, 0.45);
});

def('wand', '🪄', (c) => {
  line(c, 'M18 86L66 34', '#1a1a22', 9);
  line(c, 'M18 86L66 34', '#2e2e3a', 6);
  line(c, 'M58 43L66 34', '#fbfbfb', 6);
  for (const [x, y, r] of [[78, 22, 9], [60, 14, 5], [88, 44, 5], [82, 6, 3.5]]) star(c, x, y, r, '#ffd23a', { ol: '#c8800a', lw: 1.6 }, 4, 0.4);
});

def('kite', '🪁', (c) => {
  line(c, 'M50 78C44 86 56 90 46 98', '#5a5a64', 2);
  for (const [x, y, col] of [[46, 86, '#ff5ab0'], [52, 93, '#ffd23a']]) at(c, x, y, 1, 0.5, () => shape(c, 'M-5 -3L5 3L-5 3L5 -3Z', col, { lw: 1.4 }));
  shape(c, 'M50 4L84 36L50 78L16 36Z', '#ff9a2a', { ol: '#8a3a0a', hi: 0.3 });
  shape(c, 'M50 4L84 36L50 36Z', '#3ab8e8', { ol: false });
  shape(c, 'M50 36L50 78L16 36Z', '#3ab8e8', { ol: false });
  shape(c, 'M50 4L84 36L50 78L16 36Z', null, { ol: '#2a2a3a', lw: 3 });
  line(c, 'M50 4V78M16 36H84', '#2a2a3a', 2);
});

def('pinata', '🪅', (c) => {
  line(c, 'M50 2V14', '#5a5a64', 2);
  const cols = ['#ff5ab0', '#ffd23a', '#5ad8a8', '#5aa8ff', '#ff8a2a'];
  shape(c, 'M20 30C20 18 80 18 80 30V54C80 62 74 66 66 66H34C26 66 20 62 20 54Z', '#ff5ab0', { ol: '#6a0a3a' });
  clip(c, 'M20 30C20 18 80 18 80 30V54C80 62 74 66 66 66H34C26 66 20 62 20 54Z', () => cols.forEach((col, i) => rrect(c, 14, 18 + i * 10, 72, 10, 0, col, { ol: false, flat: true })));
  for (const x of [30, 68]) rrect(c, x - 5, 64, 10, 26, 3, '#ffd23a', { ol: '#8a5a0a', lw: 2.5 });
  shape(c, 'M78 30C88 22 92 12 88 6C80 10 74 20 72 28Z', '#ff8a2a', { ol: '#6a2a0a', lw: 2.5 });
  dot(c, 84, 16, 2.4, '#1a1420');
});

def('balloon', '🎈', (c) => {
  line(c, 'M50 72C46 82 56 88 48 98', '#7a7a84', 2);
  shape(c, 'M50 6C72 6 84 24 82 42C80 60 64 70 50 72C36 70 20 60 18 42C16 24 28 6 50 6Z', '#ee3a4a', { ol: '#7a0a14', hi: 0.4, g: 'r' });
  shape(c, 'M46 72H54L56 78H44Z', '#c8202a', { lw: 2 });
  shine(c, 36, 28, 6, 10, 0.5, 0.6);
});

def('chair', '🪑', (c) => {
  rrect(c, 26, 8, 48, 46, 6, '#c8844a', { ol: '#4a2a0a', hi: 0.3 });
  for (const x of [38, 50, 62]) rrect(c, x - 3, 16, 6, 34, 2, '#a8682a', { ol: false });
  for (const x of [26, 68]) rrect(c, x, 54, 6, 40, 2, '#a8682a', { ol: '#4a2a0a', lw: 2.5 });
  rrect(c, 18, 52, 64, 10, 3, '#d8945a', { ol: '#4a2a0a' });
});

def('bed', '🛌', (c) => {
  rrect(c, 6, 30, 10, 60, 3, '#a8682a', { ol: '#4a2a0a' });
  rrect(c, 84, 50, 10, 40, 3, '#a8682a', { ol: '#4a2a0a' });
  rrect(c, 12, 56, 76, 18, 4, '#fbfbfb', { ol: '#6a6a74' });
  ellipse(c, 26, 50, 12, 8, '#ffffff', { ol: '#6a6a74' });
  circle(c, 30, 44, 10, '#ffcc9a', { ol: '#8a5a3a' });
  shape(c, 'M20 40C22 30 38 30 40 40C34 36 26 36 20 40Z', '#5a3a1a', { lw: 2 });
  line(c, 'M26 46Q28 48 30 46', '#3a2a1a', 1.8);
  shape(c, 'M36 46H84C88 46 90 50 88 58H36Z', '#5a8ae8', { ol: '#1a3a8a', hi: 0.3 });
  line(c, 'M50 50V58M66 50V58', '#3a6ac8', 2);
});

/* ---------- kitchen and tools ---------- */

def('gear', '⚙', (c) => {
  for (let i = 0; i < 8; i++) at(c, 50, 50, 1, (i / 8) * Math.PI * 2, () => rrect(c, -8, -46, 16, 16, 3, '#9aa4b4', { ol: '#2a3444' }));
  circle(c, 50, 50, 34, '#9aa4b4', { ol: '#2a3444', g: 'r', hi: 0.35 });
  circle(c, 50, 50, 13, '#5a6474', { ol: '#2a3444' });
});

def('hotSprings', '♨', (c) => {
  for (const x of [30, 50, 70]) {
    line(c, `M${x} 64C${x - 10} 52 ${x + 10} 40 ${x} 28C${x - 8} 20 ${x + 4} 12 ${x} 6`, '#a01a1a', 9);
    line(c, `M${x} 64C${x - 10} 52 ${x + 10} 40 ${x} 28C${x - 8} 20 ${x + 4} 12 ${x} 6`, '#ff5a3a', 5);
  }
  shape(c, 'M8 64C8 86 28 94 50 94C72 94 92 86 92 64C80 72 20 72 8 64Z', '#ff5a3a', { ol: '#a01a1a' });
});

def('pick', '⛏', (c) => {
  line(c, 'M22 88L66 26', '#4a2a0a', 10);
  line(c, 'M22 88L66 26', '#a8682a', 6);
  shape(c, 'M20 30C34 10 66 6 92 20C70 18 54 24 46 32L40 28C34 28 26 28 20 30Z', '#9aa4b4', { ol: '#2a3444', hi: 0.35 });
});

def('shovel', '🪏', (c) => {
  line(c, 'M26 22L64 70', '#4a2a0a', 9);
  line(c, 'M26 22L64 70', '#c8844a', 5);
  shape(c, 'M14 8H38V18H14Z', '#3a3a44', { lw: 2.5 });
  line(c, 'M20 14L28 22', '#3a3a44', 5);
  shape(c, 'M58 62L72 50C82 56 92 70 94 84C94 92 90 94 84 94C70 92 58 80 54 70Z', '#9aa4b4', { ol: '#2a3444', hi: 0.35 });
});

def('sponge', '🧽', (c) => {
  shape(c, 'M10 38L60 20L92 36L42 56Z', '#ffe24a', { ol: '#8a6a0a', lw: 3 });
  shape(c, 'M10 38L42 56V80L10 62Z', '#3ab84a', { ol: '#1a5a1a', lw: 3 });
  shape(c, 'M42 56L92 36V60L42 80Z', '#f0c82a', { ol: '#8a6a0a', lw: 3 });
  for (const [x, y, r] of [[40, 36, 3.4], [58, 30, 2.6], [70, 40, 3], [50, 44, 2.2], [32, 42, 2]]) oval(c, x, y, r * 1.3, r * 0.8, '#d8a81a');
});

def('fondue', '🫕', (c) => {
  line(c, 'M60 40L84 6', '#9aa4b4', 3);
  circle(c, 60, 40, 4, '#ffd870', { ol: '#8a6a0a', lw: 1.6 });
  line(c, 'M40 40L26 8', '#9aa4b4', 3);
  rrect(c, 34, 76, 32, 12, 3, '#3a3a44');
  for (const x of [26, 74]) line(c, `M${x} 64L${x + (x < 50 ? -6 : 6)} 94`, '#3a3a44', 4);
  shape(c, 'M14 44H86V58C86 70 72 78 50 78C28 78 14 70 14 58Z', '#d8402a', { ol: '#6a0a08', hi: 0.3 });
  ellipse(c, 50, 44, 36, 8, '#ffd870', { ol: '#6a0a08' });
  pair((s) => line(c, `M${50 - s * 36} 50H${50 - s * 46}`, '#6a0a08', 5));
});

def('anchor', '⚓', (c) => {
  const d = 'M50 22V86M32 40H68M14 62C18 80 32 88 50 88C68 88 82 80 86 62';
  line(c, d, '#1a3a5a', 13);
  line(c, d, '#5a8ab8', 8);
  pair((s) => shape(c, `M${50 - s * 36} 62L${50 - s * 44} 54L${50 - s * 30} 52Z`, '#5a8ab8', { ol: '#1a3a5a', lw: 2.5 }));
  circle(c, 50, 14, 9, null, { ol: '#1a3a5a', lw: 9 });
  circle(c, 50, 14, 9, null, { ol: '#5a8ab8', lw: 4 });
});
