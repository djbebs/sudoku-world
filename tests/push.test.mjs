// Notifications "someone beat you": the encryption (RFC 8291 example), who is overtaken, and the whole trip against the Firestore emulator.
import test from 'node:test';
import assert from 'node:assert/strict';
const { encrypt, overtaken, asleep, words, goodAddress, b64 } = await import('../scripts/beaten.mjs');

test('Web Push encryption gives the example of RFC 8291', async () => {
  const out = await encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', {
    pub: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', salt: 'DGv6ra1nlYgDCS1FRnbzlw' });
  assert.equal(b64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
const e = (uid, name, value, at) => ({ uid, name, value, mistakes: 0, at });
test('overtaken: only new players ahead, never the same person', () => {
  const me = e('me', 'Bertrand', 684, 1000);
  assert.deepEqual(overtaken([e('p', 'Pascal', 414, 500), me], 'me', undefined, 0).news, []);                 // ahead from the start
  assert.equal(overtaken([e('l', 'Lili', 280, 2000), me], 'me', undefined, 0).news[0].name, 'Lili');
  assert.deepEqual(overtaken([e('l', 'Lili', 280, 2000), me], 'me', ['l'], 0).news, []);                      // already told
  assert.deepEqual(overtaken([e('x', 'bertrand', 200, 2000), me], 'me', undefined, 0).news, []);              // his other device
  assert.deepEqual(overtaken([me, e('l', 'Lili', 900, 2000)], 'me', undefined, 0).news, []);                  // behind
  assert.equal(overtaken([e('l', 'Lili', 280, 2000)], 'me', undefined, 0), null);                             // not played
});
test('quiet at night, words in three languages, real push services only', () => {
  assert.equal(asleep('Europe/Zurich', new Date('2026-12-25T21:30:00Z')), true);
  assert.equal(asleep('Europe/Zurich', new Date('2026-12-25T08:00:00Z')), false);
  assert.deepEqual(words('sudoku', true, e('l', 'Lili', 280), 1, e('m', 'B', 414), 'en'), { title: 'Lili (+1) beat you at Sudoku!', body: 'Today’s challenge: 4:40 against your 6:54.' });
  assert.match(words('piano', false, e('l', 'Lili', 9897), 0, e('m', 'B', 7993), 'fr').body, /d’hier.*9\s897 contre 7\s993/);
  const k = { p: b64(new Uint8Array(65)), a: b64(new Uint8Array(16)) };
  assert.ok(goodAddress({ e: 'https://fcm.googleapis.com/fcm/send/x', ...k }) && goodAddress({ e: 'https://web.push.apple.com/x', ...k }));
  assert.ok(!goodAddress({ e: 'https://fcm.googleapis.com.evil.com/x', ...k }) && !goodAddress({ e: 'http://127.0.0.1/', ...k }));
});

test('the result was made on another device or browser, under the same nickname: the player is told all the same', () => {
  const list = [{ uid: 'pascal', name: 'Pascal', value: 312, at: 200 }, { uid: 'browser2', name: 'Bertrand', value: 330, at: 100 }, { uid: 'j', name: 'Juliette', value: 390, at: 50 }];
  assert.equal(overtaken(list, 'phone', undefined, 0), null);
  const o = overtaken(list, 'phone', undefined, 0, 'bertrand');
  assert.deepEqual(o.news.map(e => e.name), ['Pascal']); assert.equal(o.mine.value, 330);
  assert.deepEqual(overtaken(list, 'phone', o.ahead, 0, 'Bertrand').news, []);
});
