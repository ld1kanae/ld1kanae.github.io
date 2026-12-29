// words.txt: Japanese WordNet Synonyms Database 1.0 pairs and Japanese
// WordNet 1.1 ok.tab groups tagged offline using kuromoji/IPADIC.
const groups=`Iじっと見る I見つめる S凝視する I眺める
I見る I見つめる I眺める G見やる G見守る
G言う I告げる G話す I述べる
G聞く I尋ねる
I答える G返す S返答する
G思う I考える I感じる
G歩く I歩を進める G歩みを進める
G走る I駆ける G駆け出す
G笑う G微笑む I頬を緩める
G泣く G涙を流す Gすすり泣く
G黙る G口を閉ざす G押し黙る
G驚く G息を呑む G目を見張る G言葉を失う
G怒る I腹を立てる I声を荒らげる
G頷く Gうなずく G首を縦に振る
G振り返る G後ろを向く I背後に目を向ける
I目を閉じる G目をつむる I瞼を閉じる
G気づく G気付く G気がつく
G立ち止まる I足を止める
G息を吐く G息をつく I吐息を漏らす
A悲しい A物悲しい A切ない
A嬉しい A喜ばしい Aうれしい
A怖い A恐ろしい Aおっかない
A美しい A麗しい
A重い A重たい
S安心する Sほっとする G胸を撫で下ろす
S緊張する G身構える
G分かる Gわかる I理解できる
すぐに 直ちに すぐさま 間を置かずに
ゆっくり ゆるやかに ゆっくりと 時間をかけて
突然 不意に 唐突に いきなり 前触れもなく
とても 非常に たいへん ひどく すごく
少し わずかに ほんの少し ちょっと
そっと 静かに 音を立てずに
じっと 身じろぎもせずに ひたすら
ようやく やっと ついに
しかし けれども だが ところが
だから それゆえ そのため
いつの間にか 気づけば いつしか
大丈夫だ 問題ない 心配いらない
気がした 気がしていた`.split('\n').map(s=>s.split(' '))
const endings=['','た','て','ている','ていた','ていない','ていなかった','ない','なかった','なくて','ず','ます','ました','ません','ませんでした','ながら','たい','たり','たら','れば','よう','ています','ていました','ていて','ていく','ても','なく','そう','すぎる']
function forms(token){
 const type=token[0],word=token.slice(1),stem=word.slice(0,-1)
 if(type==='A')return ['い','かった','くて','く','くない','くなかった','ければ','さ','かったら','いです','かったです'].map(s=>stem+s)
 if(!'IGS'.includes(type))return [token]
 let [a,i,e,o,past,te]=type==='S'?['し','し','すれ','しよ','した','して']:['','','れ','よ','た','て']
 let base=type==='S'?stem.slice(0,-1):stem
 if(type==='G'){
  const j='うくぐすつぬぶむる'.indexOf(word.at(-1))
  if(j<0)return [word]
  a='わかがさたなばまら'[j];i='いきぎしちにびみり'[j];e='えけげせてねべめれ'[j];o='おこごそとのぼもろ'[j]
  past=/行く$/.test(word)?'った':['った','いた','いだ','した','った','んだ','んだ','んだ','った'][j]
  te=past.replace(/た$/,'て').replace(/だ$/,'で')
 }
 return endings.map(s=>!s?word:base+(s==='れば'?e+'ば':s==='よう'?o+'う':s.startsWith('て')?te+s.slice(1):s.startsWith('た')&&s!=='たい'?past+s.slice(1):(/^(な[いかく]|ず)/.test(s)?a:i)+s))
}
let data
let nouns
function loadNouns(){
 if(!nouns)nouns=fetch(new URL('./nouns.txt',import.meta.url)).then(async r=>{
  if(!r.ok)throw Error()
  const index=new Map()
  const rows=(await r.text()).split('\n---\n')[1]
  for(const line of rows.trim().split('\n')){
   const row=line.split(' ')
   for(const word of row){
    if(!index.has(word))index.set(word,[])
    index.get(word).push(row)
   }
  }
  return index
 }).catch(()=>{nouns=null;return null})
 return nouns
}
export async function loadWords(){
 if(!data)data=fetch(new URL('./words.txt',import.meta.url)).then(async r=>{
  if(!r.ok)throw Error()
  const [,pairs,verbs]=(await r.text()).split('\n---\n')
  return [pairs,verbs].map(x=>x.trim().split('\n').map(row=>row.split(' ')))
 }).catch(err=>{data=null;throw err})
 const [base,index]=await Promise.all([data,loadNouns()])
 return Object.assign([...base],{index})
}
export function suggest(text,start,end,stories,dict){
 const q=text.slice(start,end),left=text.slice(Math.max(0,start-180),start),right=text.slice(end,end+180)
 const trimmed=q.trim()
 if(!trimmed)return []
 if(trimmed!==q){
  const offset=q.indexOf(trimmed)
  return suggest(text,start+offset,start+offset+trimmed.length,stories,dict).map(x=>({...x,value:q.slice(0,offset)+x.value+q.slice(offset+trimmed.length)}))
 }
 const talk=/[「『][^」』]*$/.test(left)||/^[^「『]*[」』]/.test(right)
 const found=new Map()
 function add(value,score,label){
  if(!value||q===value||(found.get(value)?.score??-Infinity)>=score)return
  if(left.includes(value)||right.includes(value))score-=18
  if(/^(すごく|ちょっと|いきなり|おっかない|分かんない)/.test(value))score+=talk?12:-8
  if(/^(非常に|直ちに|理解|それゆえ)/.test(value))score+=talk?-7:6
  found.set(value,{value,score,label})
 }
 const direct=(...values)=>values.forEach(v=>add(v,100,'文脈に合わせた候補'))
 if(q==='重い'){
  if(/^(沈黙|空気|雰囲気)/.test(right))direct('重苦しい','息の詰まるような','張り詰めた')
  if(/^責任/.test(right))direct('重大な','大きな')
  if(/^足取り/.test(right))direct('鈍い','力のない')
  if(/^(荷物|鞄|箱)/.test(right))direct('重たい','ずっしりとした')
 }
 if(q==='分からない')talk?direct('分かんない','さっぱり分からない','見当もつかない'):direct('理解できない','判断がつかない','見当がつかない')
 if(q==='重い口を開いた')direct('ようやく口を開いた','ためらいながら話し始めた')
 if(q==='悲しかった')add('胸が痛んだ',60,'描写を変える')
 if(q==='不安だった')direct('気が気でなかった','胸騒ぎがした')
 if(q==='重い'&&found.size||q==='分からない')return [...found.values()].sort((a,b)=>b.score-a.score)
 const term=q.replace(/[がをにはとのでもへ]$/,'')
 const noun=dict?.index?.has(q)||q==='快感'?q:term
 const suffix=q.slice(noun.length)
 if(noun==='快感'){
  const context=left.split(/[。！？\n]/).pop()+right.split(/[。！？\n]/)[0]
  const choices=/勝利|勝つ|達成|成功|やり遂げ|解放/.test(context)?['爽快感','達成感','高揚感','満足感']:
   /風|肌触り|温もり|寝心地|湯船/.test(context)?['心地よさ','気持ちよさ','心地よい感覚']:
   ['心地よさ','快楽','気持ちよさ','心地よい感覚','喜び','陶酔感','高揚感']
  choices.forEach((v,i)=>add(v+suffix,90-i*2,i<2?'表現の候補':'ニュアンスが変わる表現'))
  return [...found.values()].sort((a,b)=>b.score-a.score)
 }
 for(const row of dict?.index?.get(noun)||[]){
  for(const word of row)add(word+suffix,30,'関連する名詞')
 }
 const visual=/(窓の外|顔|空|姿|景色|彼女|彼|海|目)を(じっと)?$/.test(left)
 for(const [source,rows] of [groups,...(dict||[])].entries()){
  for(const row of rows){
   if(source===1){if(row.includes(q))row.forEach(v=>add(v,42,'同義語'));continue}
   for(const key of row){
    if(source===2&&!q.startsWith(key.slice(1,2)))continue
    const variants=forms(key)
    let index=variants.indexOf(q),prefix=''
    if(index<0&&!found.size&&source===0&&/^[IGSA]/.test(key)){
     // Keep an object or subject inside a longer selection intact.
     index=variants.findIndex(v=>q.endsWith(v)&&/[がをにとはもへで]$/.test(q.slice(0,-v.length)))
     if(index>=0)prefix=q.slice(0,-variants[index].length)
    }
    if(index<0)continue
    for(const token of row){
     const v=forms(token)[index]
     if(!v||v===variants[index])continue
     if((prefix||left).endsWith('を')&&v.includes('を'))continue
     if(prefix){add(prefix+v,55,'文末の言い換え');continue}
     if((prefix||left).endsWith('を')&&key==='I見る'&&/^(見守|見や)/.test(v)&&/窓の外|景色/.test(left))continue
     if((visual&&key==='I見る'||key==='G聞く'&&/(音|声|音楽|歌)を$/.test(left))&&source===2)continue
     if(key==='G聞く'&&/(音|声|音楽|歌)を$/.test(left)&&!source){direct(forms('G聴く')[index]);continue}
     const depict=/^(息を|言葉を|目を見張|頬を|声を|胸を|涙を)/.test(v)
     add(v,source?20:depict?65:75,source?'関連する表現':depict?'描写を変える':'表現の候補')
    }
   }
  }
 }
 const list=[...found.values()].sort((a,b)=>b.score-a.score).slice(0,70)
 const corpus=stories.join('\n').slice(0,600000)
 for(const x of list){
  if(corpus.includes(x.value)){
   x.score+=4
   if((left.length>=2&&corpus.includes(left.slice(-2)+x.value))||(right.length>=2&&corpus.includes(x.value+right.slice(0,2))))x.score+=9
  }
 }
 return list.sort((a,b)=>b.score-a.score)
}
