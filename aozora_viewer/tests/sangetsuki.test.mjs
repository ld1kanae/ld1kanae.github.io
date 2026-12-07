import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {transformText} from '../transform.js';
import {convertRuby} from '../engine.js';
import {hasNonJoyo} from '../auto-ruby.js';
// Source excerpts: Aozora cards 623 and 624. Poetry readings: Osaka Municipal
// Central Library, https://crd.ndl.go.jp/reference/entry/index.php?id=1000066319
// Expected readings are manually specified, not generated snapshots.
globalThis.fetch=async u=>new Response(await fs.readFile(new URL(String(u).includes('/dict/')?'../node_modules/kuromoji/dict/'+String(u).split('/').at(-1):'../rare-readings.json.gz',import.meta.url)));
const book={title:'山月記',author:'中島敦',spelling:'旧字旧仮名'};
async function annotated(body,spelling=book.spelling){return (await transformText('山月記\n中島敦\n\n'+body+'\n底本：本',{...book,spelling})).blocks;}
const pairs=b=>b.ruby.map(r=>[b.text.slice(r.start,r.end),r.modern]);

test('山月記: homonyms, historical okurigana and literary names use reviewed readings',async()=>{
 const cases=[['曾ての同輩',[['曾','かつ']]],['深く懼れた',[['懼','おそ']]],['胸を灼かれる',[['灼','や']]],['刻苦を厭ふ',[['厭','いと']]],['何か譯の分らぬこと',[['譯','わけ']]],['袁も亦涙を泛べ、欣んで',[['袁','えん'],['泛','うか'],['欣','よろこ']]],['隴西の李徴と嶺南',[['隴西','ろうさい'],['李徴','りちょう'],['嶺南','れいなん']]],['人喰虎が出る',[['人喰虎','ひとくいどら']]],['それを傳録して、聲に隨つて',[['傳録','でんろく'],['隨','したが']]]];
 for(const [text,expected] of cases){const [b]=await annotated(text),got=pairs(b);for(const pair of expected)assert(got.some(r=>r[0]===pair[0]&&r[1]===pair[1]),JSON.stringify({text,expected:pair,got}));assert.equal(b.segments.map(s=>s.original).join(''),text);}
});
test('山月記: one-character original readings are reused with their kana context',async()=>{
 const blocks=await annotated('懼《おそ》れた。曾《かつ》て。兎《うさぎ》が駈けた。\n深く懼れた。曾ての同輩。兎の血。','新字新仮名');
 assert(pairs(blocks[1]).some(([w,r])=>w==='懼'&&r==='おそ'));assert(pairs(blocks[1]).some(([w,r])=>w==='曾'&&r==='かつ'));assert(pairs(blocks[1]).some(([w,r])=>w==='兎'&&r==='うさぎ'));
 assert(blocks[1].ruby.every(r=>r.automatic));assert(blocks[0].ruby.filter(r=>!r.automatic).every(r=>r.reading===r.modern));
});
test('山月記: old source ruby is modernized without replacing the original reading',()=>{
 for(const [word,old,modern] of [['虢','くわく','かく'],['己','をのれ','おのれ'],['汝水','ぢよすゐ','じょすい'],['商於','しやうを','しょうお'],['憤','いきどほ','いきどお'],['羞','はづか','はずか'],['懷','おもひ','おもい'],['道塗','だうと','どうと'],['倖','かう','こう']])assert.equal(convertRuby(word,old,book.spelling),modern);
 assert.equal(convertRuby('汝水','じょすい','新字新仮名'),'じょすい');
});
test('山月記: poem compounds and external characters retain their source positions',async()=>{
 for(const text of ['災患相仍不可逃','當時聲跡共相高','我爲異物蓬茅下','君已乘軺氣勢豪','此夕溪山對明月','不成長嘯但成嘷']){
  const [b]=await annotated(text);for(const m of text.matchAll(/\p{Unified_Ideograph}/gu))if(hasNonJoyo(m[0]))assert(b.ruby.some(r=>r.start<=m.index&&r.end>m.index),text+': '+m[0]);
  assert.equal(b.segments.map(s=>s.original).join(''),text);if(text.includes('蓬茅'))assert(pairs(b).some(([w,r])=>w==='蓬茅'&&r==='ほうぼう'));if(text.includes('軺'))assert(pairs(b).some(([w,r])=>w==='軺'&&r==='よう'));
 }
 const [b]=await annotated('袁※［＃「にんべん＋參」、第4水準2-1-79］《えんさん》は叢《くさむら》に近づいた。','新字新仮名');assert(pairs(b).some(([w,r])=>w==='袁傪'&&r==='えんさん'));
});
