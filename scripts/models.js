'use strict';
// One extra context serves every panel. A list renders its seven bodies to
// a single atlas and copies out the visible cells without GPU readbacks in JS.
function makeModels(){
  const host=$('body'),canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.className='modelFilm';
  let engine,frame=0,previous=0,time=0,turn=0,tilt=0;
  let card,lead,view,items=[],ids=[],banner,observer=null,resize=0;
  const button=document.createElement('button');
  button.className='iconBtn';button.id='inspectMotion';
  button.onclick=()=>$('motion').click();
  const selector='.mini,.cover,.resume';
  function cancel(){
    cancelAnimationFrame(frame);previous=0;
  }
  function projector(el,kind){
    const c=document.createElement('canvas');
    c.setAttribute('aria-hidden','true');
    c.width=kind==='strip'?680:170;c.height=kind==='strip'?250:125;
    c.className=kind;
    el.appendChild(c);
    return c.getContext('2d');
  }
  function draw(){
    if(!engine?.ready||!$('reader').open||!engine.start(ids))return;
    if(lead){
      const w=lead.clientWidth,h=lead.clientHeight;
      const i=ids[0];
      const r=Math.min(h*.381,w*(i>=5?.133:.167));
      const right=i>=5?1.84:1.41;
      const x=w-Math.max(r*right,w*.225);
      engine.nebula(time,0,tilt);
      engine.orb(i,x,h*.50,r,time,0,tilt,0,1,turn);
      return;
    }
    if(banner){
      engine.nebula(time,0,0);
      banner.clearRect(0,0,680,250);
      banner.drawImage(canvas,0,0);
      if(!engine.start(ids))return;
    }
    for(const i of ids)engine.orb(i,(i%4)*136+68,Math.floor(i/4)*100+50,34,time);
    for(const {ctx,i,el} of items){
      if(!el.isConnected)continue;
      ctx.clearRect(0,0,170,125);
      ctx.drawImage(canvas,i%4*170,Math.floor(i/4)*125,170,125,0,0,170,125);
    }
  }
  function tick(stamp){
    if(!previous||stamp-previous>=1000/(lead?28:19)){
      if(previous){engine?.budget(stamp-previous);time+=Math.min(.15,(stamp-previous)/1000)}
      previous=stamp;draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function adjust(delta){
    turn+=delta;draw();
  }
  function bindRotation(){
    let drag=null,suppress=false;
    view=document.createElement('button');
    view.type='button';view.className='rotateWorld';
    view.setAttribute('aria-label','旋转'+worlds[Number(lead.querySelector('.mini').dataset.world)].name+'星球。可点击、水平拖动或使用左右方向键');
    view.title='拖动或使用左右方向键旋转';
    view.innerHTML='<span>'+icon('spin',13)+'拖动旋转</span>';
    lead.appendChild(view);
    view.onpointerdown=ev=>{
      if(ev.button!==0||!ev.isPrimary)return;
      drag={p:ev.pointerId,x:ev.clientX,y:ev.clientY,start:turn,startTilt:tilt};suppress=false;
      view.setPointerCapture(ev.pointerId);
    };
    view.onpointermove=ev=>{
      if(!drag||drag.p!==ev.pointerId)return;
      const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
      if(!suppress&&Math.abs(dx)<4)return;
      suppress=true;turn=drag.start+dx*3.4/view.clientWidth;
      tilt=clamp(drag.startTilt-dy*.012,-.89,1.33);
      draw();
    };
    view.onpointerup=view.onpointercancel=view.onlostpointercapture=()=>{drag=null};
    view.onclick=ev=>{if(!suppress||ev.detail===0)adjust(Math.PI/3);suppress=false};
    view.onkeydown=ev=>{
      if(!['ArrowLeft','ArrowRight'].includes(ev.key))return;
      ev.preventDefault();adjust(ev.key==='ArrowLeft'?-.26:.26);
    };
  }
  function size(){
    if(!engine?.ready||!$('reader').open)return;
    if(lead)engine.size(lead.clientWidth,lead.clientHeight,Math.min(2,Math.max(1.25,devicePixelRatio)));
    else engine.size(544,200,1.25);
    draw();
  }
  function clear(){
    observer?.disconnect();cancel();
    button.remove();canvas.remove();view?.remove();
    host.querySelectorAll('.stereo').forEach(el=>el.classList.remove('stereo'));
    host.querySelectorAll('canvas.strip,canvas.thumb').forEach(el=>el.remove());
    banner=lead=card=view=null;items=[];ids=[];
  }
  function motion(){
    cancel();
    if(!engine?.ready||(!lead&&!items.length&&!banner)||!$('reader').open)return;
    button.innerHTML=icon(chart.playing?'pause':'play',15);
    button.title=chart.playing?'暂停动画':'播放动画';button.setAttribute('aria-label',button.title);
    if(chart.playing&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function mount(){
    clear();
    if(!$('reader').open||!host.querySelector(selector))return;
    if(engine===undefined){
      engine=Cosmos.create(canvas,true);
      if(engine)engine.change=mount;
    }
    host.classList.toggle('flat',!engine?.ready&&!engine?.pending);
    if(!engine?.ready)return;
    $('panelTools').appendChild(button);
    turn=tilt=0;
    lead=host.querySelector('.planetLead,.cover');
    if(lead){
      const holder=lead.querySelector('.mini');
      ids=[holder?worlds[Number(holder.dataset.world)].kind:6];
      lead.appendChild(canvas);lead.classList.add('stereo');
      if(holder)bindRotation();
      observer=new ResizeObserver(()=>{cancelAnimationFrame(resize);resize=requestAnimationFrame(size)});
      observer.observe(lead);
    }else{
      card=host.querySelector('.resume');
      if(card){banner=projector(card,'strip');card.classList.add('stereo')}
      items=Array.from(host.querySelectorAll('.mini'),el=>{
        el.classList.add('stereo');
        return {el,i:worlds[Number(el.dataset.world)].kind,ctx:projector(el,'thumb')};
      });
      ids=[...new Set(items.map(o=>o.i))];
    }
    size();motion();
  }
  // Search results, bookmarks and catalogue filters can replace just one list.
  new MutationObserver(changes=>{
    if(changes.some(({addedNodes,removedNodes})=>[...addedNodes,...removedNodes].some(el=>
      el.nodeType===1&&(el.matches(selector)||el.querySelector(selector)))))mount();
  }).observe(host,{childList:true,subtree:true});
  document.addEventListener('playstate',motion);
}
