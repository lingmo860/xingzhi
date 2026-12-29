'use strict';
// Shared by the browser and the build. Only data is read from the course pack.
// The schema is shipped with the shell. Never resolve a URL supplied in $schema.
const CourseCatalog=(()=>{
  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
  const fail=(path,message)=>{throw new Error(path+' '+message)};
  function checkSchema(root,value){
    // Implements exactly the keyword subset used by courses.schema.json v1.
    function walk(spec,v,path){
      if(spec.$ref)return walk(root.definitions[spec.$ref.split('/').pop()],v,path);
      if(spec.oneOf){
        const match=spec.oneOf.find(x=>x.properties.type.const===v?.type);
        if(!match)fail(path+'.type','练习类型不受支持');
        return walk(match,v,path);
      }
      if(own(spec,'const')&&spec.const!==v)fail(path,'需要是 '+String(spec.const));
      if(spec.type==='object'){
        if(!v||Array.isArray(v)||typeof v!=='object')fail(path,'需要对象');
        for(const k of spec.required||[])if(!own(v,k))fail(path+'.'+k,'缺少必填项');
        for(const [k,entry] of Object.entries(v)){
          if(['__proto__','constructor','prototype'].includes(k))fail(path+'.'+k,'保留字段名');
          if(spec.propertyNames)walk(spec.propertyNames,k,path+' 的键');
          const child=spec.properties&&own(spec.properties,k)?spec.properties[k]:spec.additionalProperties;
          if(!child)fail(path+'.'+k,'未知字段');
          walk(child,entry,path+'.'+k);
        }
      }else if(spec.type==='array'){
        if(!Array.isArray(v))fail(path,'需要数组');
        if(v.length<spec.minItems||v.length>spec.maxItems)fail(path,'条目数应在 '+spec.minItems+' 至 '+spec.maxItems+' 之间');
        if(spec.uniqueItems&&new Set(v).size!==v.length)fail(path,'条目重复');
        v.forEach((item,i)=>walk(spec.items,item,path+'['+i+']'));
      }else if(spec.type==='integer'){
        if(!Number.isInteger(v)||v<spec.minimum||v>spec.maximum)fail(path,'需要 '+spec.minimum+' 至 '+spec.maximum+' 之间的整数');
      }else if(spec.type==='boolean'&&typeof v!=='boolean')fail(path,'需要布尔值');
      else if(spec.type==='string'){
        if(typeof v!=='string'||!v.trim())fail(path,'请填写非空文本');
        if(Array.from(v).length>spec.maxLength)fail(path,'超过 '+spec.maxLength+' 字');
      }
      if(spec.pattern&&!new RegExp(spec.pattern,'u').test(v))fail(path,'格式不符合约定');
    }
    walk(root,value,'$');
  }
  function prepare(pack,schema){
    checkSchema(schema,pack);
    const used=new Set(),ids=new Map(),systemIndex=new Map();
    const worlds=[],lessons=[],glossary=[],milestones=[];
    const {exercises={},skills=[],project,reviewed}=pack;
    if(!Number.isFinite(Date.parse(reviewed))||new Date(reviewed).toISOString().slice(0,10)!==reviewed)fail('$.reviewed','无效日期');
    const references=Object.create(null);
    for(const [k,{title,url}] of Object.entries(pack.references)){
      let u;
      try{u=new URL(url)}catch{}
      if(!u||u.protocol!=='https:'||u.username||u.password||url.includes('\\')||/[\u0000-\u001f]/.test(url))fail('$.references.'+k+'.url','需要不含账户信息的 HTTPS 地址');
      references[k]=[title,url];
    }
    function source(k,path){
      if(!own(references,k))fail(path,'找不到来源 '+k);
      used.add(k);
    }
    pack.systems.forEach((sys,i)=>{
      if(systemIndex.has(sys.id))fail('$.systems['+i+'].id','星系编号重复');
      systemIndex.set(sys.id,i+1);
    });
    const systems=[['全部星系','完整学习地图'],...pack.systems.map(s=>[s.name,s.summary])];
    pack.worlds.forEach((world,i)=>{
      const path='$.worlds['+i+']',sys=systemIndex.get(world.system);
      if(!sys)fail(path+'.system','找不到对应星系 '+world.system);
      const group={...world,sys,lessons:[],domains:[]};
      worlds.push(group);
      world.domains.forEach((domain,j)=>{
        const field={...domain,lessons:[]};
        group.domains.push(field);
        domain.lessons.forEach((raw,k)=>{
          const at=path+'.domains['+j+'].lessons['+k+']';
          const {id,quiz,sources,exercise}=raw;
          if(ids.has(id))fail(at+'.id','课程编号重复 '+id);
          if(quiz.correct>=quiz.options.length)fail(at+'.quiz.correct','答案超出选项范围，下标从 0 开始');
          if(exercise&&!own(exercises,exercise))fail(at+'.exercise','找不到练习 '+exercise);
          if(raw.project&&!project)fail(at+'.project','课程包未提供项目文件');
          sources.forEach((r,t)=>source(r,at+'.sources['+t+']'));
          const item={...raw,world:i,domain:j,position:group.lessons.length,order:lessons.length,exercise:exercise?exercises[exercise]:null,
            quiz:quiz.question,options:quiz.options,correct:quiz.correct,why:quiz.explanation,refs:sources};
          ids.set(id,item);lessons.push(item);field.lessons.push(item);group.lessons.push(item);
        });
      });
    });
    for(const [id,sys] of systemIndex)if(!worlds.some(w=>w.sys===sys))fail('$.systems','星系 '+id+' 没有关联星球');
    function destination(id,path){if(!ids.has(id))fail(path,'找不到课程 '+id)}
    for(const l of lessons)for(const other of l.related||[]){
      if(other===l.id)fail('课程 '+l.id+' 的 related','不能关联自身');
      destination(other,'课程 '+l.id+' 的 related');
    }
    (pack.glossary||[]).forEach((t,i)=>{
      const p='$.glossary['+i+']';
      source(t.source,p+'.source');destination(t.lesson,p+'.lesson');
      glossary.push([t.name,t.alias,t.definition,t.lesson,t.source]);
    });
    (pack.timeline||[]).forEach((e,i)=>{
      const p='$.timeline['+i+']';
      source(e.source,p+'.source');destination(e.lesson,p+'.lesson');
      milestones.push([e.year,e.title,e.summary,e.source,e.lesson]);
    });
    skills.forEach((s,i)=>{
      const path='$.skills['+i+']';
      destination(s.lesson,path+'.lesson');
      for(const k of [s.repo,s.source,s.license,...(s.relatedSources||[])])source(k,path);
    });
    for(const [key,x] of Object.entries(exercises)){
      const path='$.exercises.'+key;
      if(x.type==='aside')source(x.source,path+'.source');
      if(x.type==='sequence'&&(x.labels.length!==x.order.length||x.order.some(n=>n>=x.labels.length)))fail(path+'.order','需要各选项下标的一个完整排列');
      if(x.type==='timeline'&&!milestones.length)fail(path,'没有提供时间线');
      if(x.type==='skills'&&!skills.length)fail(path,'没有提供技能条目');
      if(x.type==='probability'&&x.scenarios.some(s=>s.percent.length!==x.labels.length||s.percent.reduce((a,b)=>a+b,0)!==100))fail(path,'概率列应与选项对应，合计 100');
    }
    const files=project?.files||[];
    if(new Set(files.map(f=>f.name.toLowerCase())).size!==files.length)fail('$.project.files','存在重名文件');
    const projectFiles=Object.fromEntries(files.map(f=>[f.name,f.content]));
    return {pack,systems,worlds,lessons,ids,references,used,glossary,milestones,skills,projectFiles};
  }
  return {prepare};
})();
if(typeof module==='object'&&module.exports)module.exports=CourseCatalog;
