const $=id=>document.getElementById(id);
const el=(tag,cls="",value="")=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e;};
const routes={harness:"Harness",sft:"SFT",rl:"RL"};
const icons={bank:"M3 9l9-6 9 6H3M5 12v6m5-6v6m4-6v6m5-6v6M3 21h18",gsm:"M4 7h6M7 4v6M14 7h6M5 15l4 4M5 19l4-4M14 15h6M14 19h6",steel:"M3 21V8l6 4V7l6 4V3h5v18zM7 16h2m5 0h2",bike:"M5 12a4 4 0 1 0 0 8 4 4 0 1 0 0-8M19 12a4 4 0 1 0 0 8 4 4 0 1 0 0-8M5 16l4-9 4 9H5m8 0 4-9M7 5h4m4-1h3l1 12",shop:"M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4"};
const pct=(n,d)=>(100*n/d).toFixed(1)+"%";
const counts=(n,d)=>n.toLocaleString("en-US")+" / "+d.toLocaleString("en-US");
let lab,c,src,index=0,tasks=[];
function list(){
  const q=$("query").value.toLowerCase().trim();
  $("listing").replaceChildren();
  for(const [id,s] of Object.entries(lab.sources)){
    const items=lab.cases.filter(t=>t.source===id && [t.title,t.question,s.name,s.dataset,t.route,t.idea].join(" ").toLowerCase().includes(q));
    if(!items.length)continue;
    const group=el("div","group"),h=el("h4");
    h.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[id]+'"/></svg>';
    h.append(s.name);group.append(h);
    for(const t of items){
      const b=el("button",c===t?"current":"");
      if(c===t)b.setAttribute("aria-current","page");
      b.append(el("small","",String(lab.cases.indexOf(t)+1).padStart(2,"0")),t.title);
      b.onclick=()=>open(t);group.append(b);
    }
    $("listing").append(group);
  }
  if(!$("listing").children.length)$("listing").append(el("p","muted","没有匹配结果，试试其他关键词。"));
}
function sample(i){
  index=(i+c.samples.length)%c.samples.length;
  const s=c.samples[index],target=$("sample");
  const qs="?case="+c.id+"&row="+s.row;
  $("chat").href="/"+qs;$("task").href="/tasks"+qs;
  if(i!==0 || location.search.includes("row="))history.replaceState(null,"","/cases?id="+c.id+"&row="+s.row);
  $("page").textContent=(index+1)+" / "+c.samples.length;
  const m=el("div","mark","原始记录 #"+s.row);
  m.append(el("span",s.flag?"warn":"normal",s.flag?"关注样本":"对照样本"));
  target.replaceChildren(m);
  if(s.text||s.question)target.append(el("blockquote","",s.text||s.question));
  const fields={text:"原文",truth:"原始标签",word:"词级预测",char:"字符预测",direct:"直接作答",expression:"生成算式",calculated:"程序结果",area:"像素面积",lum_min:"最小亮度",thickness:"板厚字段",prediction:"分类结果",time:"时间",weather:"天气编码",working:"工作日",estimate:"预测次数",month:"月份",visitor:"访客类型",pages:"商品页数",seconds:"停留秒数",rankScore:"排序分数",bought:"实际购买",selected:"进入前 472",direct_ok:"直接作答正确",tool_ok:"列式作答正确"};
  if(c.source==="gsm")fields.truth="标准答案";
  if(c.source==="bike")fields.truth="实际次数";
  for(const [k,v] of Object.entries(s)){
    if(!fields[k]||k==="text")continue;
    const r=el("div","kv"+(["truth","bought"].includes(k)?" actual":""));
    const value=v===null?"无法求值":(typeof v==="boolean"||k==="working")?(v?"是":"否"):String(v);
    r.append(el("span","",fields[k]),el("b","",value));
    target.append(r);
  }
  $("dots").replaceChildren(...c.samples.map((s,j)=>{
    const b=el("button",s.flag?"":"ok");b.title="记录 #"+s.row;b.setAttribute("aria-label",b.title);b.setAttribute("aria-pressed",index===j);
    b.onclick=()=>sample(j);return b;
  }));
}
function render(){
  const id=new URLSearchParams(location.search).get("id");
  c=lab.cases.find(t=>t.id===id)||lab.cases[0];src=lab.sources[c.source];
  document.title=c.title+" · Miao‘s Platform";
  $("layout").hidden=false;
  $("mobileSource").value=c.source;
  $("mobileCase").replaceChildren(...lab.cases.filter(t=>t.source===c.source).map(t=>new Option(t.title,t.id)));$("mobileCase").value=c.id;
  list();
  $("index").textContent="Q"+String(lab.cases.indexOf(c)+1).padStart(2,"0");
  $("source").textContent=src.dataset;
  $("type").textContent=routes[c.route];
  for(const key of ["question","scope","idea","control","reject","finding","alternative"])$(key).textContent=c[key];
  for(const key of ["method","limit","kind"])$(key).textContent=src[key];
  $("percent").textContent=pct(c.flagged,c.n);$("number").textContent=counts(c.flagged,c.n);
  $("countLabel").textContent=c.metric;
  $("bars").replaceChildren(...c.stats.map(([name,n,d])=>{
    const r=el("div","barline");
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const rect=document.createElementNS(svg.namespaceURI,"rect");
    rect.setAttribute("width",pct(n,d));rect.setAttribute("height","100%");rect.setAttribute("rx","3");svg.append(rect);
    const v=el("small","",n+"/"+d);v.append(el("b","",pct(n,d)));
    r.append(el("span","",name),svg,v);return r;
  }));
  const row=Number(new URLSearchParams(location.search).get("row"));
  sample(Math.max(0,c.samples.findIndex(s=>s.row===row)));
  provenance();renderRelated();
}
function renderRelated(){
  $("existing").replaceChildren();
  for(const task of tasks.filter(t=>t.status!=="archived" && t.description.split("\n").some(l=>l.split("&row=")[0].endsWith("/cases?id="+c.id)))){
    const link=el("a","","查看关联任务 EXP-"+String(task.id).padStart(3,"0")+" →");
    link.href="/tasks?find="+task.id;$("existing").append(link);
  }
}
function provenance(){
  $("dataset").href=src.url;$("dataset").textContent=src.dataset+" ↗";
  $("license").href=src.licenseURL;$("license").textContent=src.license+" · 来源与许可 ↗";
  $("credit").textContent=src.author+" · "+src.size.toLocaleString("en-US")+" 条"+(c.source==="gsm"?"测试题":"源记录");
  const protocol=$("protocol");protocol.replaceChildren();
  protocol.append("A100 · "+lab.asOf+"\n"+Object.entries(lab.environment).map(([k,v])=>k+" "+v).join("  ")+"\n");
  protocol.append("先运行 fetch_public.py 校验数据。将逐题文件的 run 保存为 runtime/public/gsm_run.json，或在 A100 用 gsm_probe.py 重新推理。最后运行 open_cases.py。\n");
  const full=el("a","","GSM8K · 64 题逐题结果 ↓");
  full.href="/protocol/gsm-results.json";full.download="gsm-results.json";protocol.append(full,"\n");
  for(const k of ["fetch_public","gsm_probe","open_cases"]){
    const a=el("a","",k+".py ↗");a.href="/protocol/"+k+".py";a.target="_blank";a.rel="noopener";protocol.append(a,"\n");
  }
  protocol.append(el("code","","SHA-256\n"+Object.entries(src.files).map(([k,v])=>k+"\n"+v).join("\n")));
  if(c.extra?.license)protocol.append(el("code","",c.extra.license));
}
function open(t){
  if(!t)return;
  history.pushState(null,"","/cases?id="+t.id);render();window.scrollTo(0,0);
}
$("export").onclick=()=>{
  if(!c)return;
  const a=el("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify({asOf:lab.asOf,source:src,environment:lab.environment,selectedRow:c.samples[index].row,study:c,notice:"指标按切片全量计算，展示样本按标记分层抽取并附基线预测，不作为训练集。"},null,2)],{type:"application/json;charset=utf-8"}));
  a.download="pi-"+c.id+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
$("query").oninput=list;$("mobileCase").onchange=e=>open(lab.cases.find(t=>t.id===e.target.value));
$("mobileSource").onchange=e=>open(lab.cases.find(t=>t.source===e.target.value));
$("prev").onclick=()=>sample(index-1);$("next").onclick=()=>sample(index+1);
window.onpopstate=render;
try{
  lab=await (await fetch("/api/cases")).json();
  $("stats").textContent=Object.keys(lab.sources).length+" 组公开数据 · "+lab.cases.length+" 个实验问题 · "+lab.asOf;
  for(const [id,s] of Object.entries(lab.sources))$("mobileSource").add(new Option(s.name,id));
  const related=fetch("/api/tasks").then(r=>r.json()).catch(()=>null);
  render();
  tasks=(await related)?.tasks||[];if(tasks.length)renderRelated();
}catch(err){$("stats").textContent="问题库连接失败，请刷新重试。";console.error(err);}
