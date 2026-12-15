// Adapted from ../bunko-formatter.html
export const defaults={halfToFull:true,halfSymbol:true,ellipsis:true,dash:true,excSpace:true,dropPeriod:false,addPeriod:false,kogaki:false,noIndent:false,compactLines:false,blankMarker:false}
const BUILTIN_DICT = {
  '諂':'へつら','嘯':'うそぶ','嗾':'けしか','蠢':'うごめ','呻':'うめ','靡':'なび',
  '嘲':'あざけ','慄':'おのの','翳':'かざ','贖':'あがな','蔑':'さげす',
  '竦':'すく','怯':'ひる','宥':'なだ','縋':'すが','嘶':'いなな','誑':'たぶら',
  '跪':'ひざまず','噤':'つぐ','窘':'たしな','恃':'たの','揶揄':'やゆ',
  '眩':'くら','怺':'こら','拗':'こじ','歪':'ゆが','捩':'ねじ','刮目':'かつもく',
  '睨':'にら','罵':'ののし','貪':'むさぼ','喘':'あえ','呟':'つぶや','喚':'わめ',
  '軋':'きし','嗅':'か','啜':'すす','舐':'な','漲':'みなぎ',
  '犇':'ひしめ','躊躇':'ちゅうちょ','逡巡':'しゅんじゅん',
  '舷側':'げんそく','素っ頓狂':'すっとんきょう','穏便':'おんびん',
  '面持ち':'おももち','目配せ':'めくばせ','会釈':'えしゃく',
  '鰭':'ひれ','贄':'にえ','鋤':'すき','鍍金':'めっき',
  '慟哭':'どうこく','咆哮':'ほうこう','膠着':'こうちゃく','凄絶':'せいぜつ',
  '朦朧':'もうろう','邂逅':'かいこう','憐憫':'れんびん','忸怩':'じくじ',
  '傲岸':'ごうがん','僥倖':'ぎょうこう','畏怖':'いふ','嗚咽':'おえつ',
  '齟齬':'そご','瀟洒':'しょうしゃ','獰猛':'どうもう','矜持':'きょうじ',
  '蹂躙':'じゅうりん','呶鳴':'どめい','諧謔':'かいぎゃく','吝嗇':'りんしょく',
  '狡猾':'こうかつ','傀儡':'かいらい','怨嗟':'えんさ','慚愧':'ざんき',
  '蟠り':'わだかまり','咎':'とが','柵':'しがらみ',
  '呵責':'かしゃく','鶴嘴':'つるはし','轍':'わだち','楔':'くさび',
  '痼疾':'こしつ','桎梏':'しっこく','蒙昧':'もうまい',
  '瓦解':'がかい','瑕疵':'かし',
  '顰蹙':'ひんしゅく','恫喝':'どうかつ','糾弾':'きゅうだん',
  '辟易':'へきえき','懊悩':'おうのう','逼迫':'ひっぱく','瞠目':'どうもく',
  '杞憂':'きゆう','韜晦':'とうかい','拘泥':'こうでい',
  '涵養':'かんよう','蕭条':'しょうじょう','閑寂':'かんじゃく',
  '燦然':'さんぜん','悄然':'しょうぜん','茫然':'ぼうぜん','愕然':'がくぜん',
  '戦慄':'せんりつ','殺戮':'さつりく','暗澹':'あんたん','慄然':'りつぜん',
  '彷徨':'ほうこう','煩悶':'はんもん','懈怠':'けたい','蛮勇':'ばんゆう',
  '狼狽':'ろうばい','恍惚':'こうこつ','忿怒':'ふんぬ','怨恨':'えんこん',
  '憤懣':'ふんまん','嫉妬':'しっと','猜疑':'さいぎ',
  '苛烈':'かれつ','峻厳':'しゅんげん','峻烈':'しゅんれつ',
  '気怠':'けだる','禍々しい':'まがまがしい','忌々しい':'いまいましい',
  '疎ましい':'うとましい','煩わしい':'わずらわしい','喧しい':'やかましい',
  '項':'うなじ','踝':'くるぶし','脹脛':'ふくらはぎ','腓':'こむら',
  '蟀谷':'こめかみ','臍':'へそ','鳩尾':'みぞおち',
  '靄':'もや','霞':'かすみ','霙':'みぞれ','雹':'ひょう',
  '驟雨':'しゅうう','時化':'しけ',
};

function toFullAlpha(s) { return s.replace(/[A-Za-z0-9]/g, c => String.fromCharCode(c.charCodeAt(0)+0xFEE0)); }

const H2F = {'!':'！','?':'？',':':'：',';':'；','(':'（',')':'）','[':'［',']':'］','{':'｛','}':'｝',',':'，','.':'．','~':'～','@':'＠','#':'＃','$':'＄','%':'％','&':'＆','*':'＊','+':'＋','-':'－','=':'＝','/':'／','\\':'＼','|':'｜','<':'＜','>':'＞','^':'＾','_':'＿','`':'｀','"':'＂',"'":'＇'};
function toFullSym(s) { return s.replace(/[!?:;()\[\]{},.~@#$%&*+\-=\/\\|<>^_`"']/g, c => H2F[c]||c); }

function unifyEllipsis(s) {
  s = s.replace(/・{3,}/g,'……').replace(/\.{3,}/g,'……');
  s = s.replace(/…+/g, m => '……'.repeat(Math.max(1,Math.round(m.length/2))));
  return s;
}
function unifyDash(s) {
  s = s.replace(/-{2,}/g,'──').replace(/—+/g,'──');
  s = s.replace(/─+/g, m => '──'.repeat(Math.max(1,Math.round(m.length/2))));
  return s;
}
function excSpace(s) { return s.replace(/([！？]+)(?=[^\s！？」』）\]\)】〉》〕])/g,'$1　'); }
function dropPeriod(s) { return s.replace(/。([」』）】〉》〕\]])/g,'$1'); }
function addPeriod(s) { return s.replace(/。?」/g,'。」'); }

// 小書き仮名の引き伸ばし → 通常仮名（あぁ→ああ, おぉ→おお, etc.）
const KOGAKI_MAP = {'ぁ':'あ','ぃ':'い','ぅ':'う','ぇ':'え','ぉ':'お','ァ':'ア','ィ':'イ','ゥ':'ウ','ェ':'エ','ォ':'オ'};
function expandKogaki(s) {
  // Only convert when preceded by the same vowel's normal form (あぁ→ああ) or used as elongation
  return s.replace(/([あぁ])ぁ/g,'ああ').replace(/([いぃ])ぃ/g,'いい').replace(/([うぅ])ぅ/g,'うう').replace(/([えぇ])ぇ/g,'ええ').replace(/([おぉ])ぉ/g,'おお')
          .replace(/([アァ])ァ/g,'アア').replace(/([イィ])ィ/g,'イイ').replace(/([ウゥ])ゥ/g,'ウウ').replace(/([エェ])ェ/g,'エエ').replace(/([オォ])ォ/g,'オオ');
}

function applyTransforms(t,opts) {
  if(opts.halfToFull) t=toFullAlpha(t);

  if(opts.ellipsis)   t=unifyEllipsis(t);
  if(opts.dash)       t=unifyDash(t);
  if(opts.halfSymbol) t=toFullSym(t);
  if(opts.excSpace)   t=excSpace(t);
  if(opts.dropPeriod) t=dropPeriod(t);
  if(opts.addPeriod)  t=addPeriod(t);
  if(opts.kogaki)     t=expandKogaki(t);
  return t;
}

// ═══ Structural conversion ═══
function isBreak(l) { const t=l.trim(); return /^[◇◆＊\*─―－\-＝=※☆★●○■□▼▽△▲♦♢\s　]+$/.test(t)&&t.length>=2; }

export function convert(text,opts=defaults) {
  text = applyTransforms(text,opts);
  const lines=text.replace(/\r\n/g,'\n').split('\n'), res=[]; let buf=[];
  const indent = opts.noIndent ? '' : '　';
  const flush=(addBlank)=>{ if(buf.length){res.push(indent+buf.join(''));buf=[];} if(addBlank)res.push(''); };
  for(const raw of lines){
    const l=raw.trim();
    if(l===''){ flush(); if(!opts.compactLines) res.push(''); continue; }
    if(opts.compactLines && isBreak(l)){ flush(); res.push(''); res.push(l); res.push(''); continue; }
    // Check for blank marker: line ends with 　　 (two full-width spaces)
    const hasMarker = opts.blankMarker && raw.endsWith('　　');
    const cleaned = hasMarker ? l.replace(/　+$/,'') : l;
    if(!opts.compactLines){
      res.push((/^[「『（]/.test(cleaned) || isBreak(cleaned) ? '' : indent) + cleaned);
      if(hasMarker) res.push('');
      continue;
    }
    if(/^[「『（]/.test(cleaned)){ flush(); res.push(cleaned); if(hasMarker) res.push(''); }
    else { buf.push(cleaned); if(hasMarker) flush(true); }
  }
  flush();
  const result = res.join('\n');
  return opts.compactLines ? result.replace(/\n{3,}/g,'\n\n').replace(/^\n+/,'').replace(/\n+$/,'') : result;
}


export function rubyRenderer(user,enabled){
 const dict=new Map(Object.entries({...BUILTIN_DICT,...user}))
 const pattern=new RegExp([...dict.keys()].filter(Boolean).sort((a,b)=>b.length-a.length).map(eRe).join('|'),'g')
 return (node,line)=>{
   if(!enabled){node.textContent=line;return}
   let end=0
   for(const m of line.matchAll(pattern)){
     const ruby=document.createElement('ruby'),rt=document.createElement('rt')
     rt.textContent=dict.get(m[0])
     ruby.append(m[0],rt);node.append(line.slice(end,m.index),ruby)
     end=m.index+m[0].length
   }
   node.append(line.slice(end))
 }
}
function eRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
