// The messenger, run by GitHub (.github/workflows/beaten.yml): only a spare wheel, since GitHub starts it every few hours.
import fs from 'node:fs';
import { settings, testers, keyOk, run, webPush } from './messenger.mjs';
export * from './messenger.mjs';

if (process.env.FIRESTORE) settings.host = process.env.FIRESTORE;
if (process.env.PROJECT) settings.project = process.env.PROJECT;
for (const f of ['online.js', 'games-online.js']) for (const id of testers(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'))) settings.hidden.add(id);

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const { PUSH_KEY, STATE = 'beaten-state.json' } = process.env;
  if (!PUSH_KEY) { console.log('The secret PUSH_KEY is not there yet: nothing to do.'); process.exit(0); }
  if (!await keyOk(PUSH_KEY)) { console.log('The secret PUSH_KEY is not the right one: paste the whole line of PUSH_KEY.txt again.'); process.exit(1); }
  console.log('Key: right.');
  // Is the one at Cloudflare at work? Then this one has nothing to do
  const alive = await fetch('https://play.wobble-lab.com/alive', { signal: AbortSignal.timeout(10000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (alive && Date.now() - alive.beaten < 3600000 && !process.env.FIRESTORE) { console.log('Cloudflare does it.'); process.exit(0); }
  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { /* first run */ }
  try {
    const r = await run({ key: PUSH_KEY, state, send: webPush });
    fs.writeFileSync(STATE, JSON.stringify(r.state));
    console.log(r.log);                       // counts only: this log is public
  } catch (e) {
    if (e.status === 403) console.log('The new Firestore rules are not published yet: nothing to do.'); else throw e;
  }
}
