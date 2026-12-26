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
const pool=k=>items.map((x,i)=>i).filter(i=>items[i].k===k)
const last=i=>{const ix=db.log.findIndex(x=>x.i===i);return ix<0?Infinity:ix}
function choose(k){
 return pool(k).sort((a,b)=>Number(b in db.draft)-Number(a in db.draft)||last(b)-last(a))[0]
}
const source=x=>x.s==null?'':`<a href="https://www.aozora.gr.jp/cards/${sources[x.s][1]}.html" target="_blank" rel="noopener">青空文庫　${sources[x.s][0]} ↗</a>`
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
 const n=Math.min(today,3)
 return `<section class="hero">${art}<b>今日の練習</b><div class="score">${today} <span>${today>3?"問":"/ 3 問"}</span></div>
 <div class="track"><div style="width:${n/3*100}%"></div></div>
 ${button('start', (today>=3?'もう3問解く':today?'続きから解く':'3問スタート')+icon('go'),'primary')}</section>
 <h2>分野を選ぶ<small>1問ずつ練習</small></h2>
 <div class="grid">${kinds.map((name,k)=>button('kind:'+k,`<span class="tile t${k}">${icon(k)}</span><span>${name}<small>${pool(k).some(i=>i in db.draft)?'下書きあり':k<2?'選択式 · 30秒':'記述式 · 2分'}</small></span>`,'card')).join('')}</div>`
}
function review(){
 let ids=[...new Set([...db.miss,...db.marks])]
 return '<h1>復習</h1>'+(ids.length?button('review',ids.length+'問を復習する '+icon('go'),'primary')+ids.map(i=>`<section><header><b>${kinds[items[i].k]}　${db.miss.includes(i)?'前回不正解':''}</b>${mark(i)}</header>${button('one:'+i,items[i].t+icon('go'),'row')}</section>`).join(''):'<section>復習する問題はありません。<p>間違えた問題と、右上のしおりを押した問題がここに入ります。</p>'+button('tab:0','練習を選ぶ','primary')+'</section>')
}
function notes(){
 const records=db.log.filter(x=>!filter||x.i>=quiz.length)
 return '<h1>ノート</h1>'+(typeof cloud==='undefined'?'':cloud.panel())+Object.keys(db.draft).map(i=>button('one:'+i,'下書き · '+items[i].t+icon('go'),'row')).join('')+
 (db.log.length?`<div class="flex">${button('filter:0','すべて',filter?'':'active')}${button('filter:1','記述のみ',filter?'active':'')}${button('export','全記録を保存 ↓','end')}</div>`:'')+
 (records.length?records.map(({i,date,answer,ok})=>`<section><small>${date}　${kinds[items[i].k]}　${items[i].a?(ok?'正解':'不正解'):''}</small><p>${items[i].t}</p><div class="answer">${esc(answer)}</div><details><summary>問題と解説を見る</summary>${items[i].q}<p>${items[i].ex||items[i].a[0]}</p>${items[i].h}${source(items[i])}</details>${button('one:'+i,'もう一度解く '+icon('go'),'link')}</section>`).join(''):'<section>まだ記録がありません。<p>回答すると、問題と自分の答えがここに残ります。</p>'+button('tab:0','練習を選ぶ','primary')+'</section>')
}
function begin(queue){run={queue,total:queue.length,results:[]};screen()}
function exercise(){
 let {queue,total,result}=run,i=queue[0],x=items[i]
 if(!x){
 main.innerHTML=header('練習結果')+`<section class="center">${art}<h1>${total}問完了</h1>${run.results.map(r=>'<p>'+kinds[items[r.i].k]+'　'+(items[r.i].a?r.ok?'正解':'復習に追加':'記述を保存')+'</p>').join('')}${button('tab:0','練習に戻る','primary')}${button('tab:2','記録を見る','link')}</section>`
 return
 }
 const order=[0,1,2]
 for(let a=2;a>0;a--){let b=Math.floor(Math.random()*(a+1));[order[a],order[b]]=[order[b],order[a]]}
 main.innerHTML=header(kinds[x.k]+'　'+(total-queue.length+1)+' / '+total)+
 `<h1 class="q">${x.q}</h1><section class="quote">${x.t}${source(x)}</section>`+
 (result?`<small>あなたの回答</small><div class="answer">${esc(result.answer)}</div>
 <section class="feedback"><b>${x.a?(result.ok?'正解':'正解は「'+x.a[0]+'」'):'作例'}</b>${x.ex?'<p class="answer">'+x.ex+'</p>':''}<p>${x.h}</p>
 ${x.ex?button('rewrite','書き直す','link'):result.ok?'':'<small>復習に追加しました</small>'}</section>
 ${button('next',(queue.length===1?'結果を見る':'次の問題')+icon('go'),'primary')}`:
 x.a?order.map(n=>button('pick:'+n,x.a[n],'option')).join(''):`
 <textarea aria-label="回答" placeholder="ここに書く" rows="5"></textarea>
 <div class="flex">${button('speak',icon('voice')+'読み上げ','link')}<small id="count" class="end"></small></div>
 ${button('submit','保存して作例を見る','primary')}
 <small class="hint">入力中の文章は自動で下書きに保存されます</small>`)+
 (!result&&total===1&&tab===0?button('other','別の問題に替える','link'):'')
 if($('textarea')){
 const field=$('textarea')
 field.value=db.draft[i]||''
 field.oninput=()=>{
 let v=field.value,len=Array.from(v.replace(/\s/g,'')).length
 if(v)db.draft[i]=v;else delete db.draft[i]
 save()
 $('#count').textContent=len+(x.max?' / '+x.max+'字以内':'字')+'（空白除く）'
 $('button[data-act=submit]').disabled=!len||len>x.max
 }
 field.oninput()
 }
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
 dlg.innerHTML='<h2>使い方</h2><p>「今日の練習」は1日3問が目安です。分野別の練習や復習も加算されます。</p><p>選択式は答えをタップすると解説が出ます。記述式は作例と比べて自分で確認します。しおりで復習に追加できます。</p><p>ノートからGoogleでログインすると、端末にある回答履歴も含め、起動時と回答時に自動で同期します。下書き・しおりは端末別です。ログアウト後も端末内に保存データが残ります。ノートで全記録をテキストに保存できます。</p><p>AndroidのChromeではメニューから「ホーム画面に追加」を選んでください。</p>'+button('close','閉じる','primary')
 dlg.showModal();return
 case 'close':dlg.close();return
 case 'tab':tab=n;run=null;break
 case 'home':run=null;break
 case 'review':return begin([...new Set([...db.miss,...db.marks])])
 case 'one':return begin([n])
 case 'kind':return begin([choose(n)])
 case 'start':{
 let today=db.log.filter(r=>r.date===day()).length
 const count=today>=3?3:3-today
 const offset=db.log.filter(r=>items[r.i].ex).length
 let queue=[choose(0),choose(1),choose(2+offset%6)].slice(-count)
 const draft=Object.keys(db.draft)[0]
 if(draft)queue=[Number(draft),...queue.slice(0,-1)]
 return begin(queue)}
 case 'mark':
 if(db.marks.includes(n))db.marks=db.marks.filter(id=>id!==n)
 else db.marks.push(n)
 save()
 if(run){btn.outerHTML=mark(n);return}
 break
 case 'pick':case 'submit':{
 if(run.result)return
 const answer=x.a?x.a[n]:$('textarea').value
 const ok=!x.a||n===0
 run.result={i,answer,ok,date:day(),id:crypto.randomUUID(),time:Date.now()}
 db.log.unshift(run.result)
 db.miss=db.miss.filter(id=>id!==i)
 if(!ok)db.miss.push(i)
 delete db.draft[i]
 save();break}
 case 'rewrite':
 db.draft[i]=run.result.answer
 db.log=db.log.filter(r=>r.id!==run.result.id)
 ;(db.removed??=[]).push(run.result.id)
 run.result=null
 save();break
 case 'next':run.results.push(run.result);run.queue.shift();run.result=null;break
 case 'other':{
 const opts=pool(x.k).filter(id=>id!==i)
 return begin([opts[Math.floor(Math.random()*opts.length)]])}
 case 'speak':{
 const msg=()=>btn.textContent='読み上げを利用できません'
 if(!window.speechSynthesis)return msg()
 if(speechSynthesis.speaking){speechSynthesis.cancel();return}
 const u=new SpeechSynthesisUtterance($('textarea').value||x.t)
 u.lang='ja-JP'
 u.onend=()=>btn.innerHTML=icon('voice')+'読み上げ'
 u.onerror=e=>['interrupted','canceled'].includes(e.error)?u.onend():msg()
 btn.textContent='停止'
 speechSynthesis.speak(u);return}
 case 'filter':filter=n;break
 case 'export':{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',db.log.map(({i,date,answer})=>[date,kinds[items[i].k],items[i].q,items[i].t,'回答　'+answer,items[i].ex||items[i].a[0],items[i].h].join('\n')).join('\n\n')],{type:'text/plain;charset=utf-8'}))
 a.download='Clalingo-'+day()+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return}
 }
 screen()
}
screen()
if(typeof cloud!=='undefined')cloud.connect()
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js')
