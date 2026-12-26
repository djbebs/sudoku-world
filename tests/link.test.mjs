// The joined results of two or three devices (link-core.js): nothing lost, nothing counted twice
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, merge, prepare, readCode, newCode, newGroup, starCount } from '../link-core.js';

class Store {
  constructor(o = {}) { this.m = new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])); }
  get length() { return this.m.size; } key(i) { return [...this.m.keys()][i]; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); }
  json(k) { return JSON.parse(this.getItem(k)); }
}
class Device {
  constructor(o) { this.s = new Store(o); this.added = {}; prepare(this.s); }
  sync(cloud, id) {
    const r = merge(this.s, Object.entries(cloud).filter(([k]) => k !== id).map(([, v]) => JSON.parse(v)), this.added);
    r.writes.forEach(([k, v]) => this.s.setItem(k, v)); this.added = r.added;
    cloud[id] = JSON.stringify(pack(this.s, this.added));
    return r.writes.length;
  }
}
const g = (id, name, time) => ({ id, name, time, hearts: 3, date: '2026-12-25' }), p = (id, name, value) => ({ id, name, value, extra: 64, date: '2026-12-25' });
const phone = () => new Device({ 'sudoku-daily-2026-12-24-done': '1', 'sudoku-daily-2026-12-24-best': '300', 'sudoku-best-easy': '200', 'sudoku-scores-easy': [g(1, 'Lili', 200), g(2, 'Lili', 260)],
  'g2048-best-tile': '512', '2048-best-v3': '9000', 'g2048-stats': { free: { n: 3, sum: 12000, best: 9000 } }, 'g2048-scores-free': [p(5, 'Lili', 9000)], 'ttt2-won': '7', 'piano-songs': { 'noel-easy': 9000, 'jingle-easy': 100 }, 'mines-best-hard': '90', 'sudoku-theme': 'day', 'sudoku-player-name': 'Lili' });
const tablet = () => new Device({ 'sudoku-daily-2026-12-25-done': '1', 'sudoku-daily-2026-12-24-done': '1', 'sudoku-daily-2026-12-24-best': '280', 'sudoku-best-easy': '220', 'sudoku-scores-easy': [g(3, 'Lili', 220)],
  'g2048-best-tile': '256', '2048-best-v3': '4000', 'g2048-stats': { free: { n: 1, sum: 4000, best: 4000 } }, 'ttt2-won': '2', 'piano-songs': { 'noel-easy': 4000, 'ode-hard': 5000 }, 'mines-best-hard': '120', 'sudoku-theme': 'night' });

test('two devices end up with the same results, the best of both, and stay still', () => {
  const a = phone(), b = tablet(), cloud = {};
  a.sync(cloud, 'a'); b.sync(cloud, 'b'); a.sync(cloud, 'a');
  for (const d of [a, b]) {
    assert.equal(d.s.getItem('sudoku-daily-2026-12-24-done'), '1'); assert.equal(d.s.getItem('sudoku-daily-2026-12-25-done'), '1');
    assert.equal(d.s.getItem('sudoku-daily-2026-12-24-best'), '280'); assert.equal(d.s.getItem('sudoku-best-easy'), '200');
    assert.equal(d.s.getItem('g2048-best-tile'), '512'); assert.equal(d.s.getItem('2048-best-v3'), '9000'); assert.equal(d.s.getItem('mines-best-hard'), '90');
    assert.deepEqual(d.s.json('g2048-stats'), { free: { n: 4, sum: 16000, best: 9000 } });
    assert.equal(d.s.getItem('ttt2-won'), '9');
    assert.deepEqual(d.s.json('piano-songs'), { 'noel-easy': 9000, 'jingle-easy': 100, 'ode-hard': 5000 });
    assert.deepEqual(d.s.json('sudoku-scores-easy').map(s => s.id), [1, 2, 3]);
    assert.equal(d.s.json('sudoku-stats-v1').easy.won, 3); assert.equal(d.s.json('sudoku-stats-v1').easy.time, 680);
    assert.equal(starCount(pack(d.s)), 2);
  }
  assert.equal(a.s.getItem('sudoku-theme'), 'day'); assert.equal(b.s.getItem('sudoku-theme'), 'night');       // settings stay
  b.sync(cloud, 'b');
  const before = JSON.stringify(cloud);
  for (let i = 0; i < 3; i++) { assert.equal(b.sync(cloud, 'b'), 0); assert.equal(a.sync(cloud, 'a'), 0); }
  assert.equal(JSON.stringify(cloud), before);
});
test('games played afterwards on either side are counted once; a third device gets everything', () => {
  const a = phone(), b = tablet(), cloud = {};
  a.sync(cloud, 'a'); b.sync(cloud, 'b'); a.sync(cloud, 'a');
  a.s.setItem('ttt2-won', 10); b.s.setItem('ttt2-won', 11);                                                    // +1 on the phone, +2 on the tablet
  b.s.setItem('g2048-stats', JSON.stringify({ free: { n: 5, sum: 17000, best: 9000 } }));
  a.sync(cloud, 'a'); b.sync(cloud, 'b'); a.sync(cloud, 'a');
  const c = new Device({ 'ttt2-won': '1' }); c.sync(cloud, 'c'); a.sync(cloud, 'a'); b.sync(cloud, 'b'); c.sync(cloud, 'c');
  for (const d of [a, b, c]) { assert.equal(d.s.getItem('ttt2-won'), '13'); assert.equal(d.s.json('g2048-stats').free.n, 5); assert.equal(d.s.json('sudoku-stats-v1').easy.won, 3); assert.equal(d.s.json('sudoku-scores-easy').length, 3); }
});
test('the games of the other device are marked, so that they are not posted a second time', () => {
  const a = phone(), b = tablet(), cloud = {};
  a.sync(cloud, 'a'); b.sync(cloud, 'b');
  assert.deepEqual(b.s.json('sudoku-scores-easy').map(s => s.via || 0), [1, 1, 0]);
  assert.ok(!cloud.b.includes('via'));
});
test('a damaged list here is not replaced, and strange data from elsewhere changes nothing', () => {
  const a = new Device({ 'sudoku-scores-easy': 'oops', 'sudoku-best-easy': '200', 'piano-songs': 'oops' });
  const bad = { 'sudoku-scores-easy': [g(1, 'x', 5)], 'piano-songs': { 'a-b': 5 }, 'sudoku-best-easy': -5, 'sudoku-lang': 'xx', 'sudoku-player-name': 'evil', 'sudoku-daily-2026-12-25-done': 'yes', 'ttt2-won': 'NaN', 'g2048-stats': { __proto__: null, free: { n: 'a' } }, 'g2048-scores-free': [{ id: 1, value: 4, name: '<b>x' }, null, 5] };
  const r = merge(a.s, [bad, null, 5, 'x'], {});
  r.writes.forEach(([k, v]) => a.s.setItem(k, v));
  assert.equal(a.s.getItem('sudoku-scores-easy'), 'oops'); assert.equal(a.s.getItem('piano-songs'), 'oops'); assert.equal(a.s.getItem('sudoku-best-easy'), '200');
  assert.equal(a.s.getItem('sudoku-lang'), null); assert.equal(a.s.getItem('sudoku-player-name'), null); assert.equal(a.s.getItem('sudoku-daily-2026-12-25-done'), null);
  assert.equal(a.s.json('g2048-scores-free')[0].name, 'bx');
});
test('codes', () => {
  for (let i = 0; i < 50; i++) { assert.match(newCode(), /^[A-HJKMNP-Z2-9]{6}$/); assert.match(newGroup(), /^[A-HJKMNP-Z2-9]{32}$/); }
  assert.equal(readCode(' abc-d23 '), 'ABCD23'); assert.equal(readCode('ABC'), null); assert.equal(readCode('ABCDE0'), null);
});
