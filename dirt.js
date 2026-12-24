// dirt.js — Dirt Rich
// A backyard dirt tycoon. Tap the pile to dig, roll 10 dirt into a ball, let it dry on the rack, then rub it
// shiny on the cushion and it sells. Balls come in rarities (luck helps), and the first of each rarity goes on
// your shelf for a permanent bonus. Spend cash on tools and a mole crew that works for you, even while you're away.
// Earn enough and you can move to a new yard: start over, but keep Golden Seeds that boost every sale.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const BALL_DIRT = 10;
const OFFLINE_CAP = 3 * 3600;   // seconds of away-time that still pay out
const YARD_GOAL = 1e6;          // earnings in this yard before you can move
const SEED_BONUS = 0.1;         // each Golden Seed: +10% on every sale

const TIERS = [
  { name: 'Mud Ball', mult: 1, odds: 1, color: '#7a4a24', hi: '#b98352', keep: 0 },
  { name: 'Sandy', mult: 2, odds: 5, color: '#cfa766', hi: '#f6e2b5', keep: 5 },
  { name: 'Clay', mult: 4, odds: 15, color: '#c25e35', hi: '#f2a07a', keep: 10 },
  { name: 'Mossy', mult: 9, odds: 50, color: '#4f9a3c', hi: '#b2e68c', keep: 20 },
  { name: 'Ruby', mult: 25, odds: 200, color: '#cf2752', hi: '#ff9ab5', keep: 40 },
  { name: 'Golden', mult: 80, odds: 1000, color: '#e2ac12', hi: '#fff3b0', keep: 75 },
  { name: 'Starlit', mult: 300, odds: 6000, color: '#4b3cc9', hi: '#cfc6ff', keep: 150 },
];

const dirtPerTap = (l) => Math.round(Math.pow(1.6, l));
const baseValue = (l) => 5 * Math.pow(1.35, l);
const slotsOf = (l) => 3 + l;
const dryTime = (l) => 8 * Math.pow(0.85, l);
const RUBS = [5, 4, 3, 2, 1];
const shinePerTap = (l) => 1 / RUBS[Math.min(l, RUBS.length - 1)];
const luckOf = (l) => 1 + 0.3 * l;
const digRate = (l) => 1.2 * l;     // auto digs a second
const rollRate = (l) => 0.35 * l;   // auto rolls a second
const polishRate = (l) => 0.3 * l;  // shine a second (1 = a finished ball)

const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];
const short = (n) => {
  if (n < 1000) return String(Math.floor(n));
  let i = 0;
  while (n >= 999.5 && i < SUFFIX.length - 1) {
    n /= 1000;
    i++;
  }
  return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + SUFFIX[i];
};
const money = (n) => `$${short(n)}`;
const duration = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min` : `${Math.floor(s)} s`);

const MOLE = '<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><ellipse cx="20" cy="25" rx="13" ry="12" fill="#7a6656"/><ellipse cx="20" cy="29" rx="8" ry="7" fill="#a8927e"/><path d="M7 17a13 9 0 0 1 26 0z" fill="#ffcf3f"/><rect x="5" y="15.5" width="30" height="3.4" rx="1.7" fill="#e8a91c"/><circle cx="20" cy="25" r="3.2" fill="#ff8fa8"/><path d="M14 21.5h3M23 21.5h3" stroke="#2a1d14" stroke-width="1.8" stroke-linecap="round"/></svg>';

// val(level) is the number shown in the shop, unit says what it measures
const UPGRADES = [
  { id: 'shovel', name: 'Bigger shovel', icon: '🪏', base: 15, grow: 1.6, max: 40, val: (l) => short(dirtPerTap(l)), unit: 'dirt a tap' },
  { id: 'soil', name: 'Richer topsoil', icon: '🌱', base: 40, grow: 1.7, max: 80, val: (l) => money(baseValue(l)), unit: 'base price' },
  { id: 'cloth', name: 'Softer cloth', icon: '🧽', base: 30, grow: 2.4, max: RUBS.length - 1, val: (l) => String(RUBS[l]), unit: 'rubs a ball' },
  { id: 'rack', name: 'Longer rack', icon: '🪵', base: 60, grow: 2.1, max: 9, val: (l) => String(slotsOf(l)), unit: 'drying spots' },
  { id: 'lamp', name: 'Sun lamp', icon: '☀️', base: 50, grow: 1.75, max: 14, val: (l) => `${dryTime(l).toFixed(1)} s`, unit: 'to dry' },
  { id: 'charm', name: 'Lucky charm', icon: '🍀', base: 200, grow: 2.2, max: 30, val: (l) => `${luckOf(l).toFixed(1)}×`, unit: 'luck' },
  { id: 'digger', name: 'Digger mole', icon: MOLE, mole: true, base: 100, grow: 1.85, max: 60, val: (l) => digRate(l).toFixed(1), unit: 'digs a second' },
  { id: 'roller', name: 'Roller mole', icon: MOLE, mole: true, base: 250, grow: 1.85, max: 60, val: (l) => rollRate(l).toFixed(2), unit: 'balls rolled a second' },
  { id: 'polisher', name: 'Polisher mole', icon: MOLE, mole: true, base: 400, grow: 1.85, max: 60, val: (l) => polishRate(l).toFixed(1), unit: 'balls polished a second' },
];
const costOf = (u, l) => u.base * Math.pow(u.grow, l);

// world layout
const PILE = { x: 95, y: 262 };
const TABLE = { x: 268, y: 238 };
const PAD = { x: 180, y: 562 };
const PAD_BALL = { x: 180, y: 530 };
const HIT = {
  pile: [18, 150, 172, 300],
  table: [196, 150, 350, 300],
  pad: [92, 478, 268, 616],
};
const slotPos = (i) => ({ x: 55 + (i % 6) * 50, y: 377 + Math.floor(i / 6) * 50 });
const inRect = (p, r) => p.x >= r[0] && p.x <= r[2] && p.y >= r[1] && p.y <= r[3];

const ICONS = {
  shelf: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 11.5h18M3 20h18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="7.5" cy="7.5" r="3" fill="currentColor"/><circle cx="15" cy="8" r="2.5" fill="currentColor"/><circle cx="11" cy="16" r="3" fill="currentColor"/><circle cx="17.5" cy="16.5" r="2.5" fill="currentColor"/></svg>',
  yard: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 21v-8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12 13c0-4 3-7 8-7 0 4-3 7-8 7zM12 15c0-3-2.5-5.5-7-5.5 0 3 2.5 5.5 7 5.5z" fill="currentColor"/><path d="M5 21h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
};

export default class DirtGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(600);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.t = 0;
    this.digAcc = 0;
    this.rollAcc = 0;
    this.sales = [];
    this.flyers = [];
    this.bump = { pile: 0, table: 0, pad: 0 };
    this.worm = null;
    this.wormIn = rand(15, 25);
    this.boost = 0;
    this.saveIn = 5;
    this.hudIn = 0;
    this.lastCoin = 0;
    this.lastHint = 0;
    this.digAnim = 0;
    this.S = this.load();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  /* ---------- save data ---------- */
  load() {
    const d = this.env.store.get('dirt.save', null);
    const lv = {};
    for (const u of UPGRADES) lv[u.id] = 0;
    const S = {
      v: 1, cash: 0, dirt: 0, lv, rack: [], pad: null,
      found: TIERS.map(() => false), kept: TIERS.map(() => false),
      seeds: 0, earned: 0, lifetime: 0, sold: 0, yards: 1, savedAt: 0,
    };
    this.isNew = !(d && d.v === 1);
    if (!this.isNew) {
      Object.assign(S, d);
      S.lv = Object.assign(lv, d.lv || {});
      S.found = TIERS.map((_, i) => !!(d.found && d.found[i]));
      S.kept = TIERS.map((_, i) => !!(d.kept && d.kept[i]));
    }
    S.rack = (S.rack || []).slice(0, slotsOf(S.lv.rack)).map((b, i) => ({ tier: b.tier, t: b.t, ...slotPos(i) }));
    if (S.pad) S.pad = { tier: S.pad.tier, shine: S.pad.shine, ...PAD_BALL };
    return S;
  }

  save() {
    const S = this.S;
    S.savedAt = Date.now();
    this.env.store.set('dirt.save', {
      ...S,
      rack: S.rack.map((b) => ({ tier: b.tier, t: b.t })),
      pad: S.pad ? { tier: S.pad.tier, shine: S.pad.shine } : null,
    });
    this.env.store.set('best.dirt', { lifetime: S.lifetime, found: S.found.filter(Boolean).length, total: TIERS.length });
  }

  /* ---------- lifecycle ---------- */
  start() {
    const { env } = this;
    env.hud.set([['cash', 'Cash', money(this.S.cash)], ['rate', 'Per sec', '$0'], ['dirt', 'Dirt', short(this.S.dirt)]]);
    this.buildControls();
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.resize();
    this.loop.start();
    if (this.isNew) this.showIntro();
    else {
      const away = this.applyAway((Date.now() - (this.S.savedAt || Date.now())) / 1000);
      if (away) this.showAway(away);
    }
    this.syncHud();
  }

  destroy() {
    this.save();
    this.loop.stop();
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.save();
    this.hiddenAt = Date.now();
  }

  resume() {
    this.loop.start();
    if (!this.hiddenAt) return;
    const away = this.applyAway((Date.now() - this.hiddenAt) / 1000);
    this.hiddenAt = 0;
    if (away && !this.env.overlay.open) this.showAway(away);
  }

  resize() {
    Object.assign(this.view, this.env.fit());
    const { w, h } = this.view;
    const s = Math.min(w / W, h / H);
    this.view.s = s;
    this.view.ox = (w - W * s) / 2;
    this.view.oy = (h - H * s) / 2;
    this.renderStatic();
  }

  /* ---------- numbers ---------- */
  luck() { return luckOf(this.S.lv.charm) * (this.boost > 0 ? 3 : 1); }

  bonus() {
    const kept = TIERS.reduce((a, t, i) => a + (this.S.kept[i] ? t.keep : 0), 0);
    return (1 + kept / 100) * (1 + this.S.seeds * SEED_BONUS);
  }

  valueOf(tier) { return baseValue(this.S.lv.soil) * TIERS[tier].mult * this.bonus(); }

  // chance of each tier: rarest is checked first, so each tier's chance excludes the rarer ones
  chances(luck = this.luck()) {
    const p = TIERS.map(() => 0);
    let rest = 1;
    for (let i = TIERS.length - 1; i > 0; i--) {
      const c = Math.min(1, luck / TIERS[i].odds);
      p[i] = rest * c;
      rest *= 1 - c;
    }
    p[0] = rest;
    return p;
  }

  rollTier() {
    const luck = this.luck();
    for (let i = TIERS.length - 1; i > 0; i--) if (Math.random() < luck / TIERS[i].odds) return i;
    return 0;
  }

  // Pay out time spent away (app closed or in the background), using the crew's steady-state rate.
  applyAway(sec) {
    const S = this.S;
    const lv = S.lv;
    sec = Math.min(sec, OFFLINE_CAP);
    if (!(sec >= 20)) return null;
    const dig = lv.digger ? digRate(lv.digger) * dirtPerTap(lv.shovel) : 0;
    let balls = 0;
    if (lv.roller && lv.polisher) {
      const supply = dig / BALL_DIRT + S.dirt / BALL_DIRT / sec;
      const flow = Math.min(supply, rollRate(lv.roller), slotsOf(lv.rack) / dryTime(lv.lamp), polishRate(lv.polisher));
      balls = Math.floor(flow * sec);
    }
    const p = this.chances(luckOf(lv.charm));
    const avg = p.reduce((a, c, i) => a + c * this.valueOf(i), 0);
    const cash = balls * avg;
    const dirtBefore = S.dirt;
    S.dirt = Math.max(0, S.dirt + dig * sec - balls * BALL_DIRT);
    S.cash += cash;
    S.earned += cash;
    S.lifetime += cash;
    S.sold += balls;
    this.syncHud();
    this.save();
    if (cash < 1 && S.dirt - dirtBefore < 1) return null;
    return { sec, cash, balls, dirt: Math.max(0, S.dirt - dirtBefore) };
  }

  /* ---------- overlays ---------- */
  showIntro() {
    this.env.overlay.show({
      kicker: 'Backyard tycoon',
      title: 'Dirt Rich',
      steps: [
        'Tap the <b>dirt pile</b> to dig. Every 10 dirt makes one ball.',
        'Tap the <b>table</b> to roll a ball. It dries on the rack by itself.',
        'Tap the ball on the <b>cushion</b> to polish it. Once it shines, it sells.',
        'Spend cash in the <b>Shop</b> on tools and a mole crew that keeps working while you\'re away.',
      ],
      buttons: [{ label: 'Start digging', primary: true }],
    });
  }

  showAway(a) {
    const stats = [['Away for', duration(a.sec)]];
    if (a.balls) stats.push(['Balls sold', short(a.balls)]);
    if (a.dirt >= 1) stats.push(['Dirt dug', short(a.dirt)]);
    this.env.overlay.show({
      kicker: 'Welcome back',
      title: a.cash >= 1 ? `+${money(a.cash)}` : 'Your crew kept digging',
      text: a.cash >= 1 ? 'Your mole crew kept the business running while you were away.' : 'Hire a roller and a polisher mole too, and they\'ll sell while you\'re away.',
      stats,
      buttons: [{ label: 'Collect', primary: true, action: () => { this.env.sfx.coin(true); this.env.haptic('success'); } }],
    });
  }

  showShop() {
    const rows = UPGRADES.map((u) => `
      <div class="shop-row" data-id="${u.id}">
        <span class="shop-ico">${u.icon}</span>
        <span class="shop-info"><span class="shop-name">${u.name} <small></small></span><span class="shop-eff"></span></span>
        <button class="shop-buy" data-buy="${u.id}"></button>
      </div>`).join('');
    const card = this.env.overlay.show({
      kicker: 'Shop',
      title: money(this.S.cash),
      html: `<div class="shop-list">${rows}</div>`,
      buttons: [{ label: 'Done', primary: true }],
    });
    card.classList.add('shop-card');
    for (const b of card.querySelectorAll('[data-buy]')) b.addEventListener('click', () => this.buy(b.dataset.buy));
    this.shopCard = card;
    this.updateShop();
  }

  updateShop() {
    const card = this.shopCard;
    if (!card || !card.isConnected) {
      this.shopCard = null;
      return;
    }
    card.querySelector('.ov-title').textContent = money(this.S.cash);
    for (const u of UPGRADES) {
      const row = card.querySelector(`[data-id="${u.id}"]`);
      const l = this.S.lv[u.id];
      const maxed = l >= u.max;
      const cost = costOf(u, l);
      row.querySelector('small').textContent = l ? `Lv ${l}` : '';
      row.querySelector('.shop-eff').textContent = maxed
        ? `${u.val(l)} ${u.unit} · maxed`
        : u.mole && !l ? `Hire: ${u.val(1)} ${u.unit}` : `${u.val(l)} → ${u.val(l + 1)} ${u.unit}`;
      const btn = row.querySelector('.shop-buy');
      btn.textContent = maxed ? 'Max' : u.mole && !l ? `Hire ${money(cost)}` : money(cost);
      btn.disabled = maxed || this.S.cash < cost;
    }
  }

  buy(id) {
    const u = UPGRADES.find((x) => x.id === id);
    const S = this.S;
    const l = S.lv[id];
    const cost = costOf(u, l);
    if (l >= u.max || S.cash < cost) return;
    S.cash -= cost;
    S.lv[id] = l + 1;
    this.env.sfx.buy();
    this.env.haptic('medium');
    if (l === 0 && u.mole) this.env.toast(`${u.name} hired!`);
    this.updateShop();
    this.syncHud();
    this.save();
  }

  showShelf() {
    const S = this.S;
    const p = this.chances();
    const rows = TIERS.map((t, i) => {
      const found = S.found[i];
      const odds = p[i] > 0 ? Math.max(1, Math.round(1 / p[i])) : 0;
      const status = i === 0 ? 'Every ball starts here' : S.kept[i] ? `On your shelf · +${t.keep}% sales` : found ? `Polish one to keep it · +${t.keep}%` : 'Not found yet';
      return `<div class="shelf-row${found ? '' : ' locked'}">
        <span class="shelf-ball" style="--b1:${found ? t.hi : '#4a4560'};--b2:${found ? t.color : '#2a2640'}"></span>
        <span class="shop-info"><span class="shop-name">${found ? t.name : '???'} <small>×${t.mult}</small></span><span class="shop-eff">${status}</span></span>
        <span class="shelf-odds">${i === 0 ? '' : `1 in ${odds < 1e6 ? odds.toLocaleString('en-US') : short(odds)}`}</span>
      </div>`;
    }).join('');
    const kept = TIERS.reduce((a, t, i) => a + (S.kept[i] ? t.keep : 0), 0);
    this.env.overlay.show({
      kicker: 'Your shelf',
      title: 'Ball collection',
      text: `The first ball of each kind gets kept instead of sold. Shelf bonus: <b>+${kept}%</b> on every sale.${S.seeds ? ` Golden Seeds: <b>+${Math.round(S.seeds * SEED_BONUS * 100)}%</b>.` : ''}`,
      html: `<div class="shop-list">${rows}</div>`,
      buttons: [{ label: 'Close', primary: true }],
    });
  }

  seedsFor(earned) { return Math.floor(2 * Math.sqrt(earned / YARD_GOAL)); }

  showYard() {
    const S = this.S;
    const ready = S.earned >= YARD_GOAL;
    const seeds = this.seedsFor(S.earned);
    this.env.overlay.show({
      kicker: `Yard ${S.yards}`,
      title: 'Move to a new yard',
      text: ready
        ? `Start over with fresh dirt and a bigger dream. You lose your cash, dirt, tools and crew, but keep your shelf and gain <b>${seeds} Golden Seed${seeds === 1 ? '' : 's'}</b>: +${seeds * 10}% on every sale, forever.`
        : `Earn ${money(YARD_GOAL)} in this yard to move. Moving resets your cash, tools and crew, but every Golden Seed you earn adds +10% to every sale, forever.`,
      stats: [
        ['Earned in this yard', money(S.earned)],
        ['Golden Seeds now', `${S.seeds} (+${Math.round(S.seeds * SEED_BONUS * 100)}%)`],
        ...(ready ? [['Seeds for moving', `+${seeds}`]] : []),
      ],
      buttons: ready
        ? [{ label: `Move and get ${seeds} seed${seeds === 1 ? '' : 's'}`, primary: true, action: () => this.newYard(seeds) }, { label: 'Not yet' }]
        : [{ label: 'Keep digging', primary: true }],
    });
  }

  newYard(seeds) {
    const S = this.S;
    S.seeds += seeds;
    S.yards++;
    S.cash = 0;
    S.dirt = 0;
    S.earned = 0;
    S.rack = [];
    S.pad = null;
    for (const u of UPGRADES) S.lv[u.id] = 0;
    this.digAcc = this.rollAcc = 0;
    this.env.sfx.win();
    this.env.haptic('success');
    this.env.toast(`Welcome to yard ${S.yards}!`);
    this.save();
    this.syncHud();
  }

  /* ---------- controls ---------- */
  buildControls() {
    const c = this.env.controls;
    c.hidden = false;
    c.innerHTML = `
      <div class="ink-bar">
        <button class="ctrl-btn" data-act="shelf" aria-label="Ball collection">${ICONS.shelf}</button>
        <button class="ctrl-btn" data-act="yard" aria-label="Move to a new yard">${ICONS.yard}</button>
        <button class="go-btn" data-act="shop">Shop</button>
      </div>`;
    this.btn = {};
    for (const b of c.querySelectorAll('[data-act]')) this.btn[b.dataset.act] = b;
    this.on(this.btn.shop, 'click', () => { this.env.sfx.ui(); this.showShop(); });
    this.on(this.btn.shelf, 'click', () => { this.env.sfx.ui(); this.showShelf(); });
    this.on(this.btn.yard, 'click', () => { this.env.sfx.ui(); this.showYard(); });
  }

  syncHud() {
    const { hud } = this.env;
    const S = this.S;
    hud.update('cash', money(S.cash));
    hud.update('dirt', short(S.dirt));
    const now = this.t;
    let sum = 0;
    for (const s of this.sales) if (now - s.t <= 10) sum += s.v;
    const rate = sum / 10;
    hud.update('rate', rate > 0 && rate < 10 ? `$${rate.toFixed(1)}` : money(rate));
    if (this.btn) {
      const deal = UPGRADES.some((u) => S.lv[u.id] < u.max && S.cash >= costOf(u, S.lv[u.id]));
      this.btn.shop.classList.toggle('deal', deal);
      this.btn.yard.classList.toggle('deal', S.earned >= YARD_GOAL);
    }
  }

  /* ---------- actions ---------- */
  toWorld(e) {
    const r = this.env.stage.getBoundingClientRect();
    const { s, ox, oy } = this.view;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.env.overlay.open) return;
    const p = this.toWorld(e);
    if (this.worm && Math.hypot(p.x - this.worm.x, p.y - this.worm.y) < 32) this.catchWorm();
    else if (inRect(p, HIT.pile)) this.tapPile(p);
    else if (inRect(p, HIT.table)) this.roll(false);
    else if (inRect(p, HIT.pad)) this.tapPad();
  }

  tapPile(p) {
    const n = dirtPerTap(this.S.lv.shovel);
    this.S.dirt += n;
    this.bump.pile = 1;
    this.env.sfx.scoop();
    this.env.haptic('tick');
    this.fx.burst(p.x, Math.min(p.y, 250), { count: 7, colors: ['#8a5a32', '#6b4321', '#a8743f'], speed: 150, angle: -Math.PI / 2, spread: 2.2, life: 0.5, size: 5, gravity: 520, shape: 'square' });
    this.fx.text(`+${short(n)}`, p.x, Math.min(p.y, 250) - 16, { color: '#ffe3b8', size: 16, life: 0.6 });
    this.syncHud();
  }

  roll(auto) {
    const S = this.S;
    if (S.dirt < BALL_DIRT || S.rack.length >= slotsOf(S.lv.rack)) {
      if (!auto && this.t - this.lastHint > 1.2) {
        this.lastHint = this.t;
        this.env.toast(S.dirt < BALL_DIRT ? `Need ${BALL_DIRT} dirt to roll a ball` : 'The drying rack is full');
        this.env.sfx.unlink();
        this.bump.table = -1;
      }
      return false;
    }
    S.dirt -= BALL_DIRT;
    const tier = this.rollTier();
    const isNew = !S.found[tier];
    S.found[tier] = true;
    S.rack.push({ tier, t: 0, x: TABLE.x, y: TABLE.y - 18 });
    this.bump.table = 1;
    if (!auto) {
      this.env.sfx.squish();
      this.env.haptic('light');
    }
    if (tier >= 3 || (isNew && tier > 0)) {
      this.env.sfx.rare(tier);
      this.env.haptic('success');
    }
    if (tier >= 2) {
      const t = TIERS[tier];
      this.fx.text(`${t.name}!`, TABLE.x, TABLE.y - 60, { color: t.hi, size: 18 + tier * 2, life: 1.1 });
      this.fx.burst(TABLE.x, TABLE.y - 20, { count: 14 + tier * 6, colors: [t.hi, t.color, '#ffffff'], speed: 200 + tier * 20, life: 0.8, size: 4, gravity: 120, shape: 'square' });
    }
    if (isNew && tier > 0) this.env.toast(`New find: ${TIERS[tier].name} ball!`);
    this.syncHud();
    return true;
  }

  tapPad() {
    const pad = this.S.pad;
    if (!pad) {
      if (this.t - this.lastHint > 1.2) {
        this.lastHint = this.t;
        this.env.toast(this.S.rack.length ? 'Wait for a ball to dry' : 'Roll a ball first');
      }
      return;
    }
    this.env.sfx.rub();
    this.env.haptic('tick');
    this.bump.pad = 1;
    const a = rand(0, TAU);
    this.fx.burst(PAD_BALL.x + Math.cos(a) * 26, PAD_BALL.y + Math.sin(a) * 26, { count: 5, colors: ['#ffffff', '#fff6c8'], speed: 90, life: 0.4, size: 3, gravity: 0, shape: 'square' });
    this.addShine(shinePerTap(this.S.lv.cloth));
  }

  addShine(amount) {
    const S = this.S;
    const pad = S.pad;
    pad.shine += amount;
    if (pad.shine < 1 - 1e-9) return;
    S.pad = null;
    const tier = pad.tier;
    const t = TIERS[tier];
    if (tier > 0 && !S.kept[tier]) {
      // the first of each kind goes on the shelf
      S.kept[tier] = true;
      S.found[tier] = true;
      this.env.sfx.win();
      this.env.haptic('success');
      this.env.toast(`${t.name} kept for your shelf: +${t.keep}% on all sales!`);
      this.fx.burst(PAD_BALL.x, PAD_BALL.y, { count: 40, colors: [t.hi, t.color, '#ffffff', '#ffd166'], speed: 260, life: 1, size: 5, gravity: 160, shape: 'square' });
      this.flyers.push({ x: PAD_BALL.x, y: PAD_BALL.y, tier, t: 0, kind: 'keep' });
      this.save();
      return;
    }
    const v = this.valueOf(tier);
    S.cash += v;
    S.earned += v;
    S.lifetime += v;
    S.sold++;
    this.sales.push({ t: this.t, v });
    this.flyers.push({ x: PAD_BALL.x, y: PAD_BALL.y, tier, t: 0, kind: 'sell' });
    this.fx.text(`+${money(v)}`, PAD_BALL.x, PAD_BALL.y - 46, { color: '#ffe08a', size: 20 + Math.min(tier, 4) * 2, life: 0.8 });
    if (this.t - this.lastCoin > 0.09) {
      this.lastCoin = this.t;
      this.env.sfx.coin(tier >= 3);
    }
    this.env.haptic('light');
    this.syncHud();
  }

  catchWorm() {
    const w = this.worm;
    this.worm = null;
    this.wormIn = rand(30, 55);
    this.boost = 30;
    this.env.sfx.rare(2);
    this.env.haptic('success');
    this.env.toast('Lucky worm! 3× luck for 30 s');
    this.fx.burst(w.x, w.y, { count: 26, colors: ['#9dff8a', '#ffffff', '#ffd166'], speed: 220, life: 0.8, size: 4, gravity: 0, shape: 'square' });
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const S = this.S;
    const lv = S.lv;

    // crew
    if (lv.digger) {
      this.digAcc += digRate(lv.digger) * dt;
      const n = Math.floor(this.digAcc);
      if (n > 0) {
        this.digAcc -= n;
        S.dirt += n * dirtPerTap(lv.shovel);
        this.digAnim = 1;
      }
    }
    if (lv.roller) {
      this.rollAcc = Math.min(this.rollAcc + rollRate(lv.roller) * dt, 3);
      while (this.rollAcc >= 1) {
        if (!this.roll(true)) {
          this.rollAcc = Math.min(this.rollAcc, 1);
          break;
        }
        this.rollAcc--;
      }
    }

    // drying, then onto the cushion in the order they were rolled
    const dtime = dryTime(lv.lamp);
    for (const b of S.rack) b.t = Math.min(1, b.t + dt / dtime);
    if (!S.pad) {
      const i = S.rack.findIndex((b) => b.t >= 1);
      if (i >= 0) {
        const [b] = S.rack.splice(i, 1);
        S.pad = { tier: b.tier, shine: 0, x: b.x, y: b.y };
      }
    }
    if (S.pad && lv.polisher) this.addShine(polishRate(lv.polisher) * dt);

    // balls glide to their spots
    const k = 1 - Math.exp(-dt * 10);
    S.rack.forEach((b, i) => {
      const p = slotPos(i);
      b.x += (p.x - b.x) * k;
      b.y += (p.y - b.y) * k;
    });
    if (S.pad) {
      S.pad.x += (PAD_BALL.x - S.pad.x) * k;
      S.pad.y += (PAD_BALL.y - S.pad.y) * k;
    }

    // lucky worm
    if (this.boost > 0) this.boost = Math.max(0, this.boost - dt);
    if (this.worm) {
      this.worm.life -= dt;
      if (this.worm.life <= 0) {
        this.worm = null;
        this.wormIn = rand(25, 45);
      }
    } else if (S.sold > 0 && this.boost <= 0) {
      this.wormIn -= dt;
      if (this.wormIn <= 0) this.worm = { x: PILE.x + rand(-45, 45), y: PILE.y - rand(20, 60), life: 6, born: this.t };
    }

    for (const f of this.flyers) f.t += dt;
    this.flyers = this.flyers.filter((f) => f.t < 0.7);
    if (this.sales.length && this.t - this.sales[0].t > 10) this.sales = this.sales.filter((s) => this.t - s.t <= 10);
    for (const key of ['pile', 'table', 'pad']) this.bump[key] *= Math.exp(-dt * 9);
    this.digAnim = Math.max(0, (this.digAnim || 0) - dt * 4);

    this.hudIn -= dt;
    if (this.hudIn <= 0) {
      this.hudIn = 0.25;
      this.syncHud();
      this.updateShop();
    }
    this.saveIn -= dt;
    if (this.saveIn <= 0) {
      this.saveIn = 5;
      this.save();
    }
    this.fx.update(dt);
    this.shake.update(dt);
    this.render();
  }

  /* ---------- drawing ---------- */
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const c = this.layer || (this.layer = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#3f7d3a';
    g.fillRect(0, 0, w, h);
    g.translate(ox, oy);
    g.scale(s, s);

    // sky, sun, clouds
    const sky = g.createLinearGradient(0, 0, 0, 130);
    sky.addColorStop(0, '#6cc3ff');
    sky.addColorStop(1, '#c9ecff');
    g.fillStyle = sky;
    g.fillRect(-ox / s - 2, -oy / s - 2, W + (2 * ox) / s + 4, 132 + oy / s);
    const sun = g.createRadialGradient(305, 40, 4, 305, 40, 46);
    sun.addColorStop(0, 'rgba(255,248,214,1)');
    sun.addColorStop(0.4, 'rgba(255,228,150,0.9)');
    sun.addColorStop(1, 'rgba(255,228,150,0)');
    g.fillStyle = sun;
    g.fillRect(255, -10, 100, 100);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y, k] of [[70, 44, 1], [180, 28, 0.7]]) {
      g.beginPath();
      g.ellipse(x, y, 34 * k, 11 * k, 0, 0, TAU);
      g.ellipse(x - 18 * k, y + 3 * k, 18 * k, 9 * k, 0, 0, TAU);
      g.ellipse(x + 14 * k, y - 6 * k, 20 * k, 12 * k, 0, 0, TAU);
      g.fill();
    }

    // grass with mowing stripes
    const ext = ox / s + 2;
    const grass = g.createLinearGradient(0, 120, 0, H);
    grass.addColorStop(0, '#6fbf4a');
    grass.addColorStop(1, '#3f8a36');
    g.fillStyle = grass;
    g.fillRect(-ext, 120, W + ext * 2, H - 120 + oy / s + 2);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -ext; x < W + ext; x += 48) g.fillRect(x, 120, 24, H);

    // picket fence
    g.fillStyle = '#f4ead8';
    for (let x = -ext + 4; x < W + ext; x += 18) {
      g.beginPath();
      g.moveTo(x, 132);
      g.lineTo(x, 104);
      g.lineTo(x + 6, 97);
      g.lineTo(x + 12, 104);
      g.lineTo(x + 12, 132);
      g.fill();
    }
    g.fillRect(-ext, 108, W + ext * 2, 5);
    g.fillRect(-ext, 122, W + ext * 2, 5);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(-ext, 132, W + ext * 2, 4);

    // table
    g.fillStyle = 'rgba(0,0,0,0.15)';
    g.beginPath();
    g.ellipse(TABLE.x, 292, 66, 8, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#8a5a34';
    g.fillRect(TABLE.x - 54, TABLE.y + 8, 9, 46);
    g.fillRect(TABLE.x + 45, TABLE.y + 8, 9, 46);
    const top = g.createLinearGradient(0, TABLE.y - 2, 0, TABLE.y + 14);
    top.addColorStop(0, '#c98d55');
    top.addColorStop(1, '#9a6337');
    g.fillStyle = top;
    g.beginPath();
    roundRectPath(g, TABLE.x - 64, TABLE.y - 2, 128, 16, 5);
    g.fill();

    // drying rack frame
    g.fillStyle = 'rgba(0,0,0,0.13)';
    g.beginPath();
    roundRectPath(g, 26, 340, 312, 124, 10);
    g.fill();
    g.fillStyle = '#7a4f2e';
    g.fillRect(24, 336, 8, 118);
    g.fillRect(328, 336, 8, 118);
    for (const y of [400, 450]) {
      const pl = g.createLinearGradient(0, y - 6, 0, y + 6);
      pl.addColorStop(0, '#c08453');
      pl.addColorStop(1, '#8c5a33');
      g.fillStyle = pl;
      g.beginPath();
      roundRectPath(g, 20, y - 5, 320, 11, 4);
      g.fill();
    }

    // cushion
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath();
    g.ellipse(PAD.x, PAD.y + 22, 80, 12, 0, 0, TAU);
    g.fill();
    const cu = g.createLinearGradient(0, PAD.y - 24, 0, PAD.y + 22);
    cu.addColorStop(0, '#b0436e');
    cu.addColorStop(1, '#6e1f44');
    g.fillStyle = cu;
    g.beginPath();
    roundRectPath(g, PAD.x - 74, PAD.y - 22, 148, 42, 20);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.ellipse(PAD.x, PAD.y - 12, 58, 7, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ffd166';
    for (const x of [PAD.x - 74, PAD.x + 74]) {
      g.beginPath();
      g.arc(x, PAD.y - 2, 5, 0, TAU);
      g.fill();
    }
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    const S = this.S;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.layer, 0, 0, w, h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);

    this.drawPile();
    this.drawTable();
    this.drawRack();
    this.drawPad();
    this.drawCrew();

    // worm
    if (this.worm) {
      const wm = this.worm;
      const up = clamp((this.t - wm.born) / 0.3, 0, 1) * clamp(wm.life / 0.3, 0, 1);
      const glow = ctx.createRadialGradient(wm.x, wm.y - 10, 2, wm.x, wm.y - 10, 34);
      glow.addColorStop(0, 'rgba(180,255,150,0.55)');
      glow.addColorStop(1, 'rgba(180,255,150,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(wm.x - 34, wm.y - 44, 68, 68);
      ctx.strokeStyle = '#ff9ec0';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const yy = wm.y - i * 3.2 * up;
        const xx = wm.x + Math.sin(this.t * 8 + i * 0.7) * 4 * (i / 8);
        if (i) ctx.lineTo(xx, yy);
        else ctx.moveTo(xx, yy);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
      const hx = wm.x + Math.sin(this.t * 8 + 5.6) * 4;
      const hy = wm.y - 25.6 * up;
      ctx.fillStyle = '#2a1520';
      ctx.beginPath();
      ctx.arc(hx - 2, hy - 1, 1.3, 0, TAU);
      ctx.arc(hx + 2, hy - 1, 1.3, 0, TAU);
      ctx.fill();
      ctx.font = `900 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Tap me!', wm.x, hy - 14);
    }

    // sold balls fly up toward the cash
    for (const f of this.flyers) {
      const k = f.t / 0.7;
      const x = lerp(f.x, f.kind === 'sell' ? 40 : 30, k * k);
      const y = lerp(f.y, f.kind === 'sell' ? -10 : 600, k * k);
      ctx.globalAlpha = 1 - k * 0.6;
      this.ball(x, y, 26 * (1 - k * 0.6), f.tier, 0, 1);
    }
    ctx.globalAlpha = 1;

    // first-steps pointer
    const target = this.hint();
    if (target) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 5);
      ctx.strokeStyle = `rgba(255,255,255,${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, target.r + pulse * 5, target.r * 0.8 + pulse * 4, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      this.tag(target.x, target.y - target.r * 0.8 - 18, target.label, '#ffffff', '#1c3a17');
    }

    // luck boost timer
    if (this.boost > 0) this.tag(84, 84, `🍀 3× luck · ${Math.ceil(this.boost)}s`, '#d7ffb8', '#173b12');
    if (S.seeds > 0 || S.yards > 1) this.tag(276, 84, `Yard ${S.yards} · ${S.seeds} 🌰`, '#fff1c2', '#3b2a0c');

    this.fx.draw(ctx);
  }

  hint() {
    const S = this.S;
    if (S.sold > 0 || S.lifetime > 0) return null;
    if (S.pad) return { x: PAD_BALL.x, y: PAD_BALL.y, r: 44, label: 'Tap to polish' };
    if (S.rack.length) return null;
    if (S.dirt >= BALL_DIRT) return { x: TABLE.x, y: TABLE.y - 20, r: 56, label: 'Tap to roll' };
    return { x: PILE.x, y: PILE.y - 40, r: 64, label: 'Tap to dig' };
  }

  tag(x, y, text, fg, bg) {
    const { ctx } = this;
    ctx.font = `900 11px ${FONT}`;
    const tw = ctx.measureText(text).width + 16;
    ctx.fillStyle = bg;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    roundRectPath(ctx, x - tw / 2, y - 10, tw, 20, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  drawPile() {
    const { ctx } = this;
    const b = this.bump.pile;
    const sx = 1 + b * 0.06;
    const sy = 1 - b * 0.08;
    ctx.save();
    ctx.translate(PILE.x, PILE.y);
    ctx.scale(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 82, 12, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -100, 0, 6);
    g.addColorStop(0, '#9a6a3d');
    g.addColorStop(1, '#5a3517');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-80, 4);
    ctx.bezierCurveTo(-74, -40, -44, -92, -6, -96);
    ctx.bezierCurveTo(30, -100, 62, -52, 80, 4);
    ctx.closePath();
    ctx.fill();
    // clods and specks
    ctx.fillStyle = 'rgba(255,220,170,0.16)';
    for (const [x, y, r] of [[-30, -60, 6], [8, -78, 5], [26, -40, 7], [-48, -24, 5], [44, -16, 6], [-10, -30, 8]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(40,20,5,0.3)';
    for (const [x, y] of [[-20, -48], [16, -62], [36, -28], [-56, -10], [0, -14], [52, -4], [-34, -78]]) ctx.fillRect(x, y, 3, 3);
    // shovel stuck in the pile
    ctx.rotate(0.35);
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(24, -128, 6, 62);
    ctx.fillStyle = '#c9ced9';
    ctx.beginPath();
    roundRectPath(ctx, 17, -72, 20, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(21, -134, 14, 6);
    ctx.restore();
    this.tag(PILE.x, 292, 'DIG', '#ffe3b8', '#4a2a12');
  }

  drawTable() {
    const { ctx } = this;
    const S = this.S;
    const prog = clamp(S.dirt / BALL_DIRT, 0, 1);
    const full = S.rack.length >= slotsOf(S.lv.rack);
    const ready = prog >= 1 && !full;
    const b = this.bump.table;
    // lump of dirt being shaped
    const r = 6 + 14 * prog;
    const wob = b > 0 ? 1 + b * 0.2 : 1 + Math.sin(this.t * 40) * b * 0.1;
    ctx.fillStyle = '#6d4220';
    ctx.beginPath();
    ctx.ellipse(TABLE.x, TABLE.y - r + 1, r * wob, r / wob, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,0.2)';
    ctx.beginPath();
    ctx.arc(TABLE.x - r * 0.35, TABLE.y - r * 1.35, r * 0.3, 0, TAU);
    ctx.fill();
    if (ready) {
      ctx.strokeStyle = `rgba(255,224,138,${0.5 + 0.4 * Math.sin(this.t * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(TABLE.x, TABLE.y - r + 1, r + 7, 0, TAU);
      ctx.stroke();
    }
    // dirt meter
    const x0 = TABLE.x - 52;
    ctx.fillStyle = 'rgba(30,20,10,0.45)';
    ctx.beginPath();
    roundRectPath(ctx, x0, 176, 104, 12, 6);
    ctx.fill();
    ctx.fillStyle = ready ? '#ffe08a' : '#b98352';
    ctx.beginPath();
    roundRectPath(ctx, x0 + 2, 178, 100 * prog, 8, 4);
    ctx.fill();
    ctx.font = `900 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(full ? 'Rack full!' : ready ? `${short(Math.floor(S.dirt / BALL_DIRT))} ball${S.dirt >= 2 * BALL_DIRT ? 's' : ''} ready` : `${Math.floor(S.dirt)} / ${BALL_DIRT} dirt`, TABLE.x, 164);
    this.tag(TABLE.x, 292, 'ROLL', '#ffe3b8', '#4a2a12');
  }

  drawRack() {
    const { ctx } = this;
    const S = this.S;
    const slots = slotsOf(S.lv.rack);
    // empty spots
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 12; i++) {
      const p = slotPos(i);
      ctx.globalAlpha = i < slots ? 1 : 0.25;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 14, 13, 4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // sun lamp
    const lamp = S.lv.lamp;
    const glow = ctx.createRadialGradient(180, 340, 4, 180, 340, 150);
    glow.addColorStop(0, `rgba(255,220,120,${0.15 + lamp * 0.025})`);
    glow.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(30, 330, 300, 130);
    ctx.fillStyle = '#3b3f4c';
    ctx.beginPath();
    roundRectPath(ctx, 160, 322, 40, 14, 6);
    ctx.fill();
    ctx.fillStyle = lamp ? '#ffe08a' : '#cfc7a8';
    ctx.beginPath();
    ctx.ellipse(180, 337, 14, 4, 0, 0, TAU);
    ctx.fill();
    for (const b of S.rack) this.ball(b.x, b.y, 15, b.tier, 1 - b.t, 0, b.t);
    this.tag(180, 478, `DRY · ${dryTime(S.lv.lamp).toFixed(1)} s · ${S.rack.length}/${slots}`, '#ffe3b8', '#4a2a12');
  }

  drawPad() {
    const { ctx } = this;
    const pad = this.S.pad;
    if (pad) {
      const b = this.bump.pad;
      const r = 30 * (1 + b * 0.06);
      this.ball(pad.x, pad.y, r, pad.tier, 0, pad.shine);
      if (pad.shine > 0.3) {
        for (let i = 0; i < 3; i++) {
          const a = this.t * 2 + (i * TAU) / 3;
          ctx.globalAlpha = pad.shine * (0.5 + 0.5 * Math.sin(this.t * 7 + i));
          this.sparkle(pad.x + Math.cos(a) * 40, pad.y + Math.sin(a) * 24, 4 + pad.shine * 3);
        }
        ctx.globalAlpha = 1;
      }
      // shine meter and price
      ctx.fillStyle = 'rgba(30,10,20,0.5)';
      ctx.beginPath();
      roundRectPath(ctx, 120, 594, 120, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      roundRectPath(ctx, 122, 596, 116 * clamp(pad.shine, 0, 1), 6, 3);
      ctx.fill();
      const t = TIERS[pad.tier];
      const kept = pad.tier > 0 && !this.S.kept[pad.tier];
      this.tag(290, 520, kept ? 'Keep!' : money(this.valueOf(pad.tier)), kept ? '#2b1a00' : '#ffe08a', kept ? '#ffd166' : '#3b2a0c');
      if (pad.tier > 0) this.tag(70, 520, t.name, t.hi, '#1d1430');
    } else {
      ctx.font = `800 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(this.S.rack.length ? 'Drying…' : 'Waiting for a ball', PAD.x, PAD.y - 34);
    }
    this.tag(PAD.x, 624, 'POLISH & SELL', '#ffe3b8', '#4a2a12');
  }

  drawCrew() {
    const lv = this.S.lv;
    const bob = (sp) => Math.abs(Math.sin(this.t * sp));
    if (lv.digger) this.mole(168, 270, 'shovel', bob(9) * (0.4 + this.digAnim), lv.digger);
    if (lv.roller) this.mole(334, 266, 'hands', bob(6) * 0.6, lv.roller);
    if (lv.polisher) this.mole(272, 576, 'cloth', bob(10) * (this.S.pad ? 1 : 0.2), lv.polisher);
  }

  mole(x, y, tool, bob, level) {
    const { ctx } = this;
    const yb = y - bob * 4;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 15, 4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7a6656';
    ctx.beginPath();
    ctx.ellipse(x, yb, 14, 15, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#a8927e';
    ctx.beginPath();
    ctx.ellipse(x, yb + 5, 8.5, 8.5, 0, 0, TAU);
    ctx.fill();
    // hard hat
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.ellipse(x, yb - 10, 12, 8, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e8a91c';
    ctx.fillRect(x - 14, yb - 11, 28, 3.5);
    // face
    ctx.strokeStyle = '#2a1d14';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 6, yb - 3);
    ctx.lineTo(x - 3, yb - 3);
    ctx.moveTo(x + 3, yb - 3);
    ctx.lineTo(x + 6, yb - 3);
    ctx.stroke();
    ctx.fillStyle = '#ff8fa8';
    ctx.beginPath();
    ctx.arc(x, yb + 1, 3, 0, TAU);
    ctx.fill();
    // tool
    if (tool === 'shovel') {
      ctx.strokeStyle = '#8a5a34';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 12, yb + 2);
      ctx.lineTo(x - 26, yb + 10 + bob * 6);
      ctx.stroke();
      ctx.fillStyle = '#c9ced9';
      ctx.beginPath();
      ctx.arc(x - 28, yb + 12 + bob * 6, 5, 0, TAU);
      ctx.fill();
    } else if (tool === 'cloth') {
      ctx.fillStyle = '#5cc8ff';
      ctx.beginPath();
      roundRectPath(ctx, x - 30 + bob * 6, yb - 2, 13, 10, 3);
      ctx.fill();
    } else {
      ctx.fillStyle = '#a8927e';
      ctx.beginPath();
      ctx.arc(x - 13, yb + 3 - bob * 3, 4, 0, TAU);
      ctx.arc(x + 13, yb + 3 - bob * 2, 4, 0, TAU);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
    ctx.font = `900 9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(30,20,10,0.75)';
    ctx.beginPath();
    roundRectPath(ctx, x - 14, y + 17, 28, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe3b8';
    ctx.fillText(`Lv ${level}`, x, y + 23.5);
  }

  // a dirt ball: wet (0..1) darkens it, shine (0..1) adds gloss, dry (0..1) draws the drying ring
  ball(x, y, r, tier, wet, shine, dry = 1) {
    const { ctx } = this;
    const t = TIERS[tier];
    if (tier >= 5 && shine > 0) {
      const gl = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.8);
      gl.addColorStop(0, tier === 6 ? 'rgba(170,150,255,0.5)' : 'rgba(255,220,100,0.5)');
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
    }
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, t.hi);
    g.addColorStop(1, t.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // texture
    ctx.fillStyle = 'rgba(40,20,5,0.22)';
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + tier;
      ctx.fillRect(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.1, r * 0.1);
    }
    if (tier === 6) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + this.t * 0.5;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.t * 3 + i);
        ctx.fillRect(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.45, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
    }
    if (wet > 0) {
      ctx.fillStyle = `rgba(35,18,6,${0.55 * wet})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(255,255,255,${0.12 + shine * 0.7})`;
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.32, r * 0.18, -0.6, 0, TAU);
    ctx.fill();
    if (dry < 1) {
      ctx.strokeStyle = 'rgba(255,224,138,0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, -Math.PI / 2, -Math.PI / 2 + dry * TAU);
      ctx.stroke();
    }
  }

  sparkle(x, y, r) {
    const { ctx } = this;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }
}

export { TIERS, UPGRADES, costOf, dirtPerTap, baseValue, dryTime, slotsOf, shinePerTap, rollRate, polishRate, digRate };
