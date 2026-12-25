// app.js — The Tiny Games: hub, navigation and the shared UI the games use.
import { store, settings, saveSettings, unlockAudio, sfx, haptic, isIOS, isStandalone } from './core.js';
import GolfGame from './golf.js';
import LockGame from './lock.js';
import PopGame from './pop.js';
import InkGame from './ink.js';
import ShotGame from './shot.js';
import StackGame from './stack.js';
import HopGame from './hop.js';
import EchoGame from './echo.js';
import BrickGame from './brick.js';
import MineGame from './mine.js';
import DirtGame from './dirt.js';
import CandyGame from './candy.js';
import SpeedGame from './speed.js';
import BlocksGame from './blocks.js';
import FishGame from './fish.js';
import HoopGame from './hoop.js';
import BowlGame from './bowl.js';
import MathGame from './math.js';
import WordsGame from './words.js';
import PairsGame from './pairs.js';

const $ = (sel) => document.querySelector(sel);
const fmt = (n) => Number(n).toLocaleString('en-US');
const relPar = (d) => (d === 0 ? 'even par' : d > 0 ? `+${d}` : `−${-d}`);
const money = (n) => {
  const u = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];
  let i = 0;
  while (n >= 999.5 && i < u.length - 1) { n /= 1000; i++; }
  return `$${i ? (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) : Math.floor(n)}${u[i]}`;
};
const big = (n) => money(n).slice(1);
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const GAMES = {
  golf: {
    Game: GolfGame,
    best: (b) => (b ? `Best: ${b.strokes} strokes (${relPar(b.strokes - b.par)})` : 'No rounds yet'),
  },
  lock: {
    Game: LockGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · safe ${b.level}` : 'No safes cracked yet'),
  },
  pop: {
    Game: PopGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · stage ${b.stage}` : 'No chains popped yet'),
  },
  ink: {
    Game: InkGame,
    best: (b) => (b && b.levels ? `${b.stars} ★ · ${b.levels}/${b.total} levels` : 'No paths drawn yet'),
  },
  shot: {
    Game: ShotGame,
    best: (b) => (b && b.levels ? `${b.stars} ★ · ${b.levels}/${b.total} levels` : 'No trick shots yet'),
  },
  stack: {
    Game: StackGame,
    best: (b) => (b ? `Best: ${b.score} floors` : 'No towers yet'),
  },
  hop: {
    Game: HopGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · ${fmt(b.height)} m` : 'No climbs yet'),
  },
  echo: {
    Game: EchoGame,
    best: (b) => (b ? `Best: ${b.score} notes in a row` : 'No echoes yet'),
  },
  brick: {
    Game: BrickGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · stage ${b.stage}` : 'No bricks smashed yet'),
  },
  mine: {
    Game: MineGame,
    best: (b) => {
      const k = b && ['hard', 'medium', 'easy'].find((x) => b[x]);
      return k ? `Best: ${mmss(b[k])} on ${k[0].toUpperCase()}${k.slice(1)}` : 'No fields cleared yet';
    },
  },
  dirt: {
    Game: DirtGame,
    best: (b) => (b && b.lifetime >= 1 ? `${money(b.lifetime)} · ${b.found}/${b.total} dirt` : 'No dirt sold yet'),
  },
  candy: {
    Game: CandyGame,
    best: (b) => (b && b.earned >= 1 ? `${money(b.earned)} · ${big(b.made)} candies` : 'No candy made yet'),
  },
  speed: {
    Game: SpeedGame,
    best: (b) => (b && b.dist ? `Best: ${fmt(b.dist)} m · ⚡ ${big(b.speed)}` : 'No runs yet'),
  },
  blocks: {
    Game: BlocksGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · ${fmt(b.lines)} line${b.lines === 1 ? '' : 's'}` : 'No boards played yet'),
  },
  hoop: {
    Game: HoopGame,
    best: (b) => (b ? `Best: ${b.score} · ${b.made} basket${b.made === 1 ? '' : 's'}` : 'No shots yet'),
  },
  bowl: {
    Game: BowlGame,
    best: (b) => (b ? `Best: ${b.score} · ${b.strikes} strike${b.strikes === 1 ? '' : 's'}` : 'No games bowled yet'),
  },
  math: {
    Game: MathGame,
    best: (b) => (b ? `Best: ${b.score} · ${b.streak} in a row` : 'No dashes yet'),
  },
  words: {
    Game: WordsGame,
    best: (b) => (b ? `${b.solved}/${b.total} themes · ${b.stars} ★` : 'No words found yet'),
  },
  pairs: {
    Game: PairsGame,
    best: (b) => (b ? `${b.level}/${b.total} levels · ${b.stars} ★` : 'No pairs found yet'),
  },
  fish: {
    Game: FishGame,
    best: (b) => (b && b.species ? (b.spots ? `${b.species}/${b.total} fish · ${b.spots}/${b.spotTotal} spots` : `Best day: ${money(b.haul)} · ${b.species}/${b.total} fish found`) : 'No fish caught yet'),
  },
};

const hubEl = $('#hub');
const playEl = $('#play');
const stageEl = $('#stage');
const canvas = $('#canvas');
const hudEl = $('#hud');
const controlsEl = $('#controls');
const overlayEl = $('#overlay');
const toastsEl = $('#toasts');

let current = null;

/* ---------- shared UI handed to each game ---------- */
const hud = {
  set(items) {
    hudEl.innerHTML = items
      .map(([id, label, value]) => `<div class="chip" data-id="${id}"><span class="chip-label">${label}</span><span class="chip-value">${value}</span></div>`)
      .join('');
  },
  update(id, value, pulse = false) {
    const chip = hudEl.querySelector(`[data-id="${id}"]`);
    if (!chip) return;
    const el = chip.lastElementChild;
    const v = String(value);
    if (el.textContent === v) return;
    el.textContent = v;
    if (pulse) {
      chip.classList.remove('pulse');
      void chip.offsetWidth;
      chip.classList.add('pulse');
    }
  },
  warn(id, on) {
    const chip = hudEl.querySelector(`[data-id="${id}"]`);
    if (chip) chip.classList.toggle('warn', !!on);
  },
};

function showOverlay({ kicker = '', title = '', text = '', steps = null, html = '', stats = null, badge = '', buttons = [] }) {
  overlayEl.innerHTML = `
    <div class="ov-card scrollable" role="dialog" aria-modal="true" aria-label="${title.replace(/<[^>]+>/g, '')}">
      ${badge ? `<div class="ov-badge">${badge}</div>` : ''}
      ${kicker ? `<div class="ov-kicker">${kicker}</div>` : ''}
      <h2 class="ov-title">${title}</h2>
      ${text ? `<p class="ov-text">${text}</p>` : ''}
      ${steps ? `<ol class="ov-steps">${steps.map((s) => `<li><span>${s}</span></li>`).join('')}</ol>` : ''}
      ${html}
      ${stats ? `<div class="ov-stats">${stats.map(([k, v]) => `<div class="ov-stat"><span>${k}</span><b>${v}</b></div>`).join('')}</div>` : ''}
      <div class="ov-actions"></div>
    </div>`;
  const actions = overlayEl.querySelector('.ov-actions');
  for (const b of buttons) {
    const el = document.createElement('button');
    el.className = b.primary ? 'btn primary' : 'btn';
    el.textContent = b.label;
    el.addEventListener('click', () => {
      sfx.ui();
      haptic('light');
      hideOverlay();
      if (b.action) b.action();
    });
    actions.appendChild(el);
  }
  overlayEl.hidden = false;
  requestAnimationFrame(() => overlayEl.classList.add('show'));
  const primary = actions.querySelector('.primary');
  if (primary && !matchMedia('(pointer: coarse)').matches) primary.focus({ preventScroll: true });
  return overlayEl.querySelector('.ov-card');
}

function hideOverlay() {
  overlayEl.classList.remove('show');
  overlayEl.hidden = true;
  overlayEl.innerHTML = '';
}

function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  toastsEl.appendChild(el);
  while (toastsEl.children.length > 3) toastsEl.firstChild.remove();
  setTimeout(() => el.remove(), 1950);
}

// Size the shared canvas to the stage in device pixels (capped for performance).
function fit() {
  const r = stageEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  const cw = Math.round(w * dpr);
  const ch = Math.round(h * dpr);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  return { w, h, dpr };
}

const env = {
  stage: stageEl,
  canvas,
  controls: controlsEl,
  hud,
  overlay: { show: showOverlay, hide: hideOverlay, get open() { return !overlayEl.hidden; } },
  toast,
  fit,
  sfx,
  haptic,
  store,
  settings,
  saveSettings,
  exit: () => closeGame(),
};

/* ---------- navigation ---------- */
function openGame(id) {
  const def = GAMES[id];
  if (!def || current) return;
  playEl.dataset.theme = id;
  hudEl.innerHTML = '';
  controlsEl.innerHTML = '';
  controlsEl.hidden = true;
  toastsEl.innerHTML = '';
  hideOverlay();
  hubEl.classList.remove('active');
  playEl.classList.add('active');
  current = new def.Game(env);
  current.start();
  history.pushState({ game: id }, '');
}

function closeGame(fromHistory = false) {
  if (!current) return;
  current.destroy();
  current = null;
  hideOverlay();
  controlsEl.innerHTML = '';
  controlsEl.hidden = true;
  playEl.classList.remove('active');
  hubEl.classList.add('active');
  renderBests();
  if (!fromHistory && history.state && history.state.game) {
    skipPop++; // this back() fires popstate later; don't let it close the next game
    history.back();
  }
}

let skipPop = 0;
window.addEventListener('popstate', () => {
  if (skipPop > 0) {
    skipPop--;
    return;
  }
  if (current) {
    sfx.back();
    closeGame(true);
  }
});

$('#backBtn').addEventListener('click', () => {
  sfx.back();
  haptic('light');
  closeGame();
});

for (const card of document.querySelectorAll('.game-card')) {
  card.addEventListener('click', () => {
    sfx.ui();
    haptic('light');
    openGame(card.dataset.game);
  });
}

/* ---------- hub ---------- */
// Filter tabs: All, Arcade, Puzzle and Relax. The choice is remembered.
const KIND = {
  golf: 'sports', lock: 'arcade', pop: 'puzzle', ink: 'puzzle', shot: 'puzzle', stack: 'arcade', hop: 'arcade', echo: 'brain',
  brick: 'arcade', mine: 'puzzle', dirt: 'relax', candy: 'relax', speed: 'arcade', blocks: 'puzzle', fish: 'relax',
  hoop: 'sports', bowl: 'sports', math: 'brain', words: 'brain', pairs: 'brain',
};
function setFilter(cat, animate) {
  if (!document.querySelector(`.hub-tab[data-cat="${cat}"]`)) cat = 'all';
  for (const tab of document.querySelectorAll('.hub-tab')) {
    const on = tab.dataset.cat === cat;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', String(on));
  }
  let i = 0;
  for (const card of document.querySelectorAll('.game-card')) {
    const show = cat === 'all' || KIND[card.dataset.game] === cat;
    card.hidden = !show;
    if (!show) continue;
    card.style.setProperty('--i', animate ? i * 0.6 : i);
    i++;
    if (animate) {
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
    }
  }
  store.set('hubFilter', cat);
}
for (const tab of document.querySelectorAll('.hub-tab')) {
  const cat = tab.dataset.cat;
  const cards = [...document.querySelectorAll('.game-card')];
  tab.querySelector('span').textContent = String(cards.filter((c) => cat === 'all' || KIND[c.dataset.game] === cat).length);
  tab.addEventListener('click', () => {
    if (tab.classList.contains('on')) return;
    sfx.ui();
    haptic('light');
    setFilter(cat, true);
  });
}
setFilter(store.get('hubFilter', 'all'), false);

function renderBests() {
  for (const el of document.querySelectorAll('[data-best]')) {
    const id = el.dataset.best;
    el.textContent = GAMES[id].best(store.get(`best.${id}`, null));
  }
}

function bindToggle(btn, key) {
  const sync = () => btn.setAttribute('aria-pressed', String(!!settings[key]));
  sync();
  btn.addEventListener('click', () => {
    settings[key] = !settings[key];
    saveSettings();
    sync();
    if (key === 'sound') {
      unlockAudio();
      sfx.toggle(settings.sound);
    } else if (settings.haptics) {
      haptic('medium');
    }
  });
}
bindToggle($('#soundToggle'), 'sound');
bindToggle($('#hapticToggle'), 'haptics');

$('#resetScores').addEventListener('click', () => {
  if (!confirm('Reset all high scores and saved progress, including your Dirt Rich yard, Candy Works factory, fish journal and the stars you\u2019ve earned?')) return;
  for (const id of Object.keys(GAMES)) store.remove(`best.${id}`);
  store.remove('ink.progress');
  store.remove('shot.progress');
  store.remove('dirt.save');
  store.remove('candy.save');
  store.remove('speed.save');
  store.remove('blocks.save');
  store.remove('fish.save');
  store.remove('words.progress');
  store.remove('words.last');
  store.remove('pairs.progress');
  renderBests();
  sfx.back();
});

if (isIOS && !isStandalone) $('#installHint').hidden = false;
renderBests();

/* ---------- mobile hardening ---------- */
// Unlock Web Audio on the first gesture (and again after iOS suspends it).
for (const ev of ['pointerdown', 'touchend', 'keydown']) {
  window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
}
// Block pinch-zoom and stray scrolling/bounce outside the scrollable areas.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1 || !e.target.closest('.scrollable')) e.preventDefault();
}, { passive: false });
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest('#play')) e.preventDefault();
});

new ResizeObserver(() => { if (current) current.resize(); }).observe(stageEl);
window.addEventListener('orientationchange', () => setTimeout(() => current && current.resize(), 250));

document.addEventListener('visibilitychange', () => {
  if (!current) return;
  if (document.hidden) current.pause();
  else current.resume();
});
