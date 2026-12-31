// The explanations of slow moves (coach.js, slow.js), on real grids of the game: every step is checked here on its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explain, candidates } from '../coach.js';
import { slowest } from '../slow.js';

const s = readFileSync(new URL('../sudoku.html', import.meta.url), 'utf8');
const grab = n => { const i = s.indexOf('function ' + n); let d = 0; for (let k = s.indexOf('{', s.indexOf(')', i)); ; k++) { if (s[k] === '{') d++; if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } };
const { mulberry32, generatePuzzleSeeded } = new Function([s.match(/const TARGET_CLUES\s*=\s*\{[^}]*\}/)[0], ...['mulberry32', 'isValid', 'countSolutions', 'generateSolutionSeeded', 'generatePuzzleSeeded'].map(grab)].join(';\n') + ';return { mulberry32, generatePuzzleSeeded }')();
const r = i => i / 9 | 0, c = i => i % 9, b = i => (r(i) / 3 | 0) * 3 + (c(i) / 3 | 0), sees = (x, y) => x !== y && (r(x) === r(y) || c(x) === c(y) || b(x) === b(y));
const all = [...Array(81).keys()], units = [r, c, b].flatMap(f => [...Array(9).keys()].map(n => all.filter(i => f(i) === n)));

function check(g, x, sol) {
  assert.equal(sol[x.at], x.v, 'the right number'); assert.equal(g[x.at], 0);
  assert.ok(x.steps.length <= 12, x.steps.length + ' steps');
  assert.equal(x.steps.filter(q => q.ask).length, 1); assert.ok(x.steps.at(-1).ask);
  const out = new Set();
  const free = (y, d, more = {}) => !g[y] && !more[y] && !out.has(y + ':' + d) && !all.some(i => (g[i] || more[i]) === d && sees(i, y));   // may d still go to y?
  let before = {};
  for (const q of x.steps) {
    for (const i of q.src || []) assert.ok(g[i], 'a number already on the grid');
    if (q.say.startsWith('block')) for (const y of q.no) assert.ok(q.src.some(i => sees(i, y) && g[i] === q.a[0]), 'blocked');
    if (q.say === 'around') assert.equal(new Set(q.src.map(i => g[i])).size, 8);
    if (q.say.startsWith('only') && q.say !== 'onlyout') { for (const i of q.mark) for (let d = 1; d < 10; d++) if (free(i, d)) assert.ok(q.a.includes(d), 'only these numbers'); }
    if (q.say.startsWith('both') && q.say !== 'bothout') for (const d of q.a) for (const i of q.on) if (free(i, d)) assert.ok(q.mark.includes(i), 'only these squares');
    if (/^way_/.test(q.say)) for (const i of q.on) if (free(i, q.a[0])) assert.ok(q.mark.includes(i), 'only in the corridor');
    for (const [i, l] of Object.entries(q.cand || {})) for (const d of l) if (d < 0) { assert.notEqual(sol[i], -d, 'never crosses out the answer'); out.add(i + ':' + -d); }
    if (q.ghost && q.say !== 'try' && q.say !== 'more' && !q.say.startsWith('stuck')) {
      const i = Object.keys(q.ghost).map(Number).find(k => !(k in before)), d = q.ghost[i], why = Object.fromEntries(q.arr.map(([a]) => [a, q.ghost[a]]));
      const one = [1, 2, 3, 4, 5, 6, 7, 8, 9].every(o => o === d || !free(i, o, why)), place = q.on && q.on.every(y => y === i || !free(y, d, why));
      assert.ok(one || place, 'forced by what the arrows show');
    }
    if (q.say === 'try') { const i = +Object.keys(q.ghost)[0]; assert.notEqual(sol[i], q.ghost[i], 'the number tried is the wrong one'); }
    if (q.say === 'stuck') for (let d = 1; d < 10; d++) assert.ok(!free(q.no[0], d, q.ghost), 'no number fits');
    if (/^stuck_/.test(q.say)) { assert.ok(!q.on.some(y => (g[y] || q.ghost[y]) === q.a[0])); for (const y of q.on) assert.ok(!free(y, q.a[0], q.ghost), 'no place left'); }
    if (q.ghost) before = q.ghost;
    if (q.ask && q.say === 'place') for (const y of q.on) if (y !== x.at) assert.ok(!free(y, x.v), 'only one place');
    if (q.ask && q.say === 'left') for (let d = 1; d < 10; d++) if (d !== x.v) assert.ok(!free(x.at, d), 'only one number');
  }
}

const N = +process.env.GRIDS || 40;
for (const level of ['easy', 'medium', 'hard']) test(`${N} ${level} grids: every move is explained, every step is true`, () => {
  const seen = { g: 0, o: 0, r: 0 }; let none = 0;
  for (let n = 0; n < N; n++) {
    const rnd = mulberry32(n * 7919 + 5), { puzzle, solution } = generatePuzzleSeeded(level, mulberry32(n * 104729 + 3)), g = puzzle.flat(), sol = solution.flat();
    while (!g.every(Boolean)) {
      const left = all.filter(i => !g[i]), want = left[rnd() * left.length | 0], x = explain(g, want);
      if (x) { check(g, x, sol); seen[x.level]++; } else none++;
      const at = x && rnd() < .8 ? x.at : want; g[at] = sol[at];               // a player also fills other squares
    }
  }
  assert.ok(none <= N / 40, none + ' moves without words');
  if (level === 'hard') assert.ok(seen.o && seen.r);
});

test('slow means slow for this player; pauses and quick games show nothing', () => {
  const puzzle = Array(81).fill(0), m = l => l.map((t, i) => [i, 1 + i % 9, t]);
  assert.deepEqual(slowest({ puzzle, moves: m([0, 3, 4, 3, 5, 3]), tail: 0 }), []);
  assert.deepEqual(slowest({ puzzle, moves: m([0, 5, 5, 60, 5, 20, 5]), tail: 0 }).map(x => x.s), [60, 20]);
  assert.deepEqual(slowest({ puzzle, moves: m([0, 40, 40, 50, 40, 200, 40]), tail: 0 }).map(x => x.s), [200]);
  assert.equal(slowest({ puzzle, moves: m([0, 5, 5, 5, 5, 5, 30, 31, 32, 33, 34, 35].concat(Array(20).fill(5))), tail: 0 }).length, 5);
  const [lost] = slowest({ puzzle, moves: m([0, 5, 5]), tail: 90 });
  assert.equal(lost.s, 90); assert.equal(lost.g.filter(Boolean).length, 3);
  const back = slowest({ puzzle, moves: [[0, 1, 0], [1, 2, 4], [1, 0, 0], [2, 3, 50]], tail: 0 });   // erased again before the slow one
  assert.equal(back[0].g[1], 0);
});
