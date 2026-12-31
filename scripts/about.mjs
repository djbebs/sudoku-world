// Writes the "Rules and info" texts (EN / FR / PL), titles, descriptions and structured data into the pages, plus sitemap.xml.
// The same words are in the game's own window, in the language pages and in the all-games page. Run: node scripts/about.mjs
// Everything between the about:start / about:end marks is replaced, so running it again changes nothing.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..'), SITE = 'https://djbebs.github.io/sudoku-world/', BRAND = 'Wobble Brain Games', L = ['en', 'fr', 'pl'];
const UI = {
  en: { open: 'Rules and info', close: 'Close', how: 'How to play', good: 'Good to know', all: 'All the games', games: 'The six games' },
  fr: { open: 'Règles et infos', close: 'Fermer', how: 'Comment jouer', good: 'Bon à savoir', all: 'Tous les jeux', games: 'Les six jeux' },
  pl: { open: 'Zasady i informacje', close: 'Zamknij', how: 'Jak grać', good: 'Warto wiedzieć', all: 'Wszystkie gry', games: 'Sześć gier' },
};
const FREE = {
  en: 'Free, with no ads, no account and nothing to install. It works in the browser of a phone, a tablet or a computer.',
  fr: 'Gratuit, sans pub, sans compte et sans installation. Le jeu fonctionne dans le navigateur d’un téléphone, d’une tablette ou d’un ordinateur.',
  pl: 'Za darmo, bez reklam, bez konta i bez instalacji. Gra działa w przeglądarce telefonu, tabletu i komputera.',
};
const RANK = {
  en: 'Worldwide leaderboard: a nickname is enough.',
  fr: 'Classement mondial : un pseudo suffit.',
  pl: 'Światowy ranking: wystarczy pseudonim.',
};
const NOTED = {
  en: 'The maker of the games receives a daily report: nicknames, time played and results. It is used for nothing else.',
  fr: 'L’auteur des jeux reçoit un bilan chaque jour : pseudos, temps de jeu et résultats. Rien d’autre n’en est fait.',
  pl: 'Autor gier dostaje codzienne podsumowanie: pseudonimy, czas gry i wyniki. Nie służy ono do niczego innego.',
};
const TONGUES = { en: 'Available in English, French and Polish.', fr: 'Disponible en français, anglais et polonais.', pl: 'Dostępna po polsku, angielsku i francusku.' };

// [title, description, first sentence, rules, good to know]
const GAMES = {
  sudoku: { name: ['Sudoku', 'Sudoku', 'Sudoku'], text: {
    en: ['Free daily Sudoku, no ads, no sign-up', 'Play free Sudoku online with no ads and no account: three levels, one daily puzzle shared by everyone and a worldwide leaderboard.', 'A classic 9 × 9 Sudoku, with letters or pictures if you prefer them to numbers.',
      ['Fill the grid so that every row, every column and every 3 × 3 box contains the numbers 1 to 9, once each.', 'Every puzzle has exactly one solution.', 'The third mistake ends the game.', 'Turn on Candidates to write small notes in a square.'],
      ['Three levels: Easy, Medium and Hard.', 'Daily Challenge: one new puzzle a day, the same for every player in the world.', 'You can replace the numbers with letters from A to I, objects or pictures of the season.', 'After a first visit, the game also works offline.']],
    fr: ['Sudoku du jour gratuit, sans pub ni inscription', 'Jouez au Sudoku gratuit en ligne, sans pub et sans compte : trois niveaux, une grille du jour commune à tous et un classement mondial.', 'Un Sudoku classique de 9 × 9 cases, avec des lettres ou des images si vous les préférez aux chiffres.',
      ['Remplissez la grille pour que chaque ligne, chaque colonne et chaque bloc de 3 × 3 contienne les chiffres de 1 à 9, une seule fois.', 'Chaque grille a une seule solution.', 'La troisième erreur termine la partie.', 'Activez les Candidats pour noter de petits chiffres dans une case.'],
      ['Trois niveaux : Facile, Moyen et Expert.', 'Défi du jour : une nouvelle grille par jour, la même pour tous les joueurs du monde.', 'Vous pouvez remplacer les chiffres par les lettres de A à I, des objets ou des images de saison.', 'Après une première visite, le jeu fonctionne aussi hors connexion.']],
    pl: ['Darmowe Sudoku na dziś, bez reklam i rejestracji', 'Graj w darmowe Sudoku online, bez reklam i bez konta: trzy poziomy, codzienna plansza wspólna dla wszystkich i światowy ranking.', 'Klasyczne Sudoku 9 × 9, także z literami lub obrazkami zamiast cyfr.',
      ['Wypełnij planszę tak, aby każdy wiersz, każda kolumna i każdy kwadrat 3 × 3 zawierały cyfry od 1 do 9, każdą tylko raz.', 'Każda plansza ma dokładnie jedno rozwiązanie.', 'Trzeci błąd kończy grę.', 'Włącz Notatki, aby zapisywać w polach małe cyfry.'],
      ['Trzy poziomy: Łatwy, Średni i Ekspert.', 'Wyzwanie dnia: codziennie nowa plansza, taka sama dla graczy na całym świecie.', 'Cyfry możesz zamienić na litery od A do I, przedmioty lub obrazki pór roku.', 'Po pierwszej wizycie gra działa także bez internetu.']],
  } },
  '2048': { name: ['2048', '2048', '2048'], text: {
    en: ['Free 2048 game with a daily challenge, no ads', 'Play 2048 free online with no ads and no account: a daily challenge with the same tiles for everyone and a worldwide leaderboard.', 'The number puzzle where equal tiles merge until you reach 2048.',
      ['Swipe, or use the arrow keys: all the tiles slide in that direction.', 'Two equal tiles that meet merge into one tile worth their sum.', 'A new tile appears after each move.', 'The game ends when no move is possible. You can go on after 2048.'],
      ['Daily Challenge: every player receives the same tiles in the same order.']],
    fr: ['Jeu 2048 gratuit avec défi du jour, sans pub', 'Jouez au 2048 gratuit en ligne, sans pub et sans compte : un défi du jour avec les mêmes tuiles pour tous et un classement mondial.', 'Le casse-tête où les tuiles égales fusionnent jusqu’à 2048.',
      ['Glissez le doigt ou utilisez les flèches : toutes les tuiles partent dans cette direction.', 'Deux tuiles égales qui se rencontrent fusionnent et s’additionnent.', 'Une nouvelle tuile apparaît après chaque coup.', 'La partie se termine quand aucun coup n’est possible. Vous pouvez continuer après 2048.'],
      ['Défi du jour : tous les joueurs reçoivent les mêmes tuiles, dans le même ordre.']],
    pl: ['Darmowa gra 2048 z wyzwaniem dnia, bez reklam', 'Graj w 2048 za darmo online, bez reklam i bez konta: wyzwanie dnia z tymi samymi kafelkami dla wszystkich i światowy ranking.', 'Łamigłówka, w której równe kafelki łączą się aż do 2048.',
      ['Przesuń palcem lub użyj strzałek: wszystkie kafelki przesuną się w tę stronę.', 'Dwa równe kafelki, które się spotkają, łączą się i dodają.', 'Po każdym ruchu pojawia się nowy kafelek.', 'Gra kończy się, gdy nie ma już ruchu. Po 2048 możesz grać dalej.'],
      ['Wyzwanie dnia: wszyscy gracze dostają te same kafelki w tej samej kolejności.']],
  } },
  minesweeper: { name: ['Minesweeper', 'Démineur', 'Saper'], text: {
    en: ['Free online Minesweeper with a daily grid, no ads', 'Play Minesweeper free online with no ads and no account: three levels, one daily grid for everyone and a worldwide leaderboard.', 'The classic Minesweeper, on square grids that fit a phone screen.',
      ['Open every square that hides no mine.', 'A number tells how many mines touch that square.', 'Mark the mines you have found with a flag.', 'Your first square is never a mine.'],
      ['Easy: 9 × 9 squares and 10 mines. Medium: 16 × 16 and 40 mines. Hard: 16 × 16 and 52 mines.', 'Daily Challenge: one grid a day, the same for everyone.']],
    fr: ['Démineur gratuit en ligne avec grille du jour, sans pub', 'Jouez au Démineur gratuit en ligne, sans pub et sans compte : trois niveaux, une grille du jour commune à tous et un classement mondial.', 'Le Démineur classique, sur des grilles carrées adaptées au téléphone.',
      ['Ouvrez toutes les cases qui ne cachent pas de mine.', 'Un chiffre indique combien de mines touchent la case.', 'Marquez d’un drapeau les mines que vous avez trouvées.', 'La première case ouverte n’est jamais une mine.'],
      ['Facile : 9 × 9 cases et 10 mines. Moyen : 16 × 16 et 40 mines. Expert : 16 × 16 et 52 mines.', 'Défi du jour : une grille par jour, la même pour tous.']],
    pl: ['Darmowy Saper online z planszą dnia, bez reklam', 'Graj w Sapera za darmo online, bez reklam i bez konta: trzy poziomy, plansza dnia wspólna dla wszystkich i światowy ranking.', 'Klasyczny Saper na kwadratowych planszach dopasowanych do telefonu.',
      ['Odkryj wszystkie pola, pod którymi nie ma miny.', 'Liczba mówi, ile min styka się z danym polem.', 'Znalezione miny oznacz flagą.', 'Pierwsze odkryte pole nigdy nie jest miną.'],
      ['Łatwy: 9 × 9 pól i 10 min. Średni: 16 × 16 i 40 min. Ekspert: 16 × 16 i 52 miny.', 'Wyzwanie dnia: jedna plansza dziennie, taka sama dla wszystkich.']],
  } },
  'spectrum-flux': { name: ['Spectrum Flux', 'Spectrum Flux', 'Spectrum Flux'], text: {
    en: ['Spectrum Flux, a free light and colour pipe puzzle', 'Spectrum Flux is a free online puzzle: turn the pipes, mix red, green and blue light and fill every target. No ads, no account.', 'A pipe puzzle where red, green and blue light mix like real light.',
      ['Tap a square to turn its pipe.', 'Bring to every target the colour of its ring.', 'Lights mix when their pipes join: red and green make yellow, and all three make white.', 'Hold a square to lock it. A hint places one square, for 15 seconds more.'],
      ['Easy: 5 × 5 squares. Medium: 7 × 7. Hard: 9 × 9.', 'Daily Challenge: one puzzle a day, the same for everyone.']],
    fr: ['Spectrum Flux, casse-tête gratuit de lumière et de couleurs', 'Spectrum Flux est un casse-tête gratuit en ligne : tournez les tuyaux, mélangez les lumières rouge, verte et bleue et remplissez les cibles. Sans pub ni compte.', 'Un jeu de tuyaux où le rouge, le vert et le bleu se mélangent comme la vraie lumière.',
      ['Touchez une case pour tourner son tuyau.', 'Apportez à chaque cible la couleur de son anneau.', 'Les lumières se mélangent quand leurs tuyaux se rejoignent : rouge et vert donnent du jaune, les trois ensemble du blanc.', 'Appuyez longtemps sur une case pour la verrouiller. Un indice place une case, contre 15 secondes de plus.'],
      ['Facile : 5 × 5 cases. Moyen : 7 × 7. Expert : 9 × 9.', 'Défi du jour : un casse-tête par jour, le même pour tous.']],
    pl: ['Spectrum Flux, darmowa łamigłówka ze światłem i kolorami', 'Spectrum Flux to darmowa łamigłówka online: obracaj rury, mieszaj czerwone, zielone i niebieskie światło i wypełnij cele. Bez reklam i bez konta.', 'Łamigłówka z rurami, w której czerwień, zieleń i błękit mieszają się jak prawdziwe światło.',
      ['Dotknij pola, aby obrócić rurę.', 'Doprowadź do każdego celu kolor jego obręczy.', 'Światła mieszają się, gdy ich rury się łączą: czerwone i zielone dają żółte, a wszystkie trzy białe.', 'Przytrzymaj pole, aby je zablokować. Podpowiedź ustawia jedno pole za dodatkowe 15 sekund.'],
      ['Łatwy: 5 × 5 pól. Średni: 7 × 7. Ekspert: 9 × 9.', 'Wyzwanie dnia: jedna łamigłówka dziennie, taka sama dla wszystkich.']],
  } },
  tictactoe: { name: ['Tic-Tac-Toe', 'Morpion', 'Kółko i krzyżyk'], text: {
    en: ['Free Tic-Tac-Toe against the computer, no ads', 'Play Tic-Tac-Toe free against the computer with no ads and no account: three levels, win streaks and a worldwide leaderboard.', 'Tic-Tac-Toe against the computer, where your score is the number of wins in a row.',
      ['You play X. Put three X in a row, a column or a diagonal before the computer does it with O.', 'You and the computer take turns to start.', 'Each win adds one to your streak. A draw or a defeat ends it.'],
      ['Three levels: Easy, Medium and Hard.']],
    fr: ['Morpion gratuit contre l’ordinateur, sans pub', 'Jouez au Morpion gratuit contre l’ordinateur, sans pub et sans compte : trois niveaux, séries de victoires et classement mondial.', 'Le Morpion contre l’ordinateur, où votre score est le nombre de victoires d’affilée.',
      ['Vous jouez les X. Alignez trois X en ligne, en colonne ou en diagonale avant que l’ordinateur ne le fasse avec ses O.', 'Vous commencez à tour de rôle.', 'Chaque victoire allonge votre série. Un match nul ou une défaite y met fin.'],
      ['Trois niveaux : Facile, Moyen et Expert.']],
    pl: ['Darmowe kółko i krzyżyk z komputerem, bez reklam', 'Graj w kółko i krzyżyk z komputerem za darmo, bez reklam i bez konta: trzy poziomy, serie zwycięstw i światowy ranking.', 'Kółko i krzyżyk z komputerem, w którym wynikiem jest liczba zwycięstw z rzędu.',
      ['Grasz krzyżykiem. Ustaw trzy X w wierszu, kolumnie lub po przekątnej, zanim komputer zrobi to samo z O.', 'Ty i komputer zaczynacie na zmianę.', 'Każda wygrana wydłuża serię. Remis lub przegrana ją kończy.'],
      ['Trzy poziomy: Łatwy, Średni i Ekspert.']],
  } },
  piano: { name: ['Piano', 'Piano', 'Pianino'], text: {
    en: ['Free piano tiles game that never stops on a mistake', 'A free online piano tiles game with no ads: classical music, carols, nursery rhymes and sung songs. A mistake never ends the tune.', 'A piano tiles game with more than 80 tunes. A mistake costs points but never stops the music.',
      ['Touch each tile when it reaches the line.', 'Keep your finger on the long tiles.', 'Play on to the end of the tune, even after a mistake, and win up to three stars.'],
      ['Classical music, Christmas carols, nursery rhymes, traditional tunes and sung songs.', 'Five levels: Easy, Medium, Hard, Expert and Good luck. The tunes are never slowed down.', 'New tunes and a Daily Challenge every day.']],
    fr: ['Jeu de piano gratuit qui ne s’arrête jamais sur une erreur', 'Un jeu de tuiles de piano gratuit en ligne et sans pub : classique, chants de Noël, comptines et chansons. Une erreur n’arrête jamais le morceau.', 'Un jeu de tuiles de piano avec plus de 80 morceaux. Une erreur coûte des points, mais n’arrête jamais la musique.',
      ['Touchez chaque tuile quand elle arrive sur la ligne.', 'Gardez le doigt sur les tuiles longues.', 'Jouez jusqu’au bout du morceau, même après une erreur, et gagnez jusqu’à trois étoiles.'],
      ['Musique classique, chants de Noël, comptines, airs traditionnels et chansons.', 'Cinq niveaux : Facile, Moyen, Difficile, Expert et Good luck. Les morceaux ne sont jamais ralentis.', 'De nouveaux morceaux et un défi chaque jour.']],
    pl: ['Darmowa gra w pianino, której błąd nigdy nie przerywa', 'Darmowa gra online z kafelkami pianina, bez reklam: klasyka, kolędy, piosenki dla dzieci i utwory śpiewane. Błąd nigdy nie przerywa melodii.', 'Gra z kafelkami pianina i ponad 80 melodiami. Błąd odbiera punkty, ale nigdy nie zatrzymuje muzyki.',
      ['Dotknij każdego kafelka, gdy dojdzie do linii.', 'Na długich kafelkach przytrzymaj palec.', 'Graj do końca melodii, nawet po błędzie, i zdobądź do trzech gwiazdek.'],
      ['Muzyka klasyczna, kolędy, piosenki dla dzieci, melodie tradycyjne i utwory śpiewane.', 'Pięć poziomów: Łatwy, Średni, Trudny, Ekspert i Good luck. Melodie nigdy nie są zwalniane.', 'Codziennie nowe melodie i wyzwanie dnia.']],
  } },
};
const HOME = {
  en: ['Six free brain games online, no ads', 'Wobble Brain Games: Sudoku, 2048, Minesweeper, Spectrum Flux, Tic-Tac-Toe and Piano. Free, no ads, no account, in English, French and Polish.', 'Six free puzzle and music games to play in your browser. New daily challenges in five of them, and worldwide leaderboards.'],
  fr: ['Six jeux de réflexion gratuits en ligne, sans pub', 'Wobble Brain Games : Sudoku, 2048, Démineur, Spectrum Flux, Morpion et Piano. Gratuits, sans pub, sans compte, en français, anglais et polonais.', 'Six jeux de réflexion et de musique gratuits dans votre navigateur. Un défi du jour dans cinq d’entre eux et des classements mondiaux.'],
  pl: ['Sześć darmowych gier logicznych online, bez reklam', 'Wobble Brain Games: Sudoku, 2048, Saper, Spectrum Flux, kółko i krzyżyk oraz pianino. Za darmo, bez reklam, bez konta, po polsku, angielsku i francusku.', 'Sześć darmowych gier logicznych i muzycznych w przeglądarce. W pięciu z nich codzienne wyzwania, a do tego światowe rankingi.'],
};

const ids = ['sudoku', '2048', 'minesweeper', 'spectrum-flux', 'tictactoe', 'piano'], colon = l => l === 'fr' ? '\u00a0: ' : ': ', at = (g, l) => GAMES[g].name[L.indexOf(l)];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ul = a => '<ul>' + a.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
const rootUrl = g => SITE + g + '.html', langUrl = (g, l) => SITE + l + '/' + (g === 'sudoku' ? '' : g + '.html');
const full = title => title + ' · ' + BRAND;

const gameText = (g, l, h = 'h2') => { const [title, , first, rules, good] = GAMES[g].text[l], sub = h === 'h1' ? 'h2' : 'h3';
  return `<${h}>${esc(title)}</${h}><p>${esc(first)} ${esc(FREE[l])}</p><${sub}>${UI[l].how}</${sub}>${ul(rules)}<${sub}>${UI[l].good}</${sub}>${ul([...good, RANK[l], TONGUES[l], NOTED[l]])}`; };
const list = (l, href) => '<ul>' + ids.map(g => `<li><a href="${href(g)}"><b>${esc(at(g, l))}</b></a>${colon(l)}${esc(GAMES[g].text[l][2])}</li>`).join('') + '</ul>';
const homeText = l => `<h2>${esc(HOME[l][0])}</h2><p>${esc(HOME[l][2])} ${esc(TONGUES[l].replace('Dostępna', 'Dostępne').replace('Disponible', 'Disponibles'))}</p><h3>${UI[l].games}</h3>${list(l, g => g + '.html')}`;

const ld = data => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data })}</script>`;
const gameLd = (g, l, url) => ({ '@type': ['VideoGame', 'WebApplication'], name: at(g, l), description: GAMES[g].text[l][1], url, inLanguage: L, applicationCategory: 'GameApplication', operatingSystem: 'Any', gamePlatform: 'Web browser', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, image: SITE + 'assets/' + ({ sudoku: 'og-sudoku-' + l, 2048: 'og-2048-' + l, minesweeper: 'og-mines-' + l, 'spectrum-flux': 'og-flux-' + l, tictactoe: 'og-ttt-' + l, piano: 'og-piano-' + l })[g] + '.jpg', isPartOf: { '@type': 'WebSite', name: BRAND, url: SITE + 'landing.html' } });
const homeLd = { '@type': 'WebSite', name: BRAND, description: HOME.en[1], url: SITE + 'landing.html', inLanguage: L, hasPart: ids.map(g => ({ '@type': 'VideoGame', name: at(g, 'en'), url: rootUrl(g), description: GAMES[g].text.en[1] })) };

// The window opened from a game or from the tiles: plain HTML in the page, shown in the player's language
const CSS = `#about{margin:auto;width:min(560px,calc(100% - 28px));max-height:min(720px,calc(100% - 28px));padding:0;border:1px solid rgba(255,255,255,.14);border-radius:20px;background:#17172f;color:#f6f5ff;font:500 16px/1.5 'Segoe UI',system-ui,-apple-system,Roboto,sans-serif;text-align:left;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;user-select:text;-webkit-user-select:text}
#about::backdrop{background:rgba(5,5,16,.72)}#about article{padding:22px 22px 24px}#about h2{margin:0 44px 10px 0;font-size:1.3rem;line-height:1.25;font-weight:800;background:none;-webkit-text-fill-color:currentColor}#about h3{margin:18px 0 6px;font-size:1.02rem;font-weight:800}#about p{margin:0}#about ul{margin:0;padding-left:20px;list-style:disc}#about li{display:list-item;margin:5px 0;font-size:1rem;font-weight:500;line-height:1.5}#about a{color:#7fdcff}
html[lang=en] #about article:not([lang=en]),html[lang=fr] #about article:not([lang=fr]),html[lang=pl] #about article:not([lang=pl]){display:none}
#about-x{position:sticky;top:10px;float:right;margin:10px 10px 0 0;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:inherit;font:700 18px/1 system-ui;cursor:pointer}
body.day #about{background:#fffaf2;color:#2c1f0e;border-color:rgba(80,50,20,.25)}body.day #about a{color:#0067a8}body.day #about-x{background:rgba(80,50,20,.12)}`;
const GAMECSS = `#about-open{position:fixed;z-index:5;left:50%;bottom:max(4px,env(safe-area-inset-bottom));transform:translateX(-50%);min-height:44px;padding:0 18px;border:0;background:none;color:#bbb9d5;font:600 14px/1 'Segoe UI',system-ui,-apple-system,Roboto,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}body.day #about-open{color:#655544}#about-open[hidden]{display:none}#about-share{margin-top:10px;min-height:44px;padding:0 14px;border:0;background:none;color:inherit;font:600 14px/1 inherit;font-family:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}`;
const js = (titles, game) => `<script>(()=>{
const d=document.getElementById('about'),h=document.documentElement,W=${JSON.stringify(Object.fromEntries(L.map(l => [l, { t: titles[l], o: UI[l].open, x: UI[l].close }])))},x=document.getElementById('about-x'),b=[...document.querySelectorAll('[data-about]')];
const show=()=>{d.showModal();d.scrollTop=0},say=()=>{const w=W[h.lang]||W.en;document.title=w.t;x.setAttribute('aria-label',w.x);d.setAttribute('aria-label',w.o);b.forEach(e=>e.dataset.about==='text'?e.textContent=w.o:(e.setAttribute('aria-label',w.o),e.title=w.o))};
x.onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()});for(const k of['keydown','keyup'])d.addEventListener(k,e=>e.stopPropagation());   // the game does not hear the keys
${game ? `// under the game when there is room for it, and always in the Share window
const f=document.getElementById('about-open'),card=document.getElementById('share-card');
if(card){const s=document.createElement('button');s.type='button';s.id='about-share';s.dataset.about='text';card.append(s);b.push(s)}
const room=()=>{const l=document.getElementById('layout');f.hidden=!l||document.body.classList.contains('booting')||l.getBoundingClientRect().bottom>innerHeight-50};
room();addEventListener('resize',()=>setTimeout(room,150));setInterval(room,1000);
` : ''}b.forEach(e=>e.addEventListener('click',show));new MutationObserver(say).observe(h,{attributes:true,attributeFilter:['lang']});say()})()</script>`;
const dialog = (inner, titles, game) => `<style>${CSS}${game ? '\n' + GAMECSS : ''}</style>
${game ? '<button type="button" id="about-open" data-about="text" hidden>Rules and info</button>\n' : ''}<dialog id="about"><button type="button" id="about-x" aria-label="Close">✕</button>
${L.map(l => `<article lang="${l}">${inner(l)}</article>`).join('\n')}
</dialog>
${js(titles, game)}`;

const S = '<!-- about:start (written by scripts/about.mjs) -->', E = '<!-- about:end -->';
const drop = s => s.replace(new RegExp(`${S.replace(/[()/.]/g, '\\$&')}[\\s\\S]*?${E}\\n?`, 'g'), '');
const block = x => `${S}\n${x}\n${E}\n`;
const tag = (s, re, to, f) => { if (!re.test(s)) throw new Error(f + ': ' + re); return s.replace(re, () => to); };
function page(file, { title, desc, head = '', body }) {
  const p = path.join(ROOT, file);
  let s = drop(fs.readFileSync(p, 'utf8'));
  s = tag(s, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`, file);
  s = tag(s, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, file);
  if (head) s = s.replace(/<\/head>|<\/style><\/head>/, m => m === '</head>' ? block(head) + m : '</style>' + block(head) + '</head>');
  if (body) { const i = s.lastIndexOf('</body>'); s = s.slice(0, i) + (s[i - 1] === '\n' ? '' : '\n') + block(body) + s.slice(i); }
  fs.writeFileSync(p, s);
}
const alternates = g => [...L.map(l => `<link rel="alternate" hreflang="${l}" href="${langUrl(g, l)}">`), `<link rel="alternate" hreflang="x-default" href="${rootUrl(g)}">`].join('\n');

for (const g of ids) {
  const titles = Object.fromEntries(L.map(l => [l, full(GAMES[g].text[l][0])]));
  page(g + '.html', { title: titles.en, desc: GAMES[g].text.en[1], head: alternates(g) + '\n' + ld(gameLd(g, 'en', rootUrl(g))),
    body: dialog(l => gameText(g, l) + `<p style="margin-top:18px"><a href="landing.html" target="_top">${UI[l].all}${colon(l)}${BRAND}</a></p>`, titles, true) });
  // the language pages: same words, with links to the other games in that language
  for (const l of L) {
    const file = l + '/' + (g === 'sudoku' ? 'index' : g) + '.html';
    page(file, { title: titles[l], desc: GAMES[g].text[l][1], head: ld(gameLd(g, l, langUrl(g, l))) });
    const p = path.join(ROOT, file);
    let s = fs.readFileSync(p, 'utf8');
    const extra = block(`<style>.about{max-width:640px;margin:36px auto 0;text-align:left;line-height:1.55}.about h2{font-size:1.25rem;color:#fff}.about h3{font-size:1.05rem;color:#fff}.about li{margin:5px 0}.about a{display:inline;margin:0;padding:0;background:none;color:#7fdcff;font-weight:600;letter-spacing:0;text-decoration:underline}.about p{margin:6px 0}</style>
<section class="about">${gameText(g, l)}<h3>${UI[l].all}</h3>${list(l, x => x === 'sudoku' ? './' : x + '.html')}</section>`);
    s = s.replace('</main>', () => extra + '</main>');
    fs.writeFileSync(p, s);
  }
}
const homeTitles = Object.fromEntries(L.map(l => [l, BRAND + colon(l) + HOME[l][0]]));
page('landing.html', { title: homeTitles.en, desc: HOME.en[1], head: ld(homeLd), body: dialog(homeText, homeTitles, false) });
page('index.html', { title: full(GAMES.sudoku.text.en[0]), desc: GAMES.sudoku.text.en[1], head: ld(homeLd),
  body: `<style>.about{max-width:640px;padding:0 16px;line-height:1.55}</style>\n<main class="about">${homeText('en').replace(/h2>/g, 'h1>').replace(/h3>/g, 'h2>')}</main>` });

const alt = g => L.map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${langUrl(g, l)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${rootUrl(g)}"/>`;
const row = (loc, x = '') => `  <url><loc>${loc}</loc>${x}</url>`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${row(SITE + 'landing.html')}
${ids.flatMap(g => [rootUrl(g), ...L.map(l => langUrl(g, l))].map(u => row(u, alt(g)))).join('\n')}
</urlset>
`);
