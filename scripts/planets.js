'use strict';
// Common controls for the two full-screen scenes. Reuse the atlas's current
// motion preference, including live changes to prefers-reduced-motion.
const Observatory=(()=>{
  function button(id,glyph,label){
    return '<button type="button" id="'+id+'" class="sceneIcon" title="'+label+'" aria-label="'+label+'">'+icon(glyph,18)+'</button>';
  }
  function playback(change,signal){
    const el=$('scenePlay');
    const sync=()=>{
      const run=chart.playing;
      el.innerHTML=icon(run?'pause':'play',16);
      el.setAttribute('aria-label',el.title=run?'暂停动画':'播放动画');
      change(run&&!document.hidden);
    };
    el.onclick=()=>$('motion').click();
    document.addEventListener('playstate',sync,{signal});
    sync();
  }
  function noise(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  }
  function emulsion(container){
    const layer=document.createElement('canvas');
    layer.setAttribute('aria-hidden','true');
    const ctx=layer.getContext('2d'),tile=document.createElement('canvas'),rand=noise(420);
    tile.width=tile.height=256;
    const source=tile.getContext('2d'),image=source.createImageData(256,256);
    for(let t=0;t<image.data.length;t+=4){
      image.data[t]=image.data[t+1]=image.data[t+2]=rand()*255;
      image.data[t+3]=255;
    }
    source.putImageData(image,0,0);
    layer.className='emulsion';container.append(layer);
    function resize(){
      const scale=Math.min(1.5,devicePixelRatio||1);
      layer.width=container.clientWidth*scale;layer.height=container.clientHeight*scale;
      ctx.fillStyle=ctx.createPattern(tile,'repeat');ctx.fillRect(0,0,layer.width,layer.height);
    }
    const observer=new ResizeObserver(resize);observer.observe(container);
    resize();
    return ()=>{observer.disconnect();layer.remove()};
  }
  return {button,playback,noise,emulsion};
})();
const PlanetRoom=(()=>{
  const {button}=Observatory,full=Math.PI*2;
  // Each composition has its own orbital planes, nodes, haze, and particles.
  // Values are authored independently of the curriculum, slots can be reused.
  const charts=[
    {light:'#92c6e8',mist:[.33,-.13,1.2,.04],nodes:[[-.22,.84,3.89],[-.22,.84,5.94],[-.22,.84,1.76]],form:'tide'},
    {light:'#ed9d80',mist:[1.07,.02,3.4,.89],nodes:[[.56,.6,3.35],[-.56,.6,6.09],[.56,.6,1.18]],form:'twin'},
    {light:'#89c6ef',mist:[-.48,.16,4.3,.16],nodes:[[-1.16,.65,6.24],[-1.16,.65,1.52],[-1.16,.65,3.76]],form:'lens'},
    {light:'#6fd8c6',mist:[.94,.13,6.11,.2],nodes:[[.17,.78,3.52],[.17,.78,5.14],[.17,.78,.96]],form:'wave'},
    {light:'#efbd85',mist:[-.13,-.17,7.85,.98],nodes:[[-.38,.74,4.06],[-.38,.74,.18],[-.38,.74,1.85]],form:'belt'},
    {light:'#d6add2',mist:[.72,.05,9.23,.52],nodes:[[.42,.84,3.42],[-.86,.73,6.24],[.42,.84,1.32]],form:'network'},
    {light:'#91bafa',mist:[.04,.07,0,.12],nodes:[[-.47,.89,4.14],[-.47,.89,.46],[-.47,.89,1.62]],form:'rings'}
  ];
  let machine,globe;
  function template(i){
    const p=worlds[i],style=charts[p.kind];
    return '<div id="room" style="--light:'+style.light+'">'+
      '<div class="airspace" aria-hidden="true"></div>'+
      '<section id="orbitSpace" aria-label="'+esc(p.name)+'的领域卫星">'+
        '<canvas id="paths" aria-hidden="true"></canvas><div id="mainDisc">'+sphere(i)+'</div>'+
        '<button id="turner" aria-label="拖动或用左右方向键旋转行星，点击切换领域"></button><div id="moons"></div>'+
        '<div class="orbitGuide">'+icon('spin',15)+'拖动星球旋转 · 点选卫星</div>'+
      '</section>'+
      '<div class="observations">'+
        '<div class="coord"><span>LEVEL '+two(i+1)+'</span><i></i>'+esc(systems[p.sys][0])+'</div>'+
        '<h3>'+esc(p.name)+'</h3>'+
        '<div class="directoryLine"><span>'+countDone(i)+' / '+p.lessons.length+' 课已学</span><i></i>'+
          '<button data-open="directory/'+(i+1)+'">'+icon('list',16)+'完整目录</button></div>'+
        '<section class="domainRead">'+
          '<div class="domainNav"><span id="fieldCounter"></span><div id="fieldTicks"></div>'+
            button('prevField','back','上一个领域')+button('nextField','next','下一个领域')+'</div>'+
          '<div id="topics" aria-live="polite"></div>'+
          '<button id="fieldCards">'+icon('cards',19)+'从这里开始看卡'+icon('arrow',17)+'</button>'+
        '</section>'+
      '</div>'+
      '<nav class="worldPager" aria-label="星球导航">'+
        '<button aria-label="上一颗星球" data-switch '+(i?'data-open="planet/'+i+'"':'disabled')+'>'+icon('back',17)+'</button>'+
        '<span>星球　<b>'+two(i+1)+'</b>　/　'+two(worlds.length)+'</span>'+
        '<button aria-label="下一颗星球" data-switch '+(i===worlds.length-1?'disabled':'data-open="planet/'+(i+2)+'"')+'>'+icon('next',17)+'</button>'+
      '</nav></div>';
  }
  function mount(level,ui){
    const i=level-1,p=worlds[i],layout=charts[p.kind],n=p.domains.length;
    const rocks=[[0,2,1],[1,0,4],[2,0,3],[3,2,0],[4,1,0],[2,0,1],[0,4,2]][p.kind];
    const stage=$('orbitSpace'),turner=$('turner'),paths=$('paths'),ctx=paths.getContext('2d');
    const controllers=new AbortController(),{signal}=controllers;
    const rnd=Observatory.noise(56128+level*439);
    const specks=Array.from({length:930},()=>[rnd(),rnd(),rnd(),rnd()]);
    let at=-1,group=-1,faces=[],frame=0,previous=0,playing=false;
    let w,h,x,y,r,unit,clock=0,drag=null,moved=false,mx=0,my=0,aimX=0,aimY=0,busy=false;
    let heading=Number.isFinite(ui.heading)?ui.heading:0;
    $('panelTools').innerHTML='<button class="allCards" data-open="cards/'+p.lessons[0].id+'" data-scope="w'+i+'" aria-label="本星球知识卡牌">'+icon('cards',19)+'<span>知识卡牌</span></button>'+button('scenePlay','pause','暂停动画');
    document.querySelector('.worldPager').hidden=worlds.length<2;
    const clearGrain=Observatory.emulsion($('room'));
    if(!globe){
      globe=document.createElement('canvas');globe.id='skyWindow';globe.setAttribute('aria-hidden','true');
      machine=Cosmos.create(globe,false,true);
    }
    paths.after(globe);
    const observations=document.querySelector('.observations');
    const keep=()=>saveView({domain:at,heading,offset:observations.scrollTop});
    observations.addEventListener('scrollend',keep,{signal});
    function assignMoons(){
      const start=group*3;
      faces=p.domains.slice(start,start+3).map((d,j)=>{
        const el=document.createElement('button'),id=start+j;
        el.className='satellite';el.dataset.field=id;
        el.setAttribute('aria-label','领域 '+(id+1)+'，'+d.name);
        el.innerHTML='<span class="orb s'+rocks[j]+'" aria-hidden="true"></span><span class="moonName">'+esc(d.name)+'</span>';
        el.onclick=()=>select(id);
        el.onpointerenter=()=>{busy=true};el.onpointerleave=()=>{busy=false};
        return {el,id,track:layout.nodes[j]};
      });
      $('moons').replaceChildren(...faces.map(f=>f.el));
    }
    function select(index,fromInput=true){
      if(at===index)return;
      at=index;
      if(group!==Math.floor(at/3)){group=Math.floor(at/3);assignMoons()}
      for(const face of faces)face.el.setAttribute('aria-pressed',String(face.id===at));
      const d=p.domains[at];
      $('prevField').hidden=$('nextField').hidden=n===1;
      $('fieldCounter').textContent='领域 '+two(at+1)+' / '+two(n);
      $('fieldTicks').innerHTML=n<=12?p.domains.map((_,k)=>'<i class="'+(k===at?'selected':'')+'"></i>').join(''):'';
      $('topics').innerHTML='<div class="fieldPage"><h4>'+esc(d.name)+'</h4><p>'+esc(d.summary)+'</p><div class="fieldList">'+d.lessons.map(l=>
        '<button data-open="lesson/'+l.id+'"><span>'+(completed(l.id)?icon('check',17):two(l.position+1))+'</span>'+
        '<b>'+esc(l.title)+'</b><small>'+l.minutes+' 分钟</small>'+icon('next',15)+'</button>').join('')+'</div></div>';
      const cards=$('fieldCards');
      cards.dataset.open='cards/'+d.lessons[0].id;
      cards.dataset.scope='w'+i;
      if(fromInput){
        observations.scrollTop=0;
        keep();arrangeNames();paint();
        if(content.scrollTop>stage.clientHeight)content.scrollTop=0;
      }
    }
    const step=delta=>select((at+delta+n)%n);
    $('prevField').onclick=()=>step(-1);$('nextField').onclick=()=>step(1);
    select(Number.isInteger(ui.domain)&&p.domains[ui.domain]?ui.domain:0,false);
    // Project a circular trajectory inclined to the optical plane. Inclination
    // controls depth as well as compression of the minor axis.
    function project(track,theta,radius=1){
      const [axis,inclination]=track,c=Math.cos(axis),s=Math.sin(axis);
      const a=radius*Math.cos(theta),b=radius*Math.sin(theta);
      return [x+unit*(c*a-s*b*inclination),y+unit*(s*a+c*b*inclination),b*Math.sqrt(1-inclination*inclination)];
    }
    // Label placement is fixed for the entire drift, including the selected
    // marker. Handle the short upper arc and narrow phones without measuring
    // any DOM boxes in the animation loop.
    function arrangeNames(){
      if(!w||!h)return;
      const labels=faces.map(({track,el},j)=>{
        const label=el.querySelector('.moonName'),selected=el.getAttribute('aria-pressed')==='true';
        const half=(label.offsetWidth+(selected?0:12))/2,high=label.offsetHeight/2;
        const samples=[-.101,-.05,0,.05,.101].map(v=>project(track,track[2]+v));
        const radius=Math.max(8,unit*(.057+j*.007)*Math.max(...samples.map(p=>1+.17*p[2])))*1.135;
        return {label,half,high,samples,radius};
      });
      for(const {label,half,high,samples,radius} of labels){
        const xs=samples.map(p=>p[0]),ys=samples.map(p=>p[1]);
        const left=half+3-Math.min(...xs),right=w-half-3-Math.max(...xs);
        const top=high+2-Math.min(...ys),bottom=h-high-2-Math.max(...ys);
        const gap=radius+(w<500?10:14);
        let best=Infinity,offset;
        function score(dx,dy){
          dx=clamp(dx,left,right);dy=clamp(dy,top,bottom);
          const clearance=(a,b)=>Math.hypot(Math.max(0,Math.abs(a)-half),Math.max(0,Math.abs(b)-high));
          const moon=Math.max(0,gap-clearance(dx,dy));
          const margin=Math.min(...samples.map(([u,v])=>clearance(u+dx-x,v+dy-y)-r));
          const loss=Math.hypot(dx,dy)+(dy<0?7:0)+.28*Math.abs(dx)+
            225*Math.max(0,5-margin)+175*moon;
          if(loss<best){best=loss;offset=[dx,dy]}
        }
        for(const side of [1,-1]){
          for(const n of [0,.22,-.22,.45,-.45,.72,-.72,1,-1]){
            score(n*half,side*(gap+high));
            score(n*half,side*(gap+high+10));
          }
          for(const v of [0,high,-high])score(side*(gap+half),v);
        }
        label.style.setProperty('--lx',offset[0].toFixed(2)+'px');
        label.style.setProperty('--ly',offset[1].toFixed(2)+'px');
      }
    }
    function dots(u,v,radius,a,color=layout.light){
      ctx.globalAlpha=a;ctx.fillStyle=color;
      ctx.beginPath();ctx.arc(u,v,radius,0,full);ctx.fill();
    }
    function arc(track,radius,alpha,width=.78,lo=0,hi=full){
      ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.strokeStyle=layout.light;
      ctx.beginPath();ctx.ellipse(x,y,unit*radius,unit*radius*track[1],track[0],lo,hi);ctx.stroke();
    }
    function halo(u,v,radius,opacity){
      const glow=ctx.createRadialGradient(u,v,0,u,v,radius);
      glow.addColorStop(0,layout.light);glow.addColorStop(.36,layout.light+'56');glow.addColorStop(1,layout.light+'00');
      ctx.globalAlpha=opacity;ctx.fillStyle=glow;ctx.fillRect(u-radius,v-radius,2*radius,2*radius);
    }
    function mapSky(){
      const t=clock*.038;
      ctx.clearRect(0,0,w,h);
      halo(x-r*.62,y-r*.64,r*1.93,.26);
      for(let j=0;j<460;j++){
        const [u,v,size,phase]=specks[j],z=size**6;
        dots(u*w+mx*6*z,v*h-my*4*z,.34+z*1.07,.11+z*.49*(.74+.24*Math.sin(clock*.5+phase*12)),'#e5edf3');
      }
      const a=layout.nodes[0],b=layout.nodes[1];
      arc(a,1,.45);
      switch(layout.form){
        case 'tide':
          for(let j=0;j<14;j++)arc(a,1.09+j*.015,.105*(1-j/17),.65,t+j*.089,3.87+t+j*.04);
          arc(a,.83,.18);arc(a,1.31,.12);break;
        case 'twin':
          arc(b,1,.56);arc(b,1.045,.21);
          arc(a,1.045,.26);arc([0,.94],.74,.18);
          break;
        case 'lens':
          for(let j=1;j<13;j++)arc([a[0]+.014*j,.65-.027*j],1+j*.017,.21-.013*j,.75);
          arc(a,1.216,.29);break;
        case 'wave':
          for(let j=-4;j<=4;j++){
            ctx.beginPath();
            for(let k=0;k<=192;k++){
              const theta=k/192*full;
              const [u,v]=project(a,theta,1.11+.042*Math.sin(theta*8.-t*9+j*.62)+j*.019);
              ctx.lineTo(u,v);
            }
            ctx.globalAlpha=.117;ctx.strokeStyle=layout.light;ctx.stroke();
          }
          break;
        case 'belt':
          arc(a,1.2,.16);arc(a,.84,.25);
          for(const [u,v,z,phase] of specks){
            const radius=.86+v*.28;
            const [dx,dy]=project(a,u*full+t*.9/radius,radius);
            dots(dx,dy,Math.max(.34,unit*.0047)*(.5+z**6*1.16),.17+phase*.6);
          }
          break;
        case 'network':
          arc(b,1,.42);arc([-.28,.91],.825,.24);arc([.92,.68],1.07,.24);
          for(let z=0;z<8;z++){
            const [dx,dy]=project(z%2?a:b,t+z*full/8);
            halo(dx,dy,13,.4);dots(dx,dy,1.4,.89);
          }break;
        case 'rings':
          arc(a,1.085,.17);arc(a,1.18,.16);arc([-.47,.42],1.23,.29);
          for(let j=0;j<144;j++){
            const [u,v]=project(a,j*full/144+t*.24,1.081);
            dots(u,v,j%12===0?1.29:.78,j%12===0?.92:.48);
          }
      }
      for(let j=0;j<35;j++){
        const [u,v,z,phase]=specks[480+j];
        const [dx,dy]=project(a,full*u+t*(.86+z),1);
        dots(dx,dy,v*1.27+.62,.25+phase*.56,'#f2f3f6');
      }
      ctx.globalAlpha=1;
    }
    function paint(){
      if(!w||!h)return;
      mapSky();
      const live=machine?.start([p.kind,...rocks]);
      stage.classList.toggle('real',!!live);
      if(live){
        machine.nebula(clock,mx,my,.84,layout.mist);
        machine.orb(p.kind,x,y,r,clock*.77,mx,my,0,1,heading);
      }
      for(const [j,face] of faces.entries()){
        const chosen=face.id===at;
        const angle=face.track[2]+(face.drift||0);
        const [u,v,depth]=project(face.track,angle);
        const radius=Math.max(8,unit*(.057+j*.007)*(1+.17*depth))*(chosen?1.135:1);
        const el=face.el;
        if(chosen){
          halo(u,v,radius*5,.47);
          arc(face.track,1,.76,1.14,angle-.23,angle+.23);
        }
        if(live)machine.orb(rocks[j],u,v,radius,clock,mx,my,chosen?.35:0,1,j*1.97+.51);
        el.style.setProperty('--moon',radius*2+'px');
        el.style.transform='translate3d('+u.toFixed(2)+'px,'+v.toFixed(2)+'px,0) translate(-50%,-50%)';
      }
      ctx.globalAlpha=1;
    }
    function fit(){
      if(!machine)return;
      const max=[2550000,1170000,560000][machine.level];
      machine.size(w,h,Math.min(Math.max(1.26,devicePixelRatio),2,Math.sqrt(max/(w*h))));
    }
    function resize(){
      w=stage.clientWidth;h=stage.clientHeight;
      if(!w||!h)return;
      const dpr=Math.min(2,devicePixelRatio||1);
      paths.width=Math.round(w*dpr);paths.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      unit=Math.min(w*.356,h*.364);x=.5*w;y=h*.475;
      r=unit*([.588,.537,.525,.552,.557,.487,.47][p.kind]);
      for(const el of [turner,$('mainDisc')]){
        el.style.width=el.style.height=r*2+'px';
        el.style.left=x+'px';el.style.top=y+'px';
      }
      fit();arrangeNames();paint();
    }
    function loop(stamp){
      if(!playing)return;
      if(!previous||stamp-previous>=1000/48-.75){
        const ms=previous?stamp-previous:0;
        if(ms&&machine?.budget(ms))fit();
        if(!drag)clock+=Math.min(.105,ms/1000);
        mx+=(aimX-mx)*.065;my+=(aimY-my)*.065;
        if(!busy&&!drag&&!stage.querySelector('.satellite:focus-visible')){
          faces.forEach((face,j)=>{face.drift=(face.drift||0)*.955+.045*.099*Math.sin(.174*clock+2*j)});
        }
        previous=stamp;paint();
      }
      frame=requestAnimationFrame(loop);
    }
    turner.onpointerdown=ev=>{
      if(drag||ev.button!==0)return;
      moved=false;drag={x:ev.clientX,id:ev.pointerId,start:heading};
      turner.setPointerCapture(ev.pointerId);
    };
    stage.onpointermove=ev=>{
      if(drag&&ev.pointerId===drag.id){
        const shift=ev.clientX-drag.x;
        if(Math.abs(shift)>4||moved){
          moved=true;heading=drag.start+shift/r*1.77;
          if(!playing)paint();
        }
      }else if(ev.pointerType!=='touch'){
        const rect=stage.getBoundingClientRect();
        aimX=clamp((ev.clientX-rect.left-x)/w*2,-1,1);
        aimY=clamp((y-ev.clientY+rect.top)/h*2,-1,1);
      }
    };
    stage.onpointerleave=()=>{aimX=aimY=0};
    turner.onlostpointercapture=()=>{if(drag){drag=null;if(moved)keep()}};
    turner.onclick=ev=>{if(!moved||ev.detail===0)step(1);moved=false};
    panel.addEventListener('keydown',ev=>{
      if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.key!=='ArrowLeft'&&ev.key!=='ArrowRight')return;
      ev.preventDefault();const direction=ev.key==='ArrowLeft'?-1:1;
      if(ev.target===turner){heading+=direction*.38;paint();keep()}
      else{step(direction);if(ev.target.classList.contains('satellite'))faces.find(f=>f.id===at)?.el.focus({preventScroll:true})}
    },{signal});
    if(Number.isFinite(ui.offset))observations.scrollTop=ui.offset;
    if(machine)machine.change=resize;
    const observer=new ResizeObserver(resize);
    observer.observe(stage);resize();
    document.fonts.ready.then(()=>{if(!signal.aborted)arrangeNames()});
    Observatory.playback(enabled=>{
      cancelAnimationFrame(frame);previous=0;playing=enabled;
      if(playing)frame=requestAnimationFrame(loop);
    },signal);
    // Start at the actual screen-space location of the clicked world.
    // The two scenes share a material and use the same orthographic projection.
    function approach(rect){
      if(!chart.playing||matchMedia('(prefers-reduced-motion: reduce)').matches||!stage.animate||!r)return;
      stage.style.animation='none';
      const area=stage.getBoundingClientRect();
      const dx=rect.left+rect.width/2-(area.left+x),dy=rect.top+rect.height/2-(area.top+y);
      const scale=clamp(rect.width/(2*r),.16,1.1);
      stage.style.transformOrigin=x+'px '+y+'px';
      stage.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',opacity:.6},
        {transform:'none',opacity:1}],{duration:865,easing:'cubic-bezier(.19,.69,.19,1)'});
      for(const el of [$('moons'),paths,stage.querySelector('.orbitGuide')]){
        el.animate([{opacity:0},{opacity:0,offset:.36},{opacity:1}],{duration:790,easing:'ease-out'});
      }
    }
    return {approach,destroy(){
      playing=false;cancelAnimationFrame(frame);controllers.abort();observer.disconnect();
      if(machine)machine.change=null;
      globe.remove();clearGrain();
    }};
  }
  return {template,mount};
})();
