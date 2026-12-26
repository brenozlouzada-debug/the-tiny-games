// chess.js — Chess
// Real chess, reused from Chess Arena: the same rules engine, computer players, puzzles and piece set.
// Play the computer (Pebble, Gambit or Zugzwang), pass the phone to a friend, solve checkmate puzzles, or race
// the clock in Puzzle Rush. Tap a piece and then a glowing square, or drag it. Your game is saved if you leave.
import { Game, lerp, shuffle, roundRectPath } from './kit.js';
import { Chess, AI } from './chesseng.js';

const SQ = 42;
const BX = 12;
const BY = 92;
const LIGHT = '#f0d9b5';
const DARK = '#b58863';
const FRAME = '#5b3b22';
const BOTS = {
  easy: { name: 'Pebble', label: 'Easy', blurb: 'still learning', face: '🪨' },
  medium: { name: 'Gambit', label: 'Medium', blurb: 'plays solid', face: '🦊' },
  hard: { name: 'Zugzwang', label: 'Hard', blurb: 'thinks ahead', face: '🦉' },
};
const RUSH_TIME = 180;
const RUSH_LIVES = 3;
const START_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const ORDER = ['q', 'r', 'b', 'n', 'p'];

// the puzzles and Puzzle Rush positions from Chess Arena
const PUZZLES = [
  { id: 'backrank', name: 'Back rank', n: 1, fen: '6k1/5ppp/8/8/8/1q6/5PPP/4R1K1 w - - 0 1', tip: 'The king is boxed in by its own pawns.' },
  { id: 'smother', name: 'Smothered mate', n: 1, fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', tip: 'The king has no room. Which piece can jump in?' },
  { id: 'ladder', name: 'Rook ladder', n: 1, fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', tip: 'One rook guards the 7th rank already.' },
  { id: 'fool', name: "Fool's mate", n: 1, fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', tip: "White opened up the king's diagonal." },
  { id: 'scholar', name: "Scholar's mate", n: 1, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', tip: 'f7 is guarded only by the king.' },
  { id: 'arabian', name: 'Arabian mate', n: 1, fen: '7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1', tip: 'The knight covers the squares the rook cannot.' },
  { id: 'epaulette', name: 'Epaulette mate', n: 1, fen: '3rkr2/8/8/8/8/8/Q7/4K3 w - - 0 1', tip: 'The rooks on either side block their own king.' },
  { id: 'legal', name: "Légal's trap", n: 1, fen: 'rn1q1bnr/ppp1kB1p/3p2p1/4N3/4P3/2N5/PPPP1PPP/R1BbK2R w KQ - 0 7', tip: 'White gave up the queen for this. Finish it.' },
  { id: 'promote', name: 'Promote and mate', n: 1, fen: 'k7/2P5/1K6/8/8/8/8/8 w - - 0 1', tip: 'A new piece can arrive with check.' },
  { id: 'backblack', name: 'Back rank, Black', n: 1, fen: '4r1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', tip: "White's king has the same problem." },
  { id: 'qsac', name: 'Queen sacrifice', n: 2, fen: '3r2k1/5ppp/1q6/8/8/8/3Q1PPP/3R2K1 w - - 0 1', tip: 'Give up the queen to open the d-file.' },
  { id: 'philidor', name: 'Philidor smother', n: 2, fen: '5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1', tip: 'Make the rook fill the last free square.' },
  { id: 'blackstrike', name: 'Black strikes back', n: 2, fen: '3r2k1/3q1ppp/8/8/8/1Q6/5PPP/3R2K1 b - - 0 1', tip: 'Two pieces on the d-file beat one.' },
  { id: 'anastasia', name: "Anastasia's mate", n: 2, fen: 'r6k/pb2Nppp/8/7Q/8/4R3/5PPP/6K1 w - - 0 1', tip: 'Open the h-file, whatever it costs.' },
];
const RUSH_M1 = [
  'k1r4Q/p1p2b2/p7/4q3/8/P4P2/2n5/7K w - - 1 39',
  'r3k2r/p1pp1ppp/5P2/2n1p3/p2P4/1P3Q1K/3P3P/1NB2B1R w kq - 0 16',
  'r1b3r1/p1p2k2/p1q1p3/7p/P2P4/8/6N1/3QR1K1 b - - 6 31',
  'r1b1k2r/pppp1pp1/2n1pq2/4n3/1bP5/4P1pP/P2PBP2/RNBQ1KNR b kq - 0 11',
  '8/p3b3/3k3p/1p6/3K1p2/1p2B3/1P3n2/8 b - - 0 53',
  '2r5/7p/7p/2p5/p3pK1k/P3n3/1PP5/4R3 w - - 2 37',
  'r1bqkbnr/2ppp2p/p1n2p2/6p1/2p1P3/5Q2/PPPP1PPP/R1B1KBNR w KQkq - 0 7',
  '3qr2k/p1p3p1/b1pp1p2/B1b5/P6p/1Q1Pp1P1/1P6/3R1KNR w - - 0 23',
  'k7/rp6/p2p1p2/3P1P2/2Bp2P1/8/P1PK3R/5R2 w - - 0 39',
  'r3kb1r/ppp3p1/8/3ppQ1p/P4p2/5P2/RPP3PP/5BKR b kq - 1 16',
  '5b1r/1r2k1p1/1pq2n2/p4bNp/3P3P/PP2pP2/1R2P1B1/1N2K1R1 b - - 5 25',
  '1rb1qk2/pppppp2/2n5/8/2P1P1p1/N2P4/PP3KPQ/2R2BN1 w - - 7 18',
  'r1b1k1nr/1pp2ppp/2nppq2/p7/3P1PPb/7P/PPPKP2R/RNBQ1BN1 b kq - 4 8',
  'r1b3nr/1ppk1ppp/2nppq2/p7/3P1PPb/7P/PPPKP1BR/RNBQ2N1 b - - 6 9',
  'r1b1kb2/p2p1pp1/3p4/6qp/pP1p4/7P/P3PPP1/RN2KB1R b KQq b3 0 14',
  '3k4/2n5/1p6/7p/KP6/1P3N2/6r1/8 b - - 0 54',
  '2rb2nr/6pk/2p2p1p/p1np1PP1/P3P2P/2N1P3/1PKB4/3RNR2 w - - 1 34',
  '7k/7p/5p1K/2p3p1/4Q3/B5PP/5R2/1q6 w - - 0 38',
  '5Rnr/7k/7p/1pp5/1rP2N1P/6P1/1P2B3/3K4 w - - 0 46',
  '6kr/p7/5PPn/1p6/8/8/PPP1KP1P/3R3R w - - 1 23',
  '5k2/2rBbP2/pp6/q1p1N2r/P1P1Pn2/7p/5P2/3R2RK w - - 2 42',
  '3qkb1r/rpR3p1/5p2/p7/P2n1p2/1p2p3/1B2P1bN/1Q2K2R w - - 0 29',
  '1r2k2r/pp5p/P1b5/Q1p1p1p1/2P2p1b/R1N3p1/4P3/2B2KN1 b k - 1 23',
  '4r1nr/p2qkpp1/P1pb1n2/3pP2p/2p4P/2P1PK2/1P3P1P/RNBQR3 b - - 0 18',
  '3rkr2/p2npq2/Np4pb/3p1p1p/PQ1PnP1P/5K2/1PPBP1PR/3R1BN1 w - - 9 26',
  'rn2kb1r/1ppbppp1/7n/p2P3p/P1P5/8/1P1PKPPP/RqBQ1BNR b kq - 3 10',
  '1n4nr/r1qp1Qpk/1pp2p1p/p3pP2/Pb4P1/3PP3/1PP4P/RNBK2NR w - - 6 17',
  '4k1r1/2P2pp1/3P4/p3p2P/P2r1q2/6p1/1K6/8 w - - 1 40',
  '8/2pp3p/2n3rp/4r2k/p2PN3/P4K2/1PP5/4R3 w - - 0 26',
  'r1b1kb1r/1pp1np1p/6p1/1N2p2P/2p5/5P2/P1P1P1P1/2RQKBNR w Kkq - 0 13',
  'b5k1/2p1n1pp/r1p5/p3P3/4K1P1/P7/4P2P/2BQ1R2 w - - 3 21',
  '6k1/1bp1n1pp/r1p5/p3P3/P4RP1/5K2/4P2P/2BQ4 w - - 3 24',
  'r1k5/p3np1n/P5pr/2b1B2p/Q1P2P1P/1P2P2q/5K2/3R2R1 w - - 6 44',
  'r4rk1/1pp4p/5ppK/5q2/p1P1p3/RPQ1B2P/6P1/1N3B1R b - - 0 23',
  'k7/p7/8/p7/2Q5/P4P2/3r4/7K w - - 0 44',
  'nrq2br1/pb1p1p2/1p2k2p/2p3p1/2P1P2P/2QNB3/PP3NP1/RB3R1K w - - 0 28',
  'r3k1nr/p2q1pp1/P1p2n2/1p1pp2p/1b5P/3BPK2/1PPP1P1P/RNBQR3 b k - 3 14',
  '4kb1r/p6p/1rP2p1p/3ppQ1P/3P2P1/8/3KP2N/5B2 w k - 0 21',
  '1r5r/pP2k2p/8/Q1p1p1p1/N1P4b/R5p1/4Pp2/2B2KNb b - - 1 27',
  '2Q2b1r/4p3/1k5p/4P2P/4PK2/1P3P2/8/6q1 b - - 0 45',
  'r3kb1r/p1p3pp/1p2b3/3pppP1/P1nqnP2/3P3P/NPP1K3/1RBQ2NR b kq - 0 16',
  '8/p5pk/2pp4/8/Pb3p1P/3bp3/5r2/2RK2NR b - - 5 35',
  'r7/2pp4/3k4/p2p1pQq/3P4/P6P/RPPK1P2/1N6 w - - 2 21',
  '1rr5/1p1nkp2/3p1p1p/p6P/2p2PQ1/2P1P2P/P2q2BR/K7 b - - 2 31',
  'r2rk3/1p3p2/3p1p1p/p6P/2p2P2/2PnP2P/P2q2BR/1K2Q3 b - - 12 36',
  '6k1/Q7/6P1/4P3/3K3p/5R2/2q5/8 w - - 2 67',
  '8/P2R4/1p3b2/8/2P2k2/q2P2p1/8/1K6 b - - 8 71',
  'r1bq1b1r/pppnp1p1/4kp1p/8/4P3/PPN1BNP1/2P1KP1R/R2Q1B2 w - - 0 12',
  '4k3/2p5/p3p1p1/P1p1P1P1/P3K3/2p2PP1/2P5/3q4 b - - 0 38',
  'r3k3/Q7/p2P2pq/P4p2/3P4/2KBp1pP/2P3R1/8 w - - 1 45',
  'r1b3nr/pp3p2/5kp1/2b1n3/2NqP3/P2P2P1/1PP4P/1R1QKB1R b K - 4 13',
  '6k1/2p1Q3/2P2P2/5p2/P7/3p4/7r/3K4 w - - 5 51',
  'rnq1kbnr/1pp1p3/p6p/3Q1pp1/4P3/3P3P/PP2BPP1/RNB1K1NR w KQkq - 0 9',
  'r3kb1r/p1p2ppp/1p2b3/2qpp1P1/P1n1nP2/7P/NPPP4/1RBQ1KNR b kq - 0 14',
  '4kb1n/1p6/3p1p2/2pP3R/8/r3qP1B/pK2P3/Q5N1 b - - 2 37',
  'r2qkbnr/1pp1p2p/3p4/5Qp1/pnB5/N2PP3/PPP2PPP/1RB1K1NR w Kkq - 0 10',
  '4kb1r/p1p2p1p/4bp2/4p3/5P2/2PpK3/PB4qP/RN5R b k - 1 16',
  '1n3kr1/5npp/1pb1p3/p1p3P1/Pq5P/1P1KP3/1BPPQP1N/1R2R3 b - - 6 32',
];
const RUSH_M2 = [
  '8/7p/2p3rp/8/p3pKnk/P7/1PP5/2R5 w - - 0 32',
  '2b1kr2/1rP2pb1/1p4pp/2p1P1B1/1p1PB1P1/8/PP3N1P/1R2K1R1 w - - 1 22',
  '2b1kr2/1rP2pb1/1p4pp/2p1P3/1p1P2PB/3B4/PP3N1P/1R2K1R1 w - - 5 24',
  'r1q1kb2/1b1np3/pp1p4/5p1p/P1r1PN1P/2N3P1/1BPP1P1n/R2QK3 w q - 0 20',
  'r1bqkb1r/pppp1ppp/8/4pP2/8/7P/RPPPP1P1/2BQKBNR b Kkq - 0 7',
  'r1bqkbnr/p2pp1p1/p4p1p/8/1P1pP3/8/P1PPQPPP/RN2K1NR w KQkq - 0 7',
  'rn3k1B/p4P2/1p1p4/6pp/Pq6/NP1b1NRP/R2P1P2/3QK3 b - - 0 27',
  'rn2kN1B/p7/1p1p1P2/6pp/Pq6/NP1b1NRP/R2P1P2/3QK3 b - - 0 26',
  '5r2/6k1/1P3p2/r7/6NQ/1p3P1N/1P2PR2/3K4 b - - 2 38',
  '8/2pp3p/6rp/7k/p3NKn1/P7/1PP5/4R3 w - - 2 28',
  '8/1bkppp2/1p5n/2q2P2/2n1P1pp/2N5/P1P3PP/RQK3NR b - - 2 27',
  'r2q4/1b1nkp2/2p5/1p3p1p/p3pP2/NBK1Q3/PPP3PP/1RB1R3 b - - 1 23',
  'rnbr3k/1pp2p1P/p2Ppq1n/8/8/BP5P/P2PP1P1/bN1QKBNR b K - 0 12',
  '1k6/1p3n1p/8/Bq6/4p2p/1Q1r4/1K6/2RN4 b - - 9 55',
  'rnb2rk1/1pp2p1p/p2ppqPn/2P5/8/BP5P/P2PP1P1/bN1QKBNR b K - 0 10',
  '1r1qkb1r/pbp1pp1p/np3np1/8/P1BPpP2/1QP4N/1P1N2PP/R1B1K2R w KQk - 3 11',
  '8/p5pk/2pp4/P7/1b3p1P/3bp3/r7/2RK2NR b - - 0 36',
  '8/p5pk/2pp4/8/Pb3p1P/3bp3/6r1/2RK2NR b - - 1 33',
  '4kb1r/1pq2ppp/4p3/1P1p1n1P/8/5P2/r4PP1/1R1QKB1R b Kk - 0 14',
  '8/7k/4Q3/1p1p1N1p/3K3P/P7/8/2q5 w - - 0 47',
  '1rbq3r/1pp1b3/3k4/p1p1p2p/P3p3/1Q2P3/1P3PRP/R3K3 w - - 0 24',
  '1n3kr1/5npp/1pb1p3/p1p3P1/P3q2P/1PK1P3/1BPPQP1N/1R2R3 b - - 4 31',
  'r1bq1b1r/pppnppp1/4k2p/8/4P3/PPN2NP1/2P1KP1R/R1BQ1B2 w - - 0 11',
  '2b2knr/1rpp2p1/4qp2/4p2p/8/3K1PP1/P1PPP2P/R1BQ1BNR b - - 1 13',
  '2k2rnQ/pR6/2PP1q2/7R/4r3/1P6/8/6K1 b - - 2 54',
];

// Chess Arena's Studio piece set: shapes on a 45x45 grid. {a} marks detail lines.
const VEC = {
  p: '<path d="M16.5 35L19.8 22.5H25.2L28.5 35Z"/><rect x="16.5" y="19.5" width="12" height="3.5" rx="1.75"/><circle cx="22.5" cy="13" r="5.5"/><rect x="11" y="34.5" width="23" height="5.5" rx="2.2"/>',
  r: '<rect x="9.5" y="35" width="26" height="5.5" rx="2"/><path d="M12.5 35V31.5H32.5V35Z"/><path d="M15 31.5L16 17.5H29L30 31.5Z"/><path d="M12.5 17.5V7.5H16.8V10.8H20.4V7.5H24.6V10.8H28.2V7.5H32.5V17.5Z"/><path d="M16.6 22H28.4" fill="none" stroke="{a}" stroke-width="1.3"/>',
  n: '<path d="M13.5 37C13.5 31 16 27 20.5 24.5C16.5 26.5 12.5 26.5 10 23.5C8.5 21.5 9 19 11 17.8C12.5 15 14.5 12.5 16.5 10.5L16.2 5.8L19.8 9L22.5 5.8L23.5 10C30.5 11 35 18.5 33.5 37Z"/><rect x="9.5" y="35.5" width="26" height="5" rx="2"/><circle cx="16.5" cy="15.5" r="1.4" fill="{a}" stroke="none"/><circle cx="11.6" cy="20.6" r=".8" fill="{a}" stroke="none"/><path d="M25.5 12.5C30 15.5 31.5 23 30.5 33" fill="none" stroke="{a}" stroke-width="1.3" stroke-linecap="round"/>',
  b: '<rect x="9.5" y="35.5" width="26" height="5" rx="2"/><path d="M13 35.5C13 31.5 17 30 22.5 30C28 30 32 31.5 32 35.5Z"/><rect x="16" y="25.5" width="13" height="4.5" rx="2"/><path d="M22.5 7.5C16 12 14.8 19 17 25.5H28C30.2 19 29 12 22.5 7.5Z"/><circle cx="22.5" cy="6" r="2.3"/><path d="M25.5 12.5L20.5 19.5" fill="none" stroke="{a}" stroke-width="1.8" stroke-linecap="round"/>',
  q: '<rect x="9.5" y="35.5" width="26" height="5" rx="2"/><path d="M12 35.5C13 30.5 14 27 15 24.5H30C31 27 32 30.5 33 35.5Z"/><rect x="13.5" y="21" width="18" height="4" rx="2"/><path d="M14 21L10 11L15.5 16.5L16.5 8.5L20.5 15.5L22.5 7L24.5 15.5L28.5 8.5L29.5 16.5L35 11L31 21Z"/><circle cx="10" cy="10.3" r="2"/><circle cx="16.5" cy="7.8" r="2"/><circle cx="22.5" cy="6.2" r="2"/><circle cx="28.5" cy="7.8" r="2"/><circle cx="35" cy="10.3" r="2"/>',
  k: '<rect x="9.5" y="35.5" width="26" height="5" rx="2"/><path d="M12 35.5C13 30.5 14 27 15 24.5H30C31 27 32 30.5 33 35.5Z"/><rect x="13.5" y="21" width="18" height="4" rx="2"/><path d="M14 21C10.5 16.5 12.5 11 18 12C20.2 12.4 21.6 14 22.5 16.2C23.4 14 24.8 12.4 27 12C32.5 11 34.5 16.5 31 21Z"/><path d="M21 3.5H24V6.5H27V9.5H24V13.5H21V9.5H18V6.5H21Z"/>',
};
const VEC_COL = { w: ['#fbf7ee', '#1e1b17', '#1e1b17'], b: ['#2b2833', '#0c0b10', '#ece6da'] };

// the Studio vector pieces from Chess Arena, turned into images the canvas can draw
const IMG = {};
function pieceImg(p) {
  if (!IMG[p]) {
    const t = p.toLowerCase();
    const [f, l, a] = VEC_COL[p === t ? 'b' : 'w'];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 45 45" fill="${f}" stroke="${l}" stroke-width="1.5" stroke-linejoin="round">${VEC[t].replaceAll('{a}', a)}</svg>`;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    IMG[p] = img;
  }
  return IMG[p];
}
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

export default class ChessGame extends Game {
  constructor(env) {
    super(env, { id: 'chess', bg: '#1c1712' });
    this.mode = 'cpu';
    this.level = this.load('level', 'medium');
    this.sidePref = this.load('side', 'w');
    this.prog = this.load('progress', { stars: [] });
    this.stats = this.load('stats', { easy: [0, 0, 0], medium: [0, 0, 0], hard: [0, 0, 0], two: 0, rush: 0 });
    this.s = Chess.fromFEN(Chess.START_FEN);
    this.legal = Chess.legalMoves(this.s);
    this.hist = [];
    this.reps = {};
    this.you = 'w';
    this.flip = false;
    this.sel = -1;
    this.targets = [];
    this.anims = [];
    this.animT = 1;
    this.capt = null;
    this.last = null;
    this.hint = null;
    this.promo = null;
    this.wrong = null;
    this.grab = null;
    this.thinking = false;
    this.reqId = 0;
    this.waiting = null;
    this.worker = null;
    this.workerOK = true;
    this.note = '';
    this.busy = false;
    this.saved = null;
    this.pIndex = 0;
    this.left = 1;
    this.pzN = 1;
    this.hints = 3;
    this.mistakes = 0;
    this.tipped = false;
    this.rush = null;
    this.hintBtn = null;
    this.undoBtn = null;
    for (const p of 'KQRBNPkqrbnp') pieceImg(p);
  }

  init() {
    this.env.hud.set([['rival', 'Rival', BOTS[this.level].name], ['wins', 'Wins', this.bestRecord().wins]]);
  }

  destroy() {
    super.destroy();
    if (this.worker) this.worker.terminate();
    this.worker = null;
  }

  /* ---------- menus ---------- */

  intro() {
    this.state = 'intro';
    const saved = this.load('game', null);
    const st = (k) => {
      const [w] = this.stats[k];
      return `${BOTS[k].label} · ${w ? `${w} win${w === 1 ? '' : 's'}` : BOTS[k].blurb}`;
    };
    const solved = this.prog.stars.filter(Boolean).length;
    const html = `
      <div class="chess-side" role="group" aria-label="Your side">
        ${[['w', '♔ White'], ['b', '♚ Black'], ['r', '🎲 Random']].map(([k, l]) => `<button data-side="${k}" class="${this.sidePref === k ? 'on' : ''}">${l}</button>`).join('')}
      </div>
      <div class="chess-modes">
        ${['easy', 'medium', 'hard'].map((k) => `<button data-mode="cpu:${k}"><b>${BOTS[k].face} ${BOTS[k].name}</b><small>${st(k)}</small></button>`).join('')}
        <button data-mode="two"><b>👥 Two players</b><small>Pass the phone</small></button>
        <button data-mode="puzzle"><b>🧩 Puzzles</b><small>${solved}/${PUZZLES.length} solved</small></button>
        <button data-mode="rush"><b>⚡ Puzzle Rush</b><small>${this.stats.rush ? `Best ${this.stats.rush}` : '3 minutes, 3 lives'}</small></button>
      </div>`;
    const resume = saved && saved.uci && saved.uci.length ? saved : null;
    const primary = resume
      ? { label: `Continue your game${resume.mode === 'cpu' ? ` vs ${BOTS[resume.level].name}` : ''}`, primary: true, action: () => this.go(resume.mode, resume.level, resume) }
      : { label: `Play ${BOTS[this.level].name} (${BOTS[this.level].label})`, primary: true, action: () => this.go('cpu', this.level) };
    const card = this.env.overlay.show({
      kicker: 'Tactics',
      title: 'Chess',
      steps: [
        '<b>Tap a piece</b>, then a glowing square to move it. You can drag it too.',
        'Play the computer, a friend, or solve <b>checkmate puzzles</b>.',
      ],
      html,
      buttons: [primary, { label: 'Back to menu', action: () => this.env.exit() }],
    });
    for (const b of card.querySelectorAll('[data-side]')) {
      b.addEventListener('click', () => {
        this.sidePref = b.dataset.side;
        this.save('side', this.sidePref);
        for (const o of card.querySelectorAll('[data-side]')) o.classList.toggle('on', o === b);
        this.sfx.ui();
      });
    }
    for (const b of card.querySelectorAll('[data-mode]')) {
      b.addEventListener('click', () => {
        this.sfx.ui();
        this.env.haptic('light');
        this.env.overlay.hide();
        const [mode, level] = b.dataset.mode.split(':');
        if (mode === 'puzzle') this.puzzleMenu();
        else this.go(mode, level);
      });
    }
  }

  puzzleMenu() {
    this.showLevels({
      kicker: 'Chess puzzles',
      title: 'Checkmate puzzles',
      steps: ['Find the move that forces <b>checkmate</b>. Mate in 2 means you get two moves.', 'Solve it first try for three stars.'],
      total: PUZZLES.length,
      stars: this.prog.stars,
      onPick: (i) => this.go('puzzle', null, null, i),
      extra: [{ label: 'Other ways to play', action: () => this.intro() }],
    });
  }

  go(mode, level, saved = null, puzzle = 0) {
    this.mode = mode;
    if (level) {
      this.level = level;
      this.save('level', level);
    }
    this.saved = saved;
    this.pIndex = puzzle;
    this.begin();
  }

  pauseNote() {
    if (this.mode === 'cpu') return `vs ${BOTS[this.level].name}`;
    if (this.mode === 'puzzle') return `Puzzle ${this.pIndex + 1}`;
    return this.mode === 'rush' ? 'Puzzle Rush' : 'Two players';
  }

  /* ---------- setting up ---------- */

  reset() {
    this.reqId++;
    this.waiting = null;
    this.thinking = false;
    this.busy = false;
    this.sel = -1;
    this.targets = [];
    this.anims = [];
    this.capt = null;
    this.promo = null;
    this.hint = null;
    this.wrong = null;
    this.grab = null;
    this.last = null;
    this.hist = [];
    this.reps = {};
    this.note = '';
    this.hints = 3;
    if (this.mode === 'puzzle') {
      const pz = PUZZLES[this.pIndex];
      this.setPosition(pz.fen, pz.n);
      this.mistakes = 0;
      this.tipped = false;
      this.env.hud.set([['pz', 'Puzzle', `${this.pIndex + 1}/${PUZZLES.length}`], ['goal', 'Goal', `Mate in ${pz.n}`], ['stars', 'Stars', this.prog.stars.reduce((a, b) => a + (b || 0), 0)]]);
    } else if (this.mode === 'rush') {
      const m1 = shuffle([...RUSH_M1]);
      const m2 = shuffle([...RUSH_M2]);
      this.rush = { score: 0, lives: RUSH_LIVES, time: RUSH_TIME, m1, m2, n: 0 };
      this.env.hud.set([['score', 'Solved', 0], ['time', 'Time', '3:00'], ['lives', 'Lives', '♥'.repeat(RUSH_LIVES)]]);
      this.nextRush();
    } else {
      const r = this.saved;
      this.you = r ? r.you : this.sidePref === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : this.sidePref;
      if (this.mode === 'two') this.you = 'w';
      this.flip = this.mode === 'cpu' && this.you === 'b';
      this.s = Chess.startPosition();
      this.legal = Chess.legalMoves(this.s);
      this.reps[Chess.positionKey(this.s)] = 1;
      if (r) {
        for (const u of r.uci) {
          const m = Chess.moveFromUCI(this.s, u, this.legal);
          if (!m) break;
          this.apply(m, true);
        }
      }
      this.saved = null;
      if (!r) this.clearSaved();
      if (this.mode === 'cpu') this.env.hud.set([['rival', 'Rival', BOTS[this.level].name], ['side', 'You play', this.you === 'w' ? 'White' : 'Black'], ['move', 'Move', this.s.full]]);
      else this.env.hud.set([['turn', 'Turn', 'White'], ['move', 'Move', this.s.full], ['lead', 'Material', 'Even']]);
      const st = Chess.status(this.s, this.legal);
      if (st.over) this.clearSaved();
    }
    this.makeButtons();
    this.sync();
    // the computer opens when you play Black
    if (this.mode === 'cpu' && this.s.turn !== this.you) this.after(0.6, () => this.aiMove());
  }

  setPosition(fen, n) {
    this.s = Chess.fromFEN(fen);
    this.legal = Chess.legalMoves(this.s);
    this.you = this.s.turn;
    this.flip = this.you === 'b';
    this.left = n;
    this.pzN = n;
    this.hist = [];
    this.reps = {};
    this.last = null;
    this.sel = -1;
    this.targets = [];
  }

  nextRush() {
    const r = this.rush;
    // mate in 2 shows up more often as you go
    const two = r.n >= 4 && Math.random() < Math.min(0.6, (r.n - 3) * 0.08);
    if (two && !r.m2.length) r.m2 = shuffle([...RUSH_M2]);
    if (!two && !r.m1.length) r.m1 = shuffle([...RUSH_M1]);
    const fen = (two ? r.m2 : r.m1).pop();
    r.n++;
    this.setPosition(fen, two ? 2 : 1);
    this.wrong = null;
    this.hint = null;
    this.anims = [];
    this.capt = null;
    this.busy = false;
  }

  makeButtons() {
    const y = 552;
    const row = (defs) => {
      const gap = 8;
      const w = (336 - gap * (defs.length - 1)) / defs.length;
      this.buttons = defs.map((d, i) => ({ x: BX + i * (w + gap), y, w, h: 46, size: 14, ...d }));
    };
    if (this.mode === 'cpu') {
      row([
        { label: 'Undo', on: () => this.undo() },
        { label: 'Hint · 3', on: () => this.askHint(), id: 'hint' },
        { label: 'New game', on: () => this.intro() },
      ]);
    } else if (this.mode === 'two') {
      row([
        { label: 'Undo', on: () => this.undo() },
        { label: 'Hint · 3', on: () => this.askHint(), id: 'hint' },
        { label: 'Flip', on: () => { this.flip = !this.flip; this.sfx.whoosh(); } },
        { label: 'New', on: () => this.intro() },
      ]);
    } else if (this.mode === 'puzzle') {
      row([
        { label: 'Tip', on: () => this.showTip() },
        { label: 'Restart', on: () => this.begin() },
        { label: 'All puzzles', on: () => this.puzzleMenu() },
      ]);
    } else {
      row([
        { label: 'Skip (−1 ♥)', on: () => this.rushMiss(true) },
        { label: 'Give up', on: () => this.endRush('You stopped') },
      ]);
    }
    this.hintBtn = this.buttons.find((b) => b.id === 'hint') || null;
    this.undoBtn = this.buttons.find((b) => b.label === 'Undo') || null;
  }

  sync() {
    const { hud } = this.env;
    if (this.mode === 'cpu') hud.update('move', this.s.full);
    if (this.mode === 'two') {
      hud.update('turn', this.s.turn === 'w' ? 'White' : 'Black');
      hud.update('move', this.s.full);
      const d = this.material('w') - this.material('b');
      hud.update('lead', d === 0 ? 'Even' : `${d > 0 ? 'White' : 'Black'} +${Math.abs(d)}`);
    }
    if (this.hintBtn) {
      this.hintBtn.label = `Hint · ${this.hints}`;
      this.hintBtn.off = this.hints <= 0;
    }
    if (this.undoBtn) {
      const mine = this.mode === 'cpu' ? this.hist.filter((h) => h.s.turn === this.you).length : this.hist.length;
      this.undoBtn.off = !mine;
    }
  }

  // the value of a side's pieces on the board, in pawns
  material(color) {
    const val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    let sum = 0;
    for (const p of this.s.board) if (p && Chess.colorOf(p) === color) sum += val[p.toLowerCase()];
    return sum;
  }

  // pieces of `color` that have been taken
  missing(color) {
    const have = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    for (const p of this.s.board) {
      if (!p || p.toLowerCase() === 'k' || Chess.colorOf(p) !== color) continue;
      have[p.toLowerCase()]++;
    }
    // a promoted pawn counts as a pawn gone and a new piece gained
    const out = {};
    let extra = 0;
    for (const t of ['q', 'r', 'b', 'n']) extra += Math.max(0, have[t] - START_COUNT[t]);
    for (const t of ORDER) {
      let m = START_COUNT[t] - have[t];
      if (t === 'p') m -= extra;
      out[t] = Math.max(0, m);
    }
    return out;
  }

  /* ---------- moving ---------- */

  // plays m on the board (quiet = while restoring a saved game)
  apply(m, quiet = false) {
    const s = this.s;
    const san = Chess.toSAN(s, m, this.legal);
    const ns = Chess.makeMove(s, m);
    const key = Chess.positionKey(ns);
    this.hist.push({ s, m, san, key });
    this.reps[key] = (this.reps[key] || 0) + 1;
    this.s = ns;
    this.legal = Chess.legalMoves(ns);
    this.last = { from: m.from, to: m.to };
    this.sel = -1;
    this.targets = [];
    this.hint = null;
    this.promo = null;
    this.reqId++;
    if (quiet) return ns;
    // slide the piece (and the rook, when castling)
    if (m.castle) {
      const back = m.from & 56;
      const ks = m.castle === 'K';
      const rook = m.rook != null ? m.rook : ks ? m.from + 3 : m.from - 4;
      this.anims = [{ p: s.board[m.from], from: m.from, to: back + (ks ? 6 : 2) }, { p: s.board[rook], from: rook, to: back + (ks ? 5 : 3) }];
    } else this.anims = [{ p: ns.board[m.to], from: m.from, to: m.to }];
    this.animT = 0;
    this.capt = m.captured ? { p: m.captured, sq: m.ep ? m.to + (s.turn === 'w' ? 8 : -8) : m.to, t: 0 } : null;
    const check = Chess.inCheck(ns);
    if (check) this.sfx.warn();
    else if (m.promo) this.sfx.powerup();
    else if (m.captured) this.sfx.chop();
    else if (m.castle) this.sfx.place(3);
    else this.sfx.place(Chess.colorOf(m.piece) === 'w' ? 1 : 0);
    this.env.haptic(m.captured || check ? 'medium' : 'light');
    if (m.captured) {
      const c = this.center(m.to);
      this.fx.burst(c.x, c.y, { count: 10, colors: ['#ffffff', '#ffe0a0'], speed: 110, life: 0.4, size: 2.5 });
    }
    this.sync();
    return ns;
  }

  // after any move in a normal game: is it over, and is it the computer's turn?
  afterMove() {
    let st = Chess.status(this.s, this.legal);
    const key = this.hist.length ? this.hist[this.hist.length - 1].key : '';
    if (!st.over && this.reps[key] >= 3) st = { over: true, winner: null, reason: 'threefold repetition' };
    if (st.over) {
      this.finish(st);
      return;
    }
    this.saveGame();
    if (this.mode === 'cpu' && this.s.turn !== this.you) this.aiMove();
  }

  saveGame() {
    if (this.mode !== 'cpu' && this.mode !== 'two') return;
    this.save('game', { mode: this.mode, level: this.level, you: this.you, uci: this.hist.map((h) => Chess.toUCI(h.m)) });
  }

  clearSaved() {
    this.save('game', null);
  }

  // the player picked a move
  choose(m) {
    if (this.mode === 'puzzle' || this.mode === 'rush') {
      this.puzzleMove(m);
      return;
    }
    this.apply(m);
    this.afterMove();
  }

  /* ---------- the computer ---------- */

  getWorker() {
    if (!this.workerOK) return null;
    if (!this.worker) {
      try {
        const url = new URL(`./chesseng.js${new URL(import.meta.url).search}`, import.meta.url);
        this.worker = new Worker(url, { type: 'module' });
        this.worker.onmessage = (e) => {
          const w = this.waiting;
          if (w && e.data.id === w.id) {
            this.waiting = null;
            w.done(e.data.m);
          }
        };
        this.worker.onerror = () => {
          // no background thinking here: think on the page instead
          this.workerOK = false;
          this.worker = null;
          const w = this.waiting;
          this.waiting = null;
          if (w) this.after(0.05, () => w.done(AI.choose(w.s, AI.LEVELS[w.level])));
        };
      } catch {
        this.workerOK = false;
        this.worker = null;
      }
    }
    return this.worker;
  }

  // ask the engine for a move in the current position; cb gets a legal move (stale answers are dropped)
  ask(level, cb) {
    const id = ++this.reqId;
    const s = this.s;
    const legal = this.legal;
    const done = (mm) => {
      if (id !== this.reqId) return;
      const m = (mm && legal.find((x) => x.from === mm.from && x.to === mm.to && (x.promo || null) === (mm.promo || null))) || legal[0];
      cb(m, id);
    };
    const w = this.getWorker();
    if (w) {
      this.waiting = { id, done, s, level };
      w.postMessage({ id, s, level });
    } else this.after(0.05, () => done(AI.choose(s, AI.LEVELS[level])));
    return id;
  }

  aiMove() {
    if (this.state !== 'play' || !this.legal.length) return;
    this.thinking = true;
    const t0 = this.t;
    this.ask(this.level, (m, id) => {
      // never answer instantly; it feels like a person thinking
      this.after(Math.max(0, 0.5 - (this.t - t0)), () => {
        if (id !== this.reqId || this.state !== 'play') return;
        this.thinking = false;
        this.apply(m);
        this.afterMove();
      });
    });
  }

  askHint() {
    if (this.state !== 'play' || this.hints <= 0 || this.thinking || this.busy) return;
    if (this.mode === 'cpu' && this.s.turn !== this.you) return;
    this.hints--;
    this.sync();
    this.note = 'Looking for a good move…';
    this.ask('hint', (m) => {
      this.note = '';
      this.hint = { from: m.from, to: m.to, t: 4 };
      this.sfx.zap();
    });
  }

  undo() {
    if (this.state !== 'play' || !this.hist.length) return;
    this.reqId++;
    this.waiting = null;
    this.thinking = false;
    let pops = 1;
    if (this.mode === 'cpu') pops = this.s.turn === this.you ? 2 : 1;
    for (let i = 0; i < pops && this.hist.length; i++) {
      const h = this.hist.pop();
      this.reps[h.key]--;
      this.s = h.s;
    }
    this.legal = Chess.legalMoves(this.s);
    const prev = this.hist[this.hist.length - 1];
    this.last = prev ? { from: prev.m.from, to: prev.m.to } : null;
    this.anims = [];
    this.capt = null;
    this.sel = -1;
    this.targets = [];
    this.hint = null;
    this.promo = null;
    this.sfx.back();
    this.saveGame();
    this.sync();
    if (this.mode === 'cpu' && this.s.turn !== this.you) this.aiMove();
  }

  finish(st) {
    this.clearSaved();
    this.thinking = false;
    let title;
    let win = false;
    let lose = false;
    if (!st.winner) title = 'Draw';
    else if (this.mode === 'cpu') {
      win = st.winner === this.you;
      lose = !win;
      title = win ? 'You win!' : `${BOTS[this.level].name} wins`;
    } else title = `${st.winner === 'w' ? 'White' : 'Black'} wins!`;
    const reason = { checkmate: 'Checkmate', stalemate: 'Stalemate', 'insufficient material': 'Not enough pieces to mate', '50-move rule': '50 moves without a capture', 'threefold repetition': 'Same position three times' }[st.reason] || st.reason;
    if (this.mode === 'cpu') {
      const rec = this.stats[this.level];
      rec[win ? 0 : lose ? 1 : 2]++;
    } else this.stats.two++;
    this.save('stats', this.stats);
    this.saveBest(this.bestRecord(), () => true);
    if (win || (this.mode === 'two' && st.winner)) {
      this.sfx.win();
      this.env.haptic('success');
      const k = this.s.board.indexOf(st.winner === 'w' ? 'k' : 'K');
      const c = this.center(k >= 0 ? k : 27);
      this.fx.burst(c.x, c.y, { count: 60, colors: ['#ffd34a', '#ff6b8b', '#5ab8ff', '#7af0b0', '#ffffff'], speed: 300, life: 1.2, size: 4 });
    } else if (lose) this.sfx.lose();
    else this.sfx.toggle();
    const moves = Math.ceil(this.hist.length / 2);
    const stats = [['Result', reason], ['Moves', moves]];
    if (this.mode === 'cpu') {
      const [w, l, d] = this.stats[this.level];
      stats.push([`vs ${BOTS[this.level].name}`, `${w}W ${l}L ${d}D`]);
    }
    this.gameOver({
      kicker: reason,
      title,
      badge: win && this.stats[this.level][0] === 1 ? `First win vs ${BOTS[this.level].name}!` : '',
      stats,
      again: 'Play again',
      extra: [{ label: 'Other ways to play', action: () => this.intro() }],
    }, 1.4);
  }

  bestRecord() {
    const wins = ['easy', 'medium', 'hard'].reduce((a, k) => a + this.stats[k][0], 0);
    let top = null;
    for (const k of ['easy', 'medium', 'hard']) if (this.stats[k][0]) top = BOTS[k].name;
    return { wins, top, rush: this.stats.rush, puzzles: this.prog.stars.filter(Boolean).length, total: PUZZLES.length };
  }

  /* ---------- puzzles ---------- */

  puzzleMove(m) {
    if (this.busy) return;
    const ns = Chess.makeMove(this.s, m);
    if (!AI.matedAfter(ns, this.left)) {
      this.wrong = { sq: m.to, t: 0.8 };
      this.sel = -1;
      this.targets = [];
      this.sfx.wrong();
      this.env.haptic('error');
      this.shake.add(4);
      if (this.mode === 'rush') {
        this.rushMiss(false);
        return;
      }
      this.mistakes++;
      this.env.toast(this.left === 1 ? 'That isn’t checkmate. Try again' : 'That doesn’t force mate. Try again');
      return;
    }
    this.apply(m);
    if (!this.legal.length) {
      this.solved();
      return;
    }
    // the defender answers as well as it can, then it's your turn again
    this.left--;
    this.busy = true;
    this.note = `${this.s.turn === 'w' ? 'White' : 'Black'} is thinking…`;
    this.ask('hint', (r, id) => {
      this.after(0.45, () => {
        if (id !== this.reqId || this.state !== 'play') return;
        this.note = '';
        this.busy = false;
        this.apply(r);
      });
    });
  }

  solved() {
    this.busy = true;
    if (this.mode === 'rush') {
      const r = this.rush;
      r.score++;
      this.env.hud.update('score', r.score, true);
      this.sfx.good(Math.min(r.score, 10));
      this.env.haptic('success');
      const c = this.center(this.last.to);
      this.fx.burst(c.x, c.y, { count: 26, colors: ['#ffd34a', '#7af0b0', '#ffffff'], speed: 200, life: 0.7, size: 3.5 });
      this.after(0.7, () => {
        if (this.state === 'play') this.nextRush();
      });
      return;
    }
    const stars = Math.max(1, 3 - this.mistakes - (this.tipped ? 1 : 0));
    const i = this.pIndex;
    this.prog.stars[i] = Math.max(this.prog.stars[i] || 0, stars);
    this.save('progress', this.prog);
    this.saveBest(this.bestRecord(), () => true);
    this.state = 'over';
    this.sfx.win();
    this.env.haptic('success');
    const c = this.center(this.last.to);
    this.fx.burst(c.x, c.y, { count: 50, colors: ['#ffd34a', '#ff6b8b', '#7af0b0', '#ffffff'], speed: 260, life: 1, size: 4 });
    const next = i + 1 < PUZZLES.length;
    this.after(1.1, () => this.env.overlay.show({
      kicker: `Puzzle ${i + 1} · ${PUZZLES[i].name}`,
      title: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      text: stars === 3 ? 'Checkmate, first try!' : 'Checkmate! Solve it first try, with no tip, for three stars.',
      buttons: [
        ...(next ? [{ label: 'Next puzzle', primary: true, action: () => this.go('puzzle', null, null, i + 1) }] : []),
        { label: 'Try again', primary: !next, action: () => this.begin() },
        { label: 'All puzzles', action: () => this.puzzleMenu() },
        { label: 'Back to menu', action: () => this.env.exit() },
      ],
    }));
  }

  showTip() {
    if (this.state !== 'play') return;
    this.tipped = true;
    this.env.toast(PUZZLES[this.pIndex].tip);
  }

  // a wrong move or a skip in Puzzle Rush costs a life; you see the answer before the next one
  rushMiss(skip) {
    if (this.state !== 'play' || this.busy) return;
    const r = this.rush;
    r.lives--;
    this.env.hud.update('lives', '♥'.repeat(Math.max(0, r.lives)) || '–', true);
    if (skip) this.sfx.back();
    const sol = AI.mateIn(this.s, this.left);
    if (sol) this.hint = { from: sol.from, to: sol.to, t: 1.4 };
    this.busy = true;
    this.after(1.2, () => {
      if (this.state !== 'play') return;
      if (r.lives <= 0) this.endRush('Out of lives');
      else this.nextRush();
    });
  }

  endRush(why) {
    if (this.state !== 'play') return;
    const r = this.rush;
    const isBest = r.score > (this.stats.rush || 0);
    if (isBest) this.stats.rush = r.score;
    this.save('stats', this.stats);
    this.saveBest(this.bestRecord(), () => true);
    this.reqId++;
    this.gameOver({
      kicker: why,
      title: isBest && r.score ? 'New best!' : `${r.score} solved`,
      badge: isBest && r.score ? 'Personal best' : '',
      stats: [['Solved', r.score], ['Best', this.stats.rush], ['Time left', this.clock(r.time)]],
      extra: [{ label: 'Other ways to play', action: () => this.intro() }],
    }, 0.6);
  }

  clock(t) {
    const s = Math.max(0, Math.ceil(t));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  /* ---------- input ---------- */

  myTurn() {
    if (this.state !== 'play' || this.thinking || this.busy || this.promo) return false;
    if (this.mode === 'cpu') return this.s.turn === this.you;
    return true;
  }

  sqAt(p) {
    let f = Math.floor((p.x - BX) / SQ);
    let r = Math.floor((p.y - BY) / SQ);
    if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
    if (this.flip) {
      f = 7 - f;
      r = 7 - r;
    }
    return r * 8 + f;
  }

  sqPos(sq) {
    let r = sq >> 3;
    let f = sq & 7;
    if (this.flip) {
      r = 7 - r;
      f = 7 - f;
    }
    return { x: BX + f * SQ, y: BY + r * SQ };
  }

  center(sq) {
    const q = this.sqPos(sq);
    return { x: q.x + SQ / 2, y: q.y + SQ / 2 };
  }

  select(sq) {
    this.sel = sq;
    this.targets = this.legal.filter((m) => m.from === sq);
    this.sfx.tap(2);
  }

  tryMove(from, to) {
    const ms = this.legal.filter((m) => m.from === from && m.to === to);
    if (!ms.length) return false;
    if (ms.length > 1 && ms[0].promo) {
      this.promo = { moves: ms, to };
      this.sel = -1;
      this.targets = [];
      return true;
    }
    this.choose(ms[0]);
    return true;
  }

  promoRect() {
    const w = 4 * 56 + 16;
    return { x: (this.W - w) / 2, y: BY + 4 * SQ - 44, w, h: 88 };
  }

  down(p) {
    if (this.promo) {
      const r = this.promoRect();
      const i = Math.floor((p.x - r.x - 8) / 56);
      if (p.y > r.y && p.y < r.y + r.h && i >= 0 && i < 4) {
        const t = ['q', 'r', 'b', 'n'][i];
        const m = this.promo.moves.find((x) => x.promo === t);
        this.promo = null;
        if (m) this.choose(m);
      } else this.promo = null;
      return;
    }
    if (!this.myTurn()) return;
    const sq = this.sqAt(p);
    this.grab = null;
    if (sq < 0) {
      this.sel = -1;
      this.targets = [];
      return;
    }
    if (this.sel >= 0 && this.tryMove(this.sel, sq)) return;
    const pc = this.s.board[sq];
    if (pc && Chess.colorOf(pc) === this.s.turn) {
      const was = this.sel === sq;
      if (!was) this.select(sq);
      this.grab = { sq, was };
    } else {
      this.sel = -1;
      this.targets = [];
    }
  }

  up(p, d) {
    const g = this.grab;
    this.grab = null;
    if (!g || !this.myTurn()) return;
    if (d && d.moved > 8) {
      const to = this.sqAt(p);
      if (to >= 0 && to !== g.sq && this.tryMove(g.sq, to)) return;
      return;
    }
    // tapping the selected piece again puts it down
    if (g.was) {
      this.sel = -1;
      this.targets = [];
    }
  }

  /* ---------- update and draw ---------- */

  update(dt) {
    this.animT = Math.min(1, this.animT + dt / 0.16);
    if (this.capt) {
      this.capt.t += dt / 0.3;
      if (this.capt.t >= 1) this.capt = null;
    }
    if (this.hint) {
      this.hint.t -= dt;
      if (this.hint.t <= 0) this.hint = null;
    }
    if (this.wrong) {
      this.wrong.t -= dt;
      if (this.wrong.t <= 0) this.wrong = null;
    }
    if (this.state === 'play' && this.mode === 'rush') {
      const r = this.rush;
      const before = Math.ceil(r.time);
      r.time -= dt;
      if (Math.ceil(r.time) !== before) {
        this.env.hud.update('time', this.clock(r.time));
        if (r.time <= 10 && r.time > 0) this.sfx.tick(false);
      }
      if (r.time <= 0) this.endRush('Time’s up');
    }
  }

  drawPiece(ctx, p, x, y, size = SQ, alpha = 1) {
    const img = pieceImg(p);
    ctx.globalAlpha = alpha;
    if (img.complete && img.naturalWidth) ctx.drawImage(img, x + size * 0.04, y + size * 0.02, size * 0.92, size * 0.92);
    else this.text(GLYPH[p.toLowerCase()], x + size / 2, y + size / 2 + 2, { size: size * 0.78, color: p === p.toLowerCase() ? '#2b2833' : '#fbf7ee', stroke: p === p.toLowerCase() ? '#ece6da' : '#1e1b17', lw: 1.5 });
    ctx.globalAlpha = 1;
  }

  draw(ctx) {
    const { H } = this;
    this.fillScreen(this.vgrad(-this.ey, H + this.ey, ['#2a2018', '#1c1712', '#141009']));
    // frame and squares
    this.panel(BX - 8, BY - 8, SQ * 8 + 16, SQ * 8 + 16, 12, FRAME);
    const s = this.s;
    for (let sq = 0; sq < 64; sq++) {
      const { x, y } = this.sqPos(sq);
      const light = ((sq >> 3) + (sq & 7)) % 2 === 0;
      ctx.fillStyle = light ? LIGHT : DARK;
      ctx.fillRect(x, y, SQ, SQ);
      if (this.last && (sq === this.last.from || sq === this.last.to)) {
        ctx.fillStyle = 'rgba(255,226,70,0.42)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (sq === this.sel) {
        ctx.fillStyle = 'rgba(90,200,140,0.5)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (this.wrong && sq === this.wrong.sq) {
        ctx.fillStyle = `rgba(255,70,70,${Math.min(0.6, this.wrong.t)})`;
        ctx.fillRect(x, y, SQ, SQ);
      }
    }
    // coordinates
    for (let i = 0; i < 8; i++) {
      const file = this.flip ? 7 - i : i;
      const rank = this.flip ? i + 1 : 8 - i;
      const fileDark = (7 + i) % 2 === 1;
      this.text('abcdefgh'[file], BX + i * SQ + SQ - 5, BY + 8 * SQ - 6, { size: 9, color: fileDark ? LIGHT : DARK, align: 'right' });
      this.text(String(rank), BX + 4, BY + i * SQ + 8, { size: 9, color: i % 2 ? LIGHT : DARK, align: 'left' });
    }
    // the king in check glows red
    if (Chess.inCheck(s)) {
      const k = Chess.findKing(s.board, s.turn);
      const c = this.center(k);
      const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, SQ * 0.7);
      g.addColorStop(0, 'rgba(255,40,40,0.95)');
      g.addColorStop(1, 'rgba(255,40,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(c.x - SQ / 2, c.y - SQ / 2, SQ, SQ);
    }
    // pieces (moving ones are drawn on their way)
    const moving = this.animT < 1 ? new Set(this.anims.map((a) => a.to)) : new Set();
    const dragging = this.grab && this.drag && this.drag.moved > 8 ? this.grab.sq : -1;
    for (let sq = 0; sq < 64; sq++) {
      const p = s.board[sq];
      if (!p || moving.has(sq) || sq === dragging) continue;
      const { x, y } = this.sqPos(sq);
      this.drawPiece(ctx, p, x, y);
    }
    if (this.capt) {
      const { x, y } = this.sqPos(this.capt.sq);
      const k = 1 + this.capt.t * 0.3;
      this.drawPiece(ctx, this.capt.p, x - (SQ * (k - 1)) / 2, y - (SQ * (k - 1)) / 2, SQ * k, 1 - this.capt.t);
    }
    if (this.animT < 1) {
      const e = 1 - Math.pow(1 - this.animT, 3);
      for (const a of this.anims) {
        const f = this.sqPos(a.from);
        const t = this.sqPos(a.to);
        this.drawPiece(ctx, a.p, lerp(f.x, t.x, e), lerp(f.y, t.y, e));
      }
    }
    // where the selected piece can go
    for (const m of this.targets) {
      if (m.promo && m.promo !== 'q') continue;
      const c = this.center(m.to);
      if (s.board[m.to] || m.ep) this.circle(c.x, c.y, SQ * 0.44, null, 'rgba(20,60,30,0.45)', 4);
      else this.circle(c.x, c.y, SQ * 0.15, 'rgba(20,60,30,0.38)');
    }
    // hint arrow
    if (this.hint) this.arrow(ctx, this.hint.from, this.hint.to, Math.min(1, this.hint.t));
    // the piece under your finger
    if (dragging >= 0) {
      const p = s.board[dragging];
      if (p) this.drawPiece(ctx, p, this.drag.x - SQ * 0.65, this.drag.y - SQ * 1.1, SQ * 1.3);
    }
    this.drawBars(ctx);
    if (this.promo) this.drawPromo(ctx);
  }

  arrow(ctx, from, to, a) {
    const f = this.center(from);
    const t = this.center(to);
    const ang = Math.atan2(t.y - f.y, t.x - f.x);
    const len = Math.hypot(t.x - f.x, t.y - f.y) - 12;
    ctx.save();
    ctx.globalAlpha = 0.85 * a;
    ctx.translate(f.x, f.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#1fb5a0';
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(len - 12, -4.5);
    ctx.lineTo(len - 12, -11);
    ctx.lineTo(len + 4, 0);
    ctx.lineTo(len - 12, 11);
    ctx.lineTo(len - 12, 4.5);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // the player strips above and below the board
  drawBars(ctx) {
    const top = this.flip ? 'w' : 'b';
    const bottom = this.flip ? 'b' : 'w';
    const name = (c) => {
      if (this.mode === 'cpu') return c === this.you ? 'You' : `${BOTS[this.level].face} ${BOTS[this.level].name}`;
      if (this.mode === 'two') return c === 'w' ? 'White' : 'Black';
      if (c !== this.you) return c === 'w' ? 'White' : 'Black';
      return this.mode === 'rush' ? 'You' : `You · mate in ${this.pzN}`;
    };
    const bar = (c, y) => {
      const toMove = this.s.turn === c && this.state === 'play';
      this.panel(BX - 8, y - 17, SQ * 8 + 16, 34, 12, toMove ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)');
      this.circle(BX + 8, y, 7, c === 'w' ? '#fbf7ee' : '#2b2833', c === 'w' ? '#1e1b17' : '#ece6da', 1.5);
      this.text(name(c), BX + 22, y + 1, { size: 14, align: 'left', color: toMove ? '#ffffff' : 'rgba(255,255,255,0.6)' });
      if (this.mode === 'cpu' || this.mode === 'two') {
        // pieces this side has taken, and the material lead
        const taken = this.missing(Chess.other(c));
        let x = BX + SQ * 8 - 4;
        const lead = this.material(c) - this.material(Chess.other(c));
        if (lead > 0) {
          this.text(`+${lead}`, x, y + 1, { size: 12, align: 'right', color: '#9fe8b0' });
          x -= 26;
        }
        for (const t of [...ORDER].reverse()) {
          for (let i = 0; i < taken[t]; i++) {
            const p = c === 'w' ? t : t.toUpperCase();
            this.drawPiece(ctx, p, x - 16, y - 10, 20);
            x -= 10;
          }
          if (taken[t]) x -= 4;
        }
      }
    };
    bar(top, BY - 34);
    bar(bottom, BY + SQ * 8 + 34);
    // what's happening
    let msg = this.note;
    if (!msg && this.state === 'play') {
      if (this.thinking) msg = `${BOTS[this.level].name} is thinking${'.'.repeat(1 + (Math.floor(this.t * 3) % 3))}`;
      else if (this.mode === 'puzzle' || this.mode === 'rush') msg = `${this.s.turn === 'w' ? 'White' : 'Black'} to play · mate in ${this.left}`;
      else if (Chess.inCheck(this.s)) msg = 'Check!';
      else if (this.mode === 'cpu') msg = this.s.turn === this.you ? 'Your move' : '';
      else msg = `${this.s.turn === 'w' ? 'White' : 'Black'} to move`;
    }
    if (this.mode === 'puzzle' && this.state === 'play') this.text(PUZZLES[this.pIndex].name, this.W / 2, BY + SQ * 8 + 70, { size: 12, color: 'rgba(255,255,255,0.45)' });
    if (msg) this.text(msg, this.W / 2, BY + SQ * 8 + (this.mode === 'puzzle' ? 92 : 76), { size: 16, color: Chess.inCheck(this.s) && !this.note ? '#ff9a8a' : '#ffffff' });
  }

  drawPromo(ctx) {
    const r = this.promoRect();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(BX, BY, SQ * 8, SQ * 8);
    this.panel(r.x, r.y, r.w, r.h, 16, '#2a2018', 'rgba(255,255,255,0.25)');
    this.text('Promote to', this.W / 2, r.y - 12, { size: 13, color: '#ffffff' });
    ['q', 'r', 'b', 'n'].forEach((t, i) => {
      const x = r.x + 8 + i * 56;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      roundRectPath(ctx, x + 2, r.y + 10, 52, 68, 12);
      ctx.fill();
      this.drawPiece(ctx, this.s.turn === 'w' ? t.toUpperCase() : t, x + 3, r.y + 18, 50);
    });
  }
}

