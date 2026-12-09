import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const duplicate = html.slice(html.indexOf('let duplicateListSourceId ='), html.indexOf('// ── Sort Items'));
const storage = html.slice(html.indexOf('function save()'), html.indexOf('// ══', html.indexOf('async function load()')));
const plain = value => JSON.parse(JSON.stringify(value));
const photo = 'data:image/png;base64,eA==';
function setup() {
  const elements = new Map();
  for (const id of ['duplicate-list-name','duplicate-list-modal']) elements.set(id, {
    value:'',style:{display:'none'},focus(){this.focused=true;},select(){this.selected=true;}
  });
  const stored = new Map(), timers = [], opened = [];
  const c = vm.createContext({
    lists:[{id:1,name:'Road Trip 🏜️',icon:'🚗',createdAt:11,updatedAt:22,items:[
      {id:10,text:'First 😳',done:true,image:photo,createdAt:12,updatedAt:21},
      {id:11,text:'Second',done:false,image:null,images:[photo,photo],createdAt:13,updatedAt:20},
      {id:12,text:'',done:true,image:photo,images:[photo],createdAt:14,updatedAt:19}
    ]},{id:2,name:'Other list',icon:'📝',items:[]}],
    deletedLists:[{list:{id:3,items:[]},deletedAt:Date.now()}],
    activeListId:1,nextListId:4,nextItemId:13,backupRevision:0,listsDatabase:null,
    document:{getElementById:id=>{assert(elements.has(id));return elements.get(id);}},
    localStorage:{setItem:(k,v)=>stored.set(k,v),getItem:k=>stored.get(k)},
    setTimeout:fn=>timers.push(fn),
    getList:id=>c.lists.find(list=>list.id===id),
    activeList:()=>c.lists.find(list=>list.id===c.activeListId),
    closeListMenu:()=>{c.menuClosed=true;},
    pruneDeletedLists(){},scheduleAutoBackup:()=>{c.backups=(c.backups||0)+1;},
    reportStorageFailure(){throw Error('Unexpected storage failure');},
    openList:id=>{c.activeListId=id;opened.push(id);},
    openListsDatabase:async()=>{throw Error('Use fallback storage');}
  });
  vm.runInContext(storage+'\n'+duplicate,c);
  return {c,stored,timers,opened,input:elements.get('duplicate-list-name'),modal:elements.get('duplicate-list-modal')};
}

test('fresh copy keeps all cards, text, icon, order and photos; original is unchanged',()=>{
  const f=setup(), before=plain(f.c.lists), trash=plain(f.c.deletedLists);
  f.c.openDuplicateListModal();
  assert.equal(f.input.value,'Road Trip 🏜️ (copy)');assert.equal(f.modal.style.display,'flex');
  f.timers[0]();assert(f.input.focused);assert(f.input.selected);
  f.input.value='  Phoenix — next trip  ';f.c.doDuplicateList();
  const copy=f.c.lists[2];
  assert.deepEqual(plain(f.c.lists.slice(0,2)),before);assert.deepEqual(plain(f.c.deletedLists),trash);
  assert.equal(copy.id,4);assert.equal(copy.name,'Phoenix — next trip');assert.equal(copy.icon,'🚗');
  assert.deepEqual(plain(copy.items.map(i=>i.text)),before[0].items.map(i=>i.text));
  for(const [index,item] of copy.items.entries()) {
    assert.equal(item.id,13+index);assert.equal(item.done,false);
    assert.equal(item.image,before[0].items[index].image);
    assert.deepEqual(plain(item.images||[]),before[0].items[index].images||[]);
    assert.equal(item.createdAt,copy.createdAt);assert.equal(item.updatedAt,copy.updatedAt);
  }
  assert(copy.createdAt>22);assert.equal(copy.updatedAt,copy.createdAt);
  assert.equal(f.c.nextListId,5);assert.equal(f.c.nextItemId,16);
  assert.deepEqual(f.opened,[4]);assert.equal(f.c.activeListId,4);
  assert.equal(f.modal.style.display,'none');assert.equal(f.c.backups,1);
});

test('later card/photo edits and checkmarks in either list are independent',()=>{
  const f=setup();f.c.openDuplicateListModal();f.c.doDuplicateList();
  const source=f.c.lists[0], copy=f.c.lists[2];
  copy.items[1].images.push('new photo');copy.items[0].text='Edited copy';copy.items[0].done=true;
  assert.equal(source.items[1].images.length,2);assert.equal(source.items[0].text,'First 😳');
  source.items[2].images[0]='edited source';source.items[1].done=true;
  assert.equal(copy.items[2].images[0],photo);assert.equal(copy.items[1].done,false);
});

test('cancel and stale callbacks/submission do not create copies or change counters',()=>{
  const f=setup(),before=plain(f.c.lists);
  f.c.openDuplicateListModal();f.c.closeDuplicateListModal();f.timers[0]();f.c.doDuplicateList();
  assert.deepEqual(plain(f.c.lists),before);assert.equal(f.c.nextListId,4);assert.equal(f.c.nextItemId,13);
  assert.equal(f.stored.size,0);assert(!f.input.focused);
});

test('blank name creates nothing, a removed source is safe, and no active list opens nothing',()=>{
  const f=setup();f.c.openDuplicateListModal();f.input.value=' \t ';f.c.doDuplicateList();
  assert.equal(f.c.lists.length,2);assert.equal(f.modal.style.display,'flex');assert.equal(f.stored.size,0);
  f.c.lists.shift();f.input.value='Trip';f.c.doDuplicateList();assert.equal(f.c.lists.length,1);
  assert.equal(f.modal.style.display,'none');assert.equal(f.c.nextItemId,13);
  f.c.activeListId=null;f.c.openDuplicateListModal();assert.equal(f.modal.style.display,'none');
});

test('dialog keeps its chosen source even if the active list changes',()=>{
  const f=setup();f.c.openDuplicateListModal();f.c.activeListId=2;f.c.doDuplicateList();
  assert.equal(f.c.lists[2].items.length,3);assert.equal(f.c.lists[2].icon,'🚗');
});

test('empty lists duplicate, repeated submit creates one copy, and later copies have fresh IDs',()=>{
  const f=setup();f.c.activeListId=2;f.c.openDuplicateListModal();f.c.doDuplicateList();f.c.doDuplicateList();
  assert.equal(f.c.lists.length,3);assert.equal(f.c.lists[2].items.length,0);assert.equal(f.c.nextItemId,13);
  f.c.activeListId=1;f.c.openDuplicateListModal();f.c.doDuplicateList();
  assert.equal(f.c.lists[3].id,5);assert.equal(f.c.lists[3].items[0].id,13);
});

test('source and copy survive save/load with counters and completion states intact',async()=>{
  const f=setup();f.c.openDuplicateListModal();f.c.doDuplicateList();
  const before=plain(f.c.lists);
  assert.deepEqual(JSON.parse(f.stored.get('mylists_data')).lists,before);
  f.c.lists=[];await f.c.load();
  assert.deepEqual(plain(f.c.lists),before);assert.equal(f.c.nextListId,5);assert.equal(f.c.nextItemId,16);
});

test('duplication uses the existing IndexedDB save and automatic backup path',()=>{
  const f=setup();let snapshot;
  f.c.listsDatabase={};f.c.writeListsSnapshot=data=>{snapshot=plain(data);return Promise.resolve();};
  f.c.openDuplicateListModal();f.c.doDuplicateList();
  assert.equal(snapshot.lists.length,3);assert(snapshot.lists[2].items.every(i=>!i.done));
  assert.equal(snapshot.nextItemId,16);assert.equal(f.c.backups,1);
});
