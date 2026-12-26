// art-people.js — smiley faces, hands, people and friendly monsters.
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, star, heart, eye, blush, mouth, at, clip, clipCircle } from './artcore.js';

const pair = (fn) => {
  fn(1);
  fn(-1);
};
const SKIN = '#ffc83a';
const SKIN_OL = '#a8680a';
const DARK = '#4a1a10';

// one smooth outlined blob from several pieces: thick lines ({ d, w }) and shapes ({ d })
function blob(c, parts, col = SKIN, ol = SKIN_OL) {
  const g = c.createLinearGradient(0, 8, 0, 96);
  g.addColorStop(0, sh(col, 0.22));
  g.addColorStop(1, sh(col, -0.14));
  for (const p of parts) p.w ? line(c, p.d, ol, p.w + 6.4) : shape(c, p.d, ol, { ol, lw: 6.4, flat: true });
  for (const p of parts) p.w ? line(c, p.d, g, p.w) : shape(c, p.d, g, { ol: false, flat: true });
}

/* ---------- smiley faces ---------- */

const face = (c, col = '#ffcc3a', ol = '#a8700a') => {
  circle(c, 50, 50, 44, col, { ol, g: 'r', hi: 0.35 });
};
const happyEyes = (c, y = 40, col = DARK) => pair((s) => line(c, `M${50 - s * 24} ${y + 2}Q${50 - s * 16} ${y - 8} ${50 - s * 8} ${y + 2}`, col, 4));
const bigEyes = (c, y = 38) => pair((s) => oval(c, 50 - s * 15, y, 5, 8, DARK));
const openGrin = (c, y = 56, h = 22, teeth = true) => {
  const d = `M24 ${y}C26 ${y + h + 4} 74 ${y + h + 4} 76 ${y}Z`;
  shape(c, d, DARK, { ol: DARK, lw: 2.5 });
  clip(c, d, () => {
    if (teeth) rrect(c, 20, y - 2, 60, 8, 0, '#ffffff', { ol: false, flat: true });
    ellipse(c, 50, y + h, 16, 9, '#ff6a7a', { ol: false });
  });
};

def('grin', '😀', (c) => {
  face(c);
  bigEyes(c);
  openGrin(c);
});

def('beam', '😁', (c) => {
  face(c);
  happyEyes(c);
  const d = 'M22 54C24 80 76 80 78 54Z';
  shape(c, d, '#ffffff', { ol: DARK, lw: 3 });
  line(c, 'M24 64H76', DARK, 2);
  for (const x of [34, 44, 56, 66]) line(c, `M${x} 56V74`, DARK, 1.6);
});

def('joyTears', '😂', (c) => {
  face(c);
  pair((s) => line(c, `M${50 - s * 26} 34L${50 - s * 12} 40L${50 - s * 26} 44`, DARK, 4));
  openGrin(c, 54, 24);
  pair((s) => shape(c, `M${50 - s * 30} 46C${50 - s * 42} 50 ${50 - s * 50} 60 ${50 - s * 44} 68C${50 - s * 38} 72 ${50 - s * 30} 66 ${50 - s * 32} 56Z`, '#5ab8ff', { ol: '#1a5aa8', lw: 2.5 }));
});

def('heartEyes', '😍', (c) => {
  face(c);
  pair((s) => heart(c, 50 - s * 17, 38, 11, '#ee2a4a', { ol: '#7a0a1a', lw: 2.5 }));
  openGrin(c, 58, 18);
});

def('starStruck', '🤩', (c) => {
  face(c);
  pair((s) => star(c, 50 - s * 17, 38, 13, '#ffe24a', { ol: '#c8600a', lw: 2.5 }, 5, 0.5));
  openGrin(c, 58, 20);
});

def('cool', '😎', (c) => {
  face(c);
  line(c, 'M10 36H90', '#1a1a22', 4);
  pair((s) => shape(c, `M${50 - s * 4} 34H${50 - s * 38}C${50 - s * 38} 50 ${50 - s * 32} 56 ${50 - s * 22} 56C${50 - s * 10} 56 ${50 - s * 4} 48 ${50 - s * 4} 34Z`, '#1a1a26', { ol: '#000000', hi: 0.5 }));
  shine(c, 24, 42, 6, 3, -0.4, 0.4);
  mouth(c, 34, 66, 68, 8, DARK, 3.5);
});

def('nerd', '🤓', (c) => {
  face(c);
  pair((s) => {
    circle(c, 50 - s * 18, 40, 13, 'rgba(255,255,255,0.5)', { ol: '#3a2a1a', lw: 4 });
    dot(c, 50 - s * 18, 40, 4.5, DARK);
  });
  line(c, 'M45 40H55', '#3a2a1a', 4);
  shape(c, 'M30 62C38 74 62 74 70 62Z', DARK, { ol: DARK, lw: 2.5 });
  rrect(c, 42, 61, 7, 9, 1, '#ffffff', { ol: false });
  rrect(c, 51, 61, 7, 9, 1, '#ffffff', { ol: false });
});

def('sleepy', '😴', (c) => {
  face(c);
  pair((s) => line(c, `M${50 - s * 24} 42Q${50 - s * 16} 48 ${50 - s * 8} 42`, DARK, 4));
  ellipse(c, 50, 68, 7, 8, DARK, { ol: false });
  for (const [x, y, k] of [[72, 22, 9], [84, 10, 6]]) line(c, `M${x - k} ${y - k}H${x + k}L${x - k} ${y + k}H${x + k}`, '#3a6ad8', 3);
});

def('cowboy', '🤠', (c) => {
  circle(c, 50, 58, 38, '#ffcc3a', { ol: '#a8700a', g: 'r', hi: 0.35 });
  pair((s) => oval(c, 50 - s * 14, 52, 4.5, 6.5, DARK));
  mouth(c, 34, 66, 70, 8, DARK, 3.5);
  shape(c, 'M4 34C12 40 30 42 50 42C70 42 88 40 96 34C92 46 74 50 50 50C26 50 8 46 4 34Z', '#a8682a', { ol: '#4a2a0a' });
  shape(c, 'M26 40C24 22 30 8 40 8C44 8 46 12 50 12C54 12 56 8 60 8C70 8 76 22 74 40C64 42 36 42 26 40Z', '#b8783a', { ol: '#4a2a0a', hi: 0.3 });
  line(c, 'M27 34C40 37 60 37 73 34', '#5a2a0a', 4);
});

def('partyFace', '🥳', (c) => {
  face(c);
  happyEyes(c, 44);
  pair((s) => blush(c, 50 - s * 26, 56, 6));
  shape(c, 'M52 62L78 76L74 82Z', '#3a8ae8', { ol: '#0a2a6a', lw: 2 });
  shape(c, 'M78 76C86 72 92 78 88 84C84 88 78 84 80 80', null, { ol: '#ff5ab0', lw: 3 });
  shape(c, 'M38 66C44 70 50 68 52 64', null, { ol: DARK, lw: 3.5 });
  at(c, 32, 14, 1, -0.4, () => {
    shape(c, 'M0 -18L14 18H-14Z', '#ff5ab0', { ol: '#7a0a4a', lw: 2.5 });
    line(c, 'M-7 4L7 -2M-10 12L10 6', '#ffd23a', 3);
    circle(c, 0, -20, 4, '#ffd23a', { lw: 1.6 });
  });
  for (const [x, y, col] of [[80, 16, '#5ad8a8'], [90, 32, '#ff5a3a'], [10, 44, '#ffd23a']]) rrect(c, x - 3, y - 1.5, 6, 3, 1.5, col, { ol: false, flat: true });
});

def('halo', '😇', (c) => {
  face(c);
  ellipse(c, 50, 8, 28, 7, null, { ol: '#c8900a', lw: 7 });
  ellipse(c, 50, 8, 28, 7, null, { ol: '#fff070', lw: 3.5 });
  pair((s) => line(c, `M${50 - s * 24} 44Q${50 - s * 16} 50 ${50 - s * 8} 44`, DARK, 4));
  mouth(c, 32, 68, 64, 9, DARK, 3.5);
  pair((s) => blush(c, 50 - s * 28, 58, 6));
});

def('clown', '🤡', (c) => {
  pair((s) => circle(c, 50 - s * 40, 36, 14, '#ff5a2a', { ol: '#7a1a08', g: 'r' }));
  face(c, '#fbf8f4', '#8a8070');
  pair((s) => {
    star(c, 50 - s * 17, 38, 10, '#5ab8ff', { ol: false }, 4, 0.4);
    oval(c, 50 - s * 17, 38, 4, 5.5, DARK);
  });
  shape(c, 'M22 58C30 82 70 82 78 58C70 64 30 64 22 58Z', '#e8302a', { ol: '#7a0a08', lw: 2.5 });
  circle(c, 50, 54, 9, '#ee2a2a', { ol: '#7a0a08', g: 'r', hi: 0.45 });
});

def('upsideDown', '🙃', (c) => at(c, 50, 50, 1, Math.PI, () => at(c, -50, -50, 1, 0, () => {
  face(c);
  bigEyes(c);
  mouth(c, 30, 70, 62, 10, DARK, 4);
})));

def('winkTongue', '😜', (c) => {
  face(c);
  line(c, 'M24 34L38 40L24 46', DARK, 4);
  circle(c, 66, 38, 10, '#ffffff', { ol: DARK, lw: 2.5 });
  dot(c, 68, 39, 5, DARK);
  shape(c, 'M28 60C38 70 62 70 72 60', null, { ol: DARK, lw: 4 });
  shape(c, 'M44 66C44 84 64 86 64 70Z', '#ff5a7a', { ol: '#7a0a2a', lw: 2.5 });
  line(c, 'M54 68V78', '#d83a5a', 2);
});

def('hug', '🤗', (c) => {
  face(c);
  happyEyes(c, 38);
  mouth(c, 34, 66, 56, 8, DARK, 3.5);
  pair((s) => blob(c, [{ d: `M${50 - s * 36} 82C${50 - s * 34} 72 ${50 - s * 26} 66 ${50 - s * 16} 66C${50 - s * 6} 66 ${50 - s * 6} 74 ${50 - s * 12} 78C${50 - s * 18} 86 ${50 - s * 30} 92 ${50 - s * 36} 82Z` }, { d: `M${50 - s * 16} 70L${50 - s * 4} 62`, w: 6 }, { d: `M${50 - s * 16} 76L${50 - s * 2} 72`, w: 6 }]));
});

def('scream', '😱', (c) => {
  circle(c, 50, 50, 44, '#ffcc3a', { ol: '#a8700a', g: 'r', hi: 0.35 });
  clipCircle(c, 50, 50, 44, () => {
    const g = c.createLinearGradient(0, 4, 0, 56);
    g.addColorStop(0, 'rgba(120,150,255,0.95)');
    g.addColorStop(1, 'rgba(120,150,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 100, 60);
  });
  pair((s) => {
    circle(c, 50 - s * 16, 38, 9, '#ffffff', { ol: DARK, lw: 2.5 });
    dot(c, 50 - s * 16, 38, 3, DARK);
  });
  ellipse(c, 50, 68, 10, 16, DARK, { ol: DARK, lw: 2.5 });
  pair((s) => blob(c, [{ d: `M${50 - s * 46} 84C${50 - s * 50} 70 ${50 - s * 44} 56 ${50 - s * 36} 54C${50 - s * 28} 54 ${50 - s * 26} 66 ${50 - s * 30} 76C${50 - s * 32} 84 ${50 - s * 40} 90 ${50 - s * 46} 84Z` }]));
});

def('devil', '😈', (c) => {
  pair((s) => shape(c, `M${50 - s * 30} 20C${50 - s * 38} 14 ${50 - s * 42} 4 ${50 - s * 40} 0C${50 - s * 30} 6 ${50 - s * 22} 10 ${50 - s * 18} 14Z`, '#8a4ae8', { ol: '#3a0a6a', lw: 2.5 }));
  face(c, '#9a5aee', '#3a0a6a');
  pair((s) => {
    line(c, `M${50 - s * 26} 30L${50 - s * 8} 38`, '#2a0a4a', 4.5);
    oval(c, 50 - s * 16, 44, 4.5, 6, '#2a0a4a');
  });
  shape(c, 'M26 58C34 80 66 80 74 58C64 66 36 66 26 58Z', '#2a0a4a', { ol: '#2a0a4a', lw: 2.5 });
});

def('angry', '😡', (c) => {
  face(c, '#ee4a3a', '#6a0a08');
  pair((s) => {
    line(c, `M${50 - s * 28} 30L${50 - s * 8} 40`, '#3a0a08', 5);
    oval(c, 50 - s * 16, 46, 4.5, 6, '#3a0a08');
  });
  shape(c, 'M30 74C36 62 64 62 70 74', null, { ol: '#3a0a08', lw: 4.5 });
});

def('thinking', '🤔', (c) => {
  face(c);
  line(c, 'M22 28Q32 20 40 28', DARK, 3.5);
  line(c, 'M58 32H76', DARK, 3.5);
  oval(c, 32, 40, 4.5, 6.5, DARK);
  oval(c, 66, 42, 4.5, 6.5, DARK);
  line(c, 'M40 62Q54 58 66 60', DARK, 3.5);
  blob(c, [{ d: 'M26 94C20 86 22 76 30 74C38 72 46 76 48 82C50 90 40 98 26 94Z' }, { d: 'M34 76L44 66', w: 7 }, { d: 'M42 80L56 70', w: 7 }]);
});

def('hot', '🥵', (c) => {
  face(c, '#ff5a3a', '#7a1008');
  pair((s) => line(c, `M${50 - s * 26} 36L${50 - s * 12} 42L${50 - s * 26} 48`, '#4a0a08', 4));
  shape(c, 'M30 60C36 70 64 70 70 60Z', '#4a0a08', { ol: '#4a0a08', lw: 2.5 });
  shape(c, 'M40 66C40 84 60 86 60 68Z', '#ff8aa0', { ol: '#7a0a2a', lw: 2.5 });
  for (const [x, y] of [[84, 24], [14, 30], [88, 50]]) shape(c, `M${x} ${y - 8}C${x + 5} ${y} ${x + 5} ${y + 6} ${x} ${y + 6}C${x - 5} ${y + 6} ${x - 5} ${y} ${x} ${y - 8}Z`, '#8ad8ff', { ol: '#1a5aa8', lw: 2 });
});

def('cold', '🥶', (c) => {
  face(c, '#5aa8f0', '#123a7a');
  for (const x of [26, 40, 58, 72]) shape(c, `M${x - 5} 8L${x} ${18 + (x % 3) * 3}L${x + 5} 8Z`, '#e8f8ff', { ol: '#5a8ab8', lw: 1.6 });
  pair((s) => {
    circle(c, 50 - s * 16, 40, 8, '#ffffff', { ol: '#0a1a4a', lw: 2.5 });
    dot(c, 50 - s * 16, 41, 3.4, '#0a1a4a');
  });
  rrect(c, 28, 60, 44, 16, 6, '#ffffff', { ol: '#0a1a4a', lw: 3 });
  line(c, 'M28 68H72', '#0a1a4a', 2);
  for (const x of [39, 50, 61]) line(c, `M${x} 60V76`, '#0a1a4a', 1.6);
});

/* ---------- friendly monsters ---------- */

def('ghost', '👻', (c) => {
  shape(c, 'M16 90V44C16 20 32 6 50 6C68 6 84 20 84 44V90C78 84 72 84 67 90C62 96 56 96 50 90C44 84 38 84 33 90C28 96 22 96 16 90Z', '#fbfbff', { ol: '#6a6a8a', hi: 0.05 });
  pair((s) => blob(c, [{ d: `M${50 - s * 34} 56L${50 - s * 44} 48`, w: 9 }], '#fbfbff', '#6a6a8a'));
  pair((s) => oval(c, 50 - s * 13, 38, 6, 9, '#2a2a3a'));
  pair((s) => dot(c, 50 - s * 13 - 2, 34, 2.2, '#ffffff'));
  ellipse(c, 50, 60, 8, 10, '#2a2a3a', { ol: false });
  pair((s) => blush(c, 50 - s * 24, 50, 5));
});

def('alien', '👽', (c) => {
  shape(c, 'M50 6C76 6 90 24 88 46C86 70 66 92 50 94C34 92 14 70 12 46C10 24 24 6 50 6Z', '#7ad86a', { ol: '#1a5a1a', hi: 0.3 });
  pair((s) => at(c, 50 - s * 18, 50, 1, s * 0.5, () => {
    ellipse(c, 0, 0, 15, 9, '#1a1a26', { ol: false });
    oval(c, -4, -3, 4, 2.4, 'rgba(255,255,255,0.7)');
  }));
  line(c, 'M44 78Q50 81 56 78', '#1a5a1a', 3);
});

def('pixelMonster', '👾', (c) => {
  // our own pixel critter: a cat-eared blob with big eyes and two stubby feet
  const px = [
    '.#......#.',
    '.##....##.',
    '.########.',
    '##########',
    '##########',
    '##########',
    '.########.',
    '..##..##..',
  ];
  const s = 9, x0 = 5, y0 = 12;
  px.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '#') rrect(c, x0 + i * s, y0 + j * s, s + 0.6, s + 0.6, 1, '#a85ae8', { ol: false });
  }));
  px.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '#') rrect(c, x0 + i * s, y0 + j * s, s, s, 1.5, null, { ol: 'rgba(60,10,110,0.35)', lw: 1 });
  }));
  for (const i of [2, 6]) {
    rrect(c, x0 + i * s, y0 + 3 * s, s * 2, s * 2, 2, '#ffffff', { ol: false });
    rrect(c, x0 + (i + 1) * s, y0 + 4 * s, s, s, 1, '#2a0a4a', { ol: false });
  }
  rrect(c, x0 + 4 * s, y0 + 5 * s + 3, s * 2, s * 0.6, 1, '#ff7ab0', { ol: false });
});

def('skull', '💀', (c) => {
  shape(c, 'M50 6C74 6 90 22 90 44C90 58 82 66 76 70V84C76 90 70 94 64 94H36C30 94 24 90 24 84V70C18 66 10 58 10 44C10 22 26 6 50 6Z', '#f6f2ea', { ol: '#6a6050', hi: 0.1 });
  pair((s) => ellipse(c, 50 - s * 18, 46, 12, 13, '#2a2420', { ol: false }));
  shape(c, 'M50 58L44 70H56Z', '#2a2420', { ol: false });
  for (const x of [38, 46, 54, 62]) line(c, `M${x} 80V92`, '#6a6050', 2.5);
  shine(c, 30, 24, 8, 4, -0.5, 0.5);
});

def('robot', '🤖', (c) => {
  line(c, 'M50 16V4', '#5a6070', 3.5);
  circle(c, 50, 6, 5, '#ff4a4a', { ol: '#6a0a08', lw: 2 });
  pair((s) => rrect(c, s > 0 ? 4 : 84, 40, 12, 24, 4, '#8a94a8', { ol: '#2a3040' }));
  rrect(c, 14, 16, 72, 70, 16, '#c8d0de', { ol: '#2a3040', hi: 0.3 });
  rrect(c, 22, 28, 56, 30, 10, '#2a3448', { ol: '#10141e' });
  pair((s) => {
    circle(c, 50 - s * 14, 43, 7, '#5ae8ff', { ol: false, g: 'r', hi: 0.5 });
    dot(c, 50 - s * 14 - 2, 41, 2, '#ffffff');
  });
  rrect(c, 32, 66, 36, 10, 3, '#5a6478', { ol: '#2a3040', lw: 2 });
  for (const x of [41, 50, 59]) line(c, `M${x} 66V76`, '#c8d0de', 2);
});

/* ---------- hands ---------- */

const palm = { d: 'M30 52C30 48 70 48 70 52V74C70 88 60 94 50 94C40 94 30 88 30 74Z' };
const gaps = (c, xs, y0, y1) => xs.forEach((x) => line(c, `M${x} ${y0}V${y1}`, SKIN_OL, 2));

def('raisedHand', '✋', (c) => {
  blob(c, [palm, { d: 'M36 54V22', w: 11 }, { d: 'M47 52V14', w: 11 }, { d: 'M58 52V18', w: 11 }, { d: 'M67 58V30', w: 10 }, { d: 'M33 76L16 56', w: 12 }]);
  gaps(c, [41.5, 52.5, 63], 40, 52);
  line(c, 'M40 76Q50 80 60 74', SKIN_OL, 2);
});

def('splayedHand', '🖐', (c) => {
  blob(c, [palm, { d: 'M37 56L28 22', w: 11 }, { d: 'M47 52L45 12', w: 11 }, { d: 'M57 52L63 15', w: 11 }, { d: 'M66 58L78 30', w: 10 }, { d: 'M33 76L12 60', w: 12 }]);
  line(c, 'M40 76Q50 80 60 74', SKIN_OL, 2);
});

def('waveHand', '👋', (c) => {
  at(c, 54, 52, 1, -0.4, () => at(c, -50, -50, 1, 0, () => {
    blob(c, [palm, { d: 'M36 54V22', w: 11 }, { d: 'M47 52V14', w: 11 }, { d: 'M58 52V18', w: 11 }, { d: 'M67 58V30', w: 10 }, { d: 'M33 76L16 56', w: 12 }]);
    gaps(c, [41.5, 52.5, 63], 40, 52);
  }));
  for (const [d, w] of [['M84 30C90 38 90 48 86 56', 3.5], ['M92 24C100 36 100 50 94 62', 3]]) line(c, d, '#3a8ae8', w);
  for (const [d, w] of [['M14 70C8 62 8 52 12 44', 3.5]]) line(c, d, '#3a8ae8', w);
});

def('palmsUp', '🤲', (c) => {
  pair((s) => blob(c, [
    { d: `M${50 - s * 4} 86C${50 - s * 4} 70 ${50 - s * 10} 58 ${50 - s * 26} 58C${50 - s * 40} 58 ${50 - s * 44} 70 ${50 - s * 40} 82C${50 - s * 34} 92 ${50 - s * 14} 94 ${50 - s * 4} 86Z` },
    { d: `M${50 - s * 40} 64L${50 - s * 44} 34`, w: 9 },
    { d: `M${50 - s * 32} 60L${50 - s * 34} 26`, w: 9 },
    { d: `M${50 - s * 24} 60L${50 - s * 24} 26`, w: 9 },
    { d: `M${50 - s * 16} 62L${50 - s * 14} 32`, w: 8 },
    { d: `M${50 - s * 8} 70L${50 - s * 4} 52`, w: 9 },
  ]));
});

def('fist', '👊', (c) => {
  blob(c, [{ d: 'M18 44C18 40 82 40 82 44V70C82 84 70 92 50 92C30 92 18 84 18 70Z' }, ...[27, 42, 57, 72].map((x) => ({ d: `M${x} 30V56`, w: 14 }))]);
  for (const x of [34.5, 49.5, 64.5]) line(c, `M${x} 26V50`, SKIN_OL, 2.2);
  blob(c, [{ d: 'M24 66C36 58 52 58 62 66', w: 13 }]);
  line(c, 'M58 60C63 62 66 66 64 70', SKIN_OL, 2);
});

def('muscle', '💪', (c) => {
  blob(c, [{ d: 'M8 88L60 72', w: 24 }, { d: 'M64 76L72 26', w: 20 }, { d: 'M40 80C22 82 18 64 30 58C42 50 58 56 62 66C64 74 56 80 40 80Z' }, { d: 'M58 12C68 4 86 10 84 22C82 34 70 36 64 32C56 28 52 18 58 12Z' }]);
  line(c, 'M30 60C38 52 52 54 58 62', SKIN_OL, 2.5);
  line(c, 'M64 16C70 14 76 16 78 20M66 24C72 22 78 24 80 28', SKIN_OL, 2);
});

/* ---------- people ---------- */

const kidFace = (c, x, y, r) => {
  circle(c, x, y, r, '#ffcc3a', { ol: '#a8700a', g: 'r', hi: 0.35 });
  pair((s) => oval(c, x - s * r * 0.36, y, r * 0.1, r * 0.15, DARK));
  mouth(c, x - r * 0.3, x + r * 0.3, y + r * 0.38, r * 0.2, DARK, 3);
  pair((s) => blush(c, x - s * r * 0.58, y + r * 0.26, r * 0.13));
};

def('cook', '🧑‍🍳', (c) => {
  rrect(c, 18, 78, 64, 22, 12, '#fbfbfb', { ol: '#6a6a74' });
  kidFace(c, 50, 58, 28);
  shape(c, 'M26 44C14 40 14 20 28 20C30 8 46 4 52 12C60 2 80 8 76 22C88 24 86 42 74 44Z', '#ffffff', { ol: '#6a6a74', hi: 0.05 });
  rrect(c, 26, 36, 48, 12, 3, '#f4f4f8', { ol: '#6a6a74' });
});

def('child', '🧒', (c) => {
  kidFace(c, 50, 54, 36);
  shape(c, 'M14 50C10 22 34 10 52 12C72 12 90 26 86 50C80 38 70 30 56 30C48 36 34 40 22 38C18 42 16 46 14 50Z', '#6a3a1a', { ol: '#2a1408', hi: 0.25 });
});

def('astronaut', '👩‍🚀', (c) => {
  rrect(c, 16, 76, 68, 24, 12, '#f4f4f8', { ol: '#5a6070' });
  rrect(c, 40, 82, 20, 10, 3, '#3a8ae8', { ol: '#0a2a6a', lw: 2 });
  circle(c, 50, 46, 38, '#f4f4f8', { ol: '#5a6070', g: 'r', hi: 0.1 });
  circle(c, 50, 48, 28, '#2a3448', { ol: '#10141e' });
  clipCircle(c, 50, 48, 28, () => {
    shape(c, 'M24 50C22 30 34 22 50 22C66 22 78 30 76 50C70 44 60 40 50 40C40 40 30 44 24 50Z', '#6a3a1a', { ol: false });
    circle(c, 50, 54, 20, '#ffcc3a', { ol: '#a8700a', g: 'r', hi: 0.3 });
    shape(c, 'M28 50C28 34 40 30 50 30C62 30 72 36 72 50C64 42 58 40 50 42C42 40 34 44 28 50Z', '#6a3a1a', { ol: false });
    pair((s) => oval(c, 50 - s * 8, 54, 2.4, 3.4, DARK));
    mouth(c, 44, 56, 62, 3, DARK, 2.4);
  });
  shine(c, 34, 30, 8, 4, -0.6, 0.5);
});

def('people', '👥', (c) => {
  const p = (x, y, s) => at(c, x, y, s, 0, () => {
    circle(c, 0, -20, 14, '#ffffff', { ol: false, flat: true });
    shape(c, 'M-26 30C-26 6 -14 -2 0 -2C14 -2 26 6 26 30Z', '#ffffff', { ol: false, flat: true });
  });
  c.globalAlpha = 0.55;
  p(66, 52, 0.85);
  c.globalAlpha = 1;
  p(38, 60, 1);
}, true);

def('surfer', '🏄', (c) => {
  shape(c, 'M2 82C16 66 30 64 44 70C58 76 74 72 82 62C88 54 96 56 98 62V96H2Z', '#3a8ae8', { ol: '#0a3a7a', lw: 2.5 });
  at(c, 50, 70, 1, -0.15, () => shape(c, 'M-40 0C-30 -6 30 -8 44 -2C30 6 -30 6 -40 0Z', '#ffd23a', { ol: '#8a5a0a', lw: 2.5 }));
  blob(c, [{ d: 'M40 66L44 52L56 46L62 64', w: 7 }, { d: 'M48 44L38 40L28 46', w: 6 }, { d: 'M54 40L66 36L76 42', w: 6 }]);
  shape(c, 'M42 30H62L64 48H44Z', '#ee3a4a', { ol: '#6a0a14', lw: 2.5 });
  shape(c, 'M44 46H62L64 56L54 54L46 58Z', '#2a5ad8', { ol: '#0a1a6a', lw: 2.5 });
  circle(c, 52, 20, 10, SKIN, { ol: SKIN_OL, g: 'r' });
  shape(c, 'M42 18C42 8 62 6 62 16C56 14 48 14 42 18Z', '#6a3a1a', { lw: 2 });
  dot(c, 48, 21, 1.8, DARK);
});

def('merperson', '🧜', (c) => {
  shape(c, 'M38 50C30 66 36 80 52 84C60 86 66 90 64 94L80 96C76 88 70 84 70 76C70 62 64 52 58 48Z', '#3ac8a8', { ol: '#0a5a4a', hi: 0.3 });
  shape(c, 'M64 94C58 98 52 98 46 94C52 90 58 90 64 94ZM80 96C84 88 92 86 96 90C92 96 86 98 80 96Z', '#5ae8c8', { ol: '#0a5a4a', lw: 2.5 });
  for (const [x, y] of [[44, 62], [52, 70], [60, 78], [56, 60], [64, 68]]) line(c, `M${x - 4} ${y}Q${x} ${y + 4} ${x + 4} ${y}`, '#0a8a6a', 1.8);
  blob(c, [{ d: 'M38 30H60L62 52H36Z' }, { d: 'M38 34L26 48', w: 7 }, { d: 'M60 34L72 46', w: 7 }]);
  pair((s) => circle(c, 49 - s * 6, 40, 5, '#ff7ab0', { ol: '#7a0a3a', lw: 1.6 }));
  shape(c, 'M30 26C24 8 42 2 52 4C66 4 74 16 66 30C66 40 70 50 66 56C60 46 60 30 58 26Z', '#ff6a3a', { ol: '#7a1a08', hi: 0.3 });
  circle(c, 48, 20, 11, SKIN, { ol: SKIN_OL, g: 'r' });
  shape(c, 'M36 18C38 8 52 6 60 14C54 12 46 14 40 22Z', '#ff6a3a', { ol: '#7a1a08', lw: 2 });
  oval(c, 44, 21, 1.8, 2.4, DARK);
  line(c, 'M42 27Q45 29 48 27', DARK, 1.8);
});
