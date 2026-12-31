// play.wobble-lab.com: the games (static files, see scripts/site.mjs) and two small jobs.
//   every minute: "someone started playing", by email to the owner (visits.mjs)
//   every five minutes: "someone beat you", by notification to the players who asked for it (scripts/messenger.mjs)
// Secrets, sent by .github/workflows/cloudflare.yml: PUSH_KEY, OWNER_EMAIL. Published by the same workflow at each change.
import { DurableObject } from 'cloudflare:workers';
import { settings, run, webPush, keyOk } from '../scripts/messenger.mjs';
import { visits, auth } from './visits.mjs';
import { HIDDEN } from './hidden.mjs';

for (const id of HIDDEN) settings.hidden.add(id);

export class Memory extends DurableObject {
  read(k) { return this.ctx.storage.get(k); }
  save(k, v) { return this.ctx.storage.put(k, v); }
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
        const mail = (subject, text) => env.EMAIL.send({ to: env.OWNER_EMAIL.trim(), from: { email: env.SENDER, name: 'Wobble Brain Games' }, subject, text });
        if (!await m.read('hello')) {                                    // once, to check that the emails arrive
          await mail('Your game emails are on', `From now on you get an email when someone starts playing.\n\n${env.SITE}\n`);
          await m.save('hello', Date.now());
        }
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
