// art-critters.js — sea creatures and bugs, in the arcade's sticker style (side-on ones face left).
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, eye, blush, mouth, at, clip } from './artcore.js';

const tube = (c, d, col, w) => {
  line(c, d, sh(col, -0.55), w + 3.5);
  line(c, d, col, w);
};
const pair = (fn) => {
  fn(1);
  fn(-1);
};

/* ---------- the sea ---------- */

def('fish', '🐟', (c) => {
  shape(c, 'M70 50L94 30C96 44 96 56 94 70Z', '#3a7ad8');
  shape(c, 'M44 34C48 24 58 22 62 30Z', '#3a7ad8');
  shape(c, 'M6 50C14 32 34 26 52 28C66 30 74 40 76 50C74 60 66 70 52 72C34 74 14 68 6 50Z', '#5aa0f0');
  shape(c, 'M10 54C24 62 48 66 72 56C68 66 60 72 50 72C32 74 16 66 10 54Z', '#d8ecff', { ol: false });
  shape(c, 'M40 56C44 62 52 64 56 60Z', '#3a7ad8', { lw: 2 });
  line(c, 'M28 36C32 44 32 56 28 64', '#2a5aa8', 2.5);
  eye(c, 18, 46, 3.6);
  shine(c, 44, 36, 10, 3.5, -0.1, 0.45);
});

def('tropicalFish', '🐠', (c) => {
  shape(c, 'M72 50L94 28C98 44 98 56 94 72Z', '#3a8ae8');
  shape(c, 'M30 32C38 10 64 12 70 34Z', '#ffd23a');
  shape(c, 'M34 68C40 86 60 86 66 66Z', '#ffd23a');
  shape(c, 'M6 50C12 30 34 24 52 26C68 28 76 40 78 50C76 62 68 72 52 74C34 76 12 70 6 50Z', '#ff9a2a');
  clip(c, 'M6 50C12 30 34 24 52 26C68 28 76 40 78 50C76 62 68 72 52 74C34 76 12 70 6 50Z', () => {
    for (const x of [30, 54]) {
      line(c, `M${x} 20C${x + 6} 40 ${x + 6} 60 ${x} 80`, '#1c1c28', 11);
      line(c, `M${x} 20C${x + 6} 40 ${x + 6} 60 ${x} 80`, '#ffffff', 7);
    }
  });
  eye(c, 18, 46, 3.6);
  shine(c, 44, 34, 9, 3, -0.1, 0.4);
});

def('blowfish', '🐡', (c) => {
  shape(c, 'M78 50L94 38C96 46 96 54 94 62Z', '#e8b84a');
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const x = 48 + Math.cos(a) * 36, y = 50 + Math.sin(a) * 34;
    shape(c, `M${48 + Math.cos(a - 0.12) * 30} ${50 + Math.sin(a - 0.12) * 28}L${x} ${y}L${48 + Math.cos(a + 0.12) * 30} ${50 + Math.sin(a + 0.12) * 28}Z`, '#d8a83a', { lw: 2 });
  }
  circle(c, 48, 50, 31, '#f6cc5a', { g: 'r' });
  ellipse(c, 46, 64, 22, 12, '#fff4d0', { ol: false });
  for (const [x, y] of [[40, 30], [56, 28], [64, 40], [30, 40]]) dot(c, x, y, 2.4, '#b8862a');
  eye(c, 28, 46, 4.5);
  circle(c, 18, 58, 4, '#ff8a6a', { lw: 2 });
  shine(c, 46, 32, 10, 4, -0.2, 0.45);
});

def('shark', '🦈', (c) => {
  shape(c, 'M78 46L98 24C98 40 96 52 98 72L80 58Z', '#6a8aa8');
  shape(c, 'M44 34L58 8L64 34Z', '#6a8aa8');
  shape(c, 'M48 62L60 80L62 62Z', '#6a8aa8');
  shape(c, 'M2 52C10 36 34 30 54 32C70 34 80 42 84 52C78 62 66 66 50 66C30 66 10 62 2 52Z', '#7a9ab8');
  shape(c, 'M4 54C14 60 34 64 52 64C66 64 76 60 82 54C76 66 62 68 48 68C28 68 12 64 4 54Z', '#f4f6fa', { ol: false });
  line(c, 'M6 56Q18 62 30 58', '#3a4a5a', 2.5);
  for (let x = 10; x < 28; x += 5) shape(c, `M${x} 57L${x + 1.6} 61L${x + 3.2} 58Z`, '#ffffff', { ol: false });
  for (const x of [36, 40, 44]) line(c, `M${x} 44V52`, '#4a5a6a', 2);
  eye(c, 22, 46, 2.8);
});

def('dolphin', '🐬', (c) => {
  shape(c, 'M80 40L96 22C96 34 96 44 98 56L84 50Z', '#4a9ad8');
  shape(c, 'M46 30L58 12L62 32Z', '#4a9ad8');
  shape(c, 'M4 56C8 50 14 48 20 46C28 34 48 28 66 32C78 36 86 44 86 50C80 62 62 70 42 68C30 66 22 62 16 60C10 62 6 60 4 56Z', '#5aaae8');
  shape(c, 'M16 60C26 64 46 68 64 60C56 68 46 70 36 68C28 66 20 64 16 60Z', '#e8f4ff', { ol: false });
  shape(c, 'M40 60L46 74L52 62Z', '#4a9ad8');
  eye(c, 26, 46, 3);
  mouth(c, 8, 22, 56, 2, '#1e5a8a', 2);
  shine(c, 50, 38, 12, 3.5, -0.1, 0.45);
});

def('squid', '🦑', (c) => {
  const col = '#ff7a6a';
  for (const d of ['M36 62C30 74 28 84 32 94', 'M44 66C42 78 44 88 48 96', 'M56 66C58 78 56 88 52 96', 'M64 62C70 74 72 84 68 94', 'M30 58C18 66 12 80 18 88', 'M70 58C82 66 88 80 82 88']) tube(c, d, col, 5);
  shape(c, 'M50 4C66 16 72 34 70 52C68 64 60 68 50 68C40 68 32 64 30 52C28 34 34 16 50 4Z', col);
  shape(c, 'M50 4C40 12 28 16 22 24C30 26 34 24 38 20Z', sh(col, -0.1));
  shape(c, 'M50 4C60 12 72 16 78 24C70 26 66 24 62 20Z', sh(col, -0.1));
  for (const [x, y] of [[44, 24], [56, 30], [48, 40]]) dot(c, x, y, 2.2, sh(col, 0.4));
  eye(c, 42, 54, 4);
  eye(c, 58, 54, 4);
});

def('crab', '🦀', (c) => {
  const col = '#ee4a3a';
  pair((s) => {
    for (const k of [0, 1, 2]) line(c, `M${50 - s * 20} ${62 + k * 6}L${50 - s * (34 + k * 4)} ${74 + k * 6}L${50 - s * (38 + k * 4)} ${86 + k * 2}`, sh(col, -0.3), 4);
    tube(c, `M${50 - s * 24} 52L${50 - s * 36} 36`, col, 6);
    shape(c, `M${50 - s * 36} 36C${50 - s * 50} 34 ${50 - s * 52} 18 ${50 - s * 40} 12C${50 - s * 40} 20 ${50 - s * 34} 24 ${50 - s * 30} 22C${50 - s * 30} 16 ${50 - s * 34} 12 ${50 - s * 36} 12C${50 - s * 28} 10 ${50 - s * 24} 24 ${50 - s * 30} 32Z`, col, { lw: 2.5 });
  });
  ellipse(c, 50, 60, 28, 18, col, { g: 'r', hi: 0.3 });
  pair((s) => {
    line(c, `M${50 - s * 8} 46V36`, sh(col, -0.5), 3);
    circle(c, 50 - s * 8, 34, 5, '#ffffff', { ol: '#7a1a10', lw: 2 });
    dot(c, 50 - s * 8, 34, 2.6, '#1c1420');
  });
  mouth(c, 44, 56, 64, 4, '#7a1a10');
});

def('lobster', '🦞', (c) => {
  const col = '#d83a2a';
  for (const k of [0, 1, 2]) pair((s) => line(c, `M${50 - s * 12} ${50 + k * 8}L${50 - s * 24} ${56 + k * 8}`, sh(col, -0.3), 3));
  shape(c, 'M38 74H62L66 82L58 94L50 86L42 94L34 82Z', col, { lw: 2.5 });
  for (const y of [40, 52, 64, 74]) ellipse(c, 50, y, 14 - (y - 40) * 0.08, 8, col);
  pair((s) => {
    tube(c, `M${50 - s * 10} 34L${50 - s * 22} 22`, col, 5);
    shape(c, `M${50 - s * 22} 24C${50 - s * 34} 22 ${50 - s * 38} 6 ${50 - s * 28} 2C${50 - s * 28} 10 ${50 - s * 24} 12 ${50 - s * 20} 12C${50 - s * 20} 6 ${50 - s * 24} 2 ${50 - s * 26} 2C${50 - s * 16} 0 ${50 - s * 12} 14 ${50 - s * 18} 22Z`, col, { lw: 2.5 });
    line(c, `M${50 - s * 4} 30C${50 - s * 10} 18 ${50 - s * 14} 10 ${50 - s * 12} 2`, '#a8281a', 1.6);
  });
  eye(c, 45, 32, 2.6);
  eye(c, 55, 32, 2.6);
});

def('shrimp', '🦐', (c) => {
  const col = '#ff8a6a';
  shape(c, 'M78 74L94 70L88 86L80 82Z', col, { lw: 2.5 });
  for (let i = 0; i < 4; i++) line(c, `M${34 + i * 10} ${58 + i * 2}L${30 + i * 10} ${72 + i * 2}`, sh(col, -0.3), 2.5);
  shape(c, 'M20 36C34 22 62 22 76 36C86 46 88 62 80 76C74 70 70 62 62 56C50 50 36 52 24 58C16 54 14 44 20 36Z', col, { g: 'r' });
  for (const x of [40, 52, 64]) line(c, `M${x} 26C${x + 4} 34 ${x + 4} 46 ${x} 52`, sh(col, -0.25), 2.5);
  line(c, 'M22 38C12 26 8 14 14 4M24 36C20 22 22 12 30 6', '#c84a2a', 1.8);
  eye(c, 26, 40, 3);
  shine(c, 48, 30, 10, 3.5, -0.1, 0.45);
});

def('shell', '🐚', (c) => {
  shape(c, 'M50 92C34 92 20 86 18 76C14 54 26 26 50 8C74 26 86 54 82 76C80 86 66 92 50 92Z', '#ffd0b4', { ol: '#a0604a' });
  for (const d of ['M50 12V88', 'M50 12C40 32 34 58 36 88', 'M50 12C60 32 66 58 64 88', 'M50 12C32 34 24 60 24 80', 'M50 12C68 34 76 60 76 80']) line(c, d, '#d88a6a', 2.5);
  rrect(c, 36, 84, 28, 10, 5, '#f4b49a', { ol: '#a0604a' });
});

/* ---------- bugs ---------- */

def('bee', '🐝', (c) => {
  pair((s) => ellipse(c, 50 - s * 10, 26, 13, 20, 'rgba(220,240,255,0.85)', { ol: '#6a8aa8', lw: 2.5, rot: s * 0.5 }));
  shape(c, 'M86 54L96 56L86 60Z', '#2a2a30');
  ellipse(c, 54, 56, 32, 24, '#ffcc2a', { g: 'r' });
  clip(c, 'M22 56C22 42 36 32 54 32C72 32 86 42 86 56C86 70 72 80 54 80C36 80 22 70 22 56Z', () => {
    for (const x of [46, 62, 78]) rrect(c, x - 4, 28, 8, 56, 2, '#2a2a30', { ol: false, flat: true });
  });
  circle(c, 24, 54, 15, '#2a2a30');
  line(c, 'M20 42C16 32 12 28 8 28M26 40C26 30 24 26 20 22', '#2a2a30', 2.5);
  dot(c, 19, 52, 4, '#ffffff');
  dot(c, 18, 52, 2.4, '#1c1420');
  mouth(c, 14, 24, 60, 2, '#ffffff', 2);
});

def('caterpillar', '🐛', (c) => {
  const cols = ['#7ad04a', '#5ab83a'];
  for (let i = 5; i >= 0; i--) {
    const x = 26 + i * 12, y = 62 - Math.sin(i * 0.9) * 8;
    line(c, `M${x} ${y + 10}V${y + 18}`, '#3a6a20', 3);
    circle(c, x, y, 13, cols[i % 2]);
  }
  circle(c, 18, 50, 16, '#9ae05a');
  line(c, 'M14 36C10 26 6 24 4 24M22 36C24 26 28 22 32 22', '#3a6a20', 2.5);
  dot(c, 4, 24, 2.5, '#ffcc2a');
  dot(c, 32, 22, 2.5, '#ffcc2a');
  eye(c, 12, 48, 3);
  eye(c, 22, 48, 3);
  mouth(c, 12, 22, 56, 3, '#2a4a1a', 2);
});

def('ladybug', ['🐞'], (c) => {
  pair((s) => {
    for (const k of [0, 1, 2]) line(c, `M${50 - s * 26} ${48 + k * 14}L${50 - s * 40} ${44 + k * 18}`, '#1c1c22', 3.5);
  });
  ellipse(c, 50, 58, 32, 32, '#e8302a', { g: 'r', hi: 0.3 });
  line(c, 'M50 28V90', '#1c1c22', 3);
  for (const [x, y, r] of [[36, 48, 6], [64, 48, 6], [32, 68, 5], [68, 68, 5], [44, 80, 4], [56, 80, 4]]) dot(c, x, y, r, '#1c1c22');
  ellipse(c, 50, 28, 18, 12, '#1c1c22');
  pair((s) => dot(c, 50 - s * 8, 26, 3.4, '#ffffff'));
  line(c, 'M44 18C40 10 34 8 30 8M56 18C60 10 66 8 70 8', '#1c1c22', 2.5);
  shine(c, 38, 40, 8, 4, -0.5, 0.45);
});

def('ant', '🐜', (c) => {
  const col = '#3a2a2a';
  for (const k of [-1, 0, 1]) {
    line(c, `M${48 + k * 8} 58L${40 + k * 14} 82`, col, 3);
    line(c, `M${48 + k * 8} 54L${40 + k * 14} 32`, col, 3);
  }
  ellipse(c, 76, 56, 18, 13, '#4a3434');
  ellipse(c, 50, 56, 10, 8, '#4a3434');
  circle(c, 26, 52, 12, '#4a3434');
  line(c, 'M20 42C16 30 8 28 4 30M28 40C30 30 26 22 20 18', col, 2.5);
  eye(c, 22, 50, 3);
  shine(c, 72, 50, 7, 3, -0.2, 0.35);
});

def('cricket', '🦗', (c) => {
  const col = '#5aa83a';
  line(c, 'M60 56L76 30L92 80', sh(col, -0.4), 5);
  line(c, 'M60 56L76 30L92 80', col, 3);
  line(c, 'M40 62L34 82M48 62L50 82', sh(col, -0.4), 3);
  ellipse(c, 56, 54, 30, 11, col);
  shape(c, 'M36 46C50 40 74 42 90 52C74 54 54 54 36 52Z', '#7ac85a', { lw: 2 });
  circle(c, 24, 50, 11, col);
  line(c, 'M18 42C12 26 20 10 36 4M22 40C24 24 34 14 50 10', sh(col, -0.4), 1.8);
  eye(c, 20, 48, 2.8);
});

def('spider', '🕷', (c) => {
  const col = '#2e2a34';
  pair((s) => {
    for (const [a, b] of [[-30, -10], [-12, 4], [8, 16], [26, 26]]) line(c, `M${50 - s * 12} ${58 + a * 0.2}Q${50 - s * 34} ${44 + a} ${50 - s * 44} ${60 + b}`, col, 3.5);
  });
  ellipse(c, 50, 66, 20, 18, '#3a3442');
  circle(c, 50, 42, 12, '#3a3442');
  pair((s) => {
    dot(c, 50 - s * 5, 40, 3.4, '#ffffff');
    dot(c, 50 - s * 5, 40, 2, '#c82a2a');
  });
  line(c, 'M50 4V30', '#c8c8d0', 1.5);
  shine(c, 44, 58, 6, 3, -0.4, 0.35);
});

def('mosquito', '🦟', (c) => {
  for (const k of [-1, 0, 1]) {
    line(c, `M${50 + k * 6} 56L${40 + k * 22} 92`, '#4a4a54', 1.8);
  }
  pair((s) => ellipse(c, 50 - s * 4, 34, 9, 22, 'rgba(210,230,250,0.8)', { ol: '#6a8aa8', lw: 2, rot: s * 0.7 }));
  ellipse(c, 64, 54, 18, 6, '#6a5a54', { rot: 0.3 });
  ellipse(c, 44, 50, 8, 7, '#5a4a44');
  circle(c, 32, 46, 7, '#5a4a44');
  line(c, 'M26 48L6 60', '#3a3a3a', 2);
  eye(c, 31, 44, 2.4);
});

def('beetle', '🪲', (c) => {
  pair((s) => {
    for (const k of [0, 1, 2]) line(c, `M${50 - s * 24} ${44 + k * 16}L${50 - s * 40} ${38 + k * 20}`, '#1c2a3a', 3.5);
  });
  ellipse(c, 50, 58, 28, 32, '#3a5a8a', { g: 'r', hi: 0.35 });
  line(c, 'M50 30V90', '#1c2a3a', 3);
  ellipse(c, 50, 26, 14, 9, '#2a3a5a');
  circle(c, 50, 14, 8, '#2a3a5a');
  line(c, 'M46 8C42 2 36 2 34 4M54 8C58 2 64 2 66 4', '#1c2a3a', 2.5);
  shine(c, 40, 46, 7, 13, 0.2, 0.4);
  shine(c, 60, 46, 4, 9, -0.2, 0.25);
});
