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
export const configured = /^https?:$/.test(location.protocol) && !!cfg.apiKey && !/^YOUR_/.test(cfg.apiKey);
export { cleanNickname };

let ready = null;
function connect() {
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

// The best results of a board, best first
export async function top(board) {
  const { db, fs, uid } = await connect();
  const snap = await fs.getDocsFromServer(fs.query(fs.collection(db, 'games', board, 'scores'), fs.orderBy('sort'), fs.limit(40)));
  return snap.docs.map(d => { const x = d.data(); return { id: x.ts.toMillis(), name: x.nickname, value: x.value, extra: x.extra, mine: x.uid === uid }; });
}

// Posts a result if it is better than the one this player already has there
export async function post(board, { name, value, extra, timed }) {
  const { db, fs, uid } = await connect();
  const ref = fs.doc(db, 'games', board, 'scores', uid + '_' + encodeURIComponent(name.toLowerCase()));
  const sort = timed ? value : -value, old = await fs.getDoc(ref);
  if (old.exists() && old.data().sort <= sort) return;
  await fs.setDoc(ref, { uid, board, nickname: name, value, sort, extra: extra || 0, ts: fs.serverTimestamp() });
}
