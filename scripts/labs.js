'use strict';
// These exercises run entirely in the browser. They do not make model requests.
function lab(title,body,note='本机练习 · 不联网'){
  return '<section class="lab">'+kicker(note)+'<h4>'+title+'</h4>'+body+'<div id="labResult" role="status" hidden></div></section>';
}
function runButton(label,type,id=''){
  return '<button class="soft" data-lab="'+type+'" data-value="'+id+'">'+label+'</button>';
}
function field(name,label,value='',area=false){
  return '<label class="field">'+label+(area?'<textarea id="'+name+'" rows="4" maxlength="1400">'+esc(value)+'</textarea>':'<input id="'+name+'" maxlength="120" value="'+esc(value)+'">')+'</label>';
}
function renderLab(l){
  const x=l.exercise;
  if(!x)return '';
  const wrap=html=>lab(esc(x.title),html,x.note?esc(x.note):undefined);
  const chips=html=>'<div class="chips">'+html+'</div>';
  const description='<p>'+esc(x.description||'')+'</p>';
  switch(x.type){
    case 'choice':return wrap(chips(x.choices.map((c,i)=>runButton(esc(c.label),'choice',i)).join('')));
    case 'timeline':return wrap(link('timeline','展开 '+milestones.length+' 个历史节点','soft','arrow'));
    case 'probability':return wrap(chips(x.scenarios.map((s,i)=>runButton(esc(s.label),'prediction',i)).join('')));
    case 'prompt':return wrap(['task','audience','data','style'].map((k,i)=>field(k,['想完成什么？','写给谁看？','原始材料','验收条件'][i],x.defaults[i],i===2)).join('')+runButton('生成提示词','prompt'));
    case 'score':return wrap(description+['A','B'].map(v=>'<div class="scoreline">'+v+x.labels.map(k=>'<label><input type="checkbox" name="score'+v+'">'+esc(k)+'</label>').join('')+'</div>').join('')+runButton('比较结果','score'));
    case 'table':return wrap(description+field('records','三列记录',x.sample,true)+runButton('整理为表格','table'));
    case 'aside':return '<details class="alternative"><summary>'+esc(x.title)+'</summary>'+description+cite(x.source)+'</details>';
    case 'sequence':return wrap(description+'<div id="chain" class="flow">尚未添加节点</div>'+chips(x.labels.map((n,k)=>runButton(esc(n),'node',k)).join('')+runButton('退一步','undoNode')));
    case 'flow':return wrap(field('eid','记录编号',x.defaults[0])+field('when','时间',x.defaults[1])+field('where','地点',x.missing?'':x.defaults[2])+
      '<div class="flow"><span>输入</span>'+icon('arrow',16)+'<span>判断字段</span>'+icon('arrow',16)+'<span>输出草稿</span></div>'+chips(runButton('运行一次','flow')+runButton('试试缺地点','missing')+runButton('重置','reset-flow')));
    case 'skill':return wrap(description+runButton('下载 SKILL.md','skill'));
    case 'skills':return wrap(skills.map((s,i)=>s.lesson===l.id?skillCard(s,i):'').join('')||link('skills','查看技能目录','soft','arrow'));
    case 'retrieval':return wrap(field('question',esc(x.description),x.sample)+chips(runButton('查找资料','rag')+runButton('试试未知问题','unknown')));
    case 'json':return wrap(field('jsonData','可编辑的 JSON',l.example,true)+runButton('检查字段','json'));
    default:return '';
  }
}
function projectBox(l){
  if(!l.project)return '';
  const p=course.project;
  return '<section class="lab">'+kicker('项目文件 · 请先审阅')+'<h4>'+esc(p.name)+'</h4><p>'+esc(p.description)+'</p>'+
    Object.entries(projectFiles).map(([file,source],ix)=>'<div class="codeFile"><button class="textBtn" data-lab="file" data-value="'+ix+'">'+icon('save',16)+esc(file)+'</button><details><summary>查看源码</summary><pre>'+esc(source)+'</pre></details></div>').join('')+'</section>';
}
let simulated=new Set();
function runLab(b){
  const {lab:type,value:v}=b.dataset;
  const lesson=lessonAt(+active.split('/')[1]),x=lesson.exercise;
  const message=$('labResult');
  const val=id=>$(id).value.trim();
  let text='';
  if(type==='node'||type==='undoNode'){
    const chain=$('chain');
    const order=chain.dataset.order?chain.dataset.order.split(',').map(Number):[];
    if(type==='undoNode')order.pop();
    else if(order.length<x.order.length)order.push(+v);
    chain.dataset.order=order.join(',');
    chain.innerHTML=order.map(k=>'<span>'+esc(x.labels[k])+'</span>').join(icon('arrow',14))||'尚未添加节点';
    content.querySelectorAll('[data-lab=node]').forEach(el=>el.disabled=order.includes(+el.dataset.value));
    text=order.length===x.order.length?(order.every((n,i)=>n===x.order[i])?x.success:x.retry):'已放入 '+order.length+' 个节点。';
  }
  if(type==='file'){
    const [name,src]=Object.entries(projectFiles)[+v];
    download(name,src);return;
  }
  if(type==='skill'){download('SKILL.md',lesson.example);return}
  if(type==='choice')text=x.choices[+v].reply;
  if(type==='prediction'){
    const probabilities=x.scenarios[+v].percent;
    message.innerHTML=x.labels.map((t,i)=>'<div class="prob">'+esc(t)+bar(probabilities[i],100)+probabilities[i]+'%</div>').join('');
  }
  if(type==='prompt'){
    const parts=['task','audience','data','style'].map(val);
    if(parts.some(v=>!v))text='请先补全四个输入框。';
    else message.innerHTML='<pre id="built">'+esc(parts.map((p,i)=>['任务','读者','材料','格式与限制'][i]+'：'+p).join('\n'))+'</pre><button class="textBtn" data-copy="built">'+icon('copy',16)+'复制提示词</button>';
  }
  if(type==='score'){
    const [a,b]=['A','B'].map(letter=>content.querySelectorAll('input[name="score'+letter+'"]:checked').length);
    text='A 得 '+a+' / '+x.labels.length+'，B 得 '+b+' / '+x.labels.length+'。'+(a===b?'分数相同，继续比较失误类型。':(a>b?'A':'B')+' 在这组材料上得分更高，请换新样例复测。');
  }
  if(type==='table'){
    const rows=val('records').split(/\r?\n/).filter(s=>s.trim()).map(s=>s.trim().split(/\s+/));
    if(!rows.length||rows.some(r=>r.length<2||r.length>3))text='每行应有 2 或 3 项，同一列的内容不要用空格分开。';
    else message.innerHTML='<table><thead><tr>'+x.labels.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+[r[0],r[1],r[2]||'待核实'].map(f=>'<td>'+esc(f)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  if(['flow','missing','reset-flow'].includes(type)){
    if(type==='reset-flow'){simulated.clear();['eid','when','where'].forEach((id,i)=>$(id).value=x.defaults[i]);text='已恢复初始材料并清除临时记录。'}
    else{
      if(type==='missing')$('where').value='';
      const eid=val('eid'),place=val('where'),time=val('when');
      if(!time||!place||!eid)text='分支 B · 待补充'+(!eid?'编号':!time?'时间':'地点')+'。已停止，未生成草稿。';
      else if(simulated.has(eid))text='已跳过重复编号 '+eid+'。若内容已修订，请把版本改成 v2 或重置练习。';
      else{simulated.add(eid);text='分支 A · 新草稿 '+eid+'\n请于'+time+'在'+place+'集合。\n尚未发送。再次运行相同编号可测试去重。'}
    }
  }
  if(type==='rag'||type==='unknown'){
    if(type==='unknown')$('question').value=x.other;
    const q=val('question'),hits=x.passages.filter(p=>p.keywords.some(word=>q.includes(word))).map(p=>p.text);
    text=!q?'请先写一个问题。':hits.length&&!x.reject.some(word=>q.includes(word))?'候选片段（请核实是否真的能回答）\n'+hits.join('\n'):'无匹配依据 → 资料未说明。';
  }
  if(type==='json'){
    try{
      const obj=JSON.parse(val('jsonData'));
      if(obj?.status!==200)text='status 需要是数字 200。';
      else if(typeof obj.reply!=='string'||!obj.reply.trim())text='reply 必须是非空文本。';
      else if(!Array.isArray(obj.sources)||!obj.sources.length||obj.sources.some(n=>!x.labels.includes(n)))text='本例的 sources 应为非空数组，编号只允许 '+x.labels.join(' 或 ')+'。';
      else text='结构检查通过。请继续回查资料，确认答复有原文支持。';
    }catch{text='JSON 语法有误，请检查引号、逗号与括号。'}
  }
  if(text)message.textContent=text;
  message.hidden=false;
}
