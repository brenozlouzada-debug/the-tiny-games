// fish.js — Reel In
// A fishing day at one of seven spots, from a quiet lake to a lava lake. Hold to aim a cast, let go to throw. Let
// the hook sink (finger up) or reel it in (finger down) to reach the depth you want. When a fish bites, a "!" pops
// up: tap to hook it. Then keep the line tension in the safe band: hold to reel, let go when the fish thrashes.
// Bigger, deeper fish are worth more, and every new kind of fish you find brings the next spot closer.
import { TAU, clamp, lerp, rand, FONT, createLoop, Particles, Shake, roundRectPath } from './core.js';

const W = 360;
const H = 640;
const SURFACE = 196;
const BOTTOM = 1004;
const TIP = { x: 124, y: 104 };
const LAND = { x: 116, y: SURFACE + 6 };   // a hooked fish is reeled to here
const DAY = 120;
const SINK = 45;                          // how fast the hook sinks with your finger up
const EAGER = [1.1, 0.9, 0.7, 0.5, 0.5, 0.45, 0.42, 0.4];       // how readily fish in each zone go for the hook
const ZONES = [
  { top: 216, bot: 300, count: 4 },
  { top: 306, bot: 404, count: 3 },
  { top: 410, bot: 500, count: 3 },
  { top: 508, bot: 590, count: 2 },
  // the deep: below here the view follows the hook down
  { top: 598, bot: 690, count: 2 },
  { top: 698, bot: 790, count: 2 },
  { top: 798, bot: 890, count: 2 },
  { top: 898, bot: 990, count: 2 },
];
const CAM_MAX = BOTTOM + 30 - H; // how far the view can scroll down
const DEEP_Y = 590; // below the first four depths you reel faster
const DIVE = 594; // how deep a fish from the first four depths can dive while you fight it

// Fishing spots. `need` is how many different kinds of fish you must have found (anywhere) to fish there.
const PLACES = [
  {
    id: 'lake', name: 'Willow Lake', icon: '🌿', need: 0, accent: '#8be27e',
    blurb: 'A quiet dock on a freshwater lake.',
    zones: ['Shallows', 'Midwater', 'Deep', 'Abyss', 'Lost caves', 'Cold springs', 'Sinkhole', 'Bottomless deep'],
    sky: [[0, '#ff9e7a', '#ffe1bd'], [0.3, '#58b4ff', '#c4ebff'], [0.7, '#58b4ff', '#c4ebff'], [1, '#43328a', '#ff8a5c']],
    water: ['#3fb0de', '#1f78b4', '#123f7a', '#081638'],
    deep: ['#0a1a32', '#08263a', '#0e0c28', '#040309'], abyss: 'rgba(190,215,255,0.10)',
    floor: '#5a4a3a', rock: '#3c3240', plant: '#2f6b4f', deco: 'weeds',
    shore: 'hills', stand: 'dock', coat: '#ffcf3f', hat: '#2f7a5a',
    rays: 'rgba(255,255,255,0.05)', glare: 'rgba(255,255,255,0.35)', bubble: 'rgba(255,255,255,0.6)',
  },
  {
    id: 'reef', name: 'Coral Reef', icon: '🐠', need: 3, accent: '#ff8fb0', eager: 1.15,
    blurb: 'Warm, clear water full of bright fish.',
    zones: ['Lagoon', 'Reef', 'Drop-off', 'Trench', 'Twilight reef', 'Sea caves', 'Shipwreck', 'Hadal trench'],
    sky: [[0, '#ffa87a', '#ffe6c4'], [0.3, '#2ec4ff', '#c8f6ff'], [0.7, '#2ec4ff', '#c8f6ff'], [1, '#b0407a', '#ffc46b']],
    water: ['#4fe3e0', '#1fb0c8', '#156a9a', '#0a2a5a'],
    deep: ['#0a2048', '#0a1a3a', '#0b1226', '#040712'], abyss: 'rgba(120,200,255,0.12)',
    floor: '#e8d2a0', rock: '#c98aa0', plant: '#2fae7a', deco: 'coral',
    shore: 'palms', stand: 'pier', coat: '#ff7aa8', hat: '#fff1c4',
    rays: 'rgba(255,255,255,0.08)', glare: 'rgba(255,255,255,0.4)', bubble: 'rgba(255,255,255,0.65)',
  },
  {
    id: 'ice', name: 'Frozen Fjord', icon: '❄️', need: 7, accent: '#9fe8ff', ambient: 'snow', aurora: true,
    blurb: 'Icy water under the northern lights.',
    zones: ['Slush', 'Cold water', 'Deep', 'Black ice', 'Glacier caves', 'Frozen wrecks', 'Polar abyss', 'Heart of ice'],
    sky: [[0, '#a8b8e8', '#f4e8ff'], [0.3, '#86b8e8', '#e6f4ff'], [0.62, '#86b8e8', '#e6f4ff'], [1, '#0f1640', '#3f3a7a']],
    water: ['#6fbcd0', '#357f9e', '#1b4566', '#08162c'],
    deep: ['#0a2234', '#081a2c', '#050e1e', '#071a2c'], abyss: 'rgba(150,230,255,0.24)',
    floor: '#34404e', rock: '#252e3a', plant: '#bfe8ff', deco: 'ice',
    shore: 'peaks', stand: 'ice', coat: '#e8505a', hat: '#3f6fd0',
    rays: 'rgba(220,245,255,0.06)', glare: 'rgba(235,250,255,0.45)', bubble: 'rgba(230,248,255,0.6)',
  },
  {
    id: 'swamp', name: 'Misty Swamp', icon: '🐸', need: 12, accent: '#c6ff5a', ambient: 'fireflies',
    blurb: 'Murky water, twisted roots and old monsters.',
    zones: ['Lily pads', 'Murk', 'Roots', 'Sunken hollow', 'Peat bog', 'Sunken temple', 'Tar pits', 'Witch\u2019s well'],
    sky: [[0, '#c9a27a', '#eadcae'], [0.3, '#93b8a0', '#dceac6'], [0.7, '#93b8a0', '#dceac6'], [1, '#3a2a4a', '#c46a4a']],
    water: ['#6a8a4a', '#40603a', '#24382a', '#0e1812'],
    deep: ['#151a0c', '#0b1a14', '#0a0806', '#0f0a18'], abyss: 'rgba(190,255,90,0.14)',
    floor: '#3a3020', rock: '#2a2418', plant: '#55752f', deco: 'roots',
    shore: 'cypress', stand: 'boardwalk', coat: '#8fae5a', hat: '#6a4a2a',
    rays: 'rgba(230,255,200,0.04)', glare: 'rgba(230,245,210,0.3)', bubble: 'rgba(220,240,200,0.5)',
  },
  {
    id: 'sea', name: 'Open Sea', icon: '⛵', need: 18, accent: '#66c0ff',
    blurb: 'Big, strong fish far out from shore.',
    zones: ['Surface', 'Open water', 'Deep blue', 'Midnight zone', 'Abyssal plain', 'Smoker vents', 'Hadal zone', 'Great rift'],
    sky: [[0, '#ff8f6a', '#ffd9b0'], [0.3, '#3f9cff', '#c4e6ff'], [0.7, '#3f9cff', '#c4e6ff'], [1, '#2f2a6a', '#ff7a5a']],
    water: ['#2f8fd0', '#1a5fa8', '#0f3270', '#040c26'],
    deep: ['#040a1e', '#100a0c', '#03061a', '#020308'], abyss: 'rgba(255,130,70,0.14)',
    floor: '#4a4a5a', rock: '#2c2c3c', plant: '#3a6a44', deco: 'kelp',
    shore: 'horizon', stand: 'boat', coat: '#ffcf3f', hat: '#1f4a8a',
    rays: 'rgba(255,255,255,0.05)', glare: 'rgba(255,255,255,0.35)', bubble: 'rgba(255,255,255,0.55)',
  },
  {
    id: 'lava', name: 'Lava Lake', icon: '🌋', need: 25, accent: '#ff8a3a', ambient: 'embers', sun: 'haze',
    blurb: 'Fireproof fish swim in glowing lava.',
    zones: ['Embers', 'Magma', 'Core', 'Inferno', 'Obsidian caves', 'Sulfur springs', 'Mantle', 'Dragon\u2019s heart'],
    sky: [[0, '#3a1420', '#b8481f'], [0.5, '#4a1a1a', '#e0601f'], [1, '#1a0a14', '#8a2a1a']],
    water: ['#ff8a2a', '#c8401a', '#6a1810', '#1f0606'],
    deep: ['#180508', '#1e1406', '#2a0804', '#3a0a04'], abyss: 'rgba(255,90,30,0.36)',
    floor: '#1a0a0a', rock: '#2e1616', plant: '#ff7a1a', deco: 'lava',
    shore: 'volcano', stand: 'rock', coat: '#c8ccd4', hat: '#8a8f99',
    rays: 'rgba(255,230,140,0.06)', glare: 'rgba(255,230,150,0.5)', bubble: 'rgba(255,210,110,0.75)',
  },
  {
    id: 'moon', name: 'Moon Pool', icon: '🌙', need: 33, accent: '#c58cff', ambient: 'stars', sun: 'moon', night: true,
    blurb: 'A magic pond where it is always night.',
    zones: ['Moonlight', 'Starwater', 'Nebula', 'Void', 'Stardust', 'Comet tail', 'Black hole', 'Edge of dreams'],
    sky: [[0, '#0f0a2a', '#3a2a6a'], [0.5, '#140f3a', '#4a3a8a'], [1, '#0a0620', '#2a1a5a']],
    water: ['#4a58b8', '#2a3484', '#171d56', '#070922'],
    deep: ['#0d0b2a', '#0a1030', '#030208', '#160a2e'], abyss: 'rgba(200,140,255,0.26)',
    floor: '#1a1a3a', rock: '#12122a', plant: '#8a7aff', deco: 'crystals',
    shore: 'isles', stand: 'lantern', coat: '#8a7aff', hat: '#ffd23f',
    rays: 'rgba(210,215,255,0.05)', glare: 'rgba(210,220,255,0.35)', bubble: 'rgba(210,225,255,0.6)',
  },
];

// Twelve fish per spot, three per depth zone. `w` is how common a fish is within its zone, `str` how hard it fights.
// Looks: tall, slim, eel, squid, shark, sail, wings, sword, spikes, whiskers, angler (a glowing lure), ring (like a
// planet), crown, flame, clear, rainbow, plus stripes / band / spots / belly colors and a glow color.
const SPECIES = {
  lake: [
    { name: 'Minnow', zone: 0, value: 3, kg: [0.05, 0.2], len: 18, color: '#b9c6d0', fin: '#8fa3b3', w: 10, str: 0.15 },
    { name: 'Sunfish', zone: 0, value: 6, kg: [0.2, 0.7], len: 24, color: '#ffb84d', fin: '#e07a2e', w: 6, str: 0.25, tall: true },
    { name: 'Perch', zone: 0, value: 9, kg: [0.3, 1.2], len: 27, color: '#a3cf5f', fin: '#e8663d', w: 4, str: 0.32, stripes: '#4f7a2a' },
    { name: 'Bass', zone: 1, value: 16, kg: [1, 3], len: 34, color: '#73a04c', fin: '#4a6e2f', w: 8, str: 0.45 },
    { name: 'Rainbow trout', zone: 1, value: 24, kg: [0.8, 2.5], len: 34, color: '#d9ccdb', fin: '#9f8ca3', w: 5, str: 0.5, band: '#ff7aa8' },
    { name: 'Pike', zone: 1, value: 38, kg: [2, 7], len: 46, color: '#93b062', fin: '#5f7d3a', w: 3, str: 0.62, spots: '#e8f0c8' },
    { name: 'Catfish', zone: 2, value: 55, kg: [3, 14], len: 46, color: '#8a6d5a', fin: '#5e4637', w: 6, str: 0.68, whiskers: true },
    { name: 'Eel', zone: 2, value: 70, kg: [1, 4], len: 56, color: '#56656f', fin: '#3a4650', w: 4, str: 0.74, eel: true },
    { name: 'Sturgeon', zone: 2, value: 130, kg: [10, 40], len: 62, color: '#8796a2', fin: '#5b6873', w: 1.6, str: 0.85, spots: '#c9d3db' },
    { name: 'Lanternfish', zone: 3, value: 190, kg: [0.4, 1.5], len: 26, color: '#2d3a58', fin: '#1d2640', w: 4, str: 0.7, glow: '#6ff7ff' },
    { name: 'Anglerfish', zone: 3, value: 320, kg: [2, 9], len: 40, color: '#45343f', fin: '#2e222a', w: 2, str: 0.9, glow: '#ffe066', angler: true },
    { name: 'Moonfish', zone: 3, value: 900, kg: [6, 20], len: 52, color: '#e2e8ff', fin: '#aab8ff', w: 0.5, str: 1, glow: '#d6deff', tall: true },
    // the deep
    { name: 'Blind cavefish', zone: 4, value: 240, kg: [0.2, 0.8], len: 24, color: '#f2d6d6', fin: '#d9b3b3', w: 6, str: 0.74, clear: true },
    { name: 'Cave eel', zone: 4, value: 360, kg: [1, 5], len: 58, color: '#7a6f8a', fin: '#5a5068', w: 4, str: 0.8, eel: true, spots: '#c8c0d8' },
    { name: 'Crystal shiner', zone: 4, value: 680, kg: [0.1, 0.5], len: 26, color: '#bfe8ff', fin: '#8fd0ff', w: 1.6, str: 0.88, clear: true, glow: '#bfe8ff', band: '#ffffff' },
    { name: 'Spring trout', zone: 5, value: 400, kg: [1, 4], len: 38, color: '#9ab8d0', fin: '#6f8fa8', w: 6, str: 0.78, band: '#ff9ab8', spots: '#ffffff' },
    { name: 'Stone catfish', zone: 5, value: 600, kg: [5, 20], len: 50, color: '#6a6a72', fin: '#4a4a52', w: 3.5, str: 0.85, whiskers: true, spots: '#9a9aa8' },
    { name: 'Silver sturgeon', zone: 5, value: 1200, kg: [20, 80], len: 66, color: '#c8d4e0', fin: '#93a3b3', w: 1.4, str: 0.92, sword: true, spots: '#ffffff' },
    { name: 'Ghost carp', zone: 6, value: 650, kg: [3, 12], len: 44, color: '#e8f0ff', fin: '#b8c8f0', w: 5, str: 0.82, tall: true, clear: true, glow: '#e8f0ff' },
    { name: 'Pit viper eel', zone: 6, value: 950, kg: [2, 8], len: 62, color: '#3a4a2a', fin: '#2a3a1f', w: 3, str: 0.88, eel: true, band: '#c8e060', glow: '#c8e060' },
    { name: 'Old Ironjaw', zone: 6, value: 2100, kg: [40, 120], len: 68, color: '#5a5f66', fin: '#3f444a', w: 1, str: 0.96, tall: true, whiskers: true, spots: '#8a9098' },
    { name: 'Pale lantern', zone: 7, value: 1100, kg: [0.5, 2], len: 30, color: '#2d3a58', fin: '#1d2640', w: 4, str: 0.85, tall: true, glow: '#e8f0ff', spots: '#e8f0ff' },
    { name: 'Abyss angler', zone: 7, value: 1700, kg: [4, 14], len: 46, color: '#2a2440', fin: '#1c1830', w: 2, str: 0.92, angler: true, glow: '#7af0ff' },
    { name: 'The Lake Lord', zone: 7, value: 5000, kg: [80, 200], len: 70, color: '#3f5a4a', fin: '#2a3f33', w: 0.4, str: 1, tall: true, whiskers: true, crown: true, glow: '#8be27e', spots: '#c8f0a8' },
  ],
  reef: [
    { name: 'Clownfish', zone: 0, value: 8, kg: [0.1, 0.3], len: 20, color: '#ff8a3d', fin: '#e8661a', w: 10, str: 0.2, stripes: '#ffffff' },
    { name: 'Blue tang', zone: 0, value: 12, kg: [0.2, 0.6], len: 24, color: '#3b7dff', fin: '#ffd23f', w: 6, str: 0.28, tall: true },
    { name: 'Butterflyfish', zone: 0, value: 17, kg: [0.1, 0.4], len: 22, color: '#ffe14d', fin: '#ffb03a', w: 4, str: 0.3, tall: true, band: '#2b2b38' },
    { name: 'Parrotfish', zone: 1, value: 28, kg: [1, 4], len: 36, color: '#3fd6b0', fin: '#ff7ab8', w: 8, str: 0.45, spots: '#ffb8e0' },
    { name: 'Pufferfish', zone: 1, value: 38, kg: [0.5, 2], len: 26, color: '#e8d27a', fin: '#b89a4a', w: 5, str: 0.4, tall: true, spikes: true, spots: '#6b5a2a' },
    { name: 'Lionfish', zone: 1, value: 55, kg: [0.4, 1.2], len: 30, color: '#e85a3a', fin: '#f7c8b0', w: 3, str: 0.55, stripes: '#fff1e8', spikes: true },
    { name: 'Grouper', zone: 2, value: 80, kg: [5, 25], len: 52, color: '#7a5a48', fin: '#5a3f30', w: 6, str: 0.7, tall: true, spots: '#c9a38a' },
    { name: 'Barracuda', zone: 2, value: 100, kg: [3, 12], len: 58, color: '#b8c4cc', fin: '#7f8c95', w: 4, str: 0.78, slim: true, spots: '#3f4a52' },
    { name: 'Moray eel', zone: 2, value: 180, kg: [2, 15], len: 60, color: '#6b8f3a', fin: '#4a6628', w: 1.6, str: 0.85, eel: true, spots: '#c8d860' },
    { name: 'Lanternshark', zone: 3, value: 250, kg: [0.5, 2], len: 38, color: '#2a2f4a', fin: '#1d2138', w: 4, str: 0.75, shark: true, glow: '#7fd2ff' },
    { name: 'Gulper eel', zone: 3, value: 420, kg: [1, 3], len: 60, color: '#1f1a2e', fin: '#141020', w: 2, str: 0.9, eel: true, glow: '#ff5ad1' },
    { name: 'Rainbow queen', zone: 3, value: 1300, kg: [3, 10], len: 46, color: '#ffffff', fin: '#ffd0ff', w: 0.5, str: 1, tall: true, rainbow: true, glow: '#ffd0ff', crown: true },
    // the deep
    { name: 'Squirrelfish', zone: 4, value: 320, kg: [0.2, 1], len: 28, color: '#ff5a4a', fin: '#ff9a8a', w: 6, str: 0.74, spots: '#ffd0c0' },
    { name: 'Batfish', zone: 4, value: 490, kg: [1, 4], len: 40, color: '#5a5a6a', fin: '#3f3f4f', w: 4, str: 0.8, tall: true, sail: true, stripes: '#d8d8e0' },
    { name: 'Leafy dragon', zone: 4, value: 920, kg: [0.2, 0.8], len: 44, color: '#c8b84a', fin: '#ffb03a', w: 1.6, str: 0.88, slim: true, sail: true, spots: '#7a8a2a' },
    { name: 'Cave sweeper', zone: 5, value: 540, kg: [0.2, 0.8], len: 26, color: '#d8a06a', fin: '#b87a4a', w: 6, str: 0.78, tall: true },
    { name: 'Ribbon eel', zone: 5, value: 810, kg: [0.5, 2], len: 60, color: '#3b7dff', fin: '#ffe14d', w: 3.5, str: 0.85, eel: true, band: '#ffe14d' },
    { name: 'Coelacanth', zone: 5, value: 1600, kg: [40, 90], len: 62, color: '#3f4f7a', fin: '#2a3658', w: 1.4, str: 0.92, tall: true, spots: '#c8d0f0' },
    { name: 'Wreck snapper', zone: 6, value: 880, kg: [2, 8], len: 42, color: '#c0504a', fin: '#903a36', w: 5, str: 0.82, tall: true, stripes: '#ffb0a8' },
    { name: 'Goliath grouper', zone: 6, value: 1300, kg: [100, 300], len: 74, color: '#6a5a48', fin: '#4a3f32', w: 3, str: 0.88, tall: true, spots: '#a89070' },
    { name: 'Doubloon fish', zone: 6, value: 2850, kg: [2, 6], len: 38, color: '#ffcf3a', fin: '#e0a020', w: 1, str: 0.96, tall: true, ring: true, glow: '#ffe066', spots: '#fff0a8' },
    { name: 'Snailfish', zone: 7, value: 1500, kg: [0.3, 1.5], len: 30, color: '#f0d0e0', fin: '#d8b0c8', w: 4, str: 0.85, clear: true, glow: '#ffd0e8' },
    { name: 'Fangtooth', zone: 7, value: 2300, kg: [0.5, 2], len: 34, color: '#2a1f2a', fin: '#1a141a', w: 2, str: 0.92, spikes: true, angler: true, glow: '#ff5a5a' },
    { name: 'Coral emperor', zone: 7, value: 6750, kg: [10, 40], len: 60, color: '#ffffff', fin: '#ffd0ff', w: 0.4, str: 1, tall: true, sail: true, rainbow: true, crown: true, glow: '#ffd0ff' },
  ],
  ice: [
    { name: 'Smelt', zone: 0, value: 10, kg: [0.03, 0.12], len: 18, color: '#cfe3ec', fin: '#9db8c6', w: 10, str: 0.2, band: '#7fc0e0' },
    { name: 'Whitefish', zone: 0, value: 15, kg: [0.5, 2], len: 28, color: '#e8eef2', fin: '#b3c2cc', w: 6, str: 0.3 },
    { name: 'Grayling', zone: 0, value: 22, kg: [0.3, 1.5], len: 30, color: '#9aa8b8', fin: '#c77dff', w: 4, str: 0.38, sail: true, spots: '#4a5568' },
    { name: 'Arctic char', zone: 1, value: 36, kg: [1, 5], len: 36, color: '#7f909e', fin: '#ff7a4d', w: 8, str: 0.5, belly: '#ff7a4d', spots: '#ffd0b8' },
    { name: 'Lake trout', zone: 1, value: 48, kg: [2, 10], len: 44, color: '#6f8090', fin: '#556372', w: 5, str: 0.58, spots: '#e0e8ee' },
    { name: 'Burbot', zone: 1, value: 68, kg: [1, 6], len: 50, color: '#7a6a4a', fin: '#5a4c32', w: 3, str: 0.65, slim: true, whiskers: true, spots: '#4a3f2a' },
    { name: 'Arctic cod', zone: 2, value: 95, kg: [1, 4], len: 40, color: '#a89f86', fin: '#7d745e', w: 6, str: 0.66, whiskers: true },
    { name: 'Icefish', zone: 2, value: 130, kg: [0.5, 2], len: 38, color: '#dff6ff', fin: '#bfe8ff', w: 4, str: 0.7, clear: true, glow: '#bfe8ff' },
    { name: 'Greenland shark', zone: 2, value: 280, kg: [60, 250], len: 70, color: '#5a6670', fin: '#414b54', w: 1.6, str: 0.95, shark: true },
    { name: 'Aurora eel', zone: 3, value: 340, kg: [1, 5], len: 58, color: '#2a3a5a', fin: '#1f2a44', w: 4, str: 0.8, eel: true, glow: '#7affc4', band: '#7affc4' },
    { name: 'Snowflake fish', zone: 3, value: 560, kg: [0.5, 2], len: 30, color: '#ffffff', fin: '#cfeeff', w: 2, str: 0.85, tall: true, spikes: true, glow: '#bfe8ff' },
    { name: 'Glacier king', zone: 3, value: 1800, kg: [20, 60], len: 60, color: '#bfe8ff', fin: '#8fd0ff', w: 0.5, str: 1, sail: true, glow: '#e8fbff', crown: true },
    // the deep
    { name: 'Frost goby', zone: 4, value: 430, kg: [0.05, 0.3], len: 22, color: '#cfe8ff', fin: '#9fc8e8', w: 6, str: 0.74, spots: '#ffffff' },
    { name: 'Glacier char', zone: 4, value: 650, kg: [2, 8], len: 44, color: '#7f909e', fin: '#ff9a6a', w: 4, str: 0.8, belly: '#ff9a6a', spots: '#ffffff' },
    { name: 'Narwhal fish', zone: 4, value: 1200, kg: [30, 90], len: 66, color: '#c8d0dc', fin: '#8a98a8', w: 1.6, str: 0.88, sword: true, spots: '#6a7a8a' },
    { name: 'Rusty cod', zone: 5, value: 720, kg: [2, 8], len: 42, color: '#a8704a', fin: '#7a4f32', w: 6, str: 0.78, whiskers: true, spots: '#d8a07a' },
    { name: 'Polar eel', zone: 5, value: 1100, kg: [1, 5], len: 60, color: '#e8f4ff', fin: '#bfe0f0', w: 3.5, str: 0.85, eel: true, glow: '#bfe8ff' },
    { name: 'Walrus fish', zone: 5, value: 2150, kg: [60, 180], len: 64, color: '#8a6a5a', fin: '#6a4f42', w: 1.4, str: 0.92, tall: true, whiskers: true, belly: '#c8a890' },
    { name: 'Ice angler', zone: 6, value: 1150, kg: [2, 9], len: 42, color: '#2a3a5a', fin: '#1f2a44', w: 5, str: 0.82, angler: true, glow: '#bfe8ff' },
    { name: 'Frostbite shark', zone: 6, value: 1700, kg: [80, 250], len: 72, color: '#a8c8e0', fin: '#7aa0c0', w: 3, str: 0.88, shark: true, belly: '#f0f8ff' },
    { name: 'Diamond fish', zone: 6, value: 3800, kg: [1, 4], len: 32, color: '#e8fbff', fin: '#bfe8ff', w: 1, str: 0.96, tall: true, clear: true, spikes: true, glow: '#ffffff' },
    { name: 'Frozen lantern', zone: 7, value: 2000, kg: [0.5, 2], len: 30, color: '#1f2a44', fin: '#141c30', w: 4, str: 0.85, tall: true, glow: '#7affc4', spots: '#7affc4' },
    { name: 'Polar squid', zone: 7, value: 3050, kg: [20, 80], len: 62, color: '#e8f4ff', fin: '#bfe0f0', w: 2, str: 0.92, squid: true, glow: '#bfe8ff' },
    { name: 'Winter emperor', zone: 7, value: 9000, kg: [40, 120], len: 66, color: '#ffffff', fin: '#8fd0ff', w: 0.4, str: 1, sail: true, crown: true, glow: '#e8fbff', band: '#8fd0ff' },
  ],
  swamp: [
    { name: 'Bluegill', zone: 0, value: 14, kg: [0.1, 0.5], len: 22, color: '#5f8fb0', fin: '#2c4a66', w: 10, str: 0.25, tall: true, belly: '#ffb84d' },
    { name: 'Crappie', zone: 0, value: 20, kg: [0.2, 1], len: 26, color: '#c8d0b8', fin: '#8a9478', w: 6, str: 0.3, tall: true, spots: '#4a5a3a' },
    { name: 'Mudskipper', zone: 0, value: 28, kg: [0.02, 0.1], len: 20, color: '#8a7a5a', fin: '#5f523a', w: 4, str: 0.3, spots: '#4a3f2a' },
    { name: 'Bowfin', zone: 1, value: 46, kg: [1, 5], len: 44, color: '#5f6b3f', fin: '#3f4a28', w: 8, str: 0.55 },
    { name: 'Spotted gar', zone: 1, value: 64, kg: [1, 4], len: 56, color: '#8f9a6a', fin: '#5f6a3f', w: 5, str: 0.6, slim: true, sword: true, spots: '#3a3f2a' },
    { name: 'Snakehead', zone: 1, value: 92, kg: [2, 8], len: 50, color: '#5a5040', fin: '#3a3228', w: 3, str: 0.7, slim: true, spots: '#2a241c' },
    { name: 'Paddlefish', zone: 2, value: 120, kg: [10, 40], len: 58, color: '#8a9aa0', fin: '#5f6d74', w: 6, str: 0.72, sword: true },
    { name: 'Electric eel', zone: 2, value: 160, kg: [5, 20], len: 60, color: '#4a4a3a', fin: '#33332a', w: 4, str: 0.8, eel: true, glow: '#ffe94a', band: '#ffe94a' },
    { name: 'Alligator gar', zone: 2, value: 300, kg: [30, 100], len: 72, color: '#6f7a5a', fin: '#4a5238', w: 1.6, str: 0.95, sword: true, spots: '#3f4430' },
    { name: 'Bog lantern', zone: 3, value: 330, kg: [0.3, 1.5], len: 26, color: '#2a3a1f', fin: '#1f2a16', w: 4, str: 0.75, tall: true, glow: '#c6ff5a' },
    { name: 'Swamp angler', zone: 3, value: 560, kg: [2, 9], len: 40, color: '#3f3a2a', fin: '#2a261c', w: 2, str: 0.9, angler: true, glow: '#9dff6a' },
    { name: 'Old Mossback', zone: 3, value: 2400, kg: [30, 90], len: 64, color: '#5a7a3a', fin: '#3f5a28', w: 0.5, str: 1, tall: true, whiskers: true, spots: '#9dbf5a', glow: '#c6ff5a', crown: true },
    // the deep
    { name: 'Peat loach', zone: 4, value: 530, kg: [0.1, 0.5], len: 30, color: '#6a5a3a', fin: '#4a3f28', w: 6, str: 0.74, slim: true, whiskers: true, spots: '#3a3020' },
    { name: 'Mud puffer', zone: 4, value: 790, kg: [0.5, 2], len: 28, color: '#7a6a4a', fin: '#5a4c32', w: 4, str: 0.8, tall: true, spikes: true, spots: '#4a3f2a' },
    { name: 'Croc gar', zone: 4, value: 1500, kg: [30, 120], len: 76, color: '#5f6a4a', fin: '#3f4a30', w: 1.6, str: 0.88, slim: true, sword: true, spots: '#2a3020' },
    { name: 'Temple carp', zone: 5, value: 880, kg: [3, 12], len: 44, color: '#d8a03a', fin: '#b07a20', w: 6, str: 0.78, tall: true, spots: '#ff6a3a' },
    { name: 'Jade eel', zone: 5, value: 1300, kg: [1, 5], len: 60, color: '#3fae74', fin: '#2a7a50', w: 3.5, str: 0.85, eel: true, glow: '#9dff6a' },
    { name: 'Idol fish', zone: 5, value: 2650, kg: [3, 10], len: 40, color: '#c8a03a', fin: '#8a6a20', w: 1.4, str: 0.92, tall: true, ring: true, glow: '#ffe066' },
    { name: 'Tar catfish', zone: 6, value: 1450, kg: [10, 40], len: 54, color: '#2a2420', fin: '#1a1612', w: 5, str: 0.82, whiskers: true, spots: '#5a5040' },
    { name: 'Bubble angler', zone: 6, value: 2100, kg: [2, 9], len: 42, color: '#3a2f1f', fin: '#2a2016', w: 3, str: 0.88, angler: true, glow: '#c6ff5a' },
    { name: 'Mire shark', zone: 6, value: 4600, kg: [60, 200], len: 72, color: '#4a4a2a', fin: '#33331c', w: 1, str: 0.96, shark: true, glow: '#9dff6a', spots: '#9dff6a' },
    { name: 'Witchfin', zone: 7, value: 2400, kg: [1, 4], len: 38, color: '#5a2a6a', fin: '#3f1c4a', w: 4, str: 0.85, sail: true, glow: '#c77dff' },
    { name: 'Hex eel', zone: 7, value: 3750, kg: [3, 12], len: 66, color: '#2a1a3a', fin: '#1c1028', w: 2, str: 0.92, eel: true, glow: '#c6ff5a', band: '#c6ff5a' },
    { name: 'Swamp queen', zone: 7, value: 11000, kg: [60, 160], len: 66, color: '#4a7a3a', fin: '#33552a', w: 0.4, str: 1, tall: true, whiskers: true, crown: true, glow: '#c6ff5a', spots: '#c6ff5a' },
  ],
  sea: [
    { name: 'Sardine', zone: 0, value: 18, kg: [0.05, 0.2], len: 18, color: '#b9cfe0', fin: '#6f8ca8', w: 10, str: 0.2, band: '#3f6f9a' },
    { name: 'Mackerel', zone: 0, value: 28, kg: [0.3, 1.5], len: 30, color: '#5fa0b0', fin: '#2f6a7a', w: 6, str: 0.35, stripes: '#1f4f66' },
    { name: 'Flying fish', zone: 0, value: 42, kg: [0.2, 1], len: 28, color: '#7fb8ff', fin: '#cfe8ff', w: 4, str: 0.35, wings: true },
    { name: 'Red snapper', zone: 1, value: 62, kg: [1, 6], len: 40, color: '#e85a4a', fin: '#c03a2a', w: 8, str: 0.55, tall: true },
    { name: 'Mahi-mahi', zone: 1, value: 90, kg: [3, 15], len: 50, color: '#5fd06a', fin: '#2fa0ff', w: 5, str: 0.65, sail: true, belly: '#ffd23f' },
    { name: 'Tuna', zone: 1, value: 150, kg: [20, 90], len: 58, color: '#2f4a6a', fin: '#ffd23f', w: 3, str: 0.8, belly: '#c8d4e0' },
    { name: 'Halibut', zone: 2, value: 180, kg: [10, 60], len: 56, color: '#8a7a6a', fin: '#6a5c4e', w: 6, str: 0.75, tall: true, spots: '#5a4f42' },
    { name: 'Swordfish', zone: 2, value: 280, kg: [40, 150], len: 70, color: '#4a5a7a', fin: '#33405a', w: 4, str: 0.9, sword: true, belly: '#c8d0dc' },
    { name: 'Blue shark', zone: 2, value: 500, kg: [60, 200], len: 74, color: '#3f6fb0', fin: '#2f5590', w: 1.6, str: 1, shark: true, belly: '#e8eef6' },
    { name: 'Oarfish', zone: 3, value: 560, kg: [20, 100], len: 76, color: '#d8dde8', fin: '#ff5a6a', w: 4, str: 0.85, eel: true, sail: true },
    { name: 'Giant squid', zone: 3, value: 950, kg: [50, 200], len: 62, color: '#c0504a', fin: '#9a3a36', w: 2, str: 1, squid: true },
    { name: 'Kraken', zone: 3, value: 4200, kg: [200, 600], len: 76, color: '#7a2a4a', fin: '#5a1a36', w: 0.5, str: 1.05, squid: true, glow: '#ff6ad5', crown: true },
    // the deep
    { name: 'Hatchetfish', zone: 4, value: 860, kg: [0.05, 0.2], len: 22, color: '#c8d0dc', fin: '#8a98a8', w: 6, str: 0.74, tall: true, glow: '#7af0ff' },
    { name: 'Viperfish', zone: 4, value: 1300, kg: [0.2, 1], len: 34, color: '#2a3a4a', fin: '#1c2833', w: 4, str: 0.8, slim: true, spikes: true, glow: '#7af0ff' },
    { name: 'Frilled shark', zone: 4, value: 2450, kg: [10, 40], len: 70, color: '#5a4a3a', fin: '#3f3328', w: 1.6, str: 0.88, shark: true, slim: true, spots: '#c8a890' },
    { name: 'Vent fish', zone: 5, value: 1450, kg: [1, 4], len: 34, color: '#e0d0c0', fin: '#b8a890', w: 6, str: 0.78, spots: '#ff9a6a' },
    { name: 'Vent eel', zone: 5, value: 2150, kg: [2, 8], len: 62, color: '#c0504a', fin: '#8a3430', w: 3.5, str: 0.85, eel: true, glow: '#ff9a4a' },
    { name: 'Sulfur shark', zone: 5, value: 4300, kg: [80, 250], len: 74, color: '#c8b84a', fin: '#9a8a30', w: 1.4, str: 0.92, shark: true, glow: '#ffe14d', belly: '#fff0a8' },
    { name: 'Barreleye', zone: 6, value: 2350, kg: [0.1, 0.5], len: 30, color: '#3a4a5a', fin: '#2a3644', w: 5, str: 0.82, tall: true, clear: true, glow: '#7affc4' },
    { name: 'Ghost shark', zone: 6, value: 3400, kg: [20, 60], len: 66, color: '#d8e0f0', fin: '#a8b8d0', w: 3, str: 0.88, shark: true, clear: true, glow: '#e8f0ff' },
    { name: 'Megamouth', zone: 6, value: 7550, kg: [300, 900], len: 78, color: '#5a5a6a', fin: '#3f3f4f', w: 1, str: 0.96, shark: true, tall: true, belly: '#c8c8d8' },
    { name: 'Rift angler', zone: 7, value: 3950, kg: [3, 12], len: 46, color: '#1a1430', fin: '#100c20', w: 4, str: 0.85, angler: true, glow: '#7af0ff', spots: '#7af0ff' },
    { name: 'Colossal squid', zone: 7, value: 6100, kg: [300, 700], len: 78, color: '#8a2a3a', fin: '#5a1a26', w: 2, str: 0.92, squid: true, glow: '#ff6ad5' },
    { name: 'Leviathan', zone: 7, value: 18000, kg: [800, 2000], len: 80, color: '#2a3a6a', fin: '#1c2850', w: 0.4, str: 1, eel: true, sail: true, crown: true, glow: '#7af0ff', band: '#7af0ff' },
  ],
  lava: [
    { name: 'Ember minnow', zone: 0, value: 26, kg: [0.05, 0.2], len: 18, color: '#ffd75a', fin: '#c8401a', w: 10, str: 0.25, glow: '#ffcf5a' },
    { name: 'Cinder perch', zone: 0, value: 40, kg: [0.3, 1.2], len: 26, color: '#4a3a3a', fin: '#ff6a1a', w: 6, str: 0.35, stripes: '#ff8a3a' },
    { name: 'Ash puffer', zone: 0, value: 56, kg: [0.5, 2], len: 26, color: '#6a6060', fin: '#4a4242', w: 4, str: 0.4, tall: true, spikes: true, spots: '#ff7a2a' },
    { name: 'Magma eel', zone: 1, value: 85, kg: [1, 5], len: 56, color: '#ff5a1a', fin: '#a8300f', w: 8, str: 0.6, eel: true, glow: '#ffb03a', spots: '#ffd75a' },
    { name: 'Obsidian pike', zone: 1, value: 120, kg: [2, 8], len: 48, color: '#1f1a24', fin: '#5a3a6a', w: 5, str: 0.68, slim: true, spots: '#c77dff' },
    { name: 'Firefin', zone: 1, value: 180, kg: [1, 4], len: 40, color: '#ff3a2a', fin: '#ffd23f', w: 3, str: 0.75, sail: true, glow: '#ff8a3a', flame: true },
    { name: 'Basalt grouper', zone: 2, value: 240, kg: [10, 40], len: 54, color: '#3a3030', fin: '#2a2222', w: 6, str: 0.8, tall: true, spots: '#ff6a1a' },
    { name: 'Lava shark', zone: 2, value: 360, kg: [40, 150], len: 68, color: '#5a2a1a', fin: '#3f1c10', w: 4, str: 0.9, shark: true, glow: '#ff7a1a', belly: '#ff9a4a' },
    { name: 'Molten koi', zone: 2, value: 650, kg: [2, 8], len: 42, color: '#ffcf3a', fin: '#ff7a1a', w: 1.6, str: 0.9, spots: '#ff3a1a', glow: '#ffd75a', flame: true },
    { name: 'Sunfire eel', zone: 3, value: 760, kg: [2, 8], len: 60, color: '#ffe14d', fin: '#ff9a1a', w: 4, str: 0.85, eel: true, glow: '#fff0a8' },
    { name: 'Dragonfish', zone: 3, value: 1200, kg: [3, 12], len: 50, color: '#8a1a2a', fin: '#5a0f1a', w: 2, str: 1, spikes: true, angler: true, glow: '#ff3a3a' },
    { name: 'Phoenix fish', zone: 3, value: 5000, kg: [5, 20], len: 56, color: '#ff7a2a', fin: '#ffd23f', w: 0.5, str: 1.05, sail: true, flame: true, glow: '#fff0a8', crown: true },
    // the deep
    { name: 'Glass minnow', zone: 4, value: 1100, kg: [0.05, 0.2], len: 22, color: '#3a2a3a', fin: '#2a1f2a', w: 6, str: 0.74, clear: true, glow: '#ff7a1a' },
    { name: 'Cinder eel', zone: 4, value: 1600, kg: [1, 5], len: 58, color: '#4a3a3a', fin: '#2f2424', w: 4, str: 0.8, eel: true, glow: '#ff7a1a', spots: '#ff8a3a' },
    { name: 'Obsidian shark', zone: 4, value: 3050, kg: [40, 150], len: 70, color: '#1f1a24', fin: '#140f18', w: 1.6, str: 0.88, shark: true, glow: '#c77dff', spots: '#c77dff' },
    { name: 'Steam trout', zone: 5, value: 1800, kg: [1, 4], len: 40, color: '#ffb08a', fin: '#e0805a', w: 6, str: 0.78, band: '#ffffff' },
    { name: 'Sulfur puffer', zone: 5, value: 2700, kg: [0.5, 2], len: 30, color: '#ffe14d', fin: '#c8a03a', w: 3.5, str: 0.85, tall: true, spikes: true, spots: '#c8a03a' },
    { name: 'Brimstone koi', zone: 5, value: 5400, kg: [3, 10], len: 44, color: '#ffd23f', fin: '#ff7a1a', w: 1.4, str: 0.92, flame: true, glow: '#ffd75a', spots: '#ff5a1a' },
    { name: 'Lava angler', zone: 6, value: 2900, kg: [2, 9], len: 42, color: '#3a1a1a', fin: '#2a1010', w: 5, str: 0.82, angler: true, glow: '#ffb03a' },
    { name: 'Pyro eel', zone: 6, value: 4300, kg: [3, 10], len: 64, color: '#ff7a1a', fin: '#c04a10', w: 3, str: 0.88, eel: true, glow: '#ffe14d', band: '#ffe14d' },
    { name: 'Volcano grouper', zone: 6, value: 9450, kg: [40, 120], len: 62, color: '#5a2a1a', fin: '#3f1c10', w: 1, str: 0.96, tall: true, flame: true, spots: '#ff7a1a' },
    { name: 'Ember dragonet', zone: 7, value: 4950, kg: [1, 4], len: 40, color: '#ff3a2a', fin: '#ffd23f', w: 4, str: 0.85, sail: true, flame: true, glow: '#ff8a3a' },
    { name: 'Inferno squid', zone: 7, value: 7650, kg: [50, 200], len: 66, color: '#ff5a1a', fin: '#c03a10', w: 2, str: 0.92, squid: true, glow: '#ffd23f' },
    { name: 'Dragon king', zone: 7, value: 22500, kg: [60, 180], len: 72, color: '#8a1a2a', fin: '#ffd23f', w: 0.4, str: 1, sail: true, flame: true, crown: true, spikes: true, glow: '#ffd23f' },
  ],
  moon: [
    { name: 'Glowfin', zone: 0, value: 36, kg: [0.05, 0.2], len: 20, color: '#bfe0ff', fin: '#8ab4ff', w: 10, str: 0.25, glow: '#bfe8ff' },
    { name: 'Silver dart', zone: 0, value: 54, kg: [0.2, 0.8], len: 26, color: '#e2e8ff', fin: '#aab8ff', w: 6, str: 0.35, slim: true, band: '#8a7aff' },
    { name: 'Dream guppy', zone: 0, value: 75, kg: [0.05, 0.3], len: 20, color: '#ff9ad5', fin: '#c58cff', w: 4, str: 0.35, sail: true, glow: '#ffc8ec' },
    { name: 'Comet trout', zone: 1, value: 115, kg: [1, 4], len: 40, color: '#8ab4ff', fin: '#5a7ad8', w: 8, str: 0.6, band: '#ffffff', glow: '#cfe0ff' },
    { name: 'Star puffer', zone: 1, value: 160, kg: [0.5, 2], len: 28, color: '#ffe58a', fin: '#ffb03a', w: 5, str: 0.55, tall: true, spikes: true, glow: '#fff3b0' },
    { name: 'Twilight eel', zone: 1, value: 240, kg: [1, 5], len: 58, color: '#5a4a9a', fin: '#3f3270', w: 3, str: 0.75, eel: true, glow: '#c58cff', spots: '#ffffff' },
    { name: 'Nebula koi', zone: 2, value: 320, kg: [2, 8], len: 44, color: '#c58cff', fin: '#ff8fd0', w: 6, str: 0.8, spots: '#ff8fd0', glow: '#e0c0ff' },
    { name: 'Galaxy shark', zone: 2, value: 480, kg: [40, 150], len: 68, color: '#2a1f5a', fin: '#1c1440', w: 4, str: 0.9, shark: true, glow: '#8a6cff', spots: '#ffffff' },
    { name: 'Planet fish', zone: 2, value: 850, kg: [5, 20], len: 40, color: '#ffb04a', fin: '#ff7a4a', w: 1.6, str: 0.95, tall: true, ring: true, glow: '#ffd08a' },
    { name: 'Void angler', zone: 3, value: 1050, kg: [2, 9], len: 42, color: '#1a1430', fin: '#100c20', w: 4, str: 1, angler: true, glow: '#ff5ad1' },
    { name: 'Cosmic squid', zone: 3, value: 1700, kg: [10, 50], len: 58, color: '#3a2a6a', fin: '#261c48', w: 2, str: 1, squid: true, glow: '#7af0ff', spots: '#7af0ff' },
    { name: 'Eclipse fish', zone: 3, value: 8000, kg: [10, 40], len: 58, color: '#0a0a14', fin: '#2a2a3a', w: 0.5, str: 1.05, tall: true, ring: true, glow: '#ffd23f', crown: true },
    // the deep
    { name: 'Stardust minnow', zone: 4, value: 1550, kg: [0.05, 0.2], len: 22, color: '#ffe58a', fin: '#ffc84a', w: 6, str: 0.74, glow: '#fff3b0', spots: '#ffffff' },
    { name: 'Aurora trout', zone: 4, value: 2350, kg: [1, 4], len: 42, color: '#8ab4ff', fin: '#5a7ad8', w: 4, str: 0.8, band: '#7affc4', glow: '#7affc4' },
    { name: 'Meteor shark', zone: 4, value: 4400, kg: [40, 150], len: 70, color: '#4a3a6a', fin: '#33284a', w: 1.6, str: 0.88, shark: true, flame: true, glow: '#ffb03a' },
    { name: 'Gemini fish', zone: 5, value: 2600, kg: [1, 4], len: 34, color: '#c58cff', fin: '#9a5ad8', w: 6, str: 0.78, tall: true, glow: '#e0c0ff', spots: '#ffffff' },
    { name: 'Comet eel', zone: 5, value: 3900, kg: [2, 8], len: 64, color: '#cfe0ff', fin: '#9ab8f0', w: 3.5, str: 0.85, eel: true, glow: '#ffffff', band: '#ffffff' },
    { name: 'Ringed angler', zone: 5, value: 7800, kg: [3, 12], len: 44, color: '#3a2a6a', fin: '#261c48', w: 1.4, str: 0.92, angler: true, ring: true, glow: '#ffd08a' },
    { name: 'Quasar fish', zone: 6, value: 4200, kg: [1, 5], len: 38, color: '#1a1430', fin: '#100c20', w: 5, str: 0.82, sail: true, glow: '#7af0ff', spots: '#7af0ff' },
    { name: 'Gravity eel', zone: 6, value: 6200, kg: [5, 20], len: 68, color: '#0a0a14', fin: '#1a1a2a', w: 3, str: 0.88, eel: true, glow: '#c58cff', band: '#c58cff' },
    { name: 'Supernova koi', zone: 6, value: 13500, kg: [5, 15], len: 46, color: '#ffffff', fin: '#ffd0ff', w: 1, str: 0.96, rainbow: true, flame: true, glow: '#ffd0ff' },
    { name: 'Dream eater', zone: 7, value: 7150, kg: [5, 20], len: 48, color: '#2a1f5a', fin: '#1c1440', w: 4, str: 0.85, angler: true, spikes: true, glow: '#ff8fd0' },
    { name: 'Starlight squid', zone: 7, value: 11000, kg: [40, 150], len: 66, color: '#ffe58a', fin: '#ffc84a', w: 2, str: 0.92, squid: true, glow: '#fff3b0', spots: '#ffffff' },
    { name: 'Moon emperor', zone: 7, value: 32500, kg: [30, 100], len: 64, color: '#e2e8ff', fin: '#aab8ff', w: 0.4, str: 1, tall: true, ring: true, rainbow: true, crown: true, glow: '#ffffff' },
  ],
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FISH = PLACES.flatMap((P) => SPECIES[P.id].map((f) => ({ ...f, id: slug(f.name), place: P.id })));
const FISH_IDS = new Set(FISH.map((f) => f.id));
const PER_PLACE = SPECIES.lake.length;

const avgKg = (sp) => (sp.kg[0] + sp.kg[1]) / 2;
const priceOf = (sp, kg) => sp.value * Math.pow(kg / avgKg(sp), 0.7);
const rarity = (sp) => (sp.w >= 5 ? 'Common' : sp.w >= 2.5 ? 'Uncommon' : sp.w >= 1 ? 'Rare' : 'Legendary');
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const money = (n) => `$${fmt(n)}`;
const kgText = (kg) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(1)} kg`);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], k))).join(',')})`;
};
const RAINBOW = ['#ff5a5a', '#ffb03a', '#ffe14d', '#5fd06a', '#3fb0ff', '#c58cff'];

// body height, and how far a fish's drawing reaches around its middle (for fitting it in a picture)
const heightOf = (sp) => sp.len * (sp.eel ? 0.2 : sp.slim ? 0.28 : sp.tall ? 0.56 : sp.squid ? 0.34 : 0.42);
function bounds(sp) {
  const L = sp.len;
  const ht = heightOf(sp);
  const x0 = -(sp.ring ? 0.8 : 0.74) * L;
  const x1 = (sp.sword ? 0.95 : sp.squid ? 0.9 : sp.whiskers ? 0.72 : sp.angler ? 0.68 : sp.shark ? 0.64 : 0.54) * L;
  let y0 = -(sp.sail ? (sp.eel ? 0.8 : 1.5) : sp.wings ? 1.42 : sp.shark ? 1.08 : sp.angler ? 1.05 : sp.eel ? 0.55 : 0.7) * ht;
  let y1 = (sp.whiskers ? 0.65 : sp.shark ? 0.6 : 0.56) * ht;
  if (sp.angler) y0 -= 4;
  if (sp.crown) y0 = Math.min(y0, -0.4 * ht - Math.max(5, L * 0.14));
  if (sp.flame) y0 = Math.min(y0, -0.5 * ht - Math.max(5, L * 0.14));
  if (sp.spikes) {
    y0 -= Math.max(2.5, L * 0.09);
    y1 += Math.max(2.5, L * 0.09);
  }
  return { x0, x1, y0, y1 };
}

export default class FishGame {
  constructor(env) {
    this.env = env;
    this.ctx = env.canvas.getContext('2d');
    this.fx = new Particles(400);
    this.shake = new Shake();
    this.loop = createLoop((dt) => this.frame(dt));
    this.bound = [];
    this.view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    this.t = 0;
    this.cam = 0; // how far the view has scrolled down to follow the hook
    this.state = 'intro';
    this.holding = false;
    this.fish = [];
    this.lastReel = 0;
    this.unlocked = [];
    this.thumbs = new Map();
    this.stars = Array.from({ length: 46 }, () => ({ x: rand(0, W), y: rand(-60, SURFACE - 40), r: rand(0.6, 1.6), p: rand(0, TAU) }));
    this.save = this.load(env.store.get('fish.save', null));
    this.setPlace(this.save.place);
  }

  load(d) {
    const S = Object.assign({ v: 2, journal: {}, caught: 0, bestHaul: 0, days: 0, place: 'lake', best: {} }, d || {});
    if (d && !(d.v >= 2)) {
      // first version: one lake, journal keyed by the fish's place in the list
      const J = {};
      for (const [k, kg] of Object.entries(d.journal || {})) {
        const sp = SPECIES.lake[Number(k)];
        if (sp) J[slug(sp.name)] = kg;
      }
      S.journal = J;
      S.best = { lake: d.bestHaul || 0 };
      S.place = 'lake';
      S.v = 2;
    }
    for (const id of Object.keys(S.journal)) if (!FISH_IDS.has(id)) delete S.journal[id];
    return S;
  }

  on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.bound.push([target, type, fn, opts]);
  }

  found() { return Object.keys(this.save.journal).length; }
  isOpen(P) { return this.found() >= P.need; }
  foundAt(P) { return SPECIES[P.id].filter((f) => this.save.journal[slug(f.name)] !== undefined).length; }

  store() {
    const S = this.save;
    this.env.store.set('fish.save', S);
    this.env.store.set('best.fish', {
      haul: Math.floor(S.bestHaul), species: this.found(), total: FISH.length,
      spots: PLACES.filter((P) => this.isOpen(P)).length, spotTotal: PLACES.length,
    });
  }

  setPlace(id) {
    const P = PLACES.find((p) => p.id === id && this.isOpen(p)) || PLACES[0];
    this.place = P;
    this.zoneFish = ZONES.map((z, zi) => FISH.filter((f) => f.place === P.id && f.zone === zi));
    if (this.layer) this.renderStatic();
  }

  /* ---------- lifecycle ---------- */
  start() {
    const { env } = this;
    env.hud.set([['haul', 'Haul', '$0'], ['count', 'Fish', 0], ['time', 'Time', mmss(DAY)]]);
    this.on(env.stage, 'pointerdown', (e) => this.down(e));
    this.on(env.stage, 'pointerup', (e) => this.up(e));
    this.on(env.stage, 'pointercancel', (e) => this.up(e));
    this.on(window, 'keydown', (e) => {
      if (env.overlay.open || e.repeat || (e.code !== 'Space' && e.key !== 'Enter')) return;
      e.preventDefault();
      this.press();
    });
    this.on(window, 'keyup', (e) => {
      if (e.code !== 'Space' && e.key !== 'Enter') return;
      this.release();
    });
    this.resize();
    this.newDay();
    this.loop.start();
    this.showIntro();
  }

  destroy() {
    this.loop.stop();
    clearTimeout(this.overTimer);
    for (const [t, type, fn, o] of this.bound) t.removeEventListener(type, fn, o);
    this.bound = [];
  }

  pause() {
    this.loop.stop();
    this.holding = false;
    if (this.state !== 'intro' && this.state !== 'over') {
      this.pausedFrom = this.state;
      if (this.state === 'charge') this.pausedFrom = 'ready';
      this.state = 'paused';
    }
  }

  resume() {
    this.loop.start();
    if (this.state === 'paused' && !this.env.overlay.open) {
      this.env.overlay.show({
        kicker: `${mmss(Math.max(0, this.left))} left today`,
        title: 'Paused',
        buttons: [
          { label: 'Resume', primary: true, action: () => { this.state = this.pausedFrom; } },
          { label: 'Back to menu', action: () => this.env.exit() },
        ],
      });
    }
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

  /* ---------- days ---------- */
  newDay() {
    this.left = DAY;
    this.haul = 0;
    this.count = 0;
    this.biggest = null;
    this.newKinds = 0;
    this.unlocked = [];
    this.lure = { x: TIP.x, y: TIP.y };
    this.target = null;
    this.fight = null;
    this.card = null;
    this.cam = 0;
    this.fish = [];
    ZONES.forEach((z, zi) => { for (let k = 0; k < z.count; k++) this.spawn(zi, true); });
    this.fx.clear();
    this.syncHud();
  }

  begin() {
    this.newDay();
    this.state = 'ready';
    this.fx.text(this.place.name, W / 2, 132, { color: '#ffffff', size: 24, life: 1.8, vy: -18 });
  }

  goTo(id) {
    this.setPlace(id);
    this.save.place = this.place.id;
    this.store();
    this.begin();
  }

  showIntro() {
    this.state = 'intro';
    const n = this.found();
    const open = PLACES.filter((P) => this.isOpen(P)).length;
    this.env.overlay.show({
      kicker: n ? `${n} of ${FISH.length} fish found` : 'A day on the water',
      title: 'Reel In',
      steps: [
        '<b>Hold</b> to swing the rod, <b>let go</b> to cast.',
        'Finger up, the hook sinks. Finger down, you reel it in. Every spot has <b>8 depths</b>, and the deeper you go, the rarer the fish.',
        'When a <b>!</b> pops up, tap fast to hook the fish.',
        'Hold to reel, but let go when the fish thrashes or the line snaps. Too slack and it slips away.',
        `Find new kinds of fish to open <b>${PLACES.length - 1} more spots</b>, like a coral reef and a lava lake.`,
      ],
      buttons: [
        { label: `Fish at ${this.place.name}`, primary: true, action: () => this.begin() },
        { label: `Choose a spot (${open}/${PLACES.length} open)`, action: () => this.showSpots(() => this.showIntro()) },
        { label: 'Fish journal', action: () => this.showJournal(() => this.showIntro()) },
      ],
    });
  }

  showSpots(back) {
    const { overlay, sfx, haptic } = this.env;
    const n = this.found();
    const rows = PLACES.map((P) => {
      const open = n >= P.need;
      const here = P === this.place;
      const best = this.save.best[P.id] || 0;
      const more = P.need - n;
      const info = open
        ? `${this.foundAt(P)}/${PER_PLACE} fish found${best ? ` · best day ${money(best)}` : ''}`
        : `🔒 Find ${more} more kind${more === 1 ? '' : 's'} of fish to open`;
      return `<button class="shop-row spot-row${here ? ' here' : ''}" data-spot="${P.id}"${open ? '' : ' disabled'}>
        <span class="spot-pic" style="background:linear-gradient(180deg, ${P.sky[1][1]}, ${P.sky[1][2]} 46%, ${P.water[0]} 54%, ${P.water[3]})">${P.icon}</span>
        <span class="shop-info">
          <span class="shop-name">${P.name}${here ? ' <small>Fishing here</small>' : ''}</span>
          <span class="shop-eff">${P.blurb}</span>
          <span class="spot-info">${info}</span>
        </span>
      </button>`;
    }).join('');
    const card = overlay.show({
      kicker: `${n} of ${FISH.length} fish found`,
      title: 'Choose a spot',
      html: `<div class="shop-list">${rows}</div>`,
      buttons: [{ label: 'Back', action: back }],
    });
    for (const b of card.querySelectorAll('[data-spot]')) {
      b.addEventListener('click', () => {
        sfx.ui();
        haptic('light');
        overlay.hide();
        this.goTo(b.dataset.spot);
      });
    }
  }

  journalPane(P) {
    const J = this.save.journal;
    const open = this.isOpen(P);
    const more = P.need - this.found();
    const rows = FISH.filter((f) => f.place === P.id).map((sp) => {
      const kg = J[sp.id];
      const found = kg !== undefined;
      return `<div class="shelf-row${found ? '' : ' locked'}">
        <img class="fish-ico" src="${this.thumb(sp, found)}" alt="">
        <span class="shop-info"><span class="shop-name">${found ? sp.name : '???'} <small>${rarity(sp)}</small></span><span class="shop-eff">${found ? `Biggest: ${kgText(kg)}` : `Lives in the ${P.zones[sp.zone].toLowerCase()}`}</span></span>
        <span class="shelf-odds">${found ? `~${money(sp.value)}` : ''}</span>
      </div>`;
    }).join('');
    return `<div class="dex-head" style="--g:${P.accent}"><b>${P.icon} ${P.name}</b><span>${open ? `${this.foundAt(P)}/${PER_PLACE} found` : `Opens after ${more} more kind${more === 1 ? '' : 's'}`}</span></div>
      <div class="shop-list fish-list">${rows}</div>`;
  }

  showJournal(back, id = this.place.id) {
    const n = this.found();
    const tabs = PLACES.map((P) => `<button class="spot-tab${P.id === id ? ' on' : ''}" data-tab="${P.id}" role="tab" aria-label="${P.name}">${this.isOpen(P) ? P.icon : '🔒'} ${this.foundAt(P)}/${PER_PLACE}</button>`).join('');
    const card = this.env.overlay.show({
      kicker: 'Fish journal',
      title: `${n} / ${FISH.length} found`,
      html: `<div class="spot-tabs" role="tablist">${tabs}</div><div class="fish-pane">${this.journalPane(PLACES.find((P) => P.id === id))}</div>`,
      buttons: [{ label: 'Close', primary: true, action: back }],
    });
    const pane = card.querySelector('.fish-pane');
    for (const b of card.querySelectorAll('[data-tab]')) {
      b.addEventListener('click', () => {
        this.env.sfx.ui();
        pane.innerHTML = this.journalPane(PLACES.find((P) => P.id === b.dataset.tab));
        for (const x of card.querySelectorAll('[data-tab]')) x.classList.toggle('on', x === b);
        b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      });
    }
    const on = card.querySelector('.spot-tab.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  // a fish (or its dark outline, before you've caught one) drawn to a small picture for the journal
  thumb(sp, found) {
    const key = found ? sp.id : `${sp.id}?`;
    let url = this.thumbs.get(key);
    if (url) return url;
    const c = document.createElement('canvas');
    c.width = 112;
    c.height = 64;
    const look = found ? sp : {
      ...sp, color: '#3a3756', fin: '#2a2744', glow: null, stripes: null, band: null, spots: null, belly: null,
      rainbow: false, flame: false, crown: false, clear: false, dark: true,
    };
    const b = bounds(sp);
    const s = Math.min(104 / (b.x1 - b.x0), 58 / (b.y1 - b.y0));
    this.drawFish(look, 56 - ((b.x0 + b.x1) / 2) * s, 32 - ((b.y0 + b.y1) / 2) * s, 1, s, 0.6, false, c.getContext('2d'));
    url = c.toDataURL();
    this.thumbs.set(key, url);
    return url;
  }

  endDay() {
    const { sfx, overlay } = this.env;
    const S = this.save;
    const P = this.place;
    this.state = 'over';
    this.holding = false;
    S.days++;
    const isBest = this.haul > (S.best[P.id] || 0);
    if (isBest) S.best[P.id] = this.haul;
    if (this.haul > S.bestHaul) S.bestHaul = this.haul;
    this.store();
    this.overTimer = setTimeout(() => {
      if (isBest && this.haul > 0) sfx.win();
      else sfx.lose();
      const b = this.biggest;
      const next = this.unlocked[this.unlocked.length - 1];
      overlay.show({
        kicker: `Sunset at ${P.name}`,
        title: next ? 'New spot open!' : isBest && this.haul > 0 ? 'Best day yet!' : 'Day over',
        badge: isBest && this.haul > 0 ? 'Personal best' : '',
        stats: [
          ['Fish caught', fmt(this.count)],
          ['Day\'s haul', money(this.haul)],
          ['Biggest catch', b ? `${b.sp.name}, ${kgText(b.kg)}` : 'None'],
          ...(this.newKinds ? [['New in journal', `+${this.newKinds}`]] : []),
          ...(this.unlocked.length ? [['New spot', this.unlocked.map((x) => `${x.icon} ${x.name}`).join(', ')]] : []),
          ['Best day here', money(S.best[P.id] || 0)],
        ],
        buttons: this.dayButtons(next),
      });
    }, 600);
  }

  dayButtons(next) {
    return [
      ...(next ? [{ label: `Go to ${next.name}`, primary: true, action: () => this.goTo(next.id) }] : []),
      { label: 'Fish again', primary: !next, action: () => this.begin() },
      { label: 'Choose a spot', action: () => this.showSpots(() => this.endDayCard()) },
      { label: 'Fish journal', action: () => this.showJournal(() => this.endDayCard()) },
      { label: 'Back to menu', action: () => this.env.exit() },
    ];
  }

  endDayCard() {
    clearTimeout(this.overTimer);
    this.state = 'over';
    const P = this.place;
    this.env.overlay.show({
      kicker: `Sunset at ${P.name}`,
      title: 'Day over',
      stats: [['Fish caught', fmt(this.count)], ['Day\'s haul', money(this.haul)], ['Best day here', money(this.save.best[P.id] || 0)]],
      buttons: this.dayButtons(this.unlocked[this.unlocked.length - 1]),
    });
  }

  syncHud() {
    const { hud } = this.env;
    hud.update('haul', money(this.haul));
    hud.update('count', this.count);
    hud.update('time', mmss(Math.max(0, this.left)));
    hud.warn('time', this.left <= 15 && this.state !== 'over');
  }

  /* ---------- fish ---------- */
  spawn(zi, anywhere) {
    const z = ZONES[zi];
    const list = this.zoneFish[zi];
    let r = Math.random() * list.reduce((a, f) => a + f.w, 0);
    let sp = list[0];
    for (const f of list) {
      r -= f.w;
      if (r <= 0) {
        sp = f;
        break;
      }
    }
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = rand(z.top + 10, z.bot - 10);
    this.fish.push({
      sp, zi, dir, y, baseY: y,
      x: anywhere ? rand(30, W - 30) : dir > 0 ? -40 : W + 40,
      speed: rand(16, 30) * (1 + sp.str * 0.4),
      kg: sp.kg[0] + (sp.kg[1] - sp.kg[0]) * Math.pow(Math.random(), 1.6),
      state: 'swim', t: rand(0, 10), wig: rand(0, TAU),
    });
  }

  /* ---------- input ---------- */
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.env.overlay.open) return;
    this.press();
  }

  up() { this.release(); }

  press() {
    const { sfx, haptic } = this.env;
    if (this.state === 'landed') {
      this.card.t = Math.max(this.card.t, 1.8);
      return;
    }
    this.holding = true;
    if (this.state === 'ready') {
      this.state = 'charge';
      this.power = 0;
      this.chargeT = 0;
      sfx.charge();
      return;
    }
    if (this.state !== 'water' || !this.target) return;
    const f = this.target;
    if (f.state === 'bite') {
      this.hook(f);
    } else if (f.state === 'nibble') {
      this.scare(f, 'Too early!');
      haptic('error');
    } else if (f.state === 'approach') {
      f.state = 'swim';
      this.target = null;
    }
  }

  release() {
    if (!this.holding) return;
    this.holding = false;
    if (this.state === 'charge') this.cast();
  }

  cast() {
    this.state = 'air';
    const tx = 140 + this.power * 196;
    this.throwFrom = { x: TIP.x, y: TIP.y };
    this.throwTo = { x: tx, y: SURFACE };
    this.throwT = 0;
    this.env.sfx.cast();
    this.env.haptic('light');
  }

  scare(f, text) {
    f.state = 'flee';
    f.dir = f.x < this.lure.x ? -1 : 1;
    f.t = 0;
    this.target = null;
    this.fx.text(text, this.lure.x, this.lure.y - 26, { color: '#ffd1d1', size: 15, life: 0.8 });
  }

  hook(f) {
    const { sfx, haptic } = this.env;
    this.state = 'fight';
    f.state = 'hooked';
    this.fight = { f, tension: 0.3, stamina: 1, dash: 0, dashIn: rand(0.8, 1.8), slack: 0 };
    this.target = null;
    sfx.splash();
    haptic('heavy');
    this.shake.add(4);
    this.fx.text('Hooked!', f.x, f.y - 30, { color: '#ffe066', size: 18, life: 0.8 });
  }

  /* ---------- loop ---------- */
  frame(dt) {
    this.t += dt;
    const st = this.state;
    const P = this.place;
    const live = st !== 'intro' && st !== 'paused' && st !== 'over';
    if (live) {
      this.left -= dt;
      if (this.left <= 0 && (st === 'ready' || st === 'charge' || st === 'air' || st === 'water')) {
        this.left = 0;
        this.endDay();
      }
    }
    if (st !== 'paused') this.swim(dt);
    if (st === 'charge') {
      this.chargeT += dt;
      const k = (this.chargeT * 0.9) % 2;
      this.power = k < 1 ? k : 2 - k;
    } else if (st === 'air') {
      this.throwT += dt / 0.55;
      const k = Math.min(1, this.throwT);
      this.lure.x = lerp(this.throwFrom.x, this.throwTo.x, k);
      this.lure.y = lerp(this.throwFrom.y, this.throwTo.y, k) - Math.sin(k * Math.PI) * 70;
      if (k >= 1) {
        this.state = 'water';
        this.env.sfx.plunk();
        this.fx.burst(this.lure.x, SURFACE, { count: 12, colors: ['#ffffff', '#bfe8ff'], speed: 140, angle: -Math.PI / 2, spread: 1.6, life: 0.5, size: 3, gravity: 500, shape: 'square' });
      }
    } else if (st === 'water') this.moveLure(dt);
    else if (st === 'fight') this.fightStep(dt);
    else if (st === 'landed') {
      this.card.t += dt;
      if (this.card.t > 2.6) {
        this.card = null;
        this.state = 'ready';
        this.lure = { x: TIP.x, y: TIP.y };
      }
    }
    // the view follows the hook down into the deep, and back up
    const follow = this.state === 'water' ? this.lure.y - 400 : this.state === 'fight' ? this.lure.y - 380 : 0;
    this.cam += (clamp(follow, 0, CAM_MAX) - this.cam) * (1 - Math.exp(-dt * 4));
    if (Math.abs(this.cam) < 0.05) this.cam = 0;
    this.ambient(dt, P);
    this.fx.update(dt);
    this.shake.update(dt);
    if (live) this.syncHud();
    this.render();
  }

  // bubbles, and each spot's own snow, fireflies, embers or star sparkles
  ambient(dt, P) {
    const fx = this.fx;
    if (Math.random() < dt * 2) fx.burst(rand(20, W - 20), Math.min(BOTTOM - 4, this.cam + H + 20), { count: 1, color: P.bubble, speed: 10, angle: -Math.PI / 2, spread: 0.4, life: 3, size: 2.5, gravity: -40, drag: 0.4 });
    if (P.ambient === 'snow' && Math.random() < dt * 12) {
      fx.burst(rand(-10, W + 10), -this.view.oy / this.view.s - 6, { count: 1, color: 'rgba(255,255,255,0.9)', speed: 14, angle: Math.PI / 2, spread: 1.2, life: rand(6, 8), size: 3, gravity: 14, drag: 0.5 });
    } else if (P.ambient === 'fireflies' && Math.random() < dt * 2.5) {
      fx.burst(rand(130, W - 10), rand(80, SURFACE - 12), { count: 1, color: '#e8ff7a', speed: 14, spread: TAU, life: 2.4, size: 3.4, gravity: 0, drag: 0.2 });
    } else if (P.ambient === 'embers' && Math.random() < dt * 7) {
      fx.burst(rand(120, W), SURFACE - 2, { count: 1, colors: ['#ffcf5a', '#ff7a1a'], speed: 34, angle: -Math.PI / 2, spread: 0.9, life: 2.4, size: 3, gravity: -16, drag: 0.6 });
    } else if (P.ambient === 'stars' && Math.random() < dt * 6) {
      fx.burst(rand(10, W - 10), rand(Math.max(SURFACE + 12, this.cam), Math.min(BOTTOM - 24, this.cam + H)), { count: 1, color: '#eef2ff', speed: 6, spread: TAU, life: 1.3, size: 2.6, gravity: 0, drag: 0 });
    }
  }

  swim(dt) {
    const lure = this.lure;
    const lureStill = this.state === 'water' && !this.holding;
    const eager = this.place.eager || 1;
    for (const f of this.fish) {
      f.t += dt;
      f.wig += dt * (f.state === 'flee' ? 18 : 7);
      if (f.state === 'swim') {
        f.x += f.dir * f.speed * dt;
        f.y = f.baseY + Math.sin(f.t * 0.8) * 6;
        if (Math.random() < dt * 0.08) f.dir *= -1;
        if (lureStill && !this.target && Math.abs(f.y - lure.y) < 60 && Math.abs(f.x - lure.x) < 130 && lure.y > SURFACE + 10) {
          if (Math.random() < dt * EAGER[f.zi] * eager) {
            f.state = 'approach';
            this.target = f;
          }
        }
      } else if (f.state === 'approach') {
        const z = ZONES[f.zi];
        if (!lureStill || lure.y > z.bot + 30 || lure.y < z.top - 30) {
          f.state = 'swim';
          this.target = null;
          continue;
        }
        f.dir = lure.x >= f.x ? 1 : -1;
        const tx = lure.x - (f.dir * f.sp.len) / 2;
        const dx = tx - f.x;
        const dy = lure.y - f.y;
        const d = Math.hypot(dx, dy);
        const sp = 60 * dt;
        if (d <= sp + 1) {
          f.x = tx;
          f.y = lure.y;
          f.state = 'nibble';
          f.t = 0;
          f.until = rand(0.5, 1.5);
        } else {
          f.x += (dx / d) * sp;
          f.y += (dy / d) * sp;
        }
      } else if (f.state === 'nibble') {
        f.x = lure.x - (f.dir * f.sp.len) / 2 + Math.sin(f.t * 22) * 2;
        if (f.t >= f.until) {
          f.state = 'bite';
          f.t = 0;
          this.env.sfx.bite();
          this.env.haptic('medium');
        }
      } else if (f.state === 'bite') {
        if (f.t > 0.8) this.scare(f, 'It got away');
      } else if (f.state === 'flee') {
        f.x += f.dir * 120 * dt;
        if (f.t > 2.5) {
          f.state = 'swim';
          f.baseY = clamp(f.y, ZONES[f.zi].top + 10, ZONES[f.zi].bot - 10);
        }
      }
    }
    // fish that swim off the edge are replaced by new ones
    const before = this.fish.length;
    this.fish = this.fish.filter((f) => f.state === 'hooked' || f === this.target || (f.x > -60 && f.x < W + 60));
    if (this.fish.length < before) {
      ZONES.forEach((z, zi) => {
        const n = this.fish.filter((f) => f.zi === zi && f.state !== 'hooked').length;
        for (let k = n; k < z.count; k++) this.spawn(zi, false);
      });
    }
  }

  moveLure(dt) {
    const L = this.lure;
    if (this.holding) {
      const dx = LAND.x - L.x;
      const dy = LAND.y - L.y;
      const d = Math.hypot(dx, dy);
      const sp = 140 * (1 + clamp((L.y - DEEP_Y) / 400, 0, 1)) * dt;
      if (d <= sp + 4) {
        this.state = 'ready';
        this.lure = { x: TIP.x, y: TIP.y };
        this.holding = false;
        return;
      }
      L.x += (dx / d) * sp;
      L.y += (dy / d) * sp;
      if (this.t - this.lastReel > 0.09) {
        this.lastReel = this.t;
        this.env.sfx.reel();
      }
    } else {
      // a nibbling fish holds the hook still
      const held = this.target && (this.target.state === 'nibble' || this.target.state === 'bite');
      // it gathers speed as it goes, so the deep is a few seconds away, not half the day
      if (!held) L.y = Math.min(BOTTOM - 8, L.y + (SINK + Math.max(0, L.y - 300) * 0.2) * dt);
    }
  }

  fightStep(dt) {
    const { sfx, haptic } = this.env;
    const F = this.fight;
    const f = F.f;
    const s = f.sp.str;
    const tired = 0.45 + 0.55 * F.stamina;
    if (F.dash > 0) F.dash -= dt;
    else {
      F.dashIn -= dt;
      if (F.dashIn <= 0) {
        F.dash = rand(0.5, 1) * (0.6 + s * 0.6);
        F.dashIn = rand(1.3, 3);
        sfx.thrash();
      }
    }
    const dashing = F.dash > 0;
    const deep = clamp((f.y - DEEP_Y) / 400, 0, 1);
    if (this.holding) {
      F.tension += (0.2 + s * 0.5 + (dashing ? 1.4 : 0)) * tired * dt;
      // the deep pulls hard, but a fish from down there tires on the long way up
      const sp = (100 - s * 45) * (dashing ? 0.15 : 1) * (1 + deep * 2.2 + (f.zi >= 4 ? 0.2 : 0)) * dt;
      const dx = LAND.x - f.x;
      const dy = LAND.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      f.x += (dx / d) * sp;
      f.y += (dy / d) * sp;
      f.dir = dx < 0 ? -1 : 1;
      if (this.t - this.lastReel > 0.08) {
        this.lastReel = this.t;
        sfx.reel();
      }
    } else {
      F.tension -= 0.6 * dt;
    }
    if (!this.holding || dashing) {
      const run = (35 + s * 75) * tired * (dashing ? 1.7 : 1) * (this.holding ? 0.5 : 1) * (1 - deep * 0.35) * dt;
      const ax = f.x - LAND.x;
      const ay = f.y - LAND.y + 60;
      const d = Math.hypot(ax, ay) || 1;
      const wob = Math.sin(this.t * 2 + f.wig) * 0.5;
      f.x = clamp(f.x + ((ax / d) + wob * (ay / d)) * run, 24, W - 16);
      f.y = clamp(f.y + ((ay / d) - wob * (ax / d)) * run, SURFACE + 16, f.zi < 4 ? DIVE : Math.min(BOTTOM - 10, ZONES[f.zi].bot + 10));
      f.dir = ax > 0 ? 1 : -1;
    }
    F.stamina = Math.max(0, F.stamina - dt * (0.03 + (F.tension > 0.4 ? 0.07 : 0)));
    F.tension = clamp(F.tension, 0, 1.05);
    this.lure.x = f.x + (f.dir * f.sp.len) / 2;
    this.lure.y = f.y;
    if (F.tension >= 1) {
      sfx.lineSnap();
      haptic('error');
      this.shake.add(6);
      return this.lose(f, 'Snap! The line broke');
    }
    F.slack = F.tension <= 0.02 ? F.slack + dt : 0;
    if (F.slack > 1.6) {
      sfx.wrong();
      return this.lose(f, 'It slipped off the hook');
    }
    if (Math.hypot(f.x - LAND.x, f.y - LAND.y) < 22) this.land(f);
    return undefined;
  }

  lose(f, text) {
    this.fight = null;
    f.state = 'flee';
    f.t = 0;
    f.dir = 1;
    this.env.toast(text);
    this.state = 'ready';
    this.lure = { x: TIP.x, y: TIP.y };
  }

  land(f) {
    const { sfx, haptic } = this.env;
    const S = this.save;
    const id = f.sp.id;
    const price = priceOf(f.sp, f.kg);
    const isNew = S.journal[id] === undefined;
    const record = !isNew && f.kg > S.journal[id];
    if (isNew || record) S.journal[id] = Math.round(f.kg * 100) / 100;
    if (isNew) {
      this.newKinds++;
      // a new kind of fish may open the next spot
      const n = this.found();
      for (const P of PLACES) {
        if (P.need !== n) continue;
        this.unlocked.push(P);
        this.env.toast(`New spot open: ${P.icon} ${P.name}!`);
      }
    }
    S.caught++;
    this.haul += price;
    this.count++;
    if (!this.biggest || price > priceOf(this.biggest.sp, this.biggest.kg)) this.biggest = { sp: f.sp, kg: f.kg };
    this.store();
    this.fish = this.fish.filter((x) => x !== f);
    this.spawn(f.zi, false);
    this.fight = null;
    this.state = 'landed';
    this.card = { sp: f.sp, kg: f.kg, price, isNew, record, t: 0 };
    this.fx.burst(LAND.x, SURFACE, { count: 18, colors: ['#ffffff', '#bfe8ff'], speed: 200, angle: -Math.PI / 2, spread: 1.4, life: 0.6, size: 3, gravity: 500, shape: 'square' });
    sfx.landed(f.sp.zone >= 2 || isNew);
    haptic('success');
  }

  /* ---------- drawing ---------- */
  // water, floor and depth labels: these only change with the spot or the screen size
  renderStatic() {
    const { w, h, s, ox, oy } = this.view;
    const P = this.place;
    const c = this.layer || (this.layer = document.createElement('canvas'));
    // the layer is one screen tall plus everything the view can scroll down to
    const lh = h + CAM_MAX * s;
    const ls = Math.min(this.view.dpr, Math.sqrt(12e6 / Math.max(1, w * lh)));
    this.layerScale = ls;
    c.width = Math.max(1, Math.round(w * ls));
    c.height = Math.max(1, Math.round(lh * ls));
    const g = c.getContext('2d');
    g.setTransform(ls, 0, 0, ls, 0, 0);
    g.fillStyle = P.deep[3];
    g.fillRect(0, 0, w, lh);
    g.translate(ox, oy);
    g.scale(s, s);
    const ex = ox / s + 2;
    const ey = oy / s + 2;
    const end = H + CAM_MAX + ey;
    const water = g.createLinearGradient(0, SURFACE, 0, BOTTOM);
    const stops = [[SURFACE, P.water[0]], [318, P.water[1]], [461, P.water[2]], [594, P.water[3]], [690, P.deep[0]], [790, P.deep[1]], [890, P.deep[2]], [BOTTOM, P.deep[3]]];
    for (const [y, col] of stops) water.addColorStop((y - SURFACE) / (BOTTOM - SURFACE), col);
    g.fillStyle = water;
    g.fillRect(-ex, SURFACE, W + 2 * ex, end - SURFACE);
    // light rays
    g.fillStyle = P.rays;
    for (const [x, wd] of [[150, 30], [230, 44], [310, 26]]) {
      g.beginPath();
      g.moveTo(x, SURFACE);
      g.lineTo(x + wd, SURFACE);
      g.lineTo(x + wd - 60, 420);
      g.lineTo(x - 90, 420);
      g.fill();
    }
    this.drawDeep(g, P, ex);
    // the floor
    g.fillStyle = P.floor;
    g.beginPath();
    g.moveTo(-ex, BOTTOM);
    for (let x = -ex; x <= W + ex; x += 20) g.lineTo(x, BOTTOM - 4 + Math.sin(x * 0.07) * 4);
    g.lineTo(W + ex, end);
    g.lineTo(-ex, end);
    g.fill();
    g.fillStyle = P.rock;
    for (const [x, r] of [[60, 14], [210, 10], [300, 16]]) {
      g.beginPath();
      g.ellipse(x, BOTTOM, r, r * 0.7, 0, Math.PI, 0);
      g.fill();
    }
    g.lineCap = 'round';
    this.drawFloor(g, P, ex);
    g.lineCap = 'butt';
    // depth labels
    g.font = `800 9px ${FONT}`;
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    ZONES.forEach((z, zi) => {
      g.fillStyle = zi < 4 ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.36)';
      g.fillText(P.zones[zi].toUpperCase(), W - 8, z.top + 2);
    });
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.setLineDash([4, 6]);
    g.lineWidth = 1;
    for (const z of ZONES.slice(1)) {
      g.beginPath();
      g.moveTo(0, z.top - 3);
      g.lineTo(W, z.top - 3);
      g.stroke();
    }
    g.setLineDash([]);
  }

  // the deep part of every spot: rocky walls closing in, drifting specks and a glow from the bottom
  drawDeep(g, P, ex) {
    const top = ZONES[4].top - 40;
    // a soft glow rising from the very bottom
    const glow = g.createLinearGradient(0, ZONES[7].top - 60, 0, BOTTOM);
    glow.addColorStop(0, P.abyss.replace(/[\d.]+\)$/, '0)'));
    glow.addColorStop(1, P.abyss);
    g.fillStyle = glow;
    g.fillRect(-ex, ZONES[7].top - 60, W + 2 * ex, BOTTOM - ZONES[7].top + 60);
    // walls on both sides, a little wider the deeper they go
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (const side of [-1, 1]) {
      const edge = side < 0 ? -ex : W + ex;
      const pts = [];
      for (let y = top; y <= BOTTOM + 10; y += 26) {
        const k = (y - top) / (BOTTOM - top);
        pts.push([side < 0 ? 4 + k * 34 + rnd() * 16 : W - 4 - k * 34 - rnd() * 16, y]);
      }
      g.fillStyle = P.rock;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(edge, top - 30);
      g.lineTo(side < 0 ? 0 : W, top - 30);
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(edge, BOTTOM + 10);
      g.closePath();
      g.fill();
      // a lighter rim along the rock face
      g.globalAlpha = 0.18;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      g.globalAlpha = 1;
      // spots that glow (ice, lava, moon) get glowing cracks and gems in the walls
      if (P.deco === 'lava' || P.deco === 'ice' || P.deco === 'crystals') {
        g.strokeStyle = P.deco === 'lava' ? 'rgba(255,140,40,0.6)' : P.deco === 'ice' ? 'rgba(190,240,255,0.45)' : 'rgba(200,150,255,0.5)';
        g.lineWidth = 1.4;
        for (let i = 2; i < pts.length - 1; i += 4) {
          const [x, y] = pts[i];
          g.beginPath();
          g.moveTo(x - side * 2, y);
          g.lineTo(x - side * -10, y + 9);
          g.lineTo(x - side * -4, y + 20);
          g.stroke();
        }
      }
    }
    // drifting specks, thicker the deeper you go
    seed = 3;
    g.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 70; i++) {
      const y = ZONES[3].top + rnd() * (BOTTOM - ZONES[3].top);
      const x = rnd() * W;
      const r = 0.6 + rnd() * 1.2;
      g.fillRect(x, y, r, r);
    }
  }

  drawFloor(g, P, ex) {
    const B = BOTTOM;
    if (P.deco === 'weeds' || P.deco === 'roots') {
      g.strokeStyle = P.plant;
      g.lineWidth = 4;
      for (const x of [30, 120, 175, 250, 335]) {
        g.beginPath();
        g.moveTo(x, B);
        g.quadraticCurveTo(x + 10, B - 30, x - 4, B - 56);
        g.stroke();
      }
    }
    if (P.deco === 'coral') {
      const branch = (x, y, a, len, wd, depth) => {
        const x2 = x + Math.cos(a) * len;
        const y2 = y + Math.sin(a) * len;
        g.lineWidth = wd;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x2, y2);
        g.stroke();
        if (depth > 0) {
          branch(x2, y2, a - 0.45, len * 0.72, wd * 0.72, depth - 1);
          branch(x2, y2, a + 0.42, len * 0.68, wd * 0.72, depth - 1);
        } else {
          g.beginPath();
          g.arc(x2, y2, wd * 0.8, 0, TAU);
          g.fill();
        }
      };
      for (const [x, color, len] of [[40, '#ff7a8a', 24], [150, '#ffb03a', 18], [232, '#c58cff', 22], [318, '#ff5a7a', 26]]) {
        g.strokeStyle = color;
        g.fillStyle = color;
        branch(x, B - 2, -Math.PI / 2, len, 6, 3);
      }
      // brain corals and an anemone
      for (const [x, r, color] of [[95, 13, '#e89ab0'], [272, 11, '#9ad8a0']]) {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(x, B - 2, r, r * 0.8, 0, Math.PI, 0);
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.15)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x, B - 2, r * 0.55, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      }
      g.strokeStyle = '#ff9f5a';
      g.lineWidth = 2.5;
      for (let k = -3; k <= 3; k++) {
        g.beginPath();
        g.moveTo(190 + k * 2, B - 2);
        g.quadraticCurveTo(190 + k * 4, B - 14, 190 + k * 6, B - 20 + Math.abs(k));
        g.stroke();
      }
    } else if (P.deco === 'ice') {
      for (const x of [20, 72, 136, 192, 254, 302, 346]) {
        const hh = 22 + ((x * 7) % 18);
        g.fillStyle = 'rgba(190,235,255,0.42)';
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x - 7, B);
        g.lineTo(x - 1, B - hh);
        g.lineTo(x + 7, B);
        g.closePath();
        g.fill();
        g.stroke();
      }
    } else if (P.deco === 'roots') {
      g.strokeStyle = '#3a2a18';
      g.lineWidth = 7;
      for (const [x0, y0, cx, cy, x1, y1] of [[-ex, B - 40, 50, B - 70, 104, B], [W + ex, B - 90, 290, B - 70, 262, B], [150, B, 196, B - 50, 226, B]]) {
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(cx, cy, x1, y1);
        g.stroke();
      }
    } else if (P.deco === 'kelp') {
      g.strokeStyle = P.plant;
      g.lineWidth = 5;
      for (const x of [26, 108, 198, 284, 342]) {
        const top = B - 140 - ((x * 13) % 90);
        g.beginPath();
        g.moveTo(x, B);
        for (let y = B, k = 0; y > top; y -= 30, k++) g.quadraticCurveTo(x + (k % 2 ? -12 : 12), y - 15, x, y - 30);
        g.stroke();
      }
      // a starfish
      g.fillStyle = '#ff8a5a';
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? 3.5 : 9;
        g.lineTo(240 + Math.cos(a) * r, B - 6 + Math.sin(a) * r);
      }
      g.fill();
    } else if (P.deco === 'lava') {
      const glow = g.createLinearGradient(0, B - 90, 0, B);
      glow.addColorStop(0, 'rgba(255,120,30,0)');
      glow.addColorStop(1, 'rgba(255,120,30,0.28)');
      g.fillStyle = glow;
      g.fillRect(-ex, B - 90, W + 2 * ex, 90);
      for (const [lw, color] of [[5, 'rgba(255,120,30,0.35)'], [1.6, '#ffb03a']]) {
        g.strokeStyle = color;
        g.lineWidth = lw;
        for (const [x0, d] of [[20, 1], [140, -1], [250, 1]]) {
          g.beginPath();
          g.moveTo(x0, B + 6);
          g.lineTo(x0 + 18 * d, B + 14);
          g.lineTo(x0 + 30 * d, B + 10);
          g.lineTo(x0 + 52 * d, B + 22);
          g.stroke();
        }
      }
    } else if (P.deco === 'crystals') {
      for (const [x, hh, color] of [[40, 30, '#8a7aff'], [120, 20, '#7af0ff'], [215, 36, '#c58cff'], [300, 24, '#8a7aff'], [345, 18, '#7af0ff']]) {
        const glow = g.createRadialGradient(x, B - hh / 2, 2, x, B - hh / 2, hh);
        glow.addColorStop(0, `${color}66`);
        glow.addColorStop(1, `${color}00`);
        g.fillStyle = glow;
        g.fillRect(x - hh, B - hh * 1.5, hh * 2, hh * 2);
        g.fillStyle = color;
        g.globalAlpha = 0.85;
        g.beginPath();
        g.moveTo(x - 6, B);
        g.lineTo(x - 7, B - hh * 0.7);
        g.lineTo(x, B - hh);
        g.lineTo(x + 7, B - hh * 0.7);
        g.lineTo(x + 6, B);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(255,255,255,0.5)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, B - hh);
        g.lineTo(x, B - 2);
        g.stroke();
      }
    }
  }

  render() {
    const { ctx } = this;
    const { w, h, dpr, s, ox, oy } = this.view;
    const P = this.place;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the water layer is taller than the screen: copy the part the view has scrolled to
    const L = this.layer;
    const ls = this.layerScale;
    const sh = Math.min(L.height, Math.round(h * ls));
    const sy = clamp(this.cam * s * ls, 0, L.height - sh);
    ctx.drawImage(L, 0, sy, L.width, sh, 0, 0, w, (sh / ls) || h);
    ctx.translate(ox + this.shake.x, oy + this.shake.y);
    ctx.scale(s, s);
    const ex = ox / s + 2;
    const ey = oy / s + 2;
    ctx.save();
    ctx.translate(0, -this.cam);

    // sky through the day
    const k = clamp(1 - this.left / DAY, 0, 1);
    const SKY = P.sky;
    let a = SKY[0];
    let b = SKY[SKY.length - 1];
    for (let i = 0; i < SKY.length - 1; i++) {
      if (k >= SKY[i][0] && k <= SKY[i + 1][0]) {
        a = SKY[i];
        b = SKY[i + 1];
        break;
      }
    }
    const kk = (k - a[0]) / (b[0] - a[0] || 1);
    const sky = ctx.createLinearGradient(0, -ey, 0, SURFACE);
    sky.addColorStop(0, mix(a[1], b[1], kk));
    sky.addColorStop(1, mix(a[2], b[2], kk));
    ctx.fillStyle = sky;
    ctx.fillRect(-ex, -ey, W + 2 * ex, SURFACE + ey);
    this.drawSkyLights(P, k);
    this.drawShore(P, k, ex);

    // fish (behind the surface glare), only the ones in view
    const y0 = this.cam - ey - 70;
    const y1 = this.cam + H + ey + 70;
    for (const f of this.fish) if (f.y > y0 && f.y < y1) this.drawFish(f.sp, f.x, f.y, f.dir, 1, f.wig, f.state === 'hooked' && this.fight && this.fight.dash > 0);

    // surface
    ctx.fillStyle = P.glare;
    ctx.beginPath();
    ctx.moveTo(-ex, SURFACE);
    for (let x = -ex; x <= W + ex; x += 10) ctx.lineTo(x, SURFACE + Math.sin(x * 0.06 + this.t * 2) * 1.6);
    ctx.lineTo(W + ex, SURFACE + 3);
    ctx.lineTo(-ex, SURFACE + 3);
    ctx.fill();
    if (P.deco === 'roots') this.drawLilies();

    this.drawDock(P, ex);
    this.drawLine();
    this.fx.draw(ctx);
    ctx.restore();
    this.drawGauge();
    this.drawUI();
  }

  // a depth meter down the left side while the hook is in the water
  drawGauge() {
    const st = this.state;
    if (st !== 'water' && st !== 'fight') return;
    const { ctx } = this;
    const P = this.place;
    const x = 9;
    const top = 230;
    const bot = 590;
    const at = (y) => top + ((y - SURFACE) / (BOTTOM - SURFACE)) * (bot - top);
    const zi = ZONES.findIndex((z) => this.lure.y < z.bot + 4);
    const cur = zi < 0 ? ZONES.length - 1 : zi;
    ctx.fillStyle = 'rgba(8,18,40,0.7)';
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    roundRectPath(ctx, x - 5, top - 6, 10, bot - top + 12, 5);
    ctx.fill();
    ctx.stroke();
    ZONES.forEach((z, i) => {
      const a = at(i ? ZONES[i - 1].bot + 4 : SURFACE);
      const b = at(i < ZONES.length - 1 ? z.bot + 4 : BOTTOM);
      ctx.fillStyle = i === cur ? P.accent : mix(i < 4 ? P.water[i] : P.deep[i - 4], '#ffffff', 0.22);
      ctx.fillRect(x - 2.5, a + 1, 5, b - a - 2);
    });
    const my = at(this.lure.y);
    ctx.fillStyle = '#ff7aa8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, my, 4.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  // sun or moon, stars and the northern lights
  drawSkyLights(P, k) {
    const { ctx } = this;
    const starA = P.night ? 1 : P.sun === 'haze' ? 0 : clamp((k - 0.78) / 0.22, 0, 1) * 0.85;
    if (starA > 0) {
      ctx.fillStyle = '#ffffff';
      for (const st of this.stars) {
        ctx.globalAlpha = starA * (0.45 + 0.55 * Math.abs(Math.sin(this.t * 1.3 + st.p)));
        ctx.fillRect(st.x - st.r / 2, st.y - st.r / 2, st.r, st.r);
      }
      ctx.globalAlpha = 1;
    }
    if (P.aurora && k > 0.5) {
      const al = clamp((k - 0.5) / 0.3, 0, 1);
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 1 ? `rgba(170,130,255,${al * 0.35})` : `rgba(110,255,190,${al * 0.4})`;
        ctx.lineWidth = 16 - i * 4;
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 12) {
          const y = 40 + i * 18 + Math.sin(x * 0.018 + this.t * 0.4 + i * 1.7) * 14;
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    if (P.sun === 'moon') {
      const mx = lerp(60, 300, k);
      const my = 80 - Math.sin(k * Math.PI) * 32;
      const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 56);
      glow.addColorStop(0, 'rgba(220,225,255,0.45)');
      glow.addColorStop(1, 'rgba(220,225,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(mx - 60, my - 60, 120, 120);
      ctx.fillStyle = '#f2f0ff';
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(170,170,210,0.45)';
      for (const [dx, dy, r] of [[-6, -5, 5], [7, 4, 3.5], [-2, 9, 2.5]]) {
        ctx.beginPath();
        ctx.arc(mx + dx, my + dy, r, 0, TAU);
        ctx.fill();
      }
      // a shooting star now and then
      const sp = (this.t % 7) / 0.9;
      if (sp < 1) {
        const sx = lerp(320, 170, sp);
        const sy = lerp(20, 70, sp);
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - sp)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 26, sy - 9);
        ctx.stroke();
      }
      return;
    }
    const sx = lerp(20, 340, k);
    const sy = 150 - Math.sin(k * Math.PI) * 110;
    const haze = P.sun === 'haze';
    const sun = ctx.createRadialGradient(sx, sy, 3, sx, sy, 36);
    sun.addColorStop(0, haze ? 'rgba(255,210,160,0.95)' : 'rgba(255,250,220,1)');
    sun.addColorStop(0.45, haze ? 'rgba(255,100,50,0.7)' : k > 0.8 ? 'rgba(255,170,110,0.9)' : 'rgba(255,230,150,0.9)');
    sun.addColorStop(1, haze ? 'rgba(255,100,50,0)' : 'rgba(255,230,150,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(sx - 40, sy - 40, 80, 80);
  }

  // the far shore of each spot
  drawShore(P, k, ex) {
    const { ctx } = this;
    const S = SURFACE;
    if (P.shore === 'hills') {
      ctx.fillStyle = 'rgba(40,90,70,0.55)';
      ctx.beginPath();
      ctx.moveTo(150, S);
      ctx.quadraticCurveTo(230, S - 34, 300, S - 16);
      ctx.quadraticCurveTo(340, S - 26, W + ex, S - 12);
      ctx.lineTo(W + ex, S);
      ctx.fill();
    } else if (P.shore === 'palms') {
      ctx.fillStyle = 'rgba(30,120,100,0.6)';
      ctx.beginPath();
      ctx.moveTo(140, S);
      ctx.quadraticCurveTo(160, S - 9, 182, S);
      ctx.moveTo(196, S);
      ctx.quadraticCurveTo(256, S - 24, 330, S);
      ctx.fill();
      for (const [x, hh, lean] of [[262, 62, 6], [290, 46, -5]]) {
        const tx = x + lean;
        const ty = S - hh;
        ctx.strokeStyle = 'rgba(110,80,50,0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, S - 12);
        ctx.quadraticCurveTo(x - lean * 0.5, S - hh * 0.6, tx, ty);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(30,130,80,0.9)';
        for (const [dx, dy] of [[-22, 6], [-15, -8], [2, -12], [17, -6], [22, 8]]) {
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(tx + dx * 0.6, ty + dy - 6, tx + dx, ty + dy + 4);
          ctx.stroke();
        }
      }
    } else if (P.shore === 'peaks') {
      for (const [layer, color] of [[0, 'rgba(150,170,205,0.55)'], [1, 'rgba(95,115,155,0.85)']]) {
        const list = layer ? [[170, 50, 40], [232, 84, 50], [296, 62, 44], [356, 48, 40]] : [[140, 40, 36], [205, 66, 46], [268, 92, 50], [330, 70, 46]];
        for (const [x, hh, wd] of list) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(x - wd, S);
          ctx.lineTo(x, S - hh);
          ctx.lineTo(x + wd, S);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.moveTo(x - wd * 0.3, S - hh * 0.7);
          ctx.lineTo(x, S - hh);
          ctx.lineTo(x + wd * 0.3, S - hh * 0.7);
          ctx.lineTo(x + wd * 0.1, S - hh * 0.76);
          ctx.lineTo(x - wd * 0.08, S - hh * 0.68);
          ctx.fill();
        }
      }
    } else if (P.shore === 'cypress') {
      for (const [x, hh] of [[170, 70], [214, 94], [262, 78], [318, 98], [354, 72]]) {
        ctx.fillStyle = 'rgba(40,62,44,0.88)';
        ctx.beginPath();
        ctx.moveTo(x - 9, S);
        ctx.lineTo(x - 3, S - hh * 0.6);
        ctx.lineTo(x + 3, S - hh * 0.6);
        ctx.lineTo(x + 9, S);
        ctx.fill();
        for (const [dx, dy, rx, ry] of [[0, 0.78, 18, 12], [-9, 0.62, 14, 9], [10, 0.64, 14, 9], [0, 0.98, 11, 9]]) {
          ctx.beginPath();
          ctx.ellipse(x + dx, S - hh * dy, rx, ry, 0, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(160,180,140,0.55)';
        ctx.lineWidth = 1.4;
        for (const dx of [-12, -4, 6, 14]) {
          ctx.beginPath();
          ctx.moveTo(x + dx, S - hh * 0.6);
          ctx.lineTo(x + dx + 1, S - hh * 0.6 + 10 + Math.abs(dx) * 0.4);
          ctx.stroke();
        }
      }
      const mist = ctx.createLinearGradient(0, S - 34, 0, S);
      mist.addColorStop(0, 'rgba(225,240,225,0)');
      mist.addColorStop(1, 'rgba(225,240,225,0.5)');
      ctx.fillStyle = mist;
      ctx.fillRect(-ex, S - 34, W + 2 * ex, 34);
    } else if (P.shore === 'horizon') {
      // a lighthouse on a rock and a far-off sailboat
      ctx.fillStyle = 'rgba(60,70,90,0.85)';
      ctx.beginPath();
      ctx.ellipse(322, S, 24, 8, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f4f1ea';
      ctx.beginPath();
      ctx.moveTo(313, S - 6);
      ctx.lineTo(317, S - 48);
      ctx.lineTo(327, S - 48);
      ctx.lineTo(331, S - 6);
      ctx.fill();
      ctx.fillStyle = '#d84a3a';
      ctx.fillRect(314.5, S - 22, 15, 6);
      ctx.fillRect(316, S - 38, 12, 6);
      ctx.fillStyle = '#3a3a4a';
      ctx.fillRect(316, S - 56, 12, 8);
      ctx.fillStyle = '#ffe8a8';
      ctx.fillRect(318, S - 55, 8, 6);
      ctx.fillStyle = '#d84a3a';
      ctx.beginPath();
      ctx.moveTo(314, S - 56);
      ctx.lineTo(322, S - 64);
      ctx.lineTo(330, S - 56);
      ctx.fill();
      if (k > 0.6) {
        const lg = ctx.createRadialGradient(322, S - 52, 2, 322, S - 52, 34);
        lg.addColorStop(0, `rgba(255,240,180,${0.7 * clamp((k - 0.6) / 0.2, 0, 1)})`);
        lg.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(288, S - 86, 68, 68);
      }
      ctx.fillStyle = 'rgba(70,60,60,0.7)';
      ctx.beginPath();
      ctx.moveTo(198, S - 3);
      ctx.lineTo(218, S - 3);
      ctx.lineTo(214, S);
      ctx.lineTo(201, S);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(207, S - 4);
      ctx.lineTo(207, S - 24);
      ctx.lineTo(218, S - 5);
      ctx.fill();
    } else if (P.shore === 'volcano') {
      ctx.fillStyle = 'rgba(40,14,18,0.95)';
      ctx.beginPath();
      ctx.moveTo(150, S);
      ctx.lineTo(232, S - 92);
      ctx.lineTo(262, S - 92);
      ctx.lineTo(350, S);
      ctx.moveTo(300, S);
      ctx.lineTo(346, S - 40);
      ctx.lineTo(W + ex, S - 30);
      ctx.lineTo(W + ex, S);
      ctx.fill();
      const cg = ctx.createRadialGradient(247, S - 92, 2, 247, S - 92, 32);
      cg.addColorStop(0, 'rgba(255,170,60,0.85)');
      cg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(212, S - 126, 70, 70);
      ctx.strokeStyle = '#ff7a1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(244, S - 90);
      ctx.quadraticCurveTo(236, S - 50, 222, S - 4);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const p = (this.t * 0.12 + i / 5) % 1;
        ctx.fillStyle = `rgba(70,50,60,${0.4 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(247 + p * 34 + Math.sin(this.t + i) * 5, S - 98 - p * 90, 8 + p * 18, 0, TAU);
        ctx.fill();
      }
    } else if (P.shore === 'isles') {
      ctx.fillStyle = 'rgba(30,22,72,0.92)';
      ctx.beginPath();
      ctx.moveTo(140, S);
      ctx.quadraticCurveTo(200, S - 40, 250, S - 12);
      ctx.quadraticCurveTo(300, S - 48, W + ex, S - 18);
      ctx.lineTo(W + ex, S);
      ctx.fill();
      for (const [x, y] of [[198, S - 20], [286, S - 30], [332, S - 22], [236, S - 12]]) {
        const lg = ctx.createRadialGradient(x, y, 0.5, x, y, 9);
        lg.addColorStop(0, 'rgba(122,240,255,0.95)');
        lg.addColorStop(1, 'rgba(122,240,255,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(x - 9, y - 9, 18, 18);
      }
    }
  }

  // lily pads bobbing on the swamp's surface, one with a flower
  drawLilies() {
    const { ctx } = this;
    for (const [x, r] of [[172, 14], [238, 11], [318, 15]]) {
      const y = SURFACE + 1 + Math.sin(x * 0.06 + this.t * 2) * 1.6;
      ctx.fillStyle = '#4f8a3a';
      ctx.beginPath();
      ctx.ellipse(x, y + 1.5, r, r * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#6fae4a';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.34, 0, 0.3, TAU - 0.05);
      ctx.lineTo(x, y);
      ctx.fill();
      if (x === 318) {
        ctx.fillStyle = '#ffb8d8';
        for (const dx of [-3, 3, 0]) {
          ctx.beginPath();
          ctx.ellipse(x + 4 + dx, y - 3 - (dx ? 0 : 2), 2.6, 4, dx * 0.15, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(x + 4, y - 3, 1.6, 0, TAU);
        ctx.fill();
      }
    }
  }

  // what the angler stands on, the bucket, the angler and the rod
  drawDock(P, ex) {
    const { ctx } = this;
    const S = SURFACE;
    const deck = (top, under, post, posts = [24, 88]) => {
      ctx.fillStyle = post;
      for (const x of posts) ctx.fillRect(x - 5, 150, 10, 110);
      ctx.fillStyle = top;
      ctx.fillRect(-ex, 148, 112 + ex, 12);
      ctx.fillStyle = under;
      ctx.fillRect(-ex, 160, 112 + ex, 4);
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1;
      for (let x = 10; x < 112; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 148);
        ctx.lineTo(x, 160);
        ctx.stroke();
      }
    };
    if (P.stand === 'pier') {
      ctx.fillStyle = '#b89a7a';
      for (const x of [6, 104]) ctx.fillRect(x - 2, 122, 4, 28);
      ctx.strokeStyle = '#e0c890';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, 125);
      ctx.quadraticCurveTo(55, 140, 104, 125);
      ctx.stroke();
      deck('#ead8b8', '#c8ad88', '#b89a7a');
    } else if (P.stand === 'ice') {
      ctx.fillStyle = 'rgba(200,235,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(-ex, S + 4);
      ctx.lineTo(116, S + 4);
      ctx.lineTo(100, S + 34);
      ctx.lineTo(60, S + 46);
      ctx.lineTo(-ex, S + 40);
      ctx.fill();
      ctx.fillStyle = '#cfe8f5';
      ctx.beginPath();
      ctx.moveTo(-ex, 150);
      ctx.lineTo(108, 150);
      ctx.lineTo(114, 166);
      ctx.lineTo(109, 182);
      ctx.lineTo(116, S + 4);
      ctx.lineTo(-ex, S + 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110,160,200,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(30, 156);
      ctx.lineTo(40, 172);
      ctx.lineTo(34, 188);
      ctx.moveTo(84, 160);
      ctx.lineTo(78, 176);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-ex, 153);
      ctx.quadraticCurveTo(20, 142, 52, 147);
      ctx.quadraticCurveTo(84, 143, 110, 151);
      ctx.lineTo(-ex, 153);
      ctx.fill();
    } else if (P.stand === 'boardwalk') {
      ctx.fillStyle = '#3a2e20';
      ctx.save();
      for (const [x, r] of [[22, -0.06], [90, 0.05]]) {
        ctx.save();
        ctx.translate(x, 150);
        ctx.rotate(r);
        ctx.fillRect(-5, 0, 10, 110);
        ctx.restore();
      }
      ctx.restore();
      deck('#6a5638', '#4a3c26', 'rgba(0,0,0,0)', []);
      ctx.fillStyle = '#6a8a3a';
      for (const x of [8, 30, 62, 96]) {
        ctx.beginPath();
        ctx.ellipse(x, 163, 7, 4, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillRect(x - 1, 163, 2, 6 + (x % 7));
      }
    } else if (P.stand === 'boat') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-ex, 146);
      ctx.lineTo(116, 146);
      ctx.quadraticCurveTo(112, 186, 92, S + 12);
      ctx.lineTo(-ex, S + 12);
      ctx.closePath();
      ctx.fillStyle = '#d84a3a';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(-ex, 154, 130 + ex, 8);
      ctx.fillStyle = 'rgba(20,30,60,0.35)';
      ctx.fillRect(-ex, S - 2, 130 + ex, 20);
      ctx.restore();
      ctx.fillStyle = '#8a3a2a';
      ctx.fillRect(-ex, 143, 118 + ex, 5);
    } else if (P.stand === 'rock') {
      ctx.fillStyle = '#2a1a1e';
      ctx.beginPath();
      ctx.moveTo(-ex, 150);
      ctx.lineTo(20, 146);
      ctx.lineTo(60, 149);
      ctx.lineTo(104, 147);
      ctx.lineTo(116, 160);
      ctx.lineTo(110, 176);
      ctx.lineTo(120, S + 8);
      ctx.lineTo(-ex, S + 8);
      ctx.fill();
      for (const [lw, color] of [[5, 'rgba(255,120,30,0.35)'], [1.5, '#ffb03a']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(14, 156);
        ctx.lineTo(30, 170);
        ctx.lineTo(24, 186);
        ctx.moveTo(70, 154);
        ctx.lineTo(84, 168);
        ctx.lineTo(96, 166);
        ctx.stroke();
      }
    } else if (P.stand === 'lantern') {
      deck('#5a4a8a', '#3f336a', '#3f336a');
      ctx.fillStyle = '#2a2250';
      ctx.fillRect(6, 104, 4, 44);
      const fl = 0.85 + 0.15 * Math.sin(this.t * 7);
      const lg = ctx.createRadialGradient(8, 100, 2, 8, 100, 40 * fl);
      lg.addColorStop(0, 'rgba(255,230,160,0.55)');
      lg.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(-34, 58, 84, 84);
      ctx.fillStyle = '#ffe8a8';
      ctx.beginPath();
      roundRectPath(ctx, 2, 92, 12, 14, 3);
      ctx.fill();
    } else {
      deck('#9c6b3f', '#7d5433', '#6b4a2e');
    }
    // bucket of the day's catch
    ctx.fillStyle = '#5b8fd1';
    ctx.beginPath();
    ctx.moveTo(22, 128);
    ctx.lineTo(44, 128);
    ctx.lineTo(41, 148);
    ctx.lineTo(25, 148);
    ctx.fill();
    if (this.count) {
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.ellipse(33, 127, 9, 3, 0, 0, TAU);
      ctx.fill();
    }
    // the angler: coat, bucket hat, rod
    const tension = this.fight ? this.fight.tension : 0;
    const lean = this.state === 'charge' ? -this.power * 0.25 : this.holding ? 0.06 : 0;
    ctx.save();
    ctx.translate(68, 148);
    ctx.rotate(lean);
    ctx.fillStyle = P.coat;
    ctx.beginPath();
    roundRectPath(ctx, -12, -32, 24, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath();
    ctx.arc(0, -40, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = P.hat;
    ctx.beginPath();
    ctx.ellipse(0, -46, 15, 4, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    roundRectPath(ctx, -9, -56, 18, 11, 5);
    ctx.fill();
    ctx.fillStyle = '#2a1d14';
    ctx.beginPath();
    ctx.arc(4, -40, 1.4, 0, TAU);
    ctx.fill();
    ctx.restore();
    // rod: bends with line tension and swings back while charging
    const back = this.state === 'charge' ? this.power : 0;
    const tip = this.rodTip();
    ctx.strokeStyle = '#3b2a1e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(80, 132);
    ctx.quadraticCurveTo(102 - back * 20, 112 - back * 30 + tension * 8, tip.x, tip.y);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.arc(82, 130, 4, 0, TAU);
    ctx.fill();
  }

  rodTip() {
    const back = this.state === 'charge' ? this.power : 0;
    const tension = this.fight ? this.fight.tension : 0;
    return { x: TIP.x - back * 46, y: TIP.y - back * 34 + tension * 16 };
  }

  drawLine() {
    const { ctx } = this;
    const st = this.state;
    if (st === 'ready' || st === 'charge' || st === 'intro' || st === 'over' || st === 'landed') {
      const tip = this.rodTip();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x, tip.y + 22);
      ctx.stroke();
      this.hookAt(tip.x, tip.y + 22);
      return;
    }
    const tip = this.rodTip();
    const L = this.lure;
    const tension = this.fight ? this.fight.tension : 0.35;
    const sag = (1 - Math.min(1, tension * 1.3)) * 36;
    ctx.strokeStyle = this.fight && tension > 0.8 ? '#ff8a8a' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + L.x) / 2, (tip.y + L.y) / 2 + sag, L.x, L.y);
    ctx.stroke();
    if (st !== 'fight') this.hookAt(L.x, L.y);
  }

  hookAt(x, y) {
    const { ctx } = this;
    ctx.strokeStyle = '#d7dde5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y + 3, 3, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#ff7aa8';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 6, 3.5, 2.2, 0.4 + Math.sin(this.t * 6) * 0.3, 0, TAU);
    ctx.fill();
  }

  drawUI() {
    const { ctx } = this;
    const st = this.state;
    if (st === 'ready') {
      const pulse = 0.6 + 0.4 * Math.sin(this.t * 4);
      ctx.globalAlpha = pulse;
      this.tag(196, 60, 'Hold to cast', '#ffffff', 'rgba(10,30,60,0.75)');
      ctx.globalAlpha = 1;
    } else if (st === 'charge') {
      const x0 = 150;
      ctx.fillStyle = 'rgba(10,30,60,0.75)';
      ctx.beginPath();
      roundRectPath(ctx, x0, 50, 180, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      roundRectPath(ctx, x0 + 3, 53, 174 * this.power, 10, 5);
      ctx.fill();
      this.tag(240, 30, 'Let go to cast', '#ffffff', 'rgba(10,30,60,0.75)');
      const tx = 140 + this.power * 196;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(tx, SURFACE + 1 - this.cam, 14, 4, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (st === 'water') {
      const zi = ZONES.findIndex((zz) => this.lure.y < zz.bot + 4);
      const name = this.place.zones[zi < 0 ? ZONES.length - 1 : zi];
      const ly = this.lure.y - this.cam;
      if (this.lure.y > SURFACE + 8) {
        // the depth's name sits beside the hook, on whichever side has room
        ctx.font = `900 12px ${FONT}`;
        const half = (ctx.measureText(name).width + 18) / 2;
        const right = this.lure.x + 16 + half * 2 < W - 4;
        this.tag(right ? this.lure.x + 16 + half : this.lure.x - 16 - half, ly, name, '#e6f6ff', 'rgba(10,30,60,0.7)');
      }
      const f = this.target;
      if (f && f.state === 'bite') {
        const pop = Math.min(1, f.t / 0.12);
        ctx.font = `900 ${Math.round(34 * pop)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#3b2a0c';
        ctx.lineWidth = 4;
        ctx.strokeText('!', this.lure.x, ly - 34);
        ctx.fillText('!', this.lure.x, ly - 34);
        this.tag(this.lure.x, ly - 62, 'TAP!', '#2b1a00', '#ffe066');
      } else if (this.save.caught < 2) {
        this.tag(196, 60, this.holding ? 'Reeling in…' : 'Wait for a bite', '#ffffff', 'rgba(10,30,60,0.75)');
      }
    } else if (st === 'fight') {
      const F = this.fight;
      const x0 = 70;
      const wd = 220;
      ctx.fillStyle = 'rgba(10,30,60,0.8)';
      ctx.beginPath();
      roundRectPath(ctx, x0 - 6, 22, wd + 12, 30, 15);
      ctx.fill();
      // safe band in the middle, danger at the right end
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x0, 31, wd, 12);
      ctx.fillStyle = 'rgba(80,220,120,0.35)';
      ctx.fillRect(x0 + wd * 0.15, 31, wd * 0.6, 12);
      ctx.fillStyle = 'rgba(255,80,80,0.45)';
      ctx.fillRect(x0 + wd * 0.85, 31, wd * 0.15, 12);
      const tx = x0 + wd * clamp(F.tension, 0, 1);
      ctx.fillStyle = F.tension > 0.85 ? '#ff5d5d' : F.tension < 0.08 ? '#9fb3c8' : '#ffffff';
      ctx.beginPath();
      roundRectPath(ctx, tx - 4, 26, 8, 22, 4);
      ctx.fill();
      ctx.font = `900 10px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('LINE', x0 - 2, 16);
      let msg = '';
      if (F.dash > 0 && this.holding) msg = 'It\'s thrashing! Let go!';
      else if (F.tension > 0.85) msg = 'Too tight!';
      else if (F.slack > 0.4) msg = 'Reel it in!';
      if (msg) this.tag(W / 2, 74, msg, '#ffffff', F.slack > 0.4 && !(F.dash > 0) ? 'rgba(40,90,160,0.9)' : 'rgba(200,50,50,0.9)');
    } else if (st === 'landed') this.drawCard();
  }

  drawCard() {
    const { ctx } = this;
    const c = this.card;
    const pop = Math.min(1, c.t / 0.25);
    const sc = 0.8 + 0.2 * (1 - Math.pow(1 - pop, 3));
    ctx.save();
    ctx.translate(W / 2, 300);
    ctx.scale(sc, sc);
    ctx.globalAlpha = Math.min(1, c.t / 0.15) * (c.t > 2.3 ? Math.max(0, 1 - (c.t - 2.3) / 0.3) : 1);
    ctx.fillStyle = 'rgba(12,24,52,0.92)';
    ctx.beginPath();
    roundRectPath(ctx, -130, -92, 260, 184, 22);
    ctx.fill();
    ctx.strokeStyle = c.sp.glow || '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (c.isNew || c.record) this.tag(0, -92, c.isNew ? 'NEW FISH!' : 'BIGGEST YET!', '#2b1a00', '#ffe066');
    // fit the whole fish, fins and all, in the top of the card
    const b = bounds(c.sp);
    const fs = Math.min(2.2, 210 / (b.x1 - b.x0), 86 / (b.y1 - b.y0));
    this.drawFish(c.sp, -((b.x0 + b.x1) / 2) * fs, -34 - ((b.y0 + b.y1) / 2) * fs, 1, fs, this.t * 3, false);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText(c.sp.name, 0, 22);
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(`${kgText(c.kg)} · ${rarity(c.sp)}`, 0, 46);
    ctx.font = `900 20px ${FONT}`;
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`+${money(c.price)}`, 0, 72);
    ctx.restore();
  }

  drawFish(sp, x, y, dir, scale, wig, thrash, ctx = this.ctx) {
    const L = sp.len;
    const ht = heightOf(sp);
    const w = Math.sin(wig) * (thrash ? 0.5 : 0.18);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);
    if (thrash) ctx.rotate(Math.sin(this.t * 30) * 0.2);
    if (sp.glow) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, L * 0.9);
      g.addColorStop(0, `${sp.glow}55`);
      g.addColorStop(1, `${sp.glow}00`);
      ctx.fillStyle = g;
      ctx.fillRect(-L, -L, L * 2, L * 2);
    }
    if (sp.clear) ctx.globalAlpha *= 0.6;
    if (sp.ring) this.ring(ctx, sp, L, ht, Math.PI, TAU);
    // tail
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(-L * 0.4, 0);
    if (sp.shark) {
      ctx.lineTo(-L * 0.72, -ht * 0.85 + w * L * 0.3);
      ctx.lineTo(-L * 0.6, w * L * 0.1);
      ctx.lineTo(-L * 0.66, ht * 0.5 + w * L * 0.3);
    } else {
      ctx.lineTo(-L * 0.68, -ht * 0.55 + w * L * 0.3);
      ctx.lineTo(-L * 0.68, ht * 0.55 + w * L * 0.3);
    }
    ctx.closePath();
    ctx.fill();
    // a squid's arms reach out ahead of it
    if (sp.squid) {
      ctx.strokeStyle = sp.color;
      ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const oy = (k - 2.5) * ht * 0.12;
        const len = L * (k % 3 === 0 ? 0.5 : 0.36);
        ctx.lineWidth = Math.max(1.2, ht * (k % 3 === 0 ? 0.09 : 0.13));
        ctx.beginPath();
        ctx.moveTo(L * 0.36, oy);
        ctx.quadraticCurveTo(L * 0.36 + len * 0.5, oy + Math.sin(wig + k) * ht * 0.3, L * 0.36 + len, oy * 1.6 + Math.sin(wig * 1.3 + k) * ht * 0.25);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    // back fin
    ctx.fillStyle = sp.fin;
    if (sp.sail && sp.eel) {
      ctx.fillRect(-L * 0.42, -ht * 0.78, L * 0.86, ht * 0.4);
    } else if (sp.sail) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.3, -ht * 0.3);
      ctx.quadraticCurveTo(-L * 0.14, -ht * 1.9, L * 0.24, -ht * 0.4);
      ctx.closePath();
      ctx.fill();
    } else if (sp.shark) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.12, -ht * 0.42);
      ctx.lineTo(-L * 0.02, -ht * 1.05);
      ctx.lineTo(L * 0.12, -ht * 0.42);
      ctx.fill();
    } else if (!sp.eel && !sp.squid) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.15, -ht * 0.4);
      ctx.quadraticCurveTo(0, -ht * 0.85, L * 0.12, -ht * 0.4);
      ctx.fill();
    }
    if (sp.spikes) {
      const sl = Math.max(2.5, L * 0.09);
      const rx = L * 0.5;
      const ry = ht * 0.5;
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU + 0.13;
        if (Math.cos(a) < -0.85) continue;
        ctx.moveTo(Math.cos(a - 0.14) * rx * 0.9, Math.sin(a - 0.14) * ry * 0.9);
        ctx.lineTo(Math.cos(a) * (rx + sl), Math.sin(a) * (ry + sl));
        ctx.lineTo(Math.cos(a + 0.14) * rx * 0.9, Math.sin(a + 0.14) * ry * 0.9);
        ctx.closePath();
      }
      ctx.fill();
    }
    // body
    if (sp.rainbow) {
      const g = ctx.createLinearGradient(-L * 0.5, 0, L * 0.5, 0);
      RAINBOW.forEach((col, i) => g.addColorStop(i / (RAINBOW.length - 1), col));
      ctx.fillStyle = g;
    } else ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.5, ht * 0.5, 0, 0, TAU);
    ctx.fill();
    if (sp.shark) {
      ctx.beginPath();
      ctx.moveTo(L * 0.36, -ht * 0.34);
      ctx.quadraticCurveTo(L * 0.62, -ht * 0.14, L * 0.6, ht * 0.04);
      ctx.quadraticCurveTo(L * 0.5, ht * 0.28, L * 0.34, ht * 0.32);
      ctx.closePath();
      ctx.fill();
    }
    if (sp.belly) {
      ctx.fillStyle = sp.belly;
      ctx.beginPath();
      ctx.ellipse(L * 0.02, ht * 0.2, L * 0.4, ht * 0.24, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, ht * 0.18, L * 0.4, ht * 0.22, 0, 0, TAU);
      ctx.fill();
    }
    if (sp.stripes) {
      ctx.fillStyle = sp.stripes;
      for (const sx of [-0.2, 0, 0.2]) ctx.fillRect(L * sx - 1.5, -ht * 0.42, 3, ht * 0.6);
    }
    if (sp.band) {
      ctx.fillStyle = sp.band;
      ctx.fillRect(-L * 0.38, -ht * 0.08, L * 0.7, ht * 0.18);
    }
    if (sp.spots) {
      ctx.fillStyle = sp.spots;
      for (let k = 0; k < 5; k++) ctx.fillRect(-L * 0.3 + k * L * 0.13, -ht * 0.2 + (k % 2) * ht * 0.2, 2.2, 2.2);
    }
    if (sp.shark && !sp.dark) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      for (const gx of [0.17, 0.21, 0.25]) {
        ctx.beginPath();
        ctx.moveTo(L * gx, -ht * 0.16);
        ctx.lineTo(L * gx - 1.5, ht * 0.12);
        ctx.stroke();
      }
    }
    // eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(L * 0.3, -ht * 0.1, Math.max(1.8, L * 0.06), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#10202e';
    ctx.beginPath();
    ctx.arc(L * 0.31, -ht * 0.1, Math.max(1, L * 0.03), 0, TAU);
    ctx.fill();
    if (sp.whiskers) {
      ctx.strokeStyle = sp.fin;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(L * 0.45, 0);
      ctx.quadraticCurveTo(L * 0.6, ht * 0.3, L * 0.55, ht * 0.6);
      ctx.moveTo(L * 0.45, ht * 0.08);
      ctx.quadraticCurveTo(L * 0.7, ht * 0.2, L * 0.68, ht * 0.45);
      ctx.stroke();
    }
    if (sp.sword) {
      ctx.strokeStyle = sp.fin;
      ctx.lineWidth = Math.max(1.5, ht * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(L * 0.44, ht * 0.02);
      ctx.lineTo(L * 0.92, -ht * 0.02);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    if (sp.wings) {
      ctx.fillStyle = sp.fin;
      ctx.globalAlpha *= 0.9;
      ctx.beginPath();
      ctx.moveTo(L * 0.14, ht * 0.05);
      ctx.quadraticCurveTo(-L * 0.08, -ht * 1.5, -L * 0.44, -ht * 1.1 + w * L * 0.2);
      ctx.lineTo(-L * 0.1, ht * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha /= 0.9;
    }
    if (sp.angler) {
      ctx.strokeStyle = sp.fin;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(L * 0.2, -ht * 0.45);
      ctx.quadraticCurveTo(L * 0.4, -ht * 1.2, L * 0.62, -ht * 0.7);
      ctx.stroke();
      ctx.fillStyle = sp.glow || sp.fin;
      ctx.beginPath();
      ctx.arc(L * 0.62, -ht * 0.7, 3 + Math.sin(this.t * 4) * 0.8, 0, TAU);
      ctx.fill();
    }
    if (sp.flame) {
      for (let k = 0; k < 3; k++) {
        const fx = -L * 0.22 + k * L * 0.17;
        const top = -ht * 0.48 * Math.sqrt(Math.max(0, 1 - (fx / (L * 0.5)) ** 2));
        const fh = Math.max(5, L * 0.14) * (0.8 + 0.2 * Math.sin(this.t * 12 + k * 2));
        for (const [col, q] of [['#ff7a1a', 1], ['#ffd23f', 0.55]]) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(fx - fh * 0.35 * q, top);
          ctx.quadraticCurveTo(fx - fh * 0.3 * q, top - fh * 0.6 * q, fx, top - fh * q);
          ctx.quadraticCurveTo(fx + fh * 0.3 * q, top - fh * 0.6 * q, fx + fh * 0.35 * q, top);
          ctx.fill();
        }
      }
    }
    if (sp.crown) {
      const cs = Math.max(5, L * 0.14);
      const cx = L * 0.3;
      const cy = -ht * 0.38;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(cx - cs * 0.5, cy);
      ctx.lineTo(cx - cs * 0.5, cy - cs * 0.7);
      ctx.lineTo(cx - cs * 0.25, cy - cs * 0.35);
      ctx.lineTo(cx, cy - cs * 0.85);
      ctx.lineTo(cx + cs * 0.25, cy - cs * 0.35);
      ctx.lineTo(cx + cs * 0.5, cy - cs * 0.7);
      ctx.lineTo(cx + cs * 0.5, cy);
      ctx.closePath();
      ctx.fill();
    }
    if (sp.ring) this.ring(ctx, sp, L, ht, 0, Math.PI);
    ctx.restore();
  }

  // half of a planet-style ring: the back half goes behind the body, the front half in front of it
  ring(ctx, sp, L, ht, a0, a1) {
    ctx.save();
    ctx.rotate(-0.28);
    ctx.strokeStyle = sp.dark ? sp.fin : 'rgba(255,232,176,0.9)';
    ctx.lineWidth = Math.max(2, ht * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.78, ht * 0.2, 0, a0, a1);
    ctx.stroke();
    ctx.restore();
  }

  tag(x, y, text, fg, bg) {
    const { ctx } = this;
    ctx.font = `900 12px ${FONT}`;
    const tw = ctx.measureText(text).width + 18;
    ctx.fillStyle = bg;
    ctx.beginPath();
    roundRectPath(ctx, x - tw / 2, y - 11, tw, 22, 11);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }
}

export { FISH, PLACES, priceOf };
