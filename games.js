// games.js — everything 2048 and Minesweeper share, made to look and behave like sudoku.html:
// header, languages, theme, sound, scores with a nickname, statistics, Daily Challenge, calendar, sharing, fit to screen.
//
// A page first sets `GAME` (see 2048.html), then loads this file, then its own rules, and ends with startKit(rules).
// `rules` = { begin(seed, daily), save(), restore(data, seed, daily), pause(on), relabel() }.
// The language, theme, sound and nickname are the ones chosen in Sudoku (same localStorage keys). Scores are only ever added.
'use strict';

const PRE = GAME.pre;                       // prefix of every key of this game in localStorage
const byId = id => document.getElementById(id);
const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch (_) { return false; } };
const isTouch = matchMedia('(pointer: coarse)').matches;

// ══════════════════════════════════════════════════════════════
// LANGUAGE
// ══════════════════════════════════════════════════════════════
const NBSP = '\u00a0';
const plPlural = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? few : many;
const I18N = {
  en: {
    newLabel: "NEW",
    scoreSaveError: "Unable to save locally. Previous scores are unchanged.",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    daily: "Daily",
    dailyChallenge: "Daily Challenge",
    newGame: "New Game",
    theme: "Toggle theme",
    language: "Language",
    time: "Time",
    best: "Best",
    sbTitle: "Leaderboard",
    sbPlayer: "Player",
    sbTime: "Time",
    won: "You Won!",
    lost: "Game Over",
    yourName: "Your name",
    save: "Save score",
    anonymous: "Anonymous",
    savedTop: n => '✓ Saved — you are #' + n + '!',
    savedRank: n => '✓ Saved — rank #' + n,
    play: "Play",
    resume: "Resume",
    replay: "Play again",
    allGames: "All games",
    calendar: "Calendar",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    weekdays: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],
    dayBoard: label => label + ': see the leaderboard',
    dayEmpty: "No scores for this day.",
    dayDone: (label, today) => label + ', completed' + (today ? ' (today)' : ''),
    dayToday: label => label + ', today: play the daily challenge',
    pause: "Pause",
    paused: "Paused",
    resumeGame: "Resume",
    soundOn: "Sound on",
    soundOff: "Sound off",
    latePuzzle: "Just for fun: not counted in rankings or your streak.",
    statWon: "Games won",
    statAvg: "Average",
    statBest: "Best",
    streak: n => n + '-day streak',
    streakNone: "Play today to start a streak",
    monthCount: (n, total) => n + ' of ' + total + ' this month',
    subWorld: "Best score per player",
    close: "Close",
    lbLevels: "Difficulty",
    share: "Share",
    shareFb: "Share on Facebook",
    shareMs: "Share on Messenger",
    shareWa: "Share on WhatsApp",
    shareCopy: "Copy link",
    shareCopied: "Link copied!",
    shareManual: "Copy the link below",
    shareMsCopied: "Link copied. Paste it in Messenger.",
    shareMsMissing: "Couldn't open Messenger. Link copied.",
    inviteBravo: "🏆 Well done!",
    inviteText: "Challenge your friends!",
    tabLocal: "This device",
    tabWorld: "Worldwide",
    refresh: "Refresh",
    olLoading: "Loading the worldwide ranking…",
    olEmpty: "No online scores yet.<br>Be the first!",
    olOffline: "You are offline — the worldwide ranking is unavailable. The game itself still works.",
    olError: "The online ranking is unavailable right now. Try again in a moment.",
    olPlaying: n => 'Playing as ' + n + '  ✎',
    olNoNick: "Choose a nickname  ✎",
    nickTitle: "Your nickname",
    cancel: "Cancel",
    saveNick: "Save",
    nickYes: "Yes",
    nickChange: "Change",
    nickSame: n => '“' + n + '” already exists. Is it you?',
  },
  fr: {
    newLabel: "NOUVEAU",
    scoreSaveError: "Enregistrement local impossible. Vos scores précédents sont conservés.",
    easy: "Facile",
    medium: "Moyen",
    hard: "Expert",
    daily: "Défi du jour",
    dailyChallenge: "Défi du jour",
    newGame: "Nouvelle partie",
    theme: "Changer de thème",
    language: "Langue",
    time: "Temps",
    best: "Record",
    sbTitle: "Classement",
    sbPlayer: "Joueur",
    sbTime: "Temps",
    won: "Victoire\u00a0!",
    lost: "Perdu\u00a0!",
    yourName: "Votre nom",
    save: "Enregistrer",
    anonymous: "Anonyme",
    savedTop: n => '✓ Enregistré — vous êtes n°' + n + NBSP + '!',
    savedRank: n => '✓ Enregistré — rang n°' + n,
    play: "Jouer",
    resume: "Continuer",
    replay: "Rejouer",
    allGames: "Tous les jeux",
    calendar: "Calendrier",
    prevMonth: "Mois précédent",
    nextMonth: "Mois suivant",
    weekdays: ["Dim","Lun","Mar","Mer","Jeu","Ven","Sam"],
    dayBoard: label => label + NBSP + ': voir le classement',
    dayEmpty: "Aucun score pour ce jour.",
    dayDone: (label, today) => label + ', terminé' + (today ? ' (aujourd’hui)' : ''),
    dayToday: label => label + ', aujourd’hui' + NBSP + ': jouer le défi',
    pause: "Pause",
    paused: "En pause",
    resumeGame: "Reprendre",
    soundOn: "Son activé",
    soundOff: "Son coupé",
    latePuzzle: "Pour le plaisir\u00a0: ne compte ni au classement ni dans votre série.",
    statWon: "Gagnées",
    statAvg: "Moyenne",
    statBest: "Record",
    streak: n => n + (n > 1 ? ' jours' : ' jour') + ' de suite',
    streakNone: "Jouez aujourd’hui pour démarrer une série",
    monthCount: (n, total) => n + ' sur ' + total + ' ce mois-ci',
    subWorld: "Meilleur score par joueur",
    close: "Fermer",
    lbLevels: "Difficulté",
    share: "Partager",
    shareFb: "Partager sur Facebook",
    shareMs: "Partager sur Messenger",
    shareWa: "Partager sur WhatsApp",
    shareCopy: "Copier le lien",
    shareCopied: "Lien copié\u00a0!",
    shareManual: "Copiez le lien ci-dessous",
    shareMsCopied: "Lien copié. Colle-le dans Messenger.",
    shareMsMissing: "Impossible d'ouvrir Messenger. Lien copié.",
    inviteBravo: "🏆 Bravo\u00a0!",
    inviteText: "Défie tes amis\u00a0!",
    tabLocal: "Cet appareil",
    tabWorld: "Monde",
    refresh: "Actualiser",
    olLoading: "Chargement du classement mondial…",
    olEmpty: "Aucun score en ligne pour l’instant.<br>Soyez le premier\u00a0!",
    olOffline: "Vous êtes hors ligne — le classement mondial est indisponible. Le jeu reste jouable.",
    olError: "Le classement en ligne est indisponible pour le moment. Réessayez dans un instant.",
    olPlaying: n => 'Pseudo' + NBSP + ': ' + n + '  ✎',
    olNoNick: "Choisir un pseudo  ✎",
    nickTitle: "Votre pseudo",
    cancel: "Annuler",
    saveNick: "Enregistrer",
    nickYes: "Oui",
    nickChange: "Changer",
    nickSame: n => n + ' existe déjà. C’est toi' + NBSP + '?',
  },
  pl: {
    newLabel: "NOWOŚĆ",
    scoreSaveError: "Nie udało się zapisać wyniku na urządzeniu. Poprzednie wyniki pozostały bez zmian.",
    easy: "Łatwy",
    medium: "Średni",
    hard: "Ekspert",
    daily: "Wyzwanie dnia",
    dailyChallenge: "Wyzwanie dnia",
    newGame: "Nowa gra",
    theme: "Zmień motyw",
    language: "Język",
    time: "Czas",
    best: "Rekord",
    sbTitle: "Ranking",
    sbPlayer: "Gracz",
    sbTime: "Czas",
    won: "Wygrana!",
    lost: "Koniec gry",
    yourName: "Twoja nazwa",
    save: "Zapisz wynik",
    anonymous: "Anonim",
    savedTop: n => '✓ Zapisano — jesteś #' + n + '!',
    savedRank: n => '✓ Zapisano — miejsce #' + n,
    play: "Graj",
    resume: "Kontynuuj",
    replay: "Zagraj ponownie",
    allGames: "Wszystkie gry",
    calendar: "Kalendarz",
    prevMonth: "Poprzedni miesiąc",
    nextMonth: "Następny miesiąc",
    weekdays: ["Nd","Pn","Wt","Śr","Cz","Pt","So"],
    dayBoard: label => label + ': zobacz ranking',
    dayEmpty: "Brak wyników z tego dnia.",
    dayDone: (label, today) => label + ', ukończone' + (today ? ' (dziś)' : ''),
    dayToday: label => label + ', dziś: zagraj w wyzwanie dnia',
    pause: "Pauza",
    paused: "Pauza",
    resumeGame: "Wznów",
    soundOn: "Dźwięk włączony",
    soundOff: "Dźwięk wyłączony",
    latePuzzle: "Dla zabawy: nie liczy się do rankingu ani do serii.",
    statWon: "Wygrane",
    statAvg: "Średnia",
    statBest: "Rekord",
    streak: n => n + (n === 1 ? ' dzień' : ' dni') + ' z rzędu',
    streakNone: "Zagraj dziś, aby rozpocząć serię",
    monthCount: (n, total) => n + ' z ' + total + ' w tym miesiącu',
    subWorld: "Najlepszy wynik każdego gracza",
    close: "Zamknij",
    lbLevels: "Poziom trudności",
    share: "Udostępnij",
    shareFb: "Udostępnij na Facebooku",
    shareMs: "Udostępnij w Messengerze",
    shareWa: "Udostępnij na WhatsAppie",
    shareCopy: "Kopiuj link",
    shareCopied: "Link skopiowany!",
    shareManual: "Skopiuj poniższy link",
    shareMsCopied: "Link skopiowany. Wklej go w Messengerze.",
    shareMsMissing: "Nie udało się otworzyć Messengera. Link skopiowany.",
    inviteBravo: "🏆 Brawo!",
    inviteText: "Rzuć wyzwanie znajomym!",
    tabLocal: "To urządzenie",
    tabWorld: "Świat",
    refresh: "Odśwież",
    olLoading: "Ładowanie rankingu światowego…",
    olEmpty: "Nie ma jeszcze wyników online.<br>Bądź pierwszy!",
    olOffline: "Jesteś offline — ranking światowy jest niedostępny. Gra nadal działa.",
    olError: "Ranking online jest teraz niedostępny. Spróbuj ponownie za chwilę.",
    olPlaying: n => 'Gracz: ' + n + '  ✎',
    olNoNick: "Wybierz pseudonim  ✎",
    nickTitle: "Twój pseudonim",
    cancel: "Anuluj",
    saveNick: "Zapisz",
    nickYes: "Tak",
    nickChange: "Zmień",
    nickSame: n => '„' + n + '” już istnieje. To ty?',
  },
};
const OWN = {
  en: {
    stars: 'Stars', bravo: 'Bravo!', sharePiano: (v, song, what) => 'I scored ' + v + ' out of 10,000 on ' + song + ' (' + what + ') on the piano. Can you beat me?',
    score: 'Score', topTile: 'Best tile', goal: 'Goal', goalDone: n => `Daily Challenge complete: you reached ${n}! Keep going for a better score.`, goalMissed: n => `The goal was ${n}. Try again!`, goalAim: n => `Reach ${n} to win today’s star`, minesLeft: 'Mines', targets: 'Targets', streakNow: 'Streak', free: 'Free play', flags: 'Flags', keepGoing: 'Keep going', finish: 'Finish', retry: 'Try again',
    sbEmpty: 'No scores yet.<br>Finish a game to get on the board!', games: 'Games', newRecord: 'New record!', over: 'Game over',
    overMsg: (v, tile) => 'Score: ' + v + '  ·  Top tile: ' + tile, reached: 'You reached 2048!', winTime: time => 'Time: ' + time,
    boom: 'You hit a mine.', playPast: 'Play this day', nickHelp: 'Shown in the rankings (14 characters max).',
    tag: { g2048: '2048 · Daily challenge', mines: 'Minesweeper · Daily challenge', flux: 'Spectrum Flux · Daily challenge', piano: 'Piano · Daily challenge', ttt: 'Tic-Tac-Toe' }, name: { g2048: '2048', mines: 'MINES', flux: 'SPECTRUM', ttt: 'TIC-TAC\nTOE', piano: 'PIANO' }, full: { g2048: '2048', mines: 'Minesweeper', flux: 'Spectrum Flux', ttt: 'Tic-Tac-Toe', piano: 'Piano' },
    shareDesc: 'Free. A new Daily Challenge every day.', shareWaMsg: ['Come and lose, it’s free.', 'The rematch is free too.'],
    winsMsg: n => n + (n === 1 ? ' win' : ' wins') + ' in a row', shareWins: (v, what) => 'I won ' + v + ' in a row at Tic-Tac-Toe (' + what + '). Can you beat me?',
    shareScore: (v, day) => 'I scored ' + v + ' in 2048' + (day ? ' (Daily Challenge, ' + day + ')' : '') + '. Can you beat me?',
    shareTime: (v, what) => 'I solved ' + mine('full') + ' (' + what + ') in ' + v + '. Can you beat me?',
    boardName: { g2048: '2048 board', mines: 'Minefield', flux: 'Grid of pipes', ttt: 'Tic-tac-toe board', piano: 'Piano keys' },
  },
  fr: {
    stars: 'Étoiles', bravo: 'Bravo' + NBSP + '!', sharePiano: (v, song, what) => 'J’ai fait ' + v + ' sur 10 000 au piano avec ' + song + ' (' + what + '). Tu fais mieux' + NBSP + '?',
    score: 'Score', topTile: 'Tuile record', goal: 'Objectif', goalDone: n => `Défi du jour réussi${NBSP}: vous avez atteint ${n}${NBSP}! Continuez pour un meilleur score.`, goalMissed: n => `L’objectif était ${n}. Réessayez${NBSP}!`, goalAim: n => `Atteignez ${n} pour gagner l’étoile du jour`, minesLeft: 'Mines', targets: 'Cibles', streakNow: 'Série', free: 'Partie libre', flags: 'Drapeaux', keepGoing: 'Continuer', finish: 'Terminer', retry: 'Réessayer',
    sbEmpty: 'Aucun score pour l’instant.<br>Terminez une partie pour entrer au classement' + NBSP + '!', games: 'Parties', newRecord: 'Nouveau record' + NBSP + '!', over: 'Partie terminée',
    overMsg: (v, tile) => 'Score' + NBSP + ': ' + v + '  ·  Tuile max' + NBSP + ': ' + tile, reached: 'Vous avez atteint 2048' + NBSP + '!', winTime: time => 'Temps' + NBSP + ': ' + time,
    boom: 'Vous avez touché une mine.', playPast: 'Jouer ce jour', nickHelp: 'Affiché dans les classements (14 caractères max).',
    tag: { g2048: '2048 · Défi du jour', mines: 'Démineur · Défi du jour', flux: 'Spectrum Flux · Défi du jour', piano: 'Piano · Défi du jour', ttt: 'Morpion' }, name: { g2048: '2048', mines: 'DÉMINEUR', flux: 'SPECTRUM', ttt: 'MORPION', piano: 'PIANO' }, full: { g2048: '2048', mines: 'Démineur', flux: 'Spectrum Flux', ttt: 'Morpion', piano: 'Piano' },
    shareDesc: 'Gratuit. Un nouveau défi chaque jour.', shareWaMsg: ['Viens perdre, c’est gratuit.', 'La revanche est gratuite aussi.'],
    winsMsg: n => n + (n > 1 ? ' victoires' : ' victoire') + ' de suite', shareWins: (v, what) => 'J’ai gagné ' + v + ' fois de suite au Morpion (' + what + '). Tu fais mieux' + NBSP + '?',
    shareScore: (v, day) => 'J’ai fait ' + v + ' points à 2048' + (day ? ' (Défi du jour, ' + day + ')' : '') + '. Tu fais mieux' + NBSP + '?',
    shareTime: (v, what) => 'J’ai terminé ' + (GAME.id === 'mines' ? 'le ' : '') + mine('full') + ' (' + what + ') en ' + v + '. Tu fais mieux' + NBSP + '?',
    boardName: { g2048: 'Grille de 2048', mines: 'Champ de mines', flux: 'Grille de tuyaux', ttt: 'Grille de morpion', piano: 'Touches de piano' },
  },
  pl: {
    stars: 'Gwiazdki', bravo: 'Brawo!', sharePiano: (v, song, what) => 'Mój wynik na pianinie: ' + v + ' na 10 000, ' + song + ' (' + what + '). Dasz radę więcej?',
    score: 'Wynik', topTile: 'Rekord kafelka', goal: 'Cel', goalDone: n => `Wyzwanie dnia ukończone: masz ${n}! Graj dalej po lepszy wynik.`, goalMissed: n => `Celem było ${n}. Spróbuj ponownie!`, goalAim: n => `Zdobądź ${n}, aby wygrać gwiazdkę dnia`, minesLeft: 'Miny', targets: 'Cele', streakNow: 'Seria', free: 'Gra dowolna', flags: 'Flagi', keepGoing: 'Graj dalej', finish: 'Zakończ', retry: 'Spróbuj ponownie',
    sbEmpty: 'Brak wyników.<br>Ukończ grę, aby trafić do rankingu!', games: 'Gry', newRecord: 'Nowy rekord!', over: 'Koniec gry',
    overMsg: (v, tile) => 'Wynik: ' + v + '  ·  Maks. kafelek: ' + tile, reached: 'Masz 2048!', winTime: time => 'Czas: ' + time,
    boom: 'Trafiono na minę.', playPast: 'Zagraj w ten dzień', nickHelp: 'Wyświetlany w rankingach (maks. 14 znaków).',
    tag: { g2048: '2048 · Wyzwanie dnia', mines: 'Saper · Wyzwanie dnia', flux: 'Spectrum Flux · Wyzwanie dnia', piano: 'Pianino · Wyzwanie dnia', ttt: 'Kółko i krzyżyk' }, name: { g2048: '2048', mines: 'SAPER', flux: 'SPECTRUM', ttt: 'KÓŁKO I\nKRZYŻYK', piano: 'PIANINO' }, full: { g2048: '2048', mines: 'Saper', flux: 'Spectrum Flux', ttt: 'Kółko i krzyżyk', piano: 'Pianino' },
    shareDesc: 'Za darmo. Codziennie nowe wyzwanie.', shareWaMsg: ['Chodź przegrać, to nic nie kosztuje.', 'Rewanż też jest za darmo.'],
    winsMsg: n => 'Wygrane z rzędu: ' + n, shareWins: (v, what) => 'Kółko i krzyżyk (' + what + '): wygrane z rzędu: ' + v + '. Dasz radę więcej?',
    shareScore: (v, day) => 'Mój wynik w 2048' + (day ? ' (Wyzwanie dnia, ' + day + ')' : '') + ' to ' + v + '. Dasz radę więcej?',
    shareTime: (v, what) => mine('full') + ' (' + what + '): mój czas to ' + v + '. Dasz radę szybciej?',
    boardName: { g2048: 'Plansza 2048', mines: 'Pole minowe', flux: 'Plansza z rurami', ttt: 'Plansza do gry', piano: 'Klawisze pianina' },
  },
};
const LANGS = Object.keys(I18N);
let lang = [new URLSearchParams(location.search).get('lang'), read('sudoku-lang'), (navigator.language || '').slice(0, 2), 'en'].find(l => LANGS.includes(l));
function t(key) { const own = GAME.words?.[lang][key] ?? OWN[lang][key]; return own === undefined ? I18N[lang][key] : own; }
const mine = key => t(key)[GAME.id];        // the texts that differ from one game to the other

// ══════════════════════════════════════════════════════════════
// PAGE
// ══════════════════════════════════════════════════════════════
const HAS_DAILY = GAME.daily !== false;    // Tic-Tac-Toe has no Daily Challenge, so no calendar either
const LEVELS = GAME.levels;                 // rankings of the normal games; 'daily' comes on top
const SHARE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
const levelText = l => l === 'daily' ? 'daily' : l;
document.body.insertAdjacentHTML('afterbegin', `
<div id="layout"><div id="container">
  <div id="header">
    <div class="hd-row hd-id">
      <a id="logo-link" href="landing.html" data-i18n-title="allGames" data-i18n-aria="allGames"><h1></h1></a>
      <div class="hd-tools">
        <div class="hd-group">
          <button type="button" id="lb-open" class="icon-btn lb-btn" aria-haspopup="dialog" data-i18n-aria="sbTitle"><span class="lb-ico" aria-hidden="true">🏆</span> <span class="lb-text" data-i18n="sbTitle"></span></button>
          <button type="button" id="share-open" class="icon-btn lb-btn" aria-haspopup="dialog" data-i18n-aria="share">${SHARE_ICON} <span class="lb-text" data-i18n="share"></span></button>
          <button type="button" id="add-icon" class="icon-btn lb-btn" aria-label="Add the icon to your phone" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2.5H8a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V13M10.5 18.5h3M19 3v7M15.5 6.5h7"/></svg></button>
        </div>
        <div class="hd-group">
          <button type="button" id="me-btn" class="icon-btn lb-btn" aria-haspopup="dialog" data-i18n-title="nickTitle"><span id="me-name"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 0l.500.500a2.100 2.100 0 0 1 0 3L8.500 19 4 20z"/></svg></button>
          <button type="button" class="icon-btn theme-toggle" data-i18n-title="theme" data-i18n-aria="theme">☀️</button>
        </div>
      </div>
    </div>
    <div class="hd-row hd-play">
      ${LEVELS.length > 1 ? `<div id="diff-btns" role="group" data-i18n-aria="lbLevels">${LEVELS.map(l => `<button class="diff-btn" data-diff="${l}" data-i18n="${l}"></button>`).join('')}</div>` : ''}
      <div class="daily-group"${HAS_DAILY ? '' : ' hidden'}>
        <button type="button" class="icon-btn" id="home-btn" data-i18n-title="calendar" data-i18n-aria="calendar">📅</button>
        <button class="diff-btn daily-btn" id="daily-btn" data-i18n="dailyChallenge"></button>
      </div>
      <button id="newbtn" data-i18n="newGame"></button>
    </div>
  </div>
  <div id="game-bar">
    <div id="stats">
      ${GAME.timed ? `<button type="button" class="sbox" id="pause-btn" disabled><span class="slabel" data-i18n="time"></span><span class="sval"><span id="timer-el">0:00</span><svg class="pause-ico" viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0h3.4v12H0zM6.6 0H10v12H6.6z"/></svg></span></button>`
        : `<div class="sbox"><div class="slabel" data-i18n="${GAME.label || 'score'}"></div><div class="sval" id="score-el">0</div></div>`}
      <div class="sbox"><div class="slabel" id="best-label"></div><div class="sval" id="best-el"></div></div>
      <div class="sbox"><div class="slabel" data-i18n="${GAME.third}"></div><div class="sval" id="third-el"></div></div>
    </div>
    <button type="button" id="sound-btn">🔊</button>
  </div>
  <div id="board-wrap">
    <div id="board" role="grid"></div>
    <canvas id="splat" width="480" height="480"></canvas>
    <div id="pause-cover" hidden><div data-i18n="paused"></div><button type="button" class="ov-btn" id="pause-resume" data-i18n="resumeGame"></button></div>
    <div id="overlay">
      <div id="ov-title"></div>
      <div id="ov-msg"></div>
      <form id="ov-form" autocomplete="off">
        <input id="ov-name" type="text" maxlength="14" autocapitalize="words" enterkeyhint="done">
        <button type="submit" class="ov-btn" data-i18n="save"></button>
      </form>
      <div id="ov-saved" role="status" aria-live="polite"></div>
      <div class="ov-btns">
        <button class="ov-btn ghost" id="ov-scores" data-i18n="sbTitle"></button>
        <button class="ov-btn ghost" id="ov-finish" data-i18n="finish" hidden></button>
        <button class="ov-btn" id="ov-newgame"></button>
      </div>
      <div id="ov-invite">
        <div id="ov-invite-text"><b data-i18n="inviteBravo"></b> <span data-i18n="inviteText"></span></div>
        <button type="button" class="ov-btn ghost" id="ov-share">${SHARE_ICON} <span data-i18n="share"></span></button>
      </div>
    </div>
  </div>
  ${GAME.flags ? `<div id="pad"><button type="button" class="cand-btn" id="flag-toggle" aria-pressed="false"><span class="cand-ico" aria-hidden="true">🚩</span><span class="cand-label" data-i18n="flags"></span><span class="cand-box" aria-hidden="true">✓</span></button></div>` : ''}
  ${GAME.pad ? `<div id="pad">${GAME.pad}</div>` : ''}
</div></div>
<div id="cal-modal" class="modal" hidden>
<div id="home" role="dialog" aria-modal="true" aria-labelledby="home-title" tabindex="-1">
  <button type="button" class="icon-btn" id="home-nick" data-i18n-title="nickTitle" title="Your nickname" hidden>👤</button>
  <button type="button" id="home-close" data-i18n-aria="close" data-i18n-title="close" title="Close" aria-label="Close">&#10005;</button>

  <div id="home-hero">
    <div class="home-date">
      <h2 id="home-title"><span id="home-year"></span><span id="home-month"></span></h2>
      <p class="home-tag" data-i18n="homeTag">Sudoku · Daily challenge</p>
      <p id="home-streak"></p>
    </div>
    <div id="home-trophy-wrap">
      <div class="home-halo"></div>
      <svg id="home-trophy" viewBox="0 0 160 160" aria-hidden="true">
        <defs>
          <linearGradient id="hm-fill" gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="8">
            <stop id="hm-f0" offset="0" stop-color="#ff9a00"/>
            <stop id="hm-f1" offset="0" stop-color="#ffcc00"/>
            <stop id="hm-f2" offset="0" style="stop-color:var(--hm-dim-a)"/>
            <stop id="hm-f3" offset="1" style="stop-color:var(--hm-dim-b)"/>
          </linearGradient>
        </defs>
        <g stroke-linejoin="round" stroke-linecap="round">
          <path d="M44 18h72v20q0 62-36 74q-36-12-36-74V18Z" fill="url(#hm-fill)" style="stroke:var(--hm-rim)" stroke-width="2"/>
          <path d="M45 30H30c-8 0-12 6-12 12 0 16 12 26 28 28M115 30h15c8 0 12 6 12 12 0 16-12 26-28 28" fill="none" stroke="url(#hm-fill)" stroke-width="9"/>
          <path d="M72 112h16v30H72z" fill="url(#hm-fill)" style="stroke:var(--hm-rim)" stroke-width="2"/>
        </g>
      </svg>
      <div id="home-count"></div>
    </div>
  </div>

  <div id="home-cal-wrap">
    <button type="button" class="home-arrow prev" id="home-prev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15,4 7,12 15,20"/></svg></button>
    <button type="button" class="home-arrow next" id="home-next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9,4 17,12 9,20"/></svg></button>
    <div id="home-cal">
      <ul id="home-weekdays" aria-hidden="true"></ul>
      <ol id="home-days"></ol>
      <div id="home-actions"><button type="button" id="home-play"></button></div>
    </div>
  </div>

</div>
</div>
<div id="lb-modal" class="modal" hidden>
  <aside id="scoreboard" role="dialog" aria-modal="true" aria-labelledby="sb-title" tabindex="-1">
    <button type="button" id="lb-close" data-i18n-aria="close" data-i18n-title="close">&#10005;</button>
    <div id="sb-title" data-i18n="sbTitle"></div>
    <div id="sb-tabs" role="tablist" hidden>
      <button type="button" role="tab" data-tab="local" data-i18n="tabLocal"></button>
      <button type="button" role="tab" data-tab="world" data-i18n="tabWorld"></button>
    </div>
    <div id="sb-levels" role="tablist" data-i18n-aria="lbLevels">${[...LEVELS, ...(HAS_DAILY ? ['daily'] : [])].map(l => `<button type="button" role="tab" class="lb-lvl${l === 'daily' ? ' daily-lvl' : ''}" data-level="${l}" data-i18n="${l}"></button>`).join('')}</div>
    <div id="sb-mode"><div id="sb-sub" data-i18n="subWorld"></div><div id="sb-date"></div></div>
    <dl id="sb-stats" hidden></dl>
    <div id="sb-past" hidden><button type="button" class="ov-btn" id="sb-play-past" data-i18n="playPast"></button><p data-i18n="latePuzzle"></p></div>
    <div id="lb-scroll">
      <div id="sb-head"><span>#</span><span data-i18n="sbPlayer"></span><span data-i18n="${GAME.timed ? 'sbTime' : GAME.label || 'score'}"></span>${GAME.tile ? '<span>Max</span>' : ''}</div>
      <ol id="sb-list"></ol>
      <div id="sb-empty"></div>
    </div>
    <div id="ol-foot">
      <button type="button" id="ol-nick" class="ol-link"></button>
      <button type="button" id="ol-refresh" class="ol-link" data-i18n="refresh" hidden></button>
    </div>
  </aside>
</div>
<div id="share-modal" class="modal" hidden>
  <div id="share-card" role="dialog" aria-modal="true" aria-labelledby="share-title" tabindex="-1">
    <button type="button" id="share-close" data-i18n-aria="close" data-i18n-title="close" title="Close" aria-label="Close">&#10005;</button>
    <img id="share-logo" width="150" height="150" alt="" decoding="async">
    <div id="share-title" data-i18n="shareTitle">Wobble Brain Games</div>
    <div id="share-desc" data-i18n="shareDesc">Free Sudoku. Daily challenges. Global leaderboard.</div>
    <div id="share-btns">
      <a id="share-fb" class="share-btn" href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fplay.wobble-lab.com%2Fen%2F" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/></svg> <span data-i18n="shareFb">Share on Facebook</span></a>
      <a id="share-ms" class="share-btn" href="https://www.messenger.com/" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M.001 11.639C.001 4.949 5.241 0 12.001 0S24 4.95 24 11.639c0 6.689-5.24 11.638-12 11.638-1.21 0-2.38-.16-3.47-.46a.96.96 0 00-.64.05l-2.39 1.05a.96.96 0 01-1.35-.85l-.07-2.14a.97.97 0 00-.32-.68A11.39 11.389 0 01.002 11.64zm8.32-2.19l-3.52 5.6c-.35.53.32 1.139.82.75l3.79-2.87c.26-.2.6-.2.87 0l2.8 2.1c.84.63 2.04.4 2.6-.48l3.52-5.6c.35-.53-.32-1.13-.82-.75l-3.79 2.87c-.25.2-.6.2-.86 0l-2.8-2.1a1.8 1.8 0 00-2.61.48z"/></svg> <span data-i18n="shareMs">Share on Messenger</span></a>
      <a id="share-wa" class="share-btn" href="https://api.whatsapp.com/send" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg> <span data-i18n="shareWa">Share on WhatsApp</span></a>
      <button type="button" id="share-copy" class="share-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> <span data-i18n="shareCopy">Copy link</span></button>
    </div>
    <input id="share-manual" type="text" readonly data-i18n-aria="shareCopy" aria-label="Copy link">
    <div id="share-status" role="status" aria-live="polite"></div>
  </div>
</div>
<div id="nick-modal" class="modal" hidden>
  <form id="nick-form" class="modal-card" role="dialog" aria-modal="true" aria-labelledby="nick-title" autocomplete="off">
    <div class="nick-head">
      <h3 id="nick-title" data-i18n="nickTitle">Your nickname</h3>
      <div class="lang-toggle" role="group" data-i18n-aria="language" aria-label="Language"><button type="button" data-lang="en">EN</button><button type="button" data-lang="fr">FR</button><button type="button" data-lang="pl">PL</button></div>
    </div>
    <input id="nick-input" type="text" maxlength="14" autocapitalize="words" enterkeyhint="done" data-i18n-aria="nickTitle">
    <p id="nick-help" data-i18n="nickHelp"></p>
    <div id="nick-same" role="status" hidden>
      <p></p>
      <div class="modal-btns">
        <button type="button" class="ov-btn ghost" id="nick-yes" data-i18n="nickYes">Yes</button>
        <button type="button" class="ov-btn" id="nick-change" data-i18n="nickChange">Change</button>
      </div>
    </div>
    <div class="modal-btns" id="nick-btns">
      <button type="button" class="ov-btn ghost" id="nick-cancel" data-i18n="cancel">Cancel</button>
      <button type="submit" class="ov-btn" id="nick-save" data-i18n="saveNick">Save</button>
    </div>
  </form>
</div>
`);

const boardEl = byId('board'), boardWrap = byId('board-wrap'), canvas = byId('splat'), ctx = canvas.getContext('2d');
const overlay = byId('overlay'), ovName = byId('ov-name'), bestEl = byId('best-el'), thirdEl = byId('third-el');
boardWrap.classList.add(GAME.id);
byId('scoreboard').classList.add(GAME.tile ? 'points' : 'timed');

// ══════════════════════════════════════════════════════════════
// HELPERS (same code as Sudoku)
// ══════════════════════════════════════════════════════════════
function buzz(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) {} }
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function strToSeed(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}
function getDailyDateStr() {
  return new Date().toISOString().slice(0, 10);
}
function fmtTime(s) {
  const m   = Math.floor(s / 60);
  const sec = s % 60;
  return m + ':' + String(sec).padStart(2, '0');
}
function fmtDay(day, style = 'long') {   // 'YYYY-MM-DD' → "21 December", or "21 Dec"
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: style, timeZone: 'UTC' }).format(new Date(day + 'T00:00:00Z'));
}
function fmtWhen(ts, now = Date.now()) {
  const d = new Date(ts), n = new Date(now);
  const midnight = x => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.max(0, Math.round((midnight(n) - midnight(d)) / 86400000));
  if (days <= 1) {
    const word = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-days, 'day');
    return word[0].toLocaleUpperCase(lang) + word.slice(1) + ', ' + d.toLocaleTimeString(lang === 'en' ? 'en-GB' : lang, { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short', year: 'numeric' });
}
const NEW_ENTRY_MS = 48 * 3600 * 1000;   // how long an entry keeps its NEW badge
const fmtValue = v => GAME.timed ? fmtTime(v) : v.toLocaleString(lang === 'en' ? 'en-GB' : lang);
const better = (a, b) => GAME.timed ? a < b : a > b;

// ══════════════════════════════════════════════════════════════
// GAME IN PROGRESS
// ══════════════════════════════════════════════════════════════
let rules;                      // the page's own game
let level = LEVELS.includes(read(PRE + 'level')) ? read(PRE + 'level') : LEVELS[0];
let dailyMode = false, dailyDate = null, lateDay = null, gameSeed = 0;
let playing = false;            // a first move was made and the game is not over
let over = false;
let pendingScore = null, ovInfo = null, sbHighlight = null;
let timerSecs = 0, timerIv = null, paused = false;

const dailySeed = day => strToSeed(PRE + 'daily-' + day);
const modeNow = () => dailyMode ? 'daily' : level;
const dailyKey = (day, suffix) => PRE + 'daily-' + day + '-' + suffix;
// Records made before this version keep counting: they are read and written under their old names
const levelBestKey = l => (GAME.oldBest || {})[l] || PRE + 'best-' + l;
const bestKeyNow = () => lateDay ? PRE + 'late-' + lateDay : dailyMode ? dailyKey(dailyDate, 'best') : levelBestKey(level);

function setup(seed) {
  over = playing = false;
  pendingScore = ovInfo = null;
  gameSeed = seed;
  setPaused(false);
  stopTimer();
  timerSecs = 0;
  clearSplatTimers();
  ctx.clearRect(0, 0, 480, 480);
  canvas.style.cssText = '';
  overlay.classList.remove('on', 'win');
  document.querySelectorAll('#diff-btns .diff-btn').forEach(b => b.classList.toggle('active', !dailyMode && !lateDay && b.dataset.diff === level));
  updateDailyBtn();
  updateTimer();
  updateBest();
}
function clearProgress() { try { localStorage.removeItem(PRE + 'progress'); } catch (_) { /* storage blocked */ } }

// `late`: a past Daily, played for fun
function newGame(late = null, seed = Math.floor(Math.random() * 4294967296)) {
  leaveGame();
  clearProgress();
  dailyMode = false;
  lateDay = late;
  setup(late ? dailySeed(late) : seed);
  rules.begin(gameSeed, !!late);
  fitScreen();
}
function startDaily() {
  leaveGame();
  clearProgress();
  dailyMode = true;
  lateDay = null;
  dailyDate = getDailyDateStr();
  setup(dailySeed(dailyDate));
  rules.begin(gameSeed, true);
  fitScreen();
}
// A 2048 game left before its end still counts, as long as the player's nickname is known
function leaveGame() {
  const left = !over && playing && !lateDay && rules.left && rules.left();
  if (!left) return;
  const name = read('sudoku-player-name');
  record(left.value);
  if (name) addScore(scoreKey(modeNow(), dailyDate), name, left.value, left.extra);
}
function moved() {              // the page calls it at each move
  if (playing || over) return;
  playing = true;
  if (GAME.timed) runTimer();
}

function saveProgress() {
  if (!playing || over) return;
  const data = rules.save();
  if (data) write(PRE + 'progress', JSON.stringify({ day: dailyMode ? dailyDate : null, late: lateDay, level, seed: gameSeed, secs: timerSecs, data }));
}
function resumeProgress() {
  try {
    const s = JSON.parse(read(PRE + 'progress'));
    if (!s || !LEVELS.includes(s.level) || !Number.isInteger(s.seed) || !Number.isInteger(s.secs) || s.secs < 0) return false;
    if (s.day && s.day !== getDailyDateStr()) return false;
    level = s.level;
    dailyMode = !!s.day;
    dailyDate = s.day || null;
    lateDay = s.late && /^\d{4}-\d\d-\d\d$/.test(s.late) ? s.late : null;
    setup(s.seed);
    if (!rules.restore(s.data, s.seed, dailyMode || !!lateDay)) { dailyMode = false; lateDay = null; return false; }
    timerSecs = s.secs;
    updateTimer();
    moved();
    return true;
  } catch (_) { return false; }
}
addEventListener('pagehide', saveProgress);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveProgress(); });

// ── clock and pause (Minesweeper only) ──
function runTimer() { if (timerIv || !GAME.timed) return; timerIv = setInterval(() => { timerSecs++; updateTimer(); }, 1000); syncPause(); }
function stopTimer() { clearInterval(timerIv); timerIv = null; syncPause(); }
function updateTimer() { if (GAME.timed) byId('timer-el').textContent = fmtTime(timerSecs); }
function syncPause() {
  const btn = byId('pause-btn');
  if (!btn) return;
  btn.disabled = !timerIv && !paused;
  btn.setAttribute('aria-pressed', String(paused));
  btn.title = t(paused ? 'resumeGame' : 'pause');
}
function setPaused(on) {
  if (on && !timerIv) return;
  const resume = paused && !on;
  paused = on;
  byId('pause-cover').hidden = !on;
  boardEl.inert = on;
  if (on) { stopTimer(); saveProgress(); }
  else if (resume && playing && !over) runTimer();
  syncPause();
}

byId('pause-btn')?.addEventListener('click', () => setPaused(!paused));
byId('pause-resume').addEventListener('click', () => setPaused(false));

// ══════════════════════════════════════════════════════════════
// SCORES (this device)
// ══════════════════════════════════════════════════════════════
const SCORE_SHOW = 10;
const scoreKey = (l, day) => PRE + 'scores-' + (l === 'daily' ? 'daily-' + day : l);
const isScore = s => s && typeof s.value === 'number' && typeof s.id === 'number';
function loadScores(key) {
  try { const list = JSON.parse(read(key)); return Array.isArray(list) ? list.filter(isScore) : []; } catch (_) { return []; }
}
const cmpScore = (a, b) => (GAME.timed ? a.value - b.value : b.value - a.value) || a.id - b.id;
// The ranking has one line per player, with their best score. Every game stays in the saved history
const who = s => String(s.name).trim().toLowerCase();
function bestPerPlayer(list) {
  const seen = new Set();
  return [...list].sort(cmpScore).filter(s => !seen.has(who(s)) && seen.add(who(s)));
}

// Adds one line, never shortens the history and never replaces an unreadable one. Returns { id, rank }, or null if it could not be kept
function addScore(key, name, value, extra) {
  try {
    const history = JSON.parse(read(key) ?? '[]');
    if (!Array.isArray(history)) return null;
    const entry = { id: Date.now(), name, value, extra, date: getDailyDateStr() };
    history.push(entry);
    if (!write(key, JSON.stringify(history))) return null;
    return { id: entry.id, rank: bestPerPlayer(history.filter(isScore)).findIndex(s => who(s) === who(entry)) + 1 };
  } catch (_) { return null; }
}

function loadStats() { try { return JSON.parse(read(PRE + 'stats')) || {}; } catch (_) { return {}; } }
// Statistics and personal best. Returns true for a new record
function record(value) {
  const stats = loadStats(), x = stats[modeNow()] || { n: 0, sum: 0, best: null };
  stats[modeNow()] = { n: x.n + 1, sum: x.sum + value, best: x.best === null || better(value, x.best) ? value : x.best };
  write(PRE + 'stats', JSON.stringify(stats));
  return keepBest(value);
}
function keepBest(value) {
  const key = bestKeyNow(), old = +read(key) || 0;
  if (old && !better(value, old)) return false;
  write(key, value);
  updateBest();
  return true;
}
function updateBest() {
  // a Daily with a goal (2048): the box shows what to reach
  const day = GAME.goal && (lateDay || (dailyMode && dailyDate));
  if (day) {
    byId('best-label').textContent = t('goal') + (lateDay ? ' ' + fmtDay(lateDay, 'short') : '');
    bestEl.textContent = GAME.goal(day) + (read(lateDay ? bestKeyNow() : dailyKey(day, 'done')) ? ' ✓' : '');
    return;
  }
  byId('best-label').textContent = lateDay ? fmtDay(lateDay, 'short') : t('best');
  const best = +read(bestKeyNow()) || 0;
  bestEl.textContent = best ? fmtValue(best) : GAME.timed ? '--:--' : '0';
}

// ── end of a game ──
// 2048: endGame({ value, extra, win }) when no move is left. Minesweeper: the same on a win, endGame(null) on a mine
function endGame(res, delay = 350) {
  over = true;
  playing = false;
  stopTimer();
  clearProgress();
  if (!res) ovInfo = { kind: 'lose' };
  else {
    const beaten = lateDay ? !res.missed && keepBest(res.value) : record(res.value);       // 2048 keeps its record during the game: res.newBest says so
    const newBest = !lateDay && (beaten || !!res.newBest);
    if (!lateDay) pendingScore = { key: scoreKey(modeNow(), dailyDate), value: res.value, extra: res.extra };
    ovInfo = { kind: 'end', ...res, newBest, late: !!lateDay, level: modeNow(), day: dailyMode ? dailyDate : lateDay };
  }
  if (pendingScore && knownName()) saveResult(knownName());
  const star = res && dailyMode && !res.missed && markDone();
  showEnd(delay, star);
}
// The day gets its star in the calendar. Returns true the first time
function markDone() {
  const first = !read(dailyKey(dailyDate, 'done'));
  write(dailyKey(dailyDate, 'done'), '1');
  updateDailyBtn();
  updateBest();
  return first;
}
// 2048 reached, or the goal of the Daily: the player goes on, or stops there
function milestone(delay = 250, goal = 0) {
  ovInfo = { kind: 'reached', goal };
  showEnd(delay, goal && dailyMode && markDone());
}
function showEnd(delay, star) {
  const info = ovInfo;
  setTimeout(() => {
    if (ovInfo !== info) return;   // another game was started meanwhile
    const good = info.kind !== 'lose' && (info.win || info.kind === 'reached');
    overlay.classList.add('on');
    overlay.classList.toggle('win', good);
    renderOverlay();
    const askName = () => { if (pendingScore && ovInfo === info && !typing()) { ovName.focus(); if (!isTouch) ovName.select(); } };
    if (pendingScore) ovName.value = read('sudoku-player-name') || '';
    askName();
    if (star) flyStar(dailyDate).catch(() => {});
    if (good) { playWin(); buzz([40, 60, 40, 60, 160]); }
  }, delay);
}
function renderOverlay() {
  if (!ovInfo) return;
  const { kind } = ovInfo, end = kind === 'end';
  byId('ov-title').textContent = kind === 'reached' ? (ovInfo.goal || '2048') + (lang === 'fr' ? NBSP : '') + '!' : (end && GAME.title && GAME.title(ovInfo)) || t(kind === 'lose' ? 'lost' : ovInfo.win ? 'won' : 'over');
  let html = end && GAME.msg ? GAME.msg(ovInfo) : kind === 'reached' ? (ovInfo.goal ? t('goalDone')(ovInfo.goal) : t('reached')) : kind === 'lose' ? t('boom') : GAME.timed ? t('winTime')(fmtTime(ovInfo.value)) : !GAME.tile ? t('winsMsg')(ovInfo.value) : t('overMsg')(fmtValue(ovInfo.value), ovInfo.extra);
  if (ovInfo.missed) html += '<br><b>' + t('goalMissed')(ovInfo.missed) + '</b>';
  if (ovInfo.newBest) html += '<br><span class="ov-record">★ ' + t('newRecord') + '</span>';
  if (ovInfo.late) html += '<br><small>' + t('latePuzzle') + '</small>';
  byId('ov-msg').innerHTML = html;   // numbers and fixed strings only, no user input
  byId('ov-form').classList.toggle('on', end && !!pendingScore);
  const saved = byId('ov-saved');
  saved.classList.toggle('on', !!ovInfo.rank || !!ovInfo.failed);
  saved.textContent = ovInfo.failed ? t('scoreSaveError') : ovInfo.rank ? t(ovInfo.rank <= SCORE_SHOW ? 'savedTop' : 'savedRank')(ovInfo.rank) + (ovInfo.world ? '  ·  🌍 #' + ovInfo.world : '') : '';
  byId('ov-scores').hidden = kind === 'reached';
  byId('ov-finish').hidden = kind !== 'reached';
  byId('ov-newgame').textContent = t(kind === 'reached' ? 'keepGoing' : (kind === 'lose' || ovInfo.missed) && (dailyMode || lateDay) ? 'retry' : 'newGame');
  byId('ov-invite').hidden = !end || !!ovInfo.missed;
}
// Once the nickname is known on this device, every result is saved under it straight away. It can be changed from the ranking (✎)
function knownName() { const n = (read('sudoku-player-name') || '').trim(); return LANGS.some(l => I18N[l].anonymous === n) ? '' : n; }
function saveResult(name) {
  const hit = addScore(pendingScore.key, name, pendingScore.value, pendingScore.extra);
  ovInfo.failed = !hit;
  if (!hit) return;
  pendingScore = null;
  ovInfo.rank = hit.rank;
  sbHighlight = hit.id;
  if (online) sendBest().then(showWorldRank);
}
byId('ov-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!pendingScore) return;
  const typed = ovName.value.trim().slice(0, 14);
  if (typed) write('sudoku-player-name', typed);
  saveResult(typed || t('anonymous'));
  ovName.blur();
  renderOverlay();
});
// Under the win message: the place in the worldwide ranking
async function showWorldRank() {
  const info = ovInfo;
  try {
    const list = bestPerPlayer(await online.top(boardOf(info.level, info.day))), i = list.findIndex(s => who(s) === nickname().toLowerCase());
    if (i >= 0 && ovInfo === info) { info.world = i + 1; renderOverlay(); }
  } catch (_) { /* the rank is a bonus */ }
}
byId('ov-newgame').addEventListener('click', () => {
  if (ovInfo && ovInfo.kind === 'reached') { overlay.classList.remove('on', 'win'); ovInfo = null; return; }
  const again = ovInfo && (ovInfo.kind === 'lose' || ovInfo.missed);
  if (again && dailyMode) startDaily();
  else if (again && lateDay) newGame(lateDay);
  else newGame();
});
byId('ov-finish').addEventListener('click', () => { const left = rules.left(); if (left) endGame({ ...left, win: true }, 0); });
byId('ov-scores').addEventListener('click', () => openLb(modeNow()));

// ── ranking popup ──
let lbLevel = null, lbPastDay = null;
const lbLevelNow = () => lbPastDay ? 'daily' : lbLevel || modeNow();
const lbDay = () => lbPastDay || (dailyMode && dailyDate) || getDailyDateStr();
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function scoreRow(rank, s, me) {
  const li = el('li', 'sb-row' + (me ? ' me' : ''));
  const box = el('span', 'sb-who'), top = el('div', 'sb-who-top'), name = el('span', 'sb-name', s.name);   // textContent: names are user input
  name.title = s.name;
  window.WobbleFlags?.tag(name, s.name, me);
  top.append(name);
  if (lbLevelNow() !== 'daily' && Date.now() - s.id < NEW_ENTRY_MS) top.append(el('span', 'sb-new', t('newLabel')));
  box.append(top, el('div', 'sb-when', fmtWhen(s.id)));
  li.append(el('span', 'sb-rank', rank), box, el('span', 'sb-time', fmtValue(s.value)));
  if (GAME.tile) li.append(el('span', 'sb-tile', s.extra));
  return li;
}
function renderScores() {
  const l = lbLevelNow(), world = worldShown(), seen = world ? worldLists[boardOf(l, lbDay())] : null;
  const all = world ? seen?.list || [] : loadScores(scoreKey(l, lbDay())), list = bestPerPlayer(all).slice(0, world ? 20 : SCORE_SHOW);
  const last = world ? { name: nickname() } : all.find(s => s.id === sbHighlight);
  byId('sb-tabs').hidden = !online || closed.has(boardShown());
  byId('ol-refresh').hidden = !world;
  document.querySelectorAll('#sb-tabs button').forEach(b => { const on = b.dataset.tab === (world ? 'world' : 'local'); b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('#sb-levels button').forEach(b => { const on = b.dataset.level === l; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  byId('sb-date').textContent = l !== 'daily' ? '' : lbPastDay
    ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(lbPastDay + 'T00:00:00Z'))
    : lbDay() + ' (UTC)';
  byId('sb-past').hidden = !lbPastDay;
  const x = lbPastDay || world ? null : loadStats()[l], stats = byId('sb-stats');
  stats.hidden = !x;
  stats.textContent = '';
  if (x) for (const [label, v] of [[GAME.timed ? 'statWon' : 'games', x.n], ['statAvg', fmtValue(Math.round(x.sum / x.n))], ['statBest', fmtValue(l === 'daily' ? x.best : +read(levelBestKey(l)) || x.best)]]) {
    const box = el('div');
    box.append(el('dt', '', t(label)), el('dd', '', v));
    stats.append(box);
  }
  const empty = byId('sb-empty');
  empty.innerHTML = t(world && !navigator.onLine ? 'olOffline' : world && seen?.failed ? 'olError' : world && !seen?.at ? 'olLoading' : lbPastDay ? 'dayEmpty' : world ? 'olEmpty' : 'sbEmpty');   // fixed translated string
  empty.hidden = list.length > 0;
  byId('sb-list').replaceChildren(...list.map((s, i) => scoreRow(i + 1, s, !!last && who(s) === who(last))));
  renderNick();
}
function openLb(l) {
  if (!lbModal.hidden) return;
  if (l) lbLevel = l;
  renderScores();
  showPopup(lbModal, byId('scoreboard'));
  loadWorld();
  byId('lb-scroll').scrollTop = 0;
}
function openPastDay(day) { lbPastDay = day; openLb(); }
function closeLb() { if (lbModal.hidden) return; hidePopup(lbModal); lbPastDay = null; }

// ── worldwide ranking (games-online.js; absent, offline or closed: only the ranking of this device is shown) ──
let online = null;                 // the module, once it is known that the rankings are open
const worldLists = {};             // board → { list, at, failed }
const boardOf = (l, day) => GAME.id + '-' + (l === 'daily' ? 'daily-' + day : l);
const denied = new Set(), closed = new Set();          // boards the Firestore rules do not know yet: this device's ranking is shown for them
const boardShown = () => boardOf(lbLevelNow(), lbDay());
const worldShown = () => !!online && !closed.has(boardShown()) && read('games-sb-tab') !== 'local';
const nickname = () => online ? online.cleanNickname(read('sudoku-player-name')) : '';
async function loadWorld(force) {
  if (!worldShown() || lbModal.hidden || !navigator.onLine) return;
  const board = boardOf(lbLevelNow(), lbDay()), was = worldLists[board] ||= { list: [], at: 0 };
  if (!force && Date.now() - was.at < 15000) return;
  try { await sendBest(); const list = await online.top(board); worldLists[board] = { list, at: Date.now() }; window.WobbleFlags?.learn(list); if (denied.has(board) && !list.length) closed.add(board); }
  catch (e) { if (e && e.code === 'permission-denied') closed.add(board); else was.failed = true; }
  if (!lbModal.hidden) renderScores();
}
// Posts this player's best results: each level, today's and yesterday's Daily Challenge. What was sent is remembered, so results
// made offline simply leave the next time. Only results saved under the current nickname
let sending = null;
function sendBest() { return sending ||= sendAll().catch(() => {}).finally(() => { sending = null; }); }
async function sendAll() {
  const name = nickname();
  if (!name || !navigator.onLine) return;
  const today = getDailyDateStr(), before = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  let sent = {};
  try { sent = JSON.parse(read(PRE + 'sent2')) || {}; } catch (_) { /* unreadable: send again, the server keeps the best */ }
  for (const [l, day] of [...LEVELS.map(l => [l]), ...(HAS_DAILY ? [['daily', today], ['daily', before]] : [])]) {
    const best = loadScores(scoreKey(l, day)).filter(s => !s.via && s.value > 0 && who({ name: online.cleanNickname(s.name) }) === who({ name })).sort(cmpScore)[0];
    const board = boardOf(l, day), mark = board + '|' + name.toLowerCase();
    if (!best || (sent[mark] && !better(best.value, sent[mark]))) continue;
    try { await online.post(board, { name, value: best.value, extra: best.extra, timed: GAME.timed, at: best.id }); }
    catch (e) { if (e && e.code === 'permission-denied') denied.add(board); continue; }          // refused or offline: tried again next time, and the other boards still go
    sent[mark] = best.value;
    for (const k in sent) if (k.includes('-daily-') && !k.includes(today) && !k.includes(before)) delete sent[k];
    write(PRE + 'sent2', JSON.stringify(sent));
    if (worldLists[board]) worldLists[board].at = 0;
  }
}
import('./games-online.js?v=5').then(async m => {
  if (!await m.open(boardOf(LEVELS[0]))) return;
  online = m;
  sendBest();
  renderScores();
  loadWorld();
}).catch(() => { /* the ranking of this device is enough */ });
addEventListener('online', () => { if (online) sendBest(); });
import('./flags.js?v=4').catch(() => { /* offline: no flags */ });
addEventListener('wobble-flags', () => { for (const b in worldLists) window.WobbleFlags.learn(worldLists[b].list); if (!lbModal.hidden) renderScores(); });
import('./live.js?v=2').then(m => m.playing(GAME.page.replace('.html', ''))).catch(() => { /* offline */ });   // "playing now" on the landing page
import('./link.js?v=5').catch(() => { /* offline: the results of this device are enough */ });   // the same results on another device

// ── nickname ──
function renderNick() { const n = read('sudoku-player-name'); byId('ol-nick').textContent = n ? t('olPlaying')(n) : t('olNoNick'); }
function openNick() {
  const must = !knownName(), input = byId('nick-input'), save = byId('nick-save');
  input.value = knownName();
  byId('nick-cancel').hidden = must;
  save.dataset.i18n = must ? 'play' : 'saveNick';
  save.textContent = t(save.dataset.i18n);
  nickSame('');
  nickModal.hidden = false;
  if (!must || !matchMedia('(pointer: coarse)').matches) input.focus();
}
function renderMe() {
  const name = knownName(), e = byId('me-name');
  e.textContent = name || t('nickTitle');
  byId('me-btn').setAttribute('aria-label', t('nickTitle') + (name ? ': ' + name : ''));
  if (name && window.WobbleFlags) WobbleFlags.tag(e, name, false);
}
function closeNick() {
  if (!knownName()) return;
  nickModal.hidden = true;
}
function cleanNick(raw) { return Array.from(String(raw).replace(/[<>\u0000-\u001f\u007f]/g, '').trim()).slice(0, 14).join('').trim(); }
function nickSame(name) {
  byId('nick-same').hidden = !name;
  byId('nick-help').hidden = byId('nick-btns').hidden = !!name;
  if (name) byId('nick-same').firstElementChild.textContent = t('nickSame')(name);
}
function nickTaken(nick) {
  return Promise.race([import('./nick.js?v=1').then(m => m.taken(nick)), new Promise(done => setTimeout(done, 3500))]).catch(() => false);
}
async function submitNick(e) {
  e.preventDefault();
  const input = byId('nick-input'), save = byId('nick-save'), nick = cleanNick(input.value);
  if (!nick) { input.focus(); return; }
  if (save.disabled) return;
  if (nick.toLowerCase() !== knownName().toLowerCase()) {
    save.disabled = true;
    const taken = await nickTaken(nick);
    save.disabled = false;
    if (cleanNick(input.value) !== nick) return;     // changed meanwhile
    if (taken) { input.blur(); nickSame(nick); return; }
  }
  keepNick(nick);
}
function bindNick() {
  byId('nick-form').addEventListener('submit', submitNick);
  byId('nick-yes').addEventListener('click', () => keepNick(cleanNick(byId('nick-input').value)));
  byId('nick-change').addEventListener('click', () => { nickSame(''); byId('nick-input').focus(); byId('nick-input').select?.(); });
  byId('nick-input').addEventListener('input', () => { if (!byId('nick-same').hidden) nickSame(''); });
  byId('nick-cancel').addEventListener('click', closeNick);
  byId('me-btn').addEventListener('click', openNick);
  for (const e of ['wobble-flags', 'wobble-synced']) addEventListener(e, renderMe);
  nickModal.addEventListener('click', e => { if (e.target === nickModal) closeNick(); });
}
function keepNick(nick) {
  nickModal.hidden = true;
  write('sudoku-player-name', nick);
  renderMe();
  dispatchEvent(new Event('wobble-nick'));
  renderNick();
}

// ══════════════════════════════════════════════════════════════
// POPUPS (same code as Sudoku)
// ══════════════════════════════════════════════════════════════
const lbModal = byId('lb-modal'), shareModal = byId('share-modal'), calModal = byId('cal-modal'), nickModal = byId('nick-modal');
const popups = [[lbModal, () => closeLb()], [shareModal, () => closeShare()], [calModal, () => closeHome()]];   // [popup, how to close it], the topmost first
const popupOpeners = new Map();   // popup → the element that had the focus (gets it back when the popup closes)
let backEntry = false, removingEntry = false;   // the phone's Back button closes the open popup instead of leaving the game
const POPUP_KEEP_OPEN = 'button, a, input, select, textarea, label, [role="tab"], [role="tablist"], #ol-foot, #share-btns, #home-cal';
function showPopup(modal, card) {
  popupOpeners.set(modal, document.activeElement);
  modal.hidden = false;
  document.body.classList.add('popup-open');
  card.focus({ preventScroll: true });
  syncBack();
}
function hidePopup(modal) {
  modal.hidden = true;
  document.body.classList.toggle('popup-open', popups.some(([m]) => !m.hidden));   // the calendar may still be open under it
  const opener = popupOpeners.get(modal);
  popupOpeners.delete(modal);
  if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  syncBack();
}
function syncBack() {
  if (removingEntry || !window.history || !history.pushState) return;   // when removing, popstate calls this again
  const open = popups.some(([m]) => !m.hidden);
  if (open && !backEntry) { history.pushState({ popup: true }, ''); backEntry = true; }
  else if (!open && backEntry) { backEntry = false; removingEntry = true; history.back(); }
}
function bindPopupClose(modal, card, close, scroller) {
  const closeSpot = el => {
    if (!(el instanceof Element) || !el.isConnected || el.closest(POPUP_KEEP_OPEN)) return false;
    return !(scroller && scroller.contains(el) && scroller.scrollHeight > scroller.clientHeight + 1);
  };
  let press = null;
  modal.addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, ok: closeSpot(e.target) }; });
  modal.addEventListener('pointercancel', () => { press = null; });   // the browser took the gesture over (scrolling)
  modal.addEventListener('click', e => {
    const p = press;
    press = null;
    if (p && (!p.ok || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10)) return;
    if (closeSpot(e.target)) close();
  });
  modal.addEventListener('keydown', e => {   // Tab stays inside the popup
    if (e.key !== 'Tab') return;
    const items = [...card.querySelectorAll('button, a[href], input')].filter(b => b.offsetParent !== null);
    const first = items[0], last = items[items.length - 1], now = document.activeElement;
    if (e.shiftKey && (now === first || now === card)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
  });
}
addEventListener('popstate', () => {
  if (removingEntry) { removingEntry = false; syncBack(); return; }
  backEntry = false;
  const top = popups.find(([m]) => !m.hidden);
  if (!nickModal.hidden) closeNick();
  else if (top) top[1]();
  syncBack();
});
bindPopupClose(calModal, byId('home'), () => closeHome());
bindPopupClose(lbModal, byId('scoreboard'), closeLb, byId('lb-scroll'));
bindPopupClose(shareModal, byId('share-card'), () => closeShare(), byId('share-card'));
byId('lb-open').addEventListener('click', () => { lbLevel = null; openLb(); });
byId('lb-close').addEventListener('click', closeLb);
document.querySelectorAll('#sb-levels button').forEach(b => b.addEventListener('click', () => { lbPastDay = null; lbLevel = b.dataset.level; renderScores(); loadWorld(); }));
document.querySelectorAll('#sb-tabs button').forEach(b => b.addEventListener('click', () => { write('games-sb-tab', b.dataset.tab); renderScores(); loadWorld(); }));
byId('ol-refresh').addEventListener('click', () => loadWorld(true));
byId('sb-play-past').addEventListener('click', () => { const day = lbPastDay; closeLb(); newGame(day); closeHome(); });
byId('ol-nick').addEventListener('click', openNick);
bindNick();
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!nickModal.hidden) return closeNick();
  const top = popups.find(([m]) => !m.hidden);
  if (top) top[1]();
});
const busyScreen = () => typing() || !nickModal.hidden || popups.some(([m]) => !m.hidden);   // the game keys are off

// ══════════════════════════════════════════════════════════════
// DAILY CHALLENGE AND CALENDAR (same code as Sudoku)
// ══════════════════════════════════════════════════════════════
function updateDailyBtn() {
  const btn = byId('daily-btn');
  btn.classList.toggle('active', dailyMode);
  btn.classList.toggle('done', !dailyMode && !!read(dailyKey(getDailyDateStr(), 'done')));
}
const DONE_KEY_RE = new RegExp('^' + PRE + 'daily-(\\d{4}-\\d{2}-\\d{2})-done$');
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z"/></svg>';
const homeEl = byId('home'), homeDaysEl = byId('home-days'), homePlayEl = byId('home-play'), homePrevEl = byId('home-prev'), homeNextEl = byId('home-next');
let homeY, homeM;   // month on display
let freshStar = false;   // the star is waiting on the 📅 button: it springs on its day when the calendar opens
let starDay = null;      // while the star is in the air: the calendar does not show it on that day yet
function resetHomeMonth() { const n = new Date(); homeY = n.getUTCFullYear(); homeM = n.getUTCMonth(); }   // UTC, like the Daily puzzle
function loadDoneDays() {
  const done = new Set();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const hit = DONE_KEY_RE.exec(localStorage.key(i));
      if (hit) done.add(hit[1]);
    }
  } catch (_) { /* storage blocked: empty calendar */ }
  return done;
}
function dailyStreak(done, now = Date.now()) {
  const day = i => new Date(now - i * 86400000).toISOString().slice(0, 10);
  let i = done.has(day(0)) ? 0 : 1, n = 0;
  while (done.has(day(i))) { n++; i++; }
  return n;
}
function renderHome(animate) {
  const now = new Date();
  const todayD = now.getUTCDate();
  const todayIdx = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const done = loadDoneDays();
  if (starDay) done.delete(starDay);   // its star has not landed yet

  let earliestIdx = Math.min(todayIdx, 2026 * 12 + 11);   // December 2026: the first month of Daily Challenges here
  done.forEach(s => { earliestIdx = Math.min(earliestIdx, +s.slice(0, 4) * 12 + (+s.slice(5, 7) - 1)); });
  const viewIdx = Math.min(Math.max(homeY * 12 + homeM, earliestIdx), todayIdx);
  homeY = Math.floor(viewIdx / 12);
  homeM = viewIdx % 12;

  const daysInMonth = new Date(Date.UTC(homeY, homeM + 1, 0)).getUTCDate();
  const lead = new Date(Date.UTC(homeY, homeM, 1)).getUTCDay();   // Sunday first, like the weekday header
  const dateFmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const mm = String(homeM + 1).padStart(2, '0');

  homeDaysEl.textContent = '';
  homeDaysEl.classList.toggle('enter', !!animate);
  for (let i = 0; i < lead; i++) homeDaysEl.appendChild(document.createElement('li'));

  let doneThisMonth = 0, todayDone = false;
  for (let d = 1; d <= daysInMonth; d++) {
    const isDone   = done.has(homeY + '-' + mm + '-' + String(d).padStart(2, '0'));
    const isToday  = viewIdx === todayIdx && d === todayD;
    const isFuture = viewIdx === todayIdx && d > todayD;
    const isLate   = !isDone && !isToday && !!localStorage.getItem(PRE + 'late-' + homeY + '-' + mm + '-' + String(d).padStart(2, '0'));
    if (isDone) doneThisMonth++;
    if (isDone && isToday) todayDone = true;

    const label = dateFmt.format(new Date(Date.UTC(homeY, homeM, d)));
    const cell = document.createElement(isFuture ? 'span' : 'button');
    cell.className = 'hm-day' + (isDone ? ' done' : isLate ? ' late' : '') + (isToday ? ' today' : '') + (isFuture ? ' future' : '');
    cell.style.setProperty('--i', lead + d);
    cell.dataset.day = d;
    if (isDone || isLate) {
      cell.innerHTML = STAR_SVG;
    } else {
      cell.textContent = d;
    }
    if (isToday) {
      cell.type = 'button';
      cell.setAttribute('aria-current', 'date');
      cell.setAttribute('aria-label', isDone ? t('dayDone')(label, true) : t('dayToday')(label));
      cell.addEventListener('click', playFromHome);
    } else if (!isFuture) {
      const day = homeY + '-' + mm + '-' + String(d).padStart(2, '0');
      cell.type = 'button';
      cell.setAttribute('aria-label', t('dayBoard')(isDone ? t('dayDone')(label, false) : label));
      cell.addEventListener('click', () => openPastDay(day));
    }
    const li = document.createElement('li');
    li.appendChild(cell);
    homeDaysEl.appendChild(li);
  }

  const monthName = new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(homeY, homeM, 1)));
  document.getElementById('home-year').textContent  = homeY;
  document.getElementById('home-month').textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  document.getElementById('home-weekdays').innerHTML = t('weekdays').map(w => '<li>' + w + '</li>').join('');

  // Trophy fills with gold as the month fills with stars
  const p = doneThisMonth / daysInMonth;
  document.getElementById('home-trophy-wrap').style.setProperty('--p', p);
  document.getElementById('hm-f1').setAttribute('offset', p);
  document.getElementById('hm-f2').setAttribute('offset', p);
  const countEl = document.getElementById('home-count');
  countEl.textContent = doneThisMonth + ' / ' + daysInMonth;
  countEl.setAttribute('aria-label', t('monthCount')(doneThisMonth, daysInMonth));

  const streak = dailyStreak(done);
  const streakEl = document.getElementById('home-streak');
  streakEl.textContent = '🔥 ' + (streak ? t('streak')(streak) : t('streakNone'));
  streakEl.classList.toggle('none', !streak);

  homePlayEl.textContent = t(isDailyInProgress() ? 'resume' : todayDone ? 'replay' : 'play');
  homePrevEl.setAttribute('aria-label', t('prevMonth'));
  homeNextEl.setAttribute('aria-label', t('nextMonth'));
  homePrevEl.disabled = viewIdx <= earliestIdx;
  homeNextEl.disabled = viewIdx >= todayIdx;
}
function shiftHomeMonth(delta) {
  const idx = homeY * 12 + homeM + delta;
  homeY = Math.floor(idx / 12);
  homeM = idx % 12;
  renderHome(true);
}
async function flyStar(day) {
  const btn = document.getElementById('home-btn'), info = ovInfo;
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const shown = () => ovInfo === info && overlay.classList.contains('on');
  const free = () => shown() && !document.hidden && !typing() && !popups.some(([m]) => !m.hidden);
  const land = () => {   // the player went on to something else: the star waits on the 📅 button
    freshStar = true;
    if (!btn.querySelector('.cal-star')) btn.insertAdjacentHTML('beforeend', '<span class="cal-star" aria-hidden="true">' + STAR_SVG + '</span>');
  };
  if (!btn.animate) { land(); return; }
  while (shown() && pendingScore) await wait(250);        // the nickname first
  if (!free()) { land(); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await wait(1800);
    if (free()) { freshStar = true; showHome(); } else land();
    return;
  }

  const move = q => 'translate(' + q.x + 'px,' + q.y + 'px)';
  const spark = (from, dx, dy, delay, ms) => {
    const e = document.createElement('div');
    e.className = 'fly-spark';
    document.body.appendChild(e);
    const fade = e.animate([{ opacity: 1, transform: move(from) + ' scale(1)' }, { opacity: 0, transform: move({ x: from.x + dx, y: from.y + dy }) + ' scale(.2)' }], { delay, duration: ms, easing: 'ease-out', fill: 'forwards' });
    e.style.opacity = 0;   // until its turn
    fade.onfinish = () => e.remove();
  };
  const burst = (at, n, r, delay = 0) => { for (let i = 0; i < n; i++) spark(at, Math.cos(i * 2 * Math.PI / n) * r, Math.sin(i * 2 * Math.PI / n) * r, delay, 520); };

  // 1. the star pops above the title; time to read the result
  const a = document.getElementById('ov-title').getBoundingClientRect(), A = { x: a.left + a.width / 2, y: Math.max(48, a.top - 40) };
  const star = document.createElement('div');
  star.className = 'fly-star';
  star.setAttribute('aria-hidden', 'true');
  star.innerHTML = '<i>' + STAR_SVG + '</i>';
  star.style.transform = move(A);
  document.body.appendChild(star);
  const body = star.firstChild, pose = (x, y, dy = 0, turn = 0) => 'translateY(' + dy + 'px) rotate(' + turn + 'deg) scale(' + x + ',' + y + ')';
  body.animate([pose(0, 0), pose(.7, 1.45, -16, -14), pose(1.4, .66, 12), pose(.86, 1.2, -9, 8), pose(1.1, .92, 3), pose(1, 1)].map(transform => ({ transform, easing: 'ease-in-out' })), { duration: 720 });
  burst(A, 8, 62, 160);
  for (let ms = 0; ms < 1900 && free(); ms += 100) await wait(100);
  if (!free()) { star.remove(); land(); return; }

  // 2. the card turns over: the win card up to its edge, then the calendar from its edge
  starDay = day;
  try {
    body.animate([pose(1, 1), pose(1.3, .7, 12), pose(.8, 1.3, -26, 10), pose(1.06, .95, -8), pose(1, 1)].map(transform => ({ transform, easing: 'ease-in-out' })), { duration: 900 });
    const turn = deg => 'perspective(1100px) rotateY(' + deg + 'deg)';
    await overlay.animate([{ transform: turn(0) }, { transform: turn(90) }], { duration: 330, easing: 'cubic-bezier(.5,0,.9,.5)' }).finished;
    if (!free()) { land(); return; }
    showHome();
    [homeY, homeM] = [+day.slice(0, 4), +day.slice(5, 7) - 1];   // a grid finished after midnight UTC belongs to the day before
    renderHome();
    fitHome();
    const size = homeEl.style.transform;                         // the scale of browsers without zoom
    calModal.animate([{ backgroundColor: 'transparent' }, {}], { duration: 420 });
    await homeEl.animate([{ transform: size + ' ' + turn(-90) }, { transform: size + ' ' + turn(9), offset: .7 }, { transform: size + ' ' + turn(0) }], { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished;
    await wait(160);
    if (calModal.hidden) return;

    // 3. the jump: slow at the top, fast at the end. The body keeps its volume and stretches along the path
    const cellOf = () => homeDaysEl.querySelector('[data-day="' + +day.slice(8) + '"]');
    const b = cellOf().getBoundingClientRect(), B = { x: b.left + b.width / 2, y: b.top + b.height / 2 }, small = b.width * .58 / 76;
    const C = { x: (A.x + B.x) / 2 + (B.x < A.x ? 50 : -50), y: Math.max(10, Math.min(A.y, B.y) - 120) };
    const at = k => ({ x: (1-k)*(1-k)*A.x + 2*k*(1-k)*C.x + k*k*B.x, y: (1-k)*(1-k)*A.y + 2*k*(1-k)*C.y + k*k*B.y });
    const CROUCH = 260, FLY = 760, ALL = CROUCH + FLY, path = [{ transform: move(A), offset: 0 }, { transform: move(A), offset: CROUCH / ALL }], stretch = [{ transform: pose(1, 1), offset: 0 }, { transform: pose(1.5, .55, 18), offset: .15 }];
    for (let i = 1; i <= 16; i++) {
      const k = Math.pow(i / 16, 1.35), p = at(Math.max(0, k - .02)), q = at(Math.min(1, k + .02)), offset = (CROUCH + FLY * i / 16) / ALL;
      const deg = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, pull = 1.18 + .4 * Math.abs(i / 8 - 1);
      path.push({ transform: move(at(k)) + ' scale(' + (1 + (small - 1) * k) + ')', offset });
      stretch.push({ transform: 'rotate(' + deg + 'deg) scale(' + pull + ',' + 1 / pull + ') rotate(' + -deg + 'deg)', offset });
      if (i % 2) spark(at(k), i % 4 === 1 ? 12 : -12, 20, CROUCH + FLY * i / 16, 420);
    }
    body.animate(stretch, { duration: ALL, fill: 'forwards' });
    await star.animate(path, { duration: ALL, fill: 'forwards' }).finished;

    // 4. it lands: the day turns gold, the cup and the count go up
    starDay = null;
    if (calModal.hidden) return;
    renderHome();
    const cell = cellOf(), bounce = [[1.9, .5], [.66, 1.6], [1.35, .72], [.9, 1.14], [1.06, .95], [1, 1]];
    cell.firstElementChild?.animate(bounce.map(([x, y]) => ({ transform: 'scale(' + x + ',' + y + ')', easing: 'ease-in-out' })), { duration: 640 });
    cell.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
    document.getElementById('home-trophy').animate([{ transform: 'none' }, { transform: 'scale(1.16,.88)' }, { transform: 'scale(.92,1.12)' }, { transform: 'none' }], { duration: 560, delay: 220, easing: 'ease-in-out' });
    burst(B, 12, 58);
    buzz(16);
  } finally { starDay = null; star.remove(); }
}
resetHomeMonth();
const isDailyInProgress = () => dailyMode && playing;
function showHome() {
  if (!calModal.hidden) return;
  stopTimer();                      // the clock waits under the calendar
  resetHomeMonth();
  document.body.classList.add('home-open');
  showPopup(calModal, homeEl);
  renderHome(true);
  if (freshStar) {
    freshStar = false;
    document.querySelector('#home-btn .cal-star')?.remove();
    homeDaysEl.querySelector('.hm-day.today.done')?.classList.add('fresh');
  }
  fitHome();
}
function closeHome() {
  document.body.classList.remove('home-open');
  if (!calModal.hidden) hidePopup(calModal);
  if (playing && !paused) runTimer();
}
function playFromHome() { const resume = isDailyInProgress(); closeHome(); if (!resume) startDaily(); }
homePlayEl.addEventListener('click', playFromHome);
homePrevEl.addEventListener('click', () => shiftHomeMonth(-1));
homeNextEl.addEventListener('click', () => shiftHomeMonth(1));
byId('home-btn').addEventListener('click', showHome);
byId('home-close').addEventListener('click', closeHome);
byId('home-nick').hidden = false;
byId('home-nick').addEventListener('click', openNick);
// The results of another device of the player have just arrived (link.js)
addEventListener('wobble-synced', () => {
  updateBest();
  updateDailyBtn();
  renderNick();
  renderScores();
  if (!calModal.hidden) renderHome();
});
byId('daily-btn').addEventListener('click', startDaily);
byId('newbtn').addEventListener('click', () => newGame());
document.querySelectorAll('#diff-btns .diff-btn').forEach(b => b.addEventListener('click', () => {
  leaveGame();
  over = true;                      // already counted by the line above
  level = b.dataset.diff;
  write(PRE + 'level', level);
  newGame();
}));
let lastDay = getDailyDateStr();
setInterval(() => {                 // a new day (UTC): the running game is never interrupted
  if (getDailyDateStr() === lastDay) return;
  lastDay = getDailyDateStr();
  updateDailyBtn();
  if (dailyMode && !playing && !over) startDaily();
  renderHome();
}, 60000);

// ══════════════════════════════════════════════════════════════
// SHARING (same code as Sudoku)
// ══════════════════════════════════════════════════════════════
// One share page per language: its preview (picture, title) is read as it is by WhatsApp, Facebook…, then it opens the game
const shareUrl = () => 'https://play.wobble-lab.com/' + lang + '/' + GAME.page;
const shareCard = byId('share-card'), shareFbEl = byId('share-fb'), shareMsEl = byId('share-ms'), shareWaEl = byId('share-wa'), shareCopyBtn = byId('share-copy'), shareStatusEl = byId('share-status'), shareManualEl = byId('share-manual');
let shareTurn = Math.random() * 2 | 0, shareStatusTimer = null, shareInfo = null, messengerTimer = null;
function shareMessage() {
  if (!shareInfo) return '';
  const day = shareInfo.day && fmtDay(shareInfo.day);
  if (GAME.shareMsg) return GAME.shareMsg(shareInfo, day);
  if (!GAME.timed && !GAME.tile) return t('shareWins')(shareInfo.value, t(shareInfo.level));
  return GAME.timed ? t('shareTime')(fmtTime(shareInfo.value), day ? t('daily') + ', ' + day : t(shareInfo.level)) : t('shareScore')(fmtValue(shareInfo.value), day);
}
function renderShare() {
  const url = shareUrl();
  const result = shareMessage();
  const desc = document.getElementById('share-desc');
  const text = result || t('shareWaMsg')[shareTurn % 2];   // no win to tell: one of the two invitations, in turn
  desc.textContent = '“' + text + '”';
  desc.classList.add('result');
  // Facebook's public link-share URL (no app id, no login SDK). Only the link is passed: the text of the post is the
  // visitor's own, and the title / description / image come from the page's Open Graph tags.
  shareFbEl.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
  // WhatsApp's official "send" link: opens the app on a phone and WhatsApp Web / Desktop on a computer.
  // (Not wa.me: its redirect replaces every emoji — the 🧩 of the message — by "�", api.whatsapp.com keeps them.)
  shareWaEl.href = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(GAME.emoji + text + '\n\n' + url);
  // Messenger has no public web share URL without a Facebook app id (and so a developer account), which this project avoids.
  // On a phone its own link opens the app on the share screen; on a computer the button opens messenger.com and copies the link.
  if (onPhone()) { shareMsEl.href = 'fb-messenger://share/?link=' + encodeURIComponent(url); shareMsEl.removeAttribute('target'); }
  else { shareMsEl.href = 'https://www.messenger.com/'; shareMsEl.target = '_blank'; }
  shareManualEl.value = url;
}
function onPhone() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // (iPadOS poses as a Mac)
}
function shareSay(text, keep) {
  shareStatusEl.textContent = text;
  clearTimeout(shareStatusTimer);
  if (text && !keep) shareStatusTimer = setTimeout(() => { shareStatusEl.textContent = ''; }, 2500);
}
function legacyCopy(text) {
  const box = document.createElement('textarea');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;user-select:text;-webkit-user-select:text';
  document.body.appendChild(box);
  box.focus();
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (_) { /* refused */ }
  box.remove();
  return ok;
}
async function copyShareLink(done = t('shareCopied'), from = shareCopyBtn, keep = false) {
  const url = shareUrl();
  shareManualEl.classList.remove('on');
  let ok = false;
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(url); ok = true; }
  } catch (_) { /* permission refused: try the fallback */ }
  if (!ok) ok = legacyCopy(url);
  if (ok) { from.focus({ preventScroll: true }); shareSay(done, keep); return; }
  // Last resort: show the link, selected, so the player can copy it by hand
  shareManualEl.value = url;
  shareManualEl.classList.add('on');
  shareManualEl.focus();
  shareManualEl.select();
  shareSay(t('shareManual'), true);
}
function openShare(info = null) {
  if (!shareModal.hidden) return;
  shareInfo = info;
  shareTurn++;
  shareSay('');
  shareManualEl.classList.remove('on');
  renderShare();
  showPopup(shareModal, shareCard);
}
function closeShare() {
  stopWatchingMessenger();
  if (!shareModal.hidden) hidePopup(shareModal);
}
function stopWatchingMessenger() {
  clearTimeout(messengerTimer);
  document.removeEventListener('visibilitychange', stopWatchingMessenger);
  window.removeEventListener('pagehide', stopWatchingMessenger);
}
byId('share-open').addEventListener('click', () => openShare());
byId('ov-share').addEventListener('click', () => openShare(ovInfo));
byId('share-close').addEventListener('click', closeShare);
shareCopyBtn.addEventListener('click', () => copyShareLink());
shareMsEl.addEventListener('click', () => {
  if (!onPhone()) { copyShareLink(t('shareMsCopied'), shareMsEl, true); return; }
  stopWatchingMessenger();
  document.addEventListener('visibilitychange', stopWatchingMessenger);   // the app took over: nothing to do
  window.addEventListener('pagehide', stopWatchingMessenger);
  messengerTimer = setTimeout(() => {
    stopWatchingMessenger();
    if (document.visibilityState === 'visible') copyShareLink(t('shareMsMissing'), shareMsEl, true);
  }, 1500);
});

// ══════════════════════════════════════════════════════════════
// SOUND AND SPLASHES (same code as Sudoku)
// ══════════════════════════════════════════════════════════════
let soundOn = read('sudoku-sound') !== 'off';
function syncSound() {
  const btn = document.getElementById('sound-btn');
  btn.textContent = soundOn ? '🔊' : '🔇';
  btn.title = t(soundOn ? 'soundOn' : 'soundOff');
  btn.setAttribute('aria-label', btn.title);
}
function getAC() {
  if (!_ac) _ac = new (window.AudioContext || window.webkitAudioContext)();
  if (_ac.state === 'suspended') _ac.resume();
  return _ac;
}
let _ac = null;
// noise(seconds, filter, Hz, volume, fade) and note(Hz, at, length, volume, type, slide to Hz)
function noise(len, type, freq, vol, fade = 1.8) {
  if (!soundOn) return;
  try {
    const a = getAC(), n = Math.floor(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, fade);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start();
  } catch (_) { /* no sound */ }
}
function note(freq, at = 0, len = 0.34, vol = 0.11, type = 'sine', to = 0) {
  if (!soundOn) return;
  try {
    const a = getAC(), o = a.createOscillator(), g = a.createGain(), s = a.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, s);
    if (to) o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + len);
    o.connect(g); g.connect(a.destination); o.start(s); o.stop(s + len + 0.02);
  } catch (_) { /* no sound */ }
}
const playWin = () => [440, 554, 659, 784, 880].forEach((f, i) => note(f, i * 0.12, 0.55));
byId('sound-btn').addEventListener('click', () => { soundOn = !soundOn; write('sudoku-sound', soundOn ? 'on' : 'off'); syncSound(); note(660, 0, 0.15); });

const BSIZ = 480;   // the canvas is drawn in a 480 x 480 square, whatever its size on screen
let CELL_SZ = GAME.cell || 52;
let _st1 = null, _st2 = null;
function clearSplatTimers() {
  clearTimeout(_st1); clearTimeout(_st2);
  _st1 = _st2 = null;
}
function startSplat() {
  clearSplatTimers();
  ctx.clearRect(0, 0, BSIZ, BSIZ);
  canvas.style.transition = 'none';
  canvas.style.opacity    = '1';
}
function drawSplat(cx, cy, [ca, cb, cg]) {
  const blobCount = 9 + Math.floor(Math.random() * 8);
  const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, CELL_SZ * 0.54);
  grd.addColorStop(0, cg + 'cc');
  grd.addColorStop(1, cg + '00');
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle   = grd;
  ctx.beginPath();
  ctx.arc(cx, cy, CELL_SZ * 0.54, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < blobCount; i++) {
    const baseAngle = (Math.PI * 2 / blobCount) * i;
    const angle     = baseAngle + (Math.random() - 0.5) * 0.9;
    const dist      = 16 + Math.random() * 120;
    const sz        = 6 + Math.random() * 22;
    const bx        = cx + Math.cos(angle) * dist;
    const by        = cy + Math.sin(angle) * dist;
    const col       = dist < 62 ? ca : cb;
    ctx.save();
    ctx.globalAlpha = 0.62 + Math.random() * 0.38;
    ctx.fillStyle   = col;
    ctx.translate(bx, by);
    ctx.rotate(angle + Math.PI / 2 + (Math.random() - 0.5) * 0.5);
    ctx.scale(0.65 + Math.random() * 0.75, 1);
    ctx.beginPath();
    ctx.moveTo(0, -sz * 0.65);
    ctx.bezierCurveTo( sz*0.55, -sz*0.40,  sz*0.62,  sz*0.25, 0,  sz*0.65);
    ctx.bezierCurveTo(-sz*0.62,  sz*0.25, -sz*0.55, -sz*0.40, 0, -sz*0.65);
    ctx.fill();
    if (Math.random() > 0.42) {
      const sd = sz * (0.85 + Math.random() * 0.9);
      const sa = angle + (Math.random() - 0.5) * 1.5;
      ctx.beginPath();
      ctx.arc(Math.cos(sa)*sd, Math.sin(sa)*sd, sz*0.22, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }
}
function endSplat() {
  _st1 = setTimeout(() => {
    canvas.style.transition = 'opacity 760ms ease-out';
    canvas.style.opacity    = '0';
    _st2 = setTimeout(() => {
      ctx.clearRect(0, 0, BSIZ, BSIZ);
      canvas.style.transition = 'none';
      canvas.style.opacity    = '1';
    }, 790);
  }, 160);
}

// ══════════════════════════════════════════════════════════════
// THEME, LANGUAGE, FIT TO SCREEN (same code as Sudoku)
// ══════════════════════════════════════════════════════════════
let isDayMode = read('sudoku-theme') === 'day';
const themeBtn = document.querySelector('.theme-toggle');
function applyTheme() {
  document.body.classList.toggle('day', isDayMode);
  themeBtn.textContent = isDayMode ? '🌙' : '☀️';
  document.querySelector('meta[name="theme-color"]').content = isDayMode ? '#e8e0d4' : '#0d0d1a';
}
applyTheme();
themeBtn.addEventListener('click', () => { isDayMode = !isDayMode; applyTheme(); write('sudoku-theme', isDayMode ? 'day' : 'night'); });
document.querySelectorAll('.lang-toggle button').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.lang === lang) return;
  lang = b.dataset.lang;
  write('sudoku-lang', lang);
  const q = new URLSearchParams(location.search);
  if (q.has('lang')) { q.delete('lang'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); }
  applyLang();
}));
function applyLang() {
  document.documentElement.lang = lang;
  document.title = mine('full') + ' · Wobble Brain Games';
  const all = (attr, set) => document.querySelectorAll('[' + attr + ']').forEach(e => set(e, t(e.getAttribute(attr))));
  all('data-i18n', (e, s) => { e.textContent = s; });
  all('data-i18n-title', (e, s) => { e.title = s; });
  all('data-i18n-aria', (e, s) => { e.setAttribute('aria-label', s); });
  const h1 = document.querySelector('h1');
  h1.textContent = mine('name');
  h1.classList.toggle('two', h1.textContent.includes('\n'));
  h1.classList.toggle('long', h1.textContent.length > 6 && !h1.textContent.includes('\n'));
  document.querySelector('.home-tag').textContent = mine('tag');
  byId('share-title').textContent = mine('full');
  byId('share-logo').alt = mine('full');
  boardEl.setAttribute('aria-label', mine('boardName'));
  ovName.placeholder = t('yourName');
  ovName.setAttribute('aria-label', t('yourName'));
  document.querySelectorAll('.lang-toggle button').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
  renderMe();
  syncSound();
  syncPause();
  updateBest();
  renderOverlay();
  renderScores();
  renderShare();
  renderHome();
  if (rules && rules.relabel) rules.relabel();
  fitScreen();   // text length can change the layout height
}
const layoutEl = byId('layout');
const hasZoom = CSS.supports('zoom', '1');
const typing = () => /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
function fitScreen() {
  // The phone keyboard makes the window much shorter: keep the layout as it is while a name is typed, and let the page scroll
  if (typing() && document.body.classList.contains('stack')) { document.body.classList.remove('fits'); return; }
  const width = window.innerWidth, height = window.innerHeight;
  const tablet = Math.min(width, height) >= 600 &&
    (width <= height || isTouch || matchMedia('(any-pointer: coarse)').matches);
  const stacked = !tablet && width < 760;
  const body = document.body;
  body.classList.toggle('stack', stacked);
  body.classList.toggle('tablet', tablet);
  body.classList.toggle('side-pad', tablet && width > height);
  body.classList.remove('fits', 'tight');
  boardWrap.style.zoom = '';
  const el = layoutEl;
  el.style.zoom = el.style.transform = '';
  const padding = tablet ? getComputedStyle(body) : null;
  const availableWidth = tablet ? width - 24 - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight) : width - 16;
  const availableHeight = tablet ? height - 24 - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom) : height - 32;
  const scaleOf = () => {
    const sx = availableWidth / el.offsetWidth;
    if (stacked) return Math.min(1, sx);
    const fit = Math.min(sx, availableHeight / el.offsetHeight);
    return tablet ? fit : Math.min(1, fit);
  };
  // The touch targets (Candidates button, digits on phones) are sized in SCREEN pixels, so their size depends on the
  // scale (--fit) and the scale on their size: measure at 1, size them for that first estimate, measure again.
  const root = document.documentElement.style;
  root.setProperty('--fit', 1);
  let s = scaleOf();
  root.setProperty('--fit', s);
  s = scaleOf();
  root.setProperty('--fit', s);
  if (hasZoom) el.style.zoom = s;
  else         el.style.transform = 'scale(' + s + ')';
  if (stacked && hasZoom) fitPhoneHeight(el);
  fitHome();
}
function fitHome() {
  if (!document.body.classList.contains('home-open')) return;
  homeEl.style.zoom = homeEl.style.transform = '';
  const s = Math.min(1, (window.innerWidth - 20) / homeEl.offsetWidth, (window.innerHeight - 24) / homeEl.offsetHeight);
  if (hasZoom) homeEl.style.zoom = s;
  else         homeEl.style.transform = 'scale(' + s + ')';
}
function fitPhoneHeight(el) {
  const body = document.body, pad = getComputedStyle(body);
  const room = window.innerHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
  const tall = () => el.getBoundingClientRect().height;
  const shrinkGrid = () => {
    boardWrap.style.zoom = '';
    const over = tall() - room, grid = boardWrap.getBoundingClientRect().height;
    const k = over > 0 ? (grid - over - 1) / grid : 1;
    if (k < 1) boardWrap.style.zoom = Math.max(0.55, k);
    return k;
  };
  if (shrinkGrid() < 0.82) { body.classList.add('tight'); shrinkGrid(); }
  const fits = tall() <= room + 1;
  body.classList.toggle('fits', fits);
  if (fits && window.scrollY > 0) window.scrollTo(0, 0);
}
addEventListener('resize', fitScreen);
document.addEventListener('focusout', () => setTimeout(() => { if (!typing()) fitScreen(); }, 100));   // the keyboard is gone

// ══════════════════════════════════════════════════════════════
// START: the unfinished game, else today's Daily Challenge, else a normal game
// ══════════════════════════════════════════════════════════════
function startKit(r) {
  rules = r;
  byId('share-logo').src = GAME.logo;
  if (!resumeProgress()) { if (!HAS_DAILY || read(dailyKey(getDailyDateStr(), 'done'))) newGame(); else startDaily(); }
  applyLang();
  if (!knownName()) openNick();
  requestAnimationFrame(() => document.body.classList.remove('booting'));
}
