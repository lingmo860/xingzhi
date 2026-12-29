'use strict';
// Plain, immediately visible examples. Importing a pack never executes its code.
function copyAction(id,label){
  return '<button type="button" class="textBtn" aria-label="复制'+esc(label)+'" data-copy="'+id+'">'+icon('copy',15)+'复制</button>';
}
// Text pasted from a spreadsheet keeps its rows and columns when copied back.
function resultMarkup(value){
  if(!value.includes('\t'))return esc(value);
  const rows=value.split('\n').map(line=>line.split('\t')),count=rows[0].length;
  if(count<2||count>4||rows.length<2||rows.some(row=>row.length!==count))return esc(value);
  return '<table class="resultGrid"><tbody>'+rows.map((row,i)=>
    '<tr>'+row.map(cell=>i?'<td>'+esc(cell)+'</td>':'<th scope="col">'+esc(cell)+'</th>').join('\t')+'</tr>'
  ).join('\n')+'</tbody></table>';
}
function resultBlock(l){
  return '<section class="outcome">'+subhead('成果示例',copyAction('resultText','成果示例'))+'<div id="resultText">'+resultMarkup(l.result)+'</div></section>';
}
function exampleBlock(l){
  if(!l.example)return '';
  const label=l.exampleLabel||'使用示例';
  return '<section class="example">'+subhead(esc(label),copyAction('sample',label))+
    '<pre id="sample">'+esc(l.example)+'</pre>'+
    (l.skillFile?'<button class="textBtn getSkill" data-skill-file="'+l.id+'">'+icon('save',16)+'下载 SKILL.md</button>':'')+'</section>';
}
function moreMaterial(l){
  const tools=skills.map((s,i)=>s.lesson===l.id?skillCard(s,i):'').join('');
  const history=milestones.some(m=>m[4]===l.id);
  return (tools?subhead('相关 GitHub 技能')+tools:'')+
    (history?'<button class="historyLink" data-open="timeline">'+icon('time',17)+'AI 发展时间线<span>'+years()+'</span>'+icon('next',16)+'</button>':'');
}
function projectBox(l){
  if(!l.project)return '';
  const p=course.project;
  return '<section class="projectBox">'+kicker('项目文件 · 运行前请先查看源码')+'<h4>'+esc(p.name)+'</h4><p>'+esc(p.description)+'</p>'+
    Object.entries(projectFiles).map(([file,source],ix)=>'<div class="codeFile"><button class="textBtn" data-file="'+ix+'">'+icon('save',16)+esc(file)+'</button><details><summary>查看源码</summary><pre>'+esc(source)+'</pre></details></div>').join('')+'</section>';
}
