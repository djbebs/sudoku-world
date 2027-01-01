// online.js — worldwide leaderboard for Sudoku (Firebase Firestore + Anonymous Auth + optional App Check).
//
// Loaded by sudoku.html as <script type="module">. It exposes `window.SudokuOnline` and fires a
// 'sudoku-online-ready' event. Everything here is optional: if this file fails to load, is not
// configured, or the network is down, the game itself keeps working (local scoreboard only).
//
// The Firebase SDK is downloaded lazily — only when the leaderboard is actually needed.

import { firebaseConfig, appCheckSiteKey } from './firebase-config.js';
// Newer names are read through the module object: a browser may still hold an older copy of these files for a few minutes
import * as config from './firebase-config.js';
import * as core from './online-core.js';
import {
  TOP_N, MAX_NICK, cleanNickname, scoreDocId, isBetter, validateSubmission, parseQueue, enqueue,
} from './online-core.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.1.0';
const LS_NICK     = 'sudoku-player-name';      // shared with the local scoreboard
const LS_SYNCED   = 'sudoku-online-synced';    // "nickname|uid" last written to Firestore
const LS_QUEUE    = 'sudoku-online-queue';     // scores earned while offline
const WRITE_TIMEOUT_MS = 15000;

const host = location.hostname;
const local = host === 'localhost' || host === '127.0.0.1';
// ?emulator on localhost → talk to the Firebase Emulator Suite (used by the tests, never in production)
const useEmulator = local && new URLSearchParams(location.search).has('emulator');
const cfg = useEmulator
  ? { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-sudoku', appId: 'demo-app' }
  : firebaseConfig;

const placeholder = v => !v || /^YOUR_/.test(v);
const configured = useEmulator || (!placeholder(cfg.apiKey) && !placeholder(cfg.projectId) && !placeholder(cfg.appId));
const httpOrigin = location.protocol === 'http:' || location.protocol === 'https:';   // Firebase Auth needs one
const available = configured && httpOrigin;
const extras = available && !!core.weekBoardId && (useEmulator || config.onlineExtras === true);   // weekly boards + visitor count
if (!available) console.info('[online] Worldwide leaderboard is off:', !httpOrigin ? 'open the page over http(s), not file://' : 'fill in firebase-config.js');

// Four results sent by an automatic test on 24 December 2026, not by players: never shown nor counted (uid → board, time)
const ROBOTS = new Map(['AxJnlOW2g1Q0NPGC8i7CtQpyWy92', 'GrQfJC9tENQzxM7nyUophoapJGy1', 'aCSzggAKgFdmdl2yFYdM1jCEOL63', 'rCCZ0aNroYQykWpNlVZzk2ELWsW2']
  .map(uid => [uid, { board: 'daily-2026-12-24', time: 684 }]));
const people = docs => docs.filter(d => !ROBOTS.has(d.data().uid));
// One line per name: the same player on a phone and on a tablet has two identities, only the best result is shown (best first in, best first out)
function onePerName(list) {
  const seen = new Map(), own = getNickname().toLowerCase();
  for (const e of list) {
    const name = e.nickname.trim().toLowerCase(), best = seen.get(name);
    if (!best) seen.set(name, { ...e, me: e.me || name === own, rank: seen.size + 1 }); else if (e.me) best.me = true;
  }
  return [...seen.values()];
}
const testing = (() => { try { return /[?&]test=1/.test(location.search) || sessionStorage.getItem('wobble-test') === '1'; } catch { return false; } })();   // live.js: ?test=1
const robot = (navigator.webdriver || testing) && !useEmulator;      // a test browser may look at the real ranking, never write there

// ── errors → what the UI should say ───────────────────────────────────────────
function classify(err) {
  const code = (err && err.code) || '';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  if (code === 'unavailable' || code === 'auth/network-request-failed' || code === 'deadline-exceeded' || code === 'timeout') return 'offline';
  // anything else that fails while the browser thinks it is online (SDK blocked, Firebase down, quota used up…) is 'error'
  if (code === 'permission-denied' || code === 'auth/operation-not-allowed') return 'denied';
  return 'error';
}

// ── lazy Firebase bootstrap ───────────────────────────────────────────────────
let readyPromise = null;

function ensureReady() {
  if (!available) return Promise.reject(Object.assign(new Error('online features unavailable'), { code: 'unavailable-config' }));
  if (!readyPromise) {
    readyPromise = (async () => {
      const [{ initializeApp }, authMod, fs] = await Promise.all([
        import(`${SDK}/firebase-app.js`),
        import(`${SDK}/firebase-auth.js`),
        import(`${SDK}/firebase-firestore.js`),
      ]);
      const app = initializeApp(cfg);

      if (appCheckSiteKey && !useEmulator) {
        // App Check must be initialised before the other services are used.
        if (local) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;      // dev: prints a debug token to register in the console
        const ac = await import(`${SDK}/firebase-app-check.js`);
        ac.initializeAppCheck(app, { provider: new ac.ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
      }

      const auth = authMod.getAuth(app);
      const db = fs.getFirestore(app);
      if (useEmulator) {
        authMod.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
      }
      await auth.authStateReady();
      if (!auth.currentUser) await authMod.signInAnonymously(auth);    // persistent anonymous identity (IndexedDB)
      return { auth, db, fs, uid: auth.currentUser.uid };
    })().catch(err => { readyPromise = null; throw err; });            // allow a retry later
  }
  return readyPromise;
}

const withTimeout = (p, ms) => Promise.race([
  p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), ms)),
]);

// ── nickname ──────────────────────────────────────────────────────────────────
const getNickname = () => cleanNickname(localStorage.getItem(LS_NICK) || '');

// Writes players/{uid} and renames the player's existing leaderboard entries.
// Concurrent calls for the same nickname share one run (the rules allow one players/{uid} write per 3 s).
let syncing = null;
function syncNickname(nick, S) {
  const key = nick + '|' + S.uid;
  if (localStorage.getItem(LS_SYNCED) === key) return Promise.resolve();
  if (!syncing || syncing.key !== key) {
    const run = doSyncNickname(nick, S).finally(() => { if (syncing && syncing.run === run) syncing = null; });
    syncing = { key, run };
  }
  return syncing.run;
}

async function doSyncNickname(nick, S) {
  const { db, fs, uid } = S;
  await fs.setDoc(fs.doc(db, 'players', uid), { nickname: nick, updatedAt: fs.serverTimestamp() });

  // Only the entries that can still be on a visible board: the 3 personal bests, today's and yesterday's Daily, this week
  const now = Date.now();
  const day = d => new Date(d).toISOString().slice(0, 10);
  const ids = ['easy', 'medium', 'hard', 'daily-' + day(now), 'daily-' + day(now - 86400000),
    ...(extras ? ['easy', 'medium', 'hard'].map(l => core.weekBoardId(l)) : [])].map(b => scoreDocId(b, uid));
  const snap = await fs.getDocs(fs.query(fs.collection(db, 'scores'), fs.where(fs.documentId(), 'in', ids)));
  const stale = snap.docs.filter(d => d.data().nickname !== nick);
  if (stale.length) {
    const batch = fs.writeBatch(db);
    stale.forEach(d => batch.update(d.ref, { nickname: nick }));
    await batch.commit();
  }
  localStorage.setItem(LS_SYNCED, nick + '|' + uid);
}

async function setNickname(raw) {
  const nick = cleanNickname(raw);
  if (!nick) return { status: 'invalid' };
  localStorage.setItem(LS_NICK, nick);                              // the name is always kept locally first
  if (robot) return { status: 'local', nickname: nick, reason: 'denied' };
  try {
    await syncNickname(nick, await ensureReady());
    return { status: 'synced', nickname: nick };
  } catch (err) {
    return { status: 'local', nickname: nick, reason: classify(err) };   // synced with the next submission
  }
}

// ── scores ────────────────────────────────────────────────────────────────────
async function getMine(board) {
  const S = await ensureReady();
  const { db, fs, uid } = S;
  const snap = await fs.getDoc(fs.doc(db, 'scores', scoreDocId(board, uid)));
  if (!snap.exists()) return null;
  const d = snap.data();
  // rank = 1 + number of players with a strictly faster time (ties are not broken here)
  const faster = await fs.getCountFromServer(fs.query(fs.collection(db, 'scores'), fs.where('board', '==', board), fs.where('time', '<', d.time)));
  return { nickname: d.nickname, time: d.time, mistakes: d.mistakes, ts: d.ts ? d.ts.toMillis() : null, rank: faster.data().count + 1 - [...ROBOTS.values()].filter(r => r.board === board && r.time < d.time).length };
}

async function writeScore(sub, S) {
  const { db, fs, uid } = S;
  // The nickname is also stored on the score itself, so a refused players/{uid} update (rate limit)
  // must not stop the score; it is simply retried with the next submission.
  try { await syncNickname(sub.nickname, S); }
  catch (err) { if (classify(err) !== 'denied') throw err; }
  const ref = fs.doc(db, 'scores', scoreDocId(sub.board, uid));
  const cur = await fs.getDoc(ref);                                 // 1 read: also tells us create vs update
  if (cur.exists() && !isBetter(sub, cur.data())) {
    return { status: 'kept', best: { time: cur.data().time, mistakes: cur.data().mistakes } };
  }
  const data = {
    uid, board: sub.board, nickname: sub.nickname,
    time: sub.time, mistakes: sub.mistakes, clues: sub.clues,
    ts: fs.serverTimestamp(),
  };
  await withTimeout(cur.exists() ? fs.updateDoc(ref, data) : fs.setDoc(ref, data), WRITE_TIMEOUT_MS);
  return { status: 'saved' };
}

async function submit(sub) {
  const res = submitOne(sub);
  // Easy / Medium / Hard results also run for the week. The win screen only waits for, and only reports, the main ranking.
  if (extras && sub && core.DIFFICULTIES.includes(sub.board)) {
    const week = { ...sub, board: core.weekBoardId(sub.board) };
    res.then(r => { if (r.status !== 'invalid') return submitOne(week, false); }).catch(() => {});
  }
  return res;
}

async function submitOne(sub, withRank = true) {
  const nickname = cleanNickname(sub && sub.nickname);
  const entry = { board: sub && sub.board, time: sub && sub.time, mistakes: sub && sub.mistakes, clues: sub && sub.clues, nickname };
  const bad = validateSubmission(entry);
  if (bad) return { status: 'invalid', reason: bad };
  localStorage.setItem(LS_NICK, nickname);
  if (robot) return { status: 'denied', reason: 'denied' };
  try {
    const S = await ensureReady();
    const res = await writeScore(entry, S);
    if (withRank) try { res.mine = await getMine(entry.board); } catch (_) { /* rank is a bonus */ }
    return res;
  } catch (err) {
    const kind = classify(err);
    if (kind === 'offline' || kind === 'error') {                   // keep it and retry later
      localStorage.setItem(LS_QUEUE, JSON.stringify(enqueue(parseQueue(localStorage.getItem(LS_QUEUE)), entry)));
      return { status: 'queued', reason: kind };
    }
    return { status: 'denied', reason: kind };
  }
}

// Sends the scores earned while offline. Called when the connection returns.
let flushing = false;
async function flushQueue() {
  if (!available || flushing || robot) return;
  const queue = parseQueue(localStorage.getItem(LS_QUEUE));
  if (!queue.length) return;
  flushing = true;
  try {
    const S = await ensureReady();
    let rest = queue.slice();
    for (const item of queue) {
      try {
        if (validateSubmission(item)) { rest = rest.filter(x => x !== item); continue; }   // e.g. Daily date too old
        await writeScore(item, S);
        rest = rest.filter(x => x !== item);
      } catch (err) {
        if (classify(err) === 'denied') rest = rest.filter(x => x !== item);              // rejected for good: drop it
        else break;                                                                         // still offline: keep the rest
      }
    }
    localStorage.setItem(LS_QUEUE, JSON.stringify(rest));
  } catch (_) { /* still offline */ }
  finally { flushing = false; }
}

// ── live leaderboard ──────────────────────────────────────────────────────────
// cb({ state:'loading' | 'ok' | 'offline' | 'error', entries?, fromCache? }); returns an unsubscribe function.
function subscribe(board, cb) {
  let unsub = null, cancelled = false;
  (async () => {
    cb({ state: 'loading' });
    let S;
    try { S = await ensureReady(); } catch (err) { if (!cancelled) cb({ state: classify(err) === 'offline' ? 'offline' : 'error' }); return; }
    if (cancelled) return;
    const { db, fs, uid } = S;
    const q = fs.query(fs.collection(db, 'scores'), fs.where('board', '==', board),
      fs.orderBy('time'), fs.orderBy('mistakes'), fs.orderBy('ts'), fs.limit(TOP_N));
    unsub = fs.onSnapshot(q, { includeMetadataChanges: true }, snap => {
      if (cancelled) return;
      const entries = people(snap.docs).map(d => {
        const x = d.data({ serverTimestamps: 'estimate' });
        return { uid: x.uid, nickname: x.nickname, time: x.time, mistakes: x.mistakes, ts: x.ts ? x.ts.toMillis() : null, me: x.uid === uid };
      });
      cb({ state: 'ok', names: entries.map(e => ({ uid: e.uid, name: e.nickname })), entries: onePerName(entries), fromCache: snap.metadata.fromCache });
    }, err => { if (!cancelled) cb({ state: classify(err) === 'offline' ? 'offline' : 'error', code: err.code }); });
  })();
  return () => { cancelled = true; if (unsub) unsub(); };
}

// ── "someone beat you" ──
// One look at a board (at most TOP_N reads): the player's own entry, those ahead, and which of them are new since the last look.
// The last look is kept on the device; save() is called once the player has seen the news (or has just posted a new result).
const LS_AHEAD = 'sudoku-ahead';
async function beaten(board) {
  if (!core.overtakers) return null;                                // an older online-core.js is still in the browser's cache
  const { db, fs, uid } = await ensureReady();
  const snap = await fs.getDocs(fs.query(fs.collection(db, 'scores'), fs.where('board', '==', board),
    fs.orderBy('time'), fs.orderBy('mistakes'), fs.orderBy('ts'), fs.limit(TOP_N)));
  const entries = people(snap.docs).map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { uid: x.uid, nickname: x.nickname, time: x.time, mistakes: x.mistakes, ts: x.ts ? x.ts.toMillis() : 0, me: x.uid === uid || x.nickname.trim().toLowerCase() === getNickname().toLowerCase() }; });
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(LS_AHEAD)) || {}; } catch (_) { /* unreadable: start again */ }
  const i = entries.findIndex(e => e.me);
  return {
    mine: entries[i] || null,
    by: core.overtakers(entries, Array.isArray(seen[board]) ? seen[board] : null),
    save() {
      if (i < 0) return;
      const keep = Object.keys(seen).filter(b => b !== board).sort().slice(-2);      // the last days only
      localStorage.setItem(LS_AHEAD, JSON.stringify({ ...Object.fromEntries(keep.map(b => [b, seen[b]])), [board]: entries.slice(0, i).map(e => e.uid) }));
    },
  };
}

// ── phone notifications: "someone beat you" while the game is closed ──
// The phone gives an address (Web Push). It is encrypted here for the messenger (scripts/beaten.mjs) and kept in push/{uid}.
const LS_PUSH = 'sudoku-push', canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function seal(data) {
  const c = crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, enc = new TextEncoder();
  const once = await c.generateKey(EC, true, ['deriveBits']), pub = new Uint8Array(await c.exportKey('raw', once.publicKey));
  const secret = await c.deriveBits({ name: 'ECDH', public: await c.importKey('raw', raw(config.pushKeys.seal), EC, false, []) }, once.privateKey, 256);
  const bits = new Uint8Array(await c.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: pub, info: enc.encode('wobble push address') }, await c.importKey('raw', secret, 'HKDF', false, ['deriveBits']), 352));
  const text = new Uint8Array(await c.encrypt({ name: 'AES-GCM', iv: bits.slice(32) }, await c.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt']), enc.encode(JSON.stringify(data))));
  const box = new Uint8Array(65 + text.length);
  box.set(pub); box.set(text, 65);
  return b64(box);
}
// 'hidden': not open yet, or this browser cannot. 'ios': an iPhone or iPad must have the icon on its Home Screen first
async function pushState() {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!available || !config.pushKeys || !(canPush || ios)) return 'hidden';
  try {
    if (!localStorage.getItem(LS_PUSH + '-open')) {               // one tiny request, until the Firestore rules know it
      const res = await fetch(`${useEmulator ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/projects/${cfg.projectId}/databases/(default)/documents/push?pageSize=1&mask.fieldPaths=at&key=${cfg.apiKey}`);
      if (!res.ok) return 'hidden';
      localStorage.setItem(LS_PUSH + '-open', '1');
    }
  } catch (_) { return 'hidden'; }
  if (!canPush) return 'ios';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && localStorage.getItem(LS_PUSH) ? 'on' : 'off';
}
async function saveAddress(ask) {
  const reg = await navigator.serviceWorker.ready, key = raw(config.pushKeys.sign);
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options.applicationServerKey && b64(sub.options.applicationServerKey) !== config.pushKeys.sign) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const S = await ensureReady(), lang = document.documentElement.lang, name = getNickname(), mark = [S.uid, lang, name, sub.endpoint].join('|');
  if (ask) localStorage.setItem(LS_PUSH + '-when', Date.now());        // the moment the bell was switched on: welcome message, and nothing older
  if (!ask && localStorage.getItem(LS_PUSH) === mark) return;       // nothing new
  const k = sub.toJSON().keys, box = await seal({ u: S.uid, e: sub.endpoint, p: k.p256dh, a: k.auth, l: lang, n: name, w: +localStorage.getItem(LS_PUSH + '-when') || undefined, r: localStorage.getItem('wobble-old-bell') || undefined, z: Intl.DateTimeFormat().resolvedOptions().timeZone });
  await withTimeout(S.fs.setDoc(S.fs.doc(S.db, 'push', S.uid), { box, at: S.fs.serverTimestamp() }), WRITE_TIMEOUT_MS);
  localStorage.setItem(LS_PUSH, mark);
}
// Straight away, from the phone itself: the player sees whether the phone lets the messages of the game through
async function showHello() {
  const [title, body] = { fr: ['Notifications activées', 'Vous saurez quand quelqu’un vous bat au défi du jour.'], pl: ['Powiadomienia włączone', 'Dowiesz się, gdy ktoś pobije Twój wynik w wyzwaniu dnia.'] }[document.documentElement.lang]
    || ['Notifications are on', 'You will know when someone beats you on a Daily Challenge.'];
  await (await navigator.serviceWorker.ready).showNotification(title, { body, tag: 'hello', data: { url: 'sudoku.html' }, icon: new URL('assets/icon-wobble-192.png', import.meta.url).href, badge: new URL('assets/badge-96.png', import.meta.url).href });
}
async function pushOn() {
  if (robot) return 'error';
  try {
    if (await Notification.requestPermission() !== 'granted') return Notification.permission === 'denied' ? 'denied' : 'off';
    await saveAddress(true);
    showHello().catch(err => console.warn('[online] notifications', err));
    return 'on';
  } catch (err) { console.warn('[online] notifications', err); return 'error'; }
}
async function pushOff() {
  try {
    const S = await ensureReady();
    await withTimeout(S.fs.deleteDoc(S.fs.doc(S.db, 'push', S.uid)), WRITE_TIMEOUT_MS);
    localStorage.removeItem(LS_PUSH);
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    return 'off';
  } catch (_) { return 'error'; }
}
// The browser may change the address, and the player the language: checked at each opening
if (available && !robot && canPush && config.pushKeys) setTimeout(() => { if (localStorage.getItem(LS_PUSH) && Notification.permission === 'granted') saveAddress().catch(() => {}); }, 6000);

// ── visitor count ─────────────────────────────────────────────────────────────
// Daily totals only, in visits/{UTC day}: how many devices opened the game, how many of them had been here before, how many
// played. No identifier, no nickname, nothing about the visitor. One small request a day per device, without loading the SDK.
async function countToday(field, more = []) {
  try { if (localStorage.getItem('wobble-me')) return; } catch { /* storage blocked */ }      // a device of the owner (live.js)
  if (!extras || robot) return;
  const day = core.utcDateStr(), key = 'sudoku-count-' + field;
  try {
    if (localStorage.getItem(key) === day) return;
    const name = `projects/${cfg.projectId}/databases/(default)/documents`;
    const res = await fetch(`${useEmulator ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/${name}:commit?key=${cfg.apiKey}`, {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: [{ transform: {
        document: `${name}/visits/${day}`,
        fieldTransforms: [field, ...more].map(fieldPath => ({ fieldPath, increment: { integerValue: '1' } })),
      } }] }),
    });
    if (res.ok) localStorage.setItem(key, day);
  } catch (_) { /* offline or blocked: not counted */ }
}

// ── public API ────────────────────────────────────────────────────────────────
window.SudokuOnline = {
  available, maxNick: MAX_NICK, topN: TOP_N,
  cleanNickname, getNickname, setNickname,
  subscribe, submit, getMine, flushQueue, beaten,
  ...(extras ? { weekBoard: l => core.weekBoardId(l), weekStart: () => core.weekStartStr() } : {}),
  countPlayer: () => countToday('players'),
  pushState, pushOn, pushOff,
  connection: ensureReady,                                          // for link.js
  pendingCount: () => parseQueue(localStorage.getItem(LS_QUEUE)).length,
  userId: () => ensureReady().then(S => S.uid),
};

// Anything the game saved before today's first visit means this device has been here before
if (extras) countToday('visitors', ['sudoku-player-name', 'sudoku-count-visitors', 'sudoku-nick-asked', 'sudoku-stats-v1'].some(k => localStorage.getItem(k)) ? ['returning'] : []);

if (available) {
  window.addEventListener('online', () => { flushQueue(); });
  if (parseQueue(localStorage.getItem(LS_QUEUE)).length && navigator.onLine) flushQueue();
  // The 'online' event is not reliable on every phone: also retry now and then while something is waiting
  setInterval(() => { if (navigator.onLine && parseQueue(localStorage.getItem(LS_QUEUE)).length) flushQueue(); }, 20000);
}
window.dispatchEvent(new CustomEvent('sudoku-online-ready'));
