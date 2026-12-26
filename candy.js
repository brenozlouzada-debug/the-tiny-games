// candy.js — Candy Works
// A factory tycoon. Droppers drop candy onto a conveyor belt. It slides down a chute to a lower belt, where
// machines coat it (each one multiplies its price), then tumbles into the delivery truck, which pays you.
// Tap DROP to make candy by hand, build droppers and machines from the empty slots or the Shop, and the
// factory keeps running while you're away.
import { TAU, rand, FONT, createLoop, Particles, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const BELT_A = 236;            // top of the upper belt (moves right)
const BELT_B = 414;            // top of the lower belt (moves left)
const BELT_L = 30;
const BELT_R = 332;
const CHUTE_X = 345;
const BELT_SPEED = 74;
const CR = 9;                  // candy radius
const NOZZLE_Y = 206;
const MAX_RATE = 1.6;          // a dropper faster than this drops bigger batches instead of more candy
const OFFLINE_CAP = 2 * 3600;
const DROP_BTN = { x: 282, y: 530, r: 40 };
const TRUCK_Y = 500;           // candy that falls past this line is in the truck

const DROPPERS = [
  { name: 'Gumdrop dropper', candy: 'gumdrops', value: 1, buy: 0, up: 12, color: '#ff4f6d', hi: '#ffb3c1' },
  { name: 'Jelly bean dropper', candy: 'jelly beans', value: 6, buy: 75, up: 70, color: '#3fbf55', hi: '#c7f7b9' },
  { name: 'Mint dropper', candy: 'mints', value: 40, buy: 1500, up: 1100, color: '#e9eef2', hi: '#ffffff' },
  { name: 'Bonbon dropper', candy: 'bonbons', value: 300, buy: 25000, up: 16000, color: '#8f4fe0', hi: '#dcc0ff' },
];
const dropperX = (i) => 68 + i * 72;
const MACHINES = [
  { name: 'Chocolate dip', icon: '🍫', mult: 2, buy: 150, x: 282, color: '#7a4526', hi: '#c08457' },
  { name: 'Sprinkler', icon: '🎉', mult: 3, buy: 3000, x: 210, color: '#ff5fae', hi: '#ffc2e0' },
  { name: 'Sugar glazer', icon: '🧁', mult: 4, buy: 50000, x: 138, color: '#3fa9f5', hi: '#bfe6ff' },
  { name: 'Gift wrapper', icon: '🎁', mult: 6, buy: 800000, x: 66, color: '#f5b31f', hi: '#ffe6a3' },
];
const RECIPE = { name: 'Sweeter recipe', icon: '🧪', base: 400, grow: 2.1 };
const KEYS = ['d0', 'd1', 'd2', 'd3', 'm0', 'm1', 'm2', 'm3', 'r'];
const SPRINKLES = ['#ff5d73', '#ffd23f', '#4fd1ff', '#7cf08a', '#ffffff'];

const rateOf = (l) => (l ? 0.4 * Math.pow(1.16, l - 1) : 0);
const dropCost = (i, l) => (l ? DROPPERS[i].up * Math.pow(1.5, l - 1) : DROPPERS[i].buy);
const machMult = (j, l) => (l ? MACHINES[j].mult * (1 + 0.25 * (l - 1)) : 1);
const machCost = (j, l) => MACHINES[j].buy * Math.pow(1.8, l);
const recipeMult = (l) => 1 + 0.3 * l;
const recipeCost = (l) => RECIPE.base * Math.pow(RECIPE.grow, l);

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
const cents = (n) => (n > 0 && n < 10 ? `$${n.toFixed(1)}` : money(n));
const duration = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min` : `${Math.floor(s)} s`);

export default class CandyGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(500);
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.t = 0;
    this.candies = [];
    this.acc = [0, 0, 0, 0];
    this.puff = [0, 0, 0, 0];
    this.work = [0, 0, 0, 0];
    this.press = 0;
    this.truckBump = 0;
    this.next = 0;
    this.gold = null;
    this.goldIn = rand(40, 70);
    this.saveIn = 5;
    this.hudIn = 0;
    this.lastCoin = 0;
    this.lastHint = 0;
    this.pending = 0;
    this.pendingIn = 0;
    this.S = this.load();
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  /* ---------- save data ---------- */
  load() {
    const d = this.env.store.get('candy.save', null);
    const S = { v: 1, cash: 0, lv: [1, 0, 0, 0], mv: [0, 0, 0, 0], recipe: 0, earned: 0, made: 0, savedAt: 0 };
    this.isNew = !(d && d.v === 1);
    if (!this.isNew) {
      Object.assign(S, d);
      S.lv = [0, 1, 2, 3].map((i) => Math.max(i ? 0 : 1, (d.lv && d.lv[i]) | 0));
      S.mv = [0, 1, 2, 3].map((j) => (d.mv && d.mv[j]) | 0);
    }
    return S;
  }

  save() {
    this.S.savedAt = Date.now();
    this.env.store.set('candy.save', this.S);
    this.env.store.set('best.candy', { earned: this.S.earned, made: Math.floor(this.S.made) });
  }

  /* ---------- lifecycle ---------- */
  start() {
    const { env } = this;
    env.hud.set([['cash', 'Cash', money(this.S.cash)], ['rate', 'Per sec', '$0'], ['made', 'Made', short(this.S.made)]]);
    this.buildControls();
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.resize();
    this.loop.start();
    if (this.isNew) this.showIntro();
    else this.welcome((Date.now() - (this.S.savedAt || Date.now())) / 1000);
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
    const sec = (Date.now() - this.hiddenAt) / 1000;
    this.hiddenAt = 0;
    if (!this.env.overlay.open) this.welcome(sec);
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
  coatMult() { return this.S.mv.reduce((a, l, j) => a * machMult(j, l), 1); }

  income() {
    const S = this.S;
    const base = S.lv.reduce((a, l, i) => a + rateOf(l) * DROPPERS[i].value, 0);
    return base * recipeMult(S.recipe) * this.coatMult();
  }

  costOf(key) {
    const S = this.S;
    const i = +key[1];
    if (key[0] === 'd') return dropCost(i, S.lv[i]);
    if (key[0] === 'm') return machCost(i, S.mv[i]);
    return recipeCost(S.recipe);
  }

  welcome(sec) {
    sec = Math.min(sec, OFFLINE_CAP);
    const inc = this.income();
    if (!(sec >= 20) || inc * sec < 1) return;
    const S = this.S;
    const cash = inc * sec;
    const made = S.lv.reduce((a, l) => a + rateOf(l), 0) * sec;
    S.cash += cash;
    S.earned += cash;
    S.made += made;
    this.save();
    this.syncHud();
    this.env.overlay.show({
      kicker: 'Welcome back',
      title: `+${money(cash)}`,
      text: 'The factory kept the belts rolling while you were away.',
      stats: [['Away for', duration(sec)], ['Candy made', short(made)]],
      buttons: [{ label: 'Collect', primary: true, action: () => { this.env.sfx.coin(true); this.env.haptic('success'); } }],
    });
  }

  /* ---------- overlays ---------- */
  showIntro() {
    this.env.overlay.show({
      kicker: 'Factory tycoon',
      title: 'Candy Works',
      steps: [
        'Tap the big <b>DROP</b> button to make candy. It rides the belts into the truck, and the truck pays you.',
        'Tap an empty slot to build it. <b>Machines</b> over the lower belt coat the candy and multiply its price.',
        'Upgrade everything in the <b>Shop</b>. The factory keeps running while you\'re away.',
      ],
      buttons: [{ label: 'Open the factory', primary: true }],
    });
  }

  nameOf(key) {
    if (key[0] === 'd') return DROPPERS[+key[1]].name;
    if (key[0] === 'm') return MACHINES[+key[1]].name;
    return RECIPE.name;
  }

  iconOf(key) {
    if (key[0] === 'd') {
      const d = DROPPERS[+key[1]];
      return `<span class="shelf-ball" style="--b1:${d.hi};--b2:${d.color}"></span>`;
    }
    return key[0] === 'm' ? MACHINES[+key[1]].icon : RECIPE.icon;
  }

  showShop(focus) {
    const rows = KEYS.map((key) => `
      <div class="shop-row" data-id="${key}">
        <span class="shop-ico">${this.iconOf(key)}</span>
        <span class="shop-info"><span class="shop-name">${this.nameOf(key)} <small></small></span><span class="shop-eff"></span></span>
        <button class="shop-buy" data-buy="${key}"></button>
      </div>`).join('');
    const card = this.env.overlay.show({
      kicker: 'Shop',
      title: money(this.S.cash),
      html: `<div class="shop-list">${rows}</div>`,
      buttons: [{ label: 'Done', primary: true }],
    });
    for (const b of card.querySelectorAll('[data-buy]')) b.addEventListener('click', () => this.buy(b.dataset.buy));
    this.shopCard = card;
    this.updateShop();
    if (focus) {
      const row = card.querySelector(`[data-id="${focus}"]`);
      row.classList.add('hl');
      requestAnimationFrame(() => row.scrollIntoView({ block: 'nearest' }));
    }
  }

  updateShop() {
    const card = this.shopCard;
    if (!card || !card.isConnected) {
      this.shopCard = null;
      return;
    }
    const S = this.S;
    card.querySelector('.ov-title').textContent = money(S.cash);
    for (const key of KEYS) {
      const row = card.querySelector(`[data-id="${key}"]`);
      const i = +key[1];
      const l = key[0] === 'd' ? S.lv[i] : key[0] === 'm' ? S.mv[i] : S.recipe;
      let eff;
      if (key[0] === 'd') eff = l ? `${rateOf(l).toFixed(2)} → ${rateOf(l + 1).toFixed(2)} candy a second` : `Makes ${DROPPERS[i].candy} worth ${money(DROPPERS[i].value)}`;
      else if (key[0] === 'm') eff = l ? `×${machMult(i, l)} → ×${machMult(i, l + 1)} candy price` : `×${MACHINES[i].mult} candy price`;
      else eff = `×${recipeMult(l).toFixed(1)} → ×${recipeMult(l + 1).toFixed(1)} on all candy`;
      const cost = this.costOf(key);
      const build = key !== 'r' && !l;
      row.querySelector('small').textContent = l ? `Lv ${l}` : '';
      row.querySelector('.shop-eff').textContent = eff;
      const btn = row.querySelector('.shop-buy');
      btn.textContent = build ? `Build ${money(cost)}` : money(cost);
      btn.disabled = S.cash < cost;
    }
  }

  buy(key) {
    const S = this.S;
    const cost = this.costOf(key);
    if (S.cash < cost) return false;
    S.cash -= cost;
    const i = +key[1];
    if (key[0] === 'd') {
      if (!S.lv[i]) this.built(`${DROPPERS[i].name} built!`, dropperX(i), 150, DROPPERS[i].color);
      S.lv[i]++;
    } else if (key[0] === 'm') {
      if (!S.mv[i]) this.built(`${MACHINES[i].name} built!`, MACHINES[i].x, 350, MACHINES[i].color);
      S.mv[i]++;
    } else S.recipe++;
    this.env.sfx.buy();
    this.env.haptic('medium');
    this.updateShop();
    this.syncHud();
    this.save();
    return true;
  }

  built(msg, x, y, color) {
    this.env.toast(msg);
    this.fx.burst(x, y, { count: 30, colors: [color, '#ffffff', '#ffd23f'], speed: 220, life: 0.8, size: 4, gravity: 200, shape: 'square' });
  }

  /* ---------- controls ---------- */
  buildControls() {
    const c = this.env.controls;
    c.hidden = false;
    c.innerHTML = '<div class="ink-bar"><button class="go-btn" data-act="shop">Shop</button></div>';
    this.shopBtn = c.querySelector('[data-act="shop"]');
    this.on(this.shopBtn, 'click', () => { this.env.sfx.ui(); this.showShop(); });
  }

  syncHud() {
    const { hud } = this.env;
    const S = this.S;
    hud.update('cash', money(S.cash));
    hud.update('rate', cents(this.income()));
    hud.update('made', short(S.made));
    if (this.shopBtn) this.shopBtn.classList.toggle('deal', KEYS.some((k) => S.cash >= this.costOf(k)));
  }

  /* ---------- input ---------- */
  toWorld(e) {
    const r = this.env.stage.getBoundingClientRect();
    const { s, ox, oy } = this.view;
    return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s };
  }

  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.env.overlay.open) return;
    const p = this.toWorld(e);
    if (this.gold && Math.hypot(p.x - this.gold.x, p.y - this.gold.y) < 36) return this.catchGold();
    if (Math.hypot(p.x - DROP_BTN.x, p.y - DROP_BTN.y) < DROP_BTN.r + 10) return this.manualDrop();
    for (let i = 0; i < 4; i++) if (Math.abs(p.x - dropperX(i)) < 33 && p.y > 96 && p.y < 222) return this.slot(`d${i}`);
    for (let j = 0; j < 4; j++) if (Math.abs(p.x - MACHINES[j].x) < 34 && p.y > 300 && p.y < 404) return this.slot(`m${j}`);
    return undefined;
  }

  slot(key) {
    const i = +key[1];
    const owned = key[0] === 'd' ? this.S.lv[i] : this.S.mv[i];
    this.env.sfx.ui();
    if (owned) return this.showShop(key);
    if (this.buy(key)) return undefined;
    if (this.t - this.lastHint > 1) {
      this.lastHint = this.t;
      this.env.toast(`Need ${money(this.costOf(key))} to build the ${this.nameOf(key).toLowerCase()}`);
    }
    return undefined;
  }

  manualDrop() {
    const owned = [0, 1, 2, 3].filter((i) => this.S.lv[i]);
    const i = owned[this.next++ % owned.length];
    this.spawn(i, 1);
    this.press = 1;
    this.env.sfx.press();
    this.env.sfx.plop(i);
    this.env.haptic('tick');
  }

  spawn(i, n) {
    this.candies.push({
      i, n, x: dropperX(i) + rand(-3, 3), y: NOZZLE_Y, px: 0, vx: 0, vy: 0, phase: 'fall', coat: 0, rot: rand(0, TAU),
      value: DROPPERS[i].value * recipeMult(this.S.recipe) * n,
    });
    this.puff[i] = 1;
  }

  catchGold() {
    const g = this.gold;
    this.gold = null;
    this.goldIn = rand(45, 80);
    const bonus = Math.max(25, this.income() * 45);
    const S = this.S;
    S.cash += bonus;
    S.earned += bonus;
    this.env.sfx.rare(3);
    this.env.haptic('success');
    this.env.toast(`Golden gumdrop! +${money(bonus)}`);
    this.fx.burst(g.x, g.y, { count: 36, colors: ['#ffe066', '#fff6c8', '#ffb100'], speed: 240, life: 0.9, size: 4, gravity: 160, shape: 'square' });
    this.fx.text(`+${money(bonus)}`, g.x, g.y - 30, { color: '#ffe066', size: 22, life: 1 });
    this.syncHud();
    this.save();
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const S = this.S;

    for (let i = 0; i < 4; i++) {
      const r = rateOf(S.lv[i]);
      if (!r) continue;
      this.acc[i] += Math.min(r, MAX_RATE) * dt;
      if (this.acc[i] >= 1) {
        this.acc[i] -= 1;
        this.spawn(i, r > MAX_RATE ? r / MAX_RATE : 1);
      }
    }
    this.candies = this.candies.filter((c) => this.step(c, dt));

    // money popping out of the truck, bundled so it stays readable
    this.pendingIn -= dt;
    if (this.pending > 0 && this.pendingIn <= 0) {
      this.fx.text(`+${cents(this.pending)}`, 70, 462, { color: '#fff3a6', size: 17, life: 0.8 });
      this.pending = 0;
      this.pendingIn = 0.35;
    }

    // golden gumdrop drifts across now and then
    if (this.gold) {
      const g = this.gold;
      g.t += dt;
      g.x += 46 * dt;
      g.y = 74 + Math.sin(g.t * 2.4) * 10;
      if (g.x > W + 40) {
        this.gold = null;
        this.goldIn = rand(45, 80);
      }
    } else if (S.made >= 8) {
      this.goldIn -= dt;
      if (this.goldIn <= 0) this.gold = { x: -36, y: 74, t: 0 };
    }

    for (let i = 0; i < 4; i++) {
      this.puff[i] *= Math.exp(-dt * 10);
      this.work[i] *= Math.exp(-dt * 6);
    }
    this.press *= Math.exp(-dt * 12);
    this.truckBump *= Math.exp(-dt * 10);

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
    this.render();
  }

  step(c, dt) {
    switch (c.phase) {
      case 'fall':
        c.vy += 900 * dt;
        c.y += c.vy * dt;
        if (c.y >= BELT_A - CR) {
          c.y = BELT_A - CR;
          c.vy = 0;
          c.phase = 'a';
        }
        break;
      case 'a':
        c.x += BELT_SPEED * dt;
        c.rot += (dt * BELT_SPEED) / CR;
        if (c.x >= BELT_R) {
          c.phase = 'chute';
          c.vy = 30;
        }
        break;
      case 'chute':
        c.x += (CHUTE_X - c.x) * Math.min(1, dt * 14);
        c.vy += 900 * dt;
        c.y += c.vy * dt;
        if (c.y >= BELT_B - CR) {
          c.y = BELT_B - CR;
          c.vy = 0;
          c.x = BELT_R - 2;
          c.phase = 'b';
        }
        break;
      case 'b': {
        const px = c.x;
        c.x -= BELT_SPEED * dt;
        c.rot -= (dt * BELT_SPEED) / CR;
        for (let j = 0; j < 4; j++) {
          const m = MACHINES[j];
          if (this.S.mv[j] && px > m.x && c.x <= m.x) {
            c.coat |= 1 << j;
            c.value *= machMult(j, this.S.mv[j]);
            this.work[j] = 1;
            this.fx.burst(c.x, c.y - 6, { count: 5, colors: [m.hi, m.color, '#ffffff'], speed: 70, life: 0.35, size: 3, gravity: 200, shape: 'square' });
          }
        }
        if (c.x <= BELT_L) {
          c.phase = 'drop';
          c.vx = -24;
          c.vy = -40;
        }
        break;
      }
      default:
        c.x += c.vx * dt;
        c.vy += 900 * dt;
        c.y += c.vy * dt;
        if (c.y >= TRUCK_Y) {
          this.sell(c);
          return false;
        }
    }
    return true;
  }

  sell(c) {
    const S = this.S;
    S.cash += c.value;
    S.earned += c.value;
    S.made += c.n;
    this.pending += c.value;
    this.truckBump = 1;
    if (this.t - this.lastCoin > 0.12) {
      this.lastCoin = this.t;
      this.env.sfx.coin(c.coat >= 8);
    }
  }

  /* ---------- drawing ---------- */
  renderStatic() {
    const { w, h, dpr, s, ox, oy } = this.view;
    const c = this.layer || (this.layer = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#f7bfd8';
    g.fillRect(0, 0, w, h);
    g.translate(ox, oy);
    g.scale(s, s);
    const ex = ox / s + 2;
    const ey = oy / s + 2;

    // wall with stripes
    const wall = g.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#ffe3f0');
    wall.addColorStop(1, '#f9c3da');
    g.fillStyle = wall;
    g.fillRect(-ex, -ey, W + 2 * ex, H + 2 * ey);
    g.fillStyle = 'rgba(255,255,255,0.32)';
    for (let x = -ex - 20; x < W + ex; x += 40) g.fillRect(x, 0, 16, 600);
    // sprinkles scattered over the wallpaper
    let seed = 21;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const sprinkle = ['#ff6fa5', '#7ad1ff', '#ffd23f', '#8fe388', '#b98cff'];
    for (let i = 0; i < 70; i++) {
      g.save();
      g.translate(-ex + rnd() * (W + 2 * ex), 24 + rnd() * 560);
      g.rotate(rnd() * Math.PI);
      g.globalAlpha = 0.35;
      g.fillStyle = sprinkle[i % sprinkle.length];
      g.beginPath();
      roundRectPath(g, -4, -1.3, 8, 2.6, 1.3);
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;

    // ceiling beam and sign
    g.fillStyle = '#b5578a';
    g.fillRect(-ex, -ey, W + 2 * ex, 18 + ey);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(-ex, 18, W + 2 * ex, 4);
    // a string of candy-coloured flags under the beam
    g.strokeStyle = 'rgba(125,90,140,0.6)';
    g.lineWidth = 1.2;
    const sag = (x) => 24 + Math.abs(Math.sin(((x + ex) / (W + 2 * ex)) * Math.PI * 4)) * 8;
    g.beginPath();
    for (let x = -ex; x <= W + ex; x += 6) {
      if (x === -ex) g.moveTo(x, sag(x));
      else g.lineTo(x, sag(x));
    }
    g.stroke();
    for (let x = -ex + 8, k = 0; x < W + ex; x += 20, k++) {
      const y = sag(x);
      g.fillStyle = sprinkle[k % sprinkle.length];
      g.beginPath();
      g.moveTo(x - 6, y);
      g.lineTo(x + 6, y);
      g.lineTo(x, y + 11);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.moveTo(x - 6, y);
      g.lineTo(x - 1, y);
      g.lineTo(x - 2.5, y + 5);
      g.closePath();
      g.fill();
    }

    // floor
    g.fillStyle = '#8c3f6c';
    g.fillRect(-ex, 590, W + 2 * ex, H - 590 + ey);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = -ex; x < W + ex; x += 32) g.fillRect(x, 590, 16, H - 590 + ey);
    g.fillStyle = '#ffd23f';
    for (let x = -ex; x < W + ex; x += 24) {
      g.beginPath();
      g.moveTo(x, 590);
      g.lineTo(x + 12, 590);
      g.lineTo(x + 6, 597);
      g.lineTo(x - 6, 597);
      g.fill();
    }

    // glass chute between the belts
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 26;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(BELT_R - 4, BELT_A - 8);
    g.quadraticCurveTo(CHUTE_X, BELT_A - 10, CHUTE_X, BELT_A + 24);
    g.lineTo(CHUTE_X, BELT_B - 24);
    g.quadraticCurveTo(CHUTE_X, BELT_B - 8, BELT_R - 6, BELT_B - 8);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(CHUTE_X + 8, BELT_A + 24);
    g.lineTo(CHUTE_X + 8, BELT_B - 24);
    g.stroke();
    g.lineCap = 'butt';

    // belt brackets
    g.fillStyle = '#7d5a8c';
    for (const y of [BELT_A, BELT_B]) {
      for (const x of [BELT_L + 30, BELT_R - 30]) g.fillRect(x - 3, y + 14, 6, 18);
    }
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.layer, 0, 0, w, h);
    ctx.translate(ox, oy);
    ctx.scale(s, s);

    for (let i = 0; i < 4; i++) this.drawDropper(i);
    this.sign();
    for (let j = 0; j < 4; j++) this.drawMachine(j);
    this.belt(BELT_A, 1);
    this.belt(BELT_B, -1);
    this.drawTruck();
    for (const c of this.candies) this.drawCandy(c);
    this.drawButton();
    if (this.gold) this.drawGold();

    const hint = this.hint();
    if (hint) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 5);
      ctx.strokeStyle = `rgba(255,255,255,${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.ellipse(hint.x, hint.y, hint.r + pulse * 5, hint.r + pulse * 5, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      this.tag(hint.x, hint.y - hint.r - 16, hint.label, '#ffffff', '#5a1a44');
    }
    this.fx.draw(ctx);
  }

  hint() {
    const S = this.S;
    if (S.made < 3) return { x: DROP_BTN.x, y: DROP_BTN.y, r: DROP_BTN.r + 8, label: 'Tap to make candy' };
    if (S.mv[0] || S.lv[1]) return null;
    if (S.cash >= MACHINES[0].buy) return { x: MACHINES[0].x, y: 352, r: 40, label: 'Build it!' };
    return null;
  }

  tag(x, y, text, fg, bg) {
    const { ctx } = this;
    ctx.font = `900 11px ${FONT}`;
    const tw = ctx.measureText(text).width + 16;
    ctx.fillStyle = bg;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    roundRectPath(ctx, x - tw / 2, y - 10, tw, 20, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  sign() {
    const { ctx } = this;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    roundRectPath(ctx, 120, 26, 120, 24, 12);
    ctx.fill();
    ctx.font = `900 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d6336c';
    ctx.fillText('CANDY WORKS', 180, 38.5);
    ctx.fillStyle = '#7d5a8c';
    ctx.fillRect(130, 18, 3, 8);
    ctx.fillRect(227, 18, 3, 8);
  }

  emptySlot(x, y, wd, ht, label, cost, big = '+') {
    const { ctx } = this;
    const can = this.S.cash >= cost;
    ctx.fillStyle = can ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    roundRectPath(ctx, x - wd / 2, y, wd, ht, 12);
    ctx.fill();
    ctx.strokeStyle = can ? '#d6336c' : 'rgba(125,90,140,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = can ? '#d6336c' : 'rgba(110,70,120,0.75)';
    ctx.font = `900 ${big === '+' ? 22 : 16}px ${FONT}`;
    ctx.fillText(big, x, y + ht / 2 - 16);
    ctx.font = `900 11px ${FONT}`;
    ctx.fillText(money(cost), x, y + ht / 2 + 4);
    ctx.font = `800 9px ${FONT}`;
    ctx.fillText(label, x, y + ht / 2 + 19);
  }

  drawDropper(i) {
    const { ctx } = this;
    const x = dropperX(i);
    const d = DROPPERS[i];
    const l = this.S.lv[i];
    if (!l) {
      this.emptySlot(x, 104, 58, 96, 'DROPPER', dropCost(i, 0));
      return;
    }
    const b = this.puff[i];
    // pipe from the ceiling
    ctx.fillStyle = '#c3a9d6';
    ctx.fillRect(x - 5, 22, 10, 90);
    ctx.fillStyle = '#a88bbd';
    ctx.fillRect(x - 8, 60, 16, 6);
    // glass bulb with candy inside
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(x, 134, 26, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 7; k++) {
      const a = k * 2.3;
      ctx.fillStyle = k % 2 ? d.color : d.hi;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 12, 142 + Math.sin(a) * 6 - (k > 3 ? 8 : 0), 6, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, 134, 26, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(x - 10, 124, 6, 3.5, -0.6, 0, TAU);
    ctx.fill();
    // funnel and nozzle
    const gr = ctx.createLinearGradient(x - 22, 0, x + 22, 0);
    gr.addColorStop(0, '#9c7fb3');
    gr.addColorStop(0.5, '#d7c4e6');
    gr.addColorStop(1, '#9c7fb3');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(x - 24, 156);
    ctx.lineTo(x + 24, 156);
    ctx.lineTo(x + 9, 190);
    ctx.lineTo(x - 9, 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = d.color;
    ctx.fillRect(x - 24, 156, 48, 6);
    ctx.fillStyle = '#7d5a8c';
    ctx.beginPath();
    roundRectPath(ctx, x - 8 - b * 2, 188, 16 + b * 4, 12 + b * 3, 3);
    ctx.fill();
    // level badge
    ctx.font = `900 9px ${FONT}`;
    ctx.fillStyle = 'rgba(70,30,70,0.8)';
    ctx.beginPath();
    roundRectPath(ctx, x - 15, 98, 30, 13, 6.5);
    ctx.fill();
    ctx.fillStyle = '#ffe3f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Lv ${l}`, x, 105);
  }

  drawMachine(j) {
    const { ctx } = this;
    const m = MACHINES[j];
    const l = this.S.mv[j];
    const x = m.x;
    if (!l) {
      this.emptySlot(x, 306, 62, 88, 'MACHINE', machCost(j, 0), `×${m.mult}`);
      return;
    }
    const wk = this.work[j];
    const shake = j === 1 ? Math.sin(this.t * 40) * wk * 2 : 0;
    ctx.save();
    ctx.translate(shake, 0);
    const gr = ctx.createLinearGradient(0, 310, 0, 392);
    gr.addColorStop(0, m.hi);
    gr.addColorStop(1, m.color);
    ctx.fillStyle = gr;
    ctx.beginPath();
    roundRectPath(ctx, x - 31, 312, 62, 76, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x, 342, 17, 0, TAU);
    ctx.fill();
    ctx.font = `20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.icon, x, 343);
    ctx.font = `900 10px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`×${machMult(j, l)}`, x, 373);
    // nozzle
    ctx.fillStyle = '#6d4a7c';
    ctx.fillRect(x - 9, 386, 18, 8 + wk * 3);
    ctx.restore();
    // what each machine sprays when a candy passes
    if (wk > 0.05) {
      ctx.globalAlpha = wk;
      if (j === 0) {
        ctx.fillStyle = '#6b3a1f';
        ctx.beginPath();
        ctx.ellipse(x, 398 + (1 - wk) * 6, 4, 6, 0, 0, TAU);
        ctx.fill();
      } else if (j === 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(x - 2.5, 394, 5, 10);
      } else if (j === 3) {
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, 404, 14, Math.PI * (1 + wk), Math.PI * (2 - wk));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.font = `900 9px ${FONT}`;
    ctx.fillStyle = 'rgba(70,30,70,0.8)';
    ctx.beginPath();
    roundRectPath(ctx, x - 15, 299, 30, 13, 6.5);
    ctx.fill();
    ctx.fillStyle = '#ffe3f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Lv ${l}`, x, 306);
  }

  belt(y, dir) {
    const { ctx } = this;
    ctx.fillStyle = '#3d3450';
    ctx.beginPath();
    roundRectPath(ctx, BELT_L - 10, y, BELT_R - BELT_L + 20, 14, 7);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(BELT_L - 4, y + 2, BELT_R - BELT_L + 8, 10);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    const off = ((this.t * BELT_SPEED * dir) % 18 + 18) % 18;
    for (let x = BELT_L - 22 + off; x < BELT_R + 22; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x - 4 * dir, y + 3);
      ctx.lineTo(x + 2 * dir, y + 7);
      ctx.lineTo(x - 4 * dir, y + 11);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#9c8bb0';
    for (const x of [BELT_L - 3, BELT_R + 3]) {
      ctx.beginPath();
      ctx.arc(x, y + 7, 6, 0, TAU);
      ctx.fill();
    }
  }

  drawTruck() {
    const { ctx } = this;
    const b = this.truckBump;
    const y = 484 - b * 3;
    // shadow and wheels
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(92, 586, 86, 7, 0, 0, TAU);
    ctx.fill();
    // heap of candy in the box
    const heap = Math.min(16, 4 + Math.log10(1 + this.S.made) * 3);
    for (let k = 0; k < 11; k++) {
      ctx.fillStyle = DROPPERS[k % 4].color;
      ctx.beginPath();
      ctx.arc(22 + k * 10, y + 4 - heap * Math.sin((k / 10) * Math.PI) * 0.8, 6, 0, TAU);
      ctx.fill();
    }
    // cargo box
    const gr = ctx.createLinearGradient(0, y, 0, y + 74);
    gr.addColorStop(0, '#ff8fbf');
    gr.addColorStop(1, '#e0457b');
    ctx.fillStyle = gr;
    ctx.beginPath();
    roundRectPath(ctx, 12, y, 120, 76, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(12, y + 18, 120, 5);
    ctx.font = `900 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SWEETS', 72, y + 44);
    // cab
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    roundRectPath(ctx, 134, y + 22, 44, 54, 9);
    ctx.fill();
    ctx.fillStyle = '#bfe6ff';
    ctx.beginPath();
    roundRectPath(ctx, 146, y + 30, 26, 18, 4);
    ctx.fill();
    for (const wx of [42, 150]) {
      ctx.fillStyle = '#2b2236';
      ctx.beginPath();
      ctx.arc(wx, 574, 14, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c3a9d6';
      ctx.beginPath();
      ctx.arc(wx, 574, 5, 0, TAU);
      ctx.fill();
    }
  }

  drawButton() {
    const { ctx } = this;
    const { x, y, r } = DROP_BTN;
    const p = this.press;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.55, r * 1.05, r * 0.35, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a3a5c';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, r + 4, r * 0.62, 0, 0, TAU);
    ctx.fill();
    const top = y - 6 + p * 6;
    ctx.fillStyle = '#b3123a';
    ctx.beginPath();
    ctx.ellipse(x, top + 8, r - 2, r * 0.55, 0, 0, TAU);
    ctx.fill();
    const gr = ctx.createRadialGradient(x - 10, top - 10, 4, x, top, r);
    gr.addColorStop(0, '#ff8aa3');
    gr.addColorStop(1, '#ff2d55');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(x, top, r - 2, r * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.font = `900 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('DROP', x, top + 1);
  }

  drawGold() {
    const { ctx } = this;
    const g = this.gold;
    ctx.strokeStyle = 'rgba(120,80,40,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y + 18);
    ctx.quadraticCurveTo(g.x - 6, g.y + 34, g.x + 2, g.y + 48);
    ctx.stroke();
    const glow = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, 40);
    glow.addColorStop(0, 'rgba(255,224,102,0.6)');
    glow.addColorStop(1, 'rgba(255,224,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(g.x - 40, g.y - 40, 80, 80);
    const gr = ctx.createRadialGradient(g.x - 6, g.y - 8, 2, g.x, g.y, 20);
    gr.addColorStop(0, '#fff6c8');
    gr.addColorStop(1, '#e8a90c');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(g.x - 18, g.y + 14);
    ctx.bezierCurveTo(g.x - 20, g.y - 20, g.x + 20, g.y - 20, g.x + 18, g.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.t * 5 + k * 2);
      ctx.fillRect(g.x - 8 + k * 7, g.y - 4 + (k % 2) * 7, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }

  drawCandy(c) {
    const { ctx } = this;
    const d = DROPPERS[c.i];
    const r = CR * (c.n > 1 ? 1 + Math.min(0.35, (c.n - 1) * 0.08) : 1);
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.coat & 8) {
      ctx.fillStyle = MACHINES[3].color;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(-r * 1.65, -r * 0.7);
      ctx.lineTo(-r * 1.65, r * 0.7);
      ctx.closePath();
      ctx.moveTo(r * 0.6, 0);
      ctx.lineTo(r * 1.65, -r * 0.7);
      ctx.lineTo(r * 1.65, r * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    const gr = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    gr.addColorStop(0, d.hi);
    gr.addColorStop(1, d.color);
    ctx.fillStyle = gr;
    ctx.beginPath();
    if (c.i === 1) ctx.ellipse(0, 0, r * 1.2, r * 0.78, 0, 0, TAU);
    else if (c.i === 0) {
      ctx.moveTo(-r, r * 0.8);
      ctx.bezierCurveTo(-r * 1.1, -r * 1.2, r * 1.1, -r * 1.2, r, r * 0.8);
      ctx.closePath();
    } else ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    if (c.i === 2) {
      ctx.save();
      ctx.rotate(c.rot);
      ctx.strokeStyle = '#ff3d5f';
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, (k * TAU) / 3, (k * TAU) / 3 + 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (c.coat & 1) {
      ctx.fillStyle = '#6b3a1f';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.8, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();
    }
    if (c.coat & 2) {
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = SPRINKLES[k % SPRINKLES.length];
        ctx.fillRect(Math.cos(k * 1.9) * r * 0.55 - 1, Math.sin(k * 1.9) * r * 0.45 - r * 0.15, 2.6, 1.6);
      }
    }
    if (c.coat & 4) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.28, r * 0.16, -0.6, 0, TAU);
    ctx.fill();
    if (c.coat & 8) {
      ctx.fillStyle = 'rgba(255,236,170,0.3)';
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export { DROPPERS, MACHINES, rateOf, dropCost, machMult, machCost };
