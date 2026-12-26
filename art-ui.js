// art-ui.js — the small everyday pictures: coins, bolts, locks, hearts, arrows, tools, books and signs.
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, star, heart, at, clipCircle } from './artcore.js';

const GOLD = '#f6c443';

def('coin', '🪙', (c) => {
  circle(c, 50, 50, 44, '#e9a92a', { ol: '#8a5a10', lw: 3.5 });
  circle(c, 50, 50, 34, GOLD, { ol: '#c08218', lw: 2.5, hi: 0.35 });
  star(c, 50, 52, 18, '#ffe48a', { ol: '#c08218', lw: 2 }, 5, 0.48);
  shine(c, 34, 30, 10, 5, -0.7, 0.6);
});

def('bolt', '⚡', (c) => {
  poly(c, [[60, 3], [20, 56], [46, 56], [36, 97], [82, 38], [55, 38], [68, 3]], '#ffd23a', { ol: '#c2700a', lw: 3.5, hi: 0.4 });
  shine(c, 52, 22, 4, 10, 0.6, 0.6);
});

def('lock', '🔒', (c) => {
  line(c, 'M30 46V32C30 10 70 10 70 32V46', '#6a6e7a', 13);
  line(c, 'M30 46V32C30 10 70 10 70 32V46', '#c4c9d2', 7);
  rrect(c, 16, 42, 68, 52, 10, GOLD, { ol: '#8a5a10', lw: 3.5 });
  circle(c, 50, 62, 7, '#5a3a0a', { ol: false, flat: true });
  rrect(c, 46.5, 64, 7, 16, 3, '#5a3a0a', { ol: false, flat: true });
  shine(c, 28, 52, 6, 3, -0.3, 0.5);
});

def('home', '🏠', (c) => {
  rrect(c, 64, 14, 12, 26, 2, '#b85a3a');
  rrect(c, 20, 46, 60, 48, 4, '#fff1d6');
  poly(c, [[50, 8], [94, 50], [6, 50]], '#e0503a', { lw: 3.5 });
  rrect(c, 42, 62, 17, 32, 4, '#8a5430');
  dot(c, 55, 79, 1.8, '#ffd76a');
  rrect(c, 25, 58, 13, 13, 2, '#7ac8ff');
  rrect(c, 63, 58, 13, 13, 2, '#7ac8ff');
});

// one-colour pictures take the colour of the text they sit in
def('heartMono', '♥', (c) => heart(c, 50, 54, 44, '#ffffff', { ol: false, flat: true }), true);
def('heartLine', '♡', (c) => {
  const s = 40;
  const x = 50, y = 54;
  line(c, `M${x} ${y + s * 0.85}C${x - s * 1.25} ${y - s * 0.05} ${x - s * 0.95} ${y - s * 1.05} ${x} ${y - s * 0.45}C${x + s * 0.95} ${y - s * 1.05} ${x + s * 1.25} ${y - s * 0.05} ${x} ${y + s * 0.85}Z`, '#ffffff', 9);
}, true);
def('heart', '❤', (c) => {
  heart(c, 50, 54, 44, '#f0304a', { ol: '#8a0a1c', lw: 3.5, hi: 0.3 });
  shine(c, 30, 34, 9, 5, -0.7, 0.6);
});
// play triangles: text symbols, but some phones paint them as emoji, so they're drawn in the text's colour too
def('play', '▶', (c) => poly(c, [[24, 16], [86, 50], [24, 84]], '#ffffff', { ol: false, flat: true }), true);
def('playBack', '◀', (c) => poly(c, [[76, 16], [14, 50], [76, 84]], '#ffffff', { ol: false, flat: true }), true);
def('up', '⬆', (c) => poly(c, [[50, 6], [90, 48], [64, 48], [64, 94], [36, 94], [36, 48], [10, 48]], '#ffffff', { ol: false, flat: true }), true);
def('down', '⬇', (c) => poly(c, [[50, 94], [90, 52], [64, 52], [64, 6], [36, 6], [36, 52], [10, 52]], '#ffffff', { ol: false, flat: true }), true);
def('asterisk', '✳', (c) => {
  for (let i = 0; i < 4; i++) at(c, 50, 50, 1, (i * Math.PI) / 4, () => line(c, 'M0 -38V38', '#ffffff', 13));
}, true);

def('fire', '🔥', (c) => {
  shape(c, 'M50 3C64 22 88 34 86 62C84 86 68 97 50 97C30 97 14 85 14 62C14 44 28 36 31 20C40 32 42 40 46 44C51 30 47 16 50 3Z', '#ff6a2a', { ol: '#b8260a', lw: 3.5, hi: 0.35 });
  shape(c, 'M51 44C60 56 70 62 68 76C66 88 58 93 50 93C41 93 33 87 33 76C33 66 44 60 51 44Z', '#ffd23a', { ol: false, hi: 0.45 });
  oval(c, 50, 82, 8, 9, 'rgba(255,255,230,0.8)');
});

def('sparkles', '✨', (c) => {
  star(c, 40, 56, 34, '#ffd84a', { ol: '#c8900a', lw: 2.5, hi: 0.4 }, 4, 0.3);
  star(c, 76, 22, 17, '#ffe680', { ol: '#c8900a', lw: 2 }, 4, 0.32);
  star(c, 80, 76, 11, '#ffe680', { ol: '#c8900a', lw: 2 }, 4, 0.32);
});

def('trophy', '🏆', (c) => {
  line(c, 'M24 26C4 26 8 54 30 56', '#c08218', 7);
  line(c, 'M76 26C96 26 92 54 70 56', '#c08218', 7);
  shape(c, 'M20 12H80V36C80 58 64 66 50 66C36 66 20 58 20 36Z', GOLD, { ol: '#8a5a10', lw: 3.5, hi: 0.35 });
  rrect(c, 43, 64, 14, 14, 2, '#e0a22a', { ol: '#8a5a10' });
  rrect(c, 28, 78, 44, 16, 4, '#7a4a2a', { ol: '#3a200a' });
  rrect(c, 38, 82, 24, 7, 2, '#ffd76a', { ol: false, flat: true });
  star(c, 50, 36, 11, '#fff0a0', { ol: '#c08218', lw: 2 });
  shine(c, 30, 24, 4, 9, 0.1, 0.55);
});

def('shield', '🛡', (c) => {
  shape(c, 'M50 4C64 12 76 14 88 14C88 52 80 80 50 96C20 80 12 52 12 14C24 14 36 12 50 4Z', '#4a8ae8', { ol: '#173a7a', lw: 3.5 });
  shape(c, 'M50 16C60 22 68 24 76 24C76 52 70 72 50 84Z', '#8ac0ff', { ol: false });
  line(c, 'M50 12V90', '#173a7a', 3);
  shine(c, 28, 28, 5, 10, 0.2, 0.45);
});

def('repeat', '🔁', (c) => {
  rrect(c, 6, 6, 88, 88, 18, '#3a8ae8', { ol: '#173a7a', lw: 3.5 });
  line(c, 'M26 54V44C26 36 32 32 40 32H70', '#ffffff', 8);
  poly(c, [[66, 22], [80, 32], [66, 42]], '#ffffff', { ol: false, flat: true });
  line(c, 'M74 46V56C74 64 68 68 60 68H30', '#ffffff', 8);
  poly(c, [[34, 58], [20, 68], [34, 78]], '#ffffff', { ol: false, flat: true });
});

def('zzz', '💤', (c) => {
  const z = (x, y, s, w) => {
    line(c, `M${x} ${y}H${x + s}L${x} ${y + s}H${x + s}`, '#1e4aa0', w + 4);
    line(c, `M${x} ${y}H${x + s}L${x} ${y + s}H${x + s}`, '#7ac0ff', w);
  };
  z(8, 52, 36, 9);
  z(52, 30, 24, 7);
  z(76, 10, 16, 5);
});

def('question', ['❔', '❓'], (c) => {
  line(c, 'M30 32C30 10 70 8 70 30C70 46 50 46 50 64', '#7a7e8a', 20);
  line(c, 'M30 32C30 10 70 8 70 30C70 46 50 46 50 64', '#f4f6fa', 12);
  circle(c, 50, 84, 9, '#f4f6fa', { ol: '#7a7e8a', lw: 4 });
});

def('anger', '💢', (c) => {
  const k = (rot) => at(c, 50, 50, 1, rot, () => line(c, 'M-34 -10C-22 -10 -10 -22 -10 -34', '#e82a3a', 11));
  for (let i = 0; i < 4; i++) k((i * Math.PI) / 2);
});

def('warning', '⚠', (c) => {
  shape(c, 'M50 8C54 8 56 10 58 13L94 80C97 86 94 92 87 92H13C6 92 3 86 6 80L42 13C44 10 46 8 50 8Z', '#ffcc22', { ol: '#7a5a00', lw: 3.5 });
  rrect(c, 45, 32, 10, 34, 5, '#2a2a2a', { ol: false, flat: true });
  dot(c, 50, 78, 6, '#2a2a2a');
});

def('siren', '🚨', (c) => {
  for (const [x1, y1, x2, y2] of [[12, 30, 22, 36], [88, 30, 78, 36], [50, 2, 50, 12], [24, 12, 30, 20], [76, 12, 70, 20]]) line(c, `M${x1} ${y1}L${x2} ${y2}`, '#ffcc22', 5);
  shape(c, 'M24 74V54C24 32 76 32 76 54V74Z', '#f0303a', { ol: '#7a0a14', lw: 3.5, hi: 0.35 });
  shine(c, 38, 50, 5, 10, 0.3, 0.6);
  rrect(c, 14, 72, 72, 20, 5, '#5a5e6a', { ol: '#26282e' });
});

const ball = (col, olc) => (c) => {
  circle(c, 50, 50, 42, col, { ol: olc, lw: 3.5, g: 'r', hi: 0.4, lo: 0.2 });
  shine(c, 35, 32, 11, 7, -0.6, 0.55);
};
def('redCircle', '🔴', ball('#ee2a34', '#7a0a12'));
def('whiteCircle', '⚪', ball('#f4f4f8', '#8a8e9a'));
def('blueCircle', '🔵', ball('#2a7ae8', '#0a2a6a'));
def('redTriangle', '🔺', (c) => {
  shape(c, 'M50 10C53 10 55 12 57 15L90 78C92 84 89 88 83 88H17C11 88 8 84 10 78L43 15C45 12 47 10 50 10Z', '#ee3a2a', { ol: '#7a1008', lw: 3.5, hi: 0.3 });
  shine(c, 42, 38, 4, 10, 0.45, 0.5);
});

def('target', '🎯', (c) => {
  circle(c, 46, 54, 42, '#f4f4f4', { ol: '#7a1010', lw: 3.5 });
  circle(c, 46, 54, 32, '#e8303a', { ol: false });
  circle(c, 46, 54, 22, '#f4f4f4', { ol: false });
  circle(c, 46, 54, 12, '#e8303a', { ol: false });
  line(c, 'M46 54L86 14', '#5a3a1a', 5);
  poly(c, [[80, 8], [94, 6], [92, 20], [86, 14]], '#3a9ae8', { lw: 2 });
  poly(c, [[46, 54], [55, 50], [50, 45]], '#9aa0aa', { lw: 2 });
});

def('dice', '🎲', (c) => {
  shape(c, 'M14 30L50 14L88 28L52 46Z', '#ffffff', { ol: '#7a2030', lw: 3 });
  shape(c, 'M14 30L52 46V90L16 72Z', '#f0e8ec', { ol: '#7a2030', lw: 3 });
  shape(c, 'M52 46L88 28V70L52 90Z', '#d8ccd2', { ol: '#7a2030', lw: 3 });
  oval(c, 51, 30, 5, 3, '#e0203a');
  for (const [x, y] of [[24, 46], [33, 58], [42, 70]]) oval(c, x, y, 3.4, 4.2, '#2a2a2a', -0.4);
  for (const [x, y] of [[62, 50], [78, 42], [62, 70], [78, 62]]) oval(c, x, y, 3.4, 4.2, '#2a2a2a', 0.4);
});

def('puzzle', '🧩', (c) => {
  shape(c, 'M12 30H36C32 22 34 12 46 12C58 12 60 22 56 30H80V52C88 48 96 50 96 62C96 74 88 76 80 72V92H56C60 84 58 76 46 76C34 76 32 84 36 92H12Z', '#46b85a', { ol: '#1a5a24', lw: 3.5 });
  shine(c, 26, 42, 5, 9, 0.2, 0.4);
});

def('gift', '🎁', (c) => {
  rrect(c, 14, 44, 72, 50, 4, '#e83a4a', { ol: '#7a0a18' });
  rrect(c, 8, 32, 84, 16, 4, '#f05060', { ol: '#7a0a18' });
  rrect(c, 43, 32, 14, 62, 0, '#ffd23a', { ol: false });
  line(c, 'M43 32V94M57 32V94', '#c8900a', 2);
  shape(c, 'M50 32C38 12 18 18 26 30C30 34 42 33 50 32Z', '#ffd23a', { ol: '#c8900a', lw: 3 });
  shape(c, 'M50 32C62 12 82 18 74 30C70 34 58 33 50 32Z', '#ffd23a', { ol: '#c8900a', lw: 3 });
});

def('party', '🎉', (c) => {
  shape(c, 'M10 92L32 30L72 70Z', '#ffc23a', { ol: '#8a5a00', lw: 3.5 });
  line(c, 'M20 64L44 84M26 46L58 76', '#e83a8a', 6);
  for (const [x, y, col, r] of [[60, 14, '#3a8ae8', 0.3], [78, 28, '#e83a4a', -0.4], [88, 50, '#46b85a', 0.6], [48, 26, '#ffd23a', 1], [70, 44, '#a05ad8', -0.8]]) at(c, x, y, 1, r, () => rrect(c, -6, -2.5, 12, 5, 2, col, { ol: false, flat: true }));
  line(c, 'M50 20C56 10 66 16 62 6', '#e83a8a', 3);
  line(c, 'M80 66C90 62 86 74 96 70', '#3a8ae8', 3);
});

def('fireworks', '🎆', (c) => {
  rrect(c, 4, 4, 92, 92, 16, '#1a1c4a', { ol: '#0a0a20', lw: 3 });
  const burst = (x, y, r, col) => {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      line(c, `M${x + Math.cos(a) * r * 0.3} ${y + Math.sin(a) * r * 0.3}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`, col, 3.5);
      dot(c, x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), 2, '#ffffff');
    }
  };
  burst(38, 40, 24, '#ff5ab0');
  burst(70, 64, 16, '#ffd23a');
  burst(72, 24, 10, '#5ad8ff');
});

def('pin', '📌', (c) => {
  line(c, 'M46 54L18 88', '#8a8e9a', 5);
  shape(c, 'M38 30L66 58C72 52 72 44 66 40L58 32C54 26 46 26 38 30Z', '#e8303a', { ol: '#7a0a10', lw: 3 });
  circle(c, 66, 30, 18, '#f0404a', { ol: '#7a0a10', lw: 3, g: 'r' });
  shine(c, 60, 24, 5, 3, -0.6, 0.6);
});

def('ruler', '📐', (c) => {
  shape(c, 'M10 90V10L90 90Z', 'rgba(255,214,80,0.92)', { ol: '#9a7000', lw: 3.5 });
  shape(c, 'M24 76V44L56 76Z', '#fff8d8', { ol: '#9a7000', lw: 2.5 });
  for (let i = 0; i < 7; i++) line(c, `M${10 + i * 10} 90V${i % 2 ? 84 : 80}`, '#9a7000', 2);
});

def('pencil', '✏', (c) => at(c, 50, 50, 1, -Math.PI / 4, () => {
  rrect(c, -34, -10, 56, 20, 2, '#ffc22a', { ol: '#8a5a00' });
  line(c, 'M-34 -3H22M-34 3H22', '#e8a01a', 2);
  rrect(c, -46, -10, 14, 20, 4, '#ff8aa0', { ol: '#8a3a4a' });
  rrect(c, -36, -10, 6, 20, 0, '#b8bcc8', { ol: '#6a6e7a' });
  shape(c, 'M22 -10L42 0L22 10Z', '#f0d4a8', { ol: '#8a5a20', lw: 3 });
  shape(c, 'M35 -3.5L42 0L35 3.5Z', '#3a3a3a', { ol: false });
}));

def('brush', '🖌', (c) => at(c, 50, 50, 1, -Math.PI / 4, () => {
  rrect(c, -8, -8, 52, 16, 8, '#c8703a', { ol: '#5a2a0a' });
  rrect(c, -18, -9, 12, 18, 2, '#c0c4cc', { ol: '#5a5e6a' });
  shape(c, 'M-18 -9C-30 -9 -42 -4 -48 0C-42 4 -30 9 -18 9Z', '#e83a8a', { ol: '#7a0a3a', lw: 3 });
}));

def('key', '🗝', (c) => at(c, 50, 50, 1, -Math.PI / 4, () => {
  circle(c, -26, 0, 17, '#d8a83a', { ol: '#6a4a0a', lw: 3.5 });
  circle(c, -26, 0, 7, '#5a3a0a', { ol: false, flat: true });
  rrect(c, -10, -5, 52, 10, 4, '#d8a83a', { ol: '#6a4a0a' });
  rrect(c, 28, 2, 7, 14, 2, '#d8a83a', { ol: '#6a4a0a' });
  rrect(c, 38, 2, 7, 10, 2, '#d8a83a', { ol: '#6a4a0a' });
}));

def('bulb', '💡', (c) => {
  for (const a of [-2.4, -1.57, -0.74, 0, -3.14]) line(c, `M${50 + Math.cos(a) * 40} ${42 + Math.sin(a) * 40}L${50 + Math.cos(a) * 47} ${42 + Math.sin(a) * 47}`, '#ffc22a', 5);
  shape(c, 'M50 8C30 8 18 24 18 40C18 56 34 62 36 74H64C66 62 82 56 82 40C82 24 70 8 50 8Z', '#ffe45a', { ol: '#9a7000', lw: 3.5, g: 'r', hi: 0.6 });
  line(c, 'M42 72L44 52L50 58L56 52L58 72', '#c8900a', 3);
  rrect(c, 34, 72, 32, 20, 5, '#a0a6b2', { ol: '#4a4e5a' });
  line(c, 'M35 79H65M35 85H65', '#6a6e7a', 2.5);
  shine(c, 34, 28, 6, 11, 0.4, 0.6);
});

def('plug', '🔌', (c) => {
  line(c, 'M50 76C50 96 18 90 16 70C14 54 28 50 28 36', '#2a2a32', 7);
  rrect(c, 36, 10, 8, 22, 3, '#d0b060', { ol: '#6a5010' });
  rrect(c, 56, 10, 8, 22, 3, '#d0b060', { ol: '#6a5010' });
  rrect(c, 30, 28, 40, 34, 8, '#4a4e5a', { ol: '#1a1c22' });
  rrect(c, 40, 60, 20, 18, 4, '#3a3e48', { ol: '#1a1c22' });
  shine(c, 40, 38, 4, 8, 0.2, 0.35);
});

def('wrench', '🔧', (c) => at(c, 50, 50, 1, Math.PI / 4, () => {
  rrect(c, -7, -14, 14, 58, 7, '#9aa2b0', { ol: '#3a404c' });
  shape(c, 'M-22 -30C-22 -46 -10 -50 -6 -50V-36H6V-50C10 -50 22 -46 22 -30C22 -18 12 -12 0 -12C-12 -12 -22 -18 -22 -30Z', '#b8c0cc', { ol: '#3a404c', lw: 3.5 });
  dot(c, 0, 36, 3.5, '#3a404c');
}));

def('knife', '🔪', (c) => at(c, 50, 50, 1, -Math.PI / 4, () => {
  shape(c, 'M-6 -8H40C40 4 30 10 -6 10Z', '#dfe4ec', { ol: '#5a6070', lw: 3 });
  line(c, 'M0 -3H34', '#ffffff', 2.5);
  rrect(c, -46, -8, 40, 16, 5, '#7a4a2a', { ol: '#3a1e0a' });
  dot(c, -36, 0, 2.2, '#d8c8a8');
  dot(c, -20, 0, 2.2, '#d8c8a8');
}));

def('bin', '🗑', (c) => {
  shape(c, 'M20 30H80L74 92H26Z', '#8a929e', { ol: '#363c46', lw: 3.5 });
  for (const x of [36, 50, 64]) line(c, `M${x} 40V84`, '#5a626e', 3.5);
  rrect(c, 12, 20, 76, 12, 4, '#a0a8b4', { ol: '#363c46' });
  rrect(c, 40, 10, 20, 12, 4, '#a0a8b4', { ol: '#363c46' });
});

def('clipboard', '📋', (c) => {
  rrect(c, 14, 12, 72, 84, 8, '#b8743a', { ol: '#5a320a' });
  rrect(c, 22, 22, 56, 66, 3, '#fbfbf6', { ol: '#9a9a90', lw: 2 });
  for (let i = 0; i < 5; i++) line(c, `M30 ${38 + i * 10}H${i === 4 ? 56 : 70}`, '#8a9ab0', 3);
  rrect(c, 34, 6, 32, 14, 5, '#b8c0cc', { ol: '#4a505c' });
});

def('openBook', '📖', (c) => {
  shape(c, 'M6 24C22 16 38 18 50 28C62 18 78 16 94 24V84C78 76 62 78 50 88C38 78 22 76 6 84Z', '#3a7ad8', { ol: '#13306a', lw: 3.5 });
  shape(c, 'M10 22C24 14 38 16 50 26V82C38 72 24 70 10 76Z', '#fbfaf2', { ol: '#8a8a80', lw: 2.5 });
  shape(c, 'M90 22C76 14 62 16 50 26V82C62 72 76 70 90 76Z', '#f0eee2', { ol: '#8a8a80', lw: 2.5 });
  for (let i = 0; i < 4; i++) {
    line(c, `M18 ${34 + i * 9}C26 ${30 + i * 9} 36 ${32 + i * 9} 42 ${36 + i * 9}`, '#a0a8b8', 2);
    line(c, `M82 ${34 + i * 9}C74 ${30 + i * 9} 64 ${32 + i * 9} 58 ${36 + i * 9}`, '#a0a8b8', 2);
  }
});

def('redBook', '📕', (c) => {
  rrect(c, 22, 8, 60, 84, 6, '#e0383a', { ol: '#6a0a10' });
  rrect(c, 74, 12, 8, 76, 2, '#fbfaf2', { ol: '#8a8a80', lw: 2 });
  rrect(c, 22, 8, 12, 84, 4, '#b82028', { ol: '#6a0a10' });
  rrect(c, 42, 26, 26, 12, 3, '#ffd76a', { ol: false, flat: true });
});

def('scroll', '📜', (c) => {
  rrect(c, 20, 16, 60, 70, 4, '#f4dca0', { ol: '#8a6a2a' });
  for (let i = 0; i < 5; i++) line(c, `M30 ${30 + i * 10}H${i === 4 ? 54 : 70}`, '#b0905a', 3);
  ellipse(c, 50, 16, 36, 8, '#e8c888', { ol: '#8a6a2a' });
  ellipse(c, 50, 86, 36, 8, '#e8c888', { ol: '#8a6a2a' });
  oval(c, 16, 16, 4, 7, '#b0905a');
  oval(c, 84, 86, 4, 7, '#b0905a');
});

def('moneyBag', '💰', (c) => {
  shape(c, 'M38 30C14 44 10 90 50 92C90 90 86 44 62 30Z', '#d8b46a', { ol: '#6a4a1a', lw: 3.5 });
  shape(c, 'M36 30L30 12C40 16 46 10 50 16C54 10 60 16 70 12L64 30Z', '#d8b46a', { ol: '#6a4a1a', lw: 3 });
  rrect(c, 34, 26, 32, 8, 4, '#b8402a', { ol: '#5a1a0a', lw: 2.5 });
  line(c, 'M58 54C58 46 42 46 42 54C42 62 58 62 58 70C58 78 42 78 42 70M50 42V82', '#3a8a3a', 5);
});

def('cart', '🛒', (c) => {
  line(c, 'M6 18H20L32 66H78', '#4a505c', 7);
  shape(c, 'M22 28H90L82 58H30Z', '#c4cad4', { ol: '#4a505c', lw: 3.5 });
  for (const x of [40, 54, 68]) line(c, `M${x} 30L${x - 2} 56`, '#7a808c', 3);
  circle(c, 36, 80, 8, '#3a3e48', { ol: '#16181e' });
  circle(c, 72, 80, 8, '#3a3e48', { ol: '#16181e' });
});

def('bags', '🛍', (c) => {
  line(c, 'M28 34C28 16 48 16 48 34', '#7a2a5a', 4);
  rrect(c, 14, 30, 48, 60, 4, '#ff6ab0', { ol: '#7a1a4a' });
  line(c, 'M56 44C56 28 76 28 76 44', '#1a5a7a', 4);
  rrect(c, 44, 40, 44, 52, 4, '#4ac0e8', { ol: '#0a4a6a' });
  star(c, 66, 64, 9, '#ffffff', { ol: false, flat: true });
});

def('basket', '🧺', (c) => {
  line(c, 'M22 50C22 14 78 14 78 50', '#8a5a2a', 7);
  shape(c, 'M10 46H90L80 92H20Z', '#d8a05a', { ol: '#6a3e14', lw: 3.5 });
  for (let i = 0; i < 4; i++) line(c, `M${14 + i * 1} ${56 + i * 10}H${86 - i * 1}`, '#a8702a', 3);
  for (const x of [30, 50, 70]) line(c, `M${x} 48V90`, '#a8702a', 3);
  rrect(c, 8, 42, 84, 10, 4, '#c88a40', { ol: '#6a3e14' });
});

def('bucket', '🪣', (c) => {
  line(c, 'M18 36C18 4 82 4 82 36', '#5a606c', 5);
  shape(c, 'M14 34H86L76 92H24Z', '#4a9ae8', { ol: '#123a6a', lw: 3.5 });
  ellipse(c, 50, 34, 36, 8, '#2a6ab8', { ol: '#123a6a' });
  line(c, 'M20 52H80', '#2a6ab8', 3);
  shine(c, 28, 60, 4, 12, 0.15, 0.45);
});

def('flashlight', '🔦', (c) => {
  shape(c, 'M58 30L96 8V62Z', 'rgba(255,236,140,0.6)', { ol: false, flat: true });
  at(c, 44, 50, 1, -0.5, () => {
    rrect(c, -40, -10, 52, 20, 6, '#3a3e48', { ol: '#14161c' });
    shape(c, 'M10 -10L26 -16V16L10 10Z', '#5a606c', { ol: '#14161c', lw: 3 });
    rrect(c, 24, -17, 6, 34, 2, '#ffe680', { ol: '#9a7a10', lw: 2 });
    rrect(c, -18, -12, 8, 6, 2, '#e8303a', { ol: false, flat: true });
  });
});

def('telescope', '🔭', (c) => {
  line(c, 'M50 58L30 94M50 58L70 94M50 58V92', '#5a3a1a', 5);
  at(c, 48, 44, 1, -0.45, () => {
    rrect(c, -38, -9, 50, 18, 4, '#4a6ad8', { ol: '#1a2a6a' });
    rrect(c, 10, -13, 30, 26, 4, '#5a7ae8', { ol: '#1a2a6a' });
    rrect(c, -46, -6, 10, 12, 2, '#c4c8d4', { ol: '#4a4e5a' });
    rrect(c, 36, -14, 6, 28, 2, '#c4c8d4', { ol: '#4a4e5a' });
  });
});

def('paws', '🐾', (c) => {
  const paw = (x, y, s, r) => at(c, x, y, s, r, () => {
    ellipse(c, 0, 8, 13, 11, '#8a5a3a', { ol: '#3a2010', lw: 2.5 });
    for (const [px, py] of [[-14, -6], [-5, -14], [6, -14], [15, -6]]) ellipse(c, px, py, 5, 6.5, '#8a5a3a', { ol: '#3a2010', lw: 2 });
  });
  paw(34, 64, 1.15, -0.3);
  paw(70, 30, 1, 0.35);
});

def('eye', '👁', (c) => {
  shape(c, 'M6 50C26 20 74 20 94 50C74 80 26 80 6 50Z', '#ffffff', { ol: '#3a3a4a', lw: 3.5 });
  circle(c, 50, 50, 20, '#4a8ad8', { ol: '#1a3a6a', lw: 2.5, g: 'r' });
  dot(c, 50, 50, 9, '#101018');
  dot(c, 44, 44, 4, '#ffffff');
});

def('door', '🚪', (c) => {
  rrect(c, 18, 6, 64, 90, 4, '#9a5a2a', { ol: '#4a2408', lw: 3.5 });
  rrect(c, 28, 16, 44, 30, 3, '#b8743a', { ol: '#5a2e0a', lw: 2.5 });
  rrect(c, 28, 54, 44, 34, 3, '#b8743a', { ol: '#5a2e0a', lw: 2.5 });
  circle(c, 70, 52, 4.5, '#ffd23a', { ol: '#8a5a00', lw: 2 });
});

def('runner', '🏃', (c) => {
  const col = '#ff8a3a';
  line(c, 'M44 58L30 74L14 70', '#2a3a6a', 9);
  line(c, 'M48 58L62 72L60 92', '#2a3a6a', 9);
  line(c, 'M48 34L30 44L22 36', col, 8);
  line(c, 'M50 36L66 46L80 38', col, 8);
  shape(c, 'M40 30C44 24 58 26 58 34L52 62H40Z', col, { ol: '#8a3a0a', lw: 3 });
  circle(c, 54, 16, 11, '#f2c9a0', { ol: '#8a5a3a', lw: 3 });
  shape(c, 'M44 12C46 2 62 2 64 12C58 8 50 10 44 12Z', '#4a2a1a', { ol: false });
  for (const y of [40, 52, 64]) line(c, `M${6} ${y}H${18 - (y - 40) / 4}`, 'rgba(120,160,220,0.8)', 3);
});

def('boot', '🥾', (c) => {
  shape(c, 'M30 10H60V56C74 58 88 64 92 74V84H12V54C12 40 30 40 30 10Z', '#9a6a3a', { ol: '#3e2410', lw: 3.5 });
  rrect(c, 10, 80, 84, 12, 4, '#3a2a1e', { ol: '#16100a' });
  for (let i = 0; i < 4; i++) line(c, `M34 ${18 + i * 10}H56`, '#e8d0a0', 3);
  rrect(c, 28, 8, 34, 8, 3, '#7a4a20', { ol: '#3e2410' });
});

def('sneaker', '👟', (c) => {
  shape(c, 'M8 66C8 50 18 42 28 40L44 34C50 44 62 46 72 48C84 50 94 56 94 68V76H8Z', '#3a9ae8', { ol: '#0e3a6a', lw: 3.5 });
  shape(c, 'M28 40L44 34C46 40 52 44 58 46L36 54Z', '#ffffff', { ol: '#0e3a6a', lw: 2.5 });
  rrect(c, 6, 72, 90, 14, 6, '#f4f4f4', { ol: '#5a606c' });
  line(c, 'M10 80H92', '#c4c8d0', 2);
  line(c, 'M60 58L86 60', '#ffffff', 4);
  for (const x of [40, 47]) line(c, `M${x} 40L${x + 8} 44`, '#ffffff', 3);
});
