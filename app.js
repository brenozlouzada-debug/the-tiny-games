// app.js — The Tiny Games: hub, navigation and the shared UI the games use.
import './art.js'; // first, so every emoji any game writes comes out as one of our own drawings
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
// new games
import RainGame from './rain.js';
import BottleGame from './bottle.js';
import MendGame from './mend.js';
import GrooveGame from './groove.js';
import ChimeGame from './chime.js';
import PitchGame from './pitch.js';
import PawsGame from './paws.js';
import ToastGame from './toast.js';
import DodgeGame from './dodge.js';
import JuggleGame from './juggle.js';
import TrafficGame from './traffic.js';
import SortGame from './sort.js';
import RoboGame from './robo.js';
import DuelGame from './duel.js';
import SnowGame from './snow.js';
import AntsGame from './ants.js';
import LanesGame from './lanes.js';
import GuardGame from './guard.js';
import MusicBoxGame from './musicbox.js';
import SpinGame from './spin.js';
import KaleidoGame from './kaleido.js';
import SandGame from './sand.js';
import FireworksGame from './fireworks.js';
import DominoGame from './domino.js';
import OrbitGame from './orbit.js';
import KickGame from './kick.js';
import ArrowGame from './arrow.js';
import ColorSnapGame from './colorsnap.js';
import KoiGame from './koi.js';
import WrapGame from './wrap.js';
import ChessGame from './chess.js';
import EggGame from './egg.js';
import BooGame from './boo.js';
import FryGame from './fries.js';
import PaintBotGame from './paintbot.js';
import PyQuestGame from './pyquest.js';
import SpidersGame from './spiders.js';
import PupsGame from './pups.js';
import CurlGame from './curl.js';
import SkipGame from './skip.js';
import PipesGame from './pipes.js';
import HexGame from './hex.js';
import LeapGame from './leap.js';
// /new games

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
  // new games
  rain: {
    Game: RainGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · combo ${b.combo}` : 'No songs played yet'),
  },
  bottle: {
    Game: BottleGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} levels · ${b.stars} ★` : 'No bottles tuned yet'),
  },
  mend: {
    Game: MendGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} levels · ${b.stars} ★` : 'No tunes mended yet'),
  },
  groove: {
    Game: GrooveGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · ${b.round - 1} beat${b.round === 2 ? '' : 's'}` : 'No beats copied yet'),
  },
  chime: {
    Game: ChimeGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} levels · ${b.stars} ★` : 'No bells rung yet'),
  },
  pitch: {
    Game: PitchGame,
    best: (b) => (b ? `Best: ${b.score * 10} m climbed` : 'No climbs yet'),
  },
  paws: {
    Game: PawsGame,
    best: (b) => (b ? `Best average: ${b.ms} ms` : 'No swats yet'),
  },
  toast: {
    Game: ToastGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · ${b.served} golden` : 'No toast served yet'),
  },
  dodge: {
    Game: DodgeGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · ${b.time} s` : 'No runs yet'),
  },
  juggle: {
    Game: JuggleGame,
    best: (b) => (b ? `Best: ${b.score} bumps · ${b.balls} balls` : 'No shows yet'),
  },
  traffic: {
    Game: TrafficGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} cars through` : 'No shifts yet'),
  },
  sort: {
    Game: SortGame,
    best: (b) => (b ? `Best: ${fmt(b.score)} · ${b.sorted} sorted` : 'Nothing sorted yet'),
  },
  robo: {
    Game: RoboGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} levels · ${b.stars} ★` : 'No programs run yet'),
  },
  duel: {
    Game: DuelGame,
    best: (b) => (b ? `${b.beaten}/6 rivals beaten` : 'No duels yet'),
  },
  snow: {
    Game: SnowGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} yards · ${b.stars} ★` : 'No snowball fights yet'),
  },
  ants: {
    Game: AntsGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} meadows · ${b.stars} ★` : 'No meadows taken yet'),
  },
  lanes: {
    Game: LanesGame,
    best: (b) => (b ? `Best win streak: ${b.streak}` : 'No matches yet'),
  },
  guard: {
    Game: GuardGame,
    best: (b) => (b ? (b.won ? `Garden saved · ${b.lives} veggies left` : `Best: wave ${b.wave}`) : 'No gardens guarded yet'),
  },
  musicbox: {
    Game: MusicBoxGame,
    best: (b) => (b && b.notes ? `${b.songs} song${b.songs === 1 ? '' : 's'} · ${b.notes} notes` : 'No songs written yet'),
  },
  spin: {
    Game: SpinGame,
    best: (b) => (b && b.saved ? `${b.saved} picture${b.saved === 1 ? '' : 's'} in your gallery` : 'Nothing saved yet'),
  },
  kaleido: {
    Game: KaleidoGame,
    best: (b) => (b && b.saved ? `${b.saved} picture${b.saved === 1 ? '' : 's'} in your gallery` : 'Nothing saved yet'),
  },
  sand: {
    Game: SandGame,
    best: (b) => (b && b.grains ? `${fmt(b.grains)} grains poured` : 'The box is empty'),
  },
  fireworks: {
    Game: FireworksGame,
    best: (b) => (b && b.launched ? `${fmt(b.launched)} fireworks launched` : 'No fireworks yet'),
  },
  domino: {
    Game: DominoGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} tables · ${b.stars} ★` : 'No dominoes tipped yet'),
  },
  orbit: {
    Game: OrbitGame,
    best: (b) => (b ? `Best: ${b.score} planet${b.score === 1 ? '' : 's'} · ${b.stars} ★` : 'No orbits yet'),
  },
  kick: {
    Game: KickGame,
    best: (b) => (b ? `Best: ${b.score} points · ${b.goals}/10 goals` : 'No shots taken yet'),
  },
  arrow: {
    Game: ArrowGame,
    best: (b) => (b ? `Best: ${b.score}/100 · ${b.tens} bullseye${b.tens === 1 ? '' : 's'}` : 'No arrows shot yet'),
  },
  colorsnap: {
    Game: ColorSnapGame,
    best: (b) => (b ? `Best: ${b.score} points · ${b.right} right` : 'Not played yet'),
  },
  koi: {
    Game: KoiGame,
    best: (b) => (b ? `${b.koi} koi${b.ponds > 1 ? ` in ${b.ponds} ponds` : ''} · ${b.rate ? `🪙 ${b.rate}/s` : `biggest ${b.big} cm`}` : 'The koi are waiting'),
  },
  wrap: {
    Game: WrapGame,
    best: (b) => (b ? `${fmt(b.total)} popped · fastest sheet ${b.fast.toFixed(1)}s` : 'Nothing popped yet'),
  },
  chess: {
    Game: ChessGame,
    best: (b) => (b ? [b.top ? `Beat ${b.top}` : (b.wins ? `${b.wins} wins` : ''), b.puzzles ? `${b.puzzles}/${b.total} puzzles` : '', b.rush ? `Rush ${b.rush}` : ''].filter(Boolean).join(' · ') || 'Three bots are waiting' : 'Three bots are waiting'),
  },
  egg: {
    Game: EggGame,
    best: (b) => { if (!b || b.rate === undefined) return 'No eggs stolen yet'; const n = (v) => v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : `${Math.floor(v)}`; return `${n(b.rate)} coins/s · ${b.pets} pets · ⚡${n(b.speed)}`; },
  },
  boo: {
    Game: BooGame,
    best: (b) => { if (!b || b.rate === undefined) return 'Nobody scared yet'; const n = (v) => v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : `${Math.floor(v)}`; return `${n(b.rate)} coins/s · ${b.items} prizes · 👻${n(b.scare)}`; },
  },
  fries: {
    Game: FryGame,
    best: (b) => { if (!b) return 'Open the shop… if you dare'; if (b.escaped) return `Escaped after ${b.nights} night${b.nights === 1 ? '' : 's'} · ${fmt(b.coins)} coins`; if (b.won) return `Survived all 5 nights · ${fmt(b.coins)} coins`; if (b.nights !== undefined) return `Best: ${b.nights} of 5 nights · ${fmt(b.coins)} coins`; return `Best: night ${b.night + 1} of 5`; },
  },
  paintbot: {
    Game: PaintBotGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} pictures · ${b.stars} ★` : 'No pictures painted yet'),
  },
  pyquest: {
    Game: PyQuestGame,
    best: (b) => (b && b.lessons ? `${b.lessons}/${b.total} lessons · ${b.stars} ★` : 'No lessons done yet'),
  },
  spiders: {
    Game: SpidersGame,
    best: (b) => (b && b.seen ? `${b.seen}/${b.total} spiders met` : 'Meet 63 real spiders'),
  },
  pups: {
    Game: PupsGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} boxes · ${b.stars} ★` : 'No pups tucked in yet'),
  },
  curl: {
    Game: CurlGame,
    best: (b) => (b && b.played ? `${b.wins} win${b.wins === 1 ? '' : 's'} in ${b.played} game${b.played === 1 ? '' : 's'}` : 'No stones thrown yet'),
  },
  skip: {
    Game: SkipGame,
    best: (b) => (b ? `Best: ${b.skips} skip${b.skips === 1 ? '' : 's'} · ${b.far} m` : 'No stones skipped yet'),
  },
  pipes: {
    Game: PipesGame,
    best: (b) => (b && b.levels ? `${b.levels}/${b.total} gardens · ${b.stars} ★` : 'No gardens watered yet'),
  },
  hex: {
    Game: HexGame,
    best: (b) => (b && b.played ? `${b.wins} win${b.wins === 1 ? '' : 's'} · longest ${b.time.toFixed(1)} s` : 'No tiles dropped yet'),
  },
  leap: {
    Game: LeapGame,
    best: (b) => (b && b.score ? `Best: ${b.score} wall${b.score === 1 ? '' : 's'}` : 'No walls passed yet'),
  },
  // /new games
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

/* ---------- saved progress ---------- */
// Everything a game saves starts with its name (best.golf, golf.save, ...), so one game can be wiped on its own.
// Settings and the menu's chosen tab are not progress, so they stay.
const KEEP = new Set(['settings', 'hubFilter']);
function savedKeys(id) {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('tinygames.')) continue;
      const rest = k.slice('tinygames.'.length);
      if (id ? rest === `best.${id}` || rest.startsWith(`${id}.`) : !KEEP.has(rest)) out.push(k);
    }
  } catch { /* storage blocked: nothing saved */ }
  return out;
}
function clearSaved(id) {
  for (const k of savedKeys(id)) {
    try { localStorage.removeItem(k); } catch { /* ignore */ }
  }
}
const titleOf = (id) => {
  const el = document.querySelector(`.game-card[data-game="${id}"] .card-title`);
  return el ? el.textContent : id;
};
// the first card a game shows when it opens gets a "Reset progress" link, if there's anything saved to reset
let introFor = null;
function addResetLink(card, id) {
  if (!savedKeys(id).length) return;
  const name = titleOf(id);
  const b = document.createElement('button');
  b.className = 'text-btn ov-reset';
  b.textContent = `Reset ${name} progress`;
  b.addEventListener('click', () => {
    if (!confirm(`Start ${name} over from the beginning? Your best score and everything saved in ${name} will be wiped. This can\u2019t be undone.`)) return;
    clearSaved(id);
    sfx.back();
    restartGame(id);
    toast(`Fresh start! Your ${name} progress was reset.`);
  });
  card.appendChild(b);
}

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
  if (introFor && current) {
    addResetLink(overlayEl.querySelector('.ov-card'), introFor);
    introFor = null;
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
  // a sound this copy of core.js doesn't have is skipped instead of stopping the game
  sfx: new Proxy(sfx, { get: (t, k) => (k in t ? t[k] : () => {}) }),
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
  introFor = id;
  current.start();
  introFor = null;
  history.pushState({ game: id }, '');
}

// open a game again from scratch (after its progress was reset), without leaving the game screen
function restartGame(id) {
  const def = GAMES[id];
  if (!def || !current) return;
  current.destroy();
  hudEl.innerHTML = '';
  controlsEl.innerHTML = '';
  controlsEl.hidden = true;
  toastsEl.innerHTML = '';
  hideOverlay();
  current = new def.Game(env);
  current.start();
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
// Filter tabs: All plus one per kind of game. The choice is remembered.
const KIND = {
  golf: 'sports', lock: 'arcade', pop: 'puzzle', ink: 'puzzle', shot: 'puzzle', stack: 'arcade', hop: 'arcade',
  echo: 'brain', brick: 'arcade', mine: 'puzzle', dirt: 'relax', candy: 'relax', speed: 'arcade', blocks: 'puzzle',
  fish: 'relax', hoop: 'sports', bowl: 'sports', math: 'brain', words: 'brain', pairs: 'brain', rain: 'music',
  bottle: 'music', mend: 'music', groove: 'music', chime: 'music', pitch: 'music', paws: 'reflex', toast: 'reflex',
  dodge: 'reflex', juggle: 'reflex', traffic: 'reflex', sort: 'reflex', robo: 'tactics', duel: 'tactics',
  snow: 'tactics', ants: 'tactics', lanes: 'tactics', guard: 'tactics', musicbox: 'create', spin: 'create',
  kaleido: 'create', sand: 'create', fireworks: 'create', domino: 'create', orbit: 'arcade', kick: 'sports',
  arrow: 'sports', colorsnap: 'brain', koi: 'relax', wrap: 'relax', chess: 'tactics', egg: 'arcade', boo: 'reflex',
  fries: 'brain', paintbot: 'brain', pyquest: 'brain', spiders: 'brain', pups: 'puzzle',
  curl: 'sports', skip: 'relax', pipes: 'puzzle', hex: 'arcade', leap: 'reflex',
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
  if (!confirm('Reset ALL your progress in every game? Every best score, saved yard, factory, pond, town, chess game, star and level will be wiped, so every game starts fresh. This can\u2019t be undone.')) return;
  clearSaved(null);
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
