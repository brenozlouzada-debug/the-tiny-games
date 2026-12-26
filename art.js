// art.js — swaps every emoji the games write for the arcade's own drawings (see artcore.js and the art-*.js sets).
// On a canvas: fillText, strokeText and measureText lay the drawings out inline, the size of the text around them.
// On the page: any emoji that appears in a message, card, button or score is replaced with an image of its drawing.
import { ICONS, MONO, EMO, drawIcon, iconURL } from './artcore.js';
import './art-ui.js';
import './art-animals.js';
import './art-bodies.js';
import './art-critters.js';
import './art-food.js';
import './art-things.js';
import './art-rides.js';
import './art-nature.js';
import './art-people.js';

export { drawIcon, iconURL, ICONS };

const QUICK = /[\u2190-\u2BFF\u2600-\u27BF\uE000-\uF8FF\u{1F000}-\u{1FAFF}]/u;
const keys = [...EMO.keys()].sort((a, b) => b.length - a.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SPLIT = new RegExp(keys.map(esc).join('|'), 'gu');
// any other emoji (so a missing drawing is easy to spot while testing)
const STRAY = /(?:[☀-➿⬅-⭕\u{1F000}-\u{1FAFF}])(?:‍[\u{1F000}-\u{1FAFF}☀-➿])*/gu;
const NOT_EMOJI = new Set([...'★☆✓✗✕✦✧♪♫✺❦♔♕♖♗♘♙♚♛♜♝♞♟']);
window.__unmapped = window.__unmapped || new Set();

const parts = new Map();
// 'Get 🪙 5' → [{ s: 'Get ' }, { i: 'coin' }, { s: ' 5' }], or null if there's nothing to swap
function split(str) {
  if (!QUICK.test(str)) return null;
  let res = parts.get(str);
  if (res !== undefined) return res;
  const s = str.replace(/️/g, '');
  res = [];
  let last = 0;
  SPLIT.lastIndex = 0;
  for (let m; (m = SPLIT.exec(s));) {
    if (m.index > last) res.push({ s: s.slice(last, m.index) });
    res.push({ i: EMO.get(m[0]) });
    last = m.index + m[0].length;
  }
  if (last < s.length) res.push({ s: s.slice(last) });
  if (!res.some((p) => p.i)) res = null;
  for (const m of s.matchAll(STRAY)) if (!EMO.has(m[0]) && !NOT_EMOJI.has(m[0])) window.__unmapped.add(m[0]);
  if (parts.size > 3000) parts.clear();
  parts.set(str, res);
  return res;
}

/* ---------- canvas ---------- */

const C2D = CanvasRenderingContext2D.prototype;
const oFill = C2D.fillText;
const oStroke = C2D.strokeText;
const oMeasure = C2D.measureText;
const ADV = 1.18; // how much room a drawing takes, in font sizes
const DRAW = 1.08; // how big it's drawn

const fontPx = (font) => {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? parseFloat(m[1]) : 10;
};

function lay(ctx, ps) {
  const size = fontPx(ctx.font);
  let w = 0;
  for (const p of ps) {
    if (p.i) w += size * ADV;
    else w += oMeasure.call(ctx, p.s).width;
  }
  return { w, size };
}

function run(ctx, ps, x, y, mw, fill) {
  const { w, size } = lay(ctx, ps);
  const align = ctx.textAlign;
  const base = ctx.textBaseline;
  let k = 1;
  if (mw !== undefined && mw > 0 && w > mw) k = mw / w;
  ctx.save();
  if (k !== 1) {
    ctx.translate(x, y);
    ctx.scale(k, 1);
    ctx.translate(-x, -y);
  }
  let sx = align === 'center' ? x - w / 2 : align === 'right' || align === 'end' ? x - w : x;
  const cy = base === 'middle' ? y : base === 'top' || base === 'hanging' ? y + size * 0.5 : base === 'bottom' || base === 'ideographic' ? y - size * 0.55 : y - size * 0.36;
  ctx.textAlign = 'left';
  const tint = typeof ctx.fillStyle === 'string' ? ctx.fillStyle : '#ffffff';
  for (const p of ps) {
    if (p.i) {
      if (fill && ICONS.has(p.i)) drawIcon(ctx, p.i, sx + (size * ADV) / 2, cy, size * DRAW, MONO.has(p.i) ? tint : undefined);
      sx += size * ADV;
    } else {
      (fill ? oFill : oStroke).call(ctx, p.s, sx, y);
      sx += oMeasure.call(ctx, p.s).width;
    }
  }
  ctx.restore();
}

// On a watch-sized screen (under 260px wide) a line of text that would run off the side of the canvas is squeezed
// to fit. The games are laid out for a phone, so a few of their longer lines are wider than a watch.
let small = innerWidth < 260;
addEventListener('resize', () => {
  small = innerWidth < 260;
});
const widths = new Map();
function fitWidth(ctx, str, ps, x, mw) {
  if (!small || !ctx.getTransform) return mw;
  const t = ctx.getTransform();
  if (t.a <= 0 || Math.abs(t.b) > 1e-3 || Math.abs(t.c) > 1e-3) return mw;
  const key = ctx.font + '|' + str;
  let w = widths.get(key);
  if (w === undefined) {
    w = ps ? lay(ctx, ps).w : oMeasure.call(ctx, str).width;
    if (widths.size > 2000) widths.clear();
    widths.set(key, w);
  }
  const edge = 3 * (window.devicePixelRatio || 1);
  const L = (edge - t.e) / t.a; // the canvas's left and right edges, in the drawing's own units
  const R = (ctx.canvas.width - edge - t.e) / t.a;
  const al = ctx.textAlign;
  const room = al === 'center' ? 2 * Math.min(x - L, R - x) : al === 'right' || al === 'end' ? x - L : R - x;
  if (room <= 4 || w <= room) return mw;
  return mw === undefined ? room : Math.min(mw, room);
}

C2D.fillText = function (str, x, y, mw) {
  const ps = split(String(str));
  mw = fitWidth(this, String(str), ps, x, mw);
  if (!ps) return mw === undefined ? oFill.call(this, str, x, y) : oFill.call(this, str, x, y, mw);
  run(this, ps, x, y, mw, true);
};
C2D.strokeText = function (str, x, y, mw) {
  const ps = split(String(str));
  mw = fitWidth(this, String(str), ps, x, mw);
  if (!ps) return mw === undefined ? oStroke.call(this, str, x, y) : oStroke.call(this, str, x, y, mw);
  run(this, ps, x, y, mw, false);
};
C2D.measureText = function (str) {
  const ps = split(String(str));
  if (!ps) return oMeasure.call(this, str);
  const { w, size } = lay(this, ps);
  const m = oMeasure.call(this, ps.map((p) => (p.i ? '' : p.s)).join('') || 'M');
  return {
    width: w,
    actualBoundingBoxLeft: m.actualBoundingBoxLeft,
    actualBoundingBoxRight: w,
    actualBoundingBoxAscent: Math.max(m.actualBoundingBoxAscent || 0, size * 0.85),
    actualBoundingBoxDescent: Math.max(m.actualBoundingBoxDescent || 0, size * 0.25),
    fontBoundingBoxAscent: m.fontBoundingBoxAscent,
    fontBoundingBoxDescent: m.fontBoundingBoxDescent,
  };
};

/* ---------- the page ---------- */

const css = document.createElement('style');
css.textContent = `
.tg-ic { display: inline-block; width: 1.2em; height: 1.2em; vertical-align: -0.24em; margin: 0 0.02em; object-fit: contain; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.tg-icm { display: inline-block; width: 1.05em; height: 1.05em; vertical-align: -0.16em; background: currentColor;
  -webkit-mask: var(--m) center / contain no-repeat; mask: var(--m) center / contain no-repeat; pointer-events: none; }
`;
document.head.appendChild(css);

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION', 'TITLE', 'INPUT', 'SELECT', 'NOSCRIPT']);

// inside an SVG picture (the menu's little card art) an <img> can't show, so a <text> becomes <image>s
const SVG = 'http://www.w3.org/2000/svg';
const mctx = document.createElement('canvas').getContext('2d');
function swapSvg(el, ps) {
  const cs = getComputedStyle(el);
  const fs = parseFloat(el.getAttribute('font-size')) || parseFloat(cs.fontSize) || 16;
  const x = parseFloat(el.getAttribute('x')) || 0;
  const y = parseFloat(el.getAttribute('y')) || 0;
  const anchor = el.getAttribute('text-anchor') || cs.textAnchor || 'start';
  mctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
  const ws = ps.map((p) => (p.i ? fs * ADV : oMeasure.call(mctx, p.s).width));
  const total = ws.reduce((a, b) => a + b, 0);
  let cx = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
  const g = document.createElementNS(SVG, 'g');
  for (const a of ['transform', 'opacity', 'class', 'style']) if (el.hasAttribute(a)) g.setAttribute(a, el.getAttribute(a));
  ps.forEach((p, k) => {
    if (p.i) {
      const s = fs * DRAW;
      const im = document.createElementNS(SVG, 'image');
      im.setAttribute('href', iconURL(p.i));
      im.setAttribute('x', cx + (ws[k] - s) / 2);
      im.setAttribute('y', y - fs * 0.36 - s / 2);
      im.setAttribute('width', s);
      im.setAttribute('height', s);
      g.appendChild(im);
    } else if (p.s.trim()) {
      const tx = document.createElementNS(SVG, 'text');
      for (const a of ['font-size', 'font-weight', 'font-family', 'fill', 'stroke']) if (el.hasAttribute(a)) tx.setAttribute(a, el.getAttribute(a));
      tx.setAttribute('x', cx);
      tx.setAttribute('y', y);
      tx.textContent = p.s;
      g.appendChild(tx);
    }
    cx += ws[k];
  });
  el.replaceWith(g);
}

function swapText(t) {
  const par = t.parentNode;
  if (!par || SKIP.has(par.nodeName)) return;
  const ps = split(t.nodeValue);
  if (!ps) return;
  if (par.namespaceURI === SVG) {
    if (par.nodeName === 'text' && par.childNodes.length === 1) swapSvg(par, ps);
    return;
  }
  const frag = document.createDocumentFragment();
  for (const p of ps) {
    if (!p.i) frag.appendChild(document.createTextNode(p.s));
    else if (MONO.has(p.i)) {
      const el = document.createElement('i');
      el.className = 'tg-icm';
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--m', `url(${iconURL(p.i)})`);
      frag.appendChild(el);
    } else {
      const el = document.createElement('img');
      el.className = 'tg-ic';
      el.alt = '';
      el.draggable = false;
      el.src = iconURL(p.i);
      frag.appendChild(el);
    }
  }
  par.replaceChild(frag, t);
}

function swapIn(node) {
  if (!node) return;
  if (node.nodeType === 3) {
    swapText(node);
    return;
  }
  if (node.nodeType !== 1 || SKIP.has(node.nodeName)) return;
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const found = [];
  for (let t; (t = walk.nextNode());) if (QUICK.test(t.nodeValue)) found.push(t);
  for (const t of found) swapText(t);
}

swapIn(document.body);
new MutationObserver((list) => {
  for (const m of list) {
    if (m.type === 'characterData') swapIn(m.target);
    else for (const n of m.addedNodes) swapIn(n);
  }
}).observe(document.body, { childList: true, characterData: true, subtree: true });
