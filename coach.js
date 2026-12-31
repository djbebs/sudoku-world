// coach.js — explains one move of a Sudoku in a few small steps (no page, no network: see slow.js; tests/coach.test.mjs).
//
// explain(grid, want): `grid` is 81 numbers (0 = empty) without any mistake, `want` the square the player filled next, if known.
// Returns the simplest move there was at that moment: { level: 'g' | 'o' | 'r', name, at, v, steps }, or null when it finds none.
//   g: a number has only one place, or a square only one number · o: some candidates must go first (corridor, pair, trio)
//   r: "let's try": a number is tried, it leads to something impossible, so it is the other one
// A step says what to light up; the words are in slow.js: { say, a: [numbers of the sentence], on, beam, src, no, mark, ghost, cand, arr, ask }.

const ROW = i => Math.floor(i / 9), COL = i => i % 9, BOX = i => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);
const range = n => Array.from({ length: n }, (_, i) => i), CELLS = range(81);
const UNITS = [['box', BOX], ['row', ROW], ['col', COL]].flatMap(([kind, of]) => range(9).map(n => ({ kind, cells: CELLS.filter(i => of(i) === n) })));
const OF = CELLS.map(i => UNITS.filter(u => u.cells.includes(i)));
const PEERS = CELLS.map(i => [...new Set(OF[i].flatMap(u => u.cells))].filter(x => x !== i));
const sees = (a, b) => a !== b && (ROW(a) === ROW(b) || COL(a) === COL(b) || BOX(a) === BOX(b));
const bit = v => 1 << (v - 1), digits = m => range(9).filter(k => m >> k & 1).map(k => k + 1), count = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const only = m => 32 - Math.clz32(m);

export function candidates(g) {
  const c = g.map(v => v ? 0 : 511);
  g.forEach((v, i) => { if (v) for (const p of PEERS[i]) c[p] &= ~bit(v); });
  return c;
}

// ── green ──
const RANK = { last: 0, box: 1, line: 2, cell: 3 };
function singles(g, c) {
  const out = [];
  for (const u of UNITS) {
    const empty = u.cells.filter(i => !g[i]);
    if (empty.length === 1 && count(c[empty[0]]) === 1) { out.push({ type: 'last', u, at: empty[0], v: only(c[empty[0]]) }); continue; }
    for (let v = 1; v <= 9; v++) {
      const at = empty.filter(i => c[i] & bit(v));
      if (at.length === 1) out.push({ type: u.kind === 'box' ? 'box' : 'line', u, at: at[0], v });
    }
  }
  for (const i of CELLS) if (c[i] && count(c[i]) === 1) out.push({ type: 'cell', at: i, v: only(c[i]) });
  return out;
}
const best = (list, want) => list.sort((a, b) => RANK[a.type] - RANK[b.type] || (b.at === want) - (a.at === want) || a.at - b.at)[0];

// Which numbers already on the grid keep v out of these squares, and the squares between them
function blockers(g, v, cells) {
  const src = [], beam = new Set();
  let left = [...cells];
  while (left.length) {
    const s = CELLS.filter(i => g[i] === v).sort((a, b) => left.filter(y => sees(b, y)).length - left.filter(y => sees(a, y)).length)[0];
    const hit = left.filter(y => s !== undefined && sees(s, y));
    if (!hit.length) return null;
    src.push(s);
    for (const y of hit) {
      const step = ROW(s) === ROW(y) ? Math.sign(y - s) : COL(s) === COL(y) ? 9 * Math.sign(y - s) : 0;
      if (step) for (let i = s + step; i !== y + step; i += step) beam.add(i); else UNITS[BOX(s)].cells.forEach(i => beam.add(i));
    }
    left = left.filter(y => !hit.includes(y));
  }
  return { src, beam: [...beam].filter(i => !src.includes(i)) };
}
function green(g, s) {
  const { at, v, u } = s, last = { a: [v], ask: 1 };
  if (s.type === 'last') return { name: 'last', steps: [{ say: 'last', on: u.cells, mark: [at] }, { say: 'left', on: u.cells, ...last }] };
  if (s.type === 'cell') {
    const src = range(9).map(k => k + 1).filter(d => d !== v).map(d => PEERS[at].find(i => g[i] === d));
    return { name: 'cell', steps: [{ say: 'what', mark: [at] }, { say: 'around', mark: [at], src }, { say: 'left', ...last }] };
  }
  const no = u.cells.filter(i => !g[i] && i !== at), b = blockers(g, v, no);
  return { name: 'place', steps: [{ say: 'where_' + u.kind, a: [v], on: u.cells }, { say: b.src.length > 1 ? 'block' : 'block1', a: [v], on: u.cells, no, ...b }, { say: 'place', on: u.cells, no, ...last }] };
}

// ── orange: what can be crossed out ──
function groups(list, n) { return n ? list.flatMap((x, i) => groups(list.slice(i + 1), n - 1).map(r => [x, ...r])) : [[]]; }
function crossings(g, c) {
  const out = [], add = (e, rem) => { rem = rem.filter(([i, m]) => c[i] & m).map(([i, m]) => [i, c[i] & m]); if (rem.length) out.push({ ...e, rem, key: [e.type, UNITS.indexOf(e.u), e.cells, e.ds].join('|') }); };
  for (const u of UNITS) for (let v = 1; v <= 9; v++) {
    const at = u.cells.filter(i => c[i] & bit(v));
    if (at.length < 2 || at.length > 3) continue;
    for (const w of UNITS) if (w !== u && (u.kind === 'box') !== (w.kind === 'box') && at.every(i => w.cells.includes(i))) add({ type: 'way', u, w, cells: at, ds: [v] }, w.cells.filter(i => !at.includes(i)).map(i => [i, bit(v)]));
  }
  for (const n of [2, 3]) for (const u of UNITS) {
    const free = u.cells.filter(i => c[i]);
    if (free.length > n) for (const cells of groups(free.filter(i => count(c[i]) <= n), n)) {
      const m = cells.reduce((a, i) => a | c[i], 0);
      if (count(m) === n) add({ type: 'only' + n, u, cells, ds: digits(m) }, free.filter(i => !cells.includes(i)).map(i => [i, m]));
    }
    const some = range(9).map(k => k + 1).filter(v => { const k = free.filter(i => c[i] & bit(v)).length; return k > 1 && k <= n; });
    for (const ds of groups(some, n)) {
      const m = ds.reduce((a, v) => a | bit(v), 0), cells = free.filter(i => c[i] & m);
      if (cells.length === n) add({ type: 'both' + n, u, cells, ds }, cells.map(i => [i, 511 & ~m]));
    }
  }
  return out;
}
const cross = (c, e) => { const d = [...c]; for (const [i, m] of e.rem) d[i] &= ~m; return d; };
function orange(g, c, want) {
  const first = crossings(g, c), found = [];
  for (const e of first) { const s = best(singles(g, cross(c, e)), want); if (s) found.push({ list: [e], s }); }
  if (!found.length) for (const e of first) {
    const d = cross(c, e);
    for (const f of crossings(g, d)) { const s = best(singles(g, cross(d, f)), want); if (s) found.push({ list: [e, f], s }); }
  }
  const cost = x => x.list.reduce((n, e) => n + ({ way: 1, only2: 2, both2: 3, only3: 5, both3: 6 })[e.type] + e.rem.length * .1, 0) + (x.s.at === want ? -.5 : 0) + RANK[x.s.type] * .1;
  return found.sort((a, b) => cost(a) - cost(b))[0] || null;
}
function crossSteps(c, list) {
  const steps = [];
  let now = c;
  for (const e of list) {
    const m = e.ds.reduce((a, v) => a | bit(v), 0), way = e.type === 'way', n = +e.type.slice(-1), cand = {};
    for (const i of e.cells) cand[i] = digits(e.type.startsWith('only') ? now[i] : now[i] & m);
    const gone = {};
    for (const [i, r] of e.rem) gone[i] = digits(now[i]).map(v => bit(v) & r ? -v : v);
    if (way) steps.push({ say: 'way_' + e.u.kind + '_' + e.w.kind, a: e.ds, on: e.u.cells, mark: e.cells, cand }, { say: 'wayout', a: e.ds, on: e.w.cells, mark: e.cells, cand: { ...cand, ...gone } });
    else if (e.type.startsWith('only')) steps.push({ say: 'only' + n, a: e.ds, on: e.u.cells, mark: e.cells, cand }, { say: 'onlyout', a: e.ds, on: e.u.cells, mark: e.cells, cand: { ...cand, ...gone } });
    else steps.push({ say: 'both' + n, a: e.ds, on: e.u.cells, mark: e.cells, cand }, { say: 'bothout', a: e.ds, on: e.u.cells, mark: e.cells, cand: gone });
    now = cross(now, e);
  }
  return steps;
}
function orangeSteps(g, c, { list, s }) {
  const steps = crossSteps(c, list), u = s.u, last = { a: [s.v], ask: 1 };
  if (s.type === 'cell' || s.type === 'last') steps.push({ say: 'left', ...last });
  else steps.push({ say: 'place', on: u.cells, no: u.cells.filter(i => !g[i] && i !== s.at), ...last });
  return { name: list.some(e => e.type.endsWith('3')) ? 'trio' : list.some(e => e.type.endsWith('2')) ? 'pair' : 'way', steps };
}

// ── red: try a number and follow what it forces, until something is impossible ──
function follow(g, c, at, v, most, unitsFirst) {
  const time = new Map([[at, 0]]), put = { [at]: v }, log = [{ at, v, why: [] }];
  let now = [...c];
  const place = (i, d) => { now[i] = 0; for (const p of PEERS[i]) now[p] &= ~bit(d); };
  place(at, v);
  // what keeps d out of the square y: the square itself holds another number, or a number d that sees it. The earliest one
  const reason = (y, d) => { let r; for (const [i, n] of time) if ((i === y || (put[i] === d && sees(i, y))) && (r === undefined || n < time.get(r))) r = i; return r; };
  const trace = why => { const need = new Set(), todo = [...why]; while (todo.length) { const i = todo.pop(); if (!need.has(i)) { need.add(i); todo.push(...log[time.get(i)].why); } } return [...need].sort((a, b) => time.get(a) - time.get(b)).map(i => log[time.get(i)]); };
  for (;;) {
    const bad = [];
    for (const i of CELLS) if (!g[i] && !time.has(i) && !now[i]) bad.push({ cell: i, why: [...new Set(digits(c[i]).map(d => reason(i, d)))] });
    for (const u of UNITS) for (let d = 1; d <= 9; d++) {
      if (u.cells.some(i => g[i] === d || put[i] === d) || u.cells.some(i => now[i] & bit(d))) continue;
      bad.push({ u, d, why: [...new Set(u.cells.filter(i => c[i] & bit(d)).map(i => reason(i, d)))] });
    }
    if (bad.length) return bad.map(b => ({ ...b, chain: trace(b.why) })).sort((a, b) => a.chain.length - b.chain.length)[0];
    if (log.length > most) return null;
    let next = null;
    if (!unitsFirst) for (const i of CELLS) if (now[i] && count(now[i]) === 1) { const d = only(now[i]); next = { at: i, v: d, why: [...new Set(digits(c[i]).filter(x => x !== d).map(x => reason(i, x)))] }; break; }
    if (!next) search: for (const u of UNITS) for (let d = 1; d <= 9; d++) {
      if (u.cells.some(i => g[i] === d || put[i] === d)) continue;
      const p = u.cells.filter(i => now[i] & bit(d));
      if (p.length === 1) { next = { at: p[0], v: d, u, why: [...new Set(u.cells.filter(i => i !== p[0] && c[i] & bit(d)).map(i => reason(i, d)))] }; break search; }
    }
    if (!next && unitsFirst) for (const i of CELLS) if (now[i] && count(now[i]) === 1) { const d = only(now[i]); next = { at: i, v: d, why: [...new Set(digits(c[i]).filter(x => x !== d).map(x => reason(i, x)))] }; break; }
    if (!next) return null;
    time.set(next.at, log.length); put[next.at] = next.v; log.push(next); place(next.at, next.v);
  }
}
function red(g, c, want, most = 40) {
  let found = null;
  const cost = x => x.bad.chain.length + (x.at === want ? -.5 : 0) + (x.two ? .2 : 0) + (x.bad.u ? 0 : .3);
  for (const i of CELLS) for (const v of digits(c[i])) {
    const ends = [];
    if (count(c[i]) === 2) ends.push({ at: i, v: digits(c[i]).find(d => d !== v) });
    for (const u of OF[i]) { const p = u.cells.filter(x => c[x] & bit(v)); if (p.length === 2) ends.push({ at: p.find(x => x !== i), v, two: u }); }
    if (!ends.length) continue;
    const bad = [follow(g, c, i, v, most, false), follow(g, c, i, v, most, true)].filter(Boolean).sort((a, b) => a.chain.length - b.chain.length)[0];
    if (bad) for (const e of ends) { const x = { ...e, i, tried: v, bad }; if (!found || cost(x) < cost(found)) found = x; }
  }
  return found;
}
function redSteps(g, c, x) {
  const { at, v, i, tried, bad, two } = x, steps = [], ghost = {}, arr = [];
  steps.push(two ? { say: 'two_' + two.kind, a: [v], on: two.cells, mark: [i, at], cand: { [i]: [v], [at]: [v] } } : { say: 'or', a: digits(c[i]), mark: [i], cand: { [i]: digits(c[i]) } });
  const long = bad.chain.length > 6;        // very long: the first three one by one, then the others together
  bad.chain.forEach((s, n) => {
    ghost[s.at] = s.v;
    if (long && n > 2) { if (n === bad.chain.length - 1) steps.push({ say: 'more', ghost: { ...ghost } }); return; }
    const step = { say: n ? n === 1 ? 'then' : 'and' : 'try', a: [s.v], ghost: { ...ghost }, arr: s.why.map(w => [w, s.at]) };
    if (s.u) step.on = s.u.cells;
    steps.push(step);
  });
  if (bad.u) { const no = bad.u.cells.filter(y => !g[y] && !ghost[y]); steps.push({ say: 'stuck_' + bad.u.kind, a: [bad.d], ghost: { ...ghost }, on: bad.u.cells, no }); }
  else steps.push({ say: 'stuck', ghost: { ...ghost }, no: [bad.cell], arr: bad.why.map(w => [w, bad.cell]) });
  steps.push({ say: two ? 'other' : 'so', a: [v], ask: 1 });
  return { name: 'try', steps };
}

export function explain(grid, want) {
  const g = [...grid], c = candidates(g);
  if (g.every(Boolean) || g.some((v, i) => !v && !c[i])) return null;
  const s = best(singles(g, c), want);
  if (s) return { level: 'g', at: s.at, v: s.v, ...green(g, s) };
  const o = orange(g, c, want);
  if (o) return { level: 'o', at: o.s.at, v: o.s.v, ...orangeSteps(g, c, o) };
  // A long trial gets shorter when something can be crossed out first
  let r = red(g, c, want), first = [], now = c;
  const size = x => x ? x.bad.chain.length : 99;
  for (let n = 0; n < 3 && size(r) > 3; n++) {
    let gain = null;
    for (const e of crossings(g, now)) { const x = red(g, cross(now, e), want); if (x && (!gain || size(x) < size(gain.x))) gain = { e, x }; }
    if (!gain || size(gain.x) + 2 >= size(r)) break;
    r = gain.x; first.push(gain.e); now = cross(now, gain.e);
  }
  if (!r) return null;
  return { level: 'r', at: r.at, v: r.v, name: 'try', steps: [...crossSteps(c, first), ...redSteps(g, now, r).steps] };
}

// Used as a worker too, so that the end of a game stays smooth: [[grid, want], …] → the explanations
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => self.postMessage(e.data.map(([g, want]) => explain(g, want)));
