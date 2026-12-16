import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const source=await fs.readFile(new URL('../app.js',import.meta.url),'utf8');
const run=source.slice(source.indexOf('function runSearch('),source.indexOf('function appendResults('));
test('ranking preserves expanded range and scroll, changes reset to first page',()=>{
  const controls={query:{value:''},searchOrder:{},rankingSource:{},searchStatus:{},results:{replaceChildren(){}}};
  const lib={scrollTop:9000};
  const books=Array.from({length:1000},(_,i)=>({id:i+1}));
  const f=new Function('$','library','catalog','rankedBooks','RANKING_YEAR',`let libraryMode='ranking',searchOrder='kana',librarySearchKey=JSON.stringify(['ranking','','kana']),libraryScroll=9000,shown=440,searchMatches=[];const searchKey=()=>JSON.stringify([libraryMode,$('query').value.trim(),searchOrder]);const favorites=[],recent=[];const searchableBooks=x=>x,searchBooks=x=>x,sortBooks=x=>x;function appendResults(n){shown=Math.min(n,searchMatches.length)};${run};return {runSearch,getShown:()=>shown,setMode:m=>libraryMode=m};`)(id=>controls[id],lib,{books,updated:''},x=>x,2022);
  lib.scrollTop=0;f.runSearch({restore:true});assert.equal(f.getShown(),440);assert.equal(lib.scrollTop,9000);
  lib.scrollTop=8800;f.runSearch();assert.equal(f.getShown(),440);assert.equal(lib.scrollTop,8800);
  f.setMode('all');f.runSearch();assert.equal(f.getShown(),40);assert.equal(lib.scrollTop,0);
});
