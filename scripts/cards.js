'use strict';
const CardRoom=(()=>{
  const {button}=Observatory;
  const wrap=(index,n)=>((index%n)+n)%n;
  const code=i=>String(i+1).padStart(2,'0');
  function template(){
    return '<div id="plates">'+
      '<canvas id="exposure" aria-hidden="true"></canvas>'+
      '<section id="printStage" aria-label="知识卡牌取景框" aria-roledescription="轮播">'+
        '<div id="spinField"></div>'+
        '<div id="sight" aria-hidden="true">'+
          '<i></i><i></i><i></i><i></i><span class="hair"></span><span class="hair"></span>'+
          '<span id="frameNumber"></span><span class="reticle"></span>'+
        '</div>'+
      '</section>'+
      '<div class="catalogControls">'+
        '<div class="advance">'+button('priorCard','back','上一张卡牌')+
          '<button id="reverse">'+icon('flip',18)+'<span>翻面自测</span></button>'+
          '<button id="readCard" data-open="">阅读课程'+icon('arrow',18)+'</button>'+
          '<span id="cardMark"></span>'+button('laterCard','next','下一张卡牌')+'</div>'+
        '<div class="shuttle"><span id="atPrint"></span><input type="range" id="filmstrip" min="1" step="1" aria-label="定位卡牌"><span id="ofPrint"></span></div>'+
        '<p id="plateHint">左右滑动或滚动切换　·　点击卡面翻转</p>'+
        '<div class="accessible" id="currentPlate" role="status" aria-live="polite"></div>'+
      '</div></div>';
  }
  function front(l){
    const p=worlds[l.world];
    return '<button type="button" class="plateFront" aria-label="'+esc(l.card.title)+'，点击翻面自测">'+
      '<span class="plateHead"><span>'+icon('galaxy',18)+esc(p.name)+'</span><span>'+l.minutes+' 分钟</span></span>'+
      '<span class="specimen" aria-hidden="true"><i></i><i></i><canvas class="imprint"></canvas></span>'+
      '<span class="plateCopy"><b>'+esc(l.card.title)+'</b><span>'+esc(l.card.insight)+'</span></span>'+
      '<span class="plateBase"><span>'+esc(p.domains[l.domain].name)+'</span><i></i>'+icon('flip',16)+'</span></button>';
  }
  function reverse(l){
    return '<section class="plateBack" inert aria-label="卡背自测"><div class="plateHead"><span>'+icon('focus',17)+'随卡自测</span><span>Nº '+code(l.order)+'</span></div>'+
      '<div class="testPaper"><b>'+esc(l.quiz)+'</b>'+
        '<div class="responses">'+l.options.map((o,k)=>'<button data-pick="'+k+'"><i>'+String.fromCharCode(65+k)+'</i>'+esc(o)+'</button>').join('')+'</div>'+
        '<div class="key" hidden role="status"></div>'+
        '<details class="proof"><summary>查看来源 · '+l.refs.length+'</summary>'+l.refs.map(cite).join('')+'</details>'+
      '</div><button class="toFront">'+icon('flip',16)+'返回卡面</button></section>';
  }
  function mount(id,ui){
    const abort=new AbortController(),{signal}=abort;
    const deck=$('plates'),stage=$('printStage'),field=$('spinField'),readout=$('currentPlate'),range=$('filmstrip');
    const guide=$('exposure'),ctx=guide.getContext('2d');
    const clearGrain=Observatory.emulsion(deck);
    const studio=Specimens.studio(),holders=new Map(),answers=new Map();
    const scopes=new Map([['all',lessons]]);
    for(const [i,p] of worlds.entries()){
      scopes.set('w'+i,p.lessons);
      p.domains.forEach((d,j)=>scopes.set('d'+i+'.'+j,d.lessons));
    }
    let scope=scopes.has(ui.scope)?ui.scope:'all';
    if(id&&!scopes.get(scope).some(l=>l.id===id))scope='all';
    let group=scopes.get(scope),count=group.length;
    let pos=Math.max(0,group.findIndex(l=>l.id===id)),goal=pos,speed=0;
    let reversed=!!ui.reversed,motion=false,destroyed=false,current=-1;
    if(Number.isInteger(ui.answer)&&group[pos].options[ui.answer])answers.set(group[pos].id,ui.answer);
    let cardW,cardH,stageW,stageH,lean=0,dip=0,lookX=0,lookY=0;
    let drag=null,suppress=false,frame=0,last=0,lastModel=0,time=0,settled=false,live=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const lesson=()=>group[wrap(goal,count)];
    $('panelTools').innerHTML='<label class="scope">'+icon('layers',16)+'<select id="cardScope" aria-label="选择知识卡牌范围"></select>'+icon('down',14)+'</label>'+button('scenePlay','pause','暂停动画');
    const picker=$('cardScope');
    function scopesMenu(){
      const options=['<option value="all">全部星球</option>'];
      for(const [i,p] of worlds.entries()){
        options.push('<optgroup label="'+two(i+1)+' · '+esc(p.name)+'"><option value="w'+i+'">'+esc(p.name)+' · 全部</option>'+
          p.domains.map((d,j)=>'<option value="d'+i+'.'+j+'">'+esc(d.name)+'</option>').join('')+'</optgroup>');
      }
      picker.innerHTML=options.join('');picker.value=scope;
    }
    scopesMenu();
    function keep(){
      const l=lesson();
      saveView({scope,reversed,answer:answers.get(l.id)},'cards/'+l.id);
    }
    function saved(){
      const box=$('cardMark'),focused=box.contains(document.activeElement);
      box.innerHTML=savedIcon(lesson().id);
      if(focused)box.firstElementChild.focus({preventScroll:true});
    }
    function label(){
      const l=lesson(),at=wrap(goal,count);
      deck.style.setProperty('--glow',Specimens.plan(l).paper);
      $('readCard').dataset.open='lesson/'+l.id;
      $('priorCard').disabled=$('laterCard').disabled=range.disabled=count===1;
      range.max=count;range.value=at+1;
      const value=code(at)+' / '+two(count);
      range.setAttribute('aria-valuetext',value+'，'+l.card.title);
      range.style.setProperty('--fraction',(count===1?1:at/(count-1))*100+'%');
      $('frameNumber').textContent='Nº '+code(l.order);
      $('atPrint').textContent=code(at);$('ofPrint').textContent=two(count);
      $('reverse').querySelector('span').textContent=reversed?'返回卡面':'翻面自测';
      $('reverse').setAttribute('aria-pressed',String(reversed));
      readout.textContent='第 '+(at+1)+' 张，共 '+count+' 张，'+l.card.title+'。'+(reversed?'自测，'+l.quiz:l.card.insight);
      $('plateHint').textContent=reversed?'选出答案后查看讲解　·　左右切换卡牌':
        count===1?'点击卡面翻转':'左右滑动或滚动切换　·　点击卡面翻转';
      document.title=l.card.title+' · 知识卡牌 · 星知 AI';
      saved();keep();
    }
    function answer(item,k){
      const {l,el}=item,good=k===l.correct;
      answers.set(l.id,k);
      el.querySelectorAll('[data-pick]').forEach((opt,i)=>{
        opt.className=i===l.correct?'correct':i===k?'missed':'';
        opt.setAttribute('aria-pressed',String(k===i));
      });
      const key=el.querySelector('.key');
      key.hidden=false;
      key.textContent=(good?'答对了。':'正确选项是 '+String.fromCharCode(65+l.correct)+'。')+l.why;
    }
    function card(k){
      const l=group[wrap(k,count)],spec=Specimens.plan(l);
      const el=document.createElement('article');
      el.className='plate';el.dataset.lesson=l.id;
      el.style.cssText='--paper:'+spec.paper+';--metal:'+spec.metal+';--ground:'+spec.ground;
      el.innerHTML='<div class="leaves">'+front(l)+reverse(l)+'</div>';
      el.setAttribute('aria-label',l.card.title);
      const target=el.querySelector('.imprint');
      const item={k,l,el,spec,target,front:el.querySelector('.plateFront'),back:el.querySelector('.plateBack'),printed:false};
      field.append(el);holders.set(k,item);
      if(answers.has(l.id))answer(item,answers.get(l.id));
      el.addEventListener('click',ev=>{
        if(ev.defaultPrevented)return;
        if(k!==goal){go(k);return}
        const pick=ev.target.closest('[data-pick]');
        if(pick){
          answer(item,+pick.dataset.pick);keep();
          const key=el.querySelector('.key');
          const box=el.querySelector('.testPaper');
          if(key.offsetTop+key.offsetHeight>box.clientHeight+box.scrollTop)box.scrollTop=key.offsetTop-box.clientHeight*.45;
        }else if(ev.target.closest('.plateFront,.toFront'))flip();
      });
      return item;
    }
    function print(item,live=false){
      const size=Math.ceil(Math.min(824,Math.max(320,cardW*Math.max(1.4,devicePixelRatio)*1.07)));
      const {target,spec}=item;
      if(target.width!==size){target.width=target.height=size;delete target.dataset.etched}
      if(live)studio.moving(target,spec,time,lean,dip);
      else studio.print(target,spec);
      item.printed=true;
    }
    function stopLive(){
      if(live)studio.freeze();
      live=false;
    }
    function layout(){
      const mid=Math.round(pos);
      const start=count<=2?0:mid-Math.min(3,Math.floor((count-1)/2));
      const last=count<=2?count-1:Math.min(start+count-1,mid+3);
      if(current!==mid||!holders.size){
        for(const [k,item] of holders)if(k<start||k>last){
          item.el.remove();holders.delete(k);
        }
        for(let k=start;k<=last;k++)if(!holders.has(k))card(k);
        current=mid;
      }
      for(const [k,item] of holders){
        const delta=k-pos,amount=Math.abs(delta),dir=delta<0?-1:1;
        const theta=clamp(delta,-3.7,3.7)*.49,tilt=1-Math.cos(theta);
        const x=cardW*((stageW<640?2.21:2.48)*Math.sin(theta)),y=cardH*tilt*.147,z=-cardW*tilt*4.14;
        const focus=Math.max(0,1-amount);
        const rotate=dir*Math.min(56,32*amount)+focus*lean*4.2;
        const pose='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,'+z.toFixed(2)+'px) rotateY('+rotate.toFixed(2)+'deg) rotateZ('+(dir*Math.min(6.1,amount*2.4)).toFixed(2)+'deg) rotateX('+(-focus*dip*3.7).toFixed(2)+'deg)';
        item.el.style.transform=pose;
        item.el.style.setProperty('--veil',clamp(amount*.372,0,.88).toFixed(3));
        const selected=k===goal,back=selected&&reversed;
        if(item.selected!==selected||item.isBack!==back){
          item.selected=selected;item.isBack=back;
          item.el.classList.toggle('selected',selected);
          item.el.classList.toggle('flipped',back);
          item.front.inert=back;item.front.tabIndex=selected&&!back?0:-1;
          item.back.inert=!back;
          item.el.setAttribute('aria-hidden',String(!selected));
          if(back)item.el.querySelector('.testPaper').scrollTop=0;
        }
      }
    }
    function request(){
      if(!frame&&!destroyed&&!document.hidden)frame=requestAnimationFrame(loop);
    }
    function loop(stamp){
      frame=0;
      const dt=last?clamp((stamp-last)/1000,1/180,.056):1/60;
      last=stamp;
      if(!drag){
        if(reduced.matches){pos=goal;speed=0}
        else{
          // Analytic critically damped spring. With variable frame times the
          // selected print still arrives in the same place without overshoot.
          const rate=15.5,t=pos-goal,h=(speed+rate*t)*dt,decay=Math.exp(-rate*dt);
          pos=goal+(t+h)*decay;speed=(speed-rate*h)*decay;
          if(Math.abs(goal-pos)<.0007&&Math.abs(speed)<.023){pos=goal;speed=0}
        }
      }
      const rest=pos===goal&&!drag;
      if(motion){
        lean+=(lookX-lean)*Math.min(1,dt*7);
        dip+=(lookY-dip)*Math.min(1,dt*7);
      }else lean=dip=0;
      if(!rest||!settled||Math.abs(lean-lookX)+Math.abs(dip-lookY)>.001)layout();
      settled=rest;
      let work=false;
      const unprinted=[...holders.values()].filter(v=>!v.printed).sort((a,b)=>Math.abs(a.k-pos)-Math.abs(b.k-pos));
      if(unprinted.length){
        stopLive();print(unprinted[0]);work=unprinted.length>1;
      }
      if(!work&&rest&&motion&&!reversed&&stamp-lastModel>=(studio.supported?34:100)){
        if(lastModel)time+=Math.min(.1,(stamp-lastModel)/1000);
        lastModel=stamp;
        print(holders.get(goal),true);live=true;
      }
      if(!document.hidden&&(work||!rest&&!drag||motion&&!reversed))request();
      else last=0;
    }
    function go(index,instant=false){
      if(count===1)return;
      stopLive();
      if(count===2)index=wrap(index,2);
      if(index!==goal){
        if(field.contains(document.activeElement)&&!holders.get(index)?.el.contains(document.activeElement))content.focus({preventScroll:true});
        reversed=false;time=0;
      }
      goal=index;
      if(instant||reduced.matches||Math.abs(goal-pos)>3){pos=goal;speed=0}
      if(Math.abs(speed)>18||Math.sign(speed)!==Math.sign(goal-pos))speed=0;
      settled=false;lookX=lookY=0;
      label();layout();request();
    }
    function flip(){
      if(!holders.get(goal))return;
      const focus=field.contains(document.activeElement);
      if(focus)content.focus({preventScroll:true});
      stopLive();reversed=!reversed;lean=dip=lookX=lookY=0;
      pos=goal;speed=0;label();layout();request();
      if(focus)holders.get(goal).el.querySelector(reversed?'[data-pick]':'.plateFront')?.focus({preventScroll:true});
    }
    function replace(){
      stopLive();drag=null;speed=0;reversed=false;time=0;current=-1;
      const old=lesson();
      scope=picker.value;group=scopes.get(scope);count=group.length;
      pos=goal=Math.max(0,group.findIndex(l=>l.id===old.id));
      field.replaceChildren();holders.clear();settled=false;
      label();layout();request();
    }
    picker.onchange=replace;
    $('priorCard').onclick=()=>go(goal-1);$('laterCard').onclick=()=>go(goal+1);
    $('reverse').onclick=flip;
    range.oninput=()=>go(+range.value-1,true);
    stage.onpointerdown=ev=>{
      if(ev.button!==0||drag||ev.target.closest('a,summary,details'))return;
      suppress=false;
      drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,pos,last:0,stamp:ev.timeStamp,velocity:0,axis:null,paper:!!ev.target.closest('.testPaper')};
    };
    stage.onpointermove=ev=>{
      if(!drag){
        if(motion&&!reversed&&ev.pointerType==='mouse'){
          const rect=stage.getBoundingClientRect();
          lookX=clamp((ev.clientX-rect.left-stageW/2)/cardW*1.85,-1,1);
          lookY=clamp((ev.clientY-rect.top-stageH/2)/cardH*1.7,-1,1);
        }
        return;
      }
      if(ev.pointerId!==drag.id)return;
      const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
      if(!drag.axis){
        if(Math.abs(dx)+Math.abs(dy)<7||count<2)return;
        const horizontal=Math.abs(dx)>=Math.abs(dy);
        if(!horizontal&&(drag.paper||content.scrollHeight>content.clientHeight+3)){drag=null;request();return}
        drag.axis=horizontal?'x':'y';
        suppress=true;stage.classList.add('tracing');
        stage.setPointerCapture(ev.pointerId);stopLive();
      }
      const du=drag.axis==='x'?dx:dy;
      const elapsed=Math.max(6,ev.timeStamp-drag.stamp);
      const divisor=Math.max(170,cardW*.95);
      drag.velocity=drag.velocity*.38-.62*1000*(du-drag.last)/(divisor*elapsed);
      drag.last=du;drag.stamp=ev.timeStamp;
      const raw=drag.pos-du/divisor;
      pos=count===2?clamp(raw,-.104,1.104):raw;
      lean=lookX=dip=lookY=0;
      settled=false;layout();request();
    };
    function release(ev){
      // Touch starts with implicit capture on the actual child. Its lost
      // event bubbles when we take ownership of a swipe on the stage.
      if(ev.type==='lostpointercapture'&&ev.target!==stage)return;
      if(!drag||ev.pointerId!==drag.id)return;
      const f=drag;drag=null;stage.classList.remove('tracing');
      if(f.axis){
        speed=ev.type==='pointercancel'||ev.timeStamp-f.stamp>116?0:clamp(f.velocity,-8,8);
        const shift=pos-f.pos;
        let snap=Math.round(pos+speed*.14);
        if(snap===goal&&Math.abs(shift)>.19)snap=goal+Math.sign(shift);
        if(count===2)snap=clamp(snap,0,1);
        go(snap);
      }else request();
    }
    stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=release;
    // Capture taps only after a real drag. Tabbing to the front remains possible.
    stage.addEventListener('click',ev=>{
      if(suppress&&ev.detail){ev.stopPropagation();ev.preventDefault();suppress=false}
    },true);
    stage.onpointerleave=()=>{lookX=lookY=0;if(drag&&!drag.axis){drag=null;request()}};
    let impulse=0,wheelAt=0,stepAt=-1e3,wheelSign=0;
    stage.addEventListener('wheel',ev=>{
      if(ev.ctrlKey||ev.metaKey||ev.target.closest('.testPaper')&&Math.abs(ev.deltaY)>Math.abs(ev.deltaX))return;
      ev.preventDefault();ev.stopPropagation();
      if(count<2)return;
      const value=(Math.abs(ev.deltaX)>Math.abs(ev.deltaY)?ev.deltaX:ev.deltaY)*(ev.deltaMode?26:1);
      const now=ev.timeStamp;
      if(now-wheelAt>180||Math.sign(value)!==wheelSign){impulse=0;stepAt=-1e3}
      wheelAt=now;wheelSign=Math.sign(value);impulse+=value;
      if(Math.abs(impulse)>=46&&now-stepAt>144){go(goal+wheelSign);impulse=0;stepAt=now}
    },{passive:false,signal});
    panel.addEventListener('keydown',ev=>{
      if(ev.metaKey||ev.altKey||ev.ctrlKey||ev.isComposing||ev.target.closest('input,select,textarea'))return;
      const k=ev.key;
      if(k==='ArrowRight'||k==='ArrowLeft')go(goal+(k==='ArrowRight'?1:-1));
      else if(k==='Home'||k==='End')go(k==='Home'?0:count-1,true);
      else if(k==='Escape'&&reversed)flip();
      else if((k==='Enter'||k===' ')&&!ev.target.closest('a,summary,button'))flip();
      else return;
      ev.preventDefault();
    },{signal});
    function background(){
      const w=deck.clientWidth,h=deck.clientHeight,pixel=Math.min(2,devicePixelRatio);
      guide.width=w*pixel;guide.height=h*pixel;ctx.setTransform(pixel,0,0,pixel,0,0);
      const rnd=Observatory.noise(848230);
      for(let j=0;j<Math.min(w*h*.00062,900);j++){
        const x=w*rnd(),y=h*rnd(),weight=rnd()**4;
        ctx.fillStyle='rgba(215,231,252,'+(.057+weight*.325)+')';
        ctx.beginPath();ctx.arc(x,y,.34+weight*.79,0,Math.PI*2);ctx.fill();
      }
      for(const offset of [-1,0,1]){
        ctx.beginPath();ctx.ellipse(w/2,stageH*.51,w*.625,h*.33+offset*12,0,0,Math.PI*2);
        ctx.strokeStyle=offset?'#a5c6df12':'#a5c6df2b';ctx.lineWidth=.76;ctx.stroke();
      }
    }
    function resize(){
      stageW=stage.clientWidth;stageH=stage.clientHeight;
      if(!stageW||!stageH)return;
      const phone=stageW<640,low=stageH<441;
      const surround=low?46:phone?74:89;
      cardH=Math.min(788,Math.max(190,stageH-surround),stageW*(phone?1.044:stageW<950?.66:.403));
      cardW=cardH*(cardH<308?.848:phone?.68:.713);
      deck.classList.toggle('micro',cardH<308);
      deck.style.setProperty('--cw',cardW+'px');deck.style.setProperty('--ch',cardH+'px');
      stage.classList.toggle('panAllowed',content.scrollHeight>content.clientHeight+3);
      stopLive();
      for(const item of holders.values())item.printed=false;
      background();layout();request();
    }
    const observer=new ResizeObserver(resize);observer.observe(stage);
    label();resize();
    Observatory.playback(enabled=>{
      motion=enabled;
      if(!motion){stopLive();lean=dip=lookX=lookY=0;pos=goal;speed=0;layout()}
      request();
    },signal);
    return {saved,destroy(){
      destroyed=true;abort.abort();cancelAnimationFrame(frame);
      observer.disconnect();clearGrain();studio.close();holders.clear();
    }};
  }
  return {template,mount};
})();
