// nick.js — is this nickname already in the rankings? Asked once, when a player chooses a nickname (Sudoku and every game).
// Only reads the public rankings: Sudoku, and the lasting and today's rankings of the other games. No answer (offline…): the name is accepted.
import { firebaseConfig as cfg } from './firebase-config.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname), emulator = local && new URLSearchParams(location.search).has('emulator');
const API = `${emulator ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/projects/${emulator ? 'demo-sudoku' : cfg.projectId}/databases/(default)/documents`;
const LEVELS = ['easy', 'medium', 'hard'];
const boards = () => ['g2048-free', ...['mines', 'flux', 'ttt', 'piano'].flatMap(g => LEVELS.map(l => g + '-' + l)), 'piano-expert', 'piano-luck',
  ...['g2048', 'mines', 'flux', 'piano'].map(g => g + '-daily-' + new Date().toISOString().slice(0, 10))];

// The rankings make no difference between Marie and marie, Firestore does: the usual ways to write it are asked together
export function spellings(name) {
  const low = name.toLowerCase(), up = s => s.charAt(0).toUpperCase() + s.slice(1);
  return [...new Set([name, low, name.toUpperCase(), up(low), low.split(' ').map(up).join(' '), low.split('-').map(up).join('-')])];
}
async function has(parent, names) {
  const res = await fetch(`${API}${parent}:runQuery?key=${cfg.apiKey}`, { method: 'POST', body: JSON.stringify({ structuredQuery: {
    select: { fields: [{ fieldPath: 'nickname' }] }, from: [{ collectionId: 'scores' }], limit: 1,
    where: { fieldFilter: { field: { fieldPath: 'nickname' }, op: 'IN', value: { arrayValue: { values: names.map(stringValue => ({ stringValue })) } } } },
  } }) });
  return res.ok && (await res.json()).some(r => r.document);
}
export function taken(name) {
  const names = spellings(name);
  return new Promise(done => {
    const all = ['', ...boards().map(b => '/games/' + b)].map(p => has(p, names).then(yes => { if (yes) done(true); }, () => {}));
    Promise.all(all).then(() => done(false));
  });
}
