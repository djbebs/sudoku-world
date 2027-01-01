// Execute the actual game in a local DOM. No Firebase, network or real browser profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext, runInContext, createContext } from 'node:vm';
import { parseHTML } from 'linkedom/worker';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const html = read('sudoku.html');
const base = 'https://example.org/sudoku-world/';

function game({ ua='Android', storage=new Map(), standalone=false } = {}) {
  const {document, Event, HTMLElement, HTMLInputElement} = parseHTML(html);
  const find = selector => document.querySelector(selector);
  const dialog = find('#options');
  const looks = document.querySelector('#looks'); looks.showModal = () => looks.open = true; looks.close = () => looks.open = false;
  dialog.showModal = () => dialog.open = true;
  dialog.close = () => dialog.open = false;
  dialog.getBoundingClientRect = () => ({});
  HTMLElement.prototype.scrollIntoView = () => {};
  find('#splat').getContext = () => new Proxy({}, { get: () => () => {} });
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key,v) => storage.set(key, String(v)),
    removeItem: key => storage.delete(key),
    get length() { return storage.size; },
    key: i => [...storage.keys()][i],
  };
  const matchMedia = query => ({ matches: query.includes('pointer') || standalone });
  const events = document.createElement('div');
  const sandbox = createContext({
    localStorage, matchMedia, document, HTMLInputElement, console, URLSearchParams, URL, Math,
    navigator:{language:'fr', userAgent:ua, standalone}, location:new URL('sudoku.html',base),
    CSS:{supports:()=>true}, getComputedStyle:()=>({paddingTop:'0',paddingBottom:'0',paddingLeft:'0',paddingRight:'0'}), innerWidth:375, innerHeight:812, isSecureContext:true,
    addEventListener: events.addEventListener.bind(events), dispatchEvent: events.dispatchEvent.bind(events), Event,
    requestAnimationFrame: fn => fn(), setInterval:()=>1, clearInterval(){}, setTimeout(){}, clearTimeout(){},
  });
  sandbox.window = sandbox;
  const js = code => runInContext(code,sandbox,{timeout:30000});
  js(find('script:not([src]):not([type])').textContent);
  js('playPlace = playComplete = playError = drawBigSplat = drawSplat = () => {}');
  const click = sel => { const el = find(sel); assert.ok(el, sel); el.click(); };
  const cell = i => click(`.sd-cell[data-r="${Math.floor(i/9)}"][data-c="${i%9}"]`);
  const key = v => click(`.num-btn[data-v="${v}"]`);
  const mode = name => { click('#symbols-open'); click('[data-mode='+name+']'); };
  return {js, find, cell, key, click, mode, storage, events, document, Event};
}

test('tap a cell first, then a key; a number of the grid only lights up; a key held fills several squares; erase', () => {
  const {js,find,cell,key} = game();
  js('newGame(null, 42)');
  const holes = js('puzzle.flat()'), answers = js('solution.flat()');
  const n = holes.find(v=>v && answers.filter((d,i)=>d===v && !holes[i]).length>=3);
  const targets = answers.flatMap((v,i) => v===n && !holes[i] ? [i] : []);
  cell(targets[0]); key(n);
  assert.equal(js('board.flat()')[targets[0]],n);
  cell(holes.indexOf(n));
  assert.equal(js('selectedNum'),null);
  assert.equal(js('document.querySelectorAll(".highlight,.sd-cell.selected").length'),holes.filter(d=>d===n).length+1);
  assert.equal(find('.num-selected').dataset.v,String(n));
  cell(targets[1]);
  assert.equal(js('board.flat()')[targets[1]],0);                     // exploring places nothing
  cell(targets[1]); key(n);
  assert.equal(js('selectedNum'),n);
  cell(targets[1]); cell(targets[2]);
  assert.ok(targets.slice(0,3).every(i=>js('board.flat()')[i]===n));
  const other = holes.findIndex(v=>v && v!==n);
  cell(other);
  assert.equal(js('selectedNum'),null);                               // the key is let go
  for (const i of holes.flatMap((v,i)=>v?[]:[i])) if (!js('board.flat()')[i]) cell(i);
  assert.equal(js('mistakes'),0);
  cell(targets[0]); key(0);
  assert.equal(js('board.flat()')[targets[0]],0);
  assert.equal(js('mistakes'),0);
  cell(targets[0]);
  key(n); cell(targets[0]);
  assert.equal(js('board.flat()')[targets[0]],n);
});

test('four modes change symbols, candidates and keyboard together, with no loss of state', () => {
  const {js, find, click, cell, key, mode, document, Event} = game({ storage: new Map([['sudoku-player-name', 'Lili']]) });
  const i = js('puzzle.flat().indexOf(0)');
  cell(i); click('#notes-toggle'); key(1); key(6);
  js('timerSecs=42; mistakes=1; bestTimes.easy=99');
  const state = 'JSON.stringify([puzzle,board,notes.flat().map(s=>[...s]),timerSecs,mistakes,bestTimes,selected,dailyDate])';
  const before=js(state);
  for (const lang of ['en','pl','fr']) {
    click('#nick-form [data-lang='+lang+']');
    for (const name of ['digits','objects','seasonal','letters']) {
      mode(name);
      assert.equal(js(state),before);
      const labels=[...document.querySelectorAll('.num-btn:not(.erase-btn)')].map(b=>b.getAttribute('aria-label'));
      assert.equal(new Set(labels).size,9);
      assert.ok(labels.every(v=>v && v!=='undefined'));
      assert.equal(document.querySelectorAll('.note.vis').length,2);
      if (['digits','letters'].includes(name)) {
        assert.equal(find('.note.vis').textContent,name==='digits'?'1':'A');
      } else if (name === 'seasonal') {
        assert.equal(find('.note.vis .season-art').dataset.value,'1');
        assert.equal(document.querySelectorAll('#numpad .season-art').length,9);
        assert.equal(document.querySelectorAll('.note.vis .season-art').length,2);
        assert.equal(find('#board').textContent.trim(),'');
      } else {
        assert.equal(find('.note.vis use').getAttribute('href'),'#art-heli');
        assert.equal(document.querySelectorAll('#numpad use').length,9);
        for (const use of document.querySelectorAll('use')) assert.ok(find(use.getAttribute('href')));
        assert.equal(find('#board').textContent.trim(),'');
      }
    }
  }
  key(0); click('#notes-toggle');
  const v=js('solution.flat()')[i];
  document.dispatchEvent(Object.assign(new Event('keydown'),{key:String.fromCharCode(96+v)}));
  assert.equal(js('board.flat()')[i],v);
});

test('reload an unfinished random or daily game, preserve preferences, discard corrupt saves', () => {
  for (const level of ['easy','medium','hard','daily']) {
    const {js, storage, mode, click, cell, key}=game();
    if (level!=='daily') click('[data-diff='+level+']');
    const indexes=js('puzzle.flat().flatMap((d,i)=>d?[]:[i])');
    cell(indexes[0]); key(js('solution.flat()')[indexes[0]]);
    cell(indexes[1]); click('#notes-toggle'); key(4);
    click('#header .theme-toggle'); click('#looks-list [data-look=calm]'); mode('objects');
    js('timerSecs=127; saveProgress()');
    const state='JSON.stringify([pack,look,board,puzzle,notes.flat().map(s=>[...s]),timerSecs,difficulty,dailyMode,notesMode])';
    const restored=game({storage});
    assert.equal(restored.js(state),js(state));
    restored.click('#newbtn');
    assert.ok(!storage.has('sudoku-progress-v1'));
    storage.set('sudoku-progress-v1','{bad');
    assert.equal(game({storage}).js('timerSecs'),0);
  }
});

test('install entry of the menu: manual guide, native prompt and installed mode', async () => {
  for (const ua of ['iPhone','Android']) {
    const {find,click}=game({ua});
    assert.equal(find('#install-menu').hidden,false);
    click('#install-menu');
    assert.match(find('#install-steps').textContent,ua==='iPhone'?/Safari/:/Chrome/);
    assert.ok(game({ua,standalone:true}).find('#install-menu').hidden);
  }
  const {events,js,Event}=game();
  let calls=0;
  events.dispatchEvent(Object.assign(new Event('beforeinstallprompt'),{prompt:async()=>calls++,userChoice:Promise.resolve({outcome:'accepted'})}));
  await js('installSudoku()');
  assert.equal(calls,1);
});

test('offline cache under a subdirectory covers launch links and excludes unrelated requests', async () => {
  const listeners={}, store=new Map();
  const cache={
    addAll: async urls => { for(const url of urls) {
      const path=url.slice(base.length);
      store.set(url,read(!path || path.endsWith('/') ? path+'index.html' : path));
    }},
    match: key => store.get(key),
  };
  runInNewContext(read('sudoku-sw.js'),{
    URL, caches:{open:async()=>cache,keys:async()=>[]},fetch:async()=>{throw Error('offline')},
    self:{registration:{scope:base},clients:{claim:async()=>{}},addEventListener:(name,fn)=>listeners[name]=fn},
  });
  let pending;
  for (const name of ['install','activate']) {
    listeners[name]({waitUntil:p=>pending=p}); await pending;
  }
  const get=path=>{
    let response;
    listeners.fetch({request:{method:'GET',url:new URL(path,base).href},respondWith:p=>response=p});
    return response;
  };
  assert.equal(await get(JSON.parse(read('sudoku.webmanifest')).start_url),html);
  assert.equal(await get('sudoku.html?lang=pl'),html);
  for (const name of Object.keys(game().js('seasons'))) {
    assert.match(await get('assets/seasons/'+name+'.webp'),/^RIFF[\s\S]{4}WEBP/);
  }
  for (const path of ['./','en/','fr/','pl/']) assert.match(await get(path),/sudoku.html/);
  for (const path of ['2048.html','sudoku.html?emulator','https://example.net/sudoku.html']) assert.equal(get(path),undefined);
});

test('a complete symbol can be erased and placed again, winning clears the save', () => {
  const {js,cell,key,find,storage}=game();
  js('newGame(null, 42)');
  const todo=js('solution.flat().flatMap((v,i) => puzzle.flat()[i] ? [] : [[i,v]])');
  const n=todo[0][1];
  const matching=todo.filter(([,v])=>v===n);
  key(n);
  for (const [i] of matching) cell(i);
  const button = find(`.num-btn[data-v="${n}"]`);
  assert.ok(button.disabled);
  assert.equal(js('selectedNum'),null);
  key(0);
  assert.ok(!button.disabled);
  key(n);
  assert.ok(button.disabled);
  for (const [i,v] of todo) if (v!==n) {cell(i); key(v);}
  assert.equal(js('won && mistakes===0'),true);
  assert.equal(storage.has('sudoku-progress-v1'),false);
});

test('a wrong guess costs one heart, switching filled squares never costs another', () => {
  const {js,cell,key,storage}=game();
  const first=js('puzzle.flat().indexOf(0)');
  cell(first); key(js('solution.flat()')[first]%9+1);
  assert.equal(js('mistakes'),1);
  const givens=js('puzzle.flat().flatMap((d,i)=>d?[i]:[])');
  for (const i of givens) cell(i);
  assert.equal(js('mistakes'),1);
  assert.equal(game({storage}).js('mistakes'),1);
});

test('four modes, two helicopters, and translated one-month badges independent of clicks', () => {
  const storage=new Map([['sudoku-pack','aviation']]);
  const {js,click,find,mode,document}=game({storage});
  assert.equal(js('pack'),'digits');
  assert.equal(find('[data-mode="aviation"]'),null);
  assert.equal(document.querySelectorAll('#pack-list button').length,4);
  assert.equal(document.querySelectorAll('#pack-list use[href="#art-heli"]').length,1);
  assert.equal(find('#pack-list .season-art').dataset.value,'1');
  const start=Date.UTC(2026,11,18), end=Date.UTC(2027,0,18);
  const tagged=()=>[...document.querySelectorAll('[data-new-label]')];
  js('updateFeatureBadges('+ (start-1) +')');
  assert.equal(tagged().length,0);
  js('updateFeatureBadges('+start+')');
  assert.equal(tagged().length,4);
  assert.ok(!find('[data-mode=seasonal]').hasAttribute('data-new-label'));
  const seasonStart=Date.UTC(2026,11,22), seasonEnd=Date.UTC(2027,0,22);
  js('Date.now=()=>'+seasonStart+'; updateFeatureBadges()');
  for(const [lang,label] of [['fr','NOUVEAU'],['en','NEW'],['pl','NOWOŚĆ']]) {
    click('#nick-form [data-lang='+lang+']');
    mode('objects');
    assert.equal(tagged().length,5);
    for(const sel of ['#symbols-open','#install-menu','[data-mode=letters]','[data-mode=objects]','[data-mode=seasonal]']) {
      assert.equal(find(sel).getAttribute('data-new-label'),label);
      assert.ok(find(sel).classList.contains('is-new'));
    }
    assert.ok(!find('[data-mode=digits]').hasAttribute('data-new-label'));
    assert.equal(find('#symbols-open').getAttribute('aria-label'),js("t('symbols')+' · '+t(pack)"));
  }
  js('updateFeatureBadges('+ (end-1) +')');
  assert.equal(tagged().length,5);
  js('updateFeatureBadges('+end+')');
  assert.equal(tagged().length,2);
  assert.ok(find('[data-mode=seasonal]').hasAttribute('data-new-label'));
  js('updateFeatureBadges('+ (seasonEnd-1) +')');
  assert.equal(tagged().length,2);
  js('Date.now=()=>'+seasonEnd+'; updateFeatureBadges()');
  mode('seasonal');
  assert.equal(tagged().length,0);
  assert.equal([...storage.keys()].filter(k=>/new/i.test(k)).length,0);
});

test('existing histories, best times, daily results and online queue survive updates and reloads', () => {
  const previous=Array.from({length:100},(_,i)=>({id:i+1,name:'Test',time:i+20,hearts:2,date:'2026-11-10'}));
  const raw=JSON.stringify(previous);
  const entries=[
    ...['easy','medium','hard'].flatMap(d=>[['sudoku-scores-'+d,raw],['sudoku-best-'+d,'20']]),
    ['sudoku-daily-2026-11-10-done','1'],['sudoku-daily-2026-11-10-best','20'],
    ['sudoku-scores-daily-2026-11-10',raw],['sudoku-online-queue','[{"board":"medium","time":120}]'],
    ['sudoku-player-name','Test'],['sudoku-online-synced','Test|uid']
  ];
  const storage=new Map(entries);
  const {click,mode,js,cell,key:press}=game({storage});
  for(const name of ['objects','letters','seasonal','digits']) mode(name);
  click('#nick-form [data-lang=en]'); click('#header .theme-toggle'); click('#looks-list [data-look=clear]');
  click('[data-diff=medium]'); click('#newbtn');
  const move=js('puzzle.flat().indexOf(0)');
  cell(move); press(js('solution.flat()')[move]);
  assert.ok(storage.has('sudoku-progress-v1'));
  const reload=game({storage});
  for(const [key,value] of entries) assert.equal(storage.get(key),value,key);
  const key='sudoku-scores-medium';
  assert.equal(reload.js('scoreKey()'),key);
  reload.js('timerSecs=350; doWin(); ovName.value="Test"');
  reload.find('#ov-form').dispatchEvent(new reload.Event('submit'));
  const saved=JSON.parse(storage.get(key));
  assert.equal(saved.length,101);
  assert.deepEqual(saved.slice(0,100),previous);
  assert.equal(saved[100].time,350);
  assert.equal(reload.document.querySelectorAll('#sb-list .sb-row').length,10);
  for(const [k,value] of entries) if(k!==key) assert.equal(storage.get(k),value,k);
});

test('an unreadable local history is never overwritten', async () => {
  const key='sudoku-scores-easy';
  const storage=new Map([[key,'[incomplete']]);
  const {js,find,Event}=game({storage});
  js('newGame(null,42); timerSecs=180; doWin(); ovName.value="Test"');
  js('nickTaken = async () => false');
  find('#ov-form').dispatchEvent(new Event('submit'));
  await new Promise(done => setImmediate(done));
  assert.equal(storage.get(key),'[incomplete');
  assert.ok(js('pendingScore !== null'));
  assert.ok(find('#ov-online').textContent.includes('conservés'));
});

test('one local season per day, leap days, holiday boundaries and moving Easter', () => {
  const {js}=game();
  const at=js('(y,m,d,h=0) => themeForDate(new Date(y,m-1,d,h,0,0))');
  for(const year of [2026,2027,2028,2030,2035,2038,2099,2100]) {
    const count={};
    for (let month=1;month<=12;month++) for(let day=1;day<=new Date(year,month,0).getDate();day++){
      const current=at(year,month,day);
      assert.equal(current,at(year,month,day,23));
      count[current]=(count[current]||0)+1;
    }
    assert.deepEqual(Object.keys(count).sort(),Object.keys(js('seasons')).sort());
    assert.equal(count.christmas,31);
    assert.equal(count.love,8);
    assert.equal(count.halloween,14);
    assert.equal(count.easter,9);
    assert.equal(at(year,1,1),'snow');
    assert.equal(at(year,2,6,23),'snow');
    assert.equal(at(year,2,7),'love');
    assert.equal(at(year,2,14,23),'love');
    assert.equal(at(year,2,15),'snow');
    assert.equal(at(year,10,17,23),'harvest');
    assert.equal(at(year,10,18),'halloween');
    assert.equal(at(year,10,31,23),'halloween');
    assert.equal(at(year,11,1),'night');
    assert.equal(at(year,11,30,23),'night');
    assert.equal(at(year,12,1),'christmas');
    assert.equal(at(year,12,31,23),'christmas');
  }
  assert.equal(at(2028,2,29),'snow');
  for(const [y,m,d] of [[2026,4,5],[2027,3,28],[2028,4,16],[2038,4,25]]) {
    assert.equal(at(y,m,d-8,23),'spring');
    assert.equal(at(y,m,d-7),'easter');
    assert.equal(at(y,m,d+1,23),'easter');
    assert.equal(at(y,m,d+2),'spring');
  }
});

test('seasonal mode follows the calendar without resetting cells, marks, scores or input mode', () => {
  const storage=new Map([['sudoku-pack','premium'],['sudoku-best-easy','87']]);
  const {js,document,find,click,mode,key,cell}=game({storage});
  assert.equal(js('pack'),'seasonal');
  assert.equal(find('[data-mode=premium]'),null);
  js('newGame(null,42)');
  const [i,j]=js('puzzle.flat().flatMap((v,i)=>v?[]:[i])');
  cell(i);key(js('solution.flat()')[i]);
  cell(j);click('#notes-toggle');key(1);key(4);
  const state='JSON.stringify([board,puzzle,notes.flat().map(n=>[...n]),selected,selectedNum,notesMode,timerSecs,mistakes,bestTimes])';
  const before=js(state);
  const visits=[[1,1,'snow'],[2,7,'love'],[3,1,'spring'],[3,28,'easter'],[5,1,'flowers'],[6,1,'lake'],[7,1,'beach'],[8,1,'swiss'],[9,1,'harvest'],[10,31,'halloween'],[11,1,'night'],[12,1,'christmas']];
  for (const [m,d,name] of visits) {
    js('refreshSeason(new Date(2027,'+(m-1)+','+d+'))');
    assert.equal(js('season'),name);
    assert.equal(document.querySelectorAll('#pack-list [data-mode=seasonal]').length,1);
    assert.equal(document.querySelectorAll('#pack-list button').length,4);
    const art='assets/seasons/'+name+'.webp';
    const bytes=readFileSync(new URL('../'+art,import.meta.url));
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    for(const img of document.querySelectorAll('.season-art img')) assert.equal(img.getAttribute('src'),art);
    assert.equal(document.querySelectorAll('#board .note.vis .season-art').length,2);
    assert.equal(document.querySelectorAll('#board .cell-num .season-art').length,38);
    assert.equal(find('#symbols-open .season-art').dataset.value,'1');
    assert.equal(js(state),before);
    assert.equal(storage.get('sudoku-best-easy'),'87');
    const sheet=js('seasons[season]');
    for (const language of ['fr','en','pl']) {
      assert.equal(sheet[language].length,10);
      assert.equal(new Set(sheet[language]).size,10);
    }
    assert.equal(sheet.frames.length,9);
    for(const [x,y,size] of sheet.frames) assert.ok(Math.min(x,y,1254-x,1254-y)>=size/2);
  }
  mode('digits');
  js('refreshSeason(new Date(2027,6,1))');
  assert.equal(js('pack'),'digits');
  assert.equal(find('#board .season-art'),null);
  mode('seasonal');
  assert.equal(storage.get('sudoku-pack'),'seasonal');
  assert.equal(game({storage}).js('pack'),'seasonal');
});

test('day mode uses the illustrated cutout in every control and generic seasonal titles in all languages', () => {
  const {js,find,mode,click,key,cell,document}=game();
  mode('seasonal');
  click('#header .theme-toggle'); click('#looks-list [data-look=paper]');
  assert.ok(document.body.classList.contains('day'));
  cell(js('puzzle.flat().indexOf(0)'));
  click('#notes-toggle');
  key(1);
  for(const sel of ['#symbols-open','#pack-list','#numpad','.sd-cell.given','.note.vis']) {
    assert.ok(find(sel+' .season-art img'),sel);
  }
  assert.ok(find('filter#season-cutout'));
  assert.match(html,/body\.day \.season-art\s*\{[^}]*url\(#season-cutout\)/);
  for (const [language, labels] of [
    ['fr',['Fête d’été','Vendanges','Noël']],
    ['en',['Summer festival','Harvest','Christmas']],
    ['pl',['Letni festyn','Winobranie','Boże Narodzenie']]
  ]) {
    click('#nick-form [data-lang='+language+']');
    for(const [i,month] of [7,8,11].entries()) {
      js('refreshSeason(new Date(2027,'+month+',1))');
      assert.equal(js("t('seasonal')"),labels[i]);
      assert.ok(find('#symbols-open').title.endsWith(labels[i]));
      assert.ok(find('[data-mode=seasonal] .pack-name').textContent.startsWith(labels[i]));
    }
  }
});

test('keypad counts, statistics and daily streak read the saved data without changing it', () => {
  const row=(id,time)=>({id,name:'A',time,hearts:3,date:'2026-12-20'});
  const storage=new Map([
    ['sudoku-scores-easy',JSON.stringify([row(1,100),row(2,200)])],['sudoku-best-easy','90'],
    ['sudoku-daily-2026-12-20-done','1'],['sudoku-daily-2026-12-20-best','300'],
    ['sudoku-daily-2026-12-21-done','1'],['sudoku-daily-2026-12-21-best','400'],
    ['sudoku-scores-daily-2026-12-21',JSON.stringify([row(3,400)])],
  ]);
  const before=new Map(storage);
  const {js,find,cell,key}=game({storage});
  const stats=()=>JSON.parse(js('JSON.stringify(loadStats())'));
  assert.deepEqual(stats().easy,{won:3,time:390,best:90});
  assert.deepEqual(stats().daily,{won:2,time:700,best:300});
  const at=Date.UTC(2026,11,22,12);
  assert.equal(js(`dailyStreak(loadDoneDays(),${at})`),2);
  assert.equal(js(`dailyStreak(loadDoneDays(),${at+86400000})`),0);
  js('difficulty="easy"; newGame(null,42)');
  const i=js('puzzle.flat().indexOf(0)'), v=js('solution.flat()')[i];
  const left=()=>+find(`.num-btn[data-v="${v}"]`).dataset.left;
  const was=left();
  assert.equal(was,9-js('puzzle.flat()').filter(x=>x===v).length);
  cell(i); key(v);
  assert.equal(left(),was-1);
  cell(i); key(0);
  assert.equal(left(),was);
  js('timerSecs=150; doWin()');
  assert.deepEqual(stats().easy,{won:4,time:540,best:90});
  for(const [k,value] of before) assert.equal(storage.get(k),value,k);
});

test('a past Daily played for fun changes no score, statistic, streak or ranking, and survives a reload', () => {
  const storage=new Map([['sudoku-daily-2026-12-01-done','1'],['sudoku-best-medium','90'],['sudoku-scores-medium','[]']]);
  const before=new Map(storage);
  const {js,cell,key}=game({storage});
  js("startDailyChallenge(); newGame(null, strToSeed('sudoku-daily-2026-12-02'), '2026-12-02')");
  assert.equal(js('dailyMode'),false);
  const same=js("JSON.stringify(generatePuzzleSeeded('medium', mulberry32(strToSeed('sudoku-daily-2026-12-02'))).puzzle)");
  assert.equal(js('JSON.stringify(puzzle)'),same);
  const i=js('puzzle.flat().indexOf(0)');
  cell(i); key(js('solution.flat()')[i]);
  const again=game({storage});
  assert.equal(again.js('lateDay'),'2026-12-02');
  assert.equal(again.js('JSON.stringify(puzzle)'),same);
  again.js('timerSecs=77; doWin()');
  assert.equal(again.js('pendingScore'),null);
  assert.equal(storage.get('sudoku-late-2026-12-02'),'77');
  assert.ok(!storage.has('sudoku-stats-v1') && !storage.has('sudoku-daily-2026-12-02-done'));
  for(const [k,value] of before) assert.equal(storage.get(k),value,k);
  again.js('newGame()');
  assert.equal(again.js('lateDay'),null);
});

test('pause covers the grid, stops the clock and blocks input; sound choice is remembered; a win can be shared', () => {
  const storage=new Map();
  const {js,find,click,cell,key}=game({storage});
  js('newGame(null,42)');
  assert.ok(find('#pause-btn').disabled);
  const i=js('puzzle.flat().indexOf(0)'), v=js('solution.flat()')[i];
  cell(i);
  assert.ok(!find('#pause-btn').disabled);
  click('#pause-btn');
  assert.ok(js('paused') && js('timerIv')===null && !find('#pause-cover').hidden);
  key(v);
  assert.equal(js('board.flat()')[i],0);
  js('window.scrollTo=()=>{}; showHome()'); assert.ok(!find('#cal-modal').hidden); js('showGame()'); assert.ok(find('#cal-modal').hidden);
  assert.equal(js('timerIv'),null);
  click('#pause-resume');
  assert.ok(!js('paused') && js('timerIv')!==null && find('#pause-cover').hidden);
  key(v);
  assert.equal(js('board.flat()')[i],v);
  click('#pause-btn'); click('#newbtn');
  assert.ok(!js('paused') && find('#pause-cover').hidden);

  click('#sound-btn');
  assert.equal(storage.get('sudoku-sound'),'off');
  assert.equal(game({storage}).js('soundOn'),false);

  click('#nick-form [data-lang=en]');
  js('difficulty="medium"; newGame(null,42); timerSecs=402; doWin()');
  js('openShare(ovInfo)');
  assert.match(decodeURIComponent(decodeURIComponent(find('#share-wa').href)),/I solved a Sudoku \(Medium\) in 6:42\. Can you beat me/);
  js('window.removeEventListener=()=>{}; closeShare(); openShare()');
  assert.match(decodeURIComponent(decodeURIComponent(find('#share-wa').href)),/Come and lose|The rematch is free too/);
});

test('a new player plays at once and is asked for a nickname on the first win; the name at the top opens the window at any time', async () => {
  const later = () => new Promise(done => setImmediate(done));
  const a = game();
  assert.equal(a.find('#nick-modal').hidden, true);
  a.click('#me-btn');
  assert.equal(a.find('#nick-modal').hidden, false);
  assert.equal(a.find('#nick-cancel').hidden, false);
  a.click('#nick-cancel');                                              // it can be closed without choosing one
  assert.equal(a.find('#nick-modal').hidden, true);
  assert.equal(a.storage.get('sudoku-player-name'), undefined);
  a.js('nickTaken = async n => n === "Marie"');
  const win = () => a.js('difficulty="easy"; newGame(null,42); timerSecs=402; doWin(); renderOverlay()');
  const save = async n => { a.find('#ov-name').value = n; a.find('#ov-form').dispatchEvent(new a.Event('submit')); await later(); };
  const saved = () => JSON.parse(a.storage.get('sudoku-scores-easy') ?? '[]').map(s => s.name);
  win();
  assert.ok(a.find('#ov-form').classList.contains('on'));
  await save('  ');
  assert.deepEqual(saved(), []);
  await save('Marie');                                                  // already in a ranking: "Is it you?"
  assert.equal(a.find('#nick-modal').hidden, false);
  assert.match(a.find('#nick-same p').textContent, /^Marie existe déjà\. C’est toi/);
  assert.deepEqual(saved(), []);
  a.find('#nick-change').click();
  assert.equal(a.find('#nick-same').hidden, true);
  a.click('#nick-cancel');
  await save('Marie');
  a.find('#nick-yes').click();
  assert.equal(a.storage.get('sudoku-player-name'), 'Marie');
  assert.equal(a.find('#nick-modal').hidden, true);
  assert.deepEqual(saved(), ['Marie']);                                 // the waiting win is saved, once
  win();
  assert.equal(a.find('#ov-form').classList.contains('on'), false);     // never asked again
  assert.deepEqual(saved(), ['Marie', 'Marie']);
  const b = game({ storage: a.storage });
  assert.equal(b.find('#nick-modal').hidden, true);
  assert.equal(b.find('#me-name').textContent, 'Marie');
});

test('a win waiting for a nickname is also saved from the window at the top; a free nickname needs no question', async () => {
  const later = () => new Promise(done => setImmediate(done));
  for (const top of [true, false]) {
    const a = game();
    a.js('nickTaken = async () => false; difficulty="easy"; newGame(null,42); timerSecs=402; doWin()');
    if (top) { a.click('#me-btn'); a.find('#nick-input').value = 'Zoe'; await a.js('submitNick({ preventDefault() {} })'); }
    else { a.find('#ov-name').value = 'Zoe'; a.find('#ov-form').dispatchEvent(new a.Event('submit')); await later(); }
    assert.equal(a.find('#nick-modal').hidden, true);
    assert.deepEqual(JSON.parse(a.storage.get('sudoku-scores-easy')).map(s => [s.name, s.time]), [['Zoe', 402]]);
    assert.equal(a.find('#me-name').textContent, 'Zoe');
  }
});

test('the time of each move is kept with the game, erased squares too; an older saved game has none', () => {
  const storage = new Map([['sudoku-player-name', 'Lili']]), a = game({ storage });
  a.js('newGame(null, 42)');
  const holes = a.js('puzzle.flat()').flatMap((v, i) => v ? [] : [i]), answer = a.js('solution.flat()');
  const put = (i, secs) => { a.js(`timerSecs += ${secs}; selectedNum = null; selected = { r: ${Math.floor(i / 9)}, c: ${i % 9} }; onNumInput(${answer[i]})`); };
  put(holes[0], 0); put(holes[1], 7);
  a.js('onNumInput(0)');
  put(holes[2], 30);
  const log = [[holes[0], answer[holes[0]], 0], [holes[1], answer[holes[1]], 7], [holes[1], 0, 0], [holes[2], answer[holes[2]], 30]];
  assert.deepEqual(JSON.parse(a.js('JSON.stringify(moveLog)')), log);
  const again = game({ storage });
  assert.deepEqual(JSON.parse(again.js('JSON.stringify(moveLog)')), log);
  assert.equal(again.js('thinking()'), 0);
  const saved = JSON.parse(storage.get('sudoku-progress-v1'));
  delete saved.moves;
  storage.set('sudoku-progress-v1', JSON.stringify(saved));
  const old = game({ storage });
  assert.equal(old.js('moveLog'), null);
  assert.equal(old.js('board.flat().filter(Boolean).length'), 2);
});

test('a Daily whose answers were seen saves nothing: no star, no score, no statistics, and older results stay', () => {
  const storage = new Map([['sudoku-player-name', 'Lili'], ['sudoku-best-easy', '100']]), a = game({ storage });
  a.js('startDailyChallenge()');
  storage.set(`sudoku-daily-${a.js('dailyDate')}-seen`, '1');
  const before = [...storage].filter(([k]) => k !== 'sudoku-progress-v1');
  a.js('timerSecs = 300; won = false; doWin()');
  assert.deepEqual([...storage].filter(([k]) => k !== 'sudoku-progress-v1'), before);
  assert.equal(a.js('ovInfo.trained'), true);
  assert.equal(game({ storage }).js('dailyMode'), false);
});

for (const start of ["difficulty='easy'; newGame(null, 42)", "difficulty='hard'; newGame(null, 42)", 'startDailyChallenge()']) test('continue after three mistakes, kept on this device only: ' + start, () => {
  const storage = new Map([['sudoku-player-name', 'Lili']]), g = game({storage}), {js,cell,key,click,find} = g;
  js("window.SudokuOnline={}; var sent=0; submitOnline=()=>{sent++}");
  js(start);
  const todo = js('solution.flat().flatMap((v,i) => puzzle.flat()[i] ? [] : [[i,v]])'), wrong = () => js(`selected={r:${Math.floor(todo[0][0]/9)},c:${todo[0][0]%9}}; onNumInput(${todo[0][1]%9+1})`);
  wrong(); wrong(); wrong();
  js('doGameOver()');
  assert.ok(find('#overlay').classList.contains('lose'));
  click('#ov-continue');
  assert.equal(js('gameOver'), false);
  assert.ok(!find('#overlay').classList.contains('on'));
  wrong(); wrong();
  assert.equal(js('mistakes'), 5); assert.match(find('#hearts-label').textContent, /5$/);
  const again = game({storage}); assert.equal(again.js('helped && mistakes'), 5);       // closed and opened again
  const before = JSON.stringify([...storage].filter(([k]) => /-scores-|-best|-done|stats|late/.test(k)));
  for (const [i,v] of todo) js(`selected={r:${Math.floor(i/9)},c:${i%9}}; selectedNum=null; onNumInput(${v})`);
  assert.equal(js('won'), true); assert.equal(js('sent'), 0);
  assert.equal(JSON.stringify([...storage].filter(([k]) => /-scores-|-best|-done|stats|late/.test(k))), before);
  const kept = [...storage].filter(([k]) => k.startsWith('sudoku-helped-'));
  assert.equal(kept.length, 1); assert.equal(JSON.parse(kept[0][1])[0].mistakes, 5);
  js('newGame(null, 43)'); assert.equal(js('helped'), false);
  js('mistakes=3'); assert.equal(js('outOfHearts()'), true);
});
