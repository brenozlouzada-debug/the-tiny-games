// art-animals.js — animal faces (dog, cat, fox, panda…) in the arcade's sticker style.
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, eye, blush, mouth, at, flipX, clip, clipCircle, star } from './artcore.js';

const INK = '#1c1420';
const PINK = '#ff9aa8';

// the parts most faces share
const head = (c, col, rx = 36, ry = 32, y = 56) => ellipse(c, 50, y, rx, ry, col, { g: 'r', hi: 0.28, lo: 0.12 });
const pair = (fn) => {
  fn(1);
  fn(-1);
};
// pointed ears, mirrored
const earsPoint = (c, col, inner, { x = 24, y = 14, w = 14, base = 40 } = {}) => pair((s) => {
  const ex = 50 - s * (50 - x);
  shape(c, `M${50 - s * 34} ${base}L${ex} ${y}L${50 - s * (34 - w * 1.6)} ${base - 10}Z`, col);
  if (inner) shape(c, `M${50 - s * 30} ${base - 3}L${ex + s * 3} ${y + 9}L${50 - s * (32 - w * 1.4)} ${base - 10}Z`, inner, { ol: false, flat: true });
});
const earsRound = (c, col, inner, { dx = 28, y = 28, r = 12 } = {}) => pair((s) => {
  circle(c, 50 - s * dx, y, r, col);
  if (inner) circle(c, 50 - s * dx, y, r * 0.55, inner, { ol: false, flat: true });
});
const eyes = (c, y = 52, dx = 13, r = 4.6) => pair((s) => eye(c, 50 - s * dx, y, r));
const cheeks = (c, y = 64, dx = 24) => pair((s) => blush(c, 50 - s * dx, y, 5));
const whiskers = (c, y = 66, col = 'rgba(60,40,40,0.55)') => pair((s) => {
  line(c, `M${50 - s * 16} ${y}L${50 - s * 40} ${y - 4}`, col, 1.8);
  line(c, `M${50 - s * 16} ${y + 4}L${50 - s * 40} ${y + 7}`, col, 1.8);
});
// a little "w" mouth under a nose
const wmouth = (c, y = 68, col = '#3a1a1a') => line(c, `M42 ${y}Q46 ${y + 5} 50 ${y}Q54 ${y + 5} 58 ${y}`, col, 2.4);
const nose = (c, y = 62, w = 6, col = INK) => {
  shape(c, `M${50 - w} ${y - 2}C${50 - w} ${y - 5} ${50 + w} ${y - 5} ${50 + w} ${y - 2}C${50 + w} ${y + 1} ${50 + 2} ${y + 4} 50 ${y + 4}C${50 - 2} ${y + 4} ${50 - w} ${y + 1} ${50 - w} ${y - 2}Z`, col, { ol: false });
  dot(c, 50 - w * 0.35, y - 2.4, 1.3, 'rgba(255,255,255,0.7)');
};

def('dogFace', '🐶', (c) => {
  head(c, '#e0a868');
  pair((s) => ellipse(c, 50 - s * 34, 50, 11, 22, '#8a5a2a', { rot: s * 0.35 }));
  oval(c, 50, 36, 9, 7, 'rgba(255,255,255,0.35)');
  ellipse(c, 50, 70, 19, 14, '#fff4e4', { ol: false });
  eyes(c, 50, 14);
  nose(c, 63, 7);
  line(c, 'M50 67V71', '#3a1a1a', 2.4);
  wmouth(c, 71);
  shape(c, 'M46 74C46 82 54 82 54 74Z', '#ff7a8a', { ol: '#a03a4a', lw: 1.8 });
});

def('catFace', ['🐱', '😺'], (c) => {
  earsPoint(c, '#f2a84a', PINK, { x: 22, y: 14 });
  head(c, '#f4b04e');
  for (const [x1, x2] of [[44, 46], [50, 50], [56, 54]]) line(c, `M${x1} 26L${x2} 36`, '#c8702a', 3);
  ellipse(c, 50, 70, 15, 10, '#fff1dc', { ol: false });
  eyes(c, 54, 14, 4.8);
  shape(c, 'M45 63H55L50 68Z', PINK, { ol: '#a0505a', lw: 1.5 });
  wmouth(c, 70);
  whiskers(c, 66);
  cheeks(c, 66, 26);
});

def('mouseFace', '🐭', (c) => {
  earsRound(c, '#b8bcc8', '#ffb4c0', { dx: 28, y: 28, r: 17 });
  head(c, '#c4c8d4', 32, 29, 58);
  ellipse(c, 50, 70, 13, 9, '#eceef4', { ol: false });
  eyes(c, 54, 12);
  circle(c, 50, 64, 4.5, '#ff8aa0', { ol: '#a04a5a', lw: 1.5 });
  wmouth(c, 70);
  whiskers(c, 68);
});

def('hamsterFace', '🐹', (c) => {
  earsRound(c, '#e09a5a', '#ffb4b4', { dx: 26, y: 30, r: 10 });
  head(c, '#f2b878', 38, 31, 58);
  shape(c, 'M16 62C20 84 80 84 84 62C76 70 64 72 50 66C36 72 24 70 16 62Z', '#fff6ea', { ol: false });
  eyes(c, 54, 15, 4.4);
  shape(c, 'M47 62H53L50 65Z', '#ff8aa0', { ol: false });
  wmouth(c, 67);
  cheeks(c, 68, 26);
});

def('rabbitFace', ['🐰'], (c) => {
  pair((s) => {
    ellipse(c, 50 - s * 15, 22, 9, 22, '#f6f6f8', { rot: -s * 0.12 });
    ellipse(c, 50 - s * 15, 24, 4.5, 15, '#ffb4c4', { ol: false, rot: -s * 0.12 });
  });
  head(c, '#f8f8fa', 32, 29, 60);
  eyes(c, 58, 12);
  shape(c, 'M46 66H54L50 70Z', '#ff8aa0', { ol: '#a04a5a', lw: 1.5 });
  wmouth(c, 72);
  rrect(c, 46.5, 73, 7, 7, 1.5, '#ffffff', { ol: '#9a9aa4', lw: 1.5 });
  cheeks(c, 70, 22);
});

def('foxFace', '🦊', (c) => {
  earsPoint(c, '#ef7a2a', '#3a2418', { x: 18, y: 10, base: 42 });
  shape(c, 'M14 42C14 28 30 24 50 24C70 24 86 28 86 42C86 58 70 82 50 88C30 82 14 58 14 42Z', '#f08a3a', { g: 'r' });
  shape(c, 'M14 48C24 58 38 60 50 62C62 60 76 58 86 48C80 66 66 84 50 88C34 84 20 66 14 48Z', '#fff6ea', { ol: false });
  eyes(c, 50, 15, 4.6);
  nose(c, 76, 5);
  line(c, 'M50 80V83', '#3a1a1a', 2);
});

def('bearFace', '🐻', (c) => {
  earsRound(c, '#9a6030', '#d8a870', { dx: 28, y: 28, r: 13 });
  head(c, '#a8703a');
  ellipse(c, 50, 68, 17, 13, '#e8c08a', { ol: false });
  eyes(c, 52, 14);
  nose(c, 63, 7);
  line(c, 'M50 67V71', '#3a1a1a', 2.4);
  wmouth(c, 71);
});

def('pandaFace', '🐼', (c) => {
  earsRound(c, '#2a2a32', null, { dx: 28, y: 28, r: 13 });
  head(c, '#fafafa');
  pair((s) => oval(c, 50 - s * 15, 54, 9, 12, '#2a2a32', s * 0.5));
  pair((s) => {
    dot(c, 50 - s * 14, 53, 3.4, '#ffffff');
    dot(c, 50 - s * 14, 53, 2, INK);
  });
  nose(c, 65, 6);
  wmouth(c, 72);
  cheeks(c, 68, 25);
});

def('koalaFace', '🐨', (c) => {
  pair((s) => {
    circle(c, 50 - s * 33, 36, 18, '#a8b0bc');
    circle(c, 50 - s * 33, 37, 10, '#eef0f4', { ol: false, flat: true });
  });
  head(c, '#b4bcc8', 34, 31, 58);
  eyes(c, 52, 16, 4.2);
  ellipse(c, 50, 64, 9, 12, '#3a3a44', { ol: '#16161c', lw: 2 });
  shine(c, 47, 59, 2.5, 4, 0, 0.45);
  mouth(c, 44, 56, 79, 3);
});

def('tigerFace', '🐯', (c) => {
  earsRound(c, '#f0902a', '#fff0d8', { dx: 28, y: 28, r: 11 });
  head(c, '#f59a32');
  for (const [d, w] of [['M50 26V36', 4], ['M40 28L42 36', 3], ['M60 28L58 36', 3]]) line(c, d, '#2a1a10', w);
  pair((s) => {
    line(c, `M${50 - s * 36} 50L${50 - s * 26} 52`, '#2a1a10', 3.5);
    line(c, `M${50 - s * 36} 60L${50 - s * 27} 60`, '#2a1a10', 3.5);
  });
  ellipse(c, 50, 70, 17, 11, '#fff6e8', { ol: false });
  eyes(c, 52, 13);
  nose(c, 64, 6, '#ff8a9a');
  wmouth(c, 71);
  whiskers(c, 70, 'rgba(60,40,40,0.4)');
});

def('lionFace', '🦁', (c) => {
  const mane = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i % 2 ? 36 : 46;
    mane.push([50 + Math.cos(a) * r, 54 + Math.sin(a) * r * 0.95]);
  }
  poly(c, mane, '#c8682a');
  earsRound(c, '#f0b84a', '#c8782a', { dx: 24, y: 32, r: 8 });
  head(c, '#f6c050', 28, 27, 56);
  ellipse(c, 50, 66, 13, 9, '#fff0d0', { ol: false });
  eyes(c, 52, 11, 4.2);
  nose(c, 61, 5);
  wmouth(c, 67);
});

def('cowFace', ['🐮'], (c) => {
  pair((s) => shape(c, `M${50 - s * 22} 30C${50 - s * 26} 20 ${50 - s * 30} 16 ${50 - s * 30} 10C${50 - s * 22} 14 ${50 - s * 16} 22 ${50 - s * 16} 30Z`, '#f4ead4'));
  pair((s) => ellipse(c, 50 - s * 38, 40, 12, 7, '#f4f4f4', { rot: s * 0.3 }));
  head(c, '#f8f8f8', 32, 32, 52);
  clip(c, 'M18 52C18 20 82 20 82 52C82 84 18 84 18 52Z', () => {
    oval(c, 66, 36, 12, 10, '#2a2a32', 0.4);
    oval(c, 30, 54, 7, 9, '#2a2a32', -0.3);
  });
  eyes(c, 48, 13);
  ellipse(c, 50, 72, 22, 14, '#ffb0b8', { ol: '#a0505a' });
  pair((s) => oval(c, 50 - s * 9, 72, 3.5, 4.5, '#a0404e'));
});

def('pigFace', '🐷', (c) => {
  pair((s) => shape(c, `M${50 - s * 32} 40L${50 - s * 34} 16L${50 - s * 14} 30Z`, '#f896aa'));
  head(c, '#ffa8b8');
  eyes(c, 50, 15);
  ellipse(c, 50, 66, 15, 11, '#ff8aa0', { ol: '#b84a60' });
  pair((s) => oval(c, 50 - s * 5.5, 66, 2.6, 4, '#b84a60'));
  cheeks(c, 62, 27);
});

def('frogFace', '🐸', (c) => {
  pair((s) => {
    circle(c, 50 - s * 20, 30, 13, '#5cc85a');
    circle(c, 50 - s * 20, 30, 8, '#ffffff', { ol: false, flat: true });
    eye(c, 50 - s * 20, 31, 4.5);
  });
  ellipse(c, 50, 60, 40, 28, '#5cc85a', { g: 'r', hi: 0.25 });
  ellipse(c, 50, 70, 26, 12, '#c8f0a0', { ol: false });
  mouth(c, 28, 72, 62, 10, '#2a5a20', 3);
  pair((s) => dot(c, 50 - s * 5, 52, 1.6, '#2a5a20'));
  cheeks(c, 60, 32);
});

def('monkeyFace', ['🐵'], (c) => {
  pair((s) => {
    circle(c, 50 - s * 36, 52, 12, '#8a5a32');
    circle(c, 50 - s * 36, 52, 7, '#f0c89a', { ol: false, flat: true });
  });
  head(c, '#8a5a32', 32, 32, 54);
  shape(c, 'M50 40C56 32 74 34 72 50C72 58 68 62 68 66C68 80 32 80 32 66C32 62 28 58 28 50C26 34 44 32 50 40Z', '#f2cda0', { ol: false });
  eyes(c, 50, 10, 4.4);
  pair((s) => oval(c, 50 - s * 3.5, 62, 1.8, 2.4, '#6a3a1a'));
  mouth(c, 40, 60, 70, 6, '#6a3a1a');
});

def('chickenFace', '🐔', (c) => {
  for (const [x, y, r] of [[40, 18, 8], [50, 13, 9], [60, 18, 8]]) circle(c, x, y, r, '#e8303a');
  head(c, '#fafafa', 32, 34, 56);
  eyes(c, 48, 13);
  shape(c, 'M40 58L60 58L50 72Z', '#ffb02a', { ol: '#a0600a' });
  line(c, 'M41 61H59', '#a0600a', 1.8);
  ellipse(c, 50, 79, 5, 7, '#e8303a');
});

def('wolfFace', '🐺', (c) => {
  earsPoint(c, '#7a8494', '#d0d4dc', { x: 22, y: 8, base: 40 });
  shape(c, 'M16 46C16 30 32 26 50 26C68 26 84 30 84 46C84 62 72 72 66 78C60 86 40 86 34 78C28 72 16 62 16 46Z', '#8a94a4', { g: 'r' });
  shape(c, 'M36 58C40 52 60 52 64 58C66 66 64 80 50 82C36 80 34 66 36 58Z', '#e8ecf2', { ol: false });
  eyes(c, 48, 14, 4.2);
  nose(c, 66, 6);
  line(c, 'M50 70V74M44 77Q50 80 56 77', '#3a1a1a', 2.2);
});

def('raccoonFace', '🦝', (c) => {
  earsPoint(c, '#7a7a84', '#2a2a32', { x: 22, y: 14, base: 40 });
  head(c, '#9a9aa4', 37, 31, 56);
  shape(c, 'M14 52C24 40 40 44 50 52C60 44 76 40 86 52C78 62 62 62 50 56C38 62 22 62 14 52Z', '#2a2a32', { ol: false });
  ellipse(c, 50, 70, 15, 10, '#f4f4f6', { ol: false });
  pair((s) => {
    dot(c, 50 - s * 15, 52, 4.4, '#f4f4f6');
    eye(c, 50 - s * 15, 52, 3.2);
  });
  nose(c, 65, 5.5);
  wmouth(c, 71);
});

def('giraffeFace', '🦒', (c) => {
  pair((s) => {
    line(c, `M${50 - s * 10} 26L${50 - s * 13} 8`, '#c8842a', 5);
    circle(c, 50 - s * 13, 7, 5, '#a8642a');
    ellipse(c, 50 - s * 31, 30, 11, 5.5, '#f2c24a', { rot: s * 0.4 });
  });
  shape(c, 'M28 40C28 20 72 20 72 40V64C72 84 28 84 28 64Z', '#f6c64e', { g: 'r' });
  clip(c, 'M28 40C28 20 72 20 72 40V64C72 84 28 84 28 64Z', () => {
    for (const [x, y, r] of [[34, 30, 6], [64, 34, 5], [50, 30, 4], [32, 58, 4], [68, 56, 4]]) oval(c, x, y, r, r * 0.8, '#c8782a');
  });
  ellipse(c, 50, 72, 18, 11, '#f8dca0', { ol: false });
  eyes(c, 48, 12, 4.2);
  pair((s) => oval(c, 50 - s * 6, 70, 2, 2.8, '#8a4a1a'));
  mouth(c, 44, 56, 77, 3, '#8a4a1a');
});

def('zebraFace', '🦓', (c) => {
  pair((s) => shape(c, `M${50 - s * 16} 26L${50 - s * 26} 6L${50 - s * 30} 28Z`, '#f4f4f6'));
  shape(c, 'M26 36C26 16 74 16 74 36V66C74 88 26 88 26 66Z', '#f6f6f8', { g: 'r' });
  clip(c, 'M26 36C26 16 74 16 74 36V66C74 88 26 88 26 66Z', () => {
    for (const y of [26, 38, 50]) pair((s) => line(c, `M${50 - s * 30} ${y}Q${50 - s * 14} ${y + 4} ${50 - s * 4} ${y - 2}`, '#26262e', 5));
    line(c, 'M50 18V30', '#26262e', 5);
  });
  rrect(c, 32, 62, 36, 24, 12, '#4a4a54', { ol: '#16161c' });
  pair((s) => oval(c, 50 - s * 8, 72, 2.6, 3.6, '#16161c'));
  eyes(c, 48, 14, 4.2);
  shape(c, 'M44 16C46 8 54 8 56 16L54 24H46Z', '#26262e', { ol: false });
});

def('unicornFace', '🦄', (c) => {
  // a horse head looking left, with a horn and a rainbow mane
  shape(c, 'M62 14C80 18 90 34 88 56C86 72 80 84 72 92H50C54 80 52 70 46 66C38 70 30 72 22 70C12 68 8 58 12 50C16 42 28 36 36 30C44 22 52 14 62 14Z', '#fbf8ff', { ol: '#8a7aa8', g: 'r' });
  for (const [i, col] of ['#ff6a8a', '#ffb04a', '#ffe05a', '#6ad88a', '#5ab0ff', '#a07aff'].entries()) {
    line(c, `M${66 + i * 3} ${18 + i * 4}C${80 + i * 2} ${30 + i * 6} ${82 + i} ${54 + i * 4} ${74 - i * 2} ${88}`, col, 5);
  }
  shape(c, 'M54 20L40 2L48 22Z', '#ffd84a', { ol: '#a0800a', lw: 2.5 });
  line(c, 'M43 8L50 10M45 14L51 16', '#a0800a', 1.8);
  shape(c, 'M58 16L62 6L66 18Z', '#fbf8ff', { ol: '#8a7aa8', lw: 2.5 });
  eye(c, 44, 40, 4.4);
  oval(c, 16, 58, 2.5, 2, '#8a7aa8');
  mouth(c, 16, 28, 64, 3, '#8a7aa8', 2);
  blush(c, 34, 54, 5, 'rgba(255,140,180,0.5)');
});

def('dragonFace', '🐲', (c) => {
  pair((s) => shape(c, `M${50 - s * 20} 26L${50 - s * 32} 4L${50 - s * 32} 30Z`, '#f4e0a0', { ol: '#8a6a2a' }));
  pair((s) => shape(c, `M${50 - s * 34} 44L${50 - s * 48} 34L${50 - s * 42} 56Z`, '#3aa860'));
  head(c, '#4cc070', 34, 30, 52);
  ellipse(c, 50, 70, 24, 16, '#7ad890', { ol: '#1e6a3a' });
  pair((s) => oval(c, 50 - s * 8, 66, 2.4, 3.4, '#1e5a30'));
  pair((s) => {
    dot(c, 50 - s * 14, 46, 6, '#fff4a0');
    eye(c, 50 - s * 14, 47, 3.4);
  });
  mouth(c, 36, 64, 78, 4, '#1e5a30');
  shape(c, 'M40 80L43 85L46 80Z', '#ffffff', { ol: false });
  shape(c, 'M54 80L57 85L60 80Z', '#ffffff', { ol: false });
  for (const x of [40, 50, 60]) shape(c, `M${x - 4} 24L${x} 16L${x + 4} 24Z`, '#2a9a50', { ol: false });
});

def('cowBody', '🐄', (c) => {
  // a cow standing, looking left
  for (const x of [32, 42, 70, 80]) rrect(c, x - 4, 60, 9, 28, 3, '#f4f4f4');
  for (const x of [32, 42, 70, 80]) rrect(c, x - 4, 82, 9, 7, 2, '#3a3a40');
  line(c, 'M88 46C96 54 94 66 92 70', '#e8e8ea', 3.5);
  rrect(c, 28, 34, 62, 34, 15, '#fafafa');
  clip(c, 'M28 49C28 40 34 34 43 34H75C84 34 90 40 90 49V53C90 62 84 68 75 68H43C34 68 28 62 28 53Z', () => {
    oval(c, 56, 40, 11, 9, '#2a2a32', 0.3);
    oval(c, 80, 56, 9, 12, '#2a2a32');
  });
  ellipse(c, 60, 70, 8, 5, '#ffb0c0', { ol: '#a0505a', lw: 2 });
  shape(c, 'M18 26C18 34 20 40 26 40', '#f4ead4');
  ellipse(c, 22, 44, 15, 15, '#fafafa');
  ellipse(c, 15, 52, 11, 8, '#ffb0b8', { ol: '#a0505a' });
  dot(c, 11, 52, 1.8, '#a0404e');
  dot(c, 18, 52, 1.8, '#a0404e');
  eye(c, 20, 40, 3.2);
  shape(c, 'M28 30L34 24L32 34Z', '#f4ead4');
  ellipse(c, 34, 36, 7, 4, '#f4f4f4', { rot: 0.4 });
});
