// "Someone started playing": one email to the owner per player and per visit.
// The games say what is being played in Firestore (live.js). A new visit is a player not seen for half an hour.
import { firebaseConfig as cfg } from '../firebase-config.js';
import { ask, plain, settings, docs } from '../scripts/messenger.mjs';

const GROUP = 'PRESENCE'.repeat(4), AWAY = 30 * 60000, A_DAY = 20, EVENING = 20;
const NAMES = { sudoku: 'Sudoku', 2048: '2048', minesweeper: 'Minesweeper', 'spectrum-flux': 'Spectrum Flux', tictactoe: 'Tic-Tac-Toe', piano: 'Piano' };
// where a nickname can be found: the rankings of the game being played (Sudoku keeps all of them in one place)
const BOARDS = { 2048: ['g2048', 'free'], minesweeper: ['mines', 'easy', 'medium'], 'spectrum-flux': ['flux', 'easy', 'medium', 'hard'], tictactoe: ['ttt', 'easy', 'medium', 'hard'], piano: ['piano', 'easy', 'medium', 'hard', 'expert', 'luck'] };
const auth = { id: 'https://identitytoolkit.googleapis.com', token: 'https://securetoken.googleapis.com' };
export { auth };

// The signs are readable by players only: the program is a player too, always the same one
async function signIn(memo, now) {
  if (memo.id && memo.until > now + 60000) return memo;
  const post = async (url, body) => { const r = await fetch(url + '?key=' + cfg.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://djbebs.github.io/' }, body: JSON.stringify(body) }); if (!r.ok) throw Error('sign-in ' + r.status); return r.json(); };
  let r;
  if (memo.refresh) r = await post(auth.token + '/v1/token', { grant_type: 'refresh_token', refresh_token: memo.refresh }).catch(() => null);
  if (r) return { id: r.id_token, refresh: r.refresh_token, until: now + r.expires_in * 1000 };
  r = await post(auth.id + '/v1/accounts:signUp', { returnSecureToken: true });
  return { id: r.idToken, refresh: r.refreshToken, until: now + r.expiresIn * 1000 };
}
const where = (field, op, value) => ({ fieldFilter: { field: { fieldPath: field }, op, value } });
async function nickname(uid, game, now) {
  const by = where('uid', 'EQUAL', { stringValue: uid }), first = async (parent, from) => (await ask(parent + ':runQuery', { structuredQuery: { from: [{ collectionId: from }], where: by, limit: 1 } }).catch(() => [])).find(r => r.document);
  const [pre, ...levels] = BOARDS[game] || [], day = new Date(now).toISOString().slice(0, 10);
  const all = await Promise.all([first('', 'scores'), ...levels.concat(pre ? 'daily-' + day : []).map(l => first(`/games/${pre}-${l}`, 'scores'))]);
  const hit = all.find(Boolean);
  return hit ? String(plain(hit.document.fields).nickname || '').replace(/[\r\n<>]/g, '').slice(0, 14) : '';
}
const time = (at, zone) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zone }).format(at);
const hour = (at, zone) => +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: zone }).format(at);
const dayOf = (at, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(at);

// state: { memo, seen: { uid: last sign }, day, sent, rest: [lines], evening }. mail(subject, text) throws when it fails.
export async function visits({ state, mail, owners = [], zone = 'Europe/Zurich', site, now = Date.now() }) {
  const s = { seen: {}, rest: [], ...state }, own = new Set(owners.map(n => n.trim().toLowerCase()).filter(Boolean)), log = { playing: 0, started: 0, mailed: 0, failed: 0 };
  s.memo = await signIn(s.memo || {}, now);
  const found = await ask(`/sync/${GROUP}:runQuery`, { structuredQuery: { from: [{ collectionId: 'devices' }], where: where('at', 'GREATER_THAN', { timestampValue: new Date(now - 150000).toISOString() }), limit: 200 } }, { Authorization: 'Bearer ' + s.memo.id });
  const today = dayOf(now, zone);
  if (s.day !== today) { s.day = today; s.sent = 0; }
  const live = found.filter(r => r.document).map(r => ({ uid: r.document.name.split('/').pop().split('_')[0], ...plain(r.document.fields) })).map(p => { const [z, ...n] = String(p.z).split('|'); return { ...p, z, name: n.join('').replace(/[\r\n<>]/g, '').trim().slice(0, 14) }; }).filter(p => NAMES[p.z] && !settings.hidden.has(p.uid));
  log.playing = live.length;
  let looked = 0;
  for (const p of live) {
    const isNew = !(now - (s.seen[p.uid] || 0) < AWAY);
    if (!isNew) { s.seen[p.uid] = Math.max(s.seen[p.uid], p.at); continue; }
    if (++looked > 4) break;                                               // the others at the next minute: a run is short
    const name = p.name || await nickname(p.uid, p.z, now);            // a game opened before the nickname was sent: looked for in the rankings
    if (!own.has(name.toLowerCase())) {
      log.started++;
      const line = `${name || 'Someone'} started playing ${NAMES[p.z]}`;
      if (s.sent >= A_DAY) s.rest.push(`${time(p.at, zone)}  ${line}`);
      else try {
        await mail(line, `${line} at ${time(p.at, zone)}.\n\nPlaying right now: ${live.length}\n${site}\n${s.sent + 1 === A_DAY ? `\nThis is email number ${A_DAY} today. The next players will be in one summary this evening.\n` : ''}`);
        s.sent++; log.mailed++;
      } catch (e) { log.failed++; log.why = String(e.code || e.message).slice(0, 80); continue; }       // tried again in a minute
    }
    s.seen[p.uid] = p.at;
  }
  if (s.rest.length && (hour(now, zone) >= EVENING || s.rest.length > 300) && s.evening !== today) {
    try { await mail(`${s.rest.length} more visit${s.rest.length > 1 ? 's' : ''} today`, s.rest.join('\n') + `\n\n${site}\n`); s.rest = []; s.evening = today; log.mailed++; } catch { log.failed++; }
  }
  for (const u in s.seen) if (now - s.seen[u] > AWAY * 2) delete s.seen[u];
  return { state: s, log };
}
