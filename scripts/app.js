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
  return heading('TERMS & PRIVACY','网站协议与隐私说明','协议更新日 '+esc(SITE.termsUpdated)+'　·　'+(SITE.owner?'网站署名 '+esc(SITE.owner):'个人项目预览版'))+
    info('使用范围','本站是中文 AI 学习资料索引和教学示例，提供静态内容与本地模拟。不会在线代你调用大模型、运行外部脚本、发送通知或替你开通付费服务。示例代码须自行审阅后在隔离的练习环境运行。')+
    info('内容与署名','画面由 AI 辅助生成。行星、星云、卫星轨道、卡牌雕塑和取景框均由本站代码绘制，静态备用图由同一程序渲染。课程、代码与练习由 AI 辅助编写与整理。资料归原权利人所有，商标与产品名称用于识别来源，未表示赞助或合作关系。引用来源不等于取得转载、改编或商业利用许可。使用第三方代码、模型、数据集与素材前应分别核实授权。')+
    $('fontNotes').innerHTML+
    info('准确性与责任','教程按所列日期的资料编写，界面、价格、可用地区与权限可能变化。请先核对官方条款，未成年人在监护人指导下使用外部服务。不得利用本站实施违法、侵权或危害他人的行为。法律规定不得排除的责任与用户权利不受影响。')+
    info('浏览器中的数据','按课程包编号在本机保存已完成课程编号、收藏编号和最后阅读的课程编号，用于恢复进度。仅在本浏览器、本来源下读取，保留到你主动清除或浏览器移除数据。浏览器禁用存储时仅在页面内暂存。可在「学习进度」导出记录或一键清除。')+
    info('输入与网络','星图和卡牌的当前选项会保留在本页的浏览历史中。试读的课程文件、站内搜索、答题和练习在浏览器中处理。站点代码不发送这些输入，不设账号、分析追踪器或广告 Cookie。请勿填写敏感信息。打开第三方链接后，对方将按其规则处理访问数据。使用邮件客户端发信时，由你决定是否发送。')+
    info('部署与联系',SITE.hostNotice?esc(SITE.hostNotice):'当前为本地预览。公开托管后服务器或 CDN 可能处理 IP 地址和访问日志，具体用途、保存期限、服务商和联系方式需在上线前据实披露。')+
    info('更正、投诉与权利请求','如需反馈错误、申请更正个人信息或提交侵权通知，请列出具体课程、链接和依据，说明你希望采取的措施。只提供必要信息，避免在首封邮件中附带敏感证件。'+(mailOK?'联系邮箱为 '+esc(SITE.email)+'。':'本地版尚未配置公开邮箱。'))+
    '<div class="dataButtons">'+link('progress','管理本机数据')+link('contact','合作与反馈')+'</div>'+
    '<section class="sourceBlock"><h4>相关规定与授权参考</h4>'+Object.values(SITE.policyReferences).map(([title,url])=>ext(url,title)).join('')+'</section>';
}
function contactPage(){
  return heading('CONTACT','合作与反馈','欢迎推荐优质教程，提出来源更正，或说明希望合作的主题。')+
    (mailOK?'<div class="externalCard"><strong>'+esc(SITE.owner)+'</strong><a href="mailto:'+esc(SITE.email)+'">'+icon('mail',18)+' '+esc(SITE.email)+'</a></div>':flag('预览版尚未开放收件。你可以生成并保存草稿，本站不会代为提交。','mail'))+
    subhead('选择联系主题')+'<div class="chips">'+['内容合作','资料纠错','版权反馈','隐私请求'].map((t,i)=>'<button class="chip" data-contact="'+i+'" aria-pressed="'+(i===0)+'">'+t+'</button>').join('')+'</div>'+
    '<label class="field">联系草稿<textarea id="draft" rows="7" maxlength="1600">'+esc(drafts[0])+'</textarea></label>'+
    '<div class="dataButtons"><button class="soft" data-copy="draft">'+icon('copy',16)+'复制草稿</button><button class="soft" data-download-draft>'+icon('save',16)+'保存文本</button>'+
    (mailOK?'<button class="primary" data-send>打开邮件应用'+icon('link',15)+'</button>':'')+'</div>'+
    info('信息提示','草稿只在当前页面中编辑，离开前请复制或保存。更换主题会切换草稿。请使用方便公开交流的资料，避免附带密钥、身份证件、未公开文档等敏感信息。');
}
const draftTemplates=[
  '主题：星知 AI 内容合作\n\n拟合作的主题：\n适合的读者：\n可以提供的资料与授权说明：\n可公开查看的作品链接：',
  '主题：资料纠错\n\n涉及的课程与段落：\n问题描述：\n建议修改及依据链接：',
  '主题：版权反馈\n\n涉及的页面、课程及位置：\n原作品及权利说明：\n公开的证明链接：\n希望采取的措施：',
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
    $('disclosure').querySelector('button').textContent=SITE.owner+'　·　星图与课程由 AI 辅助创作';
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
      $('confirm').innerHTML='<p>将清除本浏览器中的进度、收藏与最近阅读记录。此操作无法撤销。</p><button class="soft" data-cancel>保留记录</button> <button class="danger soft" data-clear>确认清除</button>';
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
