import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getReadingTokenizer,getRareReadings,addAutomaticRuby,hasNonJoyo} from '../auto-ruby.js';
import {convertBlock,parseAozora} from '../engine.js';
import {transformText} from '../transform.js';
import {JOYO} from '../joyo.js';

// Exercise the shipped browser loader with actual dictionary bytes, offline.
const urls=[];
globalThis.fetch=async url=>{
  urls.push(String(url));
  const file=String(url).includes('/dict/')?'../node_modules/kuromoji/dict/'+String(url).split('/').at(-1):'../rare-readings.json.gz';
  return new Response(await readFile(new URL(file,import.meta.url)));
};
const [tokenizer,rare]=await Promise.all([getReadingTokenizer(),getRareReadings()]);
const book={title:'檸檬',author:'梶井基次郎',spelling:'新字旧仮名'};
const annotate=text=>addAutomaticRuby(convertBlock({text,ruby:[],notes:[]},book),tokenizer,rare);
const readings=block=>block.ruby.map(r=>[block.text.slice(r.start,r.end),r.modern]);

test('2136 joyo characters include supplementary 𠮟 and exclude literary non-joyo',()=>{
  assert.equal(JOYO.size,2136);assert(JOYO.has('𠮟'));assert(JOYO.has('鬱'));
  assert(!hasNonJoyo('学校と憂鬱'));assert(hasNonJoyo('薔薇'));assert(hasNonJoyo('氣'));
});
test('auto ruby covers non-joyo compounds, unknown literary words and okurigana',()=>{
  assert.deepEqual(readings(annotate('檸檬と薔薇、葡萄、蜜柑。学校へ行く。')),[['檸檬','れもん'],['薔薇','ばら'],['葡萄','ぶどう'],['蜜柑','みかん']]);
  assert.deepEqual(readings(annotate('躓いた。淋しい。書斎に佇んでゐた。')),[['躓','つまず'],['淋','さび'],['佇','たたず']]);
});
test('original ruby wins, even when its reading differs from the automatic dictionary',()=>{
  const parsed=parseAozora('題\n著者\n\n　淋《さみ》しい。檸檬《レモン》。\n底本：本');
  const block=convertBlock(parsed.blocks[0],book);
  assert.deepEqual(addAutomaticRuby(block,tokenizer,rare).ruby,block.ruby);
});
test('old kanji analysis preserves original characters and converted source offsets',()=>{
  const b=annotate('氣がした。  躓いた。\t薔薇。');
  assert.deepEqual(readings(b),[['氣','き'],['躓','つまず'],['薔薇','ばら']]);
  assert.equal(b.segments.map(s=>s.original).join(''),b.text);
  assert.equal(b.segments.map(s=>s.text).join(''),'氣がした。  躓いた。\t薔薇。');
});
test('supplementary characters before a ruby do not shift UTF-16 source offsets',()=>{
  const b=annotate('𠮟る。薔薇。');assert.deepEqual(readings(b),[['薔薇','ばら']]);assert.equal(b.ruby[0].start,4);
});
test('unrecognized words never receive a fabricated reading',()=>{
  const b=annotate('𰻞𰻞。');assert.equal(b.ruby.length,0);
});
test('full transformation stores automatic ruby, retains source ruby and blank lines',async()=>{
  const out=await transformText('檸檬\n梶井基次郎\n\n  檸檬と薔薇。宿醉《ふつかよひ》。\n\n\n底本：本',book);
  assert.deepEqual(readings(out.titleBlock),[['檸檬','れもん']]);
  assert.deepEqual(readings(out.blocks[0]),[['檸檬','れもん'],['薔薇','ばら'],['宿醉','ふつかよい']]);
  assert.equal(out.blocks[0].ruby[2].automatic,undefined);assert(out.blocks[0].ruby[0].automatic);
  assert.equal(out.blocks[1].text,'');assert.equal(out.blocks[2].text,'');
  assert(urls.every(u=>u.startsWith('https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/')||u.endsWith('/rare-readings.json.gz')));
});

test('historical okurigana and inflected words do not receive a single-kanji noun reading',()=>{
  const b=annotate('壓へつけてゐた。賑かな通り。轉してあつた。媚びて來る。蝕まれてゐた。');
  const rs=new Map(readings(b));assert.equal(rs.get('壓'),'おさ');assert.equal(rs.get('賑'),'にぎや');assert.equal(rs.get('轉'),'ころが');assert.equal(rs.get('媚'),'こ');assert.equal(rs.get('蝕'),'むしば');
});
test('a fictional name reuses the original reading elsewhere in the same work',async()=>{
  const out=await transformText('蜘蛛の糸\n芥川竜之介\n\n犍陀多《かんだた》がいた。\n犍陀多を見た。\n底本：本',{...book,title:'蜘蛛の糸',spelling:'新字新仮名'});
  assert.deepEqual(readings(out.blocks[1]),[['犍陀多','かんだた']]);assert(out.blocks[1].ruby[0].automatic);
});
