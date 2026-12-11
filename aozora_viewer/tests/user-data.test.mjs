import test from 'node:test';import assert from 'node:assert/strict';import {indexedDB} from 'fake-indexeddb';
globalThis.indexedDB=indexedDB;const local=new Map();const available={get length(){return local.size;},key:i=>[...local.keys()][i],getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)};globalThis.localStorage=available;
const state=await import('../user-data.js');const marks=[{block:2,offset:14}];
test('existing favorite and bookmark keys migrate without being renamed or emptied',async()=>{
 local.set('aozora:favorites',JSON.stringify([624,42]));local.set('aozora:bookmarks:624',JSON.stringify(marks));await state.initPersonal();assert.deepEqual(state.getPersonal('favorites'),[624,42]);assert.deepEqual(state.getPersonal('bookmarks:624'),marks);
 await state.savePersonal('favorites',[624,42]);await state.savePersonal('bookmarks:624',marks);
});
test('a missing or malformed primary key recovers from its local backup',()=>{
 local.delete('aozora:favorites');local.set('aozora:bookmarks:624','{');assert.deepEqual(state.getPersonal('favorites'),[624,42]);assert.deepEqual(state.getPersonal('bookmarks:624'),marks);assert.deepEqual(JSON.parse(local.get('aozora:favorites')),[624,42]);
});
test('loss of localStorage copies can recover from the independent IndexedDB copy',async()=>{
 local.clear();const fresh=await import('../user-data.js?fresh');const result=await fresh.initPersonal();assert(result.restored>=2);assert.deepEqual(fresh.getPersonal('favorites'),[624,42]);assert.deepEqual(fresh.getPersonal('bookmarks:624'),marks);
});
test('temporary localStorage failure does not turn known favorites into an empty list',async()=>{
 globalThis.localStorage={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},get length(){throw Error('blocked');}};
 const fresh=await import('../user-data.js?blocked');await fresh.initPersonal();assert.deepEqual(fresh.getPersonal('favorites',[]),[624,42]);assert.equal(await fresh.savePersonal('favorites',[624,42,127]),true);globalThis.localStorage=available;local.clear();await state.initPersonal();assert.deepEqual(state.getPersonal('favorites'),[624,42,127]);
});
test('an explicitly saved empty list is not resurrected from an older backup',async()=>{
 await state.savePersonal('favorites',[]);local.clear();const fresh=await import('../user-data.js?empty');await fresh.initPersonal();assert.deepEqual(fresh.getPersonal('favorites'),[]);
});
test('export and restore merge favorites and unique source points without erasing existing data',async()=>{
 await state.savePersonal('favorites',[42]);await state.importPersonal({app:'aozora-viewer',version:1,values:{favorites:[624], 'bookmarks:624':[...marks,{block:3,offset:8}]}});assert.deepEqual(state.getPersonal('favorites'),[42,624]);assert.equal(state.getPersonal('bookmarks:624').length,2);assert.equal(state.exportPersonal().app,'aozora-viewer');await assert.rejects(state.importPersonal({app:'other',version:1,values:{}}));await assert.rejects(state.importPersonal({app:'aozora-viewer',version:1,values:{favorites:['bad']}}));assert.deepEqual(state.getPersonal('favorites'),[42,624]);
});
test('the synchronous read sees another tab\'s latest primary value before a mutation',()=>{
 local.set('aozora:favorites',JSON.stringify([1567]));assert.deepEqual(state.getPersonal('favorites'),[1567]);
});
test('a failed primary write cannot hide the newer backup behind an older primary value',async()=>{
 globalThis.localStorage={...available,get length(){return local.size;},setItem(k,v){if(k==='aozora:favorites')throw Error('primary blocked');local.set(k,v);}};assert.equal(await state.savePersonal('favorites',[1567,624]),true);assert.deepEqual(state.getPersonal('favorites'),[1567,624]);globalThis.localStorage=available;assert.deepEqual(state.getPersonal('favorites'),[1567,624]);assert.deepEqual(JSON.parse(local.get('aozora:favorites')),[1567,624]);
});
