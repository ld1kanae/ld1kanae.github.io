// The original tags are stable keys in previously saved reading sessions.
const genres={
 'すべて':['すべて','#e2e7de','#152842'],
 '描写':['情景','#d7e9df','#143344'],
 '心情':['心理','#f0e0ec','#302341'],
 '人物':['人物','#f7e1cd','#382634'],
 '比喩':['比喩','#dfeaf7','#202d54'],
 '観察':['観察','#d7eaef','#11354b'],
 '構成':['構成','#efe5d3','#302e40']
}
const label=t=>genres[t][0]
const tint=t=>genres[t][night()?2:1]
function landscape(tag){
 if(tag==='描写')return scene(4803)
 const dark=night()
 const colors={
 'すべて':['#c6dbd1 #86b5ac #387874 #245550 #ee9d66','#617599 #395573 #203953 #101f38 #ffe6ad'],
 '心情':['#e9cddd #c992ae #926789 #634e74 #ed8986','#79598d #624776 #412d59 #231c3a #ffdfa8'],
 '人物':['#f2c897 #d5916b #aa6151 #693e43 #f09154','#986461 #79495a #422c45 #211e34 #ffe0a8'],
 '比喩':['#d2e2f3 #94bade #537eab #34557c #e67f5d','#59669d #394a88 #253568 #151f44 #ffdc9d'],
 '観察':['#d2e9f0 #89b6cc #4b879f #235877 #fffaf0','#517da0 #326381 #19405c #09243e #e4f9ff'],
 '構成':['#edd6ac #cfaa71 #937453 #554946 #dd8960','#79788e #545772 #343954 #161e36 #ffdc92']
 }
 const [mist,far,mid,ink,light]=colors[tag][+dark].split(' ')
 let s='<svg class="land" viewBox="0 0 480 110" preserveAspectRatio="xMidYMax meet" aria-hidden="true">'
 function path(d,c,o=1){s+='<path fill="'+c+'" opacity="'+o+'" d="'+d+'"/>'}
 function dot(x,y,r,c,o=1){s+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+o+'"/>'}
 function line(d,c,w=1,o=1){s+='<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+o+'"/>'}
 if(dark)for(let i=0;i<45;i++)dot((i*167)%480,4+i*i%59,i%3===1?1:.6,'#fff6e8',.7)
 if(tag==='心情'){
 // Ripples and hanging willow branches
 dot(278,43,33,light,.12);dot(278,43,21,light)
 path('M0 51Q26 33 98 56T231 59T375 47T480 35V110H0Z',mist)
 path('M0 58Q88 41 145 65T307 62T480 49V110H0Z',far)
 path('M0 72H480V110H0Z',mist)
 for(let i=0;i<13;i++)line('M'+(252+i*19%27)+' '+(73+i*3)+'h'+(28+i*17%36),dark?light:'#fff8ef',1.5,.78)
 for(let i=0;i<8;i++)line('M'+(45+i*89%360)+' '+(74+i*4)+'a'+(18+i*5)+' 3 0 1 1 -.1 0',far,1,.7)
 for(let i=0;i<13;i++){
 let x=i*10,y=6+i*7%22,h=80-i*4
 line('M'+x+' '+y+'q-10 28 -1 '+h,ink)
 for(let j=5;j<h;j+=8)path('M'+(x-4)+' '+(y+j)+'q-9 5 -6 14q6 -6 6 -14m0 6q8 4 6 11q-6 -4 -6 -11',i%3?ink:mid)
 }
 path('M310 110Q375 85 480 84V110Z',ink)
 for(let i=0;i<14;i++)line('M'+(380+i*8)+' 108q-2 -22 '+(i%3*10-12)+' -'+(25+i*13%39),ink,2)
 }else if(tag==='人物'){
 dot(322,40,19,light)
 for(let j=0;j<3;j++)for(let i=0;i<11;i++){
 let x=i*53-j*17,y=45+j*27-(i*17+j*9)%26,c=[mist,mid,ink][j]
 path('M'+x+' '+y+'h46v82h-46z',c)
 path('M'+(x-6)+' '+y+'l29 -14 29 14v3h-58z',c)
 for(let k=0;k<4;k++)if((i+j+k)%4)path('M'+(x+5+k*10)+' '+(y+9)+'h6v10h-6z',dark?light:'#fff1ce',.7)
 }
 for(let x of [95,360]){
 line('M'+x+' 110V22h-24',ink,3)
 dot(x-22,34,17,light,.2);dot(x-22,34,8,light)
 line('M'+(x-32)+' 26h20m-16 16h12',ink,3)
 }
 line('M0 18Q40 38 95 22Q230 68 360 22Q425 45 480 16',ink,1.4)
 }else if(tag==='比喩'){
 for(let j=0;j<3;j++)for(let i=0;i<12;i++){
 let r=27+(i*17+j*21)%26,x=i*48-j*12,y=86+j*20+(i*11%25),c=[mist,far,mid][j]
 dot(x,y,r,c);path('M'+(x-r)+' '+y+'h'+(r*2)+'v60h-'+(2*r)+'z',c)
 }
 for(let [x,y,k] of [[149,10,1],[323,24,.57],[370,6,.36]]){
 s+='<g transform="translate('+x+' '+y+') scale('+k+')">'
 path('M0 58C-74 -16 74 -16 0 58Z',light)
 path('M0 58C-29 -16 29 -16 0 58Z',mid)
 path('M-5 60H5L4 67H-4Z',ink)
 s+='</g>'
 }
 }else if(tag==='観察'){
 path('M0 74L66 35L98 57L189 11L268 62L347 23L480 68V110H0Z',far)
 path('M103 55L189 11L255 54L211 38L219 50L185 28L154 47L161 36ZM291 51L347 23L411 45L358 37L345 45L336 36Z',light,.9)
 path('M0 50Q170 112 480 53V110H0Z',mid)
 for(let i=0;i<46;i++){
 let x=i*11,h=16+i*37%34+Math.abs(x-240)/9
 path('M'+x+' '+(103-h)+'l-11 '+h+'h22Z',ink)
 }
 path('M0 88Q100 105 224 93T480 91V110H0Z',mist)
 for(let i=0;i<82;i++)dot(i*197%480,i*i%109,1+i%4*.42,light,.85)
 }else if(tag==='構成'){
 dot(193,37,22,light)
 path('M0 52Q82 16 172 54T325 36T480 32V110H0Z',mist)
 path('M0 67Q103 36 243 70T480 55V110H0Z',far)
 path('M0 93H480V110H0Z',mid)
 for(let i=0;i<6;i++)path('M'+i*80+' 98V46h81v52h-10V84a31 29 0 0 0 -62 0v14Z',ink)
 line('M0 39H480M0 47H480',ink,3)
 for(let i=0;i<41;i++)line('M'+i*12+' 39v8',ink,2)
 for(let i=0;i<26;i++)line('M'+(i*73%480)+' '+(98+i%12)+'h25',mist,1,.65)
 }else{
 dot(340,48,26,light)
 path('M0 70Q88 11 195 57T480 50V110H0Z',mist)
 path('M0 56Q89 32 204 71T480 48V110H0Z',far)
 path('M0 55Q85 91 165 79T349 79T480 52V110H0Z',mid)
 path('M0 80Q64 66 184 99T480 67V110H0Z',ink)
 for(let x of [126,146,170])line('M'+x+' '+(x%23+15)+'q6 0 9 5q4 -5 10 -5',dark?'#fff':ink,2)
 }
 return s+'</svg>'
}

// Home selection is separate from the active reading session until 読む is pressed.
let homeDraft=null;
const openFilters=new Set();
function filterText(genre,season,time){
 return [label(genre),season==='すべて'?null:season,time==='すべて'?null:time].filter(Boolean).join('・');
}
function filterSection(name,field,options){
 const expanded=openFilters.has(field),chosen=homeDraft[field];
 return `<div class="filter-section"><button class="genre filter-toggle" data-toggle="${field}" aria-expanded="${expanded}" aria-controls="choices-${field}">${name}${chosen==='すべて'?'':`<small class="selected-detail">${chosen}</small>`}</button><div id="choices-${field}" class="filter-options" ${expanded?'':'hidden'}>${options.filter(v=>v!=='すべて').map(v=>`<button class="genre" data-field="${field}" data-value="${v}" aria-pressed="${v===chosen}">${v}</button>`).join('')}${chosen==='すべて'?'':`<button class="filter-reset" data-field="${field}" data-value="すべて">指定なしに戻す</button>`}</div></div>`;
}
function home(){
 if(!homeDraft)homeDraft={genre:data.filter,season:data.season,time:data.time};
 const rows=Object.keys(genres).map(t=>`<button class="genre" data-field="genre" data-value="${t}" aria-pressed="${t===homeDraft.genre}">${label(t)}</button>`).join('');
 const {genre,season,time}=homeDraft;
 const count=filtered(genre,season,time).length;
 main.innerHTML=`<h1>言の葉の栞</h1><div class="home-filters"><div class="genres">${rows}${filterSection('季節','season',seasonOptions)}${filterSection('時間','time',timeOptions)}</div><div class="filter-summary" role="status"><span>${filterText(genre,season,time)}</span><strong>${count} 節</strong></div>${count?'':'<p class="filter-empty">条件に合う一節がありません。条件を変更してください。</p>'}<button class="genre read-choice" id="startReading" ${count?'':'disabled'}>読む</button><button id="clearFilters" ${genre==='すべて'&&season==='すべて'&&time==='すべて'?'hidden':''}>条件をクリア</button></div>`+
 (data.started&&data.order.length?`<button id="resume">続きから　${filterText(data.filter,data.season,data.time)}</button>`:'');
 main.querySelectorAll('[data-field]').forEach(b=>b.onclick=()=>{
  homeDraft[b.dataset.field]=b.dataset.value;
  const selector=`[data-field="${b.dataset.field}"][data-value="${b.dataset.value}"]`;
  if(b.dataset.field!=='genre'){
   openFilters.delete(b.dataset.field);home();main.querySelector(`[data-toggle="${b.dataset.field}"]`)?.focus({preventScroll:true});
  }else{home();main.querySelector(selector)?.focus({preventScroll:true});}
 });
 main.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>{
  const field=b.dataset.toggle;
  if(openFilters.has(field))openFilters.delete(field);else openFilters.add(field);
  home();main.querySelector(`[data-toggle="${field}"]`)?.focus({preventScroll:true});
 });
 $('#clearFilters').onclick=()=>{homeDraft={genre:'すべて',season:'すべて',time:'すべて'};home();$('#startReading').focus({preventScroll:true})};
 $('#startReading').onclick=()=>startGenre(genre,season,time);
 if($('#resume'))$('#resume').onclick=()=>{homeDraft={genre:data.filter,season:data.season,time:data.time};switchTab('read')};
}
function startGenre(genre,season='すべて',time='すべて'){
 const keys=filtered(genre,season,time);
 if(!keys.length)return;
 data.filter=genre;data.season=season;data.time=time;data.order=shuffled(keys);data.pos=0;data.started=true;
 save();switchTab('read');
}
