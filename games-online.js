// games-online.js — worldwide rankings of 2048, Minesweeper, Spectrum Flux and Tic-Tac-Toe.
//
// Loaded by games.js. Optional: when it fails, is offline, or the Firestore rules do not know these rankings yet, the games
// keep their ranking of this device and nothing else changes. Same Firebase project and same anonymous identity as Sudoku.
//
// Where: games/{board}/scores/{uid}_{nickname}. A board is 'g2048-free', 'mines-hard', 'flux-daily-2026-12-23'…
// One document per player and per nickname (a family can share a tablet). `sort` is ascending: seconds, or minus the points.
import { firebaseConfig } from './firebase-config.js';
import { cleanNickname } from './online-core.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.1.0', LS_OPEN = 'sudoku-games-online';
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const emulator = local && new URLSearchParams(location.search).has('emulator');
const cfg = emulator ? { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-sudoku', appId: 'demo-app' } : firebaseConfig;
// Results posted by automatic tests on 2026-12-23, not by players: never shown (the rules let nobody delete a result)
const ROBOTS = new Set(['7OPczNUbsBf6uy5r07md4NzAmcv2', '9U9XfkKJvsNGYX6PMZO6CW4kUFx1', 'IAQxgbFiDrgoPMdMpWlKkrT3Bws2']);
const testing = (() => { try { return /[?&]test=1/.test(location.search) || sessionStorage.getItem('wobble-test') === '1'; } catch { return false; } })();   // live.js: ?test=1
const robot = (navigator.webdriver || testing) && !emulator;      // a test browser may look at the real rankings, never write there
export const configured = (!local || emulator) && /^https?:$/.test(location.protocol) && !!cfg.apiKey && !/^YOUR_/.test(cfg.apiKey);
export { cleanNickname };

let ready = null;
export function connect() {
  return ready ||= (async () => {
    const [{ initializeApp }, a, fs] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}/firebase-${m}.js`)));
    const app = initializeApp(cfg), auth = a.getAuth(app), db = fs.getFirestore(app);
    if (emulator) { a.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fs.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
    await auth.authStateReady();
    if (!auth.currentUser) await a.signInAnonymously(auth);
    return { db, fs, uid: auth.currentUser.uid };
  })().catch(err => { ready = null; throw err; });
}

// Are these rankings open in the Firestore rules? One tiny request, until the answer is yes
export async function open(board) {
  if (!configured) return false;
  try {
    if (localStorage.getItem(LS_OPEN)) return true;
    const res = await fetch(`${emulator ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/projects/${cfg.projectId}/databases/(default)/documents/games/${board}/scores?pageSize=1&key=${cfg.apiKey}`);
    if (res.ok) localStorage.setItem(LS_OPEN, '1');
    return res.ok;
  } catch (_) { return false; }
}

// The server writes when a result arrives. A result that leaves later than it was played (offline, or older than these rankings)
// carries the moment it was played at the end of its document name: …_~<time in base 36>
const LATE_MS = 120000;
function playedAt(id, ts) {
  const m = /_~([0-9a-z]{6,10})$/.exec(id), at = m ? parseInt(m[1], 36) : ts;
  return at <= ts && at > ts - 400 * 86400000 ? at : ts;
}

// The best results of a board, best first
export async function top(board) {
  const { db, fs, uid } = await connect();
  const snap = await fs.getDocsFromServer(fs.query(fs.collection(db, 'games', board, 'scores'), fs.orderBy('sort'), fs.limit(40)));
  return snap.docs.filter(d => !ROBOTS.has(d.data().uid)).map(d => { const x = d.data(); return { uid: x.uid, id: playedAt(d.id, x.ts.toMillis()), name: x.nickname, value: x.value, extra: x.extra, mine: x.uid === uid }; });
}

// Posts a result if it is better than the one this player already has there. `at`: when it was played
export async function post(board, { name, value, extra, timed, at }) {
  if (robot) return;
  const { db, fs, uid } = await connect();
  const scores = fs.collection(db, 'games', board, 'scores'), id = uid + '_' + encodeURIComponent(name.toLowerCase());
  const sort = timed ? value : -value, old = await fs.getDoc(fs.doc(scores, id)), late = at && Date.now() - at > LATE_MS;
  if (old.exists() && (old.data().sort < sort || (old.data().sort === sort && !(late && Math.abs(old.data().ts.toMillis() - at) > LATE_MS)))) return;
  const ref = fs.doc(scores, late ? id + '_~' + Math.floor(at).toString(36) : id);
  if (late && (await fs.getDoc(ref)).exists()) return;
  await fs.setDoc(ref, { uid, board, nickname: name, value, sort, extra: extra || 0, ts: fs.serverTimestamp() });
}
