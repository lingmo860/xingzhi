'use strict';
// A single progress value drives both layers. The interactive map keeps its own
// coordinate space so a resize or font swap during a swipe cannot shift hit areas.
function makeJourney(){
  const home=$('dawn'),shell=$('shell'),nav=$('dawnNav'),hamburger=$('dawnMenu');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const coarse=matchMedia('(pointer:coarse)');
  let atlas=false,moving=false,progress=0,slide=0,gesture=null,blockClick=false;
  let holdUntil=0,turns=0,lastTurn=0;
  const coverControls=home.querySelectorAll('.mast,.invitation,#discover,.colophon,#ambient');
  const atlasControls=shell.querySelectorAll('.rail,.tools,.headline,.deck,#disclosure,#worlds,#bands');
  const backdrop=shell.querySelector('.backdrop');
  function fade(low,high,x){
    const t=clamp((x-low)/(high-low),0,1);
    return t*t*(3-2*t);
  }
  function paint(p){
    progress=p;
    home.style.visibility=p<1?'visible':'hidden';
    // Keep the same physical planet, spin and light through the camera move.
    const outgoing=1-fade(.015,.41,p),incoming=fade(.61,.98,p);
    for(const el of coverControls)el.style.opacity=p?outgoing:'';
    for(const el of atlasControls)el.style.opacity=p===1?'':incoming;
    backdrop.style.opacity=fade(.05,.92,p);
    home.querySelector('.invitation').style.translate=p?'0 '+(-p*18)+'vh':'';
    home.querySelector('.mast').style.transform=p?'translateY('+(-p*80)+'%)':'';
    shell.querySelector('.landscape').style.transform='scale('+(1+.07*p)+')';
    chart.reveal(p);
  }
  function menu(open,focus=false){
    nav.classList.toggle('expanded',open);
    hamburger.setAttribute('aria-expanded',String(open));
    hamburger.setAttribute('aria-label',open?'收起首页导航':'展开首页导航');
    hamburger.innerHTML=icon(open?'close':'menu');
    if(focus)(open?nav.querySelector('button'):hamburger).focus({preventScroll:true});
  }
  function land(to,focus){
    moving=false;atlas=to;
    shell.classList.remove('travelling');
    shell.inert=!to;home.inert=to;
    $('close').setAttribute('aria-label',to?'关闭并返回星图':'关闭并返回首页');
    paint(+to);
    if(to)holdUntil=performance.now()+350;
    if(focus){
      history.replaceState({...history.state,atlas},'',location.href);
      (to?$('sky'):$('dawn')).focus({preventScroll:true});
    }
    chart.sync();
  }
  function show(to){
    if(moving||$('reader').open)return;
    if(to)chart.prepare();
    menu(false);gesture=null;
    home.classList.add('arrived');
    const start=progress,distance=+to-start;
    if(reduced.matches||!chart.playing||!distance){land(to,true);return}
    moving=true;
    shell.classList.add('travelling');
    home.inert=shell.inert=true;
    const begin=performance.now(),duration=Math.max(230,1200*Math.abs(distance)**.68);
    const frame=now=>{
      const t=clamp((now-begin)/duration,0,1);
      if(t>=1){land(to,true);return}
      paint(start+distance*(t*t*(3-2*t)));
      slide=requestAnimationFrame(frame);
    };
    slide=requestAnimationFrame(frame);
    chart.sync();
  }
  function restore(to){
    cancelAnimationFrame(slide);gesture=null;
    if(to)chart.prepare();
    land(!!to,false);
  }
  // Ignore the trailing deltas of the very gesture that brought the map in.
  function ignoreWheel(){
    if(moving||performance.now()<holdUntil){
      holdUntil=Math.max(holdUntil,performance.now()+140);return true;
    }
    return false;
  }
  home.addEventListener('wheel',ev=>{
    if(ev.ctrlKey||Math.abs(ev.deltaX)>Math.abs(ev.deltaY)||nav.classList.contains('expanded'))return;
    ev.preventDefault();
    const now=performance.now();
    if(now-lastTurn>200)turns=0;
    lastTurn=now;turns=Math.max(0,turns+ev.deltaY*(ev.deltaMode?32:1));
    if(turns>=34){turns=0;show(true)}
  },{passive:false});
  home.addEventListener('pointerdown',ev=>{
    blockClick=false;
    if(ev.button!==0||moving||nav.classList.contains('expanded')||!ev.isPrimary)return;
    gesture={x:ev.clientX,y:ev.clientY,id:ev.pointerId,drag:false};
  });
  home.addEventListener('pointermove',ev=>{
    if(!gesture||gesture.id!==ev.pointerId)return;
    const dy=gesture.y-ev.clientY;
    if(!gesture.drag&&dy>=10&&dy>Math.abs(ev.clientX-gesture.x)*1.25){
      gesture.drag=true;blockClick=true;home.setPointerCapture(ev.pointerId);
      home.classList.add('arrived');
      if(!reduced.matches&&chart.playing){
        chart.prepare();shell.classList.add('travelling');chart.sync();
      }
    }
    if(gesture.drag&&!reduced.matches&&chart.playing)paint(clamp(dy/Math.max(240,innerHeight*.67),0,.98));
  });
  function release(ev){
    if(!gesture||ev.pointerId!==gesture.id)return;
    const start=gesture;gesture=null;
    if(start.drag)show(ev.type==='pointerup'&&start.y-ev.clientY>Math.min(62,innerHeight*.085));
  }
  home.addEventListener('pointerup',release);
  home.addEventListener('pointercancel',release);
  home.addEventListener('click',ev=>{
    if(ev.detail&&blockClick){ev.stopPropagation();ev.preventDefault();blockClick=false;return}
    if(!hamburger.contains(ev.target)&&nav.classList.contains('expanded'))menu(false,true);
  },true);
  hamburger.onclick=()=>menu(!nav.classList.contains('expanded'),true);
  home.querySelectorAll('[data-enter]').forEach(el=>el.onclick=()=>show(true));
  document.addEventListener('keydown',ev=>{
    if(moving||ev.defaultPrevented||ev.ctrlKey||ev.metaKey||ev.altKey||$('reader').open||$('rail').classList.contains('show'))return;
    if(nav.classList.contains('expanded')&&ev.key==='Escape'){menu(false,true);return}
    if(!atlas&&(['PageDown','ArrowDown','End'].includes(ev.key)||(ev.key===' '&&!ev.target.closest('button,a')))){
      ev.preventDefault();show(true);
    }else if(atlas&&['Home','PageUp'].includes(ev.key)&&$('choices').hidden){
      ev.preventDefault();show(false);
    }
  });
  function hint(){$('discover').querySelector('span').textContent=coarse.matches?'上滑探索':'滚动探索'}
  coarse.addEventListener('change',hint);hint();
  matchMedia('(max-width:820px)').addEventListener('change',()=>menu(false));

  function sync(){
    const enabled=chart.playing;
    const label=enabled?'暂停动画':'播放动画';
    home.classList.toggle('paused',!enabled);
    $('ambient').title=label;$('ambient').setAttribute('aria-label',label);
    $('ambient').innerHTML=icon(enabled?'pause':'play',16);
  }
  $('ambient').onclick=()=>$('motion').click();
  document.addEventListener('playstate',sync);
  home.querySelector('.invitation').addEventListener('animationend',()=>home.classList.add('arrived'),{once:true});
  paint(0);sync();
  return {show,ignoreWheel,restore,get atlas(){return atlas}};
}
