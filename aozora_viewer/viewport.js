// Android can resize only its visual viewport when browser chrome or the
// keyboard changes. Percentage heights and window.resize alone miss that.
export function installViewport(win,root,onResize=()=>{}){
  const viewport=win.visualViewport;let previous='',frame=0,disposed=false;
  function sync(){
    if(disposed||viewport&&Math.abs((viewport.scale||1)-1)>.01)return;
    const height=viewport?.height||win.innerHeight,width=viewport?.width||win.innerWidth,top=viewport?.offsetTop||0;
    if(!(height>0)||!(width>0))return;
    const key=[height,width,top].join(':');if(key===previous)return;
    // Let the reader retain its source position before changing line length.
    if(previous)onResize();previous=key;
    root.style.setProperty('--app-height',height+'px');root.style.setProperty('--app-top',top+'px');
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;sync();});}
  win.addEventListener('resize',schedule);win.addEventListener('pageshow',schedule);
  viewport?.addEventListener('resize',schedule);viewport?.addEventListener('scroll',schedule);
  win.document.addEventListener('focusout',schedule);
  sync();
  return {sync:schedule,dispose(){disposed=true;win.cancelAnimationFrame(frame);win.removeEventListener('resize',schedule);win.removeEventListener('pageshow',schedule);viewport?.removeEventListener('resize',schedule);viewport?.removeEventListener('scroll',schedule);win.document.removeEventListener('focusout',schedule);}};
}
