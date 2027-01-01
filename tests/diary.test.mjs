// The report of the day (cloudflare/diary.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { note, due, report } from '../cloudflare/diary.mjs';

const T = Date.parse('2026-12-31T17:00:00Z'), MIN = 60000, A = 'aaaaaaaaa', B = 'bbbbbbbbb', C = 'ccccccccc', at = { day: '2026-12-31', zone: 'Europe/Zurich', site: 'https://play.wobble-lab.com/' };
const id = n => String(n).padStart(9, '0');

test('due at 23:59 in Zurich, winter and summer; a missed minute is caught up', () => {
  const z = 'Europe/Zurich';
  assert.equal(due(Date.parse('2026-12-31T22:58:59Z'), z), '2026-12-30');
  assert.equal(due(Date.parse('2026-12-31T22:59:00Z'), z), '2026-12-31');
  assert.equal(due(Date.parse('2026-12-31T23:03:00Z'), z), '2026-12-31');
  assert.equal(due(Date.parse('2027-07-01T21:59:30Z'), z), '2027-07-01');
  assert.equal(due(Date.parse('2027-07-01T21:58:30Z'), z), '2027-06-30');
});
test('the whole day of three players', () => {
  const p = {}, add = (x, now) => { p[x.d] = note(p[x.d], x, now) || p[x.d]; };
  add({ d: A, n: 'Lili', g: 'sudoku', s: 60, r: [{ id: id(1), l: 'medium', y: '', st: 'on', t: 60, m: 1, p: 20 }] }, T);
  add({ d: A, n: 'Lili', g: 'sudoku', s: 312, r: [{ id: id(1), l: 'medium', y: '', st: 'win', t: 372, m: 1, p: 100 }] }, T + 6 * MIN);
  add({ d: A, n: 'Lili', g: 'sudoku', s: 5, r: [{ id: id(1), l: 'medium', y: '', st: 'on', t: 60, m: 1, p: 20 }] }, T + 7 * MIN);         // an old note arrives late
  add({ d: B, n: 'lili', g: 'sudoku', s: 250, r: [{ id: id(2), l: '', y: 'd', st: 'lose', t: 250, m: 3, p: 62 }] }, T + 90 * MIN);         // her tablet
  add({ d: B, n: 'lili', g: 'tictactoe', s: 100, r: [{ id: id(3), l: 'easy', st: 'on', t: 0, w: 5, lo: 3, n: 1 }] }, T + 92 * MIN);
  add({ d: C, n: '', g: '2048', s: 45, r: [{ id: id(4), l: '', y: '', st: 'on', t: 45, v: 1240, x: 128 }] }, T);
  add({ d: C, n: '', g: 'minesweeper', s: 40, r: [{ id: id(5), l: 'hard', st: 'lose', t: 38 }] }, T + 3 * MIN);
  add({ d: C, n: '', g: 'piano', s: 60, r: [{ id: id(6), l: 'hard', st: 'end', t: 55, v: 90, x: 0, q: 'Für <Elise>' }] }, T + 5 * MIN);
  const r = report(p, at);
  assert.equal(r.subject, 'Bilan du 31 décembre : 2 joueurs, 14 min de jeu');
  assert.match(r.text, /Lili : 12 min\n2 visites|Lili : 12 min\nde 1/);
  assert.match(r.text, /Sudoku Moyen : réussi en 6 min 12 s, 1 erreur/);
  assert.match(r.text, /Sudoku, Défi du jour : échoué après 4 min 10 s \(3 erreurs, grille remplie à 62 %\)/);
  assert.match(r.text, /Morpion Facile : 5 gagnées, 3 perdues, 1 nulle/);
  assert.match(r.text, /Sans pseudo 1 : 2 min 25 s/);
  assert.match(r.text, /2048 : pas terminé \(score 1 240, plus grande tuile 128\)/);
  assert.match(r.text, /Démineur Expert : échoué après 38 s \(une mine\)/);
  assert.match(r.text, /Piano Difficile : « Für Elise » échoué : aucune étoile/);
  assert.match(r.text, /Parties : 6 réussies, 6 échouées, 1 terminée, 1 pas terminée/);
  assert.equal((r.html.match(/<div/g) || []).length, (r.html.match(/<\/div>/g) || []).length);
});
test('nobody played: an email all the same', () => { assert.equal(report({}, at).subject, 'Bilan du 31 décembre : personne n’a joué'); });
test('notes made up by a stranger do no harm', () => {
  for (const x of [null, 1, 'x', {}, { d: A }, { d: 'x'.repeat(99), g: 'sudoku' }, { d: A, g: '__proto__' }, { d: A, g: 'constructor' }]) assert.equal(note(null, x, T), null);
  let p = note(null, { d: A, n: '<img src=x>\n"&', g: 'sudoku', s: 1e12, r: 'x' }, T);
  assert.equal(p.g.sudoku, 3600);
  assert.ok(!/<img|\n"/.test(report({ [A]: p }, at).html));
  for (let i = 0; i < 90; i++) p = note(p, { d: A, g: 'sudoku', s: 1, r: [{ id: id(i), st: 'win', t: NaN, l: 'toString', q: {} }] }, T);
  assert.equal(Object.keys(p.r).length, 40); assert.equal(p.more, 50);
  assert.match(report({ [A]: p }, at).text, /et 50 autres parties/);
  assert.ok(JSON.stringify(p).length < 20000);
});
test('continued after three mistakes: one game, told apart; the owner is left out', () => {
  let p; const add = (r, m) => { p = note(p, { d: A, n: 'Lili', g: 'sudoku', s: 60, r: [{ id: id(1), l: 'easy', y: '', ...r }] }, T + m * MIN); };
  add({ st: 'lose', t: 60, m: 3, h: 0, p: 10 }, 1);
  add({ st: 'on', t: 90, m: 4, h: 1, p: 30 }, 2);
  assert.match(report({ [A]: p }, at).text, /pas terminé après 1 min 30 s \(continué après 3 erreurs, 4 erreurs, grille remplie à 30 %\)/);
  add({ st: 'win', t: 300, m: 5, h: 1, p: 100 }, 5);
  add({ st: 'on', t: 90, m: 4, h: 1, p: 30 }, 6); add({ st: 'lose', t: 60, m: 3, h: 0, p: 10 }, 6);      // late notes
  const r = report({ [A]: p, [B]: { ...p, n: 'Bertrand' } }, { ...at, owners: ['bertrand', ''] });
  assert.match(r.text, /fini après 5 min \(continué après 3 erreurs, 5 erreurs\)/);
  assert.match(r.text, /Parties : 1 finie après 3 erreurs\n/);
  assert.match(r.subject, /1 joueur,/); assert.ok(!r.text.includes('Bertrand'));
});
