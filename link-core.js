// link-core.js — joins the results of several devices of one player (no network, no page: see link.js; tests/link.test.mjs).
//
// Nothing is ever erased: a day keeps its star, a list of games gets the games of the other device, a record keeps the better value.
// Totals (games played, games won) are sums: each device sends only its own part, and remembers what it added for the others (`added`).

const DAY = '\\d{4}-\\d\\d-\\d\\d', LEVEL = '(?:easy|medium|hard|expert|luck|free)';
const low = (a, b) => Math.min(a, b), high = (a, b) => Math.max(a, b);
const KINDS = [
  // [names, kind, which of two values is the better one]
  [`sudoku-best-${LEVEL}|sudoku-daily-${DAY}-best|sudoku-late-${DAY}`, 'best', low],
  [`(?:mines|flux)-(?:best-${LEVEL}|daily-${DAY}-best|late-${DAY})|ms-best-(?:easy|medium)`, 'best', low],
  [`(?:g2048|piano|ttt2)-(?:best-${LEVEL}|daily-${DAY}-best|late-${DAY})|2048-best-v3|g2048-best-tile`, 'best', high],
  [`(?:sudoku|g2048|mines|flux|piano|ttt2)-daily-${DAY}-done|sudoku-daily-${DAY}-seen`, 'done'],
  [`(?:sudoku|g2048|mines|flux|piano|ttt2)-scores-(?:${LEVEL}|daily-${DAY})`, 'list'],
  ['piano-songs', 'map', high],
  ['sudoku-stats-v1|mines-stats|flux-stats', 'stats', low],
  ['g2048-stats|piano-stats|ttt2-stats', 'stats', high],
  ['ttt2-won', 'count'],
].map(([names, kind, pick]) => ({ re: new RegExp('^(?:' + names + ')$'), kind, pick }));
const rule = key => KINDS.find(k => k.re.test(key));

const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const SAFE = /^[\w-]{1,60}$/;
const parse = s => { try { return JSON.parse(s); } catch { return undefined; } };
const game = s => plain(s) && num(s.id) && (num(s.time) || num(s.value)) && typeof s.name === 'string';
const same = s => s.id + '|' + s.name + '|' + (s.time ?? s.value);
const SUMS = ['n', 'sum', 'won', 'time'];

// A game of another device: only the known fields
function clean(s) {
  const out = { id: s.id, name: s.name.replace(/[<>\u0000-\u001f]/g, '').slice(0, 14) };
  for (const f of ['time', 'hearts', 'value', 'extra']) if (num(s[f])) out[f] = s[f];
  if (typeof s.date === 'string') out.date = s.date.slice(0, 10);
  return out;
}
export const names = store => { const out = []; for (let i = 0; i < store.length; i++) if (rule(store.key(i))) out.push(store.key(i)); return out.sort(); };
export const raw = store => names(store).map(k => k + '=' + store.getItem(k)).join('\n');
export const starCount = data => Object.keys(data || {}).filter(k => k.endsWith('-done')).length;

// Before the first link: totals that the games still work out from the lists must be written down, or the games of the others would be counted again
export function prepare(store) {
  if (store.getItem('sudoku-stats-v1') === null) {
    const stats = {}, times = {};
    for (const k of names(store)) {
      const m = new RegExp(`^sudoku-(?:scores-(${LEVEL}|daily-${DAY})|best-(${LEVEL})|(daily-${DAY})-best)$`).exec(k);
      if (!m) continue;
      const b = times[m[1] || m[2] || m[3]] ||= { all: [], best: 0 };
      if (m[1]) { const l = parse(store.getItem(k)); if (Array.isArray(l)) b.all = l.filter(s => s && num(s.time)).map(s => s.time); } else b.best = +store.getItem(k) || 0;
    }
    for (const [where, { all, best }] of Object.entries(times)) {
      if (best && !all.includes(best)) all.push(best);
      const level = where.startsWith('daily') ? 'daily' : where;
      for (const t of all) { const x = stats[level] ||= { won: 0, time: 0, best: 0 }; x.won++; x.time += t; x.best = x.best ? low(x.best, t) : t; }
    }
    if (Object.keys(stats).length) store.setItem('sudoku-stats-v1', JSON.stringify(stats));
  }
  if (store.getItem('ttt2-won') === null) { const x = +(parse(store.getItem('ttt-scores')) || {}).x || 0; if (x) store.setItem('ttt2-won', String(x)); }
}

function ownStats(all, added = {}) {
  const out = {};
  for (const l of Object.keys(all).sort()) {
    if (!SAFE.test(l) || !plain(all[l])) continue;
    out[l] = {};
    for (const f of Object.keys(all[l]).sort()) if (num(all[l][f])) out[l][f] = SUMS.includes(f) ? Math.max(0, all[l][f] - ((added[l] || {})[f] || 0)) : all[l][f];
  }
  return out;
}
// What this device sends: its records and games (those received too: a third device may need them), and only its own part of the totals
export function pack(store, added = {}) {
  const out = {};
  for (const k of names(store)) {
    const { kind } = rule(k), text = store.getItem(k);
    if (kind === 'done') out[k] = 1;
    else if (kind === 'best') { if (+text > 0) out[k] = +text; }
    else if (kind === 'count') out[k] = Math.max(0, (+text || 0) - (added[k] || 0));
    else {
      const v = parse(text);
      if (kind === 'list') { if (Array.isArray(v)) out[k] = v.filter(game).map(clean).sort((a, b) => a.id - b.id || (same(a) < same(b) ? -1 : 1)); }
      else if (plain(v)) out[k] = kind === 'stats' ? ownStats(v, added[k]) : Object.fromEntries(Object.entries(v).filter(([n, x]) => SAFE.test(n) && num(x)).sort(([a], [b]) => a < b ? -1 : 1));
    }
  }
  return out;
}

// Adds the results of the other devices (their packs). Returns { added, writes }: the new memory of the totals, and [key, text] to write
export function merge(store, packs, added = {}) {
  const mine = pack(store, added), writes = [], sums = {};
  const keys = new Set(packs.flatMap(p => plain(p) ? Object.keys(p) : []).concat(Object.keys(added)));
  for (const k of [...keys].sort()) {
    const r = rule(k);
    if (!r) continue;
    const text = store.getItem(k), theirs = packs.map(p => plain(p) ? p[k] : undefined).filter(v => v !== undefined);
    const put = v => { if (v !== text) writes.push([k, v]); };
    if (r.kind === 'done') { if (theirs.includes(1) && !text) put('1'); }
    else if (r.kind === 'best') {
      const all = theirs.filter(v => num(v) && v > 0), now = +text || 0;
      const best = [...all, ...(now ? [now] : [])].reduce((a, b) => a ? r.pick(a, b) : b, 0);
      if (best && best !== now) put(String(best));
    } else if (r.kind === 'list') {
      const now = text === null ? [] : parse(text);
      if (!Array.isArray(now)) continue;                                  // unreadable here: left as it is
      const have = new Set(now.filter(game).map(s => same(clean(s)))), more = [];
      for (const l of theirs) if (Array.isArray(l)) for (const s of l) if (game(s)) { const c = clean(s); if (!have.has(same(c))) { have.add(same(c)); more.push({ ...c, via: 1 }); } }
      if (more.length) put(JSON.stringify([...now, ...more].sort((a, b) => ((a && a.id) || 0) - ((b && b.id) || 0))));
    } else if (r.kind === 'map') {
      const now = text === null ? {} : parse(text);
      if (!plain(now)) continue;
      const out = { ...now };
      let changed = false;
      for (const m of theirs) if (plain(m)) for (const [n, v] of Object.entries(m)) if (SAFE.test(n) && num(v) && !(num(out[n]) && r.pick(out[n], v) === out[n])) { out[n] = v; changed = true; }
      if (changed) put(JSON.stringify(out));
    } else if (r.kind === 'count') {
      const plus = theirs.filter(num).reduce((a, b) => a + b, 0);
      sums[k] = plus;
      const total = (mine[k] || 0) + plus;
      if (total !== (+text || 0)) put(String(total));
    } else {
      const now = text === null ? {} : parse(text);
      if (!plain(now)) { if (added[k]) sums[k] = added[k]; continue; }
      const out = {}, plus = sums[k] = {}, own = mine[k] || {}, others = theirs.filter(plain).map(s => ownStats(s));
      for (const l of new Set([...Object.keys(now), ...others.flatMap(o => Object.keys(o))])) {
        out[l] = { ...(now[l] || {}), ...(own[l] || {}) };
        for (const o of others) for (const [f, v] of Object.entries(o[l] || {})) {
          if (SUMS.includes(f)) { out[l][f] = (out[l][f] || 0) + v; (plus[l] ||= {})[f] = (plus[l][f] || 0) + v; }
          else if (f === 'best' && v > 0) out[l][f] = num(out[l][f]) && out[l][f] > 0 ? r.pick(out[l][f], v) : v;
        }
      }
      const order = o => JSON.stringify(Object.keys(o).sort().map(l => [l, Object.entries(o[l]).sort()]));
      if (order(out) !== order(now)) put(JSON.stringify(out));
    }
  }
  return { added: sums, writes };
}

// The totals of a store, in the shape of `added`: all of them counted as coming from elsewhere (move.js)
export function totals(store) {
  const all = pack(store), out = {};
  for (const [k, v] of Object.entries(all)) {
    const { kind } = rule(k);
    if (kind === 'count') out[k] = v;
    else if (kind === 'stats') out[k] = Object.fromEntries(Object.entries(v).map(([l, x]) => [l, Object.fromEntries(Object.entries(x).filter(([f]) => SUMS.includes(f)))]));
  }
  return out;
}

// ── codes ──
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';               // no I, L, O, 0, 1
const random = n => { const out = []; while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(2 * n))) if (b < 248 && out.length < n) out.push(LETTERS[b % 31]); return out.join(''); };
export const newCode = () => random(6);
export const newGroup = () => random(32);
export const newDevice = () => random(8);
export const readCode = s => { const c = String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 && [...c].every(x => LETTERS.includes(x)) ? c : null; };
