'use strict';
(async function boot(){
  const el=id=>document.getElementById(id);
  const screen=el('loading'),selected=el('localPack'),local=location.protocol==='file:';
  const embedded=el('course-data');
  // The static build gives this script a release token. Request the matching
  // course file and schema together, including on the first visit after v1.
  const src=document.currentScript?.src;
  const revision=src&&new URL(src).searchParams.get('v');
  const suffix=revision&&/^[a-f0-9]{20}$/.test(revision)?'?v='+revision:'';
  const choosing=new URLSearchParams(location.search).has('choose');
  function hint(message){
    screen.classList.add('error');
    el('loadTitle').textContent='打开课程数据';
    el('loadStatus').textContent=message;
    el('pickPack').hidden=false;
    el('retryLoad').hidden=false;
    if(choosing){
      el('retryLoad').textContent='返回原课程';
      el('retryLoad').onclick=()=>{const url=new URL(location.href);url.searchParams.delete('choose');url.hash='';location.replace(url)};
    }else el('retryLoad').onclick=()=>location.reload();
  }
  const read=(data,name)=>{
    try{return JSON.parse(data.replace(/^\uFEFF/,''))}
    catch(e){throw new Error(name+' 的 JSON 语法有误。'+e.message)}
  };
  async function fetchFile(name){
    const response=await fetch('./data/'+name+suffix,{cache:'no-cache',credentials:'same-origin',redirect:'error'});
    if(!response.ok)throw new Error(name+' 读取失败，HTTP '+response.status);
    return read(await response.text(),name);
  }
  if(!embedded&&local&&screen.dataset.local){
    location.replace(screen.dataset.local+location.search+location.hash);
    return;
  }
  try{
    const offlineSchema=el('course-schema');
    const schema=offlineSchema&&(local||embedded||offlineSchema.hasAttribute('data-pinned'))?read(offlineSchema.textContent,'课程结构'):await fetchFile('courses.schema.json');
    function mount(pack,preview=false){
      const catalog=CourseCatalog.prepare(pack,schema);
      if(preview)history.replaceState(null,'',location.href);
      startApp(catalog,preview);
      document.body.classList.remove('starting');
      screen.remove();
      document.dispatchEvent(new Event('catalogready'));
    }
    selected.onchange=async()=>{
      const file=selected.files?.[0];if(!file)return;
      selected.value='';selected.disabled=true;
      try{mount(read(await file.text(),file.name),true)}catch(e){hint(e.message)}finally{selected.disabled=false}
    };
    if(choosing||(!embedded&&local)){
      hint('选择 data 文件夹里的 courses.json。仅在此页预览，不上传文件，也不改写学习记录。');
      return;
    }
    try{mount(embedded?read(embedded.textContent,'课程包'):await fetchFile('courses.json'))}
    catch(e){hint('课程包校验失败。'+e.message)}
  }catch(e){
    screen.classList.add('error');
    el('loadTitle').textContent='无法读取课程结构';
    el('loadStatus').textContent='请检查 data/courses.schema.json，或打开完整的离线版。'+e.message;
    el('retryLoad').hidden=false;el('retryLoad').onclick=()=>location.reload();
  }
})();
