import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {gunzipSync} from 'node:zlib';
import {RANKING,RANKING_SOURCE,RANKING_YEAR} from '../ranking.js';import {rankedBooks,searchableBooks,sortBooks} from '../book-order.js';
test('2022 source metadata preserves all 500 ranks, separate editions and published access counts',()=>{
 assert.equal(RANKING_SOURCE,'https://www.aozora.gr.jp/access_ranking/2022_xhtml.html');assert.equal(RANKING_YEAR,2022);assert.equal(RANKING.length,500);assert.equal(new Set(RANKING.map(r=>r.id)).size,500);
 assert.deepEqual(RANKING.slice(0,5).map(r=>[r.rank,r.id,r.access]),[[1,45630,329655],[2,1567,253431],[3,773,229964],[4,624,214078],[5,127,193606]]);
 assert.deepEqual(RANKING.filter(r=>r.title==='山月記').map(r=>[r.rank,r.id]),[[4,624],[232,623]]);
 for(let i=0;i<RANKING.length;i++){assert.equal(RANKING[i].rank,i+1);assert(RANKING[i].kana);if(i)assert(RANKING[i-1].access>=RANKING[i].access);}
});
test('50-on ordering and ascending rank ordering differ; unranked search matches remain present',()=>{
 const books=[{id:127,title:'羅生門',kana:'らしょうもん'},{id:42,title:'鼻',kana:'はな'},{id:999999,title:'対象外',kana:'たいしょうがい'},{id:46349,title:'檸檬',kana:'れもん'}];
 assert.deepEqual(sortBooks(books,'kana').map(b=>b.id),[999999,42,127,46349]);assert.deepEqual(sortBooks(books,'ranking').map(b=>b.id),[127,42,46349,999999]);assert.deepEqual(books.map(b=>b.id),[127,42,999999,46349]);
});
test('ranking opens exact catalog editions and keeps unavailable entries as official card links',async()=>{
 const catalog=JSON.parse(gunzipSync(await fs.readFile(new URL('../catalog.json.gz',import.meta.url))));const books=rankedBooks(catalog.books);
 assert.equal(books.length,500);assert.equal(books[3].id,624);assert.equal(books[3].external,undefined);assert(catalog.books.includes(books[3]));
 for(const book of books.filter(b=>b.external))assert.match(book.card,/^https:\/\/www\.aozora\.gr\.jp\/cards\/\d{6}\/card\d+\.html$/);
 assert.equal(new Set(books.map(b=>b.id)).size,500);
});

test('searching from ranking view includes unranked catalog works and does not duplicate ranked IDs',()=>{
 const extra={id:999999,title:'ランキング外',kana:'らんきんぐがい'},ranked={id:624,title:'山月記',kana:'さんげつき'};
 const result=searchableBooks([extra,ranked]);assert(result.includes(extra));assert.equal(result.filter(b=>b.id===624).length,1);assert.equal(result.find(b=>b.id===624),ranked);assert.equal(result.length,501);assert(result.find(b=>b.id===45630).external);
 assert(sortBooks(result,'ranking').indexOf(extra)>sortBooks(result,'ranking').findIndex(b=>b.id===624));
});
