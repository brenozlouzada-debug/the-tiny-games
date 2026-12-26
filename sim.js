// sim.js — shared pieces for the walk-around "simulator" games (Egg Heist, Boo Street, Fry Night):
// short big numbers (1.2K, 3.4M), a drag-anywhere joystick, keyboard walking, sliding along walls,
// a shop card with buy buttons that stays open while you shop, and how long you were away.

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];

// 950 → "950", 12345 → "12.3K", 4560000 → "4.56M"
export function short(n) {
  if (!Number.isFinite(n)) return '∞';
  const neg = n < 0;
  let v = Math.abs(n);
  let u = 0;
  while (v >= 1000 && u < UNITS.length - 1) {
    v /= 1000;
    u++;
  }
  let s;
  if (u === 0) s = String(Math.floor(v));
  else if (v >= 100) s = `${Math.floor(v)}${UNITS[u]}`;
  else if (v >= 10) s = `${Math.floor(v * 10) / 10}${UNITS[u]}`;
  else s = `${Math.floor(v * 100) / 100}${UNITS[u]}`;
  return (neg ? '-' : '') + s;
}

// a joystick that appears wherever you put your finger down
export class Stick {
  constructor(max = 56) {
    this.max = max;
    this.s = null;
  }

  down(p) {
    this.s = { x0: p.x, y0: p.y, x: p.x, y: p.y, far: 0 };
  }

  move(p) {
    const s = this.s;
    if (!s) return;
    s.x = p.x;
    s.y = p.y;
    s.far = Math.max(s.far, Math.hypot(p.x - s.x0, p.y - s.y0));
  }

  up() {
    this.s = null;
  }

  // which way and how hard (0.35 to 1), or null while the finger is still
  vec() {
    const s = this.s;
    if (!s) return null;
    const dx = s.x - s.x0;
    const dy = s.y - s.y0;
    const l = Math.hypot(dx, dy);
    if (l < 7) return null;
    return { x: dx / l, y: dy / l, mag: Math.min(1, 0.35 + (l / this.max) * 0.65) };
  }

  draw(g, tint = 'rgba(255,255,255,0.6)') {
    const s = this.s;
    if (!s || s.far < 7) return;
    const dx = s.x - s.x0;
    const dy = s.y - s.y0;
    const l = Math.hypot(dx, dy);
    const k = l > this.max ? this.max / l : 1;
    g.circle(s.x0, s.y0, this.max, 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.3)', 2);
    g.circle(s.x0 + dx * k, s.y0 + dy * k, 19, tint);
  }
}

// arrow keys or WASD as a direction, or null
export function keyVec(keys) {
  const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
  const l = Math.hypot(x, y);
  return l ? { x: x / l, y: y / l, mag: 1 } : null;
}

// move a round thing of radius r towards (nx, ny), sliding along any rectangles {x, y, w, h} in the way
export function slide(p, nx, ny, r, rects) {
  const hit = (x, y) => rects.some((b) => x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r);
  if (!hit(nx, p.y)) p.x = nx;
  if (!hit(p.x, ny)) p.y = ny;
}

// a shop card. sections: [{ title, note, items: [{ id, icon, name, desc, price, can, label, status, tag }] }]
// status is 'buy' (shows a buy button), or 'using' / 'owned' / 'max' / 'locked' (shows a tag instead).
// onBuy(id) runs when a buy button is pressed; call shopCard again from it to redraw the card in place.
export function shopCard(game, { kicker = '', title = '', text = '', sections, onBuy, onClose, done = 'Done' }) {
  const prev = game.env.overlay.open ? document.querySelector('#overlay .ov-card') : null;
  const keep = prev ? prev.scrollTop : 0;
  const tags = { using: 'Using', owned: 'Owned', max: 'MAX', locked: '🔒' };
  const html = sections.map((s) => {
    const head = `<div class="sim-sec"><span>${s.title}</span>${s.note ? `<small>${s.note}</small>` : ''}</div>`;
    const rows = s.items.map((it) => {
      const st = it.status || 'buy';
      const right = st === 'buy'
        ? `<button class="sim-btn${it.can ? ' can' : ''}" data-buy="${it.id}">${it.label || `🪙 ${short(it.price)}`}</button>`
        : `<span class="sim-tag">${it.tag || tags[st] || ''}</span>`;
      return `<div class="sim-row ${st}"><span class="sim-ico">${it.icon}</span><span class="sim-txt"><b>${it.name}</b>${it.desc ? `<small>${it.desc}</small>` : ''}</span>${right}</div>`;
    }).join('');
    return head + (rows || '<div class="sim-empty">Nothing here yet</div>');
  }).join('');
  const card = game.env.overlay.show({
    kicker,
    title,
    text,
    html: `<div class="sim-shop">${html}</div>`,
    buttons: [{ label: done, primary: true, action: onClose }],
  });
  if (keep) card.scrollTop = keep;
  for (const b of card.querySelectorAll('[data-buy]')) b.addEventListener('click', () => onBuy(b.dataset.buy));
  return card;
}

// "2 hours 5 minutes", "40 seconds"
export function ago(sec) {
  sec = Math.floor(sec);
  if (sec < 60) return `${sec} second${sec === 1 ? '' : 's'}`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h} hour${h === 1 ? '' : 's'}${mm ? ` ${mm} minute${mm === 1 ? '' : 's'}` : ''}`;
}
