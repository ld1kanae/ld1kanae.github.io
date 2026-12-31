// Leave the second Back to the browser/installed app. A web page cannot close
// its own Android activity; the boundary is the original navigation entry.
export function installNavigation(win,{initialWork=null,onHome,onWork,onExitPrompt,dismissOverlay=()=>false,exitDelay=2000}){
  const key='aozoraNavigation',version=1;
  const valid=state=>state?.[key]===version&&['boundary','home','reader'].includes(state.screen);
  const urlFor=work=>{const url=new URL(win.location.href);url.searchParams.delete('work');if(work!==null)url.searchParams.set('work',work);return url;};
  const entry=(screen,work=null)=>({[key]:version,screen,work});
  let current,exitTimer=null,leaving=false;
  const clear=()=>{win.clearTimeout(exitTimer);exitTimer=null;};
  const write=(method,state)=>{win.history[method](state,'',urlFor(state.work));current=state;};
  function rearm(){clear();leaving=false;if(current.screen==='boundary')write('pushState',entry('home'));}
  const saved=win.history.state;
  if(valid(saved)&&saved.screen!=='boundary'&&saved.work===initialWork)current=saved;
  else{
    write('replaceState',entry('boundary'));
    write('pushState',entry('home'));
    if(initialWork!==null)write('pushState',entry('reader',initialWork));
  }
  function pop(event){
    // Older app versions may have left several same-document entries below
    // this launch. Once exit is confirmed, pass through those as well.
    if(leaving||(current.screen==='boundary'&&exitTimer!==null)){clear();leaving=true;win.history.back();return;}
    const next=event.state;if(!valid(next))return;
    clear();
    // Older browsers may traverse history rather than cancel a modal dialog.
    if(dismissOverlay()){write('pushState',current);return;}
    current=next;
    if(next.screen==='reader'){onWork(next.work);return;}
    onHome();
    if(next.screen==='boundary'){
      onExitPrompt();
      exitTimer=win.setTimeout(rearm,exitDelay);
    }
  }
  win.addEventListener('popstate',pop);
  win.addEventListener('pointerdown',rearm,{passive:true});
  win.addEventListener('keydown',rearm);
  win.addEventListener('pageshow',rearm);
  win.document.addEventListener('visibilitychange',()=>{if(win.document.visibilityState==='hidden')rearm();});
  return {
    get work(){return current.work;},
    home(){rearm();if(current.screen==='reader')win.history.back();else onHome();},
    open(work){rearm();write(current.screen==='reader'?'replaceState':'pushState',entry('reader',Number(work)));onWork(Number(work));}
  };
}
