import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {parseAozora,convertBlock,sourceURL,VERSION} from '../engine.js';
import {SOKUON_CASES} from '../tests/sokuon-fixtures.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const corpusDir=process.env.AOZORA_CORPUS_DIR||await fs.mkdtemp(path.join(os.tmpdir(),'aozora-corpus-'));
const catalog=JSON.parse(gunzipSync(await fs.readFile(path.join(root,'catalog.json.gz'))).toString('utf8'));
const ids=[46349,424,47552,427,419,128,127,42,92,169,43016,1567,270,275,98,24453,43017,623,624];
const report=[],changes=new Map();
for(const id of ids){
  const book=catalog.books.find(b=>b.id===id);assert(book,`catalog is missing ${id}`);
  const dest=path.join(corpusDir,String(id).padStart(6,'0')+'.txt');
  let raw;try{raw=await fs.readFile(dest,'utf8');}catch{
    const response=await fetch(sourceURL(book),{signal:AbortSignal.timeout(25000)});assert(response.ok,`failed to fetch ${id}: ${response.status}`);
    raw=new TextDecoder(book.encoding.toLowerCase().includes('utf')?'utf-8':'shift_jis').decode(await response.arrayBuffer());await fs.writeFile(dest,raw);
  }
  const parsed=parseAozora(raw);assert(parsed.blocks.length>5,`empty body ${id}`);assert(parsed.credits.includes('底本'),`credits lost ${id}`);
  for(const [,from,to] of SOKUON_CASES.filter(c=>c[0]===id)){
    const block=parsed.blocks.find(b=>b.text.includes(from));assert(block,`excerpt missing in ${id}: ${from}`);
    const output=convertBlock(block,book).segments.map(s=>s.text).join('');assert(output.includes(to),`gemination mismatch in ${id}: ${from} → ${to}`);
  }
  const started=performance.now();let count=0,chars=0,rubyCount=0;
  for(const block of parsed.blocks){
    const converted=convertBlock(block,book),segments=converted.segments;
    for(let ri=0;ri<converted.ruby.length;ri++){const r=converted.ruby[ri];assert.equal(r.reading,block.ruby[ri].reading);if(r.modern!==r.reading){rubyCount++;const key='ルビ：'+r.reading+' → '+r.modern;const entry=changes.get(key)||{count:0,works:new Set(),context:block.text.slice(r.start,r.end)};entry.count++;entry.works.add(`${book.author}『${book.title}』#${id}`);changes.set(key,entry);}}
    assert.equal(segments.map(s=>s.original).join(''),block.text,`original changed ${id}`);
    let end=0;
    for(const s of segments){assert.equal(s.start,end);end=s.end;assert.equal(s.original,block.text.slice(s.start,s.end));if(s.changed){count++;const key=s.original+' → '+s.text;const entry=changes.get(key)||{count:0,works:new Set(),context:block.text.slice(Math.max(0,s.start-16),s.end+16)};entry.count++;entry.works.add(`${book.author}『${book.title}』#${id}`);changes.set(key,entry);}}
    assert.equal(end,block.text.length);chars+=block.text.length;
  }
  const result={id,title:book.title,author:book.author,spelling:book.spelling,blocks:parsed.blocks.length,chars,changes:count,rubyChanges:rubyCount,ms:Math.round(performance.now()-started)};report.push(result);console.log(JSON.stringify(result));
}
const esc=s=>s.replace(/\|/g,'\\|').replace(/[\n\r]/g,' ');
let md=`# 変換検証記録\n\n変換規則: ${VERSION}\n\n19ファイル（12作品、4作家。新旧表記の別版を含む）の本文全体に変換を実行。全段落で原文の再構成・位置の連続性・底本情報の保持を自動検査した。以下は実行結果であり、全変更を人手で校訂済みという意味ではない。任意の作品で誤変換が起きないことは保証していない。\n\n|作家|作品ID|作品|表記|段落|本文字数|本文変更|ルビ変更|\n|---|---:|---|---|---:|---:|---:|---:|\n`;
for(const r of report)md+=`|${r.author}|${r.id}|${r.title}|${r.spelling}|${r.blocks}|${r.chars}|${r.changes}|${r.rubyChanges}|\n`;
md+='\n## 回帰検査\n\n- 『トロツコ』「見物に行つた」→「見物に行った」。\n- 『富嶽百景』「静かなひと」「花嫁の一行は」はそのまま。「気にしないはう」は「気にしないほう」。\n- 「宿酔」「落魄れた」「硝子」「土工」「袢纏」「牧人」「老爺」「邪智暴虐」「焦燥」「享楽」「竹馬の友」等の語彙は変更しない。\n- 「ならぬ」「わからぬ」等の文法・言い回しと、旧字体は変更しない。「歸つた」は「歸った」とする。\n- 助詞「は・へ・を」、普通の「つ」、「かつて」、数量の「一寸」等を保持する。\n\n手書きの期待値を tests/engine.test.mjs に定義して検査。\n\n## 全文実行で得た変更の一覧\n\n同じ原文→表示の組をまとめたもの。各組に最初の文脈と出現作品を記録する。\n\n|原文 → 表示|出現数|最初の文脈|出現作品|\n|---|---:|---|---|\n';
for(const [key,v] of [...changes].sort((a,b)=>b[1].count-a[1].count))md+=`|${esc(key)}|${v.count}|${esc(v.context)}|${esc([...v.works].join('、'))}|\n`;
await fs.writeFile(path.join(root,'TEST_REPORT.md'),md);
console.log(`${report.length} files, ${report.reduce((n,r)=>n+r.chars,0)} characters, ${report.reduce((n,r)=>n+r.changes,0)} body changes, ${report.reduce((n,r)=>n+r.rubyChanges,0)} ruby changes. Original spans verified.`);
