// Makes dist/: the games as they are published on play.wobble-lab.com. Only the files of the games, and the addresses inside them changed.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { testers } from './messenger.mjs';

const ROOT = path.join(import.meta.dirname, '..'), OUT = path.join(ROOT, 'dist'), OLD = 'https://djbebs.github.io/sudoku-world/', NEW = 'https://play.wobble-lab.com/';
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
  .filter(f => /^(assets\/|(en|fr|pl)\/|[^/]+$)/.test(f) && /\.(html|js|css|webmanifest|png|jpe?g|webp|svg|mp3|woff2?|xml|ico)$/.test(f) && !f.includes('example'));
fs.rmSync(OUT, { recursive: true, force: true });
for (const f of files) {
  const to = path.join(OUT, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (/\.(html|js|xml|webmanifest)$/.test(f) && f !== 'move.js') {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8').replaceAll(OLD, NEW).replaceAll(encodeURIComponent(OLD), encodeURIComponent(NEW)).replaceAll(NEW + 'landing.html"', NEW + '"');
    if (text.includes('djbebs') && f !== 'install.js') throw Error('the old address is still in ' + f);
    fs.writeFileSync(to, text);
  } else fs.copyFileSync(path.join(ROOT, f), to);
}
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${NEW}sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/move.html\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n');
fs.writeFileSync(path.join(ROOT, 'cloudflare/hidden.mjs'), `// written by scripts/site.mjs\nexport const HIDDEN = ${JSON.stringify([...new Set(['online.js', 'games-online.js'].flatMap(f => testers(fs.readFileSync(path.join(ROOT, f), 'utf8'))))])};\n`);
console.log(files.length + ' files');
