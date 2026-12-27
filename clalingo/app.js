const $=s=>document.querySelector(s), main=$('main'),nav=$('nav'),dlg=$('dialog')
const paths={
moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
home:'M3 10l9-7 9 7v10H15v-7H9v7H3Z',
repeat:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2',
notes:'M6 3h14v18H6a2 2 0 0 1-2-2V5q0-2 2-2M8 3v18m4-13h5m-5 4h4',
back:'M20 12H4m7-7-7 7 7 7',go:'M4 12h16m-7-7 7 7-7 7',
mark:'M6 21V4q0-1 1-1h10q1 0 1 1v17l-6-5Z',
info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3',
voice:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14',
check:'M4 12l5 5L20 6',
0:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14',
1:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M7 9h7m-7 3h4',
2:'M11 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9ZM19 2v5m-2.5-2.5h5',
3:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
4:'M4 20l1-5L17 3q1-1 3 1t1 3L9 19ZM15 5l4 4M3 21h18',
5:'M3 5h18M6 10h12m-9 5h6m-6 4 3 3 3-3',
6:'M3 11v2m4-6v10m5-14v18m5-14v10m4-6v2',
7:'M3 4h18v13H10l-6 4v-4H3ZM8 10h.1m4 0h.1m4 0h.1'}
const icon=(n,f=false)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(f?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>'
const art=`<svg class="art" aria-hidden="true" viewBox="0 0 170 130">
<ellipse cx="83" cy="115" rx="76" ry="9" fill="#c9dfcd"/>
<path fill="#e9aa43" d="M135 19q1 12 10 13-9 1-10 12-2-11-10-12 9-1 10-13M22 40q1 9 8 10-7 1-8 9-2-8-9-9 7-1 9-10"/>
<g stroke="#235b4e" stroke-linejoin="round" stroke-width="2.2">
<path fill="#f5bf62" d="M25 86l77-10 49 10v21l-76 11-50-9q-11-8 0-23Z"/>
<path fill="#fff9e8" d="M75 97l75-10q-4 9 0 17l-75 11q-6-8 0-18Z"/>
<path fill="#47826b" d="M15 73l76-13 56 8v18L70 98l-55-9Z"/>
<path fill="#fff9e8" d="M15 73l55 8q-5 8 0 15l-55-9q4-8 0-14Z"/>
<path fill="#e77753" d="M30 77l11 2v20l-5-6-6 4Z"/>
<path fill="#fff9e8" d="M22 54l47-8q16-2 25 7 17-11 51-9l10 21-48 9-8 5-7-3-60 3Z"/>
<path fill="#fffdf4" d="M20 49q46-13 74 4 13-14 47-15l11 22q-32 1-53 16-17-11-67-3Z"/>
<path fill="none" d="M94 53l5 23M43 54q25-5 38 1M47 61q21-4 36 1m25-6 20-8m-18 14 23-8" stroke-width="1.4"/>
<g transform="rotate(38 85 34)"><path fill="#f8bf52" d="M79-3h12v59l-6 13-6-13Z"/><path fill="#ed8060" d="M79 6V-4q6-4 12 0V6Z"/><path fill="#fff5d4" d="M79 56l6 13 6-13Z"/><path d="M85 62v7m0-59v42"/></g></g></svg>`
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
// Readings are scoped to complete vocabulary entries, never free-form user text.
const readings=new Map(Object.entries({
 眷属:'けんぞく',煽り:'あお',誤謬:'ごびゅう',幇助:'ほうじょ',悋気:'りんき',
 躊躇:'ちゅうちょ',智者:'ちしゃ',貫禄:'かんろく',狼藉者:'ろうぜきしゃ',干戈:'かんか',
 須臾:'しゅゆ',鷹揚:'おうよう',諒解:'りょうかい',伎倆:'ぎりょう',膠着状態:'こうちゃくじょうたい',
 山稜:'さんりょう',偸盗:'とうとう',謀叛:'むほん',四阿:'あずまや',曖昧模糊:'あいまいもこ',
 朧気:'おぼろげ',眼瞼:'がんけん',曠野:'こうや',嬰児:'えいじ',捲土重来:'けんどちょうらい',
 矜恃:'きょうじ',瑕疵:'かし',晦冥:'かいめい',終焉:'しゅうえん',喧噪:'けんそう',
 狼煙:'のろし',烽火:'ほうか',死屍:'しし',正鵠:'せいこく',無聊:'ぶりょう',
 疱瘡:'ほうそう',誹謗:'ひぼう',佇まい:'たたず',儲け:'もう',贋物:'にせもの',
 屍骸:'しがい',蘇り:'よみがえ',丑寅:'うしとら',呻き:'うめ',唸り声:'うな ごえ',
 撞着:'どうちゃく',賑わい:'にぎ',顔馴染み:'かおなじ',凍瘡:'とうそう',凋落:'ちょうらく',
 喧嘩:'けんか',斟酌:'しんしゃく',奸計:'かんけい',痙攣:'けいれん',蒼天:'そうてん',
 蒼穹:'そうきゅう',碧天:'へきてん',永訣:'えいけつ',瞋恚:'しんい',諧謔:'かいぎゃく',
 些少:'さしょう',一毫:'いちごう',繋がり:'つな',贋作:'がんさく',噂話:'うわさばなし',
 礼讃:'らいさん',騒擾:'そうじょう',手前味噌:'てまえみそ',分娩:'ぶんべん',飛沫:'ひまつ',
 悶着:'もんちゃく',揉め事:'も ごと',安堵:'あんど',恍惚:'こうこつ',寂寥:'せきりょう'
}))
function annotated(word){
 const reading=readings.get(word)
 if(!reading)return esc(word)
 const kana=reading.split(' ')
 return esc(word).replace(/[一-龯々]+/gu,part=>`<ruby>${part}<rt>${kana.shift()}</rt></ruby>`)
}
function solution(x,highlight=false){
 const word=annotated(x.a[0]),answer=highlight?'<mark>'+word+'</mark>':word
 return x.k?answer+'　'+annotated(x.t):annotated(x.t)+' ≒ '+answer
}
const day=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
let key='clalingo-v1'
function loadDB(name){
 try{const saved=JSON.parse(localStorage.getItem(name));if(saved)return saved}catch{}
 return {log:[],marks:[],draft:{},miss:[],removed:[]}
}
let db=loadDB(key),tab=0,run=null,filter=0
function save(){
 try{localStorage.setItem(key,JSON.stringify(db))}catch{$('#notice').textContent='端末に保存できません。ノートから記録を保存してください。'}
 if(typeof cloud!=='undefined')cloud.flush()
}
const button=(act,title,cls='',attrs='')=>`<button class="${cls}" data-act="${act}" ${attrs}>${title}</button>`
const mark=i=>button('mark:'+i,icon('mark',db.marks.includes(i)),'square','aria-label="復習用に保存" aria-pressed="'+db.marks.includes(i)+'"')
const pool=k=>quiz.flatMap((x,i)=>x&&(k===-1||x.k===k)?[i]:[])
let batch=10
try{const stored=Number(localStorage.getItem('clalingo-count'));if([10,20,50,400].includes(stored))batch=stored}catch{}
function shuffle(a){
 for(let n=a.length-1;n>0;n--){
  const j=Math.floor(Math.random()*(n+1))
  ;[a[n],a[j]]=[a[j],a[n]]
 }
 return a
}
function practice(k){
 const age=new Map()
 db.log.forEach((r,n)=>{if(!age.has(r.i))age.set(r.i,n)})
 const ids=shuffle(pool(k))
 ids.sort((a,b)=>(age.get(b)??Infinity)-(age.get(a)??Infinity))
 begin(ids.slice(0,batch),k)
}
const source=x=>`<a href="https://bond-lab.github.io/wnja/jpn/downloads.html${x.k?'':'#synonymsdatabase'}" target="_blank" rel="noopener">日本語WordNet${x.k?' 1.1':' 同義語データベース 1.0'} ↗</a>`
function themeButton(){
 const dark=document.documentElement?.dataset.theme==='dark'
 const label=dark?'ライトモードに切り替え':'ダークモードに切り替え'
 return button('theme',icon(dark?'sun':'moon'),'square','aria-label="'+label+'" title="'+label+'"')
}
function refreshTheme(){
 applyTheme()
 const control=$('[data-act="theme"]')
 if(control)control.outerHTML=themeButton()
}
window.matchMedia && systemTheme.addEventListener('change',refreshTheme)
function header(title){
 return '<header>'+button('home',icon('back'),'square','aria-label="戻る"')+'<b>'+title+'</b>'+(run?.queue.length?mark(run.queue[0]):'<i></i>')+'</header>'
}
function screen(){
 window.speechSynthesis?.cancel()
 nav.hidden=!!run
 nav.innerHTML=['練習','復習','ノート'].map((n,i)=>button('tab:'+i,icon(['home','repeat','notes'][i])+n,i===tab?'on':'')).join('')
 if(run) exercise()
 else{
 main.innerHTML='<header><strong><img src="192.png" alt="">Clalingo</strong><div class="tools">'+themeButton()+button('help',icon('info'),'square','aria-label="使い方"')+'</div></header>' + [home,review,notes][tab]()
 }
 window.scrollTo(0,0)
}
function home(){
 const today=db.log.filter(x=>x.date===day()).length
 const done=new Set(db.log.filter(r=>quiz[r.i]).map(r=>r.i))
 return `<section class="hero">${art}<b>今日の練習</b><div class="score">${today} <span>問</span></div>
 <small>挑戦済み　${done.size} / ${vocab.length}問</small>
 <div class="track"><div style="width:${done.size/vocab.length*100}%"></div></div>
 ${button('start', 'ミックス · '+batch+'問スタート'+icon('go'),'primary')}</section>
 <h2>連続練習<small>未回答を優先</small></h2>
 <div class="counts">${[10,20,50,400].map(n=>button('count:'+n,n===400?'全問':n+'問',batch===n?'selected':'','aria-pressed="'+(batch===n)+'"')).join('')}</div>
 <h2>分野を選ぶ<small>全${vocab.length}問</small></h2>
 <div class="grid">${kinds.map((name,k)=>button('kind:'+k,`<span class="tile t${k}">${icon(k)}</span><span>${name}<small>${pool(k).filter(i=>done.has(i)).length} / ${pool(k).length}問</small></span><span class="end">${Math.min(batch,pool(k).length)}問 ${icon('go')}</span>`,'card')).join('')}</div>
 <a class="license" href="wordnet-license.txt" target="_blank" rel="noopener">日本語WordNet · ライセンス</a><small class="release">Clalingo v13</small>`
}
function review(){
 let ids=[...new Set([...db.miss,...db.marks])].filter(i=>quiz[i])
 return '<h1>復習</h1>'+(ids.length?button('review',ids.length+'問を復習する '+icon('go'),'primary')+ids.map(i=>`<section><header><b>${kinds[items[i].k]}　${db.miss.includes(i)?'前回不正解':''}</b>${mark(i)}</header>${button('one:'+i,'<span>'+annotated(items[i].t)+'</span>'+icon('go'),'row')}</section>`).join(''):'<section>復習する問題はありません。<p>間違えた問題と、右上のしおりを押した問題がここに入ります。</p>'+button('tab:0','練習を選ぶ','primary')+'</section>')
}
function notes(){
 const records=db.log
 return '<h1>ノート</h1>'+(typeof cloud==='undefined'?'':cloud.panel())+Object.entries(db.draft).map(([i,v])=>`<section><small>以前の下書き</small><div class="answer">${esc(v)}</div></section>`).join('')+
 (db.log.length?button('export','全記録を保存 ↓','link'):'')+
 (records.length?records.map(({i,date,answer,ok})=>!quiz[i]?`<section><small>${date}　以前の回答</small><div class="answer">${esc(answer)}</div></section>`:`<section><small>${date}　${kinds[items[i].k]}　${verdict(ok)}</small><p>${annotated(items[i].t)}</p><div class="answer">${annotated(answer)}</div><details><summary>正解と出典</summary><p>${solution(items[i])}</p>${source(items[i])}</details>${button('one:'+i,'もう一度解く '+icon('go'),'link')}</section>`).join(''):'<section>まだ記録がありません。<p>回答すると、問題と自分の答えがここに残ります。</p>'+button('tab:0','練習を選ぶ','primary')+'</section>')
}
function begin(queue,mode=null){queue=queue.filter(i=>quiz[i]);if(!queue.length)return;run={queue,total:queue.length,results:[],mode};screen()}
function verdict(ok){
 return `<span class="verdict ${ok?'right':'wrong'}"><span aria-hidden="true">${ok?'⭕':'❌'}</span>${ok?'正解':'不正解'}</span>`
}
function feedback(x,result,last){
 const {answer,ok}=result
 return `<h1 class="judgment" tabindex="-1">${verdict(ok)}</h1>
 <section class="comparison">
  <div class="prompt"><small>${x.q}</small>${annotated(x.t)}</div>
  ${ok?'':`<div class="choice-line wrong"><b><span aria-hidden="true">❌</span> あなたの回答</b><span>${annotated(answer)}</span></div>`}
  <div class="choice-line right"><b><span aria-hidden="true">⭕</span> ${ok?'あなたの回答':'正解'}</b><span>${annotated(x.a[0])}</span></div>
 </section>
 ${ok?'':'<small class="hint">復習に追加しました</small>'}
 ${button('next',(last?'結果を見る':'次の問題')+icon('go'),'primary advance')}
 ${source(x)}`
}
function exercise(){
 let {queue,total,result}=run,i=queue[0],x=items[i]
 if(!x){
 main.innerHTML=header('練習結果')+`<section class="center">${art}<h1>${total}問完了</h1><div class="tally">${[true,false].map(ok=>`<div>${verdict(ok)}<b>${run.results.filter(r=>r.ok===ok).length}問</b></div>`).join('')}</div>
 ${run.mode!==null?button('kind:'+run.mode,'続けて解く '+icon('go'),'primary'):''}
 ${button('tab:0','練習に戻る','link')}${button('tab:2','記録を見る','link')}</section>`
 return
 }
 const top=header(kinds[x.k]+'　'+(total-queue.length+1)+' / '+total)
 if(result){
  main.innerHTML=top+feedback(x,result,queue.length===1)
  $('.judgment')?.focus?.({preventScroll:true})
  return
 }
 const order=shuffle([0,...shuffle(x.a.slice(1).map((_,i)=>i+1)).slice(0,2)])
 main.innerHTML=top+
 `<h1 class="q">${x.q}</h1><section class="quote vocab${x.k}">${annotated(x.t)}</section>`+
 order.map(n=>button('pick:'+n,'<span>'+annotated(x.a[n])+'</span>','option')).join('')+
 (total===1&&tab===0?button('other','別の問題に替える','link'):'')
}
document.onclick=e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 const [act,arg]=btn.dataset.act.split(':'),n=Number(arg)
 let i=run?.queue[0],x=items[i]
 switch(act){
 case 'sync':return cloud.act(arg)
 case 'theme':
 preference=document.documentElement.dataset.theme==='dark'?'light':'dark'
 try{localStorage.setItem('clalingo-theme',preference)}catch{}
 refreshTheme()
 $('[data-act="theme"]').focus({preventScroll:true})
 return
 case 'help':
 dlg.innerHTML='<h2>使い方</h2><p>問題数を選び、ミックスまたは分野別で練習します。分野の問題数が設定より少ない場合は全問出題します。</p><p>出典は日本語WordNet 1.1と同義語データベース 1.0です。誤答は復習に入ります。</p><p>ノートからGoogleでログインすると、端末にある回答履歴も含め、起動時と回答時に自動で同期します。下書き・しおりは端末別です。ログアウト後も端末内に保存データが残ります。ノートで全記録をテキストに保存できます。</p><p>AndroidのChromeではメニューから「ホーム画面に追加」を選んでください。</p>'+button('close','閉じる','primary')
 dlg.showModal();return
 case 'close':dlg.close();return
 case 'tab':tab=n;run=null;break
 case 'home':run=null;break
 case 'review':return begin([...new Set([...db.miss,...db.marks])].filter(i=>quiz[i]))
 case 'one':return begin([n])
 case 'count':
 batch=n
 try{localStorage.setItem('clalingo-count',String(n))}catch{}
 break
 case 'kind':return practice(n)
 case 'start':return practice(-1)
 case 'mark':
 if(db.marks.includes(n))db.marks=db.marks.filter(id=>id!==n)
 else db.marks.push(n)
 save()
 if(run){btn.outerHTML=mark(n);return}
 break
 case 'pick':{
 if(!x?.a||run.result)return
 const answer=x.a[n],ok=n===0
 run.result={i,answer,ok,date:day(),id:crypto.randomUUID(),time:Date.now()}
 db.log.unshift(run.result)
 db.miss=db.miss.filter(id=>id!==i)
 if(!ok)db.miss.push(i)
 delete db.draft[i]
 save();break}
 case 'next':run.results.push(run.result);run.queue.shift();run.result=null;break
 case 'other':{
 const opts=pool(x.k).filter(id=>id!==i)
 return begin([opts[Math.floor(Math.random()*opts.length)]])}
 case 'export':{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',db.log.map(({i,date,answer,ok})=>!items[i]?[date,'以前の回答',i,ok?'○':'×','回答　'+answer].join('\n'):[date,kinds[items[i].k],items[i].q||'以前の回答',items[i].t,'回答　'+answer,items[i].a?.[0]||'',items[i].h||'記録'].join('\n')).join('\n\n')],{type:'text/plain;charset=utf-8'}))
 a.download='Clalingo-'+day()+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return}
 }
 screen()
}
screen()
if(typeof cloud!=='undefined')cloud.connect()
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js?v=13',{updateViaCache:'none'})
