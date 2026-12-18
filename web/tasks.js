const $=id=>document.getElementById(id);
const names={todo:"待安排",queue:"排队中",running:"进行中",blocked:"已阻塞",done:"已完成",archived:"已归档"};
let state={rev:0,tasks:[]},filter="",current=null,busy=false;
const form=$("form"), input=k=>form.elements.namedItem(k);
const today=()=>new Date().toLocaleDateString("sv-SE");
const late=t=>t.due&&t.due<today()&&!["done","archived"].includes(t.status);
const idLabel=n=>"EXP-"+String(n).padStart(3,"0");
function el(tag,cls="",text=""){
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
}
function btn(text,fn){
  const b=el("button","",text);b.type="button";b.onclick=e=>{e.stopPropagation();fn();};return b;
}
function owners(){
  const old=$("owner").value;
  $("owner").replaceChildren(new Option("全部负责人",""),new Option("待分配","-"));
  $("people").replaceChildren();
  for(const name of new Set(state.tasks.map(t=>t.assignee).filter(Boolean))){
    $("owner").add(new Option(name,"user/"+name));$("people").append(new Option(name,name));
  }
  $("owner").value=old;
  if($("owner").selectedIndex<0)$("owner").value="";
}
function draw(){
  const all=state.tasks;
  const open=all.filter(t=>!["done","archived"].includes(t.status));
  $("summary").textContent=open.length+" 项未完成 · "+open.filter(t=>!t.assignee).length+" 项待分配 · "+open.filter(late).length+" 项逾期";
  const word=$("query").value.toLowerCase().trim(),own=$("owner").value,pri=$("prio").value;
  const shown=all.filter(t=>(!word||[t.title,t.scene,t.route,idLabel(t.id),t.assignee,t.resource].join(" ").toLowerCase().includes(word))&&
    (!own||(t.assignee?"user/"+t.assignee:"-")===own)&&(!pri||pri===t.priority));
  const status=$("statusFilter");
  status.replaceChildren(new Option("全部状态 · "+shown.filter(t=>t.status!=="archived").length,""));
  for(const stage of Object.keys(names)){
    status.add(new Option(names[stage]+" · "+shown.filter(t=>t.status===stage).length,stage));
  }
  status.value=filter;
  const queue=all.filter(t=>t.status==="queue");
  const rank={running:0,blocked:1,queue:2,todo:3,done:4,archived:5};
  const rows=shown.filter(t=>filter?t.status===filter:t.status!=="archived");
  rows.sort((a,b)=>rank[a.status]-rank[b.status]||
    (a.status==="todo"?a.priority.localeCompare(b.priority):a.status==="done"?b.id-a.id:0));
  const board=$("board");
  board.replaceChildren();
  if(!rows.length){
    const empty=el("div","empty",all.length?"没有符合筛选条件的任务":"还没有实验任务");
    if(filter||word||own||pri)empty.append(btn("清除筛选",()=>{
      $("owner").value=$("prio").value=$("query").value=filter="";draw();
    }));
    board.append(empty);
    return;
  }
  for(const t of rows){
    const stage=t.status,idx=queue.indexOf(t);
    const item=el("article","job "+stage);
    item.setAttribute("aria-label",idLabel(t.id)+" "+names[stage]+" "+t.title);
    item.onclick=()=>edit(t);
    const statusCell=el("div","state");
    const badge=el("span","badge",names[stage]);
    statusCell.append(badge);
    if(idx>=0)statusCell.append(el("small","rank","第 "+(idx+1)+" 位"));
    const main=el("div","taskInfo");
    const title=btn(t.title,()=>edit(t));title.className="taskTitle";title.title=t.title;
    const meta=el("div","sub");
    meta.append(el("span","number",idLabel(t.id)));
    for(const detail of [t.scene,t.route,t.resource].filter(Boolean))meta.append(el("span","",detail));
    const origin=t.description.match(/\/(?:cases\?id=[a-z]+|evidence\?(?:solution=[0-9a-f-]+|turn=\d+|(?:scene|case)=[a-z]+))(?:&row=\d+)?(?=\s|$)/);
    if(origin){
      const a=el("a","to-case","证据链 ↗");a.href=origin[0];a.onclick=ev=>ev.stopPropagation();meta.append(a);
    }
    main.append(title,meta);
    if(t.result && (stage==="blocked"||stage==="done")){
      const excerpt=el("p","excerpt",t.result);excerpt.title=t.result;main.append(excerpt);
    }
    const who=el("div","who"+(t.assignee?"":" vacant"));
    who.append(el("b","avatar",Array.from(t.assignee)[0]||"＋"),el("span","",t.assignee||"待分配"));
    who.title=t.assignee||"待分配";
    const due=el("span","due"+(!t.due?" blank":late(t)?" late":""),t.due?(late(t)?"逾期 ":"")+t.due:"—");
    const quick=el("div","quick");
    if(idx>=0){
      for(const step of [-1,1]){
        const b=btn(step<0?"↑":"↓",()=>save({id:t.id,move:step}));
        b.disabled=!queue[idx+step];b.title=step<0?"上移":"下移";b.setAttribute("aria-label",b.title+" "+idLabel(t.id));quick.append(b);
      }
    }
    const [caption,next]={todo:["加入队列","queue"],queue:["开始实验","running"],running:["记录结果","done"],blocked:["重新排队","queue"],done:["查看结果",""],archived:["恢复","todo"]}[stage];
    if(stage==="running")quick.append(btn("阻塞",()=>transition(t,"blocked")));
    quick.append(btn(caption,()=>next?transition(t,next):edit(t)));
    item.append(statusCell,main,el("span","priority "+t.priority,t.priority),who,due,quick);
    board.append(item);
  }
}
function transition(t,status){
  if((status==="running"&&!t.assignee)||status==="blocked"||status==="done"){
    edit(t,{status,result:status==="running"?t.result:""});return;
  }
  save({id:t.id,task:{...t,status}});
}
function edit(t,patch={}){
  current=t;form.reset();$("heading").textContent=t?idLabel(t.id)+" · 编辑任务":"新建实验任务";
  $("formError").textContent="";
  for(const [k,v] of Object.entries({status:"todo",priority:"P2",...t,...patch})){
    if(k==="route"&&v&&![...input(k).options].some(o=>o.value===v))input(k).add(new Option(v,v));
    if(input(k))input(k).value=v;
  }
  $("timeline").open=false;$("timeline").hidden=!t?.log.length;
  $("logs").replaceChildren(...(t?.log||[]).map(r=>el("p","",new Date(r.at).toLocaleString()+" · "+(r.move?(r.move<0?"队列上移":"队列下移"):[names[r.status],r.assignee||"待分配",r.priority].join(" · ")))));
  $("editor").showModal();$("editor").scrollTop=0;
}
function report(msg){
  if($("editor").open)$("formError").textContent=msg;
  else{$("error").hidden=!msg;$("error").textContent=msg;}
}
async function load(force=false){
  if(busy||$("editor").open)return;
  try{
    const res=await fetch("/api/tasks");if(!res.ok)throw Error();
    const result=await res.json();
    if($("editor").open||busy||result.rev<state.rev)return;
    if(force||result.rev!==state.rev){state=result;owners();draw();}
    if(force)report("");
  }catch{report("同步失败，请确认连接后刷新。");}
}
async function save(body){
  if(busy)return;busy=true;$("save").disabled=true;report("");
  try{
    const res=await fetch("/api/tasks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,rev:state.rev})});
    const result=await res.json();
    if(!res.ok){report(result.error);return;}
    state=result;$("editor").close();
    if(body.task&&filter&&filter!==body.task.status)filter="";
    owners();draw();
  }catch{report("保存未确认，请先刷新核对。");}
  finally{busy=false;$("save").disabled=false;}
}
form.onsubmit=e=>{e.preventDefault();save({id:current?.id,task:Object.fromEntries(new FormData(form))});};
$("close").onclick=$("cancel").onclick=()=>{if(!busy)$("editor").close();};
$("create").onclick=()=>edit(null);
$("owner").onchange=$("prio").onchange=$("query").oninput=draw;
$("statusFilter").onchange=e=>{filter=e.target.value;draw();};
$("sync").onclick=()=>load(true);
for(const [k,v] of Object.entries(names))input("status").add(new Option(v,k));
await load(true);
setInterval(()=>{if(!document.hidden)load()},15000);
const params=new URLSearchParams(location.search);
if(/^\d+$/.test(params.get("find")||"")){$("query").value=idLabel(Number(params.get("find")));draw();}
try{
  const catalog=await (await fetch("/api/research")).json();
  for(const s of catalog.scenes)$("areas").append(new Option(s.name,s.name));
  const cases=await (await fetch("/api/cases")).json();
  for(const s of Object.values(cases.sources))$("areas").append(new Option(s.name,s.name));
  const c=cases.cases.find(c=>c.id===params.get("case"));
  const scene=catalog.scenes.find(s=>s.id===params.get("scene"));
  const draft=sessionStorage.getItem("pi-task");
  if(c){
    const s=cases.sources[c.source];
    const row=c.samples.find(s=>s.row===Number(params.get("row")))?.row;
    edit(null,{title:c.title+" · "+c.question,scene:s.name,route:c.route==="harness"?"Harness":c.route.toUpperCase(),
      description:[s.dataset+" · "+c.metric+" "+c.flagged+"/"+c.n,c.finding,c.idea,"备选实验　"+c.alternative,c.control,c.reject,location.origin+"/evidence?case="+c.id+(row?"&row="+row:"")].join("\n")});
    history.replaceState(null,"","/tasks");
  }else if(params.has("draft")&&draft){
    sessionStorage.removeItem("pi-task");
    edit(null,JSON.parse(draft));$("heading").textContent="核对实验方案 · 保存后提交";history.replaceState(null,"","/tasks");
  }else if(scene){
    const d=catalog.designs[scene.id];
    edit(null,{title:d.title,scene:scene.name,route:scene.id==="math"?"评测":scene.route==="harness"?"Harness":scene.route.toUpperCase(),
      description:[d.mechanism,d.control,d.reject,location.origin+"/evidence?scene="+scene.id].join("\n")});
    history.replaceState(null,"","/tasks");
  }
}catch{report("载入调研方案失败，仍可手动创建。");}
