'use strict';
const $ = id => document.getElementById(id);
const clamp = (x, lo, hi) => Math.min(hi,Math.max(lo,x));
let messageTimer;
function toast(message){
  const node = $('reader').open ? $('notice') : $('tip');
  clearTimeout(messageTimer);
  $('tip').classList.remove('visible');
  $('notice').classList.remove('visible');
  node.textContent=message;
  node.classList.add('visible');
  messageTimer=setTimeout(()=>node.classList.remove('visible'),3200);
}
const planetColors=['#adc5da','#daa985','#afa9df','#8cbebd','#e2b889','#c6a9b6','#aec5d9'];
function materialFor(index){
  const slot=index%7;
  return index===worlds.length-1?6:slot;
}
function sphere(i){
  return '<span class="orb s'+worlds[i].kind+'" aria-hidden="true"></span>';
}
function makeChart(){
  const sky=$('sky'),plane=$('plane'), stage=$('worlds'),menu=$('choices'),picker=$('selector');
  const bg=$('orbit').getContext('2d'), heroButton=$('closeup');
  const firstMoon=$('firstMoon');
  const film=$('film').getContext('2d');
  // A stationary fine-grain emulsion. Keep text and controls above this layer.
  function grain(){
    const density=Math.min(1.65,devicePixelRatio||1);
    const width=Math.floor(w*density),height=Math.floor(h*density);
    if(film.canvas.width===width&&film.canvas.height===height)return;
    film.canvas.width=width;film.canvas.height=height;
    const tile=document.createElement('canvas');tile.width=tile.height=439;
    const ctx=tile.getContext('2d'),dots=ctx.createImageData(439,439);
    let state=2113;
    for(let k=0;k<dots.data.length;k+=4){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      dots.data[k]=dots.data[k+1]=dots.data[k+2]=state>>>24;dots.data[k+3]=255;
    }
    ctx.putImageData(dots,0,0);
    film.fillStyle=film.createPattern(tile,'repeat');film.fillRect(0,0,width,height);
  }
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const all=[0,1,2,3,4,5,6],canvas=$('universe');
  let engine=null,prepared=false,prewarmed=0,mx=0,my=0,lookX=0,lookY=0,distance=0,painted=false,hero;
  function reveal(value){
    if(value===distance)return;
    if(distance===1&&(zoom!==1||tx||ty)){zoom=1;tx=ty=0;applyZoom()}
    distance=value;painted=false;
    film.canvas.style.opacity=.055-.014*value;
    if(value===1||value===0||!playing)draw();
  }
  function fitSurface(){
    if(!engine)return;
    const pixels=[3600000,1350000,540000][engine.level];
    sky.classList.toggle('economy',engine.level>0);
    engine.size(w,h,Math.min(engine.level?dpr:Math.max(1.25,dpr),Math.sqrt(pixels/Math.max(1,w*h))));
  }
  function prepare(){
    if(prepared)return;
    prepared=true;
    engine=Cosmos.create(canvas);
    function switchMode(){
      prewarmed=0;
      plane.classList.remove('pending');
      size();
    }
    if(engine)engine.change=switchMode;
    if(!engine||engine.ready)switchMode();
  }
  plane.addEventListener('pointermove',ev=>{
    if(!playing||ev.pointerType==='touch'||drag)return;
    const box=sky.getBoundingClientRect();
    lookX=clamp((ev.clientX-box.left)/w*2-1,-1,1);
    lookY=clamp(1-(ev.clientY-box.top)/h*2,-1,1);
  });
  plane.addEventListener('pointerleave',()=>{lookX=lookY=0});
  $('dawn').addEventListener('pointermove',ev=>{
    if(!playing||ev.pointerType==='touch'||distance!==0)return;
    lookX=clamp(ev.clientX/w*2-1,-1,1);lookY=clamp(1-ev.clientY/h*2,-1,1);
  });
  $('dawn').addEventListener('pointerleave',()=>{lookX=lookY=0});
  const tau=2*Math.PI;
  const offsets=[3.58,4.37,5.52,6.46,7.43,8.55];
  let phase=0,time=0,zoom=1,tx=0,ty=0,w,h,cx,cy,rx,ry,slant,scale,phone,top,bottom,dpr;
  let playing=!media.matches,hover=false,focusing=false,chosen=0,frame=0,previous=0,drag=null,moved=false;
  let seed=71646;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const specks=Array.from({length:580},()=>[rand(),rand(),rand()**4,rand()*tau,rand()]);
  const hint=document.querySelector('.hint'),hintText=hint.innerHTML;
  let pointed=-1,keyed=-1;
  function explain(){
    const i=pointed===-1?keyed:pointed;
    if(i<0)hint.innerHTML=hintText;
    else hint.innerHTML=icon('compass',16)+' 第 '+(i+1)+' 级　·　'+esc(systems[worlds[i].sys][0])+'　·　进入星球空间';
  }
  const allStars=worlds.map((p,i)=>{
    const el=document.createElement('button');
    el.className='planet'+(p.kind===6?' core':'');
    el.dataset.open='planet/'+(i+1);el.dataset.number=two(i+1);
    el.style.setProperty('--tint',p.color);
    el.setAttribute('aria-label','第 '+(i+1)+' 级，'+p.name+'，'+systems[p.sys][0]);
    el.innerHTML=sphere(i)+'<span class="caption">'+esc(p.name)+'</span>';
    el.addEventListener('pointermove',ev=>{
      if(ev.pointerType!=='touch'&&!drag&&pointed!==i){hover=true;pointed=i;explain();if(!playing)draw()}
    });
    el.addEventListener('pointerleave',()=>{hover=false;pointed=-1;explain();if(!playing)draw()});
    el.addEventListener('focus',()=>{
      focusing=el.matches(':focus-visible');
      if(focusing){keyed=i;explain();if(zoom!==1||tx||ty)reset();else if(!playing)draw()}
    });
    el.addEventListener('blur',()=>{focusing=false;keyed=-1;explain();if(!playing)draw()});
    el.querySelector('.caption').dataset.level=two(i+1);
    stage.appendChild(el);
    return {el,p,index:i,d:0,x:0,y:0};
  });
  const bands=$('bands'),pagesCount=Math.ceil(allStars.length/7);
  let stars=[],section=0;
  function displayPage(n,refresh=true){
    section=n;stars=allStars.slice(7*n,7*n+7);
    allStars.forEach(({el},index)=>{el.hidden=Math.floor(index/7)!==n});
    if(pagesCount>1){
      bands.hidden=false;
      bands.innerHTML='<button aria-label="上一组星球" data-step="-1" '+(n===0?'disabled':'')+'>'+icon('back',15)+'</button>'+
        '<span>'+two(n+1)+' / '+two(pagesCount)+'</span><button aria-label="下一组星球" data-step="1" '+(n===pagesCount-1?'disabled':'')+'>'+icon('next',15)+'</button>';
    }
    pointed=keyed=-1;hover=focusing=false;explain();
    if(refresh){phase=tx=ty=0;zoom=1;size()}
  }
  bands.onclick=ev=>{
    const b=ev.target.closest('[data-step]');
    if(!b||b.disabled)return;
    const step=+b.dataset.step;
    displayPage(section+step);
    if(chosen&&!stars.some(s=>s.p.sys===chosen))filter(0);
    const follow=bands.querySelector('[data-step="'+step+'"]');
    (follow.disabled?bands.querySelector('button:not(:disabled)'):follow).focus({preventScroll:true});
  };
  displayPage(0,false);
  function size(){
    w=sky.clientWidth;h=sky.clientHeight;
    phone=w<=640;
    dpr=Math.min(devicePixelRatio||1,2);
    grain();
    painted=false;
    fitSurface();
    const rect=heroButton.getBoundingClientRect();
    hero={x:rect.left+rect.width/2,y:rect.top+rect.height/2,d:Math.max(1,rect.width)};
    const satellite=hero.d*.057;
    hero.moon={x:Math.max(34,hero.x-hero.d*.609),y:hero.y-hero.d*.31,r:satellite};
    const tap=Math.ceil(satellite*2+6);
    firstMoon.style.setProperty('--moon-size',2*satellite+'px');
    firstMoon.style.width=firstMoon.style.height=tap+'px';
    firstMoon.style.left=hero.moon.x+'px';firstMoon.style.top=hero.moon.y+'px';
    bg.canvas.width=w*dpr;bg.canvas.height=h*dpr;bg.setTransform(dpr,0,0,dpr,0,0);
    top=document.querySelector('.tools').getBoundingClientRect().bottom+(phone?12:8);
    bottom=(phone&&h>540?document.querySelector('.hint'):document.querySelector('.deck')).getBoundingClientRect().top-(phone?8:5);
    let space=Math.max(130,bottom-top);
    cx=w*.5;
    cy=top+space*.5-(phone&&h>540?7:1);
    scale=Math.min(w/(phone?765:1120),space/(phone&&h>540?625:698));
    scale=Math.max(scale,.21);
    rx=Math.min(w*(phone?.376:.352),w-cx-(phone?50:65)-4);
    ry=(space-(phone?28:30))*.407;
    slant=phone?.105:.19;
    stars.forEach(({el,p},i)=>{
      let d=(i===stars.length-1?p.size:p.size+4)*scale;
      if(i===stars.length-1) d=Math.min(d,ry*(phone?1.33:1.18),rx*(phone?(w<356?.965:1.06):.84),Math.max(60,space*.65-54));
      else d=Math.max(d,Math.min(31,space*.095)+i*1.4);
      if(i===stars.length-1&&i){
        const large=stars[i-1];
        d=Math.min(d,Math.max(54,2*(cy-top-large.d-large.offset-large.th-7)));
      }
      stars[i].d=d;
      el.style.setProperty('--d',d.toFixed(2)+'px');
      const tag=el.querySelector('.caption');
      stars[i].tag=tag;stars[i].tw=tag.offsetWidth;stars[i].th=tag.offsetHeight;
      stars[i].offset=parseFloat(getComputedStyle(tag).top)-d;
    });
    applyZoom();draw();
  }
  function xy(a,r=1){
    return [cx+rx*r*Math.cos(a),cy+ry*r*(Math.sin(a)-slant*Math.cos(a))];
  }
  function setPositions(){
    const core=stars.at(-1);let lift=0;
    stars.forEach((s,i)=>{
      let [x,y]=i===stars.length-1?[cx,cy]:xy((stars.length===7?offsets[i]:offsets[0]+i*tau/(stars.length-1))+phase);
      if(s!==core){
        const minY=top+s.d*.5+2;
        const maxY=bottom-s.d*.5-s.offset-s.th-3;
        y=clamp(y,minY,maxY);
        const dx=Math.abs(x-cx);
        const slice=Math.max(0,dx-s.tw*.5);
        const nearMidline=clamp((cy-y)/(ry*.46),0,1);
        const edge=cy-Math.sqrt(Math.max(0,(core.d*.5+5)**2-slice**2));
        if(y<cy&&slice<core.d*.5+5){
          y=Math.max(minY,y-nearMidline*Math.max(0,y-edge+s.d*.5+s.offset+s.th));
        }
        if(y>cy){
          const margin=(core.tw+s.d)/2+5;
          const edge=cy+core.d*.5+core.offset+core.th+6;
          const weight=clamp((margin+38-dx)/38,0,1);
          const push=Math.min(maxY-y,Math.max(0,edge+s.d*.5-y));
          y+=weight*push;
          lift=Math.max(lift,(edge-y+s.d*.5)*weight);
        }
        const side=Math.max(phone?48:62,s.tw*.5+6);
        x=clamp(x,side,w-side);
      }
      s.x=x;s.y=y;s.el.style.transform='translate3d('+((x-w/2)*zoom+tx+w/2-s.d*.5).toFixed(2)+'px,'+((y-h/2)*zoom+ty+h/2-s.d*.5).toFixed(2)+'px,0) scale('+zoom+')';
    });
    core.el.style.setProperty('--label-shift',-lift+'px');
  }
  function point(ctx,x,y,r,col){
    ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function flare(ctx,x,y,r,opacity){
    const glow=ctx.createRadialGradient(x,y,0,x,y,r*5);
    glow.addColorStop(0,'rgba(221,238,255,'+opacity+')');glow.addColorStop(.17,'rgba(129,179,255,'+opacity*.51+')');glow.addColorStop(1,'rgba(131,183,255,0)');
    point(ctx,x,y,r*5,glow);
    ctx.fillStyle='rgba(243,249,255,'+opacity+')';
    ctx.beginPath();ctx.moveTo(x,y-r*3.5);ctx.lineTo(x+.25*r,y-.23*r);ctx.lineTo(x+2.3*r,y);ctx.lineTo(x+.25*r,y+.23*r);ctx.lineTo(x,y+r*3.5);ctx.lineTo(x-.23*r,y+.23*r);ctx.lineTo(x-r*2.3,y);ctx.lineTo(x-.23*r,y-.23*r);ctx.fill();
  }
  function survey(){
    bg.clearRect(0,0,w,h);
    if(!distance){painted=true;return}
    for(const [x,y,r,off,s] of specks){
      const b=(.42+.58*distance)*(.55+.35*Math.sin(time*(.6+s)+off));
      if(r>.987)flare(bg,x*w,y*h,r*.94,b*.45);
      else point(bg,x*w,y*h,.33+r*.93,'rgba(215,235,255,'+(b*.47)+')');
    }
    painted=true;
    if(distance<.4)return;
    bg.globalAlpha=clamp((distance-.4)/.55,0,1);
    // Coplanar orbital paths and faint survey arcs.
    for(const [j,rr] of [.69,.832,1,1.028,1.227].entries()){
      bg.save();bg.translate(cx,cy);bg.scale(rx,ry);bg.transform(1,-slant,0,1,0,0);bg.beginPath();bg.arc(0,0,rr,0,tau);bg.restore();
      bg.strokeStyle=['#9db3cc17','#c2cdd635','#dfebf86f','#c0ccd91b','#d0dbe520'][j];
      bg.lineWidth=j===2?.84:.71;
      bg.setLineDash(j===1?[1,5]:[]);bg.stroke();
      if(j===3||j===0)continue;
      for(let k=0;k<5;k++){
        const a=k*tau/5+j*1.4+time*.013/(rr*rr);
        const [x,y]=xy(a,rr);
        if(k===1||k===3)flare(bg,x,y,1.06,.6);
        else point(bg,x,y,1.28,'#d6e7ffbc');
      }
    }
    bg.setLineDash([]);
    bg.lineWidth=.75;
    for(let j=0;j<144;j++){
      const a=j*tau/144;
      const [x,y]=xy(a,1.025);
      const [u,v]=xy(a,1.025+(j%6===0?.022:.009));
      bg.strokeStyle=j%6===0?'#e6e9eb6a':'#d7e2ed31';
      bg.beginPath();bg.moveTo(x,y);bg.lineTo(u,v);bg.stroke();
    }
    bg.globalAlpha=1;
  }
  // The hero and atlas share one WebGL scene. Projecting the camera path
  // in CSS pixels keeps the clickable area in step with the GPU on any DPR.
  function draw(){
    if(!w||!h)return;
    const p=distance,pan=p*p*(3-2*p);
    const orbit=clamp((p-.32)/.57,0,1);
    const core=stars.at(-1);
    if(p>0)setPositions();
    const x=hero.x+(core.x-hero.x)*pan, y=hero.y+(core.y-hero.y)*pan;
    const r=(hero.d+(core.d-hero.d)*pan)*.5;
    // Spread the five remaining texture bakes over idle frames on the landing.
    const next=engine?.ready&&p===0&&time>.35&&prewarmed<5?++prewarmed:0;
    const spatial=engine?.start(p>0?all:next?[6,0,next]:[6,0]);
    firstMoon.classList.toggle('still',!spatial);
    plane.classList.toggle('spatial',!!spatial);
    sky.classList.toggle('liveScene',!!spatial);
    if(!painted||distance>0&&(!spatial||engine.level===0))survey();
    if(!spatial)return;
    if(playing){mx+=(lookX-mx)*.075;my+=(lookY-my)*.075}
    const camera=[time,mx,my,x,y,r];
    if(pan<1)engine.haze(...camera,false,1-pan);
    if(pan>0)engine.nebula(time,mx,my,pan);
    if(stars.length===1&&pan<1){
      const m=hero.moon;
      engine.orb(0,m.x,m.y,m.r,time,mx,my,0,.46*(1-pan),0,pan);
    }
    for(let n=0;n<stars.length;n++){
      const i=n===0?stars.length-1:n-1,s=stars[i],hot=p===1&&(pointed===s.index||keyed===s.index);
      const amount=hot?1:0;
      s.focus=playing?(s.focus||0)*.8+amount*.2:amount;
      const dim=chosen!==0&&s.p.sys!==chosen&&!hot;
      const fade=(i===stars.length-1?1:orbit)*(dim?1-.82*pan:1);
      const radius=i===stars.length-1?r*(1+s.focus*.028):s.d*.5*(1+s.focus*.095);
      if(i===0&&p<1&&s!==core){
        const a=hero.moon;
        const pointX=a.x+(s.x-a.x)*pan,pointY=a.y+(s.y-a.y)*pan;
        engine.orb(0,pointX,pointY,a.r+(radius-a.r)*pan,time,mx,my,0,.46*(1-pan)+fade*pan,0,pan);
      }else if(fade>0)engine.orb(s.p.kind,i===stars.length-1?x:s.x,i===stars.length-1?y:s.y,radius,time,mx,my,s.focus,fade,0,pan);
    }
    if(pan<1)engine.haze(...camera,true,1-pan);
  }
  function tick(now){
    const dt=Math.min(.15,(now-previous)/1000);
    if(!previous||dt>=(distance?1/62:1/45)){
      if(previous){
        if(engine?.budget(now-previous))fitSurface();
        time+=dt;
        if(distance===1&&!hover&&!focusing&&!drag&&menu.hidden)phase+=dt*.021;
      }
      previous=now;draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);previous=0;
    if(playing&&!document.hidden&&!$('reader').open&&!$('rail').classList.contains('show'))frame=requestAnimationFrame(tick);
    $('motion').innerHTML=icon(playing?'pause':'play',17);
    $('motion').title=(playing?'暂停':'播放')+'星图动画';
    $('motion').setAttribute('aria-label',$('motion').title);
    document.dispatchEvent(new CustomEvent('playstate',{detail:playing}));
  }
  function applyZoom(){
    tx=clamp(tx,-w*(zoom-1)/2-w*.28,w*(zoom-1)/2+w*.28);
    ty=clamp(ty,-h*(zoom-1)/2-h*.26,h*(zoom-1)/2+h*.26);
    for(const c of [bg.canvas,canvas])c.style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')';
    setPositions();
    $('level').textContent=Math.round(zoom*100)+'%';
    $('out').disabled=zoom<=.7;$('in').disabled=zoom>=1.8;
  }
  function changeZoom(dir){
    zoom=clamp(Math.round((zoom+dir*.1)*10)/10,.7,1.8);applyZoom();
  }
  function reset(){
    zoom=1;phase=0;tx=ty=0;applyZoom();draw();
  }
  $('in').onclick=()=>changeZoom(1);$('out').onclick=()=>changeZoom(-1);
  $('center').onclick=()=>{if(section)displayPage(0);reset();filter(0)};
  $('motion').onclick=()=>{playing=!playing;sync()};
  media.addEventListener('change',ev=>{playing=!ev.matches;sync()});
  if(!document.fullscreenEnabled)$('full').hidden=true;
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{toast('此窗口不支持全屏，请使用浏览器全屏功能')}
  };
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    $('full').innerHTML=icon(full?'shrink':'full',18);
    $('full').title=full?'退出全屏':'全屏';$('full').setAttribute('aria-label',$('full').title);
  });
  plane.addEventListener('wheel',ev=>{
    if(ev.ctrlKey||!ev.deltaY)return;
    ev.preventDefault();
    if(!journey.ignoreWheel())changeZoom(-Math.sign(ev.deltaY));
  },{passive:false});
  plane.addEventListener('pointerdown',ev=>{
    if(ev.button!==0||drag)return;
    moved=false;
    drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,tx,ty};
  });
  window.addEventListener('pointermove',ev=>{
    if(!drag||drag.id!==ev.pointerId)return;
    const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>6||moved){
      moved=true;plane.setPointerCapture(ev.pointerId);plane.classList.add('grab');
      tx=drag.tx+dx;ty=drag.ty+dy;applyZoom();
    }
  });
  function drop(ev){
    if(drag&&drag.id===ev.pointerId){
      if(moved){hover=false;pointed=-1;explain()}
      drag=null;plane.classList.remove('grab');
    }
  }
  window.addEventListener('pointerup',drop);window.addEventListener('pointercancel',drop);
  plane.addEventListener('click',ev=>{if(moved&&ev.detail>0){ev.stopPropagation();moved=false}},true);
  function hideMenu(){menu.hidden=true;picker.setAttribute('aria-expanded','false')}
  function filter(s){
    chosen=s;
    if(s&&!stars.some(sat=>sat.p.sys===s))displayPage(Math.floor(allStars.findIndex(sat=>sat.p.sys===s)/7));
    allStars.forEach(({p,el})=>el.classList.toggle('dim',!!s&&s!==p.sys));
    picker.querySelector('span').textContent=systems[s][0];
    document.querySelector('.headline p').textContent=s?systems[s][1]:'从零开始，点亮你的 AI 知识星图';
    menu.innerHTML=systems.map(([title,desc],i)=>'<button aria-pressed="'+(i===s)+'" data-system="'+i+'"><span><b>'+esc(title)+'</b><small>'+esc(desc)+'</small></span>'+(i===s?icon('check',17):'')+'</button>').join('');
    hideMenu();
    if(!playing)draw();
    document.dispatchEvent(new Event('chartchange'));
  }
  picker.onclick=()=>{menu.hidden=!menu.hidden;picker.setAttribute('aria-expanded',String(!menu.hidden))};
  menu.onclick=ev=>{const b=ev.target.closest('[data-system]');if(b){filter(+b.dataset.system);picker.focus()}};
  document.addEventListener('click',ev=>{if(!ev.target.closest('#systems'))hideMenu()});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!menu.hidden){hideMenu();picker.focus()}});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('resize',size);
  new ResizeObserver(size).observe(sky);
  document.fonts.ready.then(size);
  size();sync();filter(0);
  requestAnimationFrame(prepare);
  return {sync,reset,filter,stars:allStars,prepare,reveal,get system(){return chosen},get playing(){return playing}};
}
