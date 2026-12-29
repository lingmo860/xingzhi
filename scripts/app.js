'use strict';
const panel=$('reader'),content=$('body'),footer=$('foot');
let course,systems,worlds,lessons,references,glossary,skills,milestones,projectFiles,ids;
let chart,journey,total,storageName,pages,artScene=null,viewState={},temporary=false;
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const two=n=>String(n).padStart(2,'0');
const numeral=n=>n<11?'零一二三四五六七八九十'[n]:String(n);
const byWorld=i=>worlds[i].lessons;
const lessonAt=n=>ids.get(n);
const nextLesson=(id,offset=1)=>lessons[lessonAt(id).order+offset];
const emptyState=()=>({done:[],saved:[],last:null});
let state=emptyState(),persistent=true,active='',stack=[],selectedWorld=-1,search='',returnFocus,drawerOpen=false;
function readStudy(){
  if(temporary)return;
  try{
    const s=JSON.parse(localStorage.getItem(storageName)||'{}');
    const ok=n=>ids.has(n);
    for(const key of ['done','saved'])if(Array.isArray(s?.[key]))state[key]=[...new Set(s[key].filter(ok))];
    if(ok(s?.last))state.last=s.last;
  }catch{persistent=false}
}
function saveStudy(){
  if(!temporary){
    try{localStorage.setItem(storageName,JSON.stringify(state));persistent=true}
    catch{persistent=false;toast('浏览器未允许存储，本次记录只在当前页面有效')}
  }
  updateChart();
}
const completed=n=>state.done.includes(n);
const collected=n=>state.saved.includes(n);
const countDone=i=>byWorld(i).filter(l=>completed(l.id)).length;
const percentage=()=>Math.round(100*state.done.length/total);
const suggested=(sys=0)=>{
  const list=lessons.filter(l=>!sys||worlds[l.world].sys===sys);
  const recent=list.find(l=>l.id===state.last);
  if(recent&&!completed(recent.id))return recent;
  return list.find(l=>!completed(l.id))||list[0];
};
function updateChart(){
  $('rank').textContent=percentage()===100?'星图领航员':percentage()>=50?'星系探索者':state.done.length?'星际学员':'新手探索者';
  $('percent').textContent=percentage()+'%';
  $('meter').style.width=percentage()+'%';
  $('nSaved').textContent=state.saved.length||'';
  $('begin').querySelector('span').textContent=state.done.length===total?'复习课程':state.last||state.done.length?'继续学习':'开始学习';
  const list=lessons.filter(l=>!chart.system||worlds[l.world].sys===chart.system);
  $('start').querySelector('span').textContent=list.every(l=>completed(l.id))?'复习课程':list.some(l=>completed(l.id)||l.id===state.last)?'继续学习':'开始学习';
  chart.stars.forEach(({el,p},i)=>{
    const done=countDone(i)===byWorld(i).length;
    el.classList.toggle('done',done);
    el.querySelector('.caption').innerHTML=(done?icon('check',16):'')+esc(p.name);
    el.setAttribute('aria-label','第 '+(i+1)+' 级，'+p.name+'，'+systems[p.sys][0]+'，已学 '+countDone(i)+' 课');
  });
}
function ext(url,label){
  return '<a class="outside" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+icon('link',15)+'</a>';
}
function cite(id){
  const [name,url]=references[id];
  return ext(url,name);
}
function sources(ids,title='来源与延伸阅读'){
  return '<section class="sourceBlock"><h4>'+icon('book',18)+title+'</h4>'+[...new Set(ids)].map(cite).join('')+
    '<small>资料核对日 '+course.reviewed+' · 外部页面在新窗口打开</small></section>';
}
const link=(to,label,css='soft',symbol='next')=>'<button class="'+css+'" data-open="'+to+'">'+label+(symbol?icon(symbol,17):'')+'</button>';
const mini=i=>'<span class="mini" data-world="'+i+'">'+sphere(i)+'</span>';
const launchLabel=n=>completed(n)?'复习课程':n===state.last?'继续学习':'开始学习';
const savedIcon=id=>'<button class="iconBtn saveBtn '+(collected(id)?'highlight':'')+'" data-save="'+id+'" aria-pressed="'+collected(id)+'" aria-label="'+(collected(id)?'取消收藏':'收藏课程')+'" title="'+(collected(id)?'取消收藏':'收藏课程')+'">'+icon('mark',19,collected(id))+'</button>';
const bar=(n,d)=>'<span class="bar"><span style="width:'+n/d*100+'%"></span></span>';
function row(l,showWorld=false){
  return '<div class="itemRow">'+
  '<button class="openItem" data-open="lesson/'+l.id+'">'+
  (showWorld?mini(l.world):'<span class="serial '+(completed(l.id)?'highlight':'')+'">'+(completed(l.id)?icon('check',19):two(l.position+1))+'</span>')+
  '<span><b>'+esc(l.title)+'</b><small>'+(showWorld?esc(worlds[l.world].name)+' · ':'')+l.minutes+' 分钟'+(completed(l.id)?' · 已学完':state.last===l.id?' · 上次学习':'')+'</small></span></button>'+savedIcon(l.id)+'</div>';
}
function kicker(s){return '<div class="kicker">'+s+'</div>'}
function heading(eyebrow,title,desc=''){
  return '<div class="pageTitle">'+kicker(eyebrow)+'<h3>'+title+'</h3>'+(desc?'<p>'+desc+'</p>':'')+'</div>';
}
function flag(s,which='info'){return '<div class="flag">'+icon(which,19)+'<span>'+s+'</span></div>'}
function listSteps(arr){return '<ol class="steps">'+arr.map(s=>'<li>'+s+'</li>').join('')+'</ol>'}
function subhead(s,extra=''){return '<div class="subhead"><h4>'+s+'</h4>'+extra+'</div>'}
function info(title,text){return '<section class="story"><h4>'+title+'</h4><p>'+text+'</p></section>'}
function routePage(){
  const pick=suggested();
  return heading('LEARNING PATH','从第一颗星球开始','按难度排列的'+numeral(worlds.length)+'个阶段。建议依次学习，也可以选一站先体验。')+
  '<button class="resume" data-open="lesson/'+pick.id+'"><span>'+kicker(state.done.length===total?'全程已完成 · 回顾第一课':state.last?'下一步':'推荐起点')+'<b>'+esc(pick.title)+'</b></span>'+icon('arrow',21)+'</button>'+
  systems.slice(1).map(([title,desc],idx)=>'<section class="systemGroup">'+subhead(esc(title),'<small>'+esc(desc)+'</small>')+worlds.map((p,i)=>{
    if(p.sys!==idx+1)return '';
    const n=p.lessons.length;
    return '<button class="pathRow" data-open="planet/'+(i+1)+'">'+mini(i)+'<span><small>LEVEL '+two(i+1)+' &nbsp; / &nbsp; '+countDone(i)+' / '+n+' 课</small><b>'+esc(p.title)+'</b>'+bar(countDone(i),n)+'</span>'+icon('next',17)+'</button>';
  }).join('')+'</section>').join('');
}
function directoryPage(i){
  const p=worlds[i],list=p.lessons,pick=list.find(l=>l.id===state.last&&!completed(l.id))||list.find(l=>!completed(l.id))||list[0];
  footer.innerHTML='<span>'+countDone(i)+' / '+list.length+' 课已完成</span>'+link('lesson/'+pick.id,launchLabel(pick.id),'primary','arrow');
  const next=worlds[i+1];
  return '<section class="planetLead"><div>'+kicker(esc(systems[p.sys][0])+' &nbsp; / &nbsp; LEVEL '+two(i+1))+'<h3>'+esc(p.name)+'</h3><small>'+list.length+' 课　·　约 '+list.reduce((s,l)=>s+l.minutes,0)+' 分钟</small></div>'+mini(i)+'</section>'+
    '<p class="lead">'+esc(p.detail)+'</p>'+
    (i?'<div class="prereq">建议先学 '+link('planet/'+i,esc(worlds[i-1].name),'textBtn','next')+'</div>':'')+
    (list.some(l=>l.exercise?.type==='skills')?link('skills','浏览 '+skills.length+' 个 GitHub 技能','soft','arrow'):'')+
    subhead('课程目录',link('route','全部路线','textBtn','next'))+
    p.domains.map((d,j)=>'<div class="coursePart"><h4>'+two(j+1)+'　'+esc(d.name)+'</h4>'+d.lessons.map(l=>row(l)).join('')+'</div>').join('')+
    '<div class="bridge">'+kicker('知识衔接')+'<p>'+esc(p.bridge)+'</p>'+(next?link('planet/'+(i+2),'下一站 · '+esc(next.name),'textBtn','arrow'):link('progress','查看学习记录','textBtn','arrow'))+'</div>';
}
function lessonFooter(id){
  const done=completed(id),isLast=!nextLesson(id);
  return '<button class="soft" data-open="directory/'+(lessonAt(id).world+1)+'">'+icon('list',17)+'目录</button>'+
    (done?'<button class="textBtn" data-undone="'+id+'" title="撤销完成">'+icon('check',15)+'已学完</button>':'')+
    '<button class="primary" data-finish="'+id+'">'+(done?(isLast?'查看进度':'下一课'):(isLast?'完成学习':'学完并继续'))+icon('arrow',17)+'</button>';
}
function lessonPage(l){
  const i=l.world,p=worlds[i],id=l.id;
  simulated.clear();state.last=id;saveStudy();
  $('panelTools').innerHTML='<button class="iconBtn" title="本课知识卡牌" aria-label="本课知识卡牌" data-course-card="'+id+'">'+icon('cards',19)+'</button>'+savedIcon(id);
  footer.innerHTML=lessonFooter(id);
  const terms=glossary.map((t,index)=>t[3]===id?link('term/'+(index+1),esc(t[0]),'chip',null):'').join('');
  return heading('LEVEL '+two(i+1)+' &nbsp; / &nbsp; '+esc(p.name)+'　·　第 '+(l.position+1)+' / '+p.lessons.length+' 课',esc(l.title))+
    '<div class="metadata">'+icon('time',15)+'约 '+l.minutes+' 分钟<span></span>AI 辅助编写'+(completed(id)?'<em>已学完</em>':'')+'</div>'+
    '<p class="intro">'+esc(l.intro)+'</p>'+
    (terms?'<div class="inlineTerms">'+terms+'</div>':'')+
    subhead('动手做一遍')+listSteps(l.steps.map(esc))+
    '<section class="example">'+subhead('练习材料','<button class="textBtn" data-copy="sample">'+icon('copy',15)+'复制</button>')+
      '<pre id="sample">'+esc(l.example)+'</pre></section>'+renderLab(l)+projectBox(l)+
    '<div class="expect"><h4>'+icon('compass',17)+'对照检查</h4><p>'+esc(l.check)+'</p></div>'+
    '<fieldset class="quiz" data-id="'+id+'"><legend>随堂自测</legend><p>'+esc(l.quiz)+'</p>'+
    l.options.map((s,k)=>'<button type="button" data-response="'+k+'"><span>'+String.fromCharCode(65+k)+'</span>'+esc(s)+'</button>').join('')+
    '<div class="explain" aria-live="polite" hidden></div></fieldset>'+
    relatedLessons(id)+sources(l.refs)+'<div class="navLesson">'+(nextLesson(id,-1)?link('lesson/'+nextLesson(id,-1).id,icon('back',16)+'上一课','textBtn',null):'')+
     (nextLesson(id)?link('lesson/'+nextLesson(id).id,'预览下一课','textBtn','next'):'')+'</div>';
}
function relatedLessons(id){
  const related=lessonAt(id).related;
  if(!related?.length)return '';
  return '<div class="connections">'+subhead('关联课程')+related.map(n=>link('lesson/'+n,esc(worlds[lessonAt(n).world].name)+' · '+esc(lessonAt(n).title),'textBtn')).join('')+'</div>';
}
function grade(response){
  const field=response.closest('.quiz'),l=lessonAt(+field.dataset.id);
  const correct=+response.dataset.response===l.correct;
  field.querySelectorAll('button').forEach(b=>{b.className=b===response?(correct?'correct':'wrong'):'';b.setAttribute('aria-pressed',String(b===response))});
  const result=field.querySelector('.explain');result.hidden=false;
  result.textContent=(correct?'答对了。':'再想一想。')+l.why;
}
function termCard(t,index){
  return '<button class="termCard" data-open="term/'+(index+1)+'"><b>'+esc(t[0])+'<small>'+esc(t[1])+'</small></b><span>'+esc(t[2])+'</span>'+icon('next',16)+'</button>';
}
function termPage(n){
  const [cn,en,def,id,ref]=glossary[n];
  return heading(esc(en),esc(cn))+'<p class="intro">'+esc(def)+'</p>'+subhead('放到具体任务里理解')+row(lessonAt(id),true)+sources([ref])+link('terms-list','继续查术语','soft','book');
}
function skillCard(s,i){
  return '<button class="skillCard" data-open="skill/'+(i+1)+'"><span class="kicker">'+esc(s.tag)+'</span><b>'+esc(s.name)+'</b><span>'+esc(s.summary)+'</span>'+icon('next',16)+'</button>';
}
function skillPage(i){
  const s=skills[i];
  return heading('GITHUB &nbsp; / &nbsp; '+esc(s.tag),esc(s.name),esc(s.summary))+
    '<div class="externalCard">'+cite(s.source)+cite(s.license)+'</div>'+
    info('先做一次小测试',esc(s.trial))+info('需要检查的权限',esc(s.permissions))+info('授权提示',esc(s.rights))+
    flag('链接指向项目当前分支，内容可能变化。使用前核对提交版本、脚本和依赖。本站只做介绍，不托管或运行第三方技能。','shield')+
    subhead('配套实操')+row(lessonAt(s.lesson),true)+sources([s.repo,...(s.relatedSources||[])]);
}
function timelineCard([year,title,desc,source,id]){
  return '<article class="epoch"><span class="date">'+esc(year)+'</span><h4>'+esc(title)+'</h4><p>'+esc(desc)+'</p>'+cite(source)+link('lesson/'+id,'相关课 · '+esc(lessonAt(id).title),'textBtn','next')+'</article>';
}
function years(){return esc(milestones[0][0])+' — '+esc(milestones.at(-1)[0])}
function timelinePage(){
  return heading(years(),'AI 发展时间线','沿着 '+milestones.length+' 个事件追溯技术的发展。每个事件附有原始资料与关联课程。')+
    '<div class="epochs">'+milestones.map(timelineCard).join('')+'</div>';
}
function libraryPage(tab){
  const tabs=[['library','课程',total],['terms-list','术语',glossary.length],['skills','Skills',skills.length]].filter(t=>t[2]);
  return '<div class="tabs">'+tabs.map(([key,label,n])=>'<button data-open="'+key+'" aria-pressed="'+(tab===key)+'">'+label+' <span>'+n+'</span></button>').join('')+'</div>'+
    '<button class="libSearch" data-open="search">'+icon('search')+'搜索知识点、课程或技能</button>'+
    (tab==='library'?'<button class="historyLink" data-open="cards">'+icon('cards',18)+'知识卡牌<span>'+total+' 张</span>'+icon('next',16)+'</button>'+
    (milestones.length?'<button class="historyLink" data-open="timeline">'+icon('time',17)+'AI 发展时间线<span>'+years()+'</span>'+icon('next',16)+'</button>':'')+
    '<div class="chips">'+[-1,...worlds.keys()].map(i=>'<button class="chip" data-topic="'+i+'" aria-pressed="'+(selectedWorld===i)+'">'+(i<0?'全部':esc(worlds[i].name))+'</button>').join('')+'</div>'+
    '<div id="catalogue">'+catalogue()+'</div>':tab==='terms-list'?glossary.map(termCard).join(''):flag('精选 '+new Set(skills.map(s=>s.repo)).size+' 个 GitHub 项目的 '+skills.length+' 项技能。查看原始文件和权限说明，再决定是否试用。')+skills.map(skillCard).join(''));
}
function catalogue(){
  return lessons.filter(l=>selectedWorld===-1||l.world===selectedWorld).map(l=>row(l,true)).join('');
}
function resultList(){
  if(!search.trim()){
    return subhead('常用搜索')+'<div class="chips">'+(course.searches||worlds.slice(0,7).map(w=>w.name)).map(t=>'<button data-query="'+esc(t)+'" class="chip">'+esc(t)+'</button>').join('')+'</div>'+
      subhead('建议学习')+[suggested(),...worlds.slice(1,4).map(w=>w.lessons[0])].filter((l,i,a)=>a.indexOf(l)===i).map(l=>row(l,true)).join('');
  }
  const words=search.toLowerCase().trim().split(/\s+/);
  const match=s=>words.every(w=>s.toLowerCase().includes(w));
  const terms=glossary.map((t,i)=>match(t.slice(0,3).join(' '))?termCard(t,i):'').filter(Boolean);
  const sk=skills.map((s,i)=>match('github skills '+Object.values(s).join(' '))?skillCard(s,i):'').filter(Boolean);
  const items=lessons.filter(l=>match([l.title,worlds[l.world].name,worlds[l.world].domains[l.domain].name,l.card.title,l.card.insight,l.intro,l.steps.join(' '),l.example,l.check].join(' '))).sort((a,b)=>+match(b.title)- +match(a.title));
  const historyCards=milestones.filter(([year,title,desc])=>match('AI 发展 时间线 历史 '+year+' '+title+desc));
  const num=items.length+terms.length+sk.length+historyCards.length;
  if(!num)return empty('search','没有匹配结果','试试更短的词，例如「安装」或「模型」。','library','浏览知识库');
  return '<p class="resultCount">共 '+num+' 条结果</p>'+(terms.length?subhead('术语 · '+terms.length)+terms.join(''):'')+
    (items.length?subhead('课程 · '+items.length)+items.map(l=>row(l,true)).join(''):'')+(sk.length?subhead('Skills · '+sk.length)+sk.join(''):'')+
    (historyCards.length?subhead('历史节点 · '+historyCards.length,link('timeline','完整时间线','textBtn'))+'<div class="epochs">'+historyCards.map(timelineCard).join('')+'</div>':'');
}
function searchPage(){
  return '<div class="query">'+icon('search')+'<input id="query" type="search" autocomplete="off" aria-label="搜索知识库" maxlength="80" value="'+esc(search)+'" placeholder="输入课程、术语或工具名称"></div><div id="results">'+resultList()+'</div>';
}
function empty(symbol,title,desc,to,btn){
  return '<div class="empty">'+icon(symbol,35)+'<h3>'+title+'</h3><p>'+desc+'</p>'+link(to,btn,'soft')+'</div>';
}
function savedPage(){
  return state.saved.length?heading('BOOKMARKS','收藏的课程','已在此浏览器收藏 '+state.saved.length+' 课。')+state.saved.map(id=>row(lessonAt(id),true)).join(''):empty('mark','还没有收藏课程','在课程标题旁点击书签，就能把它留在这里。','library','去知识库看看');
}
function progressPage(){
  return heading('MY JOURNEY','我的学习')+
    '<div class="progressCard"><strong>'+percentage()+'%</strong><span>已完成 '+state.done.length+' / '+total+' 课</span>'+bar(state.done.length,total)+'</div>'+
    (state.last?subhead('上次学习')+row(lessonAt(state.last),true):'')+
    subhead('各阶段进度')+worlds.map((p,i)=>'<button class="stat" data-open="planet/'+(i+1)+'">'+mini(i)+'<b>'+esc(p.name)+'</b>'+bar(countDone(i),p.lessons.length)+'<span>'+countDone(i)+' / '+p.lessons.length+'</span></button>').join('')+
    flag(temporary?'正在临时预览课程包，学习记录仅在此页面保留。':persistent?'记录保存在此浏览器中。清理站点数据、换浏览器或切换域名可能导致记录不可见。':'浏览器禁用了本地存储，刷新页面后记录可能丢失。')+
    '<div class="dataButtons"><button class="soft" data-export>'+icon('save',16)+'导出学习记录</button><button class="textBtn" data-reset>清除本机记录</button></div><div id="confirm" hidden></div>';
}
function aboutPage(){
  return '<div class="cover">'+kicker('ABOUT &nbsp; / &nbsp; 星知 AI')+'<h3>从好奇开始</h3></div>'+
    '<p class="intro">'+esc(course.introduction)+'</p>'+
    info(numeral(worlds.length)+'个阶段，一条线索',numeral(systems.length-1)+'个星系，共有 '+total+' 课。小星球适合入门，大星球对应进阶内容。')+
    info('怎样逛星图','在首页点击小卫星直接进入第一级。上滑、向下滚动、点大行星或按 Page Down 拉远镜头。在星图点击行星进入它的空间，点卫星切换领域。打开知识卡牌，用手指拖动或按左右键换卡，点正中卡面翻阅。')+
    info('怎样读课程','每课提供练习、自测和对应参考资料。自测可以重试，进度由你点击「学完并继续」后更新。只看文字版时，可从学习路线或知识库开始。')+
    info('资料从哪里来','课程整理自论文、官方帮助中心和项目仓库。每个领域和卡牌可回查对应资料，教学示例为虚构。链接和软件界面可能随时间变化。')+
    link('route','查看学习路线','primary','arrow')+
    info('本地试读','选择一份符合星知格式的 JSON，在当前页面试读。文件留在本机，试读不会改动正式学习记录。')+
    '<button class="soft" data-choose>'+icon('file',17)+'选择课程包</button>';
}
function ideaPage(){
  return heading('DESIGN','为什么是一张星图？','读者可以先看见全貌，再选择眼前能完成的一件事。')+
    info('让难度看得见','行星大小表示阶段难度。每颗星球都有自己的卫星，分别承载这个阶段的细分领域。')+
    info('从一颗行星到整张星图','上滑时镜头从一颗行星拉远。进入它的空间，转动这颗行星，切换轨道上的卫星，就能找到下一节课。')+
    info('让知识彼此连接','一张卡片对应一节课。先翻看要点和随堂问题，想动手时打开完整课程，还可以沿着关联课程回到相关的概念。')+
    info('允许走慢一点','阅读区沿用暮色中的蓝调，选中的内容用浅蓝标出。暂停、键盘导航和文字目录提供不同的探索方式。系统偏好减少动态效果时，星图默认静止。')+
    info('让出处可核对','课程把操作建议与来源链接放在一起，读者能回到原文。教学练习、示例输出和站内模拟均为示意，不代表第三方产品每次运行的结果。')+
    link('planet/1','从最小的星球出发','primary','arrow');
}
const mailOK=/^[^\s@<>?]+@[^\s@<>?]+\.[^\s@<>?]+$/.test(SITE.email);
function termsPage(){
  const official=location.origin===SITE.origin;
  const services=['cloudflare','cookies','nel','pages','github','mail'];
  const refs=Object.entries(SITE.policyReferences);
  const sourceLinks=group=>refs.filter(([key])=>services.includes(key)===group).map(([, [title,url]])=>ext(url,title)).join('');
  const hosting=official?SITE.hostNotice:location.protocol==='file:'?
    '你打开的是离线文件。阅读内嵌内容无需连接官网。下文的托管和网络说明适用于访问星知 AI 官网时。':
    '此地址并非星知 AI 官网。以下托管和网络说明仅适用于 xingzhi.mushiapp.cn，其他部署的访问记录由相应服务方处理。';
  const operator='运营与联系　'+esc(SITE.owner)+(mailOK?' · <a href="mailto:'+esc(SITE.email)+'">'+esc(SITE.email)+'</a>':'');
  const block=(id,num,title,body)=>'<section class="policyPart" aria-labelledby="'+id+'"><h4 id="'+id+'" tabindex="-1"><span>'+num+'</span>'+title+'</h4>'+body+'</section>';
  const item=(title,text)=>'<li><h5>'+title+'</h5><p>'+text+'</p></li>';
  const list=(...entries)=>'<ul class="policyList">'+entries.join('')+'</ul>';
  const jump=(id,label)=>'<button data-policy-jump="'+id+'" aria-controls="'+id+'">'+label+'</button>';
  const topic=(n,label)=>'<button class="soft" data-inquiry="'+n+'">'+label+icon('next',16)+'</button>';
  return '<article class="policy">'+
    heading('TERMS & PRIVACY','网站协议与隐私政策','协议更新日 '+esc(SITE.termsUpdated)+' · 当日生效')+
    '<p class="policyHost">'+esc(hosting)+'</p><p class="policyOwner">'+operator+'</p>'+
    '<nav class="policyNav" aria-label="协议章节">'+jump('policyData','隐私政策')+jump('policyRights','行使权利')+jump('policyUse','使用协议')+'</nav>'+
    '<p class="policyNote">本次更新说明了官网访问记录、离线缓存和来信处理方式。无需注册即可免费学习。站点不会把你的学习进度、搜索词或答案上传到服务器。</p>'+
    block('policyData','01','隐私政策 · 信息处理清单',
      list(
        item('学习进度与收藏','为方便下次继续学习，本浏览器按课程包在本机保存已完成、已收藏及最近阅读的课号，直到你清除或浏览器移除。禁用本地存储仍可阅读，进度可能在刷新后丢失。试读自选课程包时，进度只在当前页面有效。'),
        item('搜索、练习与浏览历史','选入的课程文件、搜索词、练习和答题在本页处理。浏览器历史可能保留课程位置、所选领域、卡牌正反面和自测选项，用于前进和后退。可在浏览器中另行清除历史。请勿在网址参数、练习或试读文件中放入私密资料。'),
        item('离线阅读与清除','支持离线功能的浏览器首次联网访问官网时会自动缓存页面、代码、字体、图片和课程，无需先安装。缓存可保留到版本替换、浏览器回收或你清除站点数据。清除站点数据会一并丢失本机进度，建议先导出。下载的文件和剪贴板内容需自行管理。')
      )+
      '<div class="dataButtons">'+link('progress','导出或清除学习记录')+'</div>'+
      list(
        item('Cloudflare · 访问与防护','访问官网时，请求先经过 Cloudflare, Inc.。为传送文件、加速和拦截异常流量，它会处理 IP 地址、访问时间、请求路径和参数、浏览器及网络信息。支持网络错误报告的浏览器还可能向它发送连接故障信息，用于排查网络问题。'),
        item('GitHub Pages · 网站托管','需要从源站获取文件时，Cloudflare 将请求转发给 GitHub。GitHub, Inc. 或 GitHub B.V.为交付页面和维护安全处理请求信息。GitHub Pages 会为安全目的记录访问 IP 地址。'),
        item('安全验证与统计','星知不设置广告 Cookie，不出售学习记录，不做个性化广告推荐。Cloudflare 在安全验证或限流时可能设置必要的 Cookie，期限随类型而异。可在浏览器中查看、限制或删除，禁用后可能需要重新验证。站点的安全策略限制外部统计脚本运行，服务商仍可能生成访问统计。'),
        item('处理地点与保存期限','上述网络请求可能在美国等中国境外地区处理。两家服务商根据服务和安全需要、争议处理及法定要求确定保存期限，具体期限因记录类型而异。可通过下方服务商声明中的联系渠道了解详情或行使权利。涉及本站的请求也可直接联系本站。'),
        item('联系草稿与邮件','草稿在本页编辑，站内切换到其他页面时清空。复制或下载由你操作。打开邮件应用会将内容交给所选客户端，客户端可能保存或同步草稿。确认发送后，你的邮件服务商和网易 163 邮箱会处理收发地址、时间、正文及附件以投递和存储邮件。'),
        item('收到来信后','本站仅使用必要信息核实、处理并回复你提出的合作、纠错、投诉或权利请求。事情办结且无需继续跟进时，删除来信或将其匿名化。如因法定要求或争议处理确需保留，只保留必要部分，到期或争议解决后清理。邮件服务商的留存另受其政策约束。')
      )+
      '<details class="policyRefs" open><summary>服务商政策与联系方式</summary>'+
      sourceLinks(true)+'</details>')+
    block('policyRights','02','你的选择与权利',
      list(
        item('管理本机记录','你可在「学习进度」查看、导出或清除当前课程包的学习记录。此操作不清除浏览历史、离线资源或已发送的邮件。本站没有账号，无需注销。'),
        item('权利请求与投诉','通过下方按钮填写草稿，或直接发邮件说明涉及的功能、大致时间与诉求。可申请解释、查阅、复制、更正、补充、删除、限制或拒绝处理，在符合法定条件时请求转移信息，也可投诉、举报。本站只核验处理所需的最少信息，及时回复结果或说明不能办理的原因。你还可向主管部门投诉或依法寻求司法救济。'),
        item('处理依据与撤回','为提供你请求的服务和履行法定义务，在适用法律允许的必要范围内处理信息。对依法需要同意或单独同意的事项，应事先取得相应同意。你可随时通过邮件撤回同意，撤回不影响此前依法进行的处理。不发邮件也能正常学习。'),
        item('未成年人','请未成年人在监护人指导下使用。未满 14 周岁请勿自行提交个人信息，确需联系请由监护人代办。如误发儿童信息，监护人可要求核查、删除。请勿提交证件照片、密码、密钥或医疗健康等敏感信息。')
      )+
      '<div class="dataButtons">'+topic(3,'提出隐私请求')+link('contact','合作与反馈')+'</div>')+
    block('policyUse','03','网站使用协议',
      list(
        item('学习与实操','星知提供 AI 学习资料、静态示例和本机模拟，不代你调用模型、执行下载的代码或开通付费服务。教程可能因软件更新而变化。请核对官方信息，在隔离环境审阅并运行示例。请勿利用本站侵权、实施违法行为或损害他人权益。'),
        item('外部网站与费用','点击资料链接会访问第三方网站，对方会收到访问请求，并按其规则处理信息。使用外部软件、模型或服务前，请核对地区、年龄、权限、隐私和收费条件。'),
        item('内容与授权','画面由 AI 辅助生成，星球、轨道、星云和卡牌由本站代码绘制。课程、代码与练习由 AI 辅助编写和整理。资料权利归各权利人，产品名称用于识别来源，不表示赞助或合作。可依法学习、引用和分享本站链接。公开源码或标注出处本身不授予转载、改编或商用许可，请分别核对素材、代码和模型的授权。'),
        item('纠错与侵权通知','请提供具体链接、位置、问题和希望采取的措施。正式侵权通知还需必要的真实身份与联系方式、权利归属和初步侵权证据。请遮盖无关信息，先通过邮箱商定敏感材料的安全提交方式。核查后会依法更正、移除、断开链接或说明处理结果。'),
        item('变更与责任','本页标注更新和生效日期。重要变化会在生效前显著提示，依法需要重新取得同意时另行征求。离线版本可能较旧，请联网查看最新说明。本协议不排除或限制法律规定的用户权利和本站应承担的责任。')
      )+
      '<div class="dataButtons">'+topic(1,'资料纠错')+topic(2,'版权反馈')+'</div>')+
    $('fontNotes').innerHTML+
    '<section class="sourceBlock"><h4>相关规定与授权参考</h4>'+sourceLinks(false)+'</section></article>';
}
function contactPage(){
  return heading('CONTACT','合作与反馈','欢迎推荐优质教程，提出来源更正，或说明希望合作的主题。')+
    (mailOK?'<div class="externalCard"><strong>'+esc(SITE.owner)+'</strong><a href="mailto:'+esc(SITE.email)+'">'+icon('mail',18)+' '+esc(SITE.email)+'</a></div>':flag('预览版尚未开放收件。你可以生成并保存草稿，本站不会代为提交。','mail'))+
    flag('草稿在本页编辑。点「打开邮件应用」后，邮件客户端会收到草稿并可能自动保存。确认发送后，沐拾将通过网易 163 邮箱收信。')+
    '<button class="textBtn" data-open="terms">查看协议与隐私政策</button>'+
    subhead('选择联系主题')+'<div class="chips">'+['内容合作','资料纠错','版权反馈','隐私请求'].map((t,i)=>'<button class="chip" data-contact="'+i+'" aria-pressed="'+(i===0)+'">'+t+'</button>').join('')+'</div>'+
    '<label class="field">联系草稿<textarea id="draft" rows="7" maxlength="1600">'+esc(drafts[0])+'</textarea></label>'+
    '<div class="dataButtons"><button class="soft" data-copy="draft">'+icon('copy',16)+'复制草稿</button><button class="soft" data-download-draft>'+icon('save',16)+'保存文本</button>'+
    (mailOK?'<button class="primary" data-send>打开邮件应用'+icon('link',15)+'</button>':'')+'</div>'+
    info('信息提示','离开前请复制或保存，切换主题可暂留草稿。只提供处理所需的资料，避免附上密钥、证件照片或私密文档。未满 14 周岁请由监护人代为联系。');
}
const draftTemplates=[
  '主题：星知 AI 内容合作\n\n拟合作的主题：\n适合的读者：\n可以提供的资料与授权说明：\n可公开查看的作品链接：',
  '主题：资料纠错\n\n涉及的课程与段落：\n问题描述：\n建议修改及依据链接：',
  '主题：版权反馈\n\n涉及的页面、课程及位置：\n原作品及权利说明：\n初步证据或证明链接：\n正式通知人的姓名或名称及联系方式（请勿附证件照片）：\n希望采取的措施：',
  '主题：隐私请求\n\n涉及的功能及时间：\n请求内容：\n希望的回复方式：'
];
let drafts=[...draftTemplates];
function contactURL(draft){
  const lines=draft.split(/\r?\n/);
  const subject=lines[0].startsWith('主题：')?lines.shift().slice(3):'星知 AI 联系与反馈';
  return 'mailto:'+SITE.email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(lines.join('\r\n').trim());
}
function download(filename,str,mime='text/plain'){
  const url=URL.createObjectURL(new Blob([str],{type:mime+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=filename;
  panel.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function copyNode(node){
  const value=node.value??node.textContent;
  try{await navigator.clipboard.writeText(value)}
  catch{
    const tmp=document.createElement('textarea');tmp.value=value;tmp.className='clipboard';
    panel.appendChild(tmp);tmp.select();let copied=false;
    try{copied=document.execCommand('copy')}catch{}
    tmp.remove();if(!copied){toast('复制受限，请选中文字后手动复制');return}
  }
  toast('已复制');
}
function exportStudy(){
  const text=['星知 AI · 学习记录','完成 '+state.done.length+' / '+total+' 课','上次阅读：'+(lessonAt(state.last)?.title||'尚未开始'),'',
    ...lessons.map(l=>(completed(l.id)?'[已完成]':'[待学习]')+' '+two(l.order+1)+' · '+l.title+(collected(l.id)?' ★ 收藏':''))];
  download('星知AI-学习记录.txt','\ufeff'+text.join('\r\n'));
}
function navDrawer(open){
  drawerOpen=open;$('rail').classList.toggle('show',open);$('veil').hidden=!open;
  $('menu').setAttribute('aria-expanded',String(open));$('sky').inert=open;
  if(open)$('fold').focus();else if(!panel.open&&$('menu').offsetWidth)$('menu').focus();
  chart.sync();
}
function makePages(){
  return {
    timeline:['AI 发展史',timelinePage],route:['学习路线',routePage],
    planet:['星球空间',i=>PlanetRoom.template(i),worlds.length],
    directory:['课程目录',directoryPage,worlds.length],
    cards:['知识卡牌',()=>CardRoom.template()],
    lesson:['课程阅读',i=>lessonPage(lessonAt(i+1)),total],
    library:['知识库',()=>libraryPage('library')],'terms-list':['知识库',()=>libraryPage('terms-list')],
    skills:['知识库',()=>libraryPage('skills')],term:['术语解读',termPage,glossary.length],skill:['技能详情',skillPage,skills.length],
    search:['搜索知识库',searchPage],progress:['我的学习',progressPage],saved:['我的收藏',savedPage],
    about:['网站介绍',aboutPage],idea:['设计理念',ideaPage],terms:['协议与隐私',termsPage],contact:['合作联系',contactPage]
  };
}
function routeOK(to){
  if(!to)return true;
  if(typeof to!=='string')return false;
  const [view,n,...rest]=to.split('/');
  if(!Object.hasOwn(pages,view)||rest.length)return false;
  if(view==='timeline'&&!milestones.length||view==='skills'&&!skills.length||view==='terms-list'&&!glossary.length)return false;
  if(n===undefined)return pages[view].length===2;
  if(!/^[1-9]\d{0,9}$/.test(n))return false;
  if(view==='lesson'||view==='cards')return ids.has(+n);
  return pages[view].length===3&&+n<=pages[view][2];
}
function defaultParent(path){
  const [type,n]=path.split('/');
  if(type==='lesson')return 'directory/'+(lessonAt(+n).world+1);
  if(type==='directory')return 'planet/'+n;
  return ({term:'terms-list',skill:'skills',timeline:'library'})[type]||'';
}
function parentTitle(){
  const page=stack.at(-1)?.page||defaultParent(active);
  return page?pages[page.split('/')[0]][0]:journey.atlas?'知识星图':'首页';
}
function render(to,scroll=0,ui={}){
  artScene?.destroy();
  artScene=null;
  if(active==='contact'&&to!=='contact')drafts=[...draftTemplates];
  active=to;viewState=ui&&typeof ui==='object'?{...ui}:{};
  if(drawerOpen)navDrawer(false);
  $('notice').classList.remove('visible');
  if(!to){
    if(panel.open)panel.close();
    content.innerHTML='';footer.innerHTML='';$('panelTools').innerHTML='';
    panel.className='';
    document.title='星知 AI · 探索 AI 宇宙';
    if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
    returnFocus=null;chart.sync();return;
  }
  const [type,k]=to.split('/'),[name,make]=pages[type],scene=type==='planet'||type==='cards';
  if(!panel.open){returnFocus=document.activeElement;panel.showModal()}
  panel.className=scene?'sceneView '+type+'View':type==='search'?'searchView':'';
  $('panelName').textContent=name;
  $('prev').hidden=!scene&&!stack.length&&!defaultParent(to);
  $('prev').innerHTML=icon('back',19)+(scene?'<span>'+esc(parentTitle())+'</span>':'');
  $('prev').setAttribute('aria-label','返回'+parentTitle());
  $('panelTools').innerHTML='';footer.innerHTML='';
  content.innerHTML=make(+k-1);footer.hidden=!footer.innerHTML;
  document.title=(type==='lesson'?lessonAt(+k).title:type==='planet'?worlds[+k-1].name:name)+' · 星知 AI';
  content.scrollTop=scroll;
  if(scene){
    const room=type==='planet'?PlanetRoom:CardRoom;
    artScene=room.mount(+k,viewState);
    content.scrollTop=scroll;
  }
  (type==='search'?$('query'):content).focus({preventScroll:true});chart.sync();
}
function remember(){
  if(active)history.replaceState({stack,atlas:journey.atlas,scroll:content.scrollTop,ui:viewState},'',location.href);
}
// Changing the selected card/domain replaces the current history entry.
// Opening a course makes a new entry and keeps the previous scene intact.
function saveView(ui,to=active){
  if(!active||!routeOK(to))return;
  viewState={...ui};active=to;
  history.replaceState({stack,atlas:journey.atlas,scroll:content.scrollTop,ui:viewState},'','#'+to);
}
function openPage(to,replace=false,ui={}){
  if(!routeOK(to))return;
  if(!to){
    stack=[];search='';selectedWorld=-1;
    if(location.hash)history.replaceState({stack,atlas:journey.atlas},'',location.href.split('#')[0]);
    render('');return;
  }
  if(!active&&to==='search')search='';
  if(!replace&&active!==to&&active){
    remember();
    stack=[...stack,{page:active,scroll:content.scrollTop,ui:viewState}].slice(-30);
  }
  const url='#'+to;
  const method=replace||active===to?'replaceState':'pushState';
  history[method]({stack,atlas:journey.atlas,ui},'',url);render(to,0,ui);
}
function goBack(){
  const record=stack.pop();
  const to=record?.page||defaultParent(active);
  if(!to){openPage('');return}
  history.replaceState({stack,atlas:journey.atlas,ui:record?.ui},'','#'+to);
  render(to,record?.scroll||0,record?.ui);
}
function loadAddress(){
  const to=location.hash.slice(1);
  journey.restore(history.state?.atlas??!!to);
  stack=Array.isArray(history.state?.stack)?history.state.stack.filter(item=>item?.page&&routeOK(item.page)):[];
  if(!routeOK(to)){openPage('');toast('未找到该课程，已返回星图');return}
  render(to,history.state?.scroll||0,history.state?.ui);
}
function selectTopic(n){
  selectedWorld=n;
  content.querySelectorAll('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.topic===n)));
  $('catalogue').innerHTML=catalogue();
}
function updateSave(btn){
  const id=+btn.dataset.save;
  if(collected(id))state.saved=state.saved.filter(n=>n!==id);
  else state.saved.unshift(id);
  saveStudy();
  if(artScene?.saved)artScene.saved();
  else if(active==='saved')render(active,content.scrollTop);
  else{
    const focused=btn===document.activeElement;
    document.querySelectorAll('[data-save="'+id+'"]').forEach(el=>{el.outerHTML=savedIcon(id)});
    if(focused)panel.querySelector('[data-save="'+id+'"]')?.focus({preventScroll:true});
  }
  toast(collected(id)?'已加入我的收藏':'已取消收藏');
}
function complete(id){
  const newly=!completed(id);
  if(newly)state.done.push(id);
  saveStudy();
  const next=nextLesson(id);
  if(!next||(state.done.length===total&&newly)){openPage('progress',true);toast(state.done.length===total?'已完成全部课程':'课程记录已保存');return}
  openPage('lesson/'+next.id,true);
  if(next.world!==lessonAt(id).world)toast('已完成本课，进入'+worlds[next.world].name);
}
function siteFiling(){
  if(SITE.owner){
    $('disclosure').querySelector('button').textContent=SITE.owner+' · 星图与课程由 AI 辅助创作 · 协议与隐私';
    $('credit').textContent=SITE.owner+'　·　画面由 AI 辅助生成';
  }
  const tags=[];
  if(SITE.icpNumber)tags.push(ext('https://beian.miit.gov.cn/',SITE.icpNumber));
  if(SITE.policeNumber&&/^https:\/\/(?:[a-z0-9.-]+\.)?beian\.gov\.cn\//i.test(SITE.policeUrl))tags.push(ext(SITE.policeUrl,SITE.policeNumber));
  $('dawnFiling').innerHTML=$('filing').innerHTML=tags.join('');
  if(tags.length)document.body.classList.add('hasFiling');
}
function startApp(catalog,preview){
  ({systems,worlds,lessons,references,glossary,skills,milestones,projectFiles,ids}=catalog);
  course=catalog.pack;total=lessons.length;temporary=preview;
  storageName=course.id==='xingzhi'?'xingzhi:study:v1':'xingzhi:study:v1:'+course.id;
  worlds.forEach((p,i)=>{
    p.kind=materialFor(i);p.color=planetColors[p.kind];
    p.size=[57,68,81,94,108,124,344][p.kind];
  });
  $('firstMoon').setAttribute('aria-label','第 1 级，'+worlds[0].name);
  $('firstMoon').querySelector('span').textContent='01　'+worlds[0].name;
  $('introCopy').textContent='跟随'+numeral(worlds.length)+'颗星球，'+course.journey;
  if(temporary){
    const badge=document.createElement('button');
    badge.id='previewBadge';badge.textContent='临时试读 · 更换课程';
    badge.onclick=()=>{history.replaceState(null,'',location.href.split('#')[0]);location.reload()};
    document.body.append(badge);
  }
  chart=makeChart();journey=makeJourney();makeModels();pages=makePages();
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('button');
    if(!b||b.disabled)return;
    const d=b.dataset;
    if('policyJump' in d){
      const target=$(d.policyJump);
      target.focus({preventScroll:true});target.scrollIntoView({block:'start'});return;
    }
    if('inquiry' in d){
      openPage('contact');
      content.querySelector('[data-contact="'+d.inquiry+'"]').click();
      return;
    }
    if('choose' in d){const url=new URL(location.href);url.hash='';url.searchParams.set('choose','');location.assign(url);return}
    if('home' in d){if(drawerOpen)navDrawer(false);journey.show(false);return}
    if('courseCard' in d){
      const target='cards/'+d.courseCard;
      if(stack.at(-1)?.page===target)goBack();
      else openPage(target,false,{scope:'w'+lessonAt(+d.courseCard).world});
      return;
    }
    if('open' in d){
      const isTab=b.parentElement.classList.contains('tabs');
      if(b.id==='readCard'&&stack.at(-1)?.page===d.open){goBack();return}
      const from=b.matches('.planet,#firstMoon')?b.getBoundingClientRect():null;
      if(!d.open){chart.reset();chart.filter(0)}
      openPage(d.open,isTab||d.switch!==undefined,d.scope?{scope:d.scope}:{});
      if(from)artScene?.approach?.(from);
      return;
    }
    if('save' in d)return updateSave(b);
    if('topic' in d)selectTopic(+d.topic);
    if('query' in d){search=d.query;$('query').value=search;$('results').innerHTML=resultList();$('query').focus()}
    if('finish' in d)complete(+d.finish);
    if('undone' in d){state.done=state.done.filter(n=>n!==+d.undone);saveStudy();render(active,content.scrollTop);toast('已撤销完成标记')}
    if('response' in d)grade(b);
    if('copy' in d)copyNode($(d.copy));
    if('export' in d)exportStudy();
    if('reset' in d){
      $('confirm').hidden=false;
      $('confirm').innerHTML='<p>将清除当前课程包的进度、收藏与最近阅读记录。此操作无法撤销，不会删除离线资源和浏览历史。</p><button class="soft" data-cancel>保留记录</button> <button class="danger soft" data-clear>确认清除</button>';
      $('confirm').scrollIntoView({block:'nearest'});
    }
    if('cancel' in d)$('confirm').hidden=true;
    if('clear' in d){
      try{if(!temporary)localStorage.removeItem(storageName)}catch{if(persistent){toast('浏览器阻止了清除操作');return}}
      state=emptyState();updateChart();render(active);toast('记录已清除');
    }
    if('contact' in d){
      const old=content.querySelector('[data-contact][aria-pressed="true"]');
      if(old){drafts[+old.dataset.contact]=$('draft').value;old.setAttribute('aria-pressed','false')}
      b.setAttribute('aria-pressed','true');$('draft').value=drafts[+d.contact];
    }
    if('downloadDraft' in d)download('星知AI-联系草稿.txt','\ufeff'+$('draft').value);
    if('send' in d&&mailOK)location.href=contactURL($('draft').value);
    if('lab' in d)runLab(b);
  });
  content.addEventListener('input',ev=>{
    if(ev.target.id==='query'){search=ev.target.value;$('results').innerHTML=resultList();content.scrollTop=0}
  });
  document.addEventListener('keydown',ev=>{
    if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'){
      ev.preventDefault();if(active==='search')$('query').select();else openPage('search');
    }
    if(ev.key==='Escape'&&!ev.isComposing&&!ev.defaultPrevented){
      if(panel.open){ev.preventDefault();openPage('')}
      else if(drawerOpen)navDrawer(false);
    }
    if(ev.key==='Enter'&&ev.target.id==='query'&&!ev.isComposing)document.querySelector('#results [data-open]')?.click();
  });
  $('start').onclick=()=>openPage('lesson/'+suggested(chart.system).id);
  $('begin').onclick=()=>openPage('lesson/'+suggested().id);
  $('menu').onclick=()=>navDrawer(true);
  $('fold').onclick=$('veil').onclick=()=>navDrawer(false);
  $('close').onclick=()=>openPage('');
  $('prev').onclick=goBack;
  panel.addEventListener('cancel',ev=>{ev.preventDefault();openPage('')});
  panel.addEventListener('click',ev=>{
    if(ev.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)openPage('');
  });
  window.addEventListener('resize',()=>{if(drawerOpen&&!$('menu').offsetWidth)navDrawer(false)});
  window.addEventListener('popstate',loadAddress);
  window.addEventListener('hashchange',()=>{if(location.hash.slice(1)!==active)loadAddress()});
  document.addEventListener('chartchange',updateChart);
  readStudy();updateChart();siteFiling();loadAddress();
}
