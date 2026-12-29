'use strict'
const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog'), section=$('section')
const paths={
home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',
moon:'M21 14A9 9 0 0 1 10 3A9.4 9.4 0 1 0 21 14ZM17 3V9M14 6H20',
sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V3M12 21V23M1 12H3M21 12H23M4 4L5.5 5.5M18.5 18.5L20 20M4 20L5.5 18.5M18.5 5.5L20 4',
read:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
saved:'M12 2L15 8.55L22.25 9.35L16.87 14.35L18.35 21.5L12 17.9L5.65 21.5L7.13 14.35L1.75 9.35L9 8.55Z',
review:'M3 10A9 9 0 1 1 5 18M3 4V10H9M12 7V12L15 14',
left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',link:'M5 19L19 5M6 5H19V18',close:'M5 5L19 19M5 19L19 5',
pen:'M4 15L17 2L22 7L9 20L3 21Z M14 5L19 10M13 21H22',
plus:'M5 12H19M12 5V19',tick:'M4 12L9 17L20 6',trash:'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
note:'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H12'
}
function icon(name){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const all=cards.map(c=>c.key), find=k=>cards.find(c=>c.key===k)
const key='shiori.v1'
let data={pages:[],words:[],notes:{},order:all,pos:0,filter:'すべて',size:21}
let error=false
try{Object.assign(data,JSON.parse(localStorage.getItem(key))||{})}catch{error=true}
function save(){try{localStorage.setItem(key,JSON.stringify(data));error=false}catch{error=true;warn()}}
function warn(){if(error)toast('端末に保存できません。ブラウザの保存設定をご確認ください。')}
let timer
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',2600)}
function mix(a){let b=a.slice();for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function filtered(){return cards.filter(c=>data.filter==='すべて'||c.tag===data.filter).map(c=>c.key)}
if(!data.order.every(find)||filtered().length!==data.order.length){data.order=filtered();data.pos=0}
if(data.started===undefined)data.started=!!(data.pos||data.filter!=='すべて'||data.pages.length||data.words.length)
let tab='home',kind='一節',query='',answer=false,quiz=[],qi=0,focusCard=null,focusWord=''
function current(){return focusCard||find(data.order[data.pos])}
const systemNight=matchMedia('(prefers-color-scheme: dark)')
let choice='auto'
try{choice=localStorage.getItem('shiori.theme')||'auto'}catch{}
function night(){return choice==='night'||(choice==='auto'&&systemNight.matches)}
function theme(){
 const dark=night()
 document.documentElement.dataset.theme=dark?'night':'day'
 $('meta[name=theme-color]').setAttribute('content',dark?'#0c172c':'#f7f5ef')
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
 let s='<svg class="land" aria-hidden="true" viewBox="0 0 480 110" preserveAspectRatio="none"><defs><linearGradient id="lake" x2="0" y2="1"><stop stop-color="#f6f5ed"/><stop offset="1" stop-color="#bfd4cc"/></linearGradient></defs>'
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
function card(c,word=''){
 let saved=data.pages.includes(c.key),q=esc(c.quote)
 if(word)q=q.replaceAll(esc(word),()=>tab==='review'&&!answer?'<span class="blank">？</span>':'<mark>'+esc(word)+'</mark>')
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
 const open=()=>{if(tab==='review'&&!answer)$('#reveal').click();else memo(c)}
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
function move(d){data.pos=(data.pos+d+data.order.length)%data.order.length;save();render(true);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('.quote').animate([{opacity:.35,transform:'translateX('+d*25+'px)'},{opacity:1,transform:'none'}],{duration:165})}
function sheet(title,html){$('.heading h2').textContent=title;section.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.clientY<modal.getBoundingClientRect().top)modal.close()}
function memo(c){
 sheet(c.title,`<small>読みどころ「${label(c.tag)}」</small><p>${c.note}</p><h3><label for="mine">自分のメモ・例文</label></h3><textarea id="mine" rows="4" placeholder="メモを入力">${esc(data.notes[c.key]||'')}</textarea><div class="row"><small id="auto">端末に自動保存</small><a href="${c.card}" target="_blank" rel="noopener">青空文庫の図書カード${icon('link')}</a></div>`)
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
    !body.contains(selection.anchorNode)||!body.contains(selection.focusNode)||
    (tab==='review'&&!answer))return clearStar()
 const c=tab==='review'?find(quiz[qi].k):current()
 const t=selection.getRangeAt(0).toString().trim()
 if(!t||!c.quote.includes(t))return clearStar()
 const already=data.words.some(w=>w.k===c.key&&w.t===t)
 picked={k:c.key,t}
 star.innerHTML=icon('saved')+(already?'お気に入り登録済み':'お気に入り')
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
 main.innerHTML=`<h2>お気に入り</h2><div class="tabs">${types.map(t=>`<button class="${kind===t?'active':''}">${t}</button>`).join('')}</div><input type="search" aria-label="お気に入りを検索" placeholder="本文・語句・作品名・作者を検索" value="${esc(query)}"><div id="list"></div>`
 main.querySelectorAll('.tabs button').forEach((b,i)=>b.onclick=()=>{kind=types[i];query='';saved()})
 $('input').oninput=e=>{query=e.target.value;list()}
 list()
}
function list(){
 let rows=(kind==='一節'?data.pages.map(k=>({k})):kind==='語句'?data.words:Object.keys(data.notes).filter(k=>data.notes[k]?.trim()).map(k=>({k}))).filter(({k,t})=>{
 let c=find(k);return c&&[c.quote,c.title,c.author,t,data.notes[k]].join(' ').includes(query.trim())
 })
 $('#list').innerHTML=rows.length?rows.map(({k,t})=>{let c=find(k)
 return `<div class="row listItem"><button>${esc(t||(kind==='メモ'?data.notes[k]:c.quote))}<small>${c.author}『${c.title}』</small></button><button aria-label="削除">${icon('trash')}</button></div>`}).join(''):`<div class="empty"><p>${query?'該当する項目がありません':['右上の★で一節を保存できます。','本文を長押しして範囲を選び、★を押してください。','本文をタップしてメモを書けます。'][types.indexOf(kind)]}</p><button class="pill" id="return">カードに戻る</button></div>`
 if($('#return'))$('#return').onclick=()=>switchTab('read')
 main.querySelectorAll('.listItem').forEach((el,i)=>{
 const {k,t}=rows[i]
 el.children[0].onclick=()=>{focusCard=find(k);focusWord=t||'';render();if(kind==='メモ')memo(focusCard)}
 el.children[1].onclick=()=>{
 sheet(kind+'を削除しますか？','<p>'+esc(t||(kind==='メモ'?data.notes[k]:find(k).quote))+'</p><button id="del" class="pill full on">削除</button>')
 $('#del').onclick=()=>{if(t)data.words=data.words.filter(w=>w!==rows[i]);else if(kind==='一節')data.pages=data.pages.filter(x=>x!==k);else delete data.notes[k];save();modal.close();list()}
 }
 })
}
function review(){
 if(!quiz.length){main.innerHTML='<h2>復習</h2><div class="empty"><p>本文を長押しして語句をお気に入りに追加すると、元の一節を使って穴埋めができます。</p><button class="primary full" id="return">一節をめくる</button></div>';$('#return').onclick=()=>switchTab('read');return}
 if(qi>=quiz.length){main.innerHTML='<div class="empty"><h2>'+quiz.length+'件の復習が終わりました</h2><button id="again" class="primary full">もう一度</button></div>';$('#again').onclick=()=>switchTab('review');return}
 let {k,t}=quiz[qi],c=find(k)
 main.innerHTML=`<div class="row bar"><h2>語句を思い出す</h2></div>${card(c,t)}<br><button class="primary full" id="reveal">${answer?(qi===quiz.length-1?'復習を終える':'次の語句'):'答えを見る'}</button>`
 bind(c)
 $('#reveal').onclick=()=>{if(answer)qi++;answer=!answer;render()}
}
function switchTab(t){
 tab=t;focusCard=null;focusWord=''
 if(tab==='review'){quiz=mix(data.words.filter(w=>find(w.k)));qi=0;answer=false}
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
 // Fit whole columns to the paper, including punctuation and the quiz blank.
 const width=body.parentElement.clientWidth-2*parseFloat(getComputedStyle(body.parentElement).paddingLeft)
 const unit=data.size*1.06
 const min=Math.max(9,Math.floor(Math.min(412,window.innerHeight*.34)/unit))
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
function wash(tag){
 const color=tag?tint(tag):'transparent'
 $('#wash').style.backgroundColor=color
}
function render(turn=false){
 clearStar();wasSelecting=false
 main.dataset.view=tab
 const old=$('article')?.dataset.genre
 const fade=turn&&data.filter==='すべて'&&old&&old!==current().tag&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 const art=fade?$('.art .land:last-child'):null
 document.documentElement.style.setProperty('--size',data.size+'px')
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',tab===b.dataset.tab))
 ;({home,read,saved,review})[tab]()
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
document.querySelectorAll('nav button').forEach(b=>{b.innerHTML='<i>'+icon(b.dataset.tab)+'</i>'+b.textContent;b.onclick=()=>switchTab(b.dataset.tab)})
$('#settings').onclick=()=>{
 sheet('表示と設定',`<h3>本文の文字サイズ</h3><div class="tabs">${[17,21,25].map((n,i)=>'<button class="'+(n===data.size?'active':'')+'">'+['小','中','大'][i]+'</button>').join('')}</div><h3>配色</h3><div class="tabs modes">${['auto','day','night'].map((m,i)=>'<button data-mode="'+m+'" class="'+(choice===m?'active':'')+'">'+['端末に合わせる','ライト','ダーク'][i]+'</button>').join('')}</div><h3>使い方</h3><p>ホームでジャンルを選ぶと、そのジャンルの先頭から始まります。「ミックス」は全ジャンルを収録順に表示します。「続きから」で前回の位置に戻れます。</p><p>左右のスワイプか画面の左右端のタップで一節をめくります。右上の★で一節を保存、作品名で全文を開きます。</p><p>本文を長押しして範囲を選び、画面下の「★ お気に入り」で語句を保存します。本文をタップすると読みどころとメモが開きます。保存した語句は「復習」で穴埋めにできます。</p><p>保存先はこのブラウザ内です。サイトデータを削除すると記録も消えます。</p><small>青空文庫より33作品・60節を抜粋。ルビ・注記・段落の字下げを省略。解説は本アプリ独自の読みです。各作品の底本・入力者等は本文をタップして開く図書カードから確認できます。</small>`)
 section.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(b.dataset.mode){setTheme(b.dataset.mode);modal.close();return}data.size=[17,21,25][i];save();render();modal.close()})
}
addEventListener('keydown',e=>{if(!modal.open&&!selectionActive()&&tab==='read'&&!focusCard&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowLeft'?-1:1)})
theme();render();warn()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})

