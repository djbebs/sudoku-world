// Firestore Security Rules tests (run against the local Firestore emulator). Run: npm run test:rules
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, collection, query, where, orderBy, limit, serverTimestamp, Timestamp, increment } from 'firebase/firestore';

const rules = readFileSync(fileURLToPath(new URL('../firestore.rules', import.meta.url)), 'utf8');
let env;

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-sudoku', firestore: { rules, host: '127.0.0.1', port: 8080 } });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const utc = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
const hourAgo = () => Timestamp.fromMillis(Date.now() - 3600_000);
const dbOf = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const idOf = (board, uid) => board + '_' + uid;

const score = (uid, over = {}) => ({
  uid, board: 'easy', nickname: 'Alice', time: 120, mistakes: 1, clues: 37, ts: serverTimestamp(), ...over,
});
const put = (db, uid, over = {}) => {
  const d = score(uid, over);
  return setDoc(doc(db, 'scores', idOf(d.board, uid)), d);
};
// Seeds a score as if it had been written long ago (bypasses rules)
const seed = (uid, over = {}) => env.withSecurityRulesDisabled(async ctx => {
  const d = score(uid, { ts: hourAgo(), ...over });
  await setDoc(doc(ctx.firestore(), 'scores', idOf(d.board, uid)), d);
});

// ── reading ────────────────────────────────────────────────────────────────
test('anyone, even signed out, can read a leaderboard query', async () => {
  await seed('alice');
  await assertSucceeds(getDocs(query(collection(anon(), 'scores'), where('board', '==', 'easy'), orderBy('time'), limit(20))));
  await assertSucceeds(getDoc(doc(anon(), 'scores', 'easy_alice')));
});

test('unknown collections are closed', async () => {
  await assertFails(getDoc(doc(dbOf('alice'), 'secrets', 'x')));
  await assertFails(setDoc(doc(dbOf('alice'), 'secrets', 'x'), { a: 1 }));
});

// ── creating a score ───────────────────────────────────────────────────────
test('signed-out users cannot write', async () => {
  await assertFails(put(anon(), 'alice'));
});

test('a valid result is accepted on every leaderboard', async () => {
  const db = dbOf('alice');
  await assertSucceeds(put(db, 'alice', { board: 'easy', clues: 37 }));
  await assertSucceeds(put(db, 'alice', { board: 'medium', clues: 29, time: 200 }));
  await assertSucceeds(put(db, 'alice', { board: 'hard', clues: 24, time: 400 }));
  await assertSucceeds(put(db, 'alice', { board: 'daily-' + utc(0), clues: 29, time: 300 }));
  await assertSucceeds(put(db, 'alice', { board: 'daily-' + utc(-1), clues: 29, time: 300 }));   // finished just after UTC midnight
});

test('a player cannot write for someone else, or into someone else\'s document', async () => {
  await assertFails(put(dbOf('mallory'), 'alice'));                                        // uid field is alice, auth is mallory
  await assertFails(setDoc(doc(dbOf('mallory'), 'scores', 'easy_alice'), score('mallory')));   // id belongs to alice
});

test('document id must be <board>_<uid> (this is what prevents duplicates)', async () => {
  const db = dbOf('alice');
  await assertFails(setDoc(doc(db, 'scores', 'random-id'), score('alice')));
  await assertFails(setDoc(doc(db, 'scores', 'medium_alice'), score('alice', { board: 'easy' })));
});

test('shape: extra or missing fields are rejected', async () => {
  const db = dbOf('alice');
  await assertFails(setDoc(doc(db, 'scores', 'easy_alice'), { ...score('alice'), admin: true }));
  const { clues, ...noClues } = score('alice');
  await assertFails(setDoc(doc(db, 'scores', 'easy_alice'), noClues));
});

test('the timestamp must be the server\'s, not the device clock', async () => {
  const db = dbOf('alice');
  await assertFails(put(db, 'alice', { ts: Timestamp.fromMillis(Date.now() - 1000) }));
  await assertFails(put(db, 'alice', { ts: Date.now() }));
});

test('nicknames: 1-14 characters, trimmed, no control characters or < >', async () => {
  const db = dbOf('alice');
  await assertSucceeds(put(db, 'alice', { board: 'easy', nickname: 'A' }));
  await env.clearFirestore();
  await assertSucceeds(put(db, 'alice', { nickname: 'Élodie-Zoë 99' }));
  await env.clearFirestore();
  await assertSucceeds(put(db, 'alice', { nickname: '😀'.repeat(14) }));                      // emoji count as characters
  for (const bad of ['', ' ', ' Bob', 'Bob ', 'x'.repeat(15), '😀'.repeat(15), '<b>', 'a\tb', 'a\u0000b', 42, null]) {
    await assertFails(put(db, 'alice', { nickname: bad }));
  }
});

test('bounds: time, mistakes, clues', async () => {
  const db = dbOf('alice');
  const bad = [
    { time: 29 }, { time: 21601 }, { time: 60.5 }, { time: '60' }, { time: -5 },     // easy floor is 30 s
    { mistakes: 3 }, { mistakes: -1 }, { mistakes: 0.5 },                               // 3 mistakes = game over
    { clues: 36 }, { clues: 42 }, { clues: '37' },                                      // easy has 37-41 clues
    { board: 'medium', time: 44, clues: 29 }, { board: 'hard', time: 59, clues: 24 },   // per-difficulty floors
    { board: 'hard', clues: 31 },
  ];
  for (const over of bad) await assertFails(put(db, 'alice', over));
  await assertSucceeds(put(db, 'alice', { time: 30, mistakes: 0 }));                  // exactly at the floor is fine
});

test('boards: only the 3 difficulties and today\'s/yesterday\'s UTC Daily', async () => {
  const db = dbOf('alice');
  for (const board of ['insane', 'daily', 'daily-' + utc(1), 'daily-' + utc(-2), 'daily-2020-01-01', 'daily-2026-1-1', '', 7]) {
    await assertFails(put(db, 'alice', { board, clues: 29, time: 300 }));
  }
});

// ── updating: personal best only ───────────────────────────────────────────
test('a second create of the same board is only allowed as a real improvement', async () => {
  await seed('alice', { time: 120, mistakes: 1 });
  const db = dbOf('alice');
  await assertFails(put(db, 'alice', { time: 130 }));                  // worse
  await assertFails(put(db, 'alice', { time: 120, mistakes: 1 }));     // identical
  await assertFails(put(db, 'alice', { time: 120, mistakes: 2 }));     // same time, more mistakes
  await assertSucceeds(put(db, 'alice', { time: 119 }));               // faster
});

test('same time with fewer mistakes counts as an improvement', async () => {
  await seed('alice', { time: 120, mistakes: 2 });
  await assertSucceeds(put(dbOf('alice'), 'alice', { time: 120, mistakes: 1 }));
});

test('rate limit: no update within 10 s of the previous one', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'scores', 'easy_alice'), score('alice', { ts: Timestamp.fromMillis(Date.now() - 2000) }));
  });
  await assertFails(put(dbOf('alice'), 'alice', { time: 100 }));       // better, but only 2 s after the last write
});

test('uid and board cannot be changed by an update', async () => {
  await seed('alice');
  const db = dbOf('alice');
  await assertFails(updateDoc(doc(db, 'scores', 'easy_alice'), { uid: 'mallory', time: 100, ts: serverTimestamp() }));
  await assertFails(updateDoc(doc(db, 'scores', 'easy_alice'), { board: 'hard', clues: 24, time: 100, ts: serverTimestamp() }));
});

test('nobody else can update or delete a player\'s score', async () => {
  await seed('alice');
  const mallory = dbOf('mallory');
  await assertFails(updateDoc(doc(mallory, 'scores', 'easy_alice'), { time: 30, ts: serverTimestamp() }));
  await assertFails(updateDoc(doc(mallory, 'scores', 'easy_alice'), { nickname: 'Hacked' }));
  await assertFails(deleteDoc(doc(mallory, 'scores', 'easy_alice')));
  await assertFails(deleteDoc(doc(dbOf('alice'), 'scores', 'easy_alice')));      // not even the owner
});

test('an old Daily board cannot be improved retroactively', async () => {
  const board = 'daily-' + utc(-3);
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'scores', idOf(board, 'alice')), score('alice', { board, clues: 29, time: 300, ts: hourAgo() }));
  });
  await assertFails(put(dbOf('alice'), 'alice', { board, clues: 29, time: 100 }));
});

// ── renaming ───────────────────────────────────────────────────────────────
test('the owner can rename an entry (nickname only), but nothing else rides along', async () => {
  await seed('alice', { time: 120 });
  const db = dbOf('alice');
  await assertSucceeds(updateDoc(doc(db, 'scores', 'easy_alice'), { nickname: 'Alicia' }));
  await assertFails(updateDoc(doc(db, 'scores', 'easy_alice'), { nickname: 'Alicia', time: 31 }));       // sneaking a time in
  await assertFails(updateDoc(doc(db, 'scores', 'easy_alice'), { nickname: '<script>' }));
  await assertFails(updateDoc(doc(db, 'scores', 'easy_alice'), { nickname: 'x'.repeat(15) }));
});

// ── players ────────────────────────────────────────────────────────────────
test('players/{uid}: private to its owner', async () => {
  const db = dbOf('alice');
  await assertSucceeds(setDoc(doc(db, 'players', 'alice'), { nickname: 'Alice', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db, 'players', 'alice')));
  await assertFails(getDoc(doc(dbOf('mallory'), 'players', 'alice')));
  await assertFails(getDoc(doc(anon(), 'players', 'alice')));
  await assertFails(getDocs(collection(db, 'players')));
  await assertFails(setDoc(doc(dbOf('mallory'), 'players', 'alice'), { nickname: 'Evil', updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(db, 'players', 'alice')));
});

test('players/{uid}: shape and rate limit', async () => {
  const db = dbOf('alice');
  await assertFails(setDoc(doc(db, 'players', 'alice'), { nickname: 'Alice', updatedAt: serverTimestamp(), role: 'admin' }));
  await assertFails(setDoc(doc(db, 'players', 'alice'), { nickname: '', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(db, 'players', 'alice'), { nickname: 'Alice', updatedAt: Timestamp.now() }));      // client clock
  await assertSucceeds(setDoc(doc(db, 'players', 'alice'), { nickname: 'Alice', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(db, 'players', 'alice'), { nickname: 'Alice2', updatedAt: serverTimestamp() }));   // < 3 s later
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'players', 'alice'), { nickname: 'Alice', updatedAt: hourAgo() });
  });
  await assertSucceeds(setDoc(doc(db, 'players', 'alice'), { nickname: 'Alice2', updatedAt: serverTimestamp() }));
});

// ── weekly boards ───────────────────────────────────────────────────────────
const monday = (offsetWeeks = 0) => { const d = new Date(); return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7 + 7 * offsetWeeks) * 86400000).toISOString().slice(0, 10); };
test('weekly boards: this week only, with the limits of their difficulty', async () => {
  const db = dbOf('alice');
  await assertSucceeds(put(db, 'alice', { board: 'easy-w' + monday(), clues: 37 }));
  await assertSucceeds(put(db, 'alice', { board: 'medium-w' + monday(), clues: 29, time: 200 }));
  await assertSucceeds(put(db, 'alice', { board: 'hard-w' + monday(), clues: 24, time: 400 }));
  await assertFails(put(db, 'alice', { board: 'medium-w' + monday(2), clues: 29, time: 200 }));
  await assertFails(put(db, 'alice', { board: 'medium-w' + monday(-1), clues: 29, time: 200 }));
  await assertFails(put(db, 'bob', { board: 'medium-w' + monday(), clues: 29, time: 200 }));
  await assertFails(put(dbOf('bob'), 'bob', { board: 'hard-w' + monday(), clues: 24, time: 59 }));
  await assertFails(put(dbOf('bob'), 'bob', { board: 'hard-w' + monday(), clues: 37, time: 400 }));
  await assertFails(put(dbOf('bob'), 'bob', { board: 'daily-w' + monday(), clues: 29, time: 400 }));
  await assertFails(put(dbOf('bob'), 'bob', { board: 'medium-w' + monday() + '-w1', clues: 29, time: 400 }) );
  await seed('carol', { board: 'medium-w' + monday(), clues: 29, time: 300 });
  await assertSucceeds(put(dbOf('carol'), 'carol', { board: 'medium-w' + monday(), clues: 29, time: 250 }));
  await assertFails(deleteDoc(doc(dbOf('carol'), 'scores', 'medium-w' + monday() + '_carol')));
});

// ── visitor totals ──────────────────────────────────────────────────────────
test('visitor totals only go up by one, today, and cannot be read or deleted', async () => {
  const visit = day => doc(anon(), 'visits', day);
  const up = (day, ...fields) => setDoc(visit(day), Object.fromEntries(fields.map(f => [f, increment(1)])), { merge: true });
  await assertSucceeds(up(utc(), 'visitors'));
  await assertSucceeds(up(utc(), 'visitors', 'returning'));
  await assertSucceeds(up(utc(), 'players'));
  await assertFails(up(utc(-1), 'visitors'));
  await assertFails(up(utc(), 'admin'));
  await assertFails(setDoc(visit(utc()), { visitors: 500 }, { merge: true }));
  await assertFails(setDoc(visit(utc()), { visitors: 0 }, { merge: true }));
  await assertFails(setDoc(visit(utc()), { players: 1 }));
  await assertFails(getDoc(visit(utc())));
  await assertFails(deleteDoc(visit(utc())));
  await env.withSecurityRulesDisabled(async ctx => {
    const d = (await getDoc(doc(ctx.firestore(), 'visits', utc()))).data();
    if (d.visitors !== 2 || d.returning !== 1 || d.players !== 1) throw new Error(JSON.stringify(d));
  });
});

// ── the other games ─────────────────────────────────────────────────────────
test('rankings of the other games: own results, plausible, only better ones', async () => {
  const play = (uid, board, value, over = {}, id = uid + '_alice') => setDoc(doc(dbOf(uid), 'games', board, 'scores', id), {
    uid, board, nickname: 'Alice', value, sort: /^(g2048|ttt|piano)/.test(board) ? -value : value, extra: board.startsWith('g2048') ? 128 : 0, ts: serverTimestamp(), ...over });
  await assertSucceeds(play('a', 'g2048-daily-' + utc(), 1204));
  await assertSucceeds(play('a', 'g2048-daily-' + utc(-1), 1204));
  await assertSucceeds(play('a', 'g2048-free', 1204));
  await assertSucceeds(play('a', 'mines-hard', 90));
  await assertSucceeds(play('a', 'flux-daily-' + utc(), 90));
  await assertSucceeds(play('a', 'ttt-easy', 9));
  await assertSucceeds(play('a', 'piano-hard', 8917));
  await assertSucceeds(play('a', 'piano-expert', 8917));
  await assertSucceeds(play('a', 'piano-luck', 8917));
  await assertFails(play('a', 'mines-expert', 90));
  await assertSucceeds(play('a', 'x1-expert', 250000));
  await assertSucceeds(play('a', 'x12-daily-' + utc(), 60, { sort: -60 }));
  await assertFails(play('a', 'x1-free', 60, { sort: 5 }));
  await assertFails(play('a', 'x123-free', 60));
  await assertSucceeds(play('a', 'piano-daily-' + utc(), 10000));
  await assertFails(play('b', 'piano-easy', 10001));
  await assertSucceeds(play('a', 'ttt-easy', 9, { nickname: 'Lili (*＞∇＜)ﾉ' }, 'a_lili%20(*'));
  await assertFails(play('b', 'g2048-daily-' + utc(-2), 1204));
  await assertFails(play('b', 'ttt-daily-' + utc(), 4));
  await assertFails(play('b', 'chess-free', 4));
  await assertFails(play('b', 'g2048-free', 1203));
  await assertFails(play('b', 'g2048-free', 1204, { sort: -9999 }));
  await assertFails(play('b', 'mines-easy', 0));
  await assertFails(play('b', 'mines-easy', 20, { uid: 'a' }));
  await assertFails(play('b', 'mines-easy', 20, {}, 'a_alice'));
  await assertFails(play('b', 'mines-easy', 20, { nickname: '<b>' }));
  await assertFails(play('a', 'g2048-free', 1300));            // too soon
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), 'games/mines-easy/scores/c_alice'), { uid: 'c', board: 'mines-easy', nickname: 'Alice', value: 50, sort: 50, extra: 0, ts: hourAgo() }));
  await assertFails(play('c', 'mines-easy', 60));
  await assertFails(play('d', 'mines-easy', 40, {}, 'c_alice'));
  await assertSucceeds(play('c', 'mines-easy', 40));
  await assertSucceeds(getDocs(query(collection(anon(), 'games', 'mines-easy', 'scores'), orderBy('sort'), limit(40))));
  await assertFails(deleteDoc(doc(dbOf('c'), 'games', 'mines-easy', 'scores', 'c_alice')));
});

test('push: only the player keeps, changes or removes the encrypted address', async () => {
  const good = { box: 'A'.repeat(400), at: serverTimestamp() }, at = (db, id = 'bob') => doc(db, 'push', id);
  await assertSucceeds(setDoc(at(dbOf('bob')), good));
  await assertSucceeds(getDoc(at(anon())));
  await assertFails(setDoc(at(dbOf('eve')), good));
  await assertFails(deleteDoc(at(dbOf('eve'))));
  await assertFails(setDoc(at(dbOf('eve'), 'eve'), { ...good, box: 'https://example.com/' + 'a'.repeat(200) }));
  await assertFails(setDoc(at(dbOf('eve'), 'eve'), { ...good, more: 1 }));
  await assertFails(setDoc(at(dbOf('eve'), 'eve'), { ...good, box: 'A'.repeat(3000) }));
  await assertSucceeds(deleteDoc(at(dbOf('bob'))));
});

test('linked devices: a code works ten minutes, a group is a secret, each device writes only its own results', async () => {
  const G = 'ABCDEFGH23456789ABCDEFGH23456789', pair = (db, code = 'ABC234') => doc(db, 'pair', code), dev = (db, id, g = G) => doc(db, 'sync', g, 'devices', id);
  const alice = 'alice0000001', bob = 'bob000000001', p = { uid: alice, g: G, at: serverTimestamp() }, d = { z: 'abc', at: serverTimestamp() };
  await assertSucceeds(getDoc(pair(anon())));                                                        // nothing there yet: the page asks whether the rules are open
  await assertSucceeds(setDoc(pair(dbOf(alice)), p));
  await assertSucceeds(getDoc(pair(dbOf(bob))));
  await assertFails(getDocs(collection(dbOf(bob), 'pair')));
  await assertFails(setDoc(pair(dbOf(bob)), { ...p, uid: bob }));                                    // still in use
  await assertFails(setDoc(pair(dbOf(bob), 'ABC235'), p));
  await assertFails(setDoc(pair(dbOf(bob), 'ABC23'), { ...p, uid: bob }));
  await assertFails(setDoc(pair(dbOf(bob), 'ABC236'), { ...p, uid: bob, g: 'short' }));
  await env.withSecurityRulesDisabled(ctx => setDoc(pair(ctx.firestore(), 'XYZ234'), { uid: alice, g: G, at: hourAgo() }));
  await assertFails(getDoc(pair(dbOf(bob), 'XYZ234')));                                              // too old
  await assertSucceeds(setDoc(pair(dbOf(bob), 'XYZ234'), { ...p, uid: bob }));
  await assertSucceeds(setDoc(dev(dbOf(alice), alice + '_ABCD2345'), d));
  await assertSucceeds(getDocs(query(collection(dbOf(bob), 'sync', G, 'devices'), limit(12))));
  await assertFails(getDocs(collection(anon(), 'sync', G, 'devices')));
  await assertFails(getDocs(collection(dbOf(bob), 'sync')));
  await assertFails(setDoc(dev(dbOf(bob), alice + '_ABCD2345'), d));
  await assertFails(setDoc(dev(dbOf(alice), alice + '_ABCD2345'), d));                               // too soon
  await assertFails(setDoc(dev(dbOf(bob), bob + '_ABCD2345'), { ...d, more: 1 }));
  await assertFails(setDoc(dev(dbOf(bob), bob + '_ABCD2345', 'abc'), d));
  await assertFails(deleteDoc(dev(dbOf(alice), alice + '_ABCD2345')));
});

test('flags: everyone sees them, each player sets or removes only their own', async () => {
  const at = (db, id = 'bob') => doc(db, 'flags', id), good = { c: 'CH', at: serverTimestamp() };
  await assertSucceeds(getDoc(at(anon())));
  await assertSucceeds(setDoc(at(dbOf('bob')), good));
  await assertSucceeds(getDoc(at(anon())));
  await assertFails(setDoc(at(dbOf('eve')), good));
  await assertFails(deleteDoc(at(dbOf('eve'))));
  await assertFails(setDoc(at(dbOf('eve'), 'eve'), { ...good, c: 'Suisse' }));
  await assertFails(setDoc(at(dbOf('eve'), 'eve'), { ...good, more: 1 }));
  await assertSucceeds(deleteDoc(at(dbOf('bob'))));
});

test('playing now: every player sees the signs, each writes only their own (live.js)', async () => {
  const all = db => collection(db, 'sync', 'PRESENCE'.repeat(4), 'devices'), one = (db, u) => doc(all(db), u + '_PRESENCE'), s = { z: 'sudoku', at: serverTimestamp() };
  await assertSucceeds(setDoc(one(dbOf('alice0000001'), 'alice0000001'), s));
  await assertSucceeds(getDocs(query(all(dbOf('bob000000001')), where('at', '>', new Date(Date.now() - 150000)), limit(200))));
  await assertFails(setDoc(one(dbOf('bob000000001'), 'alice0000001'), s));
});
