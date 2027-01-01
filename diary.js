// diary.js — for the owner's report of the day (cloudflare/diary.mjs, one email at 23:59): how long somebody plays, and how each game ends.
//
// Sent to the games' own address: the nickname, a number drawn for this browser, seconds really played, and for each game its level, time and
// result. No address, no position, nothing about the device. The report is made once and the notes are then deleted.
// Only reads the variables of the page: the games know nothing about it. Loaded by live.js.
const LS = 'wobble-diary', local = ['localhost', '127.0.0.1'].includes(location.hostname);
const URL_ = local ? 'http://127.0.0.1:8790/diary' : 'https://play.wobble-lab.com/diary';
const draw = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => (b % 36).toString(36)).join('');
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };

// The game on screen, or null before its first move: { k: which game, l: level, y: 'd' Daily / 'l' a past one, st: on, win, lose or end, t: its clock, … }
/* global helped, timerStarted, dailyMode, dailyDate, lateDay, gameSeed, difficulty, won, gameOver, mistakes, timerSecs, puzzle, board, playing, over, level, ovInfo, score, topTile */
function sudoku() {
  if (!timerStarted) return null;
  const holes = puzzle.flat().filter(v => !v).length, done = board.flat().filter(Boolean).length;
  return { k: (dailyMode ? 'd' + dailyDate : lateDay ? 'l' + lateDay : difficulty) + gameSeed, l: dailyMode || lateDay ? '' : difficulty, y: dailyMode ? 'd' : lateDay ? 'l' : '',
    st: won ? 'win' : gameOver ? 'lose' : 'on', t: timerSecs, m: mistakes, h: typeof helped !== 'undefined' && helped ? 1 : 0, p: Math.floor(done / holes * 100) };
}
function other(game) {
  if (!playing && !over) return null;
  const i = over && ovInfo || {}, out = { k: (dailyMode ? 'd' + dailyDate : lateDay ? 'l' + lateDay : level) + gameSeed, l: dailyMode || lateDay ? '' : level, y: dailyMode ? 'd' : lateDay ? 'l' : '',
    st: !over ? 'on' : i.kind === 'lose' ? 'lose' : i.win ? 'win' : 'end', t: timerSecs || 0 };
  if (game === '2048') { out.v = score; out.x = topTile(); }
  if (game === 'piano') { out.v = i.value || 0; out.x = i.stars || 0; out.q = String(i.song?.name?.[1] || i.song?.name?.[0] || '').slice(0, 40); }
  return out;
}
// Tic-Tac-Toe: rounds, counted when each one ends
const rounds = { was: false, w: 0, l: 0, n: 0 };
/* global done, state */
function tictactoe() {
  if (done && !rounds.was) rounds[state === 'win' ? 'w' : state === 'lost' ? 'l' : 'n']++;
  rounds.was = done;
  return playing || over || rounds.w + rounds.l + rounds.n ? { k: 'ttt' + level, l: level, y: '', st: 'on', t: 0, w: rounds.w, lo: rounds.l, n: rounds.n } : null;
}

export function keep(game) {
  if (read('wobble-me')) return;                                          // a device of the owner (live.js, ?me=1)
  let me;
  try { me = JSON.parse(read(LS)); } catch { /* unreadable */ }
  if (!me || !/^[a-z0-9]{9}$/.test(me.d)) me = { d: draw(), cur: {} };
  me.cur ||= {};
  if (game === 'tictactoe') delete me.cur[game];                          // the rounds are counted again from here
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(me)); } catch { /* storage blocked */ } };
  save();
  let used = Date.now(), before = Date.now(), secs = 0, told = 0, busy = false, urgent = true, waiting = new Map(), hidden = document.hidden;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { used = Date.now(); }, { passive: true, capture: true });

  function look() {
    const now = Date.now(), here = !document.hidden && now - used < 180000, gone = Math.min(5, (now - before) / 1000);
    before = now;
    if (here) secs += gone;
    let s = null;
    try { s = game === 'sudoku' ? sudoku() : game === 'tictactoe' ? tictactoe() : other(game); } catch { /* the page changed: only the time is told */ }
    if (!s) return;
    let c = me.cur[game];
    if (c && c.k === s.k && s.h && !c.h) { c.h = 1; c.end = false; urgent = true; }      // "Continue this grid" after the third mistake: the same game goes on
    if (!c || c.k !== s.k || (c.h && !s.h) || (c.end && s.st === 'on')) {
      if (s.st !== 'on') return;                                          // the end of a game that was never seen
      c = me.cur[game] = { k: s.k, id: draw(), a: 0, end: false, h: s.h || 0 };
      urgent = true; save();
    }
    if (c.end) return;
    if (here && s.st === 'on') c.a += gone;
    const { k, ...rest } = s;
    waiting.set(c.id, { id: c.id, ...rest, t: Math.round(s.t || c.a) });
    if (s.st !== 'on') { c.end = true; urgent = true; }
    if (urgent || Math.floor(now / 10000) !== Math.floor((now - gone * 1000) / 10000)) save();
  }
  async function tell(last) {
    if ((busy && !last) || !navigator.onLine || (secs < 1 && !urgent && !(last && waiting.size))) return;
    const s = Math.round(secs), sent = waiting, name = (read('sudoku-player-name') || '').trim().slice(0, 14);
    waiting = new Map(); secs -= s; urgent = false; busy = true; told = Date.now();
    try {
      const r = await fetch(URL_, { method: 'POST', body: JSON.stringify({ d: me.d, n: name, g: game, s, r: [...sent.values()].slice(-8) }), keepalive: true });
      if (r.status >= 500) throw 0;
    } catch { secs += s; waiting = new Map([...sent, ...waiting]); }      // told again with the next one
    busy = false;
  }
  setInterval(() => { look(); if (!document.hidden && (Date.now() - told > 30000 || (urgent && Date.now() - told > 5000))) tell(); }, 500);
  addEventListener('pagehide', () => { look(); tell(true); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden === hidden) return;
    hidden = document.hidden;
    if (hidden) { look(); tell(true); } else { used = before = Date.now(); }
  });
}
