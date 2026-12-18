const $=id=>document.getElementById(id);
const icons={
 chat:"M4 4h16v13H9l-5 4zM8 9h8M8 13h5",
 graph:"M5 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M18 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6M18 16a3 3 0 1 0 0 6 3 3 0 1 0 0-6M8 11l7-5M8 13l7 5",
 book:"M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
 shop:"M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4",
 docs:"M5 3h9l5 5v13H5zM14 3v6h5M9 12h6M9 16h5",
 tickets:"M3 4h9l9 9-8 8-10-10zM8 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
 math:"M4 7h6M7 4v6M14 7h6M5 15l4 4M5 19l4-4M14 15h6M14 19h6",
 preference:"M8 10l4-7q4-1 2 6h5q3 0 1 6l-2 5H4V10zM8 10v10",
 code:"M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18",
 arrow:"M4 12h16m-6-6 6 6-6 6",external:"M6 18 18 6M7 6h11v11",
 search:"M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15 15l6 6",
 download:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
 layer:"M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
 star:"M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8z",
 check:"M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M8 12l3 3 5-6"
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll("[data-i]").forEach(i=>i.outerHTML=icon(i.dataset.i));
let catalog,scene,ref,seq=0;
const routes={harness:"Harness",rl:"RL",sft:"SFT"};
const paper=id=>catalog.papers.find(p=>p.id===id);
const scenesFor=id=>catalog.scenes.filter(s=>s.edges.some(e=>e.ref===id));
const url=p=>"https://arxiv.org/abs/"+p.version;
const origin=p=>'<a class="source" rel="noopener noreferrer" target="_blank" href="'+url(p)+'">arXiv · '+p.version+' '+icon("external")+'</a>';
const graphUrl=(s,r)=>"/research?scene="+s.id+"&ref="+r;
const title=p=>'<h3>'+p.title+'</h3><p class="meta">'+p.author+' 等 · '+p.year+' · '+p.kind+'</p>';
function openPage(path) { history.pushState(null,"",path); render(); window.scrollTo(0,0); }
function draw(){
  $("sceneList").innerHTML=catalog.scenes.map(s=>'<button data-scene="'+s.id+'" aria-pressed="'+(s===scene)+'">'+icon(s.id)+s.name+'</button>').join("");
  $("topic").textContent=scene.topic;
  $("goal").textContent=scene.question;
  $("route").textContent=scene.id==="preference"?"偏好优化":routes[scene.route];
  const p=paper(ref), e=scene.edges.find(e=>e.ref===ref);
  const idea=catalog.designs[scene.id], pilot=catalog.pilot;
  const audit=scene.id==="math"?'<div class="audit"><h4>A100 先导实验 · '+pilot.groups+' 组同模板算术题</h4><div class="bars">'+
     [["直接作答",pilot.direct],["列式后作答",pilot.formula],["程序重算",pilot.tool]].map(([label,n])=>'<div><span>'+label+'</span><progress value="'+n+'" max="'+pilot.n+'"></progress><b>'+n+'/'+pilot.n+'</b></div>').join("")+'</div><p>列式提示包含格式示例，程序复用同一批算式。仅验证重算，尚未检验变题核查。</p><a href="/math-pilot.json" target="_blank">直接作答记录 ↗</a>　<a href="/math-formula.json" target="_blank">列式与重算记录 ↗</a></div>':"";
  const links={math:["verify","GSM8K · 可执行算式的错误"],tickets:["transfer","Banking77 · 转账误派"],shop:["visitor","Online Shoppers · 回访客漏选"]};
  $("concept").innerHTML='<h4>'+icon("star")+' 项目提案 · 待验证</h4><h2>'+idea.title+'</h2><p>'+idea.gap+'</p><div class="logic">'+idea.mechanism+'</div><p>'+idea.decision+'</p>'+audit+
    '<details><summary>设计依据、消融与放弃条件</summary><p>'+idea.blend+'</p><p>'+idea.control+'</p><p>'+idea.reject+'</p></details>'+
    '<div class="launch"><a class="primary" href="/?scene='+scene.id+'&ref='+ref+'">结合数据设计变体 '+icon("arrow")+'</a><a href="/tasks?scene='+scene.id+'">＋ 建实验任务</a></div>';
  if(links[scene.id]){
    const [id,label]=links[scene.id],a=document.createElement("a");a.href="/cases?id="+id;a.className="bridge";
    a.textContent=(scene.id==="shop"?"相邻问题 · ":"公开基线 · ")+label+" →";$("concept").append(a);
  }
  const left=scene.edges.map((edge,i)=>{
    const y=50+100*i;
    return '<path class="line '+(edge===e?'active':'')+'" d="M19 150 C27 150 23 '+y+' 31 '+y+' M58 '+y+' H68"/>';
  }).join("");
  $("network").innerHTML='<div class="mesh"><svg class="lines" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">'+left+'</svg>'+
    '<div class="hub">'+icon(scene.id)+'<strong>'+scene.name+'</strong><small>'+routes[scene.route]+'</small></div>'+
    scene.edges.map((edge,i)=>{
      const a=paper(edge.ref);
      return '<button class="branch b'+i+'" data-edge="'+a.id+'" aria-pressed="'+(a===p)+'"><span class="method"><b>'+icon(["layer","star","check"][i])+'</b>'+edge.method+'</span><span class="paper"><span>'+a.name+'</span><small>'+a.id+' · '+a.year+'</small></span></button>';
    }).join("")+'</div>';
  $("detail").innerHTML='<div class="eyebrow">'+icon("book")+'文献证据 <b>'+p.id+'</b>'+origin(p)+'</div>'+title(p)+
    '<div class="field"><h4>论文发现</h4><p>'+p.claim+'</p><blockquote lang="en">“'+p.quote+'”</blockquote><small>原文定位 · Abstract</small></div>'+
    '<div class="field"><h4>适用边界</h4><p>'+p.limit+'</p></div>'+
    '<div class="use"><h4>'+icon("graph")+e.method+' · 迁移假设</h4><p>'+e.apply+'</p><strong>观察指标　'+e.metric+'</strong></div>'+
    '<a class="primary" href="/?scene='+scene.id+'&ref='+ref+'">结合这份证据设计变体 '+icon("arrow")+'</a>';
  $("experiment").innerHTML='<div class="row"><h2>实验设计</h2><button id="export">'+icon("download")+'导出调研</button></div>'+
    [["所需数据",scene.data],["对照基线",scene.baseline],["验收标准",scene.gate]].map(([h,t])=>'<div class="info"><b>'+h+'</b><p>'+t+'</p></div>').join("");
  $("export").onclick=exportFile;
}
function exportFile(){
  const lines=["# "+scene.topic+" · 方法论调研",scene.question,"资料核对日 "+catalog.checked+"，实验尚未执行。","## 实验设计","所需数据　"+scene.data,"对照基线　"+scene.baseline,"验收标准　"+scene.gate];
  const d=catalog.designs[scene.id];
  lines.splice(2,0,"## 项目提案 · 待验证",d.title,d.gap,d.blend,d.mechanism,d.decision,d.control,d.reject);
  if(scene.id==="math")lines.push("## 先导实验",catalog.pilotNote,"[原始输出]("+location.origin+"/math-pilot.json) · [算式输出]("+location.origin+"/math-formula.json)");
  for(const edge of scene.edges){
    const p=paper(edge.ref);
    lines.push("## "+edge.method+" · "+p.id+(ref===p.id?"（当前选中）":""),"["+p.title+"]("+url(p)+") · "+p.author+" et al. · "+p.year,
      "摘要定位　“"+p.quote+"”","论文发现　"+p.claim,"适用边界　"+p.limit,"迁移假设　"+edge.apply,"观察指标　"+edge.metric);
  }
  const a=document.createElement("a");
  a.download=scene.name+"-方法论调研.md";a.href=URL.createObjectURL(new Blob([lines.join("\n\n")],{type:"text/markdown;charset=utf-8"}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
let debounce;
async function search(){
  const q=$("search").value.trim(),tag=$("scope").value,kind=$("kind").value,current=++seq;
  try{
    const ids=q?await get("/api/research/search?q="+encodeURIComponent(q)):catalog.papers.map(p=>p.id);
    if(current!==seq)return;
    const list=ids.map(paper).filter(p=>(!tag||scenesFor(p.id).some(s=>s.id===tag))&&(!kind||p.kind===kind));
    $("count").textContent=list.length+" 篇文献"+(q?" · 按 BM25 相关性排序":" · 按证据编号排序");
    $("papers").innerHTML=list.map(p=>'<article class="card entry"><div class="eyebrow"><b>'+p.id+'</b> '+p.name+origin(p)+'</div>'+title(p)+'<p>'+p.claim+'</p><div class="tags">'+scenesFor(p.id).map(s=>'<a href="'+graphUrl(s,p.id)+'">'+s.name+' '+icon("arrow")+'</a>').join("")+'</div></article>').join("")||'<div class="empty">没有匹配的证据。试试更短的关键词或清除筛选。</div>';
  }catch{if(current===seq)$("count").textContent="文献检索暂不可用，请检查 ECS 连接。";}
}
function render(){
  const args=new URLSearchParams(location.search),lib=args.get("view")==="library";
  $("graph").hidden=lib;$("library").hidden=!lib;
  $("lib").setAttribute("aria-pressed",lib);$("map").setAttribute("aria-pressed",!lib);
  if(lib){search();return;}
  const id=args.get("ref");
  scene=catalog.scenes.find(s=>s.id===args.get("scene"))||scenesFor(id)[0]||catalog.scenes[0];
  ref=scene.edges.find(e=>e.ref===id)?.ref||scene.edges[0].ref;
  draw();
}
async function get(path){const res=await fetch(path);if(!res.ok)throw Error();return res.json();}
try{
  catalog=await get("/api/research");
  $("stats").textContent=catalog.scenes.length+" 个场景　/　"+catalog.papers.length+" 篇论文　/　"+catalog.scenes.flatMap(s=>s.edges).length+" 条方法关联";
  $("version").textContent="摘要核对于 "+catalog.checked+"  ·  v"+catalog.version;
  for(const s of catalog.scenes)$("scope").add(new Option(s.name,s.id));
  for(const k of new Set(catalog.papers.map(p=>p.kind)))$("kind").add(new Option(k,k));
  $("map").onclick=()=>openPage(scene?graphUrl(scene,ref):"/research");
  $("lib").onclick=()=>openPage("/research?view=library");
  $("scope").onchange=$("kind").onchange=search;
  $("search").oninput=()=>{clearTimeout(debounce);debounce=setTimeout(search,150);};
  $("sceneList").onclick=ev=>{
    const id=ev.target.closest("button")?.dataset.scene;
    if(id){history.replaceState(null,"","/research?scene="+id);render();}
  };
  $("network").onclick=ev=>{
    const id=ev.target.closest("button")?.dataset.edge;
    if(id){history.replaceState(null,"",graphUrl(scene,id));render();$("network").querySelector('[data-edge="'+id+'"]').focus({preventScroll:true});}
  };
  $("papers").onclick=ev=>{
    const a=ev.target.closest(".tags a");
    if(a && !ev.ctrlKey && !ev.metaKey){ev.preventDefault();openPage(a.getAttribute("href"));}
  };
  window.onpopstate=render;render();
}catch(err){$("error").hidden=false;$("error").textContent=catalog?"调研页面显示异常，请重新加载。":"无法读取调研数据，请检查连接后刷新。";console.error(err);}
