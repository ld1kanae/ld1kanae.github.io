import { ORTHOGRAPHY, VERSION, CHARACTER_MAP } from './rules.js';
import { RUBY_READINGS } from './ruby-rules.js';
import { GAIJI } from './gaiji.js';
export { VERSION };

const han = /[\p{Script=Han}々〆ヶ]/u;
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u;

// Parse the source as text, never as executable HTML. Source offsets are retained
// even when ruby or editorial notes interrupt a word.
export function parseAozora(raw) {
  const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  let start = 0;
  const separators = lines.map((s, i) => /^-{10,}$/.test(s.trim()) ? i : -1).filter(i => i >= 0);
  if (separators.length >= 2 && separators[0] < 25) start = separators[1] + 1;
  else { start=lines[2]===''?3:2; }
  let end = lines.findIndex((s, i) => i >= start && /^(底本：|底本:|入力：|青空文庫作成ファイル：)/.test(s));
  if (end < 0) end = lines.length;
  const credits = lines.slice(end).join('\n').trim();
  const blocks = [];
  for (const line of lines.slice(start, end)) {
    if (!line.trim()) { blocks.push({text:line,ruby:[],notes:[],heading:false,blank:true});continue; }
    const heading = /［＃.*(?:大見出し|中見出し|小見出し).*］/.test(line);
    let text = '', explicit = -1;
    const ruby = [], notes = [];
    for (let i = 0; i < line.length;) {
      if (line[i] === '｜') { explicit = text.length; i++; continue; }
      if (line.startsWith('［＃', i)) {
        const j = line.indexOf('］', i);
        if (j >= 0) {
          const note = line.slice(i + 2, j);
          if (text.endsWith('※')) {
            // Keep external characters discoverable, including their full description.
            const code=note.match(/第[34]水準([12]-\d{1,2}-\d{1,2})/);
            const unicode=note.match(/U\+([\dA-Fa-f]{4,6})/);
            const resolved=(code&&GAIJI[code[1]])||(unicode&&parseInt(unicode[1],16)<=0x10ffff?String.fromCodePoint(parseInt(unicode[1],16)):null);
            if(resolved)text=text.slice(0,-1)+resolved;
            else notes.push({at:text.length-1, text:note});
          } else if (!/(?:傍点|傍線|字下げ|字上げ|見出し|改ページ|改丁|ここから|ここで|太字|斜体|地付き)/.test(note)) {
            notes.push({at:text.length, text:note});
          }
          i = j + 1; continue;
        }
      }
      if (line[i] === '《') {
        const j = line.indexOf('》', i);
        if (j >= 0) {
          let from = explicit;
          if (from < 0) {
            from = text.length;
            const isHan = han.test(text.at(-1) || '');
            const previousEnd=ruby.at(-1)?.end||0;
            while (from > previousEnd && (isHan ? han : kana).test(text[from - 1])) from--;
          }
          if (from < text.length) ruby.push({start:from, end:text.length, reading:line.slice(i+1,j)});
          explicit = -1; i = j + 1; continue;
        }
      }
      const cp = String.fromCodePoint(line.codePointAt(i)); text += cp; i += cp.length;
    }
    if (text.trim()) blocks.push({text, ruby, notes, heading});
  }
  return {blocks, credits};
}

function indexRules(rules) {
  const root = new Map();
  for (const rule of rules) {
    const [from, to, kind = '表記', context = null] = rule;
    if (!from || from === to) continue;
    let node = root;
    for (const c of from) { if (!node.has(c)) node.set(c, new Map()); node = node.get(c); }
    if (!node.has('')) node.set('', []);
    node.get('').push({from, to, kind, context});
  }
  return root;
}
const oldIndex = indexRules(ORTHOGRAPHY);

// A source span can participate in more than one stage, but is never lost.
// Each stage scans its input once, choosing the longest eligible match;
// replacements never feed back into the same stage.
function rewrite(units, index, protectedRanges) {
  const out = [];
  const full = units.map(u => u.value).join('');
  let offset = 0;
  for (let i = 0; i < units.length;) {
    let node = index, best = null;
    for (let j = i; j < units.length; j++) {
      node = node.get(units[j].value);
      if (!node) break;
      for (const rule of node.get('') || []) {
        const left = full.slice(0, offset), right = full.slice(offset + rule.from.length);
        const spanStart = units[i].start, spanEnd = units[j].end;
        const guarded = protectedRanges.some(r => spanStart < r.end && spanEnd > r.start);
        const valid = !rule.context || ((!rule.context.before || new RegExp(rule.context.before,'u').test(left)) && (!rule.context.after || new RegExp(rule.context.after,'u').test(right)));
        if (!guarded && valid) best = {rule, end:j+1};
      }
    }
    if (best) {
      const part = units.slice(i, best.end), start = part[0].start, end = part.at(-1).end;
      const kinds = [...new Set([...part.flatMap(u => u.kinds), best.rule.kind])];
      for (const value of best.rule.to) out.push({value, start, end, kinds});
      offset += part.map(u=>u.value).join('').length; i = best.end;
    } else { out.push(units[i]); offset += units[i].value.length; i++; }
  }
  return out;
}

export function convert(text, {spelling = '旧字旧仮名', protectedNames = []} = {}) {
  const ranges = [];
  for (const name of protectedNames.filter(Boolean)) {
    let at = text.indexOf(name);
    while (at >= 0) { ranges.push({start:at, end:at+name.length}); at = text.indexOf(name, at + name.length); }
  }
  let at = 0;
  let units = Array.from(text, value => {
    const start = at; at += value.length;
    return {value, start, end:at, kinds:[]};
  });
  if (spelling.includes('旧仮名')) units = rewrite(units, oldIndex, ranges);
  const segments = [];
  for (const unit of units) {
    const prev = segments.at(-1);
    if (prev && unit.start < prev.end) {
      prev.text += unit.value; prev.end = Math.max(prev.end, unit.end);
      prev.original = text.slice(prev.start, prev.end);
      prev.kinds = [...new Set([...prev.kinds,...unit.kinds])];
    } else segments.push({start:unit.start,end:unit.end,original:text.slice(unit.start,unit.end),text:unit.value,kinds:unit.kinds});
  }
  // Adjacent unchanged characters can be rendered together, without erasing
  // boundaries between independently translated phrases.
  const merged = [];
  for (const s of segments) {
    s.changed = s.original !== s.text;
    const p = merged.at(-1);
    if (p && !p.changed && !s.changed && p.end === s.start) { p.end=s.end; p.text+=s.text; p.original+=s.original; }
    else merged.push(s);
  }
  return merged;
}

export function normalizeSearch(text) {
  return text.normalize('NFKC').toLowerCase().replace(/龍/g,'竜').replace(/檸檬/g,'レモン').replace(/トロツコ/g,'トロッコ').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60)).replace(/[\s・]/g,'');
}

export function convertRuby(word, reading, spelling) {
  if (!spelling.includes('旧仮名')) return reading;
  const key=[...word].map(c=>CHARACTER_MAP[c]||c).join('')+'|'+reading;
  return RUBY_READINGS.get(key) || convert(reading,{spelling}).map(s=>s.text).join('');
}

export function convertBlock(block, book) {
  return {...block,
    ruby:block.ruby.map(r=>({...r,modern:convertRuby(block.text.slice(r.start,r.end),r.reading,book.spelling)})),
    segments:convert(block.text,{spelling:book.spelling,protectedNames:book.author.split('・')})};
}

export function searchBooks(books, query) {
  const terms = query.trim().split(/\s+/).map(normalizeSearch).filter(Boolean);
  return books.filter(b => terms.every(t => normalizeSearch(b.title+' '+b.subtitle+' '+b.author+' '+b.kana).includes(t)));
}

export function sourceURL(book) {
  // Only catalog paths can determine the destination. URL query strings cannot
  // turn this reader into a fetcher for arbitrary addresses.
  if (!/^\d{6}\/files\/[\w-]+$/.test(book.path)) throw new Error('本文の参照先が正しくありません。');
  // The latest official Aozora text is not yet in the mirror.
  if (Number(book.id) === 53013 && book.path === '001579/files/53013_ruby_78491') return './text-fallback/53013.txt';
  const base = book.path.split('/').at(-1);
  return `https://raw.githubusercontent.com/aozorahack/aozorabunko_text/master/cards/${book.path}/${base}.txt`;
}
