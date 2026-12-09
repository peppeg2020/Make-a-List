import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const operations = html.slice(html.indexOf('function pasteTextTasks('), html.indexOf('function onSearch('));
const storage = html.slice(html.indexOf('function save()'), html.indexOf('// ══', html.indexOf('async function load()')));
function setup() {
  const stored = new Map();
  const input = {value:'', selectionStart:0, selectionEnd:0, focus(){this.focused = true;}};
  const scroll = {scrollTop:480};
  const c = vm.createContext({
    lists:[{id:1, items:[{id:9,text:'Existing 📷',done:true,image:'data:image/png;base64,eA=='}]}],
    deletedLists:[],nextListId:2,nextItemId:10,activeListId:1,backupRevision:0,listsDatabase:null,
    search:'',
    document:{getElementById:id=>{
      if (id === 'list-scroll') return scroll;
      assert.equal(id,'task-input');return input;
    }},
    localStorage:{setItem:(k,v)=>stored.set(k,v),getItem:k=>stored.get(k)},
    activeList(){return c.lists.find(l=>l.id===c.activeListId);},
    pruneDeletedLists(){},scheduleAutoBackup(){c.backups=(c.backups||0)+1;},
    haptic(){},renderDetailScreen(){c.renders=(c.renders||0)+1;},
    clearSearch(){c.search='';c.renderDetailScreen();},
    reportStorageFailure(){throw Error('Storage failure');},
    openListsDatabase:async()=>{throw Error('Fallback storage');}
  });
  vm.runInContext(storage+'\n'+operations,c);
  return {c,input,scroll,stored,paste(text){let prevented=false;c.pasteTextTasks({clipboardData:{getData:type=>{assert.equal(type,'text/plain');return text;}},preventDefault(){prevented=true;}});return prevented;}};
}
const plain = x => JSON.parse(JSON.stringify(x));

test('multiline paste preserves order, emoji, punctuation, duplicates and normal unchecked card fields',async()=>{
  const f=setup();const existing=plain(f.c.lists[0].items[0]);
  assert(f.paste('😳 Turn off valve\r\n\r\n  Wallet  \n \t\n🪥 Toothpaste & <floss>\rWallet\n'));
  const items=plain(f.c.lists[0].items);
  assert.deepEqual(items.map(i=>i.text),['😳 Turn off valve','Wallet','🪥 Toothpaste & <floss>','Wallet','Existing 📷']);
  assert.deepEqual(items.at(-1),existing);
  for (const [i,item] of items.slice(0,4).entries()) {
    assert.equal(item.id,10+i);assert.equal(item.done,false);assert.equal(item.image,null);
    assert.equal(typeof item.createdAt,'number');assert.equal(item.updatedAt,item.createdAt);
  }
  assert.equal(f.c.nextItemId,14);assert.equal(f.c.renders,1);assert.equal(f.c.backups,1);
  assert.equal(f.input.value,'');assert.equal(f.input.focused,true);
  assert.equal(f.scroll.scrollTop,0);
  const snapshot=JSON.parse(f.stored.get('mylists_data'));
  assert.deepEqual(snapshot.lists[0].items,items);
  f.c.lists=[];await f.c.load();assert.deepEqual(plain(f.c.lists[0].items),items);assert.equal(f.c.nextItemId,14);
});
test('single-line paste remains native and single entry adds only on submission',()=>{
  const f=setup();assert.equal(f.paste('🪥 One item'),false);assert.equal(f.c.lists[0].items.length,1);
  f.input.value='  🪥 One item  ';f.c.addTextTask();
  assert.equal(f.c.lists[0].items[0].text,'🪥 One item');assert.equal(f.c.lists[0].items.length,2);
  assert.equal(f.scroll.scrollTop,0);
});
test('adding keeps a matching search and clears one that would hide the first new card',()=>{
  for (const [query, expected] of [[' wALlet ', ' wALlet '], ['keys', '']]) {
    const f=setup();f.c.search=query;
    f.c.addTextTask('Wallet\nKeys');
    assert.equal(f.c.search,expected);assert.equal(f.scroll.scrollTop,0);
    assert.equal(f.c.renders,1);
  }
});
test('blank input and blank multiline paste create no cards or saves',()=>{
  for(const text of ['', '   ', '\n\r\n \t\r']) {
    const f=setup();f.input.value=text;f.c.addTextTask();
    assert.equal(f.c.lists[0].items.length,1);assert.equal(f.c.nextItemId,10);assert.equal(f.stored.size,0);
    assert.equal(f.scroll.scrollTop,480);
  }
  const f=setup();assert(f.paste('\r\n \n'));assert.equal(f.stored.size,0);
});
test('multiline paste replaces selection and preserves surrounding input text',()=>{
  const f=setup();f.input.value='Before REPLACE after';f.input.selectionStart=7;f.input.selectionEnd=14;
  f.paste('first\nsecond');assert.deepEqual(plain(f.c.lists[0].items.slice(0,2)).map(i=>i.text),['Before first','second after']);
});
test('missing clipboard data or active list is safe and does not intercept paste',()=>{
  const f=setup();f.c.pasteTextTasks({});f.c.activeListId=null;
  assert.equal(f.paste('a\nb'),false);f.c.addTextTask('a\nb');assert.equal(f.stored.size,0);
});
test('bulk additions use the existing IndexedDB save and backup path',()=>{
  const f=setup();let saved;
  f.c.listsDatabase={};f.c.writeListsSnapshot=snapshot=>{saved=plain(snapshot);return Promise.resolve();};
  f.paste('First\nSecond');assert.deepEqual(saved.lists[0].items.map(i=>i.text),['First','Second','Existing 📷']);
  assert.equal(saved.nextItemId,12);assert.equal(f.c.backups,1);
});
test('all inline scripts parse and the unchanged input delegates paste and Enter',()=>{
  for(const [,script] of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(script);
  assert.match(html, /onpaste="pasteTextTasks\(event\)"/);
  assert.match(html, /onkeydown="if\(event.key==='Enter'\)\{event.preventDefault\(\);addTextTask\(\);\}"/);
});
