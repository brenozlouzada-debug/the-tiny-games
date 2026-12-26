// art-bodies.js — whole animals, side on and facing left (Egg Heist flips them to face the way they walk).
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, eye, blush, mouth, at, clip, star } from './artcore.js';

// characters only Egg Heist draws whole (the emoji for these stay faces elsewhere)
export const FOX = '';
export const RACCOON = '';

const legs = (c, xs, y0, y1, col, w = 7) => {
  for (const x of xs) line(c, `M${x} ${y0}V${y1}`, sh(col, -0.5), w + 3.5);
  for (const x of xs) line(c, `M${x} ${y0}V${y1}`, col, w);
};
const birdFeet = (c, xs, y0, y1, col = '#f0a020') => {
  for (const x of xs) {
    line(c, `M${x} ${y0}V${y1}`, col, 3.5);
    line(c, `M${x - 6} ${y1 + 1}L${x} ${y1}L${x + 5} ${y1 + 2}M${x} ${y1}L${x - 1} ${y1 + 4}`, col, 3);
  }
};
// a thick outlined stroke (necks, tails, snakes, tentacles)
const tube = (c, d, col, w) => {
  line(c, d, sh(col, -0.55), w + 3.5);
  line(c, d, col, w);
};

def('rooster', '🐓', (c) => {
  for (const [d, col] of [['M68 50C80 26 92 22 96 30C90 34 86 44 80 56Z', '#1e6a4a'], ['M70 54C86 40 96 44 94 52C86 52 82 58 78 64Z', '#2a2a3a'], ['M66 46C72 22 82 14 86 20C80 26 78 38 76 52Z', '#e8402a']]) shape(c, d, col);
  birdFeet(c, [44, 56], 72, 90);
  ellipse(c, 52, 58, 24, 18, '#fafaf4');
  shape(c, 'M40 58C46 48 62 48 70 56C64 66 50 68 40 58Z', '#e8e2d0', { ol: '#9a9488', lw: 2.5 });
  shape(c, 'M28 48C24 36 26 24 34 20C42 18 46 26 44 36L40 56Z', '#fafaf4');
  for (const [x, y, r] of [[28, 14, 5], [34, 10, 6], [40, 14, 5]]) circle(c, x, y, r, '#e8303a');
  shape(c, 'M26 24L14 28L26 32Z', '#ffb02a', { ol: '#9a5a0a', lw: 2.5 });
  ellipse(c, 27, 36, 4, 6, '#e8303a', { lw: 2.5 });
  eye(c, 32, 24, 3);
});

def('boar', '🐗', (c) => {
  shape(c, 'M86 48C92 44 94 50 90 54', null, { ol: '#4a2a1a', lw: 3 });
  legs(c, [34, 46, 70, 80], 64, 86, '#6a4028', 8);
  ellipse(c, 60, 54, 30, 20, '#8a5a3a');
  line(c, 'M34 36L40 32L46 36L52 31L58 35L64 31L70 35L76 33L82 38', '#4a2a1a', 4);
  ellipse(c, 30, 52, 18, 16, '#9a6644');
  shape(c, 'M34 38L40 24L46 40Z', '#7a4a2e');
  ellipse(c, 14, 58, 7, 9, '#c88a6a', { lw: 2.5 });
  dot(c, 12, 56, 1.4, '#4a2a1a');
  dot(c, 12, 61, 1.4, '#4a2a1a');
  shape(c, 'M22 64C16 66 14 60 12 54C16 58 20 60 24 60Z', '#fffaf0', { ol: '#8a8070', lw: 2 });
  eye(c, 26, 46, 3);
});

def('croc', '🐊', (c) => {
  tube(c, 'M70 62C84 60 92 52 98 42', '#3a9a4a', 10);
  for (const x of [34, 48, 62, 74]) legs(c, [x], 64, 76, '#348a42', 6);
  ellipse(c, 54, 58, 26, 12, '#3a9a4a');
  for (let x = 36; x <= 76; x += 8) shape(c, `M${x - 4} 47L${x} 41L${x + 4} 47Z`, '#2a7a3a', { lw: 2 });
  shape(c, 'M34 52C26 48 16 48 4 52C4 56 4 58 6 60C16 62 26 62 34 64Z', '#46aa56');
  line(c, 'M6 57H32', '#1e5a2a', 2.5);
  for (let x = 9; x < 30; x += 5) shape(c, `M${x} 57L${x + 1.5} 61L${x + 3} 57Z`, '#ffffff', { ol: false });
  circle(c, 30, 46, 6, '#46aa56', { lw: 2.5 });
  eye(c, 29, 46, 2.6);
  dot(c, 6, 52, 1.3, '#1e5a2a');
});

def('snake', '🐍', (c) => {
  tube(c, 'M30 40C30 56 54 54 70 60C88 66 86 86 66 86C50 86 40 80 24 84', '#5aba4a', 13);
  for (const [x, y] of [[44, 52], [62, 58], [80, 72], [62, 86], [40, 82]]) oval(c, x, y, 3.4, 2.4, '#e8d84a');
  shape(c, 'M20 30C22 22 36 20 40 28C42 36 36 44 28 42C22 41 18 36 20 30Z', '#5aba4a');
  line(c, 'M20 34L8 36M8 36L4 33M8 36L4 39', '#e8303a', 2.2);
  eye(c, 28, 30, 3);
  dot(c, 22, 31, 1, '#1e4a1a');
});

def('gorilla', '🦍', (c) => {
  rrect(c, 52, 72, 13, 18, 5, '#34343e');
  rrect(c, 70, 72, 13, 18, 5, '#34343e');
  shape(c, 'M38 44C46 30 76 32 86 48C92 62 86 78 74 80H48C38 78 34 62 38 44Z', '#454552');
  ellipse(c, 64, 60, 13, 14, '#5e5e6c', { ol: false });
  tube(c, 'M44 48C36 60 34 72 30 86', '#3a3a46', 13);
  circle(c, 30, 88, 7, '#2a2a32');
  circle(c, 36, 34, 21, '#454552');
  shape(c, 'M20 38C20 26 30 22 38 24C46 26 50 34 48 44C46 52 38 56 30 54C22 52 20 46 20 38Z', '#9a8a80', { ol: '#3a3030', lw: 2.5 });
  line(c, 'M20 28Q32 21 46 28', '#26262e', 5);
  eye(c, 28, 34, 3);
  eye(c, 39, 34, 3);
  dot(c, 30, 42, 1.8, '#2a2020');
  dot(c, 36, 42, 1.8, '#2a2020');
  mouth(c, 28, 40, 48, 2, '#3a2a2a', 2);
});

def('iceBear', '🐻‍❄', (c) => {
  legs(c, [34, 44, 70, 80], 62, 86, '#e8f0f6', 9);
  ellipse(c, 60, 56, 30, 20, '#f4f8fc', { ol: '#7a8aa0' });
  ellipse(c, 28, 50, 16, 14, '#f4f8fc', { ol: '#7a8aa0' });
  circle(c, 32, 37, 6, '#f4f8fc', { ol: '#7a8aa0' });
  ellipse(c, 15, 54, 8, 6, '#eef2f8', { ol: '#7a8aa0' });
  oval(c, 9, 52, 3, 2.5, '#1c1c24');
  eye(c, 24, 46, 2.8);
  mouth(c, 10, 18, 58, 2.5, '#5a6a80', 2);
  shine(c, 56, 44, 12, 4, -0.1, 0.6);
});

def('dragon', '🐉', (c) => {
  tube(c, 'M70 70C84 74 92 66 94 56', '#d84a3a', 9);
  poly(c, [[94, 50], [99, 58], [90, 60]], '#ffb02a', { lw: 2.5 });
  shape(c, 'M56 44C60 22 74 10 92 8C86 16 88 22 82 26C88 28 86 34 80 36C84 40 78 44 72 46Z', '#a83a3a');
  legs(c, [50, 70], 70, 88, '#c84034', 9);
  ellipse(c, 62, 62, 20, 16, '#d84a3a');
  ellipse(c, 56, 66, 10, 11, '#ffd070', { ol: false });
  tube(c, 'M46 58C36 50 36 40 34 30', '#d84a3a', 12);
  shape(c, 'M20 26C20 16 36 14 42 22C46 28 42 36 34 36H16C10 36 8 30 12 28Z', '#d84a3a');
  shape(c, 'M34 18L40 4L42 20Z', '#ffe0a0', { ol: '#8a5a2a', lw: 2.5 });
  dot(c, 12, 30, 1.6, '#5a1a1a');
  eye(c, 30, 24, 3);
  shape(c, 'M8 34C2 34 0 38 2 40C4 36 6 38 8 36Z', '#ffb02a', { ol: false });
});

def('eagle', '🦅', (c) => {
  shape(c, 'M50 46C36 24 18 10 2 12C10 18 12 26 18 30C10 32 14 38 22 40C16 44 22 48 30 48Z', '#7a4a24');
  shape(c, 'M56 46C66 22 82 8 98 8C90 16 90 24 84 28C92 30 88 36 80 38C86 42 80 48 72 48Z', '#6a3e1e');
  shape(c, 'M58 66L78 86L64 84L52 70Z', '#fafaf4');
  ellipse(c, 54, 56, 14, 18, '#8a5a2a', { rot: 0.3 });
  birdFeet(c, [50, 58], 72, 82, '#f0b020');
  circle(c, 40, 36, 11, '#fafaf4');
  shape(c, 'M30 34C22 32 20 40 24 44C26 40 28 40 32 40Z', '#ffc02a', { ol: '#9a6a0a', lw: 2.5 });
  eye(c, 38, 33, 2.8);
  line(c, 'M33 30L42 31', '#6a6a6a', 2);
});

def('octopus', '🐙', (c) => {
  const col = '#e86aa8';
  for (const [d] of [['M30 56C20 66 14 78 22 88'], ['M40 60C36 74 36 86 44 92'], ['M60 60C64 74 64 86 56 92'], ['M70 56C80 66 86 78 78 88'], ['M24 52C12 56 6 66 8 74'], ['M76 52C88 56 94 66 92 74']]) tube(c, d, col, 8);
  ellipse(c, 50, 38, 30, 30, col, { g: 'r', hi: 0.3 });
  for (const [x, y] of [[36, 22], [60, 18], [64, 50]]) oval(c, x, y, 3.5, 2.5, sh(col, 0.4));
  eye(c, 40, 42, 5);
  eye(c, 60, 42, 5);
  mouth(c, 44, 56, 54, 4, '#7a1a4a');
  blush(c, 32, 50, 5);
  blush(c, 68, 50, 5);
});

def('chick', '🐤', (c) => {
  birdFeet(c, [44, 56], 74, 88);
  ellipse(c, 52, 56, 30, 26, '#ffd83a', { g: 'r', hi: 0.4 });
  shape(c, 'M56 56C64 50 76 54 76 62C70 66 62 66 56 56Z', '#ffc02a', { ol: '#b8860a', lw: 2.5 });
  line(c, 'M44 30C46 24 50 22 52 26M50 30C54 24 58 24 58 28', '#e8a80a', 3);
  shape(c, 'M28 44L14 48L28 52Z', '#ff9a2a', { ol: '#a05a0a', lw: 2.5 });
  eye(c, 36, 42, 3.6);
  blush(c, 38, 52, 4);
});

def('chickFront', '🐥', (c) => {
  pair2((s) => birdFeet(c, [50 - s * 10], 78, 90));
  ellipse(c, 50, 54, 32, 30, '#ffd83a', { g: 'r', hi: 0.4 });
  pair2((s) => shape(c, `M${50 - s * 30} 56C${50 - s * 42} 50 ${50 - s * 40} 66 ${50 - s * 28} 68Z`, '#ffc02a', { ol: '#b8860a', lw: 2.5 }));
  line(c, 'M46 26C46 18 52 18 52 24', '#e8a80a', 3);
  pair2((s) => eye(c, 50 - s * 11, 48, 4));
  shape(c, 'M43 56L57 56L50 64Z', '#ff9a2a', { ol: '#a05a0a', lw: 2.5 });
  pair2((s) => blush(c, 50 - s * 20, 58, 4.5));
});
function pair2(fn) {
  fn(1);
  fn(-1);
}

def('butterfly', '🦋', (c) => {
  const wing = (d, col) => shape(c, d, col, { ol: '#123a7a', lw: 3 });
  wing('M48 46C36 14 10 8 8 24C6 38 20 48 46 50Z', '#4a9aff');
  wing('M52 46C64 14 90 8 92 24C94 38 80 48 54 50Z', '#4a9aff');
  wing('M46 52C26 54 14 66 20 78C26 88 40 78 48 58Z', '#2a7ae8');
  wing('M54 52C74 54 86 66 80 78C74 88 60 78 52 58Z', '#2a7ae8');
  for (const [x, y, r] of [[22, 22, 4], [78, 22, 4], [30, 32, 3], [70, 32, 3], [26, 72, 3], [74, 72, 3]]) dot(c, x, y, r, '#dff0ff');
  ellipse(c, 50, 54, 5, 24, '#2a2a3a');
  line(c, 'M48 32C44 22 40 18 36 16M52 32C56 22 60 18 64 16', '#2a2a3a', 2);
});

def('squirrel', '🐿', (c) => {
  shape(c, 'M62 76C92 80 100 48 88 26C80 12 62 16 66 30C70 42 84 42 78 58C74 68 62 66 62 76Z', '#c8783a', { ol: '#5a2e0a' });
  shape(c, 'M78 30C82 40 84 50 80 58', null, { ol: '#e8a868', lw: 4 });
  ellipse(c, 50, 64, 17, 22, '#b86a32');
  ellipse(c, 44, 68, 8, 13, '#f4d4a8', { ol: false });
  ellipse(c, 56, 86, 12, 6, '#a85a28');
  circle(c, 38, 40, 15, '#c87a3a');
  shape(c, 'M38 28L42 16L48 30Z', '#b86a32');
  ellipse(c, 26, 46, 7, 5, '#f4d4a8', { ol: false });
  dot(c, 22, 44, 2, '#2a1a10');
  eye(c, 34, 38, 3);
  circle(c, 38, 62, 6, '#9a6a3a', { lw: 2 });
  shape(c, 'M33 58C34 52 42 52 43 58Z', '#6a3a1a', { lw: 2 });
});

def('owl', '🦉', (c) => {
  pair2((s) => shape(c, `M${50 - s * 26} 30L${50 - s * 30} 10L${50 - s * 14} 24Z`, '#8a5a2a'));
  ellipse(c, 50, 54, 32, 36, '#9a6432', { g: 'r' });
  ellipse(c, 50, 64, 18, 22, '#e8c890', { ol: false });
  for (const [x, y] of [[44, 56], [56, 56], [50, 64], [44, 72], [56, 72]]) line(c, `M${x - 3} ${y}Q${x} ${y + 3} ${x + 3} ${y}`, '#b08850', 2);
  pair2((s) => shape(c, `M${50 - s * 30} 48C${50 - s * 38} 62 ${50 - s * 34} 78 ${50 - s * 22} 84C${50 - s * 24} 70 ${50 - s * 24} 58 ${50 - s * 30} 48Z`, '#7a4a22'));
  pair2((s) => {
    circle(c, 50 - s * 13, 38, 11, '#fff4d8', { ol: '#8a5a2a', lw: 2.5 });
    dot(c, 50 - s * 13, 38, 6, '#ffb02a');
    eye(c, 50 - s * 13, 38, 3.6);
  });
  shape(c, 'M46 46L54 46L50 56Z', '#ffb02a', { ol: '#8a5a0a', lw: 2 });
  rrect(c, 22, 88, 56, 7, 3, '#7a5030');
  birdFeet(c, [42, 58], 84, 88, '#ffb02a');
});

def('deer', '🦌', (c) => {
  legs(c, [36, 44, 70, 78], 62, 90, '#a8683a', 5);
  ellipse(c, 58, 56, 26, 14, '#c07a42');
  for (const [x, y] of [[54, 50], [64, 48], [72, 54], [60, 58]]) dot(c, x, y, 2, '#f4dcb8');
  shape(c, 'M82 48C88 44 90 48 86 52Z', '#f4dcb8');
  tube(c, 'M40 52C34 44 30 36 28 28', '#c07a42', 11);
  ellipse(c, 22, 26, 13, 9, '#c07a42', { rot: 0.2 });
  ellipse(c, 12, 30, 5, 4, '#7a4a2a', { ol: false });
  shape(c, 'M32 18L40 12L36 24Z', '#c07a42');
  line(c, 'M26 18C22 8 18 4 14 2M22 10L16 10M30 18C34 8 38 6 44 4M36 10L40 14', '#8a5a2a', 3.5);
  eye(c, 22, 24, 2.6);
});

def('turtle', '🐢', (c) => {
  ellipse(c, 22, 60, 12, 10, '#7ac85a');
  legs(c, [34, 64], 66, 80, '#6ab84a', 9);
  shape(c, 'M84 66L96 70L84 72Z', '#6ab84a');
  shape(c, 'M26 66C26 34 40 26 56 26C74 26 88 38 88 66Z', '#4a8a3a');
  for (const d of ['M42 66L46 46L56 40L66 46L70 66', 'M46 46L36 40M66 46L78 44M56 40V28']) line(c, d, '#2e5a24', 2.5);
  rrect(c, 22, 62, 68, 9, 4, '#d8c070', { ol: '#7a6a2a' });
  eye(c, 18, 56, 3);
  mouth(c, 12, 20, 64, 2, '#2e5a24', 2);
  shine(c, 46, 34, 10, 4, -0.2, 0.35);
});

def('flamingo', '🦩', (c) => {
  line(c, 'M58 64V92M62 64L66 76L58 82', '#e8607a', 3.5);
  ellipse(c, 64, 56, 22, 14, '#ff8aa8');
  shape(c, 'M66 50C78 46 88 52 86 60C80 58 74 60 66 58Z', '#ff6a90', { lw: 2.5 });
  tube(c, 'M46 54C34 50 36 36 44 28C50 22 48 14 40 12', '#ff8aa8', 7);
  circle(c, 36, 12, 7, '#ff8aa8');
  shape(c, 'M30 12C22 12 18 16 20 24C24 20 26 18 30 18Z', '#fff4e8', { ol: '#6a4a4a', lw: 2 });
  shape(c, 'M20 20C19 23 20 25 21 26C22 24 22 22 22 20Z', '#2a2a2a', { ol: false });
  eye(c, 36, 10, 2.2);
});

def('lizard', '🦎', (c) => {
  tube(c, 'M66 58C80 60 92 56 94 46C96 38 88 34 84 40', '#5ac85a', 8);
  for (const [x1, y1, x2, y2] of [[36, 62, 28, 76], [42, 54, 36, 40], [62, 62, 70, 76], [64, 54, 72, 42]]) tube(c, `M${x1} ${y1}L${x2} ${y2}`, '#4ab84a', 5);
  ellipse(c, 50, 58, 20, 9, '#5ac85a');
  for (const x of [42, 50, 58]) dot(c, x, 56, 2, '#9ae86a');
  ellipse(c, 22, 56, 13, 8, '#5ac85a');
  eye(c, 20, 53, 2.6);
  mouth(c, 10, 22, 60, 1.5, '#2a6a2a', 1.8);
});

def('camel', '🐪', (c) => {
  legs(c, [40, 48, 72, 80], 60, 92, '#c8964a', 6);
  shape(c, 'M34 62C34 44 44 40 52 40C56 22 74 22 78 40C88 42 92 50 90 62Z', '#d8a45a');
  line(c, 'M90 54C96 58 96 66 92 70', '#a8743a', 3);
  tube(c, 'M38 50C28 46 26 36 24 26', '#d8a45a', 10);
  ellipse(c, 18, 24, 12, 8, '#d8a45a', { rot: 0.15 });
  ellipse(c, 26, 16, 3, 5, '#c8944a', { rot: 0.3 });
  eye(c, 18, 21, 2.4);
  dot(c, 8, 25, 1.4, '#6a4a2a');
  mouth(c, 8, 16, 29, 1.5, '#6a4a2a', 1.8);
});

def('scorpion', '🦂', (c) => {
  tube(c, 'M70 64C86 64 92 50 88 36C84 24 72 22 66 30', '#c8642a', 7);
  shape(c, 'M66 30C60 26 60 34 64 36L70 32Z', '#3a2a2a');
  for (const x of [44, 52, 60]) {
    line(c, `M${x} 66L${x - 6} 80`, '#8a3a14', 3);
    line(c, `M${x} 66L${x + 4} 80`, '#8a3a14', 3);
  }
  ellipse(c, 52, 62, 20, 9, '#d8743a');
  tube(c, 'M36 60C28 56 22 52 18 46', '#c8642a', 5);
  shape(c, 'M18 46C8 46 4 38 10 34C8 40 14 42 18 40C20 34 14 30 12 32C16 26 24 30 22 40Z', '#d8743a', { lw: 2.5 });
  tube(c, 'M36 66C28 70 22 72 18 78', '#c8642a', 5);
  shape(c, 'M18 78C8 80 4 74 8 68C8 74 14 74 18 72C18 66 12 64 10 66C14 60 22 64 20 74Z', '#d8743a', { lw: 2.5 });
  eye(c, 34, 58, 2.2);
});

def('monkey', '🐒', (c) => {
  tube(c, 'M70 74C90 76 94 60 88 50C84 44 78 48 82 54', '#8a5a32', 5);
  legs(c, [52, 64], 70, 88, '#7a4a2a', 8);
  ellipse(c, 58, 62, 16, 18, '#8a5a32');
  ellipse(c, 54, 66, 8, 11, '#f0c89a', { ol: false });
  tube(c, 'M48 56C40 64 38 72 40 80', '#7a4a2a', 7);
  circle(c, 46, 36, 16, '#8a5a32');
  circle(c, 60, 34, 7, '#8a5a32');
  circle(c, 60, 34, 4, '#f0c89a', { ol: false, flat: true });
  shape(c, 'M30 38C30 28 42 26 46 32C48 38 46 46 38 48C32 48 30 44 30 38Z', '#f2cda0', { ol: '#7a4a2a', lw: 2 });
  eye(c, 36, 35, 2.8);
  eye(c, 44, 35, 2.8);
  mouth(c, 34, 42, 43, 2, '#6a3a1a', 1.8);
});

def('parrot', '🦜', (c) => {
  shape(c, 'M58 70L64 96L54 94L50 74Z', '#3a6ae8');
  shape(c, 'M62 68L76 92L66 94L56 74Z', '#2aaa4a');
  rrect(c, 26, 76, 60, 7, 3, '#8a5a30');
  ellipse(c, 52, 54, 16, 24, '#e83a3a', { rot: 0.2 });
  shape(c, 'M58 42C72 46 74 64 64 76C60 64 56 54 58 42Z', '#3a8ae8', { lw: 2.5 });
  shape(c, 'M60 48C68 54 68 64 64 70C62 62 60 56 60 48Z', '#ffd23a', { ol: false });
  birdFeet(c, [48, 56], 72, 76, '#5a5a6a');
  circle(c, 44, 30, 13, '#e83a3a');
  shape(c, 'M34 30C36 26 42 26 42 32C42 36 38 38 34 36Z', '#ffffff', { ol: false });
  shape(c, 'M32 26C24 26 22 34 26 40C28 36 30 34 34 36Z', '#3a3a44', { ol: '#16161c', lw: 2 });
  eye(c, 39, 30, 2.6);
});

def('leopard', '🐆', (c) => {
  tube(c, 'M82 52C94 56 96 70 90 76', '#f0b440', 6);
  legs(c, [32, 42, 70, 80], 60, 86, '#e8ac3a', 6);
  ellipse(c, 56, 54, 28, 14, '#f4bc48');
  for (const [x, y] of [[44, 50], [54, 46], [64, 50], [74, 48], [50, 58], [62, 60], [72, 58], [38, 56]]) {
    circle(c, x, y, 3, null, { ol: '#5a3a1a', lw: 1.8 });
    dot(c, x, y, 1.4, '#c87a2a');
  }
  circle(c, 26, 44, 13, '#f4bc48');
  shape(c, 'M28 32L32 24L36 34Z', '#e8ac3a');
  ellipse(c, 16, 50, 7, 5, '#fff0d0', { ol: false });
  dot(c, 13, 47, 1.8, '#3a2a1a');
  eye(c, 22, 41, 2.6);
  for (const [x, y] of [[30, 38], [32, 46]]) dot(c, x, y, 1.6, '#5a3a1a');
});

def('penguin', '🐧', (c) => {
  pair2((s) => ellipse(c, 50 - s * 12, 90, 9, 4.5, '#ff9a2a', { lw: 2.5 }));
  ellipse(c, 50, 54, 28, 36, '#2a2e3a');
  ellipse(c, 50, 62, 19, 27, '#fafafa', { ol: false });
  pair2((s) => shape(c, `M${50 - s * 26} 44C${50 - s * 38} 56 ${50 - s * 38} 70 ${50 - s * 32} 76C${50 - s * 28} 66 ${50 - s * 26} 56 ${50 - s * 26} 44Z`, '#262a34'));
  pair2((s) => {
    dot(c, 50 - s * 9, 38, 5, '#ffffff');
    eye(c, 50 - s * 9, 38, 3.4);
  });
  shape(c, 'M44 44L56 44L50 52Z', '#ff9a2a', { ol: '#9a4a0a', lw: 2 });
  pair2((s) => blush(c, 50 - s * 17, 48, 4));
});

def('seal', '🦭', (c) => {
  shape(c, 'M84 70C92 64 98 66 96 74C92 76 88 76 84 74Z', '#7a8494');
  shape(c, 'M20 52C22 34 38 30 46 38C58 50 74 60 86 66C90 70 86 78 76 78H34C22 78 18 68 20 52Z', '#8a94a4');
  shape(c, 'M44 70C40 80 30 84 26 80C32 76 36 72 38 68Z', '#6a7484');
  ellipse(c, 50, 70, 16, 6, '#aab4c2', { ol: false });
  eye(c, 30, 44, 3.2);
  ellipse(c, 20, 52, 6, 4.5, '#b8c0cc', { ol: false });
  dot(c, 16, 50, 2, '#2a2a34');
  for (const y of [52, 55]) line(c, `M18 ${y}L8 ${y + (y - 53.5) * 2}`, 'rgba(40,40,50,0.6)', 1.4);
});

def('bat', '🦇', (c) => {
  shape(c, 'M44 46C34 30 16 26 2 34C10 38 10 46 6 52C14 50 18 56 18 62C24 56 32 58 36 62C38 56 42 52 46 54Z', '#4a3a62');
  shape(c, 'M56 46C66 30 84 26 98 34C90 38 90 46 94 52C86 50 82 56 82 62C76 56 68 58 64 62C62 56 58 52 54 54Z', '#4a3a62');
  ellipse(c, 50, 54, 11, 16, '#3a2e50');
  pair2((s) => shape(c, `M${50 - s * 9} 40L${50 - s * 12} 26L${50 - s * 3} 36Z`, '#3a2e50'));
  pair2((s) => {
    dot(c, 50 - s * 5, 44, 3, '#ffe060');
    dot(c, 50 - s * 5, 44, 1.4, '#2a1a1a');
  });
  shape(c, 'M46 52L48 56L50 52L52 56L54 52Z', '#ffffff', { ol: false });
});

def('snail', '🐌', (c) => {
  shape(c, 'M10 78C10 70 20 66 30 66H74C86 66 90 74 92 80H12C10 80 10 79 10 78Z', '#c8d0a0', { ol: '#6a7040' });
  line(c, 'M18 68L12 50M26 66L24 48', '#a8b080', 3);
  dot(c, 12, 49, 3.4, '#2a2a20');
  dot(c, 24, 47, 3.4, '#2a2a20');
  circle(c, 60, 50, 26, '#c8783a', { g: 'r' });
  line(c, 'M60 50C60 44 68 44 68 50C68 58 56 60 52 52C48 42 60 34 70 38C80 44 80 58 72 66', '#7a3e14', 3.5);
  shine(c, 50, 34, 8, 4, -0.5, 0.45);
});

def('goat', '🐐', (c) => {
  legs(c, [38, 46, 70, 78], 60, 88, '#e8e4dc', 5);
  for (const x of [38, 46, 70, 78]) rrect(c, x - 3.5, 85, 7, 5, 1.5, '#4a4a4a', { ol: false });
  ellipse(c, 58, 54, 26, 14, '#f4f2ec', { ol: '#7a786e' });
  shape(c, 'M84 46L92 40L88 50Z', '#f4f2ec', { ol: '#7a786e' });
  tube(c, 'M40 50C34 42 30 36 28 30', '#f4f2ec', 10);
  ellipse(c, 22, 32, 12, 9, '#f4f2ec', { ol: '#7a786e', rot: 0.3 });
  line(c, 'M28 24C34 10 46 10 46 22', '#9a8a6a', 4);
  ellipse(c, 34, 28, 7, 3.5, '#e8e4dc', { ol: '#7a786e', rot: 0.5 });
  shape(c, 'M16 38C16 46 20 50 22 50C22 46 22 42 20 38Z', '#d8d4c8', { ol: '#7a786e', lw: 2 });
  eye(c, 22, 29, 2.4);
  dot(c, 12, 34, 1.4, '#4a4a4a');
});

def('llama', '🦙', (c) => {
  legs(c, [40, 48, 70, 78], 62, 90, '#ece0c8', 6);
  ellipse(c, 60, 56, 26, 15, '#f6ecd6', { ol: '#8a7a5a' });
  for (const [x, y] of [[44, 46], [56, 44], [68, 46], [80, 50]]) circle(c, x, y, 5, '#fbf4e4', { ol: false });
  rrect(c, 30, 20, 16, 42, 8, '#f6ecd6', { ol: '#8a7a5a' });
  ellipse(c, 30, 20, 13, 9, '#f6ecd6', { ol: '#8a7a5a' });
  pair2((s) => ellipse(c, 34 - s * 5, 8, 3, 8, '#f6ecd6', { ol: '#8a7a5a', rot: s * 0.2 }));
  rrect(c, 28, 36, 20, 7, 2, '#e8503a', { ol: '#7a2010', lw: 2 });
  eye(c, 28, 18, 2.6);
  dot(c, 19, 22, 1.4, '#5a4a3a');
  mouth(c, 19, 25, 25, 1.5, '#5a4a3a', 1.6);
});

def('whale', '🐳', (c) => {
  line(c, 'M30 26C28 14 22 10 16 10M30 26C32 14 38 10 44 10M30 26V8', '#7ad0ff', 4);
  shape(c, 'M80 54C88 42 98 40 98 48C94 52 94 56 98 62C96 68 86 64 80 58Z', '#3a8ae8');
  shape(c, 'M8 56C8 36 28 28 48 30C68 32 82 44 84 56C82 72 60 80 40 78C20 76 8 70 8 56Z', '#4a9aef');
  shape(c, 'M10 62C22 70 50 74 78 64C72 74 56 78 40 78C24 76 14 70 10 62Z', '#d8eeff', { ol: false });
  for (const x of [26, 36, 46, 56]) line(c, `M${x} 68V74`, '#a8c8e8', 1.6);
  eye(c, 24, 50, 3.4);
  mouth(c, 12, 30, 60, 3, '#1a4a8a', 2);
  shine(c, 40, 38, 12, 4, -0.15, 0.45);
});

def('dog', '🐕', (c) => {
  tube(c, 'M78 48C86 40 88 32 84 26', '#d89a58', 6);
  legs(c, [36, 44, 68, 76], 58, 86, '#c88a4a', 7);
  ellipse(c, 56, 52, 26, 14, '#e0a868');
  ellipse(c, 60, 58, 16, 6, '#fff0dc', { ol: false });
  circle(c, 28, 38, 15, '#e0a868');
  ellipse(c, 14, 44, 9, 7, '#fff0dc');
  oval(c, 7, 42, 3.4, 2.8, '#1c1420');
  ellipse(c, 34, 36, 7, 13, '#8a5a2a', { rot: -0.3 });
  eye(c, 22, 34, 3);
  shape(c, 'M14 50C14 56 20 56 20 50Z', '#ff7a8a', { ol: '#a03a4a', lw: 1.5 });
  rrect(c, 34, 46, 8, 14, 3, '#e8403a', { ol: '#7a1010', lw: 2 });
});

def('cat', '🐈', (c) => {
  tube(c, 'M78 54C92 50 94 34 86 26', '#f0a040', 6);
  legs(c, [38, 46, 68, 76], 58, 86, '#e8983a', 6);
  ellipse(c, 58, 52, 24, 13, '#f4aa4a');
  for (const x of [52, 60, 68]) line(c, `M${x} 40L${x - 2} 48`, '#c8702a', 3);
  circle(c, 30, 40, 14, '#f4aa4a');
  shape(c, 'M20 32L18 16L30 28Z', '#f4aa4a');
  shape(c, 'M34 28L42 16L42 32Z', '#f4aa4a');
  ellipse(c, 22, 46, 7, 5, '#fff1dc', { ol: false });
  dot(c, 18, 43, 1.8, '#ff8aa0');
  eye(c, 25, 38, 2.8);
  eye(c, 33, 38, 2.8);
  line(c, 'M16 46L4 44M16 48L4 50', 'rgba(60,40,40,0.5)', 1.4);
});

def('rabbit', '🐇', (c) => {
  ellipse(c, 80, 64, 7, 7, '#ffffff', { ol: '#9a9aa4' });
  ellipse(c, 58, 64, 24, 20, '#e4e4ea', { ol: '#7a7a88' });
  ellipse(c, 70, 80, 14, 7, '#d8d8e0', { ol: '#7a7a88' });
  rrect(c, 34, 72, 8, 14, 4, '#d8d8e0', { ol: '#7a7a88' });
  circle(c, 34, 46, 15, '#e4e4ea', { ol: '#7a7a88' });
  ellipse(c, 42, 22, 6, 18, '#e4e4ea', { ol: '#7a7a88', rot: 0.3 });
  ellipse(c, 34, 22, 6, 18, '#e4e4ea', { ol: '#7a7a88', rot: -0.1 });
  ellipse(c, 34, 24, 3, 12, '#ffb4c4', { ol: false, rot: -0.1 });
  eye(c, 28, 44, 3);
  dot(c, 20, 50, 2.2, '#ff8aa0');
  blush(c, 30, 52, 4);
});

def('bird', '🐦', (c) => {
  shape(c, 'M66 56L94 46L88 60L70 66Z', '#2a6ad8');
  birdFeet(c, [44, 54], 72, 84, '#e8a020');
  ellipse(c, 50, 56, 26, 20, '#4a9aff');
  ellipse(c, 44, 64, 14, 10, '#e8f2ff', { ol: false });
  shape(c, 'M50 50C60 44 74 48 74 58C66 62 56 60 50 50Z', '#2a7ae8', { lw: 2.5 });
  circle(c, 30, 40, 14, '#4a9aff');
  shape(c, 'M18 38L6 42L18 46Z', '#ffb02a', { ol: '#9a5a0a', lw: 2 });
  eye(c, 26, 37, 3);
});

def('duck', '🦆', (c) => {
  shape(c, 'M76 52L92 44L86 60Z', '#5a5a64');
  ellipse(c, 56, 60, 30, 18, '#c8c8cc', { ol: '#5a5a64' });
  ellipse(c, 40, 62, 14, 13, '#9a5a3a', { ol: false });
  shape(c, 'M52 54C64 48 80 52 80 62C70 66 60 64 52 54Z', '#a8a8b0', { ol: '#5a5a64', lw: 2.5 });
  line(c, 'M28 46H40', '#ffffff', 3);
  circle(c, 28, 34, 13, '#2a8a4a');
  shape(c, 'M18 36C10 34 4 38 6 42C12 44 16 42 20 40Z', '#ffc02a', { ol: '#9a6a0a', lw: 2 });
  eye(c, 26, 31, 2.8);
  rrect(c, 20, 44, 18, 5, 2, '#ffffff', { ol: false });
});

def('elephant', '🐘', (c) => {
  legs(c, [40, 50, 70, 80], 62, 88, '#8a94a4', 11);
  ellipse(c, 62, 54, 28, 22, '#9aa4b4');
  line(c, 'M90 50C94 56 94 62 92 66', '#7a8494', 3);
  circle(c, 32, 44, 18, '#9aa4b4');
  tube(c, 'M18 50C12 60 12 72 18 80C20 82 22 80 22 78', '#9aa4b4', 9);
  shape(c, 'M36 32C52 24 60 40 56 56C52 64 42 62 38 54Z', '#a8b2c2');
  shape(c, 'M22 58C16 60 16 66 20 66C20 62 22 60 26 60Z', '#fffaf0', { ol: '#8a8070', lw: 2 });
  eye(c, 26, 40, 3);
});

def('rhino', '🦏', (c) => {
  legs(c, [36, 46, 70, 80], 62, 86, '#7a8090', 10);
  ellipse(c, 60, 54, 30, 18, '#8a909e');
  line(c, 'M90 52C94 56 94 60 92 64', '#6a707e', 3);
  shape(c, 'M38 42C30 36 14 40 10 50C8 58 14 64 24 64C32 64 40 60 42 54Z', '#8a909e');
  shape(c, 'M14 46L8 28L22 42Z', '#e8e0d0', { ol: '#7a705a', lw: 2.5 });
  shape(c, 'M26 42L26 32L32 40Z', '#e8e0d0', { ol: '#7a705a', lw: 2 });
  shape(c, 'M36 36L40 26L44 38Z', '#8a909e');
  eye(c, 28, 48, 2.8);
  for (const x of [56, 66]) line(c, `M${x} 40V68`, '#6a707e', 2);
});

def('hedgehog', '🦔', (c) => {
  const sp = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    const r = i % 2 ? 30 : 40;
    sp.push([54 + Math.cos(a) * r * 1.1, 66 + Math.sin(a) * r]);
  }
  poly(c, sp, '#7a5434');
  shape(c, 'M30 66C30 56 40 52 50 54C66 56 80 58 88 66C86 74 74 78 54 78H40C34 78 30 74 30 66Z', '#8a6040');
  shape(c, 'M34 52C22 54 12 60 10 68C16 74 30 76 40 72C44 64 42 56 34 52Z', '#f0d4a8');
  dot(c, 10, 67, 3, '#2a1a1a');
  eye(c, 26, 60, 2.8);
  blush(c, 30, 68, 4);
  legs(c, [40, 70], 76, 84, '#e0c098', 5);
});

def('rat', '🐀', (c) => {
  line(c, 'M76 66C88 70 96 64 94 56', '#d8a0a8', 3.5);
  legs(c, [40, 66], 66, 80, '#9a96a0', 5);
  ellipse(c, 56, 58, 22, 13, '#a8a4b0');
  shape(c, 'M38 52C28 50 16 54 8 60C16 66 28 66 38 64Z', '#a8a4b0');
  circle(c, 34, 46, 7, '#a8a4b0');
  circle(c, 34, 46, 4, '#ffb4c0', { ol: false, flat: true });
  dot(c, 8, 60, 2.2, '#ff8aa0');
  eye(c, 22, 55, 2.4);
  line(c, 'M12 60L2 56M12 62L2 64', 'rgba(60,50,60,0.5)', 1.2);
});

// Egg Heist's fox: you, standing up, with a big bushy tail
def('foxBody', FOX, (c) => {
  shape(c, 'M58 74C82 82 96 64 92 46C90 36 82 40 84 48C86 58 76 64 62 62Z', '#f08a3a', { ol: '#7a3a10' });
  shape(c, 'M84 44C92 40 96 46 92 50C90 48 86 48 84 44Z', '#fff6ea', { ol: '#7a3a10', lw: 2.5 });
  rrect(c, 38, 72, 10, 18, 4, '#3a2418');
  rrect(c, 54, 72, 10, 18, 4, '#3a2418');
  ellipse(c, 50, 62, 16, 18, '#f08a3a');
  ellipse(c, 48, 64, 9, 13, '#fff6ea', { ol: false });
  line(c, 'M36 56C32 62 32 68 34 72', '#7a3a10', 9);
  line(c, 'M36 56C32 62 32 68 34 72', '#e87a2a', 6);
  line(c, 'M62 56C68 60 70 66 68 70', '#7a3a10', 9);
  line(c, 'M62 56C68 60 70 66 68 70', '#e87a2a', 6);
  shape(c, 'M30 26L28 6L44 20Z', '#ef7a2a', { ol: '#7a3a10' });
  shape(c, 'M56 20L70 8L68 28Z', '#ef7a2a', { ol: '#7a3a10' });
  shape(c, 'M32 22L31 12L39 19Z', '#3a2418', { ol: false });
  shape(c, 'M60 19L67 13L66 23Z', '#3a2418', { ol: false });
  shape(c, 'M26 30C26 20 38 16 48 16C60 16 70 22 70 32C70 42 62 50 48 52C34 50 26 42 26 30Z', '#f08a3a', { ol: '#7a3a10', g: 'r' });
  shape(c, 'M26 34C32 40 40 42 46 42C40 48 34 50 30 48C26 44 25 40 26 34Z', '#fff6ea', { ol: false });
  shape(c, 'M48 42C56 42 64 40 70 34C70 42 64 48 56 50C52 50 50 46 48 42Z', '#fff6ea', { ol: false });
  eye(c, 38, 30, 3.6);
  eye(c, 56, 30, 3.6);
  oval(c, 46, 41, 3.6, 2.6, '#1c1420');
  mouth(c, 42, 50, 45, 2.5, '#5a2a10', 2);
  blush(c, 32, 38, 4);
  blush(c, 62, 38, 4);
});

// Egg Heist's sneaky raccoon, on all fours
def('raccoonBody', RACCOON, (c) => {
  shape(c, 'M78 52C90 50 98 58 96 68C94 74 88 72 88 66C88 60 84 58 78 60Z', '#8a8a94');
  clip(c, 'M78 52C90 50 98 58 96 68C94 74 88 72 88 66C88 60 84 58 78 60Z', () => {
    for (const x of [82, 88, 94]) line(c, `M${x} 46L${x + 4} 76`, '#2a2a32', 4);
  });
  legs(c, [36, 44, 64, 72], 60, 84, '#3a3a44', 6);
  ellipse(c, 56, 54, 24, 14, '#9a9aa4');
  circle(c, 28, 44, 15, '#9a9aa4');
  shape(c, 'M20 34L22 22L30 32Z', '#7a7a84');
  shape(c, 'M34 30L42 22L40 34Z', '#7a7a84');
  shape(c, 'M14 44C18 38 26 38 30 42C34 38 40 40 42 44C38 50 32 50 28 46C24 50 16 50 14 44Z', '#2a2a32', { ol: false });
  ellipse(c, 16, 50, 7, 5, '#f0f0f2', { ol: false });
  dot(c, 11, 49, 2, '#1c1420');
  dot(c, 22, 43, 2.4, '#ffffff');
  eye(c, 22, 43, 1.8);
  dot(c, 34, 43, 2.4, '#ffffff');
  eye(c, 34, 43, 1.8);
});
