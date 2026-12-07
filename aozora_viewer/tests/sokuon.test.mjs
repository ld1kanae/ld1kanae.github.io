import test from 'node:test';
import assert from 'node:assert/strict';
import {convert,convertRuby} from '../engine.js';
import {SOKUON_CASES} from './sokuon-fixtures.mjs';

for(const id of [98,169])test(`${id===98?'蜜柑':'トロッコ'}: reviewed geminations and ordinary つ`,()=>{
  for(const [,from,to] of SOKUON_CASES.filter(c=>c[0]===id))assert.equal(convert(from,{spelling:'新字旧仮名'}).map(s=>s.text).join(''),to,from);
});
test('Mikan ruby gemination keeps ordinary つ and compounded づつ',()=>{
  for(const [word,from,to] of [['發車','はつしや','はっしゃ'],['赤切符','あかぎつぷ','あかぎっぷ'],['三等切符','ぎつぷ','ぎっぷ'],['風呂敷包','ふろしきづつ','ふろしきづつ'],['突然','とつぜん','とつぜん'],['寛','くつろ','くつろ'],['何時','いつ','いつ'],['土','つち','つち']])assert.equal(convertRuby(word,from,'旧字旧仮名'),to,word);
});
test('new-spelling Mikan and Torokko do not undergo legacy replacement',()=>{
  for(const [,from,to] of SOKUON_CASES){assert.equal(convert(to,{spelling:'新字新仮名'}).map(s=>s.text).join(''),to);assert.equal(convert(from,{spelling:'新字新仮名'}).map(s=>s.text).join(''),from);}
});
