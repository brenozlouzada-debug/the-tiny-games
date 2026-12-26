// art-rides.js — balls, sports gear and things that move people around (side-on ones face left).
import { def, sh, shape, circle, ellipse, rrect, poly, line, dot, oval, shine, star, eye, at, clip, clipCircle } from './artcore.js';

const pair = (fn) => {
  fn(1);
  fn(-1);
};
const wheel = (c, x, y, r, hub = '#c8ccd8') => {
  circle(c, x, y, r, '#2a2a32', { ol: '#0a0a10', lw: 2.5 });
  circle(c, x, y, r * 0.48, hub, { ol: '#0a0a10', lw: 2 });
};
const ball = (c, col, ol) => circle(c, 50, 50, 42, col, { ol, g: 'r', hi: 0.35 });

/* ---------- balls ---------- */

def('soccer', '⚽', (c) => {
  ball(c, '#fbfbfb', '#2a2a32');
  clipCircle(c, 50, 50, 42, () => {
    const pent = (x, y, r, rot = 0) => poly(c, [0, 1, 2, 3, 4].map((i) => [x + Math.cos(rot + (i * Math.PI * 2) / 5 - Math.PI / 2) * r, y + Math.sin(rot + (i * Math.PI * 2) / 5 - Math.PI / 2) * r]), '#2a2a32', { ol: false });
    pent(50, 48, 13);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      line(c, `M${50 + Math.cos(a) * 13} ${48 + Math.sin(a) * 13}L${50 + Math.cos(a) * 28} ${48 + Math.sin(a) * 28}`, '#2a2a32', 2.5);
      pent(50 + Math.cos(a) * 40, 48 + Math.sin(a) * 40, 13, Math.PI);
    }
  });
  shine(c, 34, 30, 8, 5, -0.6, 0.5);
});

def('baseball', '⚾', (c) => {
  ball(c, '#fbf8f0', '#8a8070');
  pair((s) => {
    line(c, `M${50 - s * 30} 18C${50 - s * 16} 36 ${50 - s * 16} 64 ${50 - s * 30} 82`, '#e8302a', 2.5);
    for (let k = 0; k < 6; k++) {
      const y = 26 + k * 10, x = 50 - s * (24 - Math.sin(((y - 18) / 64) * Math.PI) * 8);
      line(c, `M${x - 4} ${y - 2}L${x + 4} ${y + 2}`, '#e8302a', 1.8);
    }
  });
});

def('basketball', '🏀', (c) => {
  ball(c, '#f0802a', '#6a2a0a');
  clipCircle(c, 50, 50, 42, () => {
    line(c, 'M8 50H92M50 8V92', '#3a1a08', 3);
    line(c, 'M22 18C34 36 34 64 22 82M78 18C66 36 66 64 78 82', '#3a1a08', 3);
  });
  shine(c, 32, 30, 8, 5, -0.6, 0.4);
});

def('football', '🏈', (c) => at(c, 50, 50, 1, -0.6, () => {
  shape(c, 'M-46 0C-30 -26 30 -26 46 0C30 26 -30 26 -46 0Z', '#9a4a22', { ol: '#3a1408', hi: 0.3 });
  pair((s) => line(c, `M${s * 30} -14C${s * 34} -6 ${s * 34} 6 ${s * 30} 14`, '#ffffff', 3));
  line(c, 'M-14 0H14', '#ffffff', 3);
  for (let x = -10; x <= 10; x += 5) line(c, `M${x} -4V4`, '#ffffff', 2.5);
}));

def('rugby', '🏉', (c) => at(c, 50, 50, 1, -0.6, () => {
  shape(c, 'M-46 0C-30 -28 30 -28 46 0C30 28 -30 28 -46 0Z', '#fbf4e4', { ol: '#6a5a3a', hi: 0.1 });
  line(c, 'M-46 0C-30 -10 30 -10 46 0', '#c8a878', 2);
  line(c, 'M-14 -10H14', '#6a5a3a', 2.5);
  for (let x = -10; x <= 10; x += 5) line(c, `M${x} -14V-6`, '#6a5a3a', 2);
  shape(c, 'M-26 6H26L22 14H-22Z', '#e8302a', { ol: false });
}));

def('volleyball', '🏐', (c) => {
  ball(c, '#fbfbfb', '#5a6070');
  clipCircle(c, 50, 50, 42, () => {
    shape(c, 'M50 50C40 30 44 14 58 8C70 20 66 40 50 50Z', '#ffd23a', { ol: '#5a6070', lw: 2.5 });
    shape(c, 'M50 50C70 46 84 54 88 68C74 78 58 70 50 50Z', '#3a8ae8', { ol: '#5a6070', lw: 2.5 });
    line(c, 'M50 50C40 62 26 64 14 58M50 50C46 70 36 82 26 86', '#5a6070', 2.5);
  });
  shine(c, 30, 34, 7, 4, -0.6, 0.5);
});

def('tennis', '🎾', (c) => {
  ball(c, '#d8f03a', '#6a7a0a');
  pair((s) => line(c, `M${50 - s * 40} 30C${50 - s * 14} 36 ${50 - s * 14} 64 ${50 - s * 40} 70`, '#ffffff', 4));
  shine(c, 32, 30, 8, 5, -0.6, 0.5);
});

def('pool8', '🎱', (c) => {
  ball(c, '#2a2a34', '#0a0a10');
  circle(c, 46, 44, 17, '#fbfbfb', { ol: false });
  for (const y of [37, 51]) circle(c, 46, y, 5.5, null, { ol: '#1a1a22', lw: 3 });
  shine(c, 28, 30, 8, 5, -0.6, 0.35);
});

def('bowling', '🎳', (c) => {
  for (const [x, s] of [[34, 0.85], [66, 0.85], [50, 1]]) at(c, x, x === 50 ? 8 : 4, s, 0, () => {
    shape(c, 'M0 0C8 0 9 10 6 18C4 24 4 26 8 34C14 46 14 62 8 72C4 78 -4 78 -8 72C-14 62 -14 46 -8 34C-4 26 -4 24 -6 18C-9 10 -8 0 0 0Z', '#fbfbfb', { ol: '#6a6a74' });
    line(c, 'M-6 22H6M-6 27H6', '#e8302a', 3);
  });
  circle(c, 70, 74, 20, '#3a5ad8', { ol: '#0a1a6a', g: 'r', hi: 0.4 });
  for (const [x, y] of [[66, 66], [74, 66], [70, 74]]) dot(c, x, y, 2.4, '#0a1a4a');
});

def('golf', '⛳', (c) => {
  ellipse(c, 50, 84, 44, 12, '#5ac84a', { ol: '#1a6a1a' });
  ellipse(c, 50, 84, 8, 3, '#1a3a1a', { ol: false });
  line(c, 'M50 84V10', '#5a5a64', 3);
  shape(c, 'M50 10L84 22L50 34Z', '#e8302a', { ol: '#6a0a08', lw: 2.5 });
  circle(c, 74, 82, 5, '#fbfbfb', { ol: '#6a6a74', lw: 2 });
});

def('iceSkate', '⛸', (c) => {
  shape(c, 'M30 10H58V52C66 54 80 58 84 66C86 72 82 76 76 76H24C20 76 20 70 22 62C26 48 28 30 30 10Z', '#fbfbfb', { ol: '#5a6070', hi: 0.1 });
  for (let y = 20; y < 52; y += 8) line(c, `M40 ${y}L50 ${y + 4}M50 ${y}L40 ${y + 4}`, '#5a8ae8', 2);
  line(c, 'M28 86H88C92 86 92 80 88 80', '#9aa4b4', 4);
  line(c, 'M34 76V86M70 76V86', '#9aa4b4', 3);
});

def('pingPong', '🏓', (c) => {
  line(c, 'M54 58L80 86', '#3a1a08', 12);
  line(c, 'M54 58L80 86', '#c8844a', 8);
  circle(c, 40, 42, 30, '#e8302a', { ol: '#6a0a08', hi: 0.3 });
  circle(c, 82, 22, 9, '#fbfbfb', { ol: '#8a8a90', lw: 2 });
});

def('badminton', '🏸', (c) => {
  line(c, 'M50 54L86 92', '#2a2a32', 6);
  ellipse(c, 34, 32, 22, 28, '#fbfbfb', { ol: '#2a6ac8', lw: 4, rot: -0.75 });
  clip(c, 'M10 10H60V60H10Z', () => {
    for (let k = -3; k <= 3; k++) {
      at(c, 34, 32, 1, -0.75, () => {
        line(c, `M${k * 6} -28V28`, '#a8b8d0', 1);
        line(c, `M-22 ${k * 7}H22`, '#a8b8d0', 1);
      });
    }
  });
  at(c, 76, 22, 1, 0.8, () => {
    shape(c, 'M-10 -16H10L6 6H-6Z', '#fbfbfb', { ol: '#6a6a74', lw: 2 });
    circle(c, 0, 10, 6, '#e8302a', { lw: 2 });
  });
});

def('hockey', '🏒', (c) => {
  line(c, 'M70 6L40 78', '#3a1a08', 10);
  line(c, 'M70 6L40 78', '#d8a058', 6);
  shape(c, 'M36 72L44 80L28 90C20 94 14 90 16 84Z', '#2a2a32', { lw: 2.5 });
  ellipse(c, 74, 86, 14, 6, '#1a1a22', { ol: '#000000' });
});

def('bow', '🏹', (c) => {
  line(c, 'M20 12C54 18 82 46 88 80', '#3a1a08', 9);
  line(c, 'M20 12C54 18 82 46 88 80', '#c8844a', 5);
  line(c, 'M20 12L88 80', '#c8c8d0', 1.6);
  line(c, 'M14 86L80 20', '#5a5a64', 3);
  shape(c, 'M80 20L72 22L78 28Z', '#9aa4b4', { ol: '#2a3444', lw: 2 });
  shape(c, 'M14 86L10 78L18 82ZM14 86L22 90L18 82Z', '#e8302a', { lw: 1.6 });
});

def('boxingGlove', '🥊', (c) => {
  rrect(c, 30, 72, 34, 20, 4, '#fbfbfb', { ol: '#6a6a74' });
  shape(c, 'M30 74C18 70 12 56 14 40C16 18 34 8 54 10C76 12 88 28 86 48C84 64 76 74 64 74Z', '#e8302a', { ol: '#6a0a08', hi: 0.35, g: 'r' });
  shape(c, 'M14 46C10 36 18 28 28 32C34 36 32 46 26 50C22 52 16 50 14 46Z', '#e8302a', { ol: '#6a0a08', hi: 0.3 });
  shine(c, 52, 24, 12, 5, -0.2, 0.45);
});

def('frisbee', '🥏', (c) => {
  ellipse(c, 50, 54, 44, 22, '#3ab8e8', { ol: '#0a4a7a', hi: 0.35 });
  ellipse(c, 50, 50, 30, 13, '#5ad0ff', { ol: '#0a4a7a', lw: 2 });
  ellipse(c, 50, 50, 16, 6, null, { ol: '#2a8ac8', lw: 2 });
  shine(c, 34, 46, 8, 3, -0.2, 0.5);
});

def('skateboard', '🛹', (c) => {
  shape(c, 'M8 46C8 38 14 36 22 38H78C86 36 92 38 92 46C92 52 86 54 78 52H22C14 54 8 52 8 46Z', '#ff5a3a', { ol: '#6a1a08', hi: 0.3 });
  line(c, 'M24 44H76', '#ffd23a', 4);
  for (const x of [26, 74]) {
    rrect(c, x - 8, 54, 16, 6, 2, '#9aa4b4', { lw: 2 });
    wheel(c, x - 8, 66, 7, '#ffd23a');
    wheel(c, x + 8, 66, 7, '#ffd23a');
  }
});

/* ---------- on the road and rails ---------- */

def('car', '🚗', (c) => {
  shape(c, 'M28 44L36 26C38 22 42 20 46 20H70C74 20 78 22 80 26L86 44Z', '#e8302a', { ol: '#6a0a08' });
  shape(c, 'M36 42L42 28H56V42Z', '#a8dcff', { ol: '#6a0a08', lw: 2 });
  shape(c, 'M60 42V28H70C72 28 74 30 75 32L79 42Z', '#a8dcff', { ol: '#6a0a08', lw: 2 });
  shape(c, 'M6 58C6 48 12 42 22 42H84C92 42 96 48 96 56V70C96 74 92 76 88 76H10C6 76 6 72 6 68Z', '#e8302a', { ol: '#6a0a08', hi: 0.35 });
  rrect(c, 4, 52, 10, 8, 3, '#fff4b0', { ol: '#6a0a08', lw: 2 });
  rrect(c, 88, 52, 8, 6, 2, '#ffd0a0', { ol: '#6a0a08', lw: 2 });
  line(c, 'M50 46V70', '#a8180a', 2);
  wheel(c, 26, 76, 11);
  wheel(c, 76, 76, 11);
});

def('raceCar', '🏎', (c) => {
  rrect(c, 80, 26, 16, 10, 2, '#2a2a32');
  line(c, 'M86 36V48', '#2a2a32', 4);
  shape(c, 'M4 62C4 56 10 54 18 52L40 46C44 36 56 34 64 40L90 46C94 48 96 52 96 58V66H4Z', '#3a8ae8', { ol: '#0a2a6a', hi: 0.35 });
  shape(c, 'M46 46C48 38 58 38 62 44Z', '#1a1a22', { lw: 2 });
  circle(c, 54, 42, 6, '#ffd23a', { ol: '#6a4a0a', lw: 2 });
  line(c, 'M20 58H90', '#fbfbfb', 3);
  shape(c, 'M66 54H76V62H66Z', '#fbfbfb', { ol: false });
  wheel(c, 22, 68, 13);
  wheel(c, 80, 68, 13);
});

def('bus', '🚌', (c) => {
  rrect(c, 4, 20, 92, 56, 10, '#ffcc2a', { ol: '#8a5a0a', hi: 0.3 });
  for (let x = 24; x < 88; x += 16) rrect(c, x, 28, 12, 18, 2, '#a8dcff', { ol: '#8a5a0a', lw: 2 });
  rrect(c, 8, 28, 12, 34, 2, '#a8dcff', { ol: '#8a5a0a', lw: 2 });
  line(c, 'M4 56H96', '#8a5a0a', 2.5);
  rrect(c, 4, 64, 6, 6, 2, '#fff4b0', { ol: '#8a5a0a', lw: 1.6 });
  wheel(c, 26, 76, 10);
  wheel(c, 76, 76, 10);
});

def('ambulance', '🚑', (c) => {
  rrect(c, 34, 18, 62, 58, 6, '#fbfbfb', { ol: '#5a6070', hi: 0.05 });
  shape(c, 'M6 56C6 48 10 44 14 40L24 32C28 28 30 28 36 28V76H8C6 76 6 72 6 68Z', '#fbfbfb', { ol: '#5a6070' });
  shape(c, 'M12 46L24 36H32V46Z', '#a8dcff', { ol: '#5a6070', lw: 2 });
  rrect(c, 6, 56, 90, 6, 0, '#e8302a', { ol: false });
  rrect(c, 58, 30, 8, 22, 1, '#e8302a', { ol: false });
  rrect(c, 51, 37, 22, 8, 1, '#e8302a', { ol: false });
  rrect(c, 44, 10, 12, 8, 3, '#3a8ae8', { lw: 2 });
  wheel(c, 24, 76, 10);
  wheel(c, 78, 76, 10);
});

def('tractor', '🚜', (c) => {
  rrect(c, 10, 46, 52, 22, 4, '#3ab84a', { ol: '#0a4a1a', hi: 0.3 });
  shape(c, 'M50 20H82V62H50Z', '#3ab84a', { ol: '#0a4a1a', hi: 0.3 });
  rrect(c, 56, 26, 20, 18, 2, '#a8dcff', { ol: '#0a4a1a', lw: 2 });
  rrect(c, 22, 30, 6, 16, 2, '#3a3a44');
  wheel(c, 26, 74, 13, '#ffd23a');
  wheel(c, 70, 66, 24, '#ffd23a');
});

def('train', '🚂', (c) => {
  for (const [x, y, r] of [[22, 16, 7], [30, 8, 6], [40, 4, 5]]) circle(c, x, y, r, '#d8dce4', { ol: '#7a7e8a', lw: 2 });
  rrect(c, 16, 22, 12, 18, 2, '#3a3a44');
  rrect(c, 8, 38, 60, 30, 6, '#e8302a', { ol: '#6a0a08', hi: 0.3 });
  rrect(c, 62, 22, 32, 46, 4, '#e8302a', { ol: '#6a0a08', hi: 0.3 });
  rrect(c, 70, 30, 16, 14, 2, '#a8dcff', { ol: '#6a0a08', lw: 2 });
  shape(c, 'M8 68L2 82H18Z', '#3a3a44', { lw: 2 });
  circle(c, 10, 46, 4, '#fff4b0', { lw: 2 });
  rrect(c, 6, 68, 90, 8, 2, '#3a3a44');
  wheel(c, 26, 80, 9, '#ffd23a');
  wheel(c, 48, 80, 9, '#ffd23a');
  wheel(c, 78, 78, 13, '#ffd23a');
});

def('bicycle', '🚲', (c) => {
  circle(c, 22, 66, 18, null, { ol: '#2a2a32', lw: 5 });
  circle(c, 78, 66, 18, null, { ol: '#2a2a32', lw: 5 });
  line(c, 'M22 66L40 40H70L50 66ZM50 66L40 40M70 40L78 66M38 34H46M70 40L66 28H58', '#e8302a', 4);
  dot(c, 50, 66, 4, '#5a5a64');
  shape(c, 'M34 34C34 30 46 30 46 34Z', '#2a2a32', { lw: 2 });
});

def('scooter', '🛴', (c) => {
  line(c, 'M24 20L18 76', '#3a8ae8', 6);
  line(c, 'M14 20H32', '#2a2a32', 5);
  rrect(c, 18, 70, 66, 8, 4, '#3a8ae8', { ol: '#0a2a6a' });
  wheel(c, 18, 82, 9);
  wheel(c, 80, 82, 9);
});

def('motorScooter', '🛵', (c) => {
  shape(c, 'M56 38H82C90 38 94 48 92 58L88 70H54Z', '#5ad8a8', { ol: '#0a5a3a', hi: 0.3 });
  rrect(c, 54, 32, 32, 8, 4, '#3a3a44');
  shape(c, 'M20 22L30 66H52L56 70H24L12 26Z', '#5ad8a8', { ol: '#0a5a3a', hi: 0.3 });
  line(c, 'M10 22H26', '#2a2a32', 5);
  circle(c, 14, 34, 4, '#fff4b0', { lw: 2 });
  wheel(c, 24, 76, 11);
  wheel(c, 78, 76, 11);
});

/* ---------- water, air and space ---------- */

def('sailboat', '⛵', (c) => {
  line(c, 'M50 8V72', '#5a3a1a', 3.5);
  shape(c, 'M54 12C72 26 82 46 84 64H54Z', '#fbfbfb', { ol: '#6a6a74', hi: 0.05 });
  shape(c, 'M46 22C34 34 24 50 20 64H46Z', '#ffd23a', { ol: '#8a5a0a' });
  shape(c, 'M8 70H92L80 88H20Z', '#c8642a', { ol: '#4a1a08', hi: 0.3 });
  shape(c, 'M2 88C14 82 24 94 36 88C48 82 58 94 70 88C82 82 90 92 98 88V96H2Z', '#3a8ae8', { ol: false });
});

def('speedboat', '🚤', (c) => {
  shape(c, 'M4 56H86C92 56 96 52 96 48L84 70H18Z', '#fbfbfb', { ol: '#5a6070', hi: 0.05 });
  line(c, 'M10 62H90', '#e8302a', 4);
  shape(c, 'M36 56L46 40H66L72 56Z', '#a8dcff', { ol: '#5a6070', lw: 2 });
  shape(c, 'M2 76C14 70 24 82 36 76C48 70 58 82 70 76C82 70 90 80 98 76V86H2Z', '#3a8ae8', { ol: false });
  shape(c, 'M84 70C90 66 96 70 98 66L96 76Z', '#d8f0ff', { ol: false });
});

def('canoe', '🛶', (c) => {
  shape(c, 'M4 46C20 62 80 62 96 46C90 66 74 74 50 74C26 74 10 66 4 46Z', '#c8642a', { ol: '#4a1a08', hi: 0.3 });
  line(c, 'M8 50C24 60 76 60 92 50', '#ffd23a', 3);
  line(c, 'M62 20L36 82', '#8a5a2a', 4);
  shape(c, 'M30 76L40 72L38 92L30 94Z', '#a8682a', { ol: '#4a1a08', lw: 2 });
  shape(c, 'M2 84C14 78 24 90 36 84C48 78 58 90 70 84C82 78 90 88 98 84V94H2Z', '#3a8ae8', { ol: false });
});

def('sled', '🛷', (c) => {
  line(c, 'M6 76H82C92 76 94 66 88 62', '#c8202a', 5);
  for (const x of [24, 60]) line(c, `M${x} 60V76`, '#5a3a1a', 4);
  rrect(c, 10, 48, 76, 14, 4, '#c8844a', { ol: '#4a2a0a', hi: 0.3 });
  for (const x of [28, 48, 68]) line(c, `M${x} 50V60`, '#a8682a', 2);
  line(c, 'M86 50C94 40 90 30 82 32', '#5a3a1a', 3);
});

def('airplane', '✈', (c) => at(c, 50, 50, 1, -0.6, () => {
  shape(c, 'M-44 0C-44 -6 -36 -8 -30 -8H34C42 -8 48 -4 48 0C48 4 42 8 34 8H-30C-36 8 -44 6 -44 0Z', '#fbfbfb', { ol: '#4a5a7a', hi: 0.05 });
  shape(c, 'M4 -6L-14 -44H-4L22 -6ZM4 6L-14 44H-4L22 6Z', '#5a8ae8', { ol: '#1a3a7a', lw: 2.5 });
  shape(c, 'M-36 -4L-44 -22H-36L-26 -4ZM-36 4L-44 22H-36L-26 4Z', '#5a8ae8', { ol: '#1a3a7a', lw: 2.5 });
  for (let x = -20; x < 30; x += 8) dot(c, x, -2, 1.8, '#5a8ae8');
}));

def('helicopter', '🚁', (c) => {
  line(c, 'M6 14H94', '#3a3a44', 4);
  line(c, 'M50 14V26', '#3a3a44', 4);
  line(c, 'M60 50H92', '#6a0a08', 10);
  line(c, 'M60 50H92', '#e8302a', 6);
  shape(c, 'M88 38L96 34V58L88 56Z', '#e8302a', { ol: '#6a0a08', lw: 2 });
  ellipse(c, 44, 50, 30, 22, '#e8302a', { ol: '#6a0a08', hi: 0.35 });
  shape(c, 'M16 48C16 36 24 30 34 30V50Z', '#a8dcff', { ol: '#6a0a08', lw: 2 });
  line(c, 'M26 72V80M60 72V80M14 82H72', '#3a3a44', 4);
});

def('parachute', '🪂', (c) => {
  shape(c, 'M6 44C6 20 26 6 50 6C74 6 94 20 94 44C86 38 78 38 72 44C66 38 56 38 50 44C44 38 34 38 28 44C22 38 14 38 6 44Z', '#ff7a2a', { ol: '#6a2a08', hi: 0.3 });
  clip(c, 'M6 44C6 20 26 6 50 6C74 6 94 20 94 44Z', () => {
    for (const x of [28, 72]) ellipse(c, x, 26, 10, 30, '#ffd23a', { ol: false });
  });
  line(c, 'M6 44L44 78M28 44L46 78M72 44L54 78M94 44L56 78', '#5a5a64', 1.4);
  rrect(c, 42, 76, 16, 18, 5, '#3a8ae8', { ol: '#0a2a6a', lw: 2 });
});

def('rocket', '🚀', (c) => at(c, 50, 50, 1, Math.PI / 4, () => {
  shape(c, 'M-6 30C-10 40 -4 48 0 54C4 48 10 40 6 30Z', '#ffb82a', { ol: '#c8500a', lw: 2 });
  shape(c, 'M-12 14L-26 34L-12 30ZM12 14L26 34L12 30Z', '#e8302a', { ol: '#6a0a08', lw: 2.5 });
  shape(c, 'M0 -46C16 -34 18 -10 14 14L12 30H-12L-14 14C-18 -10 -16 -34 0 -46Z', '#f0f2f8', { ol: '#4a5070', hi: 0.1 });
  shape(c, 'M0 -46C8 -40 12 -32 13 -26H-13C-12 -32 -8 -40 0 -46Z', '#e8302a', { ol: '#6a0a08', lw: 2.5 });
  circle(c, 0, -6, 7, '#5ab8ff', { ol: '#4a5070', lw: 2.5, g: 'r', hi: 0.4 });
  line(c, 'M0 18V30', '#c8ccd8', 2);
}));

def('satellite', '🛰', (c) => at(c, 50, 50, 1, -0.5, () => {
  pair((s) => {
    line(c, `M${s * 12} 0H${s * 20}`, '#5a5a64', 3);
    rrect(c, s > 0 ? 20 : -46, -12, 26, 24, 2, '#3a5ad8', { ol: '#0a1a5a', lw: 2.5 });
    for (const k of [7, 15]) line(c, `M${s > 0 ? 20 + k * 0.85 + 0 : -46 + k * 0.85 + 6} -12V12`, '#8aa8ff', 1.4);
    line(c, `M${s > 0 ? 20 : -46} 0H${s > 0 ? 46 : -20}`, '#8aa8ff', 1.4);
  });
  rrect(c, -12, -16, 24, 32, 4, '#d8c070', { ol: '#6a5010', hi: 0.35 });
  line(c, 'M0 -16V-26', '#5a5a64', 2.5);
  ellipse(c, 0, -30, 10, 5, '#e8e8f0', { ol: '#5a5a64', lw: 2 });
}));

def('ufo', '🛸', (c) => {
  shape(c, 'M34 62L22 96H78L66 62Z', 'rgba(170,255,170,0.35)', { ol: false, flat: true });
  ellipse(c, 50, 38, 20, 18, '#a8e8ff', { ol: '#2a5a7a', g: 'r', hi: 0.5 });
  ellipse(c, 50, 54, 44, 14, '#a8b0c0', { ol: '#3a4050', hi: 0.4 });
  for (const x of [20, 36, 50, 64, 80]) circle(c, x, 56, 3.4, '#ffd23a', { ol: '#8a5a0a', lw: 1.4 });
  shine(c, 42, 30, 6, 4, -0.6, 0.6);
});
