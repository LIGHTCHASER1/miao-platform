import {flowView} from "/flow.js";
import {basisLabel} from "./harness.js";
import {discussion} from "./discussion.js";
import {mountDelivery} from "./delivery-view.js";
let flow,topic;
import {allSteps,routeLabel,methodNames,preview} from "./proposal.js";
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search);
function el(tag,text="",cls=""){
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
}
function link(label,href){
  const a=el("a",label);a.href=href;
  if(href.startsWith("https://")){a.target="_blank";a.rel="noopener noreferrer";}
  return a;
}
async function read(path){
  const r=await fetch("/api/"+path);
  if(!r.ok)throw Error(r.status===404?"当前浏览器无法访问这条证据链":"暂时无法读取证据链，请刷新重试");
  return r.json();
}
const papers=new Map(),map=$("map"),info=$("inspector"),space=$("space");
let g,trace=[],question="",solution=null,focused=-1,buttons=[],study,lab,zoom=1;
function panel(label){
  const d=el("details");d.append(el("summary",label));$("extras").append(d);return d;
}
function paper(id){
  const p=papers.get(id),card=el("div","","paper"+(id===q.get("ref")?" target":""));
  if(!p){card.textContent=id+" · 暂无来源信息";return card;}
  const url=p.version?"https://arxiv.org/abs/"+p.version:"https://openalex.org/"+id;
  card.append(link(p.title+" ↗",url),el("small",[id,p.year,p.version?"arXiv · "+p.version:"OpenAlex · 摘要"].filter(Boolean).join(" · ")));
  if(p.claim)card.append(el("p",p.claim));
  if(p.limit||p.note)card.append(el("small",p.limit||p.note));
  if(/^https:\/\/doi\.org\/10\./.test(p.doi))card.append(link("DOI 原文 ↗",p.doi));
  return card;
}
const step=(name,action,basis,expected,check,refs=[])=>({name,action,basis,expected,check,refs});
function example(c){
  const src=lab.sources[c.source],structured=["steel","bike","shop"].includes(c.source);
  return {title:c.title,primary:structured?"baseline":"harness",reason:c.idea,
    agent:structured?"先用程序计算特征和分数，Agent 只辅助解释和安排复核。":c.idea,
    sft:structured?"已有结构化特征和标签，先验证传统模型。":"收集通过复核的独立示范，确认错误可通过学习纠正后再比较微调。",
    rl:"先验证反馈能否识别错误。仅有历史标签无法证明改变行动的收益。",
    steps:[
      step("核对公开样本",c.scope,src.method+" "+c.finding,"复现基线并定位错例。",c.metric+" · 已观测 "+c.flagged+"/"+c.n),
      step("验证改进假设",c.idea,c.finding+" "+(c.refs.length?"下列研究提供相关任务或方法背景，具体改动仍需实测。":"从公开样本推导。"),"在独立样本上改善「"+c.metric+"」，效果待验证。",c.control,c.refs),
      step("比较备选方案",c.alternative,src.limit,"辨别增益来自方法还是分组差异。",c.reject)
    ]};
}
function sceneMap(s,d){
  const primary=s.id==="math"||s.id==="preference"?"harness":s.route;
  return {title:s.name+" · "+d.title,primary,reason:d.gap+" "+d.mechanism,
    agent:primary==="harness"?d.decision:"负责采样、检索与评测，保留人工复核。",
    sft:primary==="sft"?"以审核后的分类示范做监督微调，先与轻量分类器对照。":"有经过复核的示范和稳定误差后再评估。",
    rl:"先独立检查反馈和奖励漏洞，验证后才考虑策略优化。",steps:[
    ...s.edges.map(e=>step(e.method,e.apply,papers.get(e.ref)?.claim+" 迁移到当前场景仍需验证。",e.description+"。用"+e.metric+"检验。",s.gate,[e.ref])),
    step("检验组合假设",d.mechanism,d.gap+" "+d.control,d.decision,d.reject)
  ]};
}
function expandPublic(g,study,scene,derived){
  const make=(name,method,input,action,basis,expected,check,refs=[])=>({name,method,input,action,basis,expected,check,refs,phase:"now"});
  g.steps.forEach((s,i)=>{
    const src=study&&lab.sources[study.source],edge=scene?.edges[i];
    if(study){
      const c=study;
      s.parts=[
        [make("界定评测切片","data",src.dataset,c.scope,src.limit,"固定样本清单","核对切片条数是否为 "+c.n),
         make("回放原始基线","baseline",src.dataset,src.method,c.scope,"基线误差分布",c.metric+" · "+c.flagged+"/"+c.n),
         make("定位失败样本","eval","基线预测",c.finding,src.limit,"可复核的错例分组","与公开的关注样本和对照样本交叉核验。")],
        [make("实现候选方法",g.primary,"已复核错例",c.idea,s.basis,s.expected,c.control,s.refs),
         make("固定对照条件","eval","候选方法与原始基线",c.control,c.scope,"两组逐样本结果",c.reject)],
        [make("实现替代策略",g.primary,"同一评测切片",c.alternative,c.finding,"可比较的备选输出",c.control),
         make("审查失败条件","eval","各组的逐样本结果",c.reject,src.limit,"保留或放弃建议",c.metric+" 按相同分母比较。")]
      ][i];
    }else if(edge){
      s.parts=[make(edge.method+"接入",g.primary,scene.topic,edge.apply,s.basis,edge.description,edge.metric,[edge.ref]),
        make("对照"+edge.metric,"eval",scene.baseline,scene.gate,edge.description,"得到「"+edge.metric+"」的分组差异",edge.metric+" 与固定基线对比")];
    }else{
      const d=derived[scene.id];
      s.parts=[make("组合关键机制",g.primary,scene.topic,d.mechanism,d.gap,d.decision,d.reject),make("执行对照回放","eval",scene.baseline,d.control,d.gap,"组合收益与代价",d.reject)];
    }
    s.parts.forEach((p,j)=>p.key="S"+(i+1)+"."+(j+1));
  });
}
function samples(c,row){
  const src=lab.sources[c.source],box=panel(src.dataset+" · "+c.samples.length+" 条样本与数据来源"),select=el("select"),body=el("pre");
  box.append(el("p",c.scope+" "+c.finding),link("访问原始数据 ↗",src.url),el("p",src.method+" "+src.limit),select,body);
  select.setAttribute("aria-label","选择公开样本");
  for(const s of c.samples)select.add(new Option("#"+s.row+(s.flag?" · 关注样本":" · 对照样本"),s.row));
  if(row)select.value=String(row);
  select.onchange=()=>{
    const r=c.samples[select.selectedIndex]||c.samples[0];
    body.textContent=JSON.stringify(r,null,2);
    if(!solution)$("back").href="/?case="+c.id+"&row="+r.row;
  };
  select.onchange();box.open=!!row;
}
const modal=$("detail"),small=()=>innerWidth<1120;
const tag=(method,extra="")=>{
  const chip=el("span",(methodNames[method]||method)+extra,"tag");chip.dataset.method=method;return chip;
};
const leaves=s=>s.parts||[];
const papersFor=s=>[...new Set([s,...leaves(s)].flatMap(p=>p.refs))];
const jump=(label,fn,cls="jump")=>{
  const b=el("button",label,cls);b.onclick=fn;return b;
};
const paths=()=>allSteps(g);
function recordView(raw){
  const box=el("pre","","recordExample");
  let value=raw;
  try{
    const obj=JSON.parse(raw);
    if(typeof obj==="object"&&obj){
      value=Object.entries(obj).map(([k,v])=>k+" = "+(typeof v==="object"?JSON.stringify(v):v)).join("\n");
    }
  }catch{}
  box.textContent=value.replaceAll("；","；\n").replace(/[,，] *(?=[^,，。\n]{1,28}=)/g,"\n");return box;
}
function showExample(x,n){
  const data=el("section","","exampleData"),ops=el("section","","ops"),sources=el("div","","sourceAnchor");
  const nav=el("nav","","ioNav");
  for(const [label,target] of [["输入与输出",data],["处理过程 · "+x.operations.length,ops],["依据与验收",sources]]){
    const a=jump(label,()=>{info.scrollTop+=target.getBoundingClientRect().top-info.getBoundingClientRect().top-56;});
    nav.append(a);
  }
  info.append(nav);
  data.append(el("div","合成样例 · 用于说明处理过程，数值未经业务实测","exampleHint"),
    el("h3","输入记录"),recordView(x.input),el("p",x.fields),el("h3","输出记录"),recordView(x.output),
    el("p","下游用途　"+x.next,"dest"));
  ops.append(el("h3","跟着这组数据逐步处理"));
  x.operations.forEach(({action,result},i)=>{
    const item=el("div","","op");
    item.append(el("b",String(i+1)),el("p",action),recordView(result));ops.append(item);
  });
  ops.append(el("div","异常处理　"+x.failure,"failure"));
  info.append(data,ops,sources);
}
function selected(key,manual=true){
  const s=paths().find(x=>x.key===key)||flow?.controls.get(key);
  flow?.update(key,manual);
  const parent=g.steps.find(m=>leaves(m).some(p=>p.key===key));
  focused=s?.key||"";
  info.replaceChildren();
  for(const b of buttons){
    b.setAttribute("aria-pressed",String(b.dataset.key===focused));
    b.classList.toggle("ancestor",!!parent&&b.dataset.key===parent.key);
  }
  if(solution||q.get("demo")==="hybrid"){
    const u=new URLSearchParams(solution?{solution}:{demo:"hybrid"});if(focused)u.set("step",focused);
    history.replaceState(null,"","/evidence?"+u);
  }
  const add=(title,body)=>info.append(el("h3",title),el("p",body));
  if(!s){
    info.append(el("div","本期技术组合","kicker"),el("h2",routeLabel(g)),el("p",g.reason));
    for(const [key,title] of [["agent","Agent 开发"],["sft","SFT · 监督微调"],["rl","RL · 强化学习"]]){
      const pair=el("div","","pair");pair.append(el("b",title),el("p",g[key]));info.append(pair);
    }
    info.append(jump("查看第一个模块 →",()=>selected(g.steps[0].key)));
  }else if(s.type){
    info.append(el("div",({end:"终态",fork:"并行分支",join:"等待汇合",decision:"条件判断"})[s.type],"kicker"),el("h2",s.name),el("p",s.rule),flow.links(s.key));
  }else{
    const heading=el("div","","kicker");
    if(parent)heading.append(jump("← "+parent.name,()=>selected(parent.key),"crumb"),tag(s.method,s.phase==="later"?" · 有条件":""));
    else heading.textContent="模块 "+(g.steps.indexOf(s)+1)+" / "+g.steps.length;
    info.append(heading,el("h2",s.name));
    if(s.input)add(s.phase==="later"?"启动条件与输入":"上游输入",s.input);
    add(parent?"具体做法":"模块职责",s.action);
    const reason=el("section","","reasonBlock");
    const r=s.ground;
    reason.append(el("b",basisLabel(s)),el("p",r?.premise||s.basis));
    if(r){
      reason.append(el("b","为什么这样做"),el("p",s.basis),el("b","替代与取舍"),el("p",r.tradeoff));
    }
    info.append(reason);
    if(leaves(s).length){
      const list=el("div","","children");
      for(const p of s.parts){
        const b=jump("",()=>selected(p.key),"jumpRow");b.append(tag(p.method),el("span",p.name),el("span","→"));list.append(b);
      }
      info.append(list);
    }
    const links=flow?.links(s.key);if(links)info.append(links);
    const ids=papersFor(s);
    if(s.example)showExample(s.example,ids.length);
    else if(solution&&parent)info.append(el("p","此步暂无完整数据演示。点击「讨论此处」可追问示例。","failure"));
    if(ids.length){
      info.append(el("h3",(parent?"本步骤文献":"模块关联文献")+" · "+ids.length));
      for(const id of ids){
        const card=paper(id),uses=leaves(s).filter(p=>p.refs.includes(id));
        for(const u of uses)card.append(jump("用于 · "+u.name+" →",()=>selected(u.key),"sourceStep"));
        info.append(card);
      }
    }
    const result=el("div","","note");result.append(el("b","预期结果 · 待验证"),el("div",s.expected));info.append(result);
    add("对照与验收",s.check);
    if(s.history?.length){
      const changes=el("details");changes.append(el("summary","历史建议与依据 · "+s.history.length));
      for(const h of s.history){
        changes.append(el("h3",h.name),el("p",h.action),el("p",h.basis),el("p","原预期　"+h.expected),el("p","原验收　"+h.check),...papersFor(h).map(paper));
      }
      info.append(changes);
    }
    const seq=paths(),idx=seq.indexOf(s),nav=el("div","","stepNav");
    if(!flow)
    for(const offset of [-1,1]){
      const target=seq[idx+offset];
      nav.append(jump(target?(offset===-1?"← 上一个":"下一个 →"):"返回方案",()=>selected(target?.key)));
    }
    info.append(nav);
  }
  const talk=discussion({graph:g,key:focused||"@root",topic,solution:solution||null,back:$("back").href,goal:question});
  info.querySelector("h2").after(talk);
  if(manual&&small()&&!modal.open){modal.append(info);modal.showModal();}
  info.scrollTop=0;modal.scrollTop=0;
  if(manual&&!small())buttons.find(b=>b.dataset.key===focused)?.scrollIntoView({block:"nearest",inline:"nearest"});
}
function scale(v){
  const w=space.clientWidth;
  zoom=Math.min(1.65,Math.max(.7,v||1));
  map.style.width=Math.max(w-2,1)+"px";map.style.transform="scale("+zoom+")";
  $("board").style.width=Math.ceil(map.offsetWidth*zoom)+"px";$("board").style.height=Math.ceil(map.offsetHeight*zoom)+"px";
}
function draw(){
  const node=(cls,key)=>{
    const b=jump("",()=>selected(key),cls);b.dataset.key=key;buttons.push(b);return b;
  };
  const root=node("rootCard","");
  root.append(el("small","本期方案"),el("b",routeLabel(g)),el("span","查看方案 ↗"));
  const legend=$("legend");legend.append(root);
  const parts=g.steps.flatMap(leaves);
  const types=new Set(parts.map(p=>p.method));
  for(const m of types)legend.append(tag(m));
  if(parts.some(p=>p.phase==="later"))legend.append(el("span","虚线 · 满足条件后","later"));
  if(!g.workflow)g.steps.forEach((s,i)=>{
    const row=el("div","","moduleRow"),b=node("moduleCard",s.key),group=el("div","","partGroup");
    const refs=papersFor(s).length;
    b.append(el("small","模块 "+String(i+1).padStart(2,"0")),el("b",s.name),el("span",leaves(s).length+" 子步骤 · "+refs+" 篇文献"));
    for(const [j,p] of leaves(s).entries()){
      const chip=node("partCard",p.key);chip.dataset.method=p.method;
      if(p.phase==="later")chip.classList.add("conditional");
      const head=el("div","","partHead");
      head.append(tag(p.method),el("small",(i+1)+"."+(j+1)));
      const count=basisLabel(p)+(p.refs.length?" · "+p.refs.length+" 篇文献":"");
      chip.append(head,el("b",p.name),el("small",(p.phase==="later"?"候选 · ":p.example?"示例 · ":"")+count+" ↗"));
      if(p.example)chip.classList.add("withSample");
      chip.title=p.name+" · "+p.action;group.append(chip);
    }
    if(!leaves(s).length){
      const fallback=jump("",()=>selected(s.key),"legacy");fallback.append(el("b","查看做法与依据 →"),el("span",s.action));group.append(fallback);
    }
    row.append(b,group);map.append(row);
  });
  if(solution&&g.steps.some(s=>!leaves(s).length)){
    const expand=link("用 Agent 细化旧模块 →",$("back").href+"&expand=1");
    expand.className="discuss";legend.append(expand);
  }
  $("layout").hidden=false;
  if(g.workflow){
    flow=flowView({graph:g,host:$("flowTools"),map,space,board:$("board"),select:selected,labels:methodNames,active:q.get("step")});
    $("fit").textContent="看全图";$("fit").title="将整条流程缩放到一屏";
    $("out").onclick=()=>flow.zoom(flow.scale-.12);$("in").onclick=()=>flow.zoom(flow.scale+.12);$("fit").onclick=()=>flow.zoom(null,true);
  }else{
  $("out").onclick=()=>scale(zoom-.12);$("in").onclick=()=>scale(zoom+.12);$("fit").onclick=()=>scale();
  new ResizeObserver(()=>scale(zoom)).observe(space);scale();
  }
  $("closeDetail").onclick=()=>modal.close();
  modal.onclick=e=>{if(e.target===modal)modal.close();};
  modal.onclose=()=>{$("layout").append(info);info.scrollTop=0;};
  window.addEventListener("resize",()=>{if(!small()&&modal.open)modal.close();});
  let drag;
  space.onpointerdown=e=>{
    if(e.target.closest("button")||e.pointerType==="touch")return;
    space.setPointerCapture(e.pointerId);drag=[e.clientX+space.scrollLeft,e.clientY+space.scrollTop];
  };
  space.onpointermove=e=>{if(drag)space.scrollTo(drag[0]-e.clientX,drag[1]-e.clientY);};
  space.onlostpointercapture=()=>drag=null;
  const byRef=parts.find(p=>p.refs.includes(q.get("ref")))||g.steps.find(s=>s.refs.includes(q.get("ref")));
  const legacyBase=q.get("step")?.startsWith("@base/");
  const selectedKey=byRef?.key||(legacyBase?null:q.get("step"));
  selected(selectedKey,!!selectedKey);
}
async function init(){
  const [recent,data,library]=await Promise.all([read("evidence").catch(()=>[]),read("cases").catch(()=>({cases:[]})),read("research").catch(()=>({scenes:[],papers:[]}))]);
  lab=data;
  for(const p of library.papers)papers.set(p.id,p);
  const menu=$("switcher");
  function group(label,items,key){
    if(!items.length)return;
    const section=el("optgroup");section.label=label;
    for(const t of items)section.append(new Option(t.title||t.name,key+"="+t.id));
    menu.append(section);
  }
  group("我的方案",recent,"solution");group("混合方案示例",[{id:"hybrid",title:"多语言售后 · Agent + SFT"}],"demo");group("公开数据实验",lab.cases,"case");group("方法示例",library.scenes,"scene");
  menu.onchange=()=>location.assign("/evidence?"+menu.value);
  const ref=q.get("ref");
  solution=q.get("solution")||(!q.size&&recent[0]?.id);
  const scene=library.scenes.find(s=>s.id===q.get("scene"))||library.scenes.find(s=>s.edges.some(e=>e.ref===ref));
  const hybrid=q.get("demo")==="hybrid"||(!q.size&&!solution);
  if(hybrid){
    const demo=await read("hybrid");g=demo.graph;question=demo.question;
    for(const p of demo.papers)papers.set(p.id,p);
    menu.value="demo=hybrid";$("back").href="/?demo=hybrid";
  }else if(solution||q.has("turn")){
    const t=await read("evidence?"+(solution?"solution="+encodeURIComponent(solution):"turn="+encodeURIComponent(q.get("turn"))));
    solution=t.id;trace=t.trace.filter(s=>s.label!=="底座选型");g=t.graph;question=t.question;
    for(const p of trace.flatMap(s=>s.papers||[]))if(!papers.has(p.id))papers.set(p.id,p);
    menu.value="solution="+solution;
    if(!menu.value)menu.add(new Option(g.title,"solution="+solution,true,true));
    $("back").href="/?chat="+t.chat+"&solution="+solution;
    $("submit").hidden=false;$("submit").onclick=()=>preview(g);
    study=lab.cases.find(c=>c.id===g.caseId);
    const box=panel("方案调研记录 · "+trace.length+" 次工具调用");
    for(const s of trace){
      box.append(el("p",s.label+"　"+s.summary+(s.query?" · "+s.query:"")));
      if(s.stats)box.append(el("pre",JSON.stringify(s.stats,null,2)));
      for(const p of s.papers||[])box.append(paper(p.id));
    }
  }else if(scene){
    g=sceneMap(scene,library.designs[scene.id]);question=scene.question+" "+scene.baseline;
    menu.value="scene="+scene.id;$("back").href="/?scene="+scene.id+(ref?"&ref="+encodeURIComponent(ref):"");
  }else{
    if(!lab.cases.length)throw Error("公开示例暂时无法读取");
    study=lab.cases.find(c=>c.id===q.get("case"))||lab.cases[0];g=example(study);question=study.question;
    menu.value="case="+study.id;
  }
  if(!solution&&!hybrid)expandPublic(g,study,scene,library.designs);
  if(study)samples(study,g.row||q.get("row"));
  if(!solution)$("back").textContent="带入对话 →";
  $("kind").textContent="证据链　/　"+(solution?"方案详情":hybrid?"混合方案示例 · 模拟业务数据":"公开示例 · 预设方案");
  $("title").textContent=g.title;$("question").textContent=question;document.title=g.title+" · 证据链 · Miao‘s Platform";
  g.steps.forEach((s,i)=>{s.key??="S"+(i+1);});
  const ids=new Set(allSteps(g).flatMap(s=>s.refs));
  $("count").textContent=" · "+g.steps.length+" 模块 · "+g.steps.flatMap(leaves).length+" 子步骤"+(ids.size?" · "+ids.size+" 篇文献":"");
  $("download").onclick=()=>{
    const file=new Blob([JSON.stringify({question,graph:g,sources:[...ids].map(id=>papers.get(id)),trace},null,2)],{type:"application/json"});
    const a=link("",URL.createObjectURL(file));a.download="pi-evidence.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  topic=solution||(hybrid?"demo:hybrid":scene?"scene:"+scene.id:"case:"+study.id);
  if(g.flowWarning)$("question").after(el("div",g.flowWarning,"failure"));
  mountDelivery(g,$("delivery"),selected);
  draw();
}
init().catch(e=>{$("title").textContent=e.message;$("question").textContent="可返回原对话重新打开，或切换至公开示例。";});
