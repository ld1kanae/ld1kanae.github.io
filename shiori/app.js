'use strict'
const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog'), section=$('section')
const paths={
moon:'M21 14A9 9 0 0 1 10 3A9.4 9.4 0 1 0 21 14ZM17 3V9M14 6H20',
sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V3M12 21V23M1 12H3M21 12H23M4 4L5.5 5.5M18.5 18.5L20 20M4 20L5.5 18.5M18.5 5.5L20 4',
saved:'M12 2L15 8.55L22.25 9.35L16.87 14.35L18.35 21.5L12 17.9L5.65 21.5L7.13 14.35L1.75 9.35L9 8.55Z',
left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',link:'M5 19L19 5M6 5H19V18',close:'M5 5L19 19M5 19L19 5',
plus:'M5 12H19M12 5V19',tick:'M4 12L9 17L20 6',trash:'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
note:'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H12',
tag:'M3 3H11L21 13L13 21L3 11ZM7.5 7A.8 .8 0 1 0 7.5 8.6A.8 .8 0 1 0 7.5 7Z'
}
function icon(name){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const all=cards.map(c=>c.key), find=k=>cards.find(c=>c.key===k)
const key='shiori.v1'
let data={pages:[],words:[],notes:{},order:all,pos:0,filter:'すべて',season:'すべて',time:'すべて',tagFilter:null,size:21,modern:true}
let error=false
try{Object.assign(data,JSON.parse(localStorage.getItem(key))||{})}catch{error=true}
function save(){try{localStorage.setItem(key,JSON.stringify(data));error=false}catch{error=true;warn()}}
function warn(){if(error)toast('端末に保存できません。ブラウザの保存設定をご確認ください。')}
let timer
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',2600)}
// Modern readings were prepared with aozora_viewer/engine.js and checked per excerpt.
for(const c of cards){
 c.original=c.quote
 if(c.modern)Object.defineProperty(c,'quote',{get:()=>data.modern?c.modern:c.original})
}
function displayWord(c,t){
 const i=c.original.indexOf(t)
 return i<0?t:c.quote.slice(i,i+t.length)
}
function shuffled(keys){
 const a=keys.slice()
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
if(!Object.hasOwn(genres,data.filter))data.filter='すべて'
if(!seasonOptions.includes(data.season))data.season='すべて'
if(!timeOptions.includes(data.time))data.time='すべて'
function matchesCardTag(c,t){return !t||(t.kind==='author'?c.author===t.value:t.kind==='work'&&String(c.id)===String(t.value))}
if(data.tagFilter&&!cards.some(c=>matchesCardTag(c,data.tagFilter)))data.tagFilter=null;
function filtered(genre=data.filter,season=data.season,time=data.time,tag=data.tagFilter){return cards.filter(c=>matchesScene(c,genre,season,time)&&matchesCardTag(c,tag)).map(c=>c.key)}
function tagFilterName(){const t=data.tagFilter;return !t?'':t.kind==='author'?t.value:(cards.find(c=>String(c.id)===String(t.value))?.title||'')}
function openCardTag(c,kind,value){
 let genre='すべて',season='すべて',time='すべて',tag=null;
 if(kind==='genre')genre=value;else if(kind==='season')season=value;else if(kind==='time')time=value;else tag={kind,value};
 const keys=filtered(genre,season,time,tag);if(!keys.length)return;
 readingOrigin=null;
 data.filter=genre;data.season=season;data.time=time;data.tagFilter=tag;
 data.order=keys;data.pos=Math.max(0,keys.indexOf(c.key));data.started=true;
 save();modal.close();switchTab('read');
}
const available=new Set(filtered())
if(!Array.isArray(data.order))data.order=[]
if(data.order.length!==available.size||new Set(data.order).size!==data.order.length||!data.order.every(k=>available.has(k))){
 const last=data.order[data.pos]
 data.order=data.tagFilter?filtered():shuffled(filtered());data.pos=Math.max(0,data.order.indexOf(last))
}
data.pos=Math.max(0,Math.min(Number.isInteger(data.pos)?data.pos:0,Math.max(0,data.order.length-1)))
if(data.started===undefined)data.started=!!(data.pos||data.filter!=='すべて'||data.pages.length||data.words.length)
let tab='home',kind='一節',query='',focusCard=null,focusWord=''
function current(){return focusCard||find(data.order[data.pos])}
const systemNight=matchMedia('(prefers-color-scheme: dark)')
let choice='auto'
try{choice=localStorage.getItem('shiori.theme')||'auto'}catch{}
function night(){return choice==='night'||(choice==='auto'&&systemNight.matches)}
function theme(){
 const dark=night()
 document.documentElement.dataset.theme=dark?'night':'day'
 $('meta[name=theme-color]').setAttribute('content',dark?'#000000':'#f7f5ef')
 $('#theme').innerHTML=icon(dark?'sun':'moon')
 $('#theme').setAttribute('aria-label',dark?'ライトモードに変更':'ダークモードに変更')
 if(tab==='home'){home();return}
 const cardEl=$('article')
 if(cardEl){$('.art').innerHTML=landscape(cardEl.dataset.genre);wash(cardEl.dataset.genre)}
}
function setTheme(mode){
 choice=mode
 try{if(mode==='auto')localStorage.removeItem('shiori.theme');else localStorage.setItem('shiori.theme',mode)}catch{warn()}
 theme()
}
$('#theme').onclick=()=>setTheme(night()?'day':'night')
systemNight.addEventListener('change',theme)
function scene(seed){
 let z=seed+101,rand=()=>((z=z*16807%2147483647)/2147483647)
 let s='<svg class="land" aria-hidden="true" viewBox="0 0 480 110" preserveAspectRatio="xMidYMax meet"><defs><linearGradient id="lake" x2="0" y2="1"><stop stop-color="#f6f5ed"/><stop offset="1" stop-color="#bfd4cc"/></linearGradient></defs>'
 const sun=95+rand()*205
 if(night()){
 s=s.replace('#f6f5ed','#597da0').replace('#bfd4cc','#233f63')
 s+='<defs><radialGradient id="glow"><stop stop-color="#ffe7b6" stop-opacity=".38"/><stop offset="1" stop-color="#ffe7b6" stop-opacity="0"/></radialGradient></defs>'
 for(let j=0;j<55;j++)s+='<circle fill="#cedfff" cx="'+((j*177+seed)%474)+'" cy="'+(3+(j*j*29+seed)%52)+'" opacity="'+(.35+j%6/10)+'" r="'+(.5+(j%4)/4)+'"/>'
 s+='<circle cx="'+sun+'" cy="35" r="35" fill="url(#glow)"/><circle cx="'+sun+'" cy="35" r="14" fill="#ffedc6"/>'
 }else
 s+=`<circle cx="${sun}" cy="56" r="20" fill="#e48a65"/><path fill="url(#lake)" d="M0 77H480V110H0Z"/>`
 function ridge(points,color,trees=false){
 let d='M0 110',p=0
 for(let x=0;x<480;x+=2){
 while(x>points[p+1][0])p++
 let [a,b]=points[p],[c,e]=points[p+1], y=Math.round(b+(e-b)*(x-a)/(c-a)+rand()*2+2*Math.sin(x/12))
 d+='L'+x+' '+y
 if(trees&&rand()>.42){let h=rand()*Math.max(0,Math.abs(240-x)-98)*.22+3
 d+=`l-3 0 2 -4 -1 0 2 -4 -1 1 1 -${h|0} 2 ${h|0} -1 -1 2 4 -1 0 2 4`}
 }
 s+=`<path fill="${color}" d="${d}L480 110Z"/>`
 }
 ridge([[0,55],[58,35],[104,56],[163,46],[222,67],[305,37],[342,51],[405,28],[480,55]],'#d8e2db')
 ridge([[0,31],[49,47],[96,53],[170,74],[226,66],[278,73],[370,52],[407,60],[480,40]],'#afc9bf')
 ridge([[0,64],[56,60],[140,82],[300,78],[385,65],[432,51],[480,49]],'#7fa69c')
 s+='<path fill="url(#lake)" d="M0 79H480V110H0Z"/>'
 for(let j=0;j<43;j++)s+=`<path stroke="#fffef9" opacity=".75" d="M${rand()*480|0} ${80+rand()*30|0}h${rand()*48|0}"/>`
 ridge([[0,65],[54,82],[115,94],[190,123],[300,125],[359,96],[420,86],[480,63]],'#467975',true)
 ridge([[0,83],[90,114],[352,118],[450,89],[480,82]],'#245451',true)
 if(night()){
 for(let i=0;i<11;i++){
 const w=rand()*24+3
 s+='<path d="M'+(sun-w/2+rand()*10-5)+' '+(80+i*2.7)+'h'+w+'" stroke="#ffe9b3" opacity="'+(.8-i*.055)+'"/>'
 }
 return s.replaceAll('#fffef9','#89a8c9').replace('#d8e2db','#435e83').replace('#afc9bf','#334d70').replace('#7fa69c','#243957').replace('#467975','#12253f').replace('#245451','#091729')+'</svg>'
 }
 for(let [x,y,k] of [[172,21,1],[192,13,.75],[204,27,.55]])s+=`<path transform="translate(${x} ${y}) scale(${k})" d="M0 0q5 0 8 4q2 -4 7 -5" stroke="#375854" fill="none" stroke-width="1.5"/>`
 return s+'</svg>'
}
function source(c){return `<footer><span>${c.author}</span><a href="../aozora_viewer/?work=${c.id}" target="_blank" rel="noopener">${c.title}${icon('link')}</a></footer>`}
// Character offsets of paragraph breaks in the Aozora source, before HTML escaping.
const paragraphBreaks={"92-54":60,"1016-81":28,"427-19":54,"472-41":51}
function excerpt(c,word=''){
 const split=paragraphBreaks[c.key]
 const paragraphs=split?[c.quote.slice(0,split),c.quote.slice(split)]:[c.quote]
 let at=0
 const ranges=[]
 if(word){
  for(let i=c.quote.indexOf(word);i>=0;i=c.quote.indexOf(word,i+word.length))ranges.push([i,i+word.length])
 }
 return paragraphs.map(p=>{
  const end=at+p.length
  let html='',cursor=at
  for(const [a,b] of ranges){
   if(b<=at||a>=end)continue
   const start=Math.max(a,at),stop=Math.min(b,end)
   html+=esc(c.quote.slice(cursor,start))+'<mark>'+esc(c.quote.slice(start,stop))+'</mark>'
   cursor=stop
  }
  html+=esc(c.quote.slice(cursor,end));at=end
  return '<p>'+html+'</p>'
 }).join('')
}
function card(c,word=''){
 const saved=data.pages.includes(c.key),q=excerpt(c,displayWord(c,word))
 return `<article data-genre="${c.tag}"><div class="row"><span class="category">${label(c.tag)}</span><button id="page" class="save round" aria-label="一節をお気に入りに保存" aria-pressed="${saved}">${icon('saved')}</button></div><div class="quote" tabindex="0" aria-description="長押しで範囲選択、タップでメモ"><div>${q}</div></div>${source(c)}<div class="art">${landscape(c.tag)}</div></article>`
}
function bind(c){
 $('#page').onclick=e=>{
 let saved=data.pages.includes(c.key)
 if(saved)data.pages=data.pages.filter(k=>k!==c.key);else data.pages.unshift(c.key)
 e.currentTarget.setAttribute('aria-pressed',!saved)
 toast(saved?'一節の保存を解除しました':'一節を保存しました');save()
 }
 const q=$('.quote')
 const open=()=>memo(c)
 q.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}}
 q.onclick=e=>{
  if(selectionActive()||e.detail>1||wasSelecting)return
  if(e.target.closest('.quote>div'))setTimeout(()=>{if(q.isConnected&&!modal.open&&!selectionActive())open()},e.pointerType==='touch'?0:280)
 }
 q.onpointerdown=()=>{wasSelecting=selectionActive()}
}
function read(){
 if(!focusCard&&!data.started){data.started=true;save()}
 const c=current()
 if(!c){tab='home';render();return}
 main.innerHTML=card(c,focusWord)
 bind(c)
 if(focusCard)return
 const el=$('article')
 let start=null,swiped=false
 el.onpointerdown=e=>{
  swiped=false
  wasSelecting=selectionActive()
  start=!wasSelecting&&e.isPrimary&&!e.target.closest('button,a')?[e.clientX,e.clientY]:null
 }
 el.onpointercancel=()=>{start=null}
 el.onpointerup=e=>{
  if(!start||!e.isPrimary||selectionActive())return
  const dx=e.clientX-start[0],dy=e.clientY-start[1]
  start=null
  if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.5){
   swiped=true
   move(dx<0?1:-1)
  }
 }
 el.addEventListener('click',e=>{
  if(swiped||wasSelecting||selectionActive()){e.stopPropagation();return}
  if(!e.detail||e.target.closest('button,a'))return
  const bounds=el.getBoundingClientRect()
  const x=(e.clientX-bounds.left)/bounds.width
  if(x<.14||x>.86){e.stopPropagation();move(x<.14?-1:1)}
 },true)
}
function move(d){if(!data.order.length)return;data.pos=(data.pos+d+data.order.length)%data.order.length;save();render(true);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('.quote').animate([{opacity:.35,transform:'translateX('+d*25+'px)'},{opacity:1,transform:'none'}],{duration:165})}
function sheet(title,html){$('.heading h2').textContent=title;section.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.clientY<modal.getBoundingClientRect().top)modal.close()}
function cardTagHTML(c){
 const [seasons,times]=sceneTags[c.key]||[[],[]];
 const tags=[['author',c.author,c.author],['work',c.id,c.title],['genre',c.tag,label(c.tag)],...seasons.map(t=>['season',t,t]),...times.map(t=>['time',t,t])];
 return '<div class="detail-tags"><ul aria-label="タグ">'+tags.map(([kind,value,t])=>'<li><button type="button" data-tag-kind="'+esc(kind)+'" data-tag-value="'+esc(value)+'" aria-label="'+esc(t)+'の一節を表示">'+icon('tag')+'<span>'+esc(t)+'</span></button></li>').join('')+'</ul></div>';
}
function memo(c){
 sheet(c.title,`${cardTagHTML(c)}<small>読みどころ「${label(c.tag)}」</small><p>${c.note}</p><h3><label for="mine">自分のメモ・例文</label></h3><textarea id="mine" rows="4" placeholder="メモを入力">${esc(data.notes[c.key]||'')}</textarea><div class="row"><small id="auto">端末に自動保存</small><a href="${c.card}" target="_blank" rel="noopener">青空文庫の図書カード${icon('link')}</a></div>`)
 section.querySelectorAll('[data-tag-kind]').forEach(b=>b.onclick=()=>openCardTag(c,b.dataset.tagKind,b.dataset.tagValue))
 $('#mine').oninput=e=>{data.notes[c.key]=e.target.value;save();$('#auto').textContent=error?'保存できません':'保存しました'}
}

// Keep the browser's own selection handles and Copy menu.
const star=$('#selectionStar')
let picked=null,wasSelecting=false
function selectionActive(){return !!getSelection()?.toString()}
function clearStar(){picked=null;star.hidden=true}
function syncSelection(){
 const selection=getSelection(),body=$('.quote>div')
 if(!body||modal.open||!selection?.rangeCount||selection.isCollapsed||
    !body.contains(selection.anchorNode)||!body.contains(selection.focusNode))return clearStar()
 const c=current()
 const selected=selection.getRangeAt(0).toString().trim()
 const index=c.quote.indexOf(selected)
 if(index<0)return clearStar()
 const t=c.original.slice(index,index+selected.length)
 if(!t)return clearStar()
 const already=data.words.some(w=>w.k===c.key&&w.t===t)
 picked={k:c.key,t}
 star.innerHTML=icon('saved')+(already?'登録済み':'お気に入り')
 star.setAttribute('aria-label',already?'語句はお気に入り登録済み':'選択した語句をお気に入りに追加')
 star.hidden=false
}
document.addEventListener('selectionchange',syncSelection)
star.onpointerdown=e=>e.preventDefault()
star.onmousedown=e=>e.preventDefault()
star.onclick=()=>{
 if(!picked)return
 if(!data.words.some(w=>w.k===picked.k&&w.t===picked.t)){
  data.words.unshift(picked);save()
  if(!error)toast('語句をお気に入りに追加しました')
 }
 getSelection().removeAllRanges();clearStar()
}
const types=['一節','語句','メモ']
function saved(){
 if(focusCard){
 read()
 const back=document.createElement('button')
 back.innerHTML=icon('left')+'一覧に戻る'
 back.onclick=()=>switchTab('saved')
 main.prepend(back)
 return
 }
 main.innerHTML=`<h2>保存一覧</h2><div class="tabs">${types.map(t=>`<button class="${kind===t?'active':''}">${t}</button>`).join('')}</div><input type="search" aria-label="保存した内容を検索" placeholder="本文・語句・作品名・作者を検索" value="${esc(query)}"><div id="list"></div>`
 main.querySelectorAll('.tabs button').forEach((b,i)=>b.onclick=()=>{kind=types[i];query='';saved()})
 $('input').oninput=e=>{query=e.target.value;list()}
 list()
}
function list(){
 let rows=(kind==='一節'?data.pages.map(k=>({k})):kind==='語句'?data.words:Object.keys(data.notes).filter(k=>data.notes[k]?.trim()).map(k=>({k}))).filter(({k,t})=>{
 let c=find(k);return c&&[c.quote,c.original,c.title,c.author,t,data.notes[k]].join(' ').includes(query.trim())
 })
 $('#list').innerHTML=rows.length?rows.map(({k,t})=>{let c=find(k)
 return `<div class="row listItem"><button>${esc(displayWord(c,t||'')||(kind==='メモ'?data.notes[k]:c.quote))}<small>${c.author}『${c.title}』</small></button><button aria-label="削除">${icon('trash')}</button></div>`}).join(''):`<div class="empty"><p>${query?'該当する項目がありません':['右上の★で一節を保存できます。','本文を長押しして範囲を選び、★を押してください。','本文をタップしてメモを書けます。'][types.indexOf(kind)]}</p><button class="pill" id="return">カードに戻る</button></div>`
 if($('#return'))$('#return').onclick=()=>switchTab('read')
 main.querySelectorAll('.listItem').forEach((el,i)=>{
 const {k,t}=rows[i]
 el.children[0].onclick=()=>{focusCard=find(k);focusWord=t||'';render();if(kind==='メモ')memo(focusCard)}
 el.children[1].onclick=()=>{
 sheet(kind+'を削除しますか？','<p>'+esc(displayWord(c,t||'')||(kind==='メモ'?data.notes[k]:find(k).quote))+'</p><button id="del" class="pill full on">削除</button>')
 $('#del').onclick=()=>{if(t)data.words=data.words.filter(w=>w!==rows[i]);else if(kind==='一節')data.pages=data.pages.filter(x=>x!==k);else delete data.notes[k];save();modal.close();list()}
 }
 })
}
function switchTab(t){
 tab=t;focusCard=null;focusWord=''
 render()
}
let vertical=false
try{vertical=localStorage.getItem('shiori.writing')==='vertical'}catch{}
function layout(){
 document.documentElement.dataset.writing=vertical?'vertical':'horizontal'
 const label=vertical?'横書き':'縦書き'
 $('#writing').textContent=label
 $('#writing').setAttribute('aria-label',label+'に切り替える')
 const body=$('.quote>div')
 if(!body)return
 body.style.height=''
 if(!vertical)return
 // Fit whole columns to the paper, including punctuation.
 const width=body.parentElement.clientWidth-2*parseFloat(getComputedStyle(body.parentElement).paddingLeft)
 const unit=data.size*1.06
 const art=$('.art').offsetHeight
 const available=window.innerHeight-art-$('header').offsetHeight-150
 const min=Math.max(10,Math.floor(available/unit))
 let lo=min,hi=Math.max(min,Array.from(body.textContent).length+4)
 while(lo<hi){
 const mid=Math.floor((lo+hi)/2)
 body.style.height=Math.ceil(mid*unit)+'px'
 if(body.getBoundingClientRect().width<=width-1)hi=mid
 else lo=mid+1
 }
 body.style.height=Math.ceil(lo*unit)+'px'
}
$('#writing').onclick=()=>{
 vertical=!vertical
 try{localStorage.setItem('shiori.writing',vertical?'vertical':'horizontal')}catch{warn()}
 layout()
}
addEventListener('resize',()=>{if(vertical)layout()})
document.fonts.ready.then(layout)
document.fonts.addEventListener('loadingdone',layout)
function wash(tag){
 const color=tag?tint(tag):'transparent'
 $('#wash').style.backgroundColor=color
}
function render(turn=false){
 clearStar();wasSelecting=false
 main.dataset.view=tab
 const old=$('article')?.dataset.genre
 const fade=turn&&data.filter==='すべて'&&old&&old!==current()?.tag&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 const art=fade?$('.art .land:last-child'):null
 document.documentElement.style.setProperty('--size',data.size+'px')
 $('#back').hidden=tab==='home'
 $('#collection').hidden=tab!=='home'
 $('#writing').hidden=tab!=='read'&&!focusCard
 ;({home,read,saved,scene:sceneMenu})[tab]()
 const next=$('article')?.dataset.genre
 wash(next)
 if(art&&next){
 const box=$('.art')
 const incoming=box.firstElementChild
 box.prepend(art)
 const timing={duration:580,easing:'ease-in-out'}
 art.animate([{opacity:1},{opacity:0}],timing).onfinish=()=>art.remove()
 incoming.animate([{opacity:0},{opacity:1}],timing)
 }
 layout();window.scrollTo(0,0)
}
$('#back').innerHTML=icon('left')
$('#back').onclick=goBack
$('#collection').innerHTML=icon('saved')
$('#collection').onclick=()=>switchTab('saved')
$('#settings').onclick=()=>{
 sheet('表示と設定',`<h3>本文の文字サイズ</h3><div class="tabs">${[17,21,25].map((n,i)=>'<button class="'+(n===data.size?'active':'')+'">'+['小','中','大'][i]+'</button>').join('')}</div><label class="row kana">現代仮名遣い<input type="checkbox" id="kana" ${data.modern?'checked':''}></label><h3>配色</h3><div class="tabs modes">${['auto','day','night'].map((m,i)=>'<button data-mode="'+m+'" class="'+(choice===m?'active':'')+'">'+['端末に合わせる','ライト','ダーク'][i]+'</button>').join('')}</div><h3>使い方</h3><p>ホームで分類を選ぶと、その分類の一節をランダムな順番で表示します。「季節」「時間」は別画面で選択します。季節・時間のどちらも四つの選択肢から選べます。「続きから」で前回の条件と位置に戻れます。</p><p>左右のスワイプか画面の左右端のタップで一節をめくります。右上の★で一節を保存、作品名で全文を開きます。</p><p>本文を長押しして範囲を選び、画面上の「★ お気に入り」で語句を保存します。本文をタップすると読みどころとメモが開きます。作家名・作品名・分類・季節・時間のタグをタップすると、そのタグが付いた一節だけを順番に読めます。ホームの★から保存一覧を開けます。</p><p>保存先はこのブラウザ内です。サイトデータを削除すると記録も消えます。</p><small>青空文庫より${new Set(cards.map(c=>c.id)).size}作品・${cards.length}節を抜粋。ルビ・注記を省略。解説は本アプリ独自の読みです。各作品の底本・入力者等は本文をタップして開く図書カードから確認できます。</small>`)
 $('#kana').onchange=e=>{data.modern=e.target.checked;save();render()}
 section.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(b.dataset.mode){setTheme(b.dataset.mode);modal.close();return}data.size=[17,21,25][i];save();render();modal.close()})
}
addEventListener('keydown',e=>{if(!modal.open&&!selectionActive()&&tab==='read'&&!focusCard&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowLeft'?-1:1)})
// Android/browser Back: return to home, then require two presses to leave.
let exitAt=0, exitTimer
function armBack(){
 if(history.state?.shioriGuard)return
 history.replaceState({...history.state,shioriBase:true},'')
 history.pushState({shioriGuard:true},'')
}
function resetExit(){exitAt=0;clearTimeout(exitTimer)}
document.addEventListener('click',()=>{resetExit();armBack()},{capture:true})
addEventListener('popstate',e=>{
 if(e.state?.shioriGuard)return
 if(modal.open){modal.close();resetExit();armBack();return}
 if(tab!=='home'){goBack();resetExit();armBack();return}
 if(exitAt&&Date.now()-exitAt<2000){resetExit();history.back();return}
 exitAt=Date.now()
 armBack()
 toast('もう一度戻るとアプリを閉じます')
 exitTimer=setTimeout(resetExit,2000)
})
theme();render();warn()

if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})

