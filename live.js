// live.js — who is playing what, right now (the green numbers of the landing page).
//
// A game that is open, on screen and really being used says so once a minute; the landing page counts the signs of the last two and a half
// minutes. The name of the game and the nickname (the public one of the rankings) are sent, no score. Nobody plays before choosing a nickname. Firestore: the same rules as the linked devices (link.js), in one
// group known to everybody: sync/PRESENCEPRESENCEPRESENCEPRESENCE/devices/{uid}_PRESENCE = { z: 'sudoku|Lili', at }. '' = has stopped.
const GROUP = 'PRESENCE'.repeat(4), FRESH = 150000, GAMES = ['sudoku', '2048', 'minesweeper', 'spectrum-flux', 'tictactoe', 'piano'];
const local = ['localhost', '127.0.0.1'].includes(location.hostname), emulator = local && new URLSearchParams(location.search).has('emulator');
const possible = /^https?:$/.test(location.protocol) && (!local || emulator) && !(navigator.webdriver && !emulator);

const nickname = () => { try { return (localStorage.getItem('sudoku-player-name') || '').replace(/[|<>\u0000-\u001f]/g, '').trim().slice(0, 14); } catch { return ''; } };

async function connect() {
  if (!location.pathname.endsWith('/sudoku.html')) return (await import('./games-online.js?v=5')).connect();
  if (!window.SudokuOnline) await new Promise(done => addEventListener('sudoku-online-ready', done, { once: true }));
  return window.SudokuOnline.connection();
}
async function say(what) {
  const { db, fs, uid } = await connect();
  await fs.setDoc(fs.doc(db, 'sync', GROUP, 'devices', uid + '_PRESENCE'), { z: what, at: fs.serverTimestamp() });
}

// In a game
export function playing(game) {
  if (!possible || !GAMES.includes(game)) return;
  import('./diary.js?v=1').then(m => m.keep(game)).catch(() => { /* offline */ });     // the owner's report of the day
  let used = Date.now(), said = 0, on = false;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { used = Date.now(); }, { passive: true, capture: true });
  const look = () => {
    const now = Date.now(), here = !document.hidden && now - used < 180000 && !!nickname();
    if (!navigator.onLine || (here ? on && now - said < 60000 : !on) || now - said < 4000) return;
    said = now; on = here;
    say(here ? game + '|' + nickname() : '').catch(() => { if (!here) on = true; });          // said again at the next look
  };
  setTimeout(() => { look(); setInterval(look, 5000); }, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) used = Date.now(); look(); });
}

// On the landing page: { sudoku: 2, piano: 1 }, without this player; null when it cannot be known
export async function count() {
  if (!possible || !navigator.onLine) return null;
  const { db, fs, uid } = await connect();
  const snap = await fs.getDocsFromServer(fs.query(fs.collection(db, 'sync', GROUP, 'devices'), fs.where('at', '>', new Date(Date.now() - FRESH)), fs.limit(200)));
  const out = {};
  for (const d of snap.docs) { const g = String(d.data().z).split('|')[0]; if (GAMES.includes(g) && !d.id.startsWith(uid + '_')) out[g] = (out[g] || 0) + 1; }
  return out;
}
export const stopped = async () => { if (possible) await say('').catch(() => new Promise(f => setTimeout(f, 3500)).then(() => say(''))).catch(() => {}); };
