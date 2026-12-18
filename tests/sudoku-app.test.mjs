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
    CSS:{supports:()=>true}, innerWidth:375, innerHeight:812, isSecureContext:true,
    addEventListener: events.addEventListener.bind(events),
    requestAnimationFrame: fn => fn(), setInterval:()=>1, clearInterval(){}, setTimeout(){}, clearTimeout(){},
  });
  sandbox.window = sandbox;
  const js = code => runInContext(code,sandbox,{timeout:30000});
  js(find('script:not([src])').textContent);
  js('playPlace = playComplete = playError = drawBigSplat = drawSplat = () => {}');
  const click = sel => { const el = find(sel); assert.ok(el, sel); el.click(); };
  const cell = i => click(`.sd-cell[data-r="${Math.floor(i/9)}"][data-c="${i%9}"]`);
  const key = v => click(`.num-btn[data-v="${v}"]`);
  const mode = name => { click('#symbols-open'); click('[data-mode='+name+']'); };
  return {js, find, cell, key, click, mode, storage, events, document, Event};
}

test('tap a cell first, then select from grid or keypad and repeat, erase, switch sources', () => {
  const {js,find,cell,key} = game();
  js('newGame(null, 42)');
  const holes = js('puzzle.flat()'), answers = js('solution.flat()');
  const n = holes.find(v=>v && answers.filter((d,i)=>d===v && !holes[i]).length>=3);
  const targets = answers.flatMap((v,i) => v===n && !holes[i] ? [i] : []);
  cell(targets[0]); key(n);
  assert.equal(js('board.flat()')[targets[0]],n);
  cell(holes.indexOf(n));
  assert.equal(js('selectedNum'),n);
  assert.equal(js('document.querySelectorAll(".highlight,.sd-cell.selected").length'),holes.filter(d=>d===n).length+1);
  assert.equal(find('.num-selected').dataset.v,String(n));
  cell(targets[1]); cell(targets[2]);
  assert.ok(targets.slice(0,3).every(i=>js('board.flat()')[i]===n));
  const other = holes.findIndex(v=>v && v!==n);
  cell(other);
  assert.equal(js('selectedNum'),holes[other]);
  cell(targets[0]); key(0);
  assert.equal(js('board.flat()')[targets[0]],0);
  assert.equal(js('mistakes'),0);
  cell(targets[0]);
  key(n); cell(targets[0]);
  assert.equal(js('board.flat()')[targets[0]],n);
});

test('five packs change symbols, candidates and keyboard together, with no loss of state', () => {
  const {js, find, click, cell, key, mode, document, Event} = game();
  const i = js('puzzle.flat().indexOf(0)');
  cell(i); click('#notes-toggle'); key(1); key(6);
  js('timerSecs=42; mistakes=1; bestTimes.easy=99');
  const state = 'JSON.stringify([puzzle,board,notes.flat().map(s=>[...s]),timerSecs,mistakes,bestTimes,selected,dailyDate])';
  const before=js(state);
  for (const lang of ['en','pl','fr']) {
    click('#header [data-lang='+lang+']');
    for (const name of ['digits','objects','aviation','premium','letters']) {
      mode(name);
      assert.equal(js(state),before);
      const labels=[...document.querySelectorAll('.num-btn:not(.erase-btn)')].map(b=>b.getAttribute('aria-label'));
      assert.equal(new Set(labels).size,9);
      assert.ok(labels.every(v=>v && v!=='undefined'));
      assert.equal(document.querySelectorAll('.note.vis').length,2);
      if (['digits','letters'].includes(name)) {
        assert.equal(find('.note.vis').textContent,name==='digits'?'1':'A');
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
    click('#header .theme-toggle'); mode('aviation');
    js('timerSecs=127; saveProgress()');
    const state='JSON.stringify([pack,isDayMode,board,puzzle,notes.flat().map(s=>[...s]),timerSecs,difficulty,dailyMode,notesMode])';
    const restored=game({storage});
    assert.equal(restored.js(state),js(state));
    restored.click('#newbtn');
    assert.ok(!storage.has('sudoku-progress-v1'));
    storage.set('sudoku-progress-v1','{bad');
    assert.equal(game({storage}).js('timerSecs'),0);
  }
});

test('install offer, snooze, manual guide, native prompt and installed modes', async () => {
  for (const ua of ['iPhone','Android']) {
    const {find,click,storage}=game({ua});
    assert.equal(find('#install-offer').hidden,false);
    click('#install-now');
    assert.match(find('#install-steps').textContent,ua==='iPhone'?/Safari/:/Chrome/);
    assert.ok(game({ua,storage}).find('#install-offer').hidden);
    assert.ok(game({ua,standalone:true}).find('#install-menu').hidden);
  }
  const {events,js,find,Event}=game();
  let calls=0;
  events.dispatchEvent(Object.assign(new Event('beforeinstallprompt'),{prompt:async()=>calls++,userChoice:Promise.resolve({outcome:'accepted'})}));
  await js('installSudoku()');
  assert.equal(calls,1);
  events.dispatchEvent(new Event('appinstalled'));
  assert.ok(find('#install-menu').hidden && find('#install-offer').hidden);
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
