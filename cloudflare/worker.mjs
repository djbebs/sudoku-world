// play.wobble-lab.com: the games (static files, see scripts/site.mjs) and three small jobs.
//   every minute: "someone started playing", by email to the owner (visits.mjs)
//   every five minutes: "someone beat you", by notification to the players who asked for it (scripts/messenger.mjs)
//   at 23:59: the report of the day, by email to the owner (diary.mjs; the notes come from diary.js and are deleted once it is sent)
// Secrets, sent by .github/workflows/cloudflare.yml: PUSH_KEY, OWNER_EMAIL. Published by the same workflow at each change.
import { DurableObject } from 'cloudflare:workers';
import { settings, run, webPush, keyOk } from '../scripts/messenger.mjs';
import { visits, auth } from './visits.mjs';
import { note, due, report } from './diary.mjs';
import { HIDDEN } from './hidden.mjs';

for (const id of HIDDEN) settings.hidden.add(id);

export class Memory extends DurableObject {
  read(k) { return this.ctx.storage.get(k); }
  save(k, v) { return this.ctx.storage.put(k, v); }
  // ── the report of the day ── one entry per browser, 'p:<number>'
  async note(x) {
    const s = this.ctx.storage, k = 'p:' + String(x?.d).slice(0, 12), old = await s.get(k);
    if (!old && (await s.list({ prefix: 'p:', limit: 200 })).size >= 200) return;
    const p = note(old, x, Date.now());
    if (p) await s.put(k, p);
  }
  // The notes until now, set apart at once so that nothing is lost while the email leaves
  async take(day) {
    return this.ctx.storage.transaction(async s => {
      const kept = await s.get('report');
      if (kept) return kept;
      const all = await s.list({ prefix: 'p:' }), out = { day, players: Object.fromEntries([...all].map(([k, v]) => [k.slice(2), v])) };
      await s.put('report', out);
      for (const k of all.keys()) await s.delete(k);
      return out;
    });
  }
  async sent(day) { await this.ctx.storage.delete('report'); await this.ctx.storage.put('reported', day); }
}
const memory = env => env.MEMORY.get(env.MEMORY.idFromName('main'));
function prepare(env) {                                                    // the tests use the Firebase emulators
  if (!env.EMULATOR) return;
  settings.host = 'http://127.0.0.1:8080'; settings.project = 'demo-sudoku';
  auth.id = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com'; auth.token = 'http://127.0.0.1:9099/securetoken.googleapis.com';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/alive') {
      const alive = await memory(env).read('alive') || {};
      return Response.json({ ...alive, move: env.MOVE === 'on' }, { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/diary') {
      const from = request.headers.get('Origin') || '', ok = env.EMULATOR || ['https://play.wobble-lab.com', 'https://djbebs.github.io'].includes(from);
      if (request.method !== 'POST' || !ok || +request.headers.get('Content-Length') > 4000) return new Response(null, { status: 400 });
      const body = await request.text();
      try { if (body.length <= 4000) await memory(env).note(JSON.parse(body)); } catch (e) { if (!(e instanceof SyntaxError)) return new Response(null, { status: 503, headers: { 'Access-Control-Allow-Origin': '*' } }); }
      return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (url.pathname === '/country') return Response.json({ c: request.cf?.country || '' }, { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'private, no-store' } });   // the flag proposed to a new player (flags.js); nothing is kept
    // a folder is its index.html; the home page is the page of all the games. Never a redirection: Chrome refuses one that sudoku-sw.js has kept
    if (url.pathname.endsWith('/') && (request.method === 'GET' || request.method === 'HEAD')) {
      const page = new URL(url); page.pathname += url.pathname === '/' ? 'landing.html' : 'index.html';
      return env.ASSETS.fetch(new Request(page, request));
    }
    return new Response('Not found', { status: 404 });
  },
  async scheduled(event, env) {
    prepare(env);
    const m = memory(env), alive = { ...await m.read('alive'), at: Date.now() };
    try {
      if (env.OWNER_EMAIL && env.EMAIL) {
        const mail = (subject, text, html) => env.EMAIL.send({ to: env.OWNER_EMAIL.trim(), from: { email: env.SENDER, name: 'Wobble Brain Games' }, subject, text, ...(html ? { html } : {}) });
        if (!await m.read('hello')) {                                    // once, to check that the emails arrive
          await mail('Your game emails are on', `From now on you get an email when someone starts playing.\n\n${env.SITE}\n`);
          await m.save('hello', Date.now());
        }
        const day = due(event.scheduledTime, env.ZONE), last = await m.read('reported');
        if (!last) await m.save('reported', day);                        // the first one comes at the next 23:59
        else if (last !== day) try {
          const notes = await m.take(day), r = report(notes.players, { day: notes.day, zone: env.ZONE, site: env.SITE, owners: (env.OWNER_NAMES || '').split(',') });
          await mail(r.subject, r.text, r.html);
          await m.sent(notes.day); alive.report = Date.now();
        } catch (e) { alive.reportError = String(e.code || e.message).slice(0, 80); console.log('report', e.message); }   // again in a minute, nothing is lost
        const r = await visits({ state: await m.read('visits'), owners: (env.OWNER_NAMES || '').split(','), zone: env.ZONE, site: env.SITE,
          mail });
        await m.save('visits', r.state);
        alive.visits = Date.now(); alive.mail = r.log.failed ? r.log.why || 'failed' : r.log.mailed ? 'sent' : alive.mail || 'ready';
      } else alive.mail = 'no address';
    } catch (e) { alive.mail = String(e.message).slice(0, 80); console.log('visits', e.message); }
    try {
      if (env.PUSH_KEY && new Date(event.scheduledTime).getUTCMinutes() % 5 === 0) {
        const ok = await m.read('key') === env.PUSH_KEY.length || await keyOk(env.PUSH_KEY);
        if (ok) {
          await m.save('key', env.PUSH_KEY.length);
          const r = await run({ key: env.PUSH_KEY, state: await m.read('beaten') || {}, send: webPush });
          await m.save('beaten', r.state); alive.beaten = Date.now(); console.log(r.log);
        }
      }
    } catch (e) { console.log('beaten', e.message); }
    await m.save('alive', alive);
  },
};
