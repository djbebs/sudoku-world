// The messenger of "someone beat you": run every few minutes by .github/workflows/beaten.yml.
// It reads the public Daily rankings (today and yesterday, all games) and the encrypted addresses of the players who asked for
// notifications (Firestore: push/{uid}), and sends a Web Push to whoever has just been overtaken. Nothing is written to Firebase.
//
// Secret PUSH_KEY = "<signing key>.<opening key>" (two P-256 private keys, base64url). Their public halves are pushKeys in firebase-config.js.
// (Checked on a real phone on 26 December 2026.)
// Memory between two runs (who was already ahead, addresses that are gone): the file given by STATE.
import fs from 'node:fs';
import { firebaseConfig as cfg, pushKeys } from '../firebase-config.js';

const { subtle } = crypto, enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = b => Buffer.from(b).toString('base64url'), raw = s => new Uint8Array(Buffer.from(s, 'base64url'));
const join = (...parts) => new Uint8Array(Buffer.concat(parts.map(p => Buffer.from(p))));

// ── keys and encryption ──
const jwk = (pub, d) => { const p = raw(pub); return { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33)), ...(d ? { d } : {}) }; };
const ecdh = (pub, d) => subtle.importKey('jwk', jwk(pub, d), { name: 'ECDH', namedCurve: 'P-256' }, true, d ? ['deriveBits'] : []);
const shared = async (mine, theirs) => new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256));
const hkdf = async (ikm, salt, info, len) => new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), len * 8));
const aes = (k, use) => subtle.importKey('raw', k, 'AES-GCM', false, [use]);

// The address sealed by the phone (see seal() in online.js): 65 bytes of a one-time public key, then the encrypted text
export async function openBox(box, d, pub = pushKeys.seal) {
  const b = raw(box), once = b.slice(0, 65), bits = await hkdf(await shared(await ecdh(pub, d), await ecdh(b64(once))), once, enc.encode('wobble push address'), 44);
  return JSON.parse(dec.decode(await subtle.decrypt({ name: 'AES-GCM', iv: bits.slice(32) }, await aes(bits.slice(0, 32), 'decrypt'), b.slice(65))));
}
// RFC 8291: the message, readable only by that phone
export async function encrypt(text, p256dh, auth, test) {
  const pair = test ? null : await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const mine = test ? await ecdh(test.pub, test.d) : pair.privateKey, pub = test ? raw(test.pub) : new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
  const salt = test ? raw(test.salt) : crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(await shared(mine, await ecdh(p256dh)), raw(auth), join(enc.encode('WebPush: info\0'), raw(p256dh), pub), 32);
  const key = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key, 'encrypt'), join(enc.encode(text), [2])));
  return join(salt, [0, 0, 16, 0, 65], pub, body);
}
async function passport(endpoint, d) {        // VAPID: proves that the message comes from this site
  const key = await subtle.importKey('jwk', jwk(pushKeys.sign, d), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://djbebs.github.io/sudoku-world/' }].map(x => b64(enc.encode(JSON.stringify(x)))).join('.');
  return `vapid t=${head}.${b64(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head))))}, k=${pushKeys.sign}`;
}
// Was the whole secret pasted? Each private half must match its public half in firebase-config.js
export async function keyOk(key) {
  try {
    const [sign, open] = key.trim().split('.'), say = enc.encode('hello'), alg = { name: 'ECDSA', namedCurve: 'P-256' };
    const mark = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await subtle.importKey('jwk', jwk(pushKeys.sign, sign), alg, false, ['sign']), say);
    const good = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await subtle.importKey('jwk', jwk(pushKeys.sign), alg, false, ['verify']), mark, say);
    const once = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = b64(await subtle.exportKey('raw', once.publicKey));
    return good && b64(await shared(once.privateKey, await ecdh(pushKeys.seal))) === b64(await shared(await ecdh(pushKeys.seal, open), await ecdh(pub)));
  } catch { return false; }
}
// Only the real push services of the browsers: an address is written by a visitor, so it is not trusted
const PUSH_HOST = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;
export const goodAddress = s => !!s && typeof s.e === 'string' && s.e.length < 1000 && PUSH_HOST.test(s.e) && raw(s.p || '').length === 65 && raw(s.a || '').length === 16;

// ── words ──
const LANGS = { en: 0, fr: 1, pl: 2 }, NB = '\u00a0';
const GAMES = {
  sudoku: { page: 'sudoku.html', name: ['Sudoku', 'au Sudoku', 'Sudoku'] },
  g2048: { page: '2048.html', name: ['2048', 'à 2048', '2048'] },
  mines: { page: 'minesweeper.html', name: ['Minesweeper', 'au Démineur', 'Saper'], timed: true },
  flux: { page: 'spectrum-flux.html', name: ['Spectrum Flux', 'à Spectrum Flux', 'Spectrum Flux'], timed: true },
  piano: { page: 'piano.html', name: ['Piano', 'au Piano', 'Piano'] },
};
const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
export function words(game, today, first, more, mine, lang) {
  const l = LANGS[lang] ?? 0, g = GAMES[game], who = first.name + (more ? ` (+${more})` : '');
  const show = e => game === 'sudoku' ? clock(e.value) + (first.value === mine.value ? ' ' + '♥'.repeat(3 - e.mistakes) : '') : g.timed ? clock(e.value) : e.value.toLocaleString(['en-GB', 'fr-FR', 'pl-PL'][l]);
  return {
    title: [`${who} beat you at ${g.name[0]}!`, `${who} vous a battu ${g.name[1]}${NB}!`, `${who} ma lepszy wynik: ${g.name[2]}!`][l],
    body: [`${today ? 'Today' : 'Yesterday'}’s challenge: ${show(first)} against your ${show(mine)}.`, `Défi ${today ? 'du jour' : 'd’hier'}${NB}: ${show(first)} contre ${show(mine)} pour vous.`, `${today ? 'Dzisiejsze' : 'Wczorajsze'} wyzwanie: ${show(first)}, Twój wynik: ${show(mine)}.`][l],
  };
}
const HELLO = lang => [['Notifications are on', 'You will know when someone beats you on a Daily Challenge.'], ['Notifications activées', 'Vous saurez quand quelqu’un vous bat au défi du jour.'], ['Powiadomienia włączone', 'Dowiesz się, gdy ktoś pobije Twój wynik w wyzwaniu dnia.']][LANGS[lang] ?? 0];

// ── who has been overtaken ──
// entries: best first. seen: the players already ahead at the last look (undefined: never looked). Returns the new list to remember and the news.
// A player may have one identity per device or browser: a result under the same nickname is theirs too.
export function overtaken(entries, uid, seen, since, name = '') {
  const own = name.trim().toLowerCase(), isMine = e => e.uid === uid || (own && e.name.trim().toLowerCase() === own);
  const mine = entries.find(isMine);
  if (!mine) return null;
  const names = new Set(entries.filter(isMine).map(e => e.name.toLowerCase()));
  const ahead = [];
  for (const e of entries.slice(0, entries.indexOf(mine))) if (!names.has(e.name.toLowerCase()) && !ahead.some(a => a.uid === e.uid || a.name.toLowerCase() === e.name.toLowerCase())) ahead.push(e);
  const known = seen || ahead.filter(e => !(e.at > mine.at && e.at > since)).map(e => e.uid);
  return { mine, known: known.filter(u => ahead.some(e => e.uid === u)), ahead: ahead.map(e => e.uid), news: ahead.filter(e => !known.includes(e.uid)) };
}
export function asleep(tz, now = new Date()) {     // between 22:00 and 8:00 where the player is: it waits for the morning
  try { const h = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }).format(now); return h < 8 || h >= 22; } catch { return false; }
}

// ── Firestore, read only ──
const HIDDEN = new Set([...fs.readFileSync(new URL('../online.js', import.meta.url), 'utf8').matchAll(/'([A-Za-z0-9]{28})'/g), ...fs.readFileSync(new URL('../games-online.js', import.meta.url), 'utf8').matchAll(/'([A-Za-z0-9]{28})'/g)].map(m => m[1]));   // results of automatic tests
const HOST = process.env.FIRESTORE || 'https://firestore.googleapis.com', DOCS = `${HOST}/v1/projects/${process.env.PROJECT || cfg.projectId}/databases/(default)/documents`;
const ask = async (path, body) => {
  const r = await fetch(`${DOCS}${path}${path.includes('?') ? '&' : '?'}key=${cfg.apiKey}`, { method: body ? 'POST' : 'GET', headers: { Referer: 'https://djbebs.github.io/', 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Object.assign(Error('Firestore ' + r.status), { status: r.status });
  return r.json();
};
const plain = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.integerValue !== undefined ? +v.integerValue : v.timestampValue ? Date.parse(v.timestampValue) : Object.values(v)[0]]));
const order = (...f) => f.map(fieldPath => ({ field: { fieldPath }, direction: 'ASCENDING' }));
async function ranking(game, day) {
  const q = game === 'sudoku'
    ? ['', { from: [{ collectionId: 'scores' }], where: { fieldFilter: { field: { fieldPath: 'board' }, op: 'EQUAL', value: { stringValue: 'daily-' + day } } }, orderBy: order('time', 'mistakes', 'ts'), limit: 40 }]
    : [`/games/${game}-daily-${day}`, { from: [{ collectionId: 'scores' }], orderBy: order('sort'), limit: 40 }];
  return (await ask(q[0] + ':runQuery', { structuredQuery: q[1] })).filter(r => r.document).map(r => plain(r.document.fields)).filter(x => !HIDDEN.has(x.uid))
    .map(x => ({ uid: x.uid, name: x.nickname, value: x.time ?? x.value, mistakes: x.mistakes, at: x.ts }));
}

export async function run({ key, state, send, now = new Date() }) {
  const [sign, open] = key.trim().split('.'), players = [];
  let page = '';
  do {
    const r = await ask('/push?pageSize=300' + (page && '&pageToken=' + encodeURIComponent(page)));
    for (const d of r.documents || []) {
      const x = plain(d.fields), uid = d.name.split('/').pop();
      try { const s = await openBox(x.box, open); if (s.u === uid && goodAddress(s)) players.push({ uid, ...s, id: x.box.slice(0, 24), since: s.w ?? 0 }); } catch { /* not sealed for us */ }
    }
    page = r.nextPageToken;
  } while (page && players.length < 2000);
  const gone = new Set(state.gone || []), met = new Set(state.met || []), boards = {}, log = { players: players.length, sent: 0, gone: 0, failed: 0 };
  const post = async (p, msg) => {
    const code = await send(p, msg, sign).catch(() => 0);
    if (code === 404 || code === 410) { gone.add(p.id); log.gone++; } else if (code >= 200 && code < 300) log.sent++; else log.failed++;
    return code >= 200 && code < 300 || gone.has(p.id);
  };
  const live = players.filter(p => !gone.has(p.id));
  for (const p of live) if (p.w && !met.has(p.uid + '|' + p.w)) { const [title, body] = HELLO(p.l); if (await post(p, { title, body, url: 'sudoku.html', tag: 'hello' })) met.add(p.uid + '|' + p.w); }
  const days = [0, 1].map(i => new Date(now - i * 86400000).toISOString().slice(0, 10));
  if (live.length) for (const day of days) for (const game of Object.keys(GAMES)) {
    const board = game + ' ' + day, before = (state.boards || {})[board] || {}, after = boards[board] = {};
    let list;
    try { list = await ranking(game, day); } catch (e) { boards[board] = before; log.failed++; continue; }
    for (const p of live) {
      const o = overtaken(list, p.uid, before[p.uid], Math.max(p.since, now - 12 * 3600000), p.n);
      if (!o) continue;
      after[p.uid] = o.news.length ? o.known : o.ahead;
      if (!o.news.length || gone.has(p.id) || asleep(p.z, now)) continue;
      const w = words(game, day === days[0], o.news[0], o.news.length - 1, o.mine, p.l);
      if (await post(p, { ...w, url: GAMES[game].page, tag: board })) after[p.uid] = o.ahead;
    }
  }
  const ids = new Set(players.flatMap(p => [p.id, p.uid + '|' + p.w]));
  return { state: { boards, gone: [...gone].filter(x => ids.has(x)), met: [...met].filter(x => ids.has(x)) }, log };
}

async function webPush(p, msg, sign) {
  const r = await fetch(p.e, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000), body: await encrypt(JSON.stringify(msg), p.p, p.a),
    headers: { Authorization: await passport(p.e, sign), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'normal' } });
  return r.status;
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const { PUSH_KEY, STATE = 'beaten-state.json' } = process.env;
  if (!PUSH_KEY) { console.log('The secret PUSH_KEY is not there yet: nothing to do.'); process.exit(0); }
  if (!await keyOk(PUSH_KEY)) { console.log('The secret PUSH_KEY is not the right one: paste the whole line of PUSH_KEY.txt again.'); process.exit(1); }
  console.log('Key: right.');
  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { /* first run */ }
  try {
    const r = await run({ key: PUSH_KEY, state, send: webPush });
    fs.writeFileSync(STATE, JSON.stringify(r.state));
    console.log(r.log);                       // counts only: this log is public
  } catch (e) {
    if (e.status === 403) console.log('The new Firestore rules are not published yet: nothing to do.'); else throw e;
  }
}
