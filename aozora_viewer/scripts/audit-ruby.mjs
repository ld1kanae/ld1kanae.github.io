import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {transformText} from '../transform.js';
import {hasNonJoyo} from '../auto-ruby.js';
import {parseAozora,sourceURL,VERSION} from '../engine.js';
const root=new URL('../',import.meta.url);
const originalFetch=globalThis.fetch;
// The audit uses the same shipped browser dictionary loader, with the exact
// kuromoji 0.1.2 npm dictionary bytes so validation does not rely on a CDN.
globalThis.fetch=async url=>{
  const value=String(url);
  if(value.startsWith('https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/'))return new Response(await fs.readFile(new URL('node_modules/kuromoji/dict/'+value.split('/').at(-1),root)));
  if(value.endsWith('/rare-readings.json.gz'))return new Response(await fs.readFile(new URL('rare-readings.json.gz',root)));
  return originalFetch(url);
};
const corpus=process.env.AOZORA_CORPUS_DIR||await fs.mkdtemp(path.join(os.tmpdir(),'aozora-ruby-'));
await fs.mkdir(corpus,{recursive:true});
const catalog=JSON.parse(gunzipSync(await fs.readFile(new URL('catalog.json.gz',root))));
const ids=[46349,424,47552,427,419,128,127,42,92,169,43016,1567,270,275,98,24453,43017,623,624];
const results=[],examples=new Map();
for(const id of ids){
  const book=catalog.books.find(b=>b.id===id),dest=path.join(corpus,String(id).padStart(6,'0')+'.txt');
  let raw;try{raw=await fs.readFile(dest,'utf8');}catch{const response=await originalFetch(sourceURL(book));assert(response.ok);raw=new TextDecoder(book.encoding.toLowerCase().includes('utf')?'utf-8':'shift_jis').decode(await response.arrayBuffer());await fs.writeFile(dest,raw);}
  const source=parseAozora(raw),out=await transformText(raw,book);let added=0,remaining=0;
  assert.equal(out.blocks.length,source.blocks.length);
  for(let bi=0;bi<out.blocks.length;bi++){
    const b=out.blocks[bi],s=source.blocks[bi];assert.equal(b.text,s.text);assert.equal(b.segments.map(s=>s.original).join(''),s.text);
    assert.deepEqual(b.ruby.filter(r=>!r.automatic).map(({start,end,reading})=>({start,end,reading})),s.ruby);
    let end=0;
    for(const r of b.ruby){assert(r.start>=end&&r.end<=b.text.length,JSON.stringify({id,bi,end,r,text:b.text}));end=r.end;if(!r.automatic)continue;added++;const base=b.text.slice(r.start,r.end);assert(hasNonJoyo(base));assert.match(r.reading,/^[ぁ-ゖー]+$/u);examples.set(base+'|'+r.reading,{base,reading:r.reading,id,context:b.text.slice(Math.max(0,r.start-8),r.end+8)});}
    for(const m of b.text.matchAll(/\p{Unified_Ideograph}/gu))if(hasNonJoyo(m[0])&&!b.ruby.some(r=>r.start<=m.index&&r.end>m.index))remaining++;
  }
  results.push({id,title:book.title,added,remaining});
}
let md=`# 自動ルビの検証\n\n変換規則: ${VERSION}\n\n4作家12作品19ファイルで実行。原文の本文・ルビ・空行が保持され、自動ルビが常用漢字以外を含む範囲だけに追加されること、ルビ範囲が重ならないことを自動検査した。読みの全件を人手で校訂した記録ではない。未付与は、原文にも辞書にも採用できる読みがない箇所の漢字出現数。\n\n|作品ID|作品|自動追加ルビ|未付与漢字|\n|---:|---|---:|---:|\n`;
for(const r of results)md+=`|${r.id}|${r.title}|${r.added}|${r.remaining}|\n`;
md+='\n## 自動追加された語と読み\n\n実行結果の一覧。原文から追加した固有名詞の読みも含む。\n\n|語|読み|作品ID|文脈|\n|---|---|---:|---|\n';
const escape=s=>s.replace(/\|/g,'\\|').replace(/[\r\n]/g,' ');
for(const e of examples.values())md+=`|${escape(e.base)}|${e.reading}|${e.id}|${escape(e.context)}|\n`;
await fs.writeFile(new URL('AUTO_RUBY_REPORT.md',root),md);console.log(JSON.stringify(results));console.log('Source preservation, ruby precedence, non-joyo scope and offsets passed.');
