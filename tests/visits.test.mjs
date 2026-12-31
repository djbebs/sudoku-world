// The emails "someone started playing" (cloudflare/visits.mjs), with a pretend Firestore
import test from 'node:test';
import assert from 'node:assert/strict';
import { visits } from '../cloudflare/visits.mjs';
import { overtaken } from '../scripts/messenger.mjs';

const T = Date.parse('2026-12-27T12:00:00Z'), MIN = 60000, names = { lili: 'Lili', bert: 'Bertrand' };
let live = [];
globalThis.fetch = async (url, o = {}) => {
  const body = JSON.parse(o.body || '{}');
  let out;
  if (/signUp/.test(url)) out = { idToken: 'i', refreshToken: 'r', expiresIn: '3600' };
  else if (/\/token/.test(url)) out = { id_token: 'i', refresh_token: 'r', expires_in: '3600' };
  else if (/PRESENCE/.test(url)) out = live.map(([u, z, at]) => ({ document: { name: `x/devices/${u}_PRESENCE`, fields: { z: { stringValue: z }, at: { timestampValue: new Date(at).toISOString() } } } }));
  else { const u = body.structuredQuery.where.fieldFilter.value.stringValue; out = names[u] && !/games\//.test(url) ? [{ document: { fields: { nickname: { stringValue: names[u] } } } }] : [{}]; }
  return new Response(JSON.stringify(out));
};
const go = async (state, now, mails, fail) => (await visits({ state, now, owners: ['bertrand'], site: 'S', mail: async s => { if (fail) throw Error('no'); mails.push(s); } })).state;

test('one email per visit, none for the owner, again after half an hour away', async () => {
  const m = [];
  live = [['lili', 'sudoku', T], ['bert', 'piano', T], ['who', '2048', T], ['gone', '', T]];
  let s = await go({}, T, m);
  assert.deepEqual(m, ['Lili started playing Sudoku', 'Someone started playing 2048']);
  live = [['lili', 'piano', T + 10 * MIN]]; s = await go(s, T + 10 * MIN, m); assert.equal(m.length, 2);
  live = [['lili', 'piano', T + 35 * MIN]]; s = await go(s, T + 35 * MIN, m); assert.equal(m.length, 2);         // 25 minutes later: the same visit
  live = [['lili', 'piano', T + 80 * MIN]]; s = await go(s, T + 80 * MIN, m); assert.equal(m[2], 'Lili started playing Piano');
});
test('a new player without any result has a name too', async () => {
  const m = [];
  live = [['new1', 'sudoku|Zoé', T], ['new2', '2048|Bertrand', T], ['new3', 'piano|', T]];
  await go({}, T, m);
  assert.deepEqual(m, ['Zoé started playing Sudoku', 'Someone started playing Piano']);
});
test('an email that fails is tried again; after twenty a day, one summary in the evening', async () => {
  const m = [];
  live = [['lili', 'sudoku', T]];
  let s = await go({}, T, m, true); s = await go(s, T + MIN, m); assert.equal(m.length, 1);
  for (let i = 0; i < 25; i++) { live = [['p' + i, 'sudoku', T + 2 * MIN]]; s = await go(s, T + 2 * MIN, m); }
  assert.equal(m.length, 20); assert.equal(s.rest.length, 6);
  live = []; s = await go(s, T + 8 * 3600000, m); s = await go(s, T + 8 * 3600000 + MIN, m);
  assert.equal(m.length, 21); assert.match(m[20], /^6 more visits today/);
});
test('the parcel of the move: everything into an empty browser, only the better into another', async () => {
  globalThis.location = new URL('https://play.wobble-lab.com/move.html'); globalThis.matchMedia = () => ({ matches: false }); globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null };
  const { unpack } = await import('../move.js');
  class Store { m = new Map(); get length() { return this.m.size; } key(i) { return [...this.m.keys()][i]; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
  const keys = { 'sudoku-best-easy': '200', 'ttt2-won': '7', 'sudoku-theme': 'day', 'sudoku-player-name': '<b>Lili', 'sudoku-push': 'secret', 'sudoku-daily-2026-12-24-done': '1', evil: '1' }, p = { v: 1, from: 'ABCDEFGH', keys };
  const a = new Store(); assert.deepEqual(unpack(p, a), { stars: 1, name: 'bLili' });
  assert.equal(a.getItem('ttt2-won'), '7'); assert.equal(a.getItem('sudoku-push'), null); assert.equal(a.getItem('evil'), null);
  unpack(p, a); assert.equal(a.getItem('ttt2-won'), '7');                                                             // twice, without a link: not counted again
  const b = new Store(); b.setItem('sudoku-best-easy', '150'); b.setItem('ttt2-won', '2'); b.setItem('sudoku-theme', 'night'); unpack(p, b);
  assert.deepEqual(['sudoku-best-easy', 'ttt2-won', 'sudoku-theme'].map(k => b.getItem(k)), ['150', '9', 'night']);
  assert.throws(() => unpack({ v: 2 }, b));
});
