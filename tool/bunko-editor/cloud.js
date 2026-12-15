// Direct, manually signalled WebRTC. No STUN, TURN, account or signalling server.
let peer,channel,callbacks,localOK=false,remoteOK=false,active=false
let chunks=[],length=0,outbox=[],sending=false
const timers=new Map(),pending=new Map()
const limit=64*1024*1024
export const connected=()=>active
export const waiting=b=>pending.has(b.id)||timers.has(b.id)
export function init(cb){callbacks=cb}
export function stop(reason='切断しました'){
 const pc=peer
 peer=channel=null;active=localOK=remoteOK=sending=false
 chunks=[];length=0;outbox=[];pending.clear()
 for(const timer of timers.values())clearTimeout(timer)
 timers.clear()
 pc?.close()
 if(pc)callbacks.state(reason)
}
function create(){
 stop()
 if(!window.RTCPeerConnection)throw Error('この端末では直接通信が使えません')
 const pc=peer=new RTCPeerConnection({iceServers:[]})
 pc.onconnectionstatechange=()=>{
  if(pc===peer&&['failed','closed'].includes(pc.connectionState))stop('接続できません。ネットワークと接続コードを確認してください')
 }
 return pc
}
async function describe(pc,description){
 await pc.setLocalDescription(description)
 if(pc.iceGatheringState!=='complete')await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('通信経路を取得できません')),15000)
  pc.onicegatheringstatechange=()=>{
   if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve()}
  }
 })
 if(pc!==peer)throw Error('接続を中止しました')
 const sdp=pc.localDescription.sdp
 if(!sdp.includes('a=candidate:'))throw Error('直接通信できるネットワークが見つかりません')
 return 'BUNKO1.'+btoa(JSON.stringify({type:description.type,sdp}))
}
function decode(code,type){
 try{
  const text=code.trim().replace(/\s/g,'')
  if(!text.startsWith('BUNKO1.')||text.length>64000)throw Error()
  const data=JSON.parse(atob(text.slice(7)))
  if(data.type!==type||!data.sdp.includes('m=application ')||/^m=(video|audio)/m.test(data.sdp))throw Error()
  return {type,sdp:data.sdp}
 }catch{throw Error(type==='offer'?'招待コードを確認してください':'返信コードを確認してください')}
}
export async function invite(){
 const pc=create()
 attach(pc,pc.createDataChannel('bunko'))
 return describe(pc,await pc.createOffer())
}
export async function answer(code){
 const offer=decode(code,'offer'),pc=create()
 pc.ondatachannel=e=>{if(pc===peer&&!channel&&e.channel.label==='bunko')attach(pc,e.channel);else e.channel.close()}
 await pc.setRemoteDescription(offer)
 return describe(pc,await pc.createAnswer())
}
export async function complete(code){
 if(!peer||peer.signalingState!=='have-local-offer')throw Error('招待コードを作り直してください')
 await peer.setRemoteDescription(decode(code,'answer'))
}
async function verify(pc){
 const fingerprints=[pc.localDescription,pc.remoteDescription].map(d=>d.sdp.match(/a=fingerprint:sha-256 ([0-9A-F:]+)/i)[1]).sort()
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprints.join('|')))
 if(pc===peer)callbacks.verify([...new Uint8Array(hash).slice(0,4)].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase())
}
function attach(pc,ch){
 channel=ch;ch.binaryType='arraybuffer';ch.bufferedAmountLowThreshold=65536
 ch.onbufferedamountlow=()=>{if(pc===peer)pump()}
 ch.onopen=()=>verify(pc).catch(()=>{if(pc===peer)stop('確認番号を作れませんでした')})
 ch.onclose=ch.onerror=()=>{if(pc===peer)stop('接続が切れました。原稿は端末に残ります')}
 ch.onmessage=e=>{
  if(pc!==peer)return
  try{
   if(e.data==='accept'){remoteOK=true;activate();return}
   if(!active)throw Error()
   if(e.data==='end'){
    const bytes=new Uint8Array(length)
    let at=0
    for(const part of chunks){bytes.set(part,at);at+=part.length}
    chunks=[];length=0
    const msg=JSON.parse(new TextDecoder().decode(bytes))
    if(msg.ack){
     if(pending.get(msg.id)===msg.ack){pending.delete(msg.id);callbacks.state()}
    }else if(msg.book){
     callbacks.receive(msg.book)
     queue({ack:msg.key,id:msg.book.id})
    }
   }else{
    if(!(e.data instanceof ArrayBuffer)||(length+=e.data.byteLength)>limit)throw Error()
    chunks.push(new Uint8Array(e.data))
   }
  }catch{stop('同期データを読み取れませんでした')}
 }
}
export function approve(){
 if(!channel||channel.readyState!=='open')return
 localOK=true;channel.send('accept');activate()
}
function activate(){
 if(active||!localOK||!remoteOK)return
 active=true;callbacks.ready()
}
function queue(msg){
 const data=new TextEncoder().encode(JSON.stringify(msg))
 if(data.length>limit){stop('同期できる一冊の上限は64 MiBです');return}
 outbox.push({data,at:0});pump()
}
function pump(){
 if(sending||!active)return
 sending=true
 try{
  while(outbox.length&&channel.bufferedAmount<262144){
   const packet=outbox[0]
   const part=packet.data.subarray(packet.at,packet.at+12288)
   channel.send(part);packet.at+=part.length
   if(packet.at===packet.data.length){channel.send('end');outbox.shift()}
  }
 }catch{stop('通信が中断されました')}
 finally{sending=false}
}
export function cancel(b){
 clearTimeout(timers.get(b.id));timers.delete(b.id);pending.delete(b.id)
}
export function schedule(b,delay=700){
 if(!active)return
 cancel(b)
 timers.set(b.id,setTimeout(()=>flush(b),delay))
}
export function flush(b){
 if(!active)return
 cancel(b)
 const key=crypto.randomUUID()
 pending.set(b.id,key);queue({book:b,key});callbacks.state()
}

