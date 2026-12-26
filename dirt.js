// dirt.js — Dirt Rich
// A backyard dirt tycoon. Tap the pile to dig, roll 10 dirt into a ball, let it dry on the rack, then rub it
// shiny on the cushion and it sells. Every ball rolls one of 157 dirt types, and sometimes an effect on top
// (Shiny, Frozen, Blazing...). Rarer ones sell for more, and every new find adds a lasting bonus to sales and
// luck. Spend cash on tools and a mole crew that works for you, even while you're away. Earn enough and you
// can move to a new yard: start over, but keep Golden Seeds that boost every sale.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const BALL_DIRT = 10;
const OFFLINE_CAP = 3 * 3600;   // seconds of away-time that still pay out
const YARD_GOAL = 1e6;          // earnings in this yard before you can move
const SEED_BONUS = 0.1;         // each Golden Seed: +10% on every sale
const SEED_LUCK = 0.05;         // ...and +5% luck
const FIND_LUCK = 0.01;         // each dirt type found: +1% luck, for good
const EFFECT_LUCK = 0.02;       // each effect found: +2% luck, for good
const LUCKY_EVERY = 10;         // every 10th ball is a lucky roll...
const LUCKY_MULT = 3;           // ...with 3× luck
const WORM_LUCK = 4;            // the lucky worm: 4× luck for 30 s
const TYPE_REACH = 10;          // with luck ×1, every type up to 1 in 10 is equally likely
const NO_EFFECT = 0.65;         // how much "no effect" weighs against the effects (about 1 ball in 3 gets one at the start)

// Rarity groups: how many types, their odds (1 in lo up to 1 in hi, before luck), and the sales bonus each find adds.
const GROUPS = [
  { name: 'Common', color: '#d8c6a8', n: 20, lo: 2, hi: 9.5, keep: 1 },
  { name: 'Uncommon', color: '#8be27e', n: 23, lo: 10, hi: 95, keep: 2 },
  { name: 'Rare', color: '#66c0ff', n: 23, lo: 100, hi: 950, keep: 4 },
  { name: 'Epic', color: '#cf94ff', n: 23, lo: 1000, hi: 9500, keep: 8 },
  { name: 'Legendary', color: '#ffc844', n: 23, lo: 1e4, hi: 9.5e4, keep: 15 },
  { name: 'Mythic', color: '#ff6f9c', n: 23, lo: 1e5, hi: 9.5e5, keep: 30 },
  { name: 'Secret', color: '#ffffff', n: 22, lo: 1e6, hi: 1e7, keep: 60 },
];

// name, hue, saturation, lightness, surface pattern; in rarity order (the Mud Ball is the fallback roll)
const TYPE_ROWS = [
  // common
  ['Mud Ball', 28, 50, 30, 'speck'], ['Pebbly', 30, 12, 50, 'spot'], ['Loamy', 24, 45, 24, 'speck'], ['Sandy', 40, 55, 62, 'speck'],
  ['Silty', 35, 25, 52, 'plain'], ['Peaty', 20, 40, 17, 'speck'], ['Chalky', 45, 18, 82, 'spot'], ['Gravelly', 220, 6, 52, 'spot'],
  ['Dusty', 35, 22, 66, 'plain'], ['Rusty', 16, 62, 40, 'speck'], ['Ashy', 240, 4, 36, 'speck'], ['Grassy', 100, 45, 40, 'speck'],
  ['Rooty', 28, 45, 30, 'band'], ['Pine Needle', 90, 35, 30, 'swirl'], ['Acorn', 30, 58, 38, 'band'], ['Puddle', 205, 28, 40, 'swirl'],
  ['Wormy', 345, 40, 58, 'band'], ['Crumbly', 32, 40, 46, 'spot'], ['Garden', 80, 40, 34, 'spot'], ['Compost', 40, 35, 22, 'speck'],
  // uncommon
  ['Clay', 15, 58, 48, 'plain'], ['Red Clay', 4, 60, 42, 'plain'], ['Terracotta', 16, 65, 52, 'band'], ['Mossy', 105, 45, 42, 'spot'],
  ['Fern', 125, 40, 34, 'swirl'], ['Clover', 135, 50, 40, 'spot'], ['Riverbed', 195, 25, 45, 'spot'], ['Marsh', 80, 30, 30, 'swirl'],
  ['Bog', 70, 30, 21, 'swirl'], ['Basalt', 220, 10, 27, 'facet'], ['Slate', 210, 16, 40, 'band'], ['Granite', 0, 6, 60, 'speck'],
  ['Copper', 22, 70, 45, 'facet'], ['Iron', 210, 8, 45, 'facet'], ['Coal', 0, 0, 13, 'speck'], ['Ochre', 40, 70, 50, 'plain'],
  ['Sienna', 20, 60, 35, 'band'], ['Umber', 25, 35, 25, 'band'], ['Lilac Loam', 280, 30, 60, 'speck'], ['Mushroom', 20, 25, 70, 'spot'],
  ['Honey', 40, 85, 55, 'swirl'], ['Cocoa', 20, 45, 28, 'swirl'], ['Cinnamon', 18, 65, 40, 'band'],
  // rare
  ['Ruby', 348, 72, 46, 'facet'], ['Jade', 150, 55, 40, 'facet'], ['Amber', 35, 90, 50, 'swirl'], ['Turquoise', 175, 60, 45, 'spot'],
  ['Opal', 200, 35, 80, 'swirl'], ['Sapphire', 222, 72, 45, 'facet'], ['Emerald', 145, 70, 36, 'facet'], ['Topaz', 30, 85, 55, 'facet'],
  ['Garnet', 350, 60, 30, 'facet'], ['Amethyst', 275, 55, 50, 'facet'], ['Coral', 10, 75, 62, 'spot'], ['Pearl', 40, 25, 88, 'plain'],
  ['Obsidian', 270, 25, 12, 'facet'], ['Lava Rock', 10, 80, 32, 'crack'], ['Glacier', 195, 60, 78, 'facet'], ['Sulfur', 55, 85, 55, 'speck'],
  ['Quartz', 0, 0, 90, 'facet'], ['Malachite', 150, 60, 30, 'band'], ['Lapis', 225, 65, 38, 'speck'], ['Rose Quartz', 345, 55, 78, 'facet'],
  ['Peacock', 185, 70, 35, 'swirl'], ['Tiger Eye', 35, 75, 40, 'band'], ['Moonstone', 220, 25, 75, 'swirl'],
  // epic
  ['Golden', 45, 88, 50, 'plain'], ['Silver', 210, 12, 74, 'facet'], ['Platinum', 200, 12, 85, 'swirl'], ['Neon', 300, 100, 55, 'band'],
  ['Frostbite', 190, 80, 70, 'crack'], ['Magma', 15, 95, 45, 'crack'], ['Thunder', 55, 100, 55, 'crack'], ['Toxic', 95, 90, 45, 'spot'],
  ['Candy', 330, 80, 70, 'band'], ['Bubblegum', 320, 75, 75, 'spot'], ['Aurora', 160, 70, 55, 'swirl'], ['Sunset', 20, 90, 60, 'band'],
  ['Ocean', 205, 80, 40, 'swirl'], ['Jungle', 120, 60, 30, 'spot'], ['Desert Rose', 15, 55, 65, 'swirl'], ['Midnight', 235, 50, 20, 'twinkle'],
  ['Ember', 12, 90, 45, 'crack'], ['Blizzard', 200, 40, 88, 'speck'], ['Storm', 230, 30, 35, 'crack'], ['Starlit', 248, 58, 48, 'twinkle'],
  ['Ghost', 240, 25, 86, 'swirl'], ['Cherry Blossom', 340, 65, 80, 'spot'], ['Electric', 190, 100, 55, 'crack'],
  // legendary
  ['Phoenix', 15, 95, 50, 'swirl'], ['Dragon Scale', 140, 70, 30, 'facet'], ['Kraken', 260, 50, 30, 'swirl'], ['Unicorn', 300, 60, 80, 'rainbow'],
  ['Meteor', 20, 50, 30, 'crack'], ['Comet', 195, 80, 65, 'twinkle'], ['Nebula', 285, 70, 45, 'swirl'], ['Solar Flare', 35, 100, 55, 'crack'],
  ['Lunar', 220, 20, 80, 'spot'], ['Thunderbird', 50, 100, 50, 'band'], ['Mermaid', 170, 70, 50, 'spot'], ['Wizard', 265, 65, 40, 'twinkle'],
  ['Fairy Dust', 310, 70, 75, 'twinkle'], ['Titan', 30, 20, 40, 'facet'], ['Volcano', 5, 85, 35, 'crack'], ['Tsunami', 200, 85, 45, 'band'],
  ['Crystal Cave', 190, 60, 70, 'facet'], ['Ancient Relic', 40, 45, 45, 'band'], ['Pharaoh', 45, 80, 45, 'band'], ['Samurai', 0, 75, 40, 'band'],
  ['Viking', 210, 30, 50, 'facet'], ['Pirate Gold', 45, 90, 45, 'spot'], ['Royal', 270, 70, 40, 'twinkle'],
  // mythic
  ['Galaxy', 260, 70, 30, 'twinkle'], ['Supernova', 40, 100, 60, 'crack'], ['Black Hole', 270, 30, 8, 'swirl'], ['Quasar', 200, 100, 60, 'twinkle'],
  ['Stardust', 50, 60, 70, 'twinkle'], ['Moonbeam', 210, 50, 85, 'swirl'], ['Sunforged', 30, 100, 55, 'facet'], ['Thunderstorm', 230, 70, 40, 'crack'],
  ['Glacierheart', 190, 90, 75, 'facet'], ['Abyssal', 240, 80, 20, 'swirl'], ['Elder Root', 100, 50, 30, 'band'], ['World Tree', 120, 60, 40, 'swirl'],
  ['Prism', 0, 0, 92, 'rainbow'], ['Chronos', 45, 40, 55, 'band'], ['Eclipse', 30, 80, 20, 'swirl'], ['Inferno', 5, 100, 45, 'crack'],
  ['Tempest', 185, 70, 50, 'swirl'], ['Spectral', 170, 60, 80, 'twinkle'], ['Ironclad', 210, 15, 35, 'facet'], ['Diamond', 195, 35, 92, 'facet'],
  ['Orichalcum', 25, 85, 55, 'facet'], ['Starsteel', 185, 45, 75, 'facet'], ['Dreamy', 290, 50, 80, 'swirl'],
  // secret
  ['Celestial', 50, 90, 75, 'twinkle'], ['Seraph', 45, 70, 88, 'twinkle'], ['Cosmos', 275, 80, 40, 'twinkle'], ['Infinity', 300, 80, 55, 'swirl'],
  ['Genesis', 120, 70, 60, 'swirl'], ['Oblivion', 260, 50, 10, 'swirl'], ['Paradise', 160, 70, 60, 'spot'], ['Starforge', 20, 100, 55, 'crack'],
  ['Aether', 200, 60, 85, 'twinkle'], ['Zenith', 50, 100, 60, 'facet'], ['Nova Prime', 35, 100, 60, 'twinkle'], ['Eternity', 270, 60, 70, 'swirl'],
  ['Heartwood', 25, 60, 45, 'band'], ['Crown Jewel', 330, 80, 55, 'facet'], ['Starborn', 230, 80, 60, 'twinkle'], ['Luminous', 55, 100, 80, 'twinkle'],
  ['Hyperion', 40, 100, 50, 'crack'], ['Omniverse', 280, 90, 50, 'rainbow'], ['Primordial', 100, 40, 25, 'crack'], ['Spectrum', 0, 0, 50, 'rainbow'],
  ['Golden Age', 45, 95, 55, 'twinkle'], ['The First Dirt', 28, 55, 32, 'twinkle'],
];

// name, how it looks (parts joined by +), color; in rarity order, from 1 in 12 up to 1 in 150,000 before luck
const EFFECT_ROWS = [
  ['Shiny', 'sparkle', '#ffffff'], ['Sunny', 'glow', '#ffd166'], ['Bubbly', 'bubble', '#c4ecff'],
  ['Leafy', 'leaf', '#7ed957'], ['Frosty', 'frost', '#dff7ff'], ['Toasty', 'flame', '#ff9a3c'],
  ['Sparkly', 'sparkle+glow', '#ffe58a'], ['Glowing', 'glow', '#9dff8a'], ['Dewy', 'drip', '#8fdcff'],
  ['Lovely', 'heart', '#ff7aa8'], ['Starry', 'star', '#fff3b0'], ['Misty', 'smoke', '#e8e6ff'],
  ['Frozen', 'frost+glow', '#9fe8ff'], ['Blazing', 'flame+glow', '#ff5a1f'], ['Charged', 'bolt+glow', '#7af0ff'],
  ['Radioactive', 'bubble+glow', '#b6ff3c'], ['Gilded', 'tint+sparkle', '#ffcf3f'], ['Chrome', 'tint', '#e4ebf5'],
  ['Crystal', 'tint+sparkle', '#9ff3ff'], ['Molten', 'crack+glow', '#ff7a1a'], ['Stormy', 'bolt+smoke', '#b8c4ff'],
  ['Haunted', 'shadow+smoke', '#b48cff'], ['Rainbow', 'rainbow', '#ff8fd0'], ['Cosmic', 'star+glow+orbit', '#c58cff'],
  ['Solar', 'rays+glow', '#ffb020'], ['Moonlit', 'orbit+glow', '#cfe0ff'], ['Crowned', 'crown+sparkle', '#ffd23f'],
  ['Prismatic', 'rainbow+sparkle+rays', '#ffffff'], ['Void', 'void', '#8a4dff'], ['Divine', 'halo+rays+sparkle', '#fff0a8'],
];

const nice = (v) => Number(v.toPrecision(2));   // 2 significant digits
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const TYPES = [];
{
  let k = 0;
  GROUPS.forEach((G, g) => {
    const first = g === 0 ? 1 : 0;   // the Mud Ball has no odds of its own: it's what you get when nothing else hits
    TYPE_ROWS.slice(k, k + G.n).forEach(([name, h, s, l, pat], j) => {
      const odds = j < first ? 1 : nice(G.lo * Math.pow(G.hi / G.lo, (j - first) / (G.n - first - 1)));
      const lit = Math.min(94, l + 26);
      TYPES.push({
        id: slug(name), name, g, odds, pat, keep: G.keep,
        mult: odds <= 1 ? 1 : nice(Math.pow(odds, 0.45)),
        color: `hsl(${h}, ${s}%, ${l}%)`,
        hi: `hsl(${h}, ${s}%, ${lit}%)`,
        aura: `hsla(${h}, ${Math.max(s, 40)}%, ${Math.max(60, lit)}%, 0.5)`,
        aura0: `hsla(${h}, ${Math.max(s, 40)}%, ${Math.max(60, lit)}%, 0)`,
      });
    });
    k += G.n;
  });
}
const EFFECTS = EFFECT_ROWS.map(([name, look, color], rank) => {
  const odds = nice(12 * Math.pow(150000 / 12, rank / (EFFECT_ROWS.length - 1)));
  return {
    id: slug(name), name, odds, look: look.split('+'), color, rank,
    rgb: [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(','),
    mult: nice(Math.pow(odds, 0.28)),
  };
});
const TYPE_INDEX = Object.fromEntries(TYPES.map((t, i) => [t.id, i]));
const EFFECT_INDEX = Object.fromEntries(EFFECTS.map((e, i) => [e.id, i]));
const EFFECT_DEMO = TYPE_INDEX['loamy'];   // the plain ball used to show off effects in the collection

const dirtPerTap = (l) => Math.round(Math.pow(1.6, l));
const baseValue = (l) => 2 * Math.pow(1.35, l);
const slotsOf = (l) => 3 + l;
const dryTime = (l) => 8 * Math.pow(0.85, l);
const RUBS = [5, 4, 3, 2, 1];
const shinePerTap = (l) => 1 / RUBS[Math.min(l, RUBS.length - 1)];
const luckOf = (l) => 1 + 0.4 * l;
const glitterOf = (l) => 1 + 0.2 * l;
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
const price = (n) => (n < 10 ? `$${n.toFixed(2)}` : n < 100 ? `$${n.toFixed(1)}` : money(n));   // keeps the cents on small amounts
const duration = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min` : `${Math.floor(s)} s`);

const MOLE = '<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><ellipse cx="20" cy="25" rx="13" ry="12" fill="#7a6656"/><ellipse cx="20" cy="29" rx="8" ry="7" fill="#a8927e"/><path d="M7 17a13 9 0 0 1 26 0z" fill="#ffcf3f"/><rect x="5" y="15.5" width="30" height="3.4" rx="1.7" fill="#e8a91c"/><circle cx="20" cy="25" r="3.2" fill="#ff8fa8"/><path d="M14 21.5h3M23 21.5h3" stroke="#2a1d14" stroke-width="1.8" stroke-linecap="round"/></svg>';

// val(level) is the number shown in the shop, unit says what it measures
const UPGRADES = [
  { id: 'shovel', name: 'Bigger shovel', icon: '🪏', base: 15, grow: 1.6, max: 40, val: (l) => short(dirtPerTap(l)), unit: 'dirt a tap' },
  { id: 'soil', name: 'Richer topsoil', icon: '🌱', base: 40, grow: 1.7, max: 80, val: (l) => price(baseValue(l)), unit: 'base price' },
  { id: 'cloth', name: 'Softer cloth', icon: '🧽', base: 30, grow: 2.4, max: RUBS.length - 1, val: (l) => String(RUBS[l]), unit: 'rubs a ball' },
  { id: 'rack', name: 'Longer rack', icon: '🪵', base: 60, grow: 2.1, max: 9, val: (l) => String(slotsOf(l)), unit: 'drying spots' },
  { id: 'lamp', name: 'Sun lamp', icon: '☀️', base: 50, grow: 1.75, max: 14, val: (l) => `${dryTime(l).toFixed(1)} s`, unit: 'to dry' },
  { id: 'charm', name: 'Lucky charm', icon: '🍀', base: 200, grow: 2, max: 40, val: (l) => `${luckOf(l).toFixed(1)}×`, unit: 'luck' },
  { id: 'glitter', name: 'Glitter jar', icon: '✨', base: 500, grow: 2.1, max: 25, val: (l) => `${glitterOf(l).toFixed(1)}×`, unit: 'effect luck' },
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
    this.wormIn = rand(12, 20);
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
      v: 2, cash: 0, dirt: 0, lv, rack: [], pad: null,
      found: TYPES.map(() => false), effects: EFFECTS.map(() => false), rolls: 0,
      seeds: 0, earned: 0, lifetime: 0, sold: 0, yards: 1, savedAt: 0,
    };
    this.isNew = !(d && (d.v === 1 || d.v === 2));
    let rack = [];
    let pad = null;
    if (!this.isNew) {
      const { found, kept, effects, rack: r, pad: p, lv: dlv, v, ...rest } = d;
      Object.assign(S, rest);
      S.v = 2;
      S.lv = Object.assign(lv, dlv || {});
      if (v === 1) {
        // version 1 had 7 kinds of ball, saved by position
        const OLD = ['mud-ball', 'sandy', 'clay', 'mossy', 'ruby', 'golden', 'starlit'].map((id) => TYPE_INDEX[id]);
        OLD.forEach((ti, i) => { if ((found && found[i]) || (kept && kept[i])) S.found[ti] = true; });
        rack = (r || []).map((b) => ({ tier: OLD[b.tier] ?? 0, eff: -1, t: b.t }));
        pad = p ? { tier: OLD[p.tier] ?? 0, eff: -1, shine: p.shine } : null;
      } else {
        for (const id of found || []) if (id in TYPE_INDEX) S.found[TYPE_INDEX[id]] = true;
        for (const id of effects || []) if (id in EFFECT_INDEX) S.effects[EFFECT_INDEX[id]] = true;
        const eff = (id) => (id && id in EFFECT_INDEX ? EFFECT_INDEX[id] : -1);
        rack = (r || []).map((b) => ({ tier: TYPE_INDEX[b.k] ?? 0, eff: eff(b.e), t: b.t }));
        pad = p ? { tier: TYPE_INDEX[p.k] ?? 0, eff: eff(p.e), shine: p.shine } : null;
      }
    }
    S.rack = rack.slice(0, slotsOf(S.lv.rack)).map((b, i) => ({ ...b, ...slotPos(i) }));
    S.pad = pad ? { ...pad, ...PAD_BALL } : null;
    return S;
  }

  save() {
    const S = this.S;
    S.savedAt = Date.now();
    const eid = (e) => (e >= 0 ? EFFECTS[e].id : 0);
    this.env.store.set('dirt.save', {
      ...S,
      found: TYPES.filter((_, i) => S.found[i]).map((t) => t.id),
      effects: EFFECTS.filter((_, i) => S.effects[i]).map((e) => e.id),
      rack: S.rack.map((b) => ({ k: TYPES[b.tier].id, e: eid(b.eff), t: b.t })),
      pad: S.pad ? { k: TYPES[S.pad.tier].id, e: eid(S.pad.eff), shine: S.pad.shine } : null,
    });
    this.env.store.set('best.dirt', { lifetime: S.lifetime, found: this.count(S.found), total: TYPES.length, effects: this.count(S.effects), effTotal: EFFECTS.length });
  }

  count(list) { return list.reduce((a, f) => a + (f ? 1 : 0), 0); }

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
  // luck that lasts: charm, everything you've found, and Golden Seeds
  baseLuck() {
    const S = this.S;
    return luckOf(S.lv.charm) * (1 + this.count(S.found) * FIND_LUCK + this.count(S.effects) * EFFECT_LUCK) * (1 + S.seeds * SEED_LUCK);
  }

  luck() { return this.baseLuck() * (this.boost > 0 ? WORM_LUCK : 1); }

  // effects get a gentler share of your luck, so not every ball has one
  effLuck(luck) { return Math.pow(luck, 0.6) * glitterOf(this.S.lv.glitter); }

  bonus() {
    let keep = 0;
    TYPES.forEach((t, i) => { if (this.S.found[i]) keep += t.keep; });
    return (1 + keep / 100) * (1 + this.S.seeds * SEED_BONUS);
  }

  valueOf(tier, eff = -1) { return baseValue(this.S.lv.soil) * TYPES[tier].mult * (eff >= 0 ? EFFECTS[eff].mult : 1) * this.bonus(); }

  // Chance of each entry. Every kind weighs luck ÷ odds, up to a full 1 once your luck has caught up with it.
  // So luck makes rare finds likelier, a rarer kind is never likelier than a more common one, and no kind is
  // ever ruled out. For effects, "no effect" weighs in too: p.none is its chance.
  chances(list, luck, none = 0) {
    const p = list.map((x) => Math.min(1, luck / x.odds));
    const z = p.reduce((a, w) => a + w, none);
    for (let i = 0; i < p.length; i++) p[i] /= z;
    p.none = none / z;
    return p;
  }

  typeChances(luck) { return this.chances(TYPES, luck * TYPE_REACH); }
  effectChances(luck) { return this.chances(EFFECTS, luck, NO_EFFECT); }

  pick(p) {
    let r = Math.random() - p.none;
    if (r < 0) return -1;
    for (let i = p.length - 1; i > 0; i--) {
      r -= p[i];
      if (r < 0) return i;
    }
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
    const luck = this.baseLuck();
    const pt = this.typeChances(luck);
    const pe = this.effectChances(this.effLuck(luck));
    const avgType = pt.reduce((a, c, i) => a + c * TYPES[i].mult, 0);
    const avgEffect = pe.none + pe.reduce((a, c, i) => a + c * EFFECTS[i].mult, 0);
    const cash = balls * baseValue(lv.soil) * avgType * avgEffect * this.bonus();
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
        `Every ball is one of <b>${TYPES.length} dirt types</b>, sometimes with an <b>effect</b> like Shiny or Frozen. Rarer ones sell for more, and every new find boosts your sales and luck for good.`,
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

  // a picture of a ball (and effect) for the collection, drawn once with the game's own ball painter
  thumb(tier, eff = -1) {
    const key = `${tier}:${eff}`;
    this.thumbs = this.thumbs || new Map();
    if (!this.thumbs.has(key)) {
      const size = eff >= 0 ? 60 : 48;
      const c = document.createElement('canvas');
      c.width = c.height = size * 2;
      const g = c.getContext('2d');
      g.scale(2, 2);
      const main = this.ctx;
      this.ctx = g;
      this.ball(size / 2, size / 2 + (eff >= 0 ? 3 : 0), 15, tier, 0, 0.7, 1, eff);
      this.ctx = main;
      this.thumbs.set(key, c.toDataURL());
    }
    return this.thumbs.get(key);
  }

  showShelf() {
    const S = this.S;
    const luck = this.baseLuck();
    const pt = this.typeChances(luck);
    const pe = this.effectChances(this.effLuck(luck));
    const odds = (p) => {
      if (!(p > 0)) return 'Outgrown';
      const n = 1 / p;
      return `1 in ${n < 10 ? n.toFixed(1) : n < 1e4 ? Math.round(n).toLocaleString('en-US') : short(n)}`;
    };
    const q = '<span class="dex-q" aria-hidden="true">?</span>';
    const dirt = GROUPS.map((G, g) => {
      const idx = [];
      TYPES.forEach((t, i) => { if (t.g === g) idx.push(i); });
      const cells = idx.map((i) => {
        const t = TYPES[i];
        const f = S.found[i];
        return `<div class="dex-cell${f ? '' : ' locked'}">${f ? `<img class="dex-ball" src="${this.thumb(i)}" alt="">` : q}<span class="dex-name">${f ? t.name : '???'}</span><span class="dex-odds">${odds(pt[i])}</span>${f ? `<span class="dex-mult">×${t.mult} value</span>` : ''}</div>`;
      }).join('');
      const have = idx.filter((i) => S.found[i]).length;
      return `<div class="dex-head${g === GROUPS.length - 1 ? ' top' : ''}" style="--g:${G.color}"><b>${G.name}</b><span>${have} / ${idx.length} · +${G.keep}% sales each</span></div><div class="dex-grid">${cells}</div>`;
    }).join('');
    const fx = EFFECTS.map((e, i) => {
      const f = S.effects[i];
      return `<div class="shelf-row${f ? '' : ' locked'}">${f ? `<img class="dex-fx" src="${this.thumb(EFFECT_DEMO, i)}" alt="">` : q}
        <span class="shop-info"><span class="shop-name">${f ? e.name : '???'} <small>×${e.mult} value</small></span><span class="shop-eff">${f ? `Found · +${Math.round(EFFECT_LUCK * 100)}% luck` : 'Not found yet'}</span></span>
        <span class="shelf-odds">${odds(pe[i])}</span></div>`;
    }).join('');
    const nt = this.count(S.found);
    const ne = this.count(S.effects);
    const tab = this.shelfTab || 'dirt';
    const card = this.env.overlay.show({
      kicker: 'Collection',
      title: `${nt + ne} / ${TYPES.length + EFFECTS.length} found`,
      text: `Every new find adds to your sales and luck for good. Sales bonus <b>+${Math.round((this.bonus() - 1) * 100)}%</b> · Luck <b>×${luck.toFixed(1)}</b>, and 3× on every 10th ball.`,
      html: `<div class="dex-tabs" role="tablist">
          <button class="dex-tab${tab === 'dirt' ? ' on' : ''}" data-tab="dirt" role="tab">Dirt ${nt}/${TYPES.length}</button>
          <button class="dex-tab${tab === 'fx' ? ' on' : ''}" data-tab="fx" role="tab">Effects ${ne}/${EFFECTS.length}</button>
        </div>
        <div class="dex-pane" data-pane="dirt"${tab === 'dirt' ? '' : ' hidden'}>${dirt}</div>
        <div class="dex-pane shop-list" data-pane="fx"${tab === 'fx' ? '' : ' hidden'}>${fx}</div>`,
      buttons: [{ label: 'Close', primary: true }],
    });
    for (const b of card.querySelectorAll('[data-tab]')) {
      b.addEventListener('click', () => {
        this.shelfTab = b.dataset.tab;
        this.env.sfx.ui();
        for (const x of card.querySelectorAll('[data-tab]')) x.classList.toggle('on', x === b);
        for (const pane of card.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== b.dataset.tab;
      });
    }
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
        ? `Start over with fresh dirt and a bigger dream. You lose your cash, dirt, tools and crew, but keep your collection and gain <b>${seeds} Golden Seed${seeds === 1 ? '' : 's'}</b>: +${seeds * 10}% on every sale, forever.`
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
        <button class="ctrl-btn" data-act="shelf" aria-label="Collection">${ICONS.shelf}</button>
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
    S.rolls = (S.rolls || 0) + 1;
    const lucky = S.rolls % LUCKY_EVERY === 0;
    const luck = this.luck() * (lucky ? LUCKY_MULT : 1);
    const pt = this.typeChances(luck);
    const pe = this.effectChances(this.effLuck(luck));
    const tier = this.pick(pt);
    const eff = this.pick(pe);
    const newType = !S.found[tier];
    const newEffect = eff >= 0 && !S.effects[eff];
    S.found[tier] = true;
    if (eff >= 0) S.effects[eff] = true;
    S.rack.push({ tier, eff, t: 0, x: TABLE.x, y: TABLE.y - 18 });
    this.bump.table = 1;
    if (!auto) {
      this.env.sfx.squish();
      this.env.haptic('light');
    }
    if (lucky) this.fx.text('Lucky roll!', TABLE.x, TABLE.y - 26, { color: '#c9ffb0', size: 13, life: 0.9 });

    // how rare was that, for this roll's luck?
    const p = pt[tier] * (eff >= 0 ? pe[eff] : 1);
    const t = TYPES[tier];
    const E = eff >= 0 ? EFFECTS[eff] : null;
    const big = p < 1 / 2000 || t.g >= 5;
    if (newType || newEffect || p < 1 / 40) {
      if (newType || newEffect || big || this.t - (this.lastShout || 0) > 0.4) {
        this.lastShout = this.t;
        this.shout(`${E ? `${E.name} ` : ''}${t.name}!`, p, E ? E.color : t.hi, t, big);
      }
      this.env.sfx.rare(Math.min(6, Math.max(t.g, 1)));
      this.env.haptic('success');
    }
    if (big) this.shake.add(6);
    if (newType && newEffect) this.env.toast(`New finds: ${t.name} dirt and the ${E.name} effect!`);
    else if (newType) this.env.toast(`New dirt: ${t.name} (${GROUPS[t.g].name})`);
    else if (newEffect) this.env.toast(`New effect: ${E.name}!`);
    this.syncHud();
    return true;
  }

  // a big name over the table, nudged to stay on screen
  shout(text, p, color, t, big) {
    const { ctx } = this;
    let size = big ? 24 : 18 + Math.min(t.g, 4);
    ctx.font = `900 ${size}px ${FONT}`;
    let w = ctx.measureText(text).width;
    if (w > W - 16) {
      size = Math.floor((size * (W - 16)) / w);
      w = W - 16;
    }
    const x = clamp(TABLE.x, w / 2 + 8, W - w / 2 - 8);
    this.fx.text(text, x, TABLE.y - 62, { color, size, life: big ? 1.8 : 1.1 });
    if (p < 1 / 40) {
      const n = 1 / p;
      this.fx.text(`1 in ${n < 1e4 ? Math.round(n).toLocaleString('en-US') : short(n)}`, x, TABLE.y - 40, { color: '#ffffff', size: 12, life: big ? 1.8 : 1.1 });
    }
    this.fx.burst(TABLE.x, TABLE.y - 20, { count: big ? 60 : 14 + t.g * 6, colors: [t.hi, t.color, color, '#ffffff'], speed: big ? 320 : 200 + t.g * 20, life: big ? 1.2 : 0.8, size: big ? 5 : 4, gravity: 120, shape: 'square' });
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
    const { tier, eff } = pad;
    const g = TYPES[tier].g;
    const v = this.valueOf(tier, eff);
    S.cash += v;
    S.earned += v;
    S.lifetime += v;
    S.sold++;
    this.sales.push({ t: this.t, v });
    this.flyers.push({ x: PAD_BALL.x, y: PAD_BALL.y, tier, eff, t: 0 });
    this.fx.text(`+${price(v)}`, PAD_BALL.x, PAD_BALL.y - 46, { color: '#ffe08a', size: 20 + Math.min(g, 4) * 2, life: 0.8 });
    if (this.t - this.lastCoin > 0.09) {
      this.lastCoin = this.t;
      this.env.sfx.coin(g >= 3 || (eff >= 0 && EFFECTS[eff].rank >= 10));
    }
    this.env.haptic('light');
    this.syncHud();
  }

  catchWorm() {
    const w = this.worm;
    this.worm = null;
    this.wormIn = rand(20, 35);
    this.boost = 30;
    this.env.sfx.rare(2);
    this.env.haptic('success');
    this.env.toast(`Lucky worm! ${WORM_LUCK}× luck for 30 s`);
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
        S.pad = { tier: b.tier, eff: b.eff, shine: 0, x: b.x, y: b.y };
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
        this.wormIn = rand(15, 30);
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

    // rolling hills far behind the fence
    const ext = ox / s + 2;
    for (const [base, amp, f, ph, col] of [[104, 16, 0.018, 0.5, '#9fd88a'], [116, 12, 0.026, 2.1, '#86c96f']]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(-ext, 132);
      for (let x = -ext; x <= W + ext; x += 8) g.lineTo(x, base - Math.sin(x * f + ph) * amp - Math.sin(x * f * 2.3) * amp * 0.3);
      g.lineTo(W + ext, 132);
      g.fill();
    }

    // grass with mowing stripes
    const grass = g.createLinearGradient(0, 120, 0, H);
    grass.addColorStop(0, '#6fbf4a');
    grass.addColorStop(1, '#3f8a36');
    g.fillStyle = grass;
    g.fillRect(-ext, 120, W + ext * 2, H - 120 + oy / s + 2);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -ext; x < W + ext; x += 48) g.fillRect(x, 120, 24, H);
    // grass tufts and little flowers all over the lawn
    let seed = 9;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.lineCap = 'round';
    g.lineWidth = 1.4;
    for (let i = 0; i < 160; i++) {
      const x = -ext + rnd() * (W + ext * 2);
      const y = 140 + rnd() * (H - 140);
      g.strokeStyle = rnd() < 0.5 ? 'rgba(30,90,30,0.3)' : 'rgba(190,240,150,0.3)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 2, y - 5);
      g.moveTo(x + 2, y);
      g.lineTo(x + 3, y - 6);
      g.stroke();
    }
    const petals = ['#ffffff', '#ffd166', '#ff9ec4'];
    for (let i = 0; i < 26; i++) {
      const x = -ext + rnd() * (W + ext * 2);
      const y = 145 + rnd() * (H - 150);
      g.fillStyle = petals[i % petals.length];
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5;
        g.beginPath();
        g.arc(x + Math.cos(a) * 2, y + Math.sin(a) * 2, 1.6, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#f2a33a';
      g.beginPath();
      g.arc(x, y, 1.1, 0, TAU);
      g.fill();
    }
    g.lineCap = 'butt';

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
      const x = lerp(f.x, 40, k * k);
      const y = lerp(f.y, -10, k * k);
      ctx.globalAlpha = 1 - k * 0.6;
      this.ball(x, y, 26 * (1 - k * 0.6), f.tier, 0, 1, 1, f.eff);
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
    if (this.boost > 0) this.tag(84, 84, `🍀 ${WORM_LUCK}× luck · ${Math.ceil(this.boost)}s`, '#d7ffb8', '#173b12');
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
    // every 10th ball is a lucky roll
    const left = LUCKY_EVERY - ((S.rolls || 0) % LUCKY_EVERY);
    if (left === 1) this.tag(TABLE.x, 146, `🍀 Next ball: ${LUCKY_MULT}× luck!`, '#173b12', Math.sin(this.t * 6) > 0 ? '#b6ff8a' : '#8fe866');
    else this.tag(TABLE.x, 146, `🍀 Lucky roll in ${left}`, '#d7ffb8', '#173b12');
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
    for (const b of S.rack) this.ball(b.x, b.y, 15, b.tier, 1 - b.t, 0, b.t, b.eff);
    this.tag(180, 478, `DRY · ${dryTime(S.lv.lamp).toFixed(1)} s · ${S.rack.length}/${slots}`, '#ffe3b8', '#4a2a12');
  }

  drawPad() {
    const { ctx } = this;
    const pad = this.S.pad;
    if (pad) {
      const b = this.bump.pad;
      const r = 30 * (1 + b * 0.06);
      this.ball(pad.x, pad.y, r, pad.tier, 0, pad.shine, 1, pad.eff);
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
      const t = TYPES[pad.tier];
      const E = pad.eff >= 0 ? EFFECTS[pad.eff] : null;
      const G = GROUPS[t.g];
      this.tag(290, 520, price(this.valueOf(pad.tier, pad.eff)), '#ffe08a', '#3b2a0c');
      // rarity, name and effect, each kept on screen however long it is
      ctx.font = `900 11px ${FONT}`;
      const at = (s) => Math.max(70, ctx.measureText(s).width / 2 + 14);
      this.tag(at(G.name.toUpperCase()), 497, G.name.toUpperCase(), G.color, 'rgba(20,12,36,0.9)');
      this.tag(at(t.name), 520, t.name, t.hi, '#1d1430');
      if (E) this.tag(at(`✦ ${E.name}`), 543, `✦ ${E.name}`, E.color, '#1d1430');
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

  // A dirt ball: wet (0..1) darkens it, shine (0..1) adds gloss, dry (0..1) draws the drying ring,
  // eff is an effect index (or -1) drawn around and on top of it.
  ball(x, y, r, tier, wet, shine, dry = 1, eff = -1) {
    const { ctx } = this;
    const t = TYPES[tier];
    const E = eff >= 0 ? EFFECTS[eff] : null;
    const ph = tier * 1.7 + (eff + 1) * 0.9;   // so balls side by side don't move in step
    // legendary and rarer glow once they're dry
    if (t.g >= 4 && shine > 0) {
      const gl = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.8);
      gl.addColorStop(0, t.aura);
      gl.addColorStop(1, t.aura0);
      ctx.fillStyle = gl;
      ctx.fillRect(x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
    }
    if (E) this.effectBack(x, y, r, E, ph);
    let fill;
    if (t.pat === 'rainbow') {
      fill = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      const base = (this.t * 60 + ph * 40) % 360;
      for (let i = 0; i <= 4; i++) fill.addColorStop(i / 4, `hsl(${(base + i * 70) % 360}, 85%, ${t.g >= 6 ? 62 : 72}%)`);
    } else {
      fill = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      fill.addColorStop(0, t.hi);
      fill.addColorStop(1, t.color);
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    this.pattern(x, y, r, t, tier);
    if (E) this.effectSkin(x, y, r, E);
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
    if (E) this.effectFront(x, y, r, E, ph);
  }

  clipBall(x, y, r) {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, TAU);
    this.ctx.clip();
  }

  // jagged lines from near the middle out to the edge
  cracks(x, y, r, seed, color, glow) {
    const { ctx } = this;
    this.clipBall(x, y, r);
    ctx.lineJoin = 'round';
    for (const [w, c] of [[r * 0.24, glow], [r * 0.09, color]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let b = 0; b < 3; b++) {
        const a0 = seed + b * 2.1;
        for (let k = 0; k < 4; k++) {
          const a = a0 + (k % 2 ? 0.35 : -0.25);
          const d = r * (0.12 + k * 0.3);
          const px = x + Math.cos(a) * d;
          const py = y + Math.sin(a) * d;
          if (k) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  pattern(x, y, r, t, seed) {
    const { ctx } = this;
    switch (t.pat) {
      case 'speck':
        ctx.fillStyle = 'rgba(40,20,5,0.25)';
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4 + seed;
          ctx.fillRect(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.1, r * 0.1);
        }
        break;
      case 'spot':
        for (let i = 0; i < 5; i++) {
          const a = i * 1.9 + seed;
          ctx.fillStyle = i % 2 ? 'rgba(40,20,5,0.2)' : 'rgba(255,255,255,0.24)';
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.45, r * (0.12 + 0.05 * (i % 3)), 0, TAU);
          ctx.fill();
        }
        break;
      case 'band':
        this.clipBall(x, y, r);
        ctx.fillStyle = 'rgba(0,0,0,0.17)';
        for (const k of [-0.38, 0.32]) {
          ctx.beginPath();
          ctx.ellipse(x, y + k * r, r * 1.2, r * 0.14, 0.15, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.ellipse(x, y - 0.03 * r, r * 1.2, r * 0.08, 0.15, 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      case 'swirl':
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = Math.max(1, r * 0.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const a = i * 0.45 + seed;
          const d = r * (0.08 + i * 0.034);
          const px = x + Math.cos(a) * d;
          const py = y + Math.sin(a) * d * 0.9;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';
        break;
      case 'facet': {
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = seed * 0.3 + (i * TAU) / 6;
          pts.push([x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58]);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(...pts[3]);
        ctx.lineTo(...pts[4]);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        ctx.lineWidth = Math.max(0.8, r * 0.05);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
        ctx.closePath();
        for (const p of pts) {
          ctx.moveTo(...p);
          ctx.lineTo(x + (p[0] - x) * 1.75, y + (p[1] - y) * 1.75);
        }
        ctx.stroke();
        break;
      }
      case 'crack':
        this.cracks(x, y, r, seed, t.hi, 'rgba(255,240,200,0.3)');
        break;
      case 'twinkle':
      case 'rainbow':
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 5; i++) {
          const a = i * 1.7 + seed + this.t * 0.5;
          const s = Math.max(1.4, r * 0.09);
          ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.t * 3 + i + seed);
          ctx.fillRect(x + Math.cos(a) * r * 0.5 - s / 2, y + Math.sin(a) * r * 0.45 - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        break;
      default:
        break;
    }
  }

  // effects: what goes behind the ball...
  effectBack(x, y, r, E, ph) {
    const { ctx } = this;
    const T = this.t;
    const rgba = (a) => `rgba(${E.rgb},${a})`;
    for (const look of E.look) {
      if (look === 'glow') {
        const R = r * (1.7 + E.rank * 0.012);
        const gl = ctx.createRadialGradient(x, y, r * 0.6, x, y, R);
        gl.addColorStop(0, rgba(0.6));
        gl.addColorStop(1, rgba(0));
        ctx.fillStyle = gl;
        ctx.fillRect(x - R, y - R, R * 2, R * 2);
      } else if (look === 'rays') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(T * 0.5 + ph);
        ctx.fillStyle = rgba(0.3);
        for (let i = 0; i < 8; i++) {
          ctx.rotate(TAU / 8);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-r * 0.3, -r * 2.1);
          ctx.lineTo(r * 0.3, -r * 2.1);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (look === 'smoke') {
        ctx.fillStyle = rgba(0.22);
        for (let i = 0; i < 4; i++) {
          const a = T * 0.5 + ph + (i * TAU) / 4;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.75, r * (0.4 + 0.08 * Math.sin(T * 2 + i)), 0, TAU);
          ctx.fill();
        }
      } else if (look === 'shadow') {
        const gl = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.9);
        gl.addColorStop(0, 'rgba(25,5,45,0.65)');
        gl.addColorStop(1, 'rgba(25,5,45,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(x - r * 1.9, y - r * 1.9, r * 3.8, r * 3.8);
      } else if (look === 'void') {
        const gl = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 2.1);
        gl.addColorStop(0, rgba(0.7));
        gl.addColorStop(0.5, 'rgba(10,0,25,0.5)');
        gl.addColorStop(1, 'rgba(10,0,25,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2);
        ctx.strokeStyle = rgba(0.75);
        ctx.lineWidth = Math.max(1, r * 0.08);
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          for (let i = 0; i <= 12; i++) {
            const a = -T * 1.5 + ph + (k * TAU) / 3 + i * 0.16;
            const d = r * (1.05 + i * 0.07);
            const px = x + Math.cos(a) * d;
            const py = y + Math.sin(a) * d;
            if (i) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
          }
          ctx.stroke();
        }
      } else if (look === 'flame') {
        const n = 7;
        const tall = E.rank > 10 ? 1.35 : 1;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI + ((i + 0.5) * Math.PI) / n;
          const mid = 1 - Math.abs(i - (n - 1) / 2) / (n / 2);
          const len = r * (0.5 + 0.45 * mid) * (0.75 + 0.25 * Math.sin(T * 12 + i * 1.9 + ph)) * tall;
          const bx = x + Math.cos(a) * r * 0.8;
          const by = y + Math.sin(a) * r * 0.8;
          ctx.fillStyle = i % 2 ? E.color : '#ffd34d';
          ctx.beginPath();
          ctx.moveTo(bx - r * 0.2, by + r * 0.1);
          ctx.quadraticCurveTo(bx - r * 0.12, by - len * 0.5, bx + Math.cos(a) * len * 0.3, by - len);
          ctx.quadraticCurveTo(bx + r * 0.12, by - len * 0.5, bx + r * 0.2, by + r * 0.1);
          ctx.fill();
        }
      }
    }
  }

  // ...what colors the ball itself...
  effectSkin(x, y, r, E) {
    const { ctx } = this;
    const rgba = (a) => `rgba(${E.rgb},${a})`;
    for (const look of E.look) {
      if (look === 'tint') {
        this.clipBall(x, y, r);
        const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.45, rgba(0.85));
        g.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        // a shine that sweeps across
        const s = ((this.t * 0.6 + x * 0.01) % 1.6) - 0.3;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(x - r + s * r * 2, y - r);
        ctx.lineTo(x - r + s * r * 2 + r * 0.35, y - r);
        ctx.lineTo(x - r + s * r * 2 - r * 0.65, y + r);
        ctx.lineTo(x - r + s * r * 2 - r, y + r);
        ctx.fill();
        ctx.restore();
      } else if (look === 'frost') {
        ctx.fillStyle = 'rgba(225,245,255,0.4)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = Math.max(1, r * 0.08);
        ctx.stroke();
      } else if (look === 'shadow') {
        ctx.fillStyle = 'rgba(30,0,50,0.38)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      } else if (look === 'void') {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(5,0,15,0.92)');
        g.addColorStop(1, rgba(0.45));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      } else if (look === 'crack') {
        this.cracks(x, y, r, E.rank, E.color, rgba(0.45));
      }
    }
  }

  // ...and what floats in front of it
  effectFront(x, y, r, E, ph) {
    const { ctx } = this;
    const T = this.t;
    const rgba = (a) => `rgba(${E.rgb},${a})`;
    for (const look of E.look) {
      if (look === 'sparkle') {
        const n = E.rank > 15 ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const a = ph + (i * TAU) / n + T * 0.6;
          const d = r * (1.05 + 0.15 * Math.sin(T * 2 + i));
          const s = r * 0.28 * (0.35 + 0.65 * Math.abs(Math.sin(T * 3 + i * 1.3 + ph)));
          this.sparkle(x + Math.cos(a) * d, y + Math.sin(a) * d, s, E.color);
        }
      } else if (look === 'bubble') {
        ctx.lineWidth = Math.max(0.8, r * 0.05);
        for (let i = 0; i < 4; i++) {
          const k = (T * 0.5 + i / 4 + ph * 0.1) % 1;
          const bx = x + Math.sin(i * 2.3 + ph) * r * 0.7;
          const by = y + r * 0.3 - k * r * 1.8;
          ctx.strokeStyle = rgba(0.9 * (1 - k));
          ctx.beginPath();
          ctx.arc(bx, by, r * (0.1 + 0.06 * (i % 2)), 0, TAU);
          ctx.stroke();
        }
      } else if (look === 'leaf') {
        for (let i = 0; i < 3; i++) {
          const a = T * 1.2 + ph + (i * TAU) / 3;
          ctx.save();
          ctx.translate(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 0.5);
          ctx.rotate(a + 1);
          ctx.fillStyle = E.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.26, r * 0.12, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(30,80,20,0.6)';
          ctx.lineWidth = Math.max(0.6, r * 0.03);
          ctx.beginPath();
          ctx.moveTo(-r * 0.22, 0);
          ctx.lineTo(r * 0.22, 0);
          ctx.stroke();
          ctx.restore();
        }
      } else if (look === 'frost') {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = Math.max(0.8, r * 0.05);
        for (let i = 0; i < 3; i++) {
          const a = ph + (i * TAU) / 3 + T * 0.3;
          const fx = x + Math.cos(a) * r * 1.2;
          const fy = y + Math.sin(a) * r * 1.2;
          const s = r * 0.2;
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const b = (k * Math.PI) / 3;
            ctx.moveTo(fx - Math.cos(b) * s, fy - Math.sin(b) * s);
            ctx.lineTo(fx + Math.cos(b) * s, fy + Math.sin(b) * s);
          }
          ctx.stroke();
        }
      } else if (look === 'drip') {
        for (let i = 0; i < 2; i++) {
          const k = (T * 0.7 + i * 0.5 + ph * 0.1) % 1;
          const dx = x + (i ? r * 0.35 : -r * 0.3);
          const dy = y + r * 0.8 + k * r * 0.9;
          const s = r * 0.11;
          ctx.fillStyle = rgba(1 - k);
          ctx.beginPath();
          ctx.arc(dx, dy, s, 0, TAU);
          ctx.moveTo(dx - s, dy);
          ctx.lineTo(dx, dy - s * 2.2);
          ctx.lineTo(dx + s, dy);
          ctx.fill();
        }
      } else if (look === 'heart') {
        for (let i = 0; i < 2; i++) {
          const k = (T * 0.45 + i * 0.5 + ph * 0.1) % 1;
          const hx = x + (i ? r * 0.65 : -r * 0.7) + Math.sin(T * 3 + i) * r * 0.1;
          const hy = y - r * 0.4 - k * r * 1.2;
          const s = r * 0.24 * (1 - k * 0.3);
          ctx.fillStyle = rgba(1 - k);
          ctx.beginPath();
          ctx.moveTo(hx, hy + s * 0.9);
          ctx.bezierCurveTo(hx - s * 1.3, hy, hx - s * 0.6, hy - s * 0.9, hx, hy - s * 0.3);
          ctx.bezierCurveTo(hx + s * 0.6, hy - s * 0.9, hx + s * 1.3, hy, hx, hy + s * 0.9);
          ctx.fill();
        }
      } else if (look === 'star') {
        for (let i = 0; i < 5; i++) {
          const a = T * 0.9 + ph + (i * TAU) / 5;
          this.sparkle(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 0.45 - r * 0.1, r * (0.14 + 0.05 * Math.sin(T * 4 + i)), E.color);
        }
      } else if (look === 'bolt') {
        const k = (T * 1.3 + ph) % 1;
        if (k < 0.2) {
          const seed = Math.floor(T * 1.3 + ph);
          for (let b = 0; b < 2; b++) {
            const a = seed * 2.3 + b * 3;
            ctx.beginPath();
            for (let i = 0; i < 4; i++) {
              const d = r * (0.9 + i * 0.32);
              const w = (i % 2 ? 0.25 : -0.2);
              const px = x + Math.cos(a + w) * d;
              const py = y + Math.sin(a + w) * d;
              if (i) ctx.lineTo(px, py);
              else ctx.moveTo(px, py);
            }
            ctx.strokeStyle = rgba(0.55);
            ctx.lineWidth = Math.max(2, r * 0.16);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(0.8, r * 0.05);
            ctx.stroke();
          }
        }
      } else if (look === 'rainbow') {
        ctx.lineWidth = Math.max(1.5, r * 0.13);
        for (let i = 0; i < 12; i++) {
          ctx.strokeStyle = `hsl(${(T * 120 + i * 30) % 360}, 90%, 65%)`;
          ctx.beginPath();
          ctx.arc(x, y, r * 1.12, (i * TAU) / 12, ((i + 1) * TAU) / 12 + 0.03);
          ctx.stroke();
        }
      } else if (look === 'orbit') {
        const tilt = -0.35;
        ctx.strokeStyle = rgba(0.7);
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.55, r * 0.42, tilt, 0, TAU);
        ctx.stroke();
        const a = T * 2 + ph;
        const ex = Math.cos(a) * r * 1.55;
        const ey = Math.sin(a) * r * 0.42;
        const px = x + ex * Math.cos(tilt) - ey * Math.sin(tilt);
        const py = y + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        ctx.fillStyle = E.color;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.14, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, r * 0.06, 0, TAU);
        ctx.fill();
      } else if (look === 'crown') {
        const cy = y - r * 0.92 + Math.sin(T * 3 + ph) * r * 0.05;
        const w = r * 0.95;
        const h = r * 0.55;
        const g = ctx.createLinearGradient(0, cy - h, 0, cy);
        g.addColorStop(0, '#fff2a8');
        g.addColorStop(1, '#e09a12');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, cy);
        ctx.lineTo(x - w / 2, cy - h * 0.85);
        ctx.lineTo(x - w / 4, cy - h * 0.4);
        ctx.lineTo(x, cy - h);
        ctx.lineTo(x + w / 4, cy - h * 0.4);
        ctx.lineTo(x + w / 2, cy - h * 0.85);
        ctx.lineTo(x + w / 2, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e8305a';
        ctx.beginPath();
        ctx.arc(x, cy - h * 0.22, r * 0.08, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#4fb3ff';
        ctx.beginPath();
        ctx.arc(x - w * 0.3, cy - h * 0.2, r * 0.06, 0, TAU);
        ctx.arc(x + w * 0.3, cy - h * 0.2, r * 0.06, 0, TAU);
        ctx.fill();
      } else if (look === 'halo') {
        const hy = y - r * 1.22 + Math.sin(T * 2 + ph) * r * 0.06;
        ctx.strokeStyle = rgba(0.35);
        ctx.lineWidth = Math.max(3, r * 0.3);
        ctx.beginPath();
        ctx.ellipse(x, hy, r * 0.75, r * 0.22, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = E.color;
        ctx.lineWidth = Math.max(1.5, r * 0.12);
        ctx.stroke();
      } else if (look === 'void') {
        ctx.strokeStyle = rgba(0.85);
        ctx.lineWidth = Math.max(1, r * 0.07);
        ctx.beginPath();
        ctx.arc(x, y, r * 1.02, 0, TAU);
        ctx.stroke();
      } else if (look === 'flame') {
        for (let i = 0; i < 3; i++) {
          const k = (T * 0.8 + i / 3 + ph * 0.1) % 1;
          ctx.fillStyle = `rgba(255,${180 - Math.round(k * 100)},60,${1 - k})`;
          ctx.beginPath();
          ctx.arc(x + Math.sin(i * 2.1 + T * 2) * r * 0.5, y - r * 1.1 - k * r * 1.1, r * 0.07, 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  sparkle(x, y, r, color = '#ffffff') {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }
}

export { TYPES, EFFECTS, GROUPS, UPGRADES, costOf, dirtPerTap, baseValue, dryTime, slotsOf, shinePerTap, rollRate, polishRate, digRate };
