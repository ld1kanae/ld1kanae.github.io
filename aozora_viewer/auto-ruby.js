import {JOYO} from './joyo.js';
import {CHARACTER_MAP} from './rules.js';
import {READING_WORDS,READING_CONTEXTS} from './reading-hints.js';

const ideograph=/\p{Unified_Ideograph}/u;
const hanRun=/[\p{Unified_Ideograph}々〆]+|[^\p{Unified_Ideograph}々〆]+/gu;
const hiragana=s=>{let out='';for(const c of s.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60))){const previous=out.at(-1);if(/[ぁ-ゖ]/u.test(previous||'')&&(c==='ゝ'||c==='ゞ'))out+=c==='ゞ'?(previous+'゙').normalize('NFC'):previous;else out+=c;}return out;};
const normalize=s=>[...s].map(c=>CHARACTER_MAP[c]||c).join('');
export const hasNonJoyo=s=>[...s].some(c=>ideograph.test(c)&&!JOYO.has(c));
let tokenizerPromise;
let rarePromise;
export function getRareReadings(){
  if(!rarePromise)rarePromise=(async()=>{
    const response=await fetch(new URL('./rare-readings.json.gz',import.meta.url));
    if(!response.ok)throw new Error('補助読み辞書を取得できませんでした。');
    const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    return new Map(Object.entries(data.words));
  })().catch(error=>{rarePromise=null;throw error;});
  return rarePromise;
}
export function getReadingTokenizer(){
  if(!tokenizerPromise)tokenizerPromise=import('./vendor/kuromoji.js').then(({default:kuromoji})=>new Promise((resolve,reject)=>{
    kuromoji.builder({dicPath:'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/'}).build((error,tokenizer)=>error?reject(error):resolve(tokenizer));
  })).catch(error=>{tokenizerPromise=null;throw new Error('自動ルビの読み辞書を準備できませんでした。通信状態を確認して再試行してください。',{cause:error});});
  return tokenizerPromise;
}

// Analyze modern kana and normalized kanji, while retaining exact source offsets.
// Common prefixes/suffixes keep kanji separate from converted okurigana.
function analysisText(block){
  let text='';const positions=[];
  const put=(s,start,end,individual=false)=>{let at=start;for(const c of s){const normalized=normalize(c),next=individual?at+c.length:end;for(let j=0;j<normalized.length;j++)positions.push({start:at,end:next});text+=normalized;if(individual)at=next;}};
  for(const s of block.segments){
    if(!s.changed){put(s.text,s.start,s.end,true);continue;}
    let first=0,last=0;
    while(first<s.original.length&&first<s.text.length&&s.original[first]===s.text[first])first++;
    while(last<s.original.length-first&&last<s.text.length-first&&s.original.at(-last-1)===s.text.at(-last-1))last++;
    put(s.text.slice(0,first),s.start,s.start+first,true);
    put(s.text.slice(first,s.text.length-last),s.start+first,s.end-last);
    if(last)put(s.text.slice(-last),s.end-last,s.end,true);
  }
  return {text,positions};
}

// Align kana already present in a token, so 躓いた receives 躓《つまず》.
// A whole compound containing a non-joyo character receives one word reading.
function readingParts(surface,reading){
  const parts=[...surface.matchAll(hanRun)];
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=parts.map(p=>ideograph.test(p[0])?'([ぁ-ゖー]+?)':escape(hiragana(p[0]))).join('');
  const match=hiragana(reading).match(new RegExp('^'+pattern+'$','u'));
  if(!match)return [];
  let capture=1;
  return parts.filter(p=>ideograph.test(p[0])).map(p=>({start:p.index,end:p.index+p[0].length,reading:match[capture++]}));
}

export function addAutomaticRuby(block,tokenizer,rareReadings=new Map(),sourceReadings=new Map()){
  if(!hasNonJoyo(block.text))return block;
  const {text,positions}=analysisText(block),ruby=[...block.ruby];
  for(const [pattern,reading] of READING_CONTEXTS){
    for(const match of block.text.matchAll(pattern)){
      const start=match.index,end=start+match[0].length;
      if(!ruby.some(r=>r.start<end&&r.end>start))ruby.push({start,end,reading,modern:reading,automatic:true});
    }
  }
  // Original one-character readings take priority over a tokenizer's homonym.
  // Reuse the same okurigana context, and do not split a larger Han compound.
  for(const [base,hints] of sourceReadings){
    let start=block.text.indexOf(base);
    while(start>=0){
      const end=start+base.length;
      const following=block.text.slice(end).match(/^[ぁ-ゖ]+/u)?.[0]||'';
      const candidates=hints.filter(h=>h.okurigana?following.startsWith(h.okurigana):(!following||/^[はがをにとのもへでや]/u.test(following)));
      const readings=new Set(candidates.map(h=>h.reading));
      if(readings.size===1&&!ideograph.test(block.text[start-1]||'')&&!ideograph.test(block.text[end]||'')&&!ruby.some(r=>r.start<end&&r.end>start)){
        const reading=[...readings][0];ruby.push({start,end,reading,modern:reading,automatic:true});
      }
      start=block.text.indexOf(base,end);
    }
  }
  function addPart(offset,part){
    const first=positions[offset+part.start],last=positions[offset+part.end-1];if(!first||!last)return;
    const start=first.start,end=last.end,base=block.text.slice(start,end);
    if(!hasNonJoyo(base)||!/^[\p{Unified_Ideograph}々〆]+$/u.test(base)||ruby.some(r=>r.start<end&&r.end>start))return;
    ruby.push({start,end,reading:part.reading,modern:part.reading,automatic:true});
  }
  // Supplement unknown literary words with unambiguous dictionary entries.
  // Longest match; a single kanji entry never splits a longer han compound.
  for(let i=0;i<block.text.length;){
    let found=null;
    for(let end=Math.min(block.text.length,i+24);end>i;end--){
      const source=block.text.slice(i,end),reading=rareReadings.get(source);
      if(!reading)continue;
      if([...source].length===1&&(ideograph.test(block.text[i-1]||'')||ideograph.test(block.text[end]||'')||(/[ぁ-ゖ]/u.test(block.text[end]||'')&&!/^[はがをにとのもへでや]/u.test(block.text.slice(end)))))continue;
      found={end,source,reading};break;
    }
    if(!found){i+=String.fromCodePoint(block.text.codePointAt(i)).length;continue;}
    for(const part of readingParts(found.source,found.reading)){
      const start=i+part.start,end=i+part.end;
      if(hasNonJoyo(block.text.slice(start,end))&&!ruby.some(r=>r.start<end&&r.end>start))ruby.push({start,end,reading:part.reading,modern:part.reading,automatic:true});
    }
    i=found.end;
  }
  if(!tokenizer)return {...block,ruby:ruby.sort((a,b)=>a.start-b.start)};
  let cursor=0;
  const tokens=tokenizer.tokenize(text);
  for(let ti=0;ti<tokens.length;ti++){
    const token=tokens[ti];
    // Sequential matching is UTF-16 safe and does not depend on kuromoji's
    // code-point word_position convention (which differs for supplementary Han).
    const offset=text.indexOf(token.surface_form,cursor);if(offset<0)continue;
    cursor=offset+token.surface_form.length;
    if(token.word_type!=='KNOWN'||!token.reading||token.reading==='*')continue;
    if(tokens[ti-1]?.word_type==='UNKNOWN'&&ideograph.test(text[offset-1]||'')&&/^[\p{Unified_Ideograph}々〆]+$/u.test(token.surface_form))continue;
    for(const part of readingParts(token.surface_form,token.reading)){
      addPart(offset,part);
    }
  }
  return {...block,ruby:ruby.sort((a,b)=>a.start-b.start)};
}

export async function addAutomaticRubyToBlocks(blocks,yieldControl=()=>Promise.resolve()){
  const needsRuby=b=>[...b.text.matchAll(/\p{Unified_Ideograph}/gu)].some(m=>!JOYO.has(m[0])&&!b.ruby.some(r=>r.start<=m.index&&r.end>m.index));
  if(!blocks.some(needsRuby))return blocks;
  const rareReadings=new Map([...await getRareReadings(),...READING_WORDS]);
  // Reuse an unambiguous original reading elsewhere in the same work. This
  // also covers fictional names absent from a general-purpose dictionary.
  const originalReadings=new Map(),sourceReadings=new Map();
  for(const b of blocks)for(const r of b.ruby.filter(r=>!r.automatic)){
    const base=b.text.slice(r.start,r.end);
    if(!hasNonJoyo(base)||!/^[\p{Unified_Ideograph}々〆]+$/u.test(base))continue;
    const reading=hiragana(r.modern??r.reading);
    if([...base].length===1){
      const following=b.text.slice(r.end).match(/^[ぁ-ゖ]+/u)?.[0]||'';
      const okurigana=/^[はがをにとのもへでや]/u.test(following)?'':following.slice(0,1);
      // A following particle does not belong to a noun reading. For inflected
      // stems, require the same first okurigana instead of a bare-kanji match.
      if(!sourceReadings.has(base))sourceReadings.set(base,[]);
      sourceReadings.get(base).push({reading,okurigana});
      continue;
    }
    if(!originalReadings.has(base))originalReadings.set(base,new Set());
    originalReadings.get(base).add(reading);
  }
  for(const [base,readings] of originalReadings)if(readings.size===1)rareReadings.set(base,[...readings][0]);
  const supplemented=blocks.map(b=>addAutomaticRuby(b,null,rareReadings,sourceReadings));
  if(!supplemented.some(needsRuby))return supplemented;
  const tokenizer=await getReadingTokenizer(),out=[];
  for(let i=0;i<supplemented.length;i++){const b=supplemented[i];out.push(needsRuby(b)?addAutomaticRuby(b,tokenizer):b);if(i%30===0)await yieldControl();}
  return out;
}
