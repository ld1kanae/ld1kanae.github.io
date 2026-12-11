import test from 'node:test';
import assert from 'node:assert/strict';
import {indexedDB} from 'fake-indexeddb';
globalThis.indexedDB=indexedDB;
const {cacheGet,cachePut,cacheDelete,storage}=await import('../cache.js');

test('IndexedDB saves source, transformed segments and version across reads',async()=>{
  const record={id:46349,version:'test',sourceKey:'source@date',raw:'壓へつけてゐた',blocks:[{segments:[{original:'壓へ',text:'押さえ',start:0,end:2}]}]};
  assert.equal(await cachePut(record),true);assert.deepEqual(await cacheGet(46349),record);
});
test('cache overwrite and delete do not affect a different work',async()=>{
  await cachePut({id:1,version:'old'});await cachePut({id:2,version:'keep'});await cachePut({id:1,version:'new'});assert.equal((await cacheGet(1)).version,'new');await cacheDelete(1);assert.equal(await cacheGet(1),undefined);assert.equal((await cacheGet(2)).version,'keep');
});
test('position storage is namespaced and failures are recoverable',()=>{
  const map=new Map();globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  assert.equal(storage.set('position:1',{block:2}),true);assert.deepEqual(storage.get('position:1'),{block:2});assert(map.has('aozora:position:1'));map.set('aozora:broken','{');assert.equal(storage.get('broken','fallback'),'fallback');
  globalThis.localStorage={getItem(){throw new Error('denied');},setItem(){throw new Error('quota');}};assert.equal(storage.set('x',1),false);assert.equal(storage.get('x',2),2);
});

test('temporary IndexedDB denial falls back and can recover on a later attempt',async()=>{
 const good=globalThis.indexedDB;globalThis.indexedDB={open(){throw Error('denied');}};
 const transient=await import('../cache.js?temporarily-blocked');assert.equal(await transient.cacheGet(9),undefined);assert.equal(await transient.cachePut({id:9}),false);
 globalThis.indexedDB=good;assert.equal(await transient.cachePut({id:9,raw:'recovered'}),true);assert.equal((await transient.cacheGet(9)).raw,'recovered');
});

test('a non-responding cache cannot keep the reader loading forever',async()=>{
 const good=globalThis.indexedDB;globalThis.indexedDB={open:()=>({})};const stalled=await import('../cache.js?stalled');const start=Date.now();assert.equal(await stalled.cacheGet(999),undefined);assert(Date.now()-start<2500);globalThis.indexedDB=good;assert.equal(await stalled.cachePut({id:999,raw:'recovered'}),true);
});
