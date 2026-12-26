// chesseng.js — the chess rules and computer player from Chess Arena, reused as they are.
// The same file runs in two places: Chess imports it for the rules, and it also runs as a background worker so the
// computer can think without freezing the board.
// Pure chess rules: no DOM. Board is an array of 64 squares, index 0 = a8, 7 = h8, 56 = a1, 63 = h1.
// Pieces are FEN letters: uppercase White (PNBRQK), lowercase Black; empty squares are null.
const Chess = (() => {
  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const ORTHO = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const CR_STD = { K: 63, Q: 56, k: 7, q: 0 }; // castling right -> its rook's start square (Chess960 keeps its own in s.cr)
  const CENTER = [27, 28, 35, 36]; // d5 e5 d4 e4: the hill in King of the Hill
  const onBoard = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;
  const colorOf = p => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);
  const typeOf = p => (p ? p.toLowerCase() : null);
  const other = c => (c === 'w' ? 'b' : 'w');
  const sqName = sq => FILES[sq & 7] + (8 - (sq >> 3));
  const sqIndex = n => (8 - Number(n[1])) * 8 + FILES.indexOf(n[0]);

  function fromFEN(fen) {
    const parts = fen.trim().split(/\s+/);
    const rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('Bad FEN');
    const board = new Array(64).fill(null);
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (/[1-8]/.test(ch)) f += Number(ch);
        else { board[r * 8 + f] = ch; f++; }
      }
    }
    const c = parts[2] || '-';
    return {
      board,
      turn: parts[1] === 'b' ? 'b' : 'w',
      castling: { K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') },
      ep: parts[3] && parts[3] !== '-' ? sqIndex(parts[3]) : null,
      half: Number(parts[4] || 0),
      full: Number(parts[5] || 1),
    };
  }

  // Is square sq attacked by any piece of color `by`?
  function attacked(board, sq, by) {
    const r = sq >> 3, f = sq & 7;
    const w = by === 'w';
    const pr = w ? r + 1 : r - 1; // a pawn attacking (r,f) stands one row "behind" it
    const P = w ? 'P' : 'p';
    if (pr >= 0 && pr < 8) {
      if (f > 0 && board[pr * 8 + f - 1] === P) return true;
      if (f < 7 && board[pr * 8 + f + 1] === P) return true;
    }
    const N = w ? 'N' : 'n', K = w ? 'K' : 'k', B = w ? 'B' : 'b', R = w ? 'R' : 'r', Q = w ? 'Q' : 'q';
    for (const [dr, df] of KNIGHT) {
      const rr = r + dr, ff = f + df;
      if (onBoard(rr, ff) && board[rr * 8 + ff] === N) return true;
    }
    for (const [dr, df] of KING) {
      const rr = r + dr, ff = f + df;
      if (onBoard(rr, ff) && board[rr * 8 + ff] === K) return true;
    }
    for (const [dr, df] of ORTHO) {
      let rr = r + dr, ff = f + df;
      while (onBoard(rr, ff)) {
        const p = board[rr * 8 + ff];
        if (p) { if (p === R || p === Q) return true; break; }
        rr += dr; ff += df;
      }
    }
    for (const [dr, df] of DIAG) {
      let rr = r + dr, ff = f + df;
      while (onBoard(rr, ff)) {
        const p = board[rr * 8 + ff];
        if (p) { if (p === B || p === Q) return true; break; }
        rr += dr; ff += df;
      }
    }
    return false;
  }

  function findKing(board, color) {
    const k = color === 'w' ? 'K' : 'k';
    return board.indexOf(k);
  }

  function inCheck(s, color = s.turn) {
    const k = findKing(s.board, color);
    return k >= 0 && attacked(s.board, k, other(color));
  }

  // Moves that follow piece movement rules, before checking whether they leave the king in check.
  // noisyOnly = captures and promotions only (used by the computer's capture search).
  function pseudoMoves(s, noisyOnly = false) {
    const { board, turn } = s;
    const enemy = other(turn);
    const out = [];
    const add = (from, to, extra) => {
      const m = { from, to, piece: board[from], captured: board[to], promo: null, ep: false, castle: null, double: false };
      if (extra) Object.assign(m, extra);
      out.push(m);
    };
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || colorOf(p) !== turn) continue;
      const t = typeOf(p), r = sq >> 3, f = sq & 7;
      if (t === 'p') {
        const dir = turn === 'w' ? -1 : 1;
        const startRow = turn === 'w' ? 6 : 1;
        const lastRow = turn === 'w' ? 0 : 7;
        const r1 = r + dir;
        if (r1 < 0 || r1 > 7) continue;
        const promos = to => { for (const pr of ['q', 'r', 'b', 'n']) add(sq, to, { promo: pr }); };
        const one = r1 * 8 + f;
        if (!board[one]) {
          if (r1 === lastRow) promos(one);
          else if (!noisyOnly) {
            add(sq, one);
            const two = (r + 2 * dir) * 8 + f;
            if (r === startRow && !board[two]) add(sq, two, { double: true });
          }
        }
        for (const df of [-1, 1]) {
          const ff = f + df;
          if (ff < 0 || ff > 7) continue;
          const to = r1 * 8 + ff, target = board[to];
          if (target && colorOf(target) === enemy) {
            if (r1 === lastRow) promos(to); else add(sq, to);
          } else if (!target && s.ep === to) {
            add(sq, to, { ep: true, captured: turn === 'w' ? 'p' : 'P' });
          }
        }
      } else if (t === 'n' || t === 'k') {
        for (const [dr, df] of (t === 'n' ? KNIGHT : KING)) {
          const rr = r + dr, ff = f + df;
          if (!onBoard(rr, ff)) continue;
          const to = rr * 8 + ff, target = board[to];
          if (target ? colorOf(target) === enemy : !noisyOnly) add(sq, to);
        }
        if (t === 'k' && !noisyOnly) castleMoves(s, sq, out);
      } else {
        const dirs = t === 'b' ? DIAG : t === 'r' ? ORTHO : KING; // queen slides in all 8 directions
        for (const [dr, df] of dirs) {
          let rr = r + dr, ff = f + df;
          while (onBoard(rr, ff)) {
            const to = rr * 8 + ff, target = board[to];
            if (target) { if (colorOf(target) === enemy) add(sq, to); break; }
            if (!noisyOnly) add(sq, to);
            rr += dr; ff += df;
          }
        }
      }
    }
    return out;
  }

  // Castling (normal chess and Chess960): the right is still held and its rook is on its start square; the king ends on
  // the g- or c-file with the rook beside it on the f- or d-file. Every square either piece crosses or lands on is empty
  // (apart from those two pieces), and the king is not in check and does not cross or land on an attacked square.
  // In Chess960 a castling move is written as the king moving onto its own rook (to = rook square), which keeps it
  // apart from an ordinary king move to the same square.
  function castleMoves(s, from, out) {
    const { board, turn, castling } = s;
    const back = turn === 'w' ? 56 : 0, cr = s.cr || CR_STD;
    if (from < back || from > back + 7 || (!s.cr && from !== back + 4)) return;
    const enemy = other(turn), R = turn === 'w' ? 'R' : 'r';
    for (const side of turn === 'w' ? ['K', 'Q'] : ['k', 'q']) {
      const rook = cr[side];
      if (!castling[side] || board[rook] !== R) continue;
      const ks = side === 'K' || side === 'k', kTo = back + (ks ? 6 : 2), rTo = back + (ks ? 5 : 3);
      const lo = Math.min(from, rook, kTo, rTo), hi = Math.max(from, rook, kTo, rTo);
      let ok = true;
      for (let q = lo; q <= hi && ok; q++) if (q !== from && q !== rook && board[q]) ok = false;
      for (let q = Math.min(from, kTo); q <= Math.max(from, kTo) && ok; q++) if (attacked(board, q, enemy)) ok = false;
      if (ok) out.push({ from, to: s.cr ? rook : kTo, piece: board[from], captured: null, promo: null, ep: false, castle: ks ? 'K' : 'Q', double: false, rook });
    }
  }

  // Returns a NEW state; the old one is never changed (that makes undo and search simple).
  function makeMove(s, m) {
    const b = s.board.slice();
    const turn = s.turn;
    let piece = b[m.from];
    b[m.from] = null;
    if (m.castle) {
      const back = m.from & 56, ks = m.castle === 'K', rook = m.rook != null ? m.rook : ks ? m.from + 3 : m.from - 4, R = b[rook];
      b[rook] = null;
      b[back + (ks ? 6 : 2)] = piece;
      b[back + (ks ? 5 : 3)] = R;
    } else {
      if (m.ep) b[m.to + (turn === 'w' ? 8 : -8)] = null; // the pawn captured en passant sits beside, not on, the target
      if (m.promo) piece = turn === 'w' ? m.promo.toUpperCase() : m.promo;
      b[m.to] = piece;
    }
    const c = { K: s.castling.K, Q: s.castling.Q, k: s.castling.k, q: s.castling.q };
    if (typeOf(m.piece) === 'k') { if (turn === 'w') c.K = c.Q = false; else c.k = c.q = false; }
    const cr = s.cr || CR_STD;
    for (const k of 'KQkq') if (cr[k] === m.from || cr[k] === m.to) c[k] = false; // rook moved away, or captured at home
    const ns = {
      board: b,
      turn: other(turn),
      castling: c,
      ep: m.double ? (m.from + m.to) / 2 : null,
      half: typeOf(m.piece) === 'p' || m.captured ? 0 : s.half + 1,
      full: turn === 'b' ? s.full + 1 : s.full,
    };
    if (s.v) { // variants carry their extra state along
      ns.v = s.v;
      if (s.cr) ns.cr = s.cr;
      if (s.checks) { ns.checks = { w: s.checks.w, b: s.checks.b }; if (inCheck(ns)) ns.checks[turn]++; }
    }
    return ns;
  }

  function legalMoves(s) {
    const out = [];
    for (const m of pseudoMoves(s)) if (!inCheck(makeMove(s, m), s.turn)) out.push(m);
    return out;
  }

  function insufficient(board) {
    const rest = [];
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (p && typeOf(p) !== 'k') rest.push([typeOf(p), i]);
    }
    if (!rest.length) return true;                                         // K v K
    if (rest.length === 1 && (rest[0][0] === 'n' || rest[0][0] === 'b')) return true; // K+minor v K
    if (rest.every(([t]) => t === 'b')) {                                  // bishops all on one square color
      return new Set(rest.map(([, i]) => ((i >> 3) + (i & 7)) % 2)).size === 1;
    }
    return false;
  }

  // Can `color` still win at all? Used when the opponent's clock runs out.
  function canMate(board, color, v) {
    if (v === 'koth') return true; // a lone king can still walk to the center
    if (v === '3check') return board.some(p => p && colorOf(p) === color && typeOf(p) !== 'k');
    let minors = 0;
    for (const p of board) {
      if (!p || colorOf(p) !== color) continue;
      const t = typeOf(p);
      if (t === 'p' || t === 'r' || t === 'q') return true;
      if (t === 'n' || t === 'b') minors++;
    }
    return minors >= 2;
  }

  // Has the side that just moved won by a variant's own rule? (King of the Hill: its king stands on the center;
  // Three-check: it has given check three times.)
  function variantWinner(s) {
    const mover = other(s.turn);
    if (s.v === 'koth' && CENTER.includes(findKing(s.board, mover))) return mover;
    if (s.v === '3check' && s.checks && s.checks[mover] >= 3) return mover;
    return null;
  }

  function status(s, legal = legalMoves(s)) {
    const vw = s.v && variantWinner(s);
    if (vw) return { over: true, winner: vw, reason: s.v === 'koth' ? 'king of the hill' : 'three checks' };
    if (!legal.length) {
      return inCheck(s) ? { over: true, winner: other(s.turn), reason: 'checkmate' }
                        : { over: true, winner: null, reason: 'stalemate' };
    }
    const dead = s.v === 'koth' ? false : s.v === '3check' ? s.board.every(p => !p || typeOf(p) === 'k') : insufficient(s.board);
    if (dead) return { over: true, winner: null, reason: 'insufficient material' };
    if (s.half >= 100) return { over: true, winner: null, reason: '50-move rule' };
    return { over: false };
  }

  // Identity of a position for threefold repetition (en passant counts only if it can be played).
  function positionKey(s) {
    let key = '';
    for (let i = 0; i < 64; i++) key += s.board[i] || '.';
    const c = s.castling;
    key += ' ' + s.turn + (c.K ? 'K' : '') + (c.Q ? 'Q' : '') + (c.k ? 'k' : '') + (c.q ? 'q' : '');
    if (s.checks) key += ' +' + s.checks.w + s.checks.b;
    if (s.ep !== null && legalMoves(s).some(m => m.ep)) key += ' ' + sqName(s.ep);
    return key;
  }

  function toSAN(s, m, legal = legalMoves(s)) {
    let san;
    if (m.castle) san = m.castle === 'K' ? 'O-O' : 'O-O-O';
    else {
      const t = typeOf(m.piece), dest = sqName(m.to);
      if (t === 'p') {
        san = (m.captured ? FILES[m.from & 7] + 'x' : '') + dest + (m.promo ? '=' + m.promo.toUpperCase() : '');
      } else {
        const rivals = legal.filter(o => o.to === m.to && o.from !== m.from && o.piece === m.piece);
        let dis = '';
        if (rivals.length) {
          if (!rivals.some(o => (o.from & 7) === (m.from & 7))) dis = FILES[m.from & 7];
          else if (!rivals.some(o => (o.from >> 3) === (m.from >> 3))) dis = String(8 - (m.from >> 3));
          else dis = sqName(m.from);
        }
        san = t.toUpperCase() + dis + (m.captured ? 'x' : '') + dest;
      }
    }
    const ns = makeMove(s, m);
    if (inCheck(ns)) san += legalMoves(ns).length ? '+' : '#';
    return san;
  }

  function moveFromSAN(s, san, legal = legalMoves(s)) {
    const clean = x => String(x).trim().replace(/[+#!?]/g, '').replace(/0/g, 'O');
    const want = clean(san);
    return legal.find(m => clean(toSAN(s, m, legal)) === want) || null;
  }

  const toUCI = m => sqName(m.from) + sqName(m.to) + (m.promo || '');
  const moveFromUCI = (s, uci, legal = legalMoves(s)) => legal.find(m => toUCI(m) === uci) || null;

  // FEN of a position. Chess960 castling uses rook files (Shredder-FEN, e.g. HAha) so it is never ambiguous.
  function toFEN(s) {
    const rows = [];
    for (let r = 0; r < 8; r++) {
      let row = '', e = 0;
      for (let f = 0; f < 8; f++) { const p = s.board[r * 8 + f]; if (!p) e++; else { if (e) row += e; e = 0; row += p; } }
      rows.push(row + (e ? e : ''));
    }
    const c = s.castling;
    let cs = '';
    for (const k of 'KQkq') if (c[k]) cs += s.cr ? (k === k.toUpperCase() ? FILES[s.cr[k] & 7].toUpperCase() : FILES[s.cr[k] & 7]) : k;
    const ep = s.ep !== null && legalMoves(s).some(m => m.ep) ? sqName(s.ep) : '-';
    return `${rows.join('/')} ${s.turn} ${cs || '-'} ${ep} ${s.half} ${s.full}`;
  }

  // ----- Variants: 'std' (normal chess), '960' (Chess960), 'koth' (King of the Hill), '3check' (Three-check) -----
  // A Chess960 back row is valid when it has the normal pieces, the bishops on opposite colors and the king between the rooks.
  function valid960(row) {
    if (!/^[rnbqk]{8}$/.test(row) || [...row].sort().join('') !== 'bbknnqrr') return false;
    const b = [...row].flatMap((p, i) => (p === 'b' ? [i % 2] : [])), r = [...row].flatMap((p, i) => (p === 'r' ? [i] : []));
    const k = row.indexOf('k');
    return b[0] !== b[1] && r[0] < k && k < r[1];
  }
  function from960(row) {
    const s = fromFEN(`${row}/pppppppp/8/8/8/8/PPPPPPPP/${row.toUpperCase()} w KQkq - 0 1`);
    const a = row.indexOf('r'), h = row.lastIndexOf('r');
    s.v = '960';
    s.cr = { K: 56 + h, Q: 56 + a, k: h, q: a };
    return s;
  }
  function random960(rand = Math.random) {
    const row = new Array(8).fill(null);
    const put = (p, opts) => { row[opts[Math.floor(rand() * opts.length)]] = p; };
    const free = () => row.flatMap((p, i) => (p ? [] : [i]));
    put('b', [0, 2, 4, 6]); put('b', [1, 3, 5, 7]);
    put('q', free()); put('n', free()); put('n', free());
    const [a, k, h] = free();
    row[a] = 'r'; row[k] = 'k'; row[h] = 'r';
    return row.join('');
  }
  // The start position of a variant. For Chess960 pass a saved back row to rebuild the same game, or none for a new one.
  function startPosition(v = 'std', row = null) {
    if (v === '960') return from960(row && valid960(row) ? row : random960());
    const s = fromFEN(START_FEN);
    if (v === 'koth' || v === '3check') s.v = v;
    if (v === '3check') s.checks = { w: 0, b: 0 };
    return s;
  }

  // Counts move-tree leaves; compared with published numbers to prove move generation is exact.
  function perft(s, depth) {
    if (depth === 0) return 1;
    const moves = legalMoves(s);
    if (depth === 1) return moves.length;
    let n = 0;
    for (const m of moves) n += perft(makeMove(s, m), depth - 1);
    return n;
  }

  return { FILES, START_FEN, VAL, CENTER, colorOf, typeOf, other, sqName, sqIndex, fromFEN, attacked, findKing, inCheck,
           pseudoMoves, makeMove, legalMoves, insufficient, canMate, status, variantWinner, positionKey, toSAN, moveFromSAN,
           toUCI, moveFromUCI, perft, valid960, from960, random960, startPosition, toFEN };
})();

// Simple computer opponent: alpha-beta search + capture search, material and piece-square tables.
const AI = (() => {
  const { VAL, typeOf, pseudoMoves, makeMove, inCheck, legalMoves, findKing, variantWinner } = Chess;
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
        0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
        -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
        -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
        -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
        0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
        -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    kEnd: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30,
        -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
  };
  const LEVELS = {
    easy: { depth: 1, q: false, margin: 140, blunder: 0.15, time: 400 },
    medium: { depth: 2, q: true, margin: 25, blunder: 0, time: 1000 },
    hard: { depth: 4, q: true, margin: 6, blunder: 0, time: 2500 },
    hint: { depth: 3, q: true, margin: 0, blunder: 0, time: 800 },
    demo: { depth: 2, q: true, margin: 40, blunder: 0, time: 600 },
  };
  const MATE = 100000, TIMEOUT = { timeout: true };
  let nodes = 0, deadline = Infinity, useQ = true, extend = false; // extend: search checks one ply deeper (game review only)

  // Score from the side to move's point of view, in centipawns.
  function evaluate(s) {
    const b = s.board;
    let score = 0, heavy = 0;
    for (let i = 0; i < 64; i++) { const p = b[i]; if (p) { const t = typeOf(p); if (t !== 'p' && t !== 'k') heavy += VAL[t]; } }
    const endgame = heavy <= 1400;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const t = typeOf(p), white = p !== t;
      const table = t === 'k' && endgame ? PST.kEnd : PST[t];
      const v = VAL[t] + table[white ? i : i ^ 56];
      score += white ? v : -v;
    }
    if (s.v === 'koth') { // the closer a king is to the hill, the better
      for (const c of ['w', 'b']) {
        const k = findKing(b, c), d = Math.max(Math.abs((k >> 3) - 3.5), Math.abs((k & 7) - 3.5)) - 0.5;
        score += (c === 'w' ? 1 : -1) * (3 - d) * (3 - d) * 14;
      }
    } else if (s.checks) score += (s.checks.w - s.checks.b) * 150;
    return s.turn === 'w' ? score : -score;
  }
  const order = m => (m.captured ? 1000 + 10 * VAL[typeOf(m.captured)] - VAL[typeOf(m.piece)] : 0) + (m.promo ? 800 + VAL[m.promo] : 0);
  const sorted = ms => ms.sort((a, b) => order(b) - order(a));
  function tick() { if ((++nodes & 1023) === 0 && Date.now() > deadline) throw TIMEOUT; }

  function quiesce(s, alpha, beta, qd) {
    tick();
    if (s.v && variantWinner(s)) return -MATE + 100;
    const stand = evaluate(s);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (qd <= 0) return alpha;
    for (const m of sorted(pseudoMoves(s, true))) {
      const ns = makeMove(s, m);
      if (inCheck(ns, s.turn)) continue;
      const sc = -quiesce(ns, -beta, -alpha, qd - 1);
      if (sc >= beta) return sc;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(s, depth, alpha, beta, ply) {
    if (s.v && variantWinner(s)) return -MATE + ply; // the side to move has already lost (hill reached, or third check)
    if (s.half >= 100) return 0;
    if (depth <= 0) return useQ ? quiesce(s, alpha, beta, 4) : evaluate(s);
    tick();
    let best = -Infinity, legal = 0;
    for (const m of sorted(pseudoMoves(s))) {
      const ns = makeMove(s, m);
      if (inCheck(ns, s.turn)) continue;
      legal++;
      const sc = -negamax(ns, depth - 1 + (extend && ply < 10 && inCheck(ns) ? 1 : 0), -beta, -alpha, ply + 1);
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    if (!legal) return inCheck(s) ? -MATE + ply : 0;
    return best;
  }

  // Iterative deepening with a time budget; picks randomly among moves close to the best score.
  function choose(s, level = LEVELS.medium, budget = level.time) {
    const root = legalMoves(s);
    if (!root.length) return null;
    if (root.length === 1) return root[0];
    if (level.blunder && Math.random() < level.blunder) return root[Math.floor(Math.random() * root.length)];
    useQ = level.q; nodes = 0; deadline = Date.now() + budget;
    sorted(root);
    let scored = null;
    for (let d = 1; d <= level.depth; d++) {
      try {
        const res = [];
        for (const m of root) res.push({ m, sc: -negamax(makeMove(s, m), d - 1, -MATE - 1, MATE + 1, 1) });
        res.sort((a, b) => b.sc - a.sc);
        scored = res;
        root.length = 0;
        for (const x of res) root.push(x.m);
      } catch (e) {
        if (e !== TIMEOUT) throw e;
        break;
      }
      if (scored[0].sc > MATE - 1000) break;
    }
    deadline = Infinity;
    if (!scored) return root[0];
    const best = scored[0].sc;
    const pool = scored.filter(x => x.sc >= best - level.margin);
    return pool[Math.floor(Math.random() * pool.length)].m;
  }

  // Puzzle solver. mateIn: a move that forces checkmate within n of the mover's own moves (or null).
  function mateIn(s, n) {
    for (const m of legalMoves(s)) if (matedAfter(makeMove(s, m), n)) return m;
    return null;
  }
  // The attacker has just moved: is the side to move already mated, or mated within n - 1 more attacker moves whatever it plays?
  function matedAfter(s, n) {
    if (n <= 1 && !inCheck(s)) return false;
    const replies = legalMoves(s);
    if (!replies.length) return inCheck(s);
    if (n <= 1) return false;
    for (const r of replies) if (!mateIn(makeMove(s, r), n - 1)) return false;
    return true;
  }

  // Game review. rank: every legal move with its score for the side to move, best first.
  function rank(s, depth = 3, budget = 450) {
    const root = legalMoves(s);
    if (!root.length) return [];
    useQ = true; nodes = 0; deadline = Date.now() + budget; extend = true;
    sorted(root);
    let scored = root.map(m => ({ m, sc: 0 }));
    for (let d = 1; d <= depth; d++) {
      try {
        const res = [];
        for (const m of root) { const ns = makeMove(s, m); res.push({ m, sc: -negamax(ns, d - 1 + (inCheck(ns) ? 1 : 0), -MATE - 1, MATE + 1, 1) }); }
        res.sort((a, b) => b.sc - a.sc);
        scored = res;
        root.length = 0;
        for (const x of res) root.push(x.m);
      } catch (e) {
        if (e !== TIMEOUT) { extend = false; throw e; }
        break;
      }
    }
    deadline = Infinity; extend = false;
    return scored;
  }
  // judge: how much worse the played move m was than the best one, in centipawns for the mover, and what kind of slip
  // it was: 'blunder', 'mistake', 'inaccuracy' or null. ply is the move's index in the game (early inaccuracies are ignored).
  function judge(s, m, ply = 99, depth = 3, budget = 450) {
    const ranked = rank(s, depth, budget);
    if (ranked.length < 2) return null; // only one legal move: nothing to judge
    const key = x => x.from * 64 + x.to + (x.promo || '');
    const best = ranked[0], played = ranked.find(x => key(x.m) === key(m)) || best;
    const W = MATE - 1000, cp = sc => (sc > W ? 2000 : sc < -W ? -2000 : Math.max(-1200, Math.min(1200, sc)));
    const loss = Math.max(0, cp(best.sc) - cp(played.sc));
    const out = { best: best.m, bestScore: best.sc, score: played.sc, loss, kind: null, missedMate: 0, allowsMate: false };
    if (key(best.m) === key(m)) return out;
    if (best.sc > W && played.sc <= W) {
      out.missedMate = Math.round((MATE - best.sc + 1) / 2);
      out.kind = played.sc < 0 ? 'blunder' : played.sc < 500 ? 'mistake' : 'inaccuracy';
    } else if (played.sc < -W && best.sc >= -W) {
      out.allowsMate = true;
      out.kind = 'blunder';
    } else {
      // judge by the drop in expected score (a logistic curve over the evaluation), so a slip matters most in a close game
      const ex = sc => 1 / (1 + Math.pow(10, -cp(sc) / 400)), drop = ex(best.sc) - ex(played.sc);
      out.drop = drop;
      if (drop >= 0.25 && loss >= 200) out.kind = 'blunder';
      else if (drop >= 0.14 && loss >= 150) out.kind = 'mistake';
      else if (drop >= 0.08 && loss >= 90 && ply >= 8) out.kind = 'inaccuracy';
    }
    return out;
  }

  return { LEVELS, MATE, choose, evaluate, mateIn, matedAfter, rank, judge };
})();

export { Chess, AI };

// As a worker: get a position and a level, send back the move the computer picks.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = (e) => {
    const { id, s, level } = e.data;
    let m = null;
    try {
      m = AI.choose(s, AI.LEVELS[level] || AI.LEVELS.medium);
    } catch (err) {
      m = null;
    }
    self.postMessage({ id, m: m && { from: m.from, to: m.to, promo: m.promo || null } });
  };
}
