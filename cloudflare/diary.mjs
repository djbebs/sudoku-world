// The report of the day: who played, how long, and how each game ended (diary.js sends the notes, worker.mjs keeps them until the email is sent).
const GAMES = { sudoku: 'Sudoku', 2048: '2048', minesweeper: 'Démineur', 'spectrum-flux': 'Spectrum Flux', tictactoe: 'Morpion', piano: 'Piano' };
const LEVELS = { easy: 'Facile', medium: 'Moyen', hard: 'Expert', expert: 'Expert', luck: 'Good luck' };
const AWAY = 30 * 60000, MOST = 40;
const int = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;
const word = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n) : '';

// One note of a browser added to what is known of it today. null: not a note
export function note(old, x, now) {
  if (!x || typeof x !== 'object' || !/^[a-z0-9]{9}$/.test(x.d) || !Object.hasOwn(GAMES, x.g)) return null;
  const p = old || { n: '', first: now - int(x.s, 120) * 1000, last: now, v: 1, g: {}, r: {} };
  if (now - p.last > AWAY) p.v++;
  p.last = now;
  p.n = word(x.n, 14) || p.n;
  p.g[x.g] = (p.g[x.g] || 0) + int(x.s, 3600);
  for (const r of Array.isArray(x.r) ? x.r.slice(0, 8) : []) {
    if (!r || !/^[a-z0-9]{9}$/.test(r.id) || !['on', 'win', 'lose', 'end'].includes(r.st)) continue;
    const was = p.r[r.id];
    if (was && (was.h && !r.h || was.st !== 'on' && r.st === 'on' && !(r.h && !was.h))) continue;                 // an old note that arrives late
    if (!was && Object.keys(p.r).length >= MOST) { p.more = (p.more || 0) + 1; continue; }
    const out = { g: x.g, at: was?.at || now - int(r.t, 1800) * 1000, st: r.st, l: Object.hasOwn(LEVELS, r.l) ? r.l : '', y: ['d', 'l'].includes(r.y) ? r.y : '', t: int(r.t, 86400) };
    for (const [k, max] of [['m', 999], ['h', 1], ['p', 100], ['v', 1e7], ['x', 131072], ['w', 999], ['lo', 999], ['n', 999]]) if (r[k] !== undefined) out[k] = int(r[k], max);
    if (r.q) out.q = word(r.q, 40);
    p.r[r.id] = out;
  }
  return p;
}

// 'YYYY-MM-DD' of the last report that was due: today's from 23:59 on, yesterday's before
export function due(now, zone) {
  const f = at => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(p => [p.type, p.value]));
  const d = f(now), day = `${d.year}-${d.month}-${d.day}`;
  return d.hour + d.minute === '2359' ? day : new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10);
}

const long = s => s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min${s < 600 && s % 60 ? ` ${s % 60} s` : ''}` : `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
const many = (n, one, more = one + 's') => `${n} ${n > 1 ? more : one}`, num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
const sum = l => l.reduce((a, b) => a + b, 0);

function told(r) {
  if (r.g === 'tictactoe') return [many(r.w || 0, 'gagnée'), many(r.lo || 0, 'perdue'), ...(r.n ? [many(r.n, 'nulle')] : [])].join(', ');
  if (r.g === '2048') { const s = `score ${num(r.v || 0)}, plus grande tuile ${r.x || 0}`; return r.st === 'on' ? `pas terminé (${s})` : `${r.st === 'win' ? 'réussi' : 'terminé'} : ${s}`; }
  if (r.g === 'piano') { const q = r.q ? `« ${r.q} » ` : ''; return q + (r.st === 'on' ? 'pas terminé' : r.x ? `réussi : ${many(r.x, 'étoile')} sur 3, ${num(r.v || 0)} points` : `échoué : aucune étoile, ${num(r.v || 0)} points`); }
  if (r.h) return `${r.st === 'win' ? 'fini' : 'pas terminé'} après ${long(r.t)} (continué après 3 erreurs, ${many(r.m || 3, 'erreur')}` + (r.st === 'win' ? ')' : `, grille remplie à ${r.p || 0} %)`);
  if (r.st === 'win') return `réussi en ${long(r.t)}` + (r.m === undefined ? '' : r.m ? `, ${many(r.m, 'erreur')}` : ', sans erreur');
  if (r.st === 'lose') return `échoué après ${long(r.t)}` + (r.g === 'sudoku' ? ` (3 erreurs, grille remplie à ${r.p || 0} %)` : r.g === 'minesweeper' ? ' (une mine)' : '');
  return `pas terminé après ${long(r.t)}` + (r.p === undefined ? '' : ` (grille remplie à ${r.p} %)`);
}
const lost = r => r.st === 'lose' || (r.st === 'end' && r.g === 'piano');
function tally(list) {
  const o = { win: 0, helped: 0, lose: 0, on: 0, end: 0 };
  for (const r of list) if (r.g === 'tictactoe') { o.win += r.w || 0; o.lose += r.lo || 0; o.end += r.n || 0; } else o[lost(r) ? 'lose' : r.h && r.st === 'win' ? 'helped' : r.st]++;
  return o;
}
const counts = o => [o.win && many(o.win, 'réussie'), o.helped && `${many(o.helped, 'finie')} après 3 erreurs`, o.lose && many(o.lose, 'échouée'), o.end && many(o.end, 'terminée'), o.on && `${o.on} pas ${o.on > 1 ? 'terminées' : 'terminée'}`].filter(Boolean).join(', ');

// owners: nicknames left out, like the devices that opened ?me=1 (live.js), which send nothing
// players: { number of the browser: what note() made }. The browsers with the same nickname are one player
export function report(players, { day, zone, site, owners = [] }) {
  const own = new Set(owners.map(n => n.trim().toLowerCase()).filter(Boolean));
  players = Object.fromEntries(Object.entries(players).filter(([, p]) => !own.has(p.n.toLowerCase())));
  const time = at => new Intl.DateTimeFormat('fr-CH', { hour: '2-digit', minute: '2-digit', timeZone: zone }).format(at), by = new Map();
  for (const [d, p] of Object.entries(players)) {
    const k = p.n ? 'n:' + p.n.toLowerCase() : 'd:' + d, q = by.get(k);
    if (!q) { by.set(k, { ...p, g: { ...p.g }, list: Object.values(p.r) }); continue; }
    q.first = Math.min(q.first, p.first); q.last = Math.max(q.last, p.last); q.v += p.v; q.more = (q.more || 0) + (p.more || 0); q.list.push(...Object.values(p.r));
    for (const g in p.g) q.g[g] = (q.g[g] || 0) + p.g[g];
  }
  const all = [...by.values()].map(p => ({ ...p, secs: sum(Object.values(p.g)) })).sort((a, b) => b.secs - a.secs);
  let guest = 0;
  for (const p of all) { p.name = p.n || `Sans pseudo ${++guest}`; p.list.sort((a, b) => a.at - b.at); }
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.parse(day)).replace(/^1 /, '1er ');
  if (!all.length) return { subject: `Bilan du ${date} : personne n’a joué`, text: `Personne n’a joué le ${date}.\n\n${site}\n`, html: `<p>Personne n’a joué le ${date}.</p>` };

  const total = sum(all.map(p => p.secs)), o = tally(all.flatMap(p => p.list)), perGame = {};
  for (const p of all) for (const g in p.g) { perGame[g] ||= { secs: 0, n: 0 }; perGame[g].secs += p.g[g]; perGame[g].n++; }
  const games = Object.entries(perGame).sort((a, b) => b[1].secs - a[1].secs).map(([g, x]) => `${GAMES[g]} : ${long(x.secs)}, ${many(x.n, 'joueur')}`);
  const cards = all.map(p => ({
    name: p.name, secs: long(p.secs),
    when: `${p.v > 1 ? `${p.v} visites, ` : ''}de ${time(p.first)} à ${time(p.last)}`,
    games: Object.entries(p.g).filter(([, s]) => s).sort((a, b) => b[1] - a[1]).map(([g, s]) => `${GAMES[g]} ${long(s)}`).join(' · '),
    result: counts(tally(p.list)) || 'a ouvert le jeu sans jouer',
    lines: p.list.map(r => ({ at: time(r.at), what: GAMES[r.g] + (r.y === 'd' ? ', Défi du jour' : r.y === 'l' ? ', ancien défi' : r.l ? ' ' + (r.g === 'piano' && r.l === 'hard' ? 'Difficile' : LEVELS[r.l]) : ''), how: told(r), c: r.g === 'tictactoe' ? '#555' : lost(r) ? '#c0264a' : r.st === 'win' ? (r.h ? '#9a6a00' : '#0a7d46') : '#555' })),
    more: p.more ? `et ${many(p.more, 'autre partie', 'autres parties')}` : '',
  }));
  const head = `${many(all.length, 'joueur')}, ${long(total)} de jeu`, parts = counts(o) || 'aucune partie commencée';
  const text = `Bilan du ${date}\n\n${head}\nParties : ${parts}\n\n${games.join('\n')}\n\n` + cards.map(c => `${c.name} : ${c.secs}\n${c.when}\n${c.games}\nParties : ${c.result}\n` + c.lines.map(l => `  ${l.at}  ${l.what} : ${l.how}\n`).join('') + (c.more ? `  ${c.more}\n` : '')).join('\n') + `\n${site}\n`;
  const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = `<div style="max-width:560px;margin:auto;font:16px/1.5 Arial,sans-serif;color:#1c1836"><h1 style="font-size:22px;margin:0 0 4px">Bilan du ${date}</h1><p style="margin:0 0 4px;font-size:18px"><b>${e(head)}</b></p><p style="margin:0 0 12px">Parties : ${e(parts)}</p><p style="margin:0 0 18px;color:#555">${games.map(e).join('<br>')}</p>` +
    cards.map(c => `<div style="border:1px solid #d9d5ec;border-radius:12px;padding:12px 14px;margin:0 0 12px"><div style="font-size:18px"><b>${e(c.name)}</b> · ${e(c.secs)}</div><div style="color:#555;font-size:14px">${e(c.when)}<br>${e(c.games)}</div><div style="margin:6px 0"><b>${e(c.result)}</b></div>` +
      c.lines.map(l => `<div style="border-top:1px solid #eee;padding:5px 0;font-size:15px"><span style="color:#777">${l.at}</span> ${e(l.what)}<br><span style="color:${l.c}">${e(l.how)}</span></div>`).join('') + (c.more ? `<div style="color:#777">${e(c.more)}</div>` : '') + '</div>').join('') + `<p><a href="${e(site)}">${e(site)}</a></p></div>`;
  return { subject: `Bilan du ${date} : ${head}`, text, html };
}
